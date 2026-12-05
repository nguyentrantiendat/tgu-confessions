import ChessE from '../../cloudflare-site/trochoi/covua/engine.js';
import XiangqiE from '../../cloudflare-site/trochoi/cotuong/engine.js';
// TGU Chat relay — chỉ giữ tin đã mã hoá đầu-cuối cho tới khi người nhận tải về (tối đa 7 ngày).
const DAY = 86400000, KEEP = 7 * DAY, MAX_BODY = 64 * 1024, MAX_FILE = 50 * 1024 * 1024, CHUNK = 1024 * 1024;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const bad = (m, s = 400) => J({ ok: false, error: m }, s);
const ID = /^[A-Za-z0-9_-]{16,44}$/;
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function rate(db, key, limit, winMs) {
  const w = Math.floor(Date.now() / winMs);
  const r = await db.prepare('SELECT n,win FROM rate WHERE k=?').bind(key).first();
  if (!r || r.win !== w) { await db.prepare('INSERT OR REPLACE INTO rate(k,n,win) VALUES(?,1,?)').bind(key, w).run(); return true; }
  if (r.n >= limit) return false;
  await db.prepare('UPDATE rate SET n=n+1 WHERE k=?').bind(key).run(); return true;
}
// Owner đã đăng nhập trang quản trị CFS → xác minh phiên với Apps Script (nhớ 10 phút)
const GAS = 'https://script.google.com/macros/s/AKfycbzVqs37MWmJnUKUQVd_R8YDyOvCpoCdDMIGvhUC_ztZsAL0SqnhTUGr3lzejMirPdi6-g/exec';
async function ownerOk(db, tok) {
  if (tok.length < 10 || tok.length > 300) return false;
  const h = 'own:' + await sha(tok), now = Date.now();
  await db.prepare('CREATE TABLE IF NOT EXISTS osess(h TEXT PRIMARY KEY, ok INTEGER, ts INTEGER)').run();
  const c = await db.prepare('SELECT ok,ts FROM osess WHERE h=?').bind(h).first();
  if (c && now - c.ts < 600000) return !!c.ok;
  let ok = 0;
  try {
    const r = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'adminInfo', token: tok }), redirect: 'follow', signal: AbortSignal.timeout(15000) });
    const j = JSON.parse(await r.text());
    ok = j && j.ok && j.info && j.info.me && j.info.me.isOwner ? 1 : 0;
  } catch (e) { return false; }
  await db.prepare('INSERT OR REPLACE INTO osess(h,ok,ts) VALUES(?,?,?)').bind(h, ok, now).run();
  return !!ok;
}
// Công cụ (/congcu/): danh sách do Owner sửa trong trang quản trị, lưu ở D1 (bảng cfg)
const CC_MAX = 256 * 1024;
async function ccTable(db) { await db.prepare('CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT, ts INTEGER)').run(); }
function ccClean(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.nhom) || !Array.isArray(o.congcu)) throw new Error('Thiếu nhom/congcu');
  const okId = x => typeof x === 'string' && /^[a-z0-9_-]{1,40}$/.test(x);
  const okUrl = u => u === '' || (typeof u === 'string' && u.length < 600 && /^(\/(?!\/)|https:\/\/)/.test(u));
  const ids = new Set();
  for (const g of o.nhom) { if (!okId(g.id)) throw new Error('Mã nhóm không hợp lệ: ' + g.id); }
  for (const t of o.congcu) {
    if (!okId(t.id)) throw new Error('Mã công cụ không hợp lệ: ' + t.id);
    if (ids.has(t.id)) throw new Error('Trùng mã công cụ: ' + t.id); ids.add(t.id);
    if (!okUrl(t.url || '')) throw new Error('Link không hợp lệ ở ' + t.id + ' (phải bắt đầu bằng / hoặc https://)');
    if (t.tai != null) {
      if (typeof t.tai !== 'object') throw new Error('Sai dữ liệu tải về ở ' + t.id);
      for (const k of Object.keys(t.tai)) {
        if (!['mac', 'win'].includes(k)) throw new Error('Hệ điều hành không hỗ trợ: ' + k);
        const b = t.tai[k] || {};
        if (b.url && !/^https:\/\/[^\s]{4,1000}$/.test(b.url)) throw new Error('Link tải ' + t.id + '/' + k + ' phải là https://');
        if (b.file != null && !/^[a-f0-9]{32}$/.test(b.file)) throw new Error('Sai mã file ở ' + t.id + '/' + k);
        if ((b.url || b.file) && !/^[0-9A-Za-z._-]{1,20}$/.test(b.ver || '')) throw new Error('Thiếu số phiên bản cho ' + t.id + '/' + k);
      }
    }
  }
  return o;
}
// Bản công khai: bỏ link tải (chỉ đưa cho người đã đăng nhập qua /api/tk/taive)
function ccPublic(o) {
  const c = JSON.parse(JSON.stringify(o));
  for (const t of c.congcu) if (t.tai) for (const k of Object.keys(t.tai)) { const b = t.tai[k] || {}; b.co = !!(b.url || b.file); delete b.url; delete b.file; }
  return c;
}
function driveDirect(u) {
  const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/);
  return m ? 'https://drive.usercontent.google.com/download?id=' + m[1] + '&export=download&confirm=t' : u;
}
// ===== Trò chơi: bảng xếp hạng (chỉ tài khoản TGU đã đăng nhập; ván với máy được máy chủ đánh lại để xác minh) =====
const TC_GAME = { covua: { E: ChessE, me: 'w' }, cotuong: { E: XiangqiE, me: 'r' } };
const TC_PT = { w: [0, 1, 3, 6], d: [0, 0, 1, 2] }; // điểm theo độ khó Dễ/Vừa/Khó
async function tcTables(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS tc_van(id TEXT PRIMARY KEY, uid INTEGER, game TEXT, lv INTEGER, side TEXT, bd INTEGER, xong INTEGER DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS tc_kq(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, game TEXT, lv INTEGER, kq TEXT, diem INTEGER, nuoc INTEGER, ts INTEGER)'),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_kq_g ON tc_kq(game,ts)'),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_kq_u ON tc_kq(uid,id)')
  ]);
}
function tcReplay(game, moves) {
  const { E } = TC_GAME[game]; let s = E.fromFEN(E.START); const keys = [E.posKey(s)];
  for (const id of moves) {
    if (typeof id !== 'string' || id.length > 8) return null;
    const m = E.legal(s).find(m => m.f + '-' + m.t + (m.promo ? m.promo.toLowerCase() : '') === id);
    if (!m) return null;
    s = E.make(s, m); keys.push(E.posKey(s));
    if (E.result(s, keys) && keys.length - 1 < moves.length) return null; // đã hết ván mà còn nước
  }
  return E.result(s, keys);
}
async function tcBxh(db, game, ky, uid) {
  const since = ky === 'thang' ? (() => { const d = new Date(Date.now() + 7 * 3600000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 7 * 3600000; })() : ky === 'tuan' ? Date.now() - 7 * DAY : 0;
  const where = 'WHERE ts>=?' + (game === 'all' ? '' : ' AND game=?'), args = game === 'all' ? [since] : [since, game];
  const agg = 'SELECT uid, SUM(diem) d, SUM(kq=\'w\') w, SUM(kq=\'d\') h, SUM(kq=\'l\') l, COUNT(*) n FROM tc_kq ' + where + ' GROUP BY uid';
  const r = await db.prepare('SELECT a.*, u.ten, u.avatar, u.mau FROM (' + agg + ') a JOIN cc_users u ON u.id=a.uid WHERE u.khoa=0 AND a.d>0 ORDER BY a.d DESC, a.w DESC, a.n ASC LIMIT 50').bind(...args).all();
  const top = (r.results || []).map((x, i) => ({ hang: i + 1, ten: x.ten, avatar: x.avatar && x.avatar.length < 3000 ? x.avatar : '', mau: x.mau || '', diem: x.d, thang: x.w, hoa: x.h, thua: x.l, toi: uid ? x.uid === uid : false }));
  let toi = null;
  if (uid) {
    const me = await db.prepare('SELECT * FROM (' + agg + ') WHERE uid=?').bind(...args, uid).first();
    if (me) { const ab = await db.prepare('SELECT COUNT(*) c FROM (' + agg + ') WHERE d>? OR (d=? AND w>?)').bind(...args, me.d, me.d, me.w).first(); toi = { hang: me.d > 0 ? ab.c + 1 : null, diem: me.d, thang: me.w, hoa: me.h, thua: me.l }; }
    else toi = { hang: null, diem: 0, thang: 0, hoa: 0, thua: 0 };
  }
  return { top, toi };
}
// --- Đấu online giữa 2 tài khoản: máy chủ giữ ván, kiểm tra từng nước, đồng hồ 10 phút + 5 giây/nước ---
const PV_T = 600000, PV_INC = 5000, PV_WAIT = 25000, PV_MIN = 3;
async function pvTables(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS tc_tran(id TEXT PRIMARY KEY, game TEXT, ma TEXT, chu INTEGER, u1 INTEGER, u2 INTEGER, moves TEXT DEFAULT '[]', n INTEGER DEFAULT 0, tt TEXT, kq TEXT, lydo TEXT, t1 INTEGER, t2 INTEGER, last INTEGER, hoa INTEGER DEFAULT 0, tao INTEGER, cho_ts INTEGER, xong_ts INTEGER)"),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_tran_g ON tc_tran(game,tt)'),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_tran_u1 ON tc_tran(u1,tt)'),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_tran_u2 ON tc_tran(u2,tt)'),
    db.prepare('CREATE INDEX IF NOT EXISTS tc_tran_ma ON tc_tran(ma)')
  ]);
}
const pvSides = g => g === 'covua' ? ['w', 'b'] : ['r', 'b'];
async function pvFinish(db, t, kq, lydo) {
  const now = Date.now(), r = await db.prepare("UPDATE tc_tran SET tt='xong', kq=?, lydo=?, xong_ts=?, t1=?, t2=?, hoa=0 WHERE id=? AND tt='dang'").bind(kq, lydo, now, t.t1, t.t2, t.id).run();
  if (r.meta.changes) Object.assign(t, { tt: 'xong', kq, lydo, xong_ts: now, hoa: 0 });
  return t;
}
async function pvClock(db, t) { // hết giờ → bên đang đi thua (ván chưa đủ 2 nước thì huỷ)
  if (t.tt !== 'dang') return t;
  const turn = t.n % 2 === 0 ? 1 : 2, left = (turn === 1 ? t.t1 : t.t2) - (Date.now() - t.last);
  if (left > 0) return t;
  if (turn === 1) t.t1 = 0; else t.t2 = 0;
  return pvFinish(db, t, t.n < 2 ? 'huy' : turn === 1 ? '2' : '1', 'hetgio');
}
async function pvView(db, t, me) {
  const ids = [t.u1, t.u2, t.chu].filter(Boolean), us = {};
  if (ids.length) { const r = await db.prepare('SELECT id,ten,avatar,mau FROM cc_users WHERE id IN (' + ids.map(() => '?').join(',') + ')').bind(...ids).all(); for (const u of r.results || []) us[u.id] = { ten: u.ten, avatar: u.avatar || '', mau: u.mau || '' }; }
  const [s1, s2] = pvSides(t.game), now = Date.now(), turn = t.n % 2 === 0 ? 1 : 2;
  const toi = t.u1 === me ? 1 : t.u2 === me ? 2 : 0;
  return { id: t.id, game: t.game, ma: t.chu === me && t.tt === 'cho' ? t.ma : undefined, tt: t.tt, moves: JSON.parse(t.moves || '[]'), n: t.n,
    p1: us[t.u1] || null, p2: us[t.u2] || null, chu: t.tt === 'cho' ? us[t.chu] || null : undefined,
    toi, ben: toi ? (toi === 1 ? s1 : s2) : null, sides: [s1, s2],
    t1: t.tt === 'dang' && turn === 1 ? t.t1 - (now - t.last) : t.t1, t2: t.tt === 'dang' && turn === 2 ? t.t2 - (now - t.last) : t.t2,
    kq: t.kq, lydo: t.lydo, hoa: t.hoa, rieng: !!t.ma };
}
async function pvStart(db, t, joiner) {
  const a = Math.random() < .5, u1 = a ? t.chu : joiner, u2 = a ? joiner : t.chu, now = Date.now();
  const r = await db.prepare("UPDATE tc_tran SET tt='dang', u1=?, u2=?, t1=?, t2=?, last=? WHERE id=? AND tt='cho'").bind(u1, u2, PV_T, PV_T, now, t.id).run();
  return r.meta.changes ? Object.assign(t, { tt: 'dang', u1, u2, t1: PV_T, t2: PV_T, last: now }) : null;
}
async function pvBxh(db, game, ky, uid) {
  const since = ky === 'thang' ? (() => { const d = new Date(Date.now() + 7 * 3600000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 7 * 3600000; })() : ky === 'tuan' ? Date.now() - 7 * DAY : 0;
  const w = "tt='xong' AND kq IN ('1','2','d') AND xong_ts>=?" + (game === 'all' ? '' : ' AND game=?'), a1 = game === 'all' ? [since] : [since, game];
  const agg = "SELECT uid, SUM(w) w, SUM(d) h, SUM(l) l, COUNT(*) n FROM (SELECT u1 uid, kq='1' w, kq='d' d, kq='2' l FROM tc_tran WHERE " + w + " UNION ALL SELECT u2, kq='2', kq='d', kq='1' FROM tc_tran WHERE " + w + ") GROUP BY uid";
  const args = [...a1, ...a1], ord = 'ORDER BY a.w*1.0/a.n DESC, a.h*1.0/a.n DESC, a.n DESC';
  const r = await db.prepare('SELECT a.*, u.ten, u.avatar, u.mau FROM (' + agg + ') a JOIN cc_users u ON u.id=a.uid WHERE u.khoa=0 AND a.n>=? ' + ord + ' LIMIT 50').bind(...args, PV_MIN).all();
  const pc = (x, n) => Math.round(x * 1000 / n) / 10;
  const top = (r.results || []).map((x, i) => ({ hang: i + 1, ten: x.ten, avatar: x.avatar || '', mau: x.mau || '', van: x.n, thang: x.w, hoa: x.h, thua: x.l, tl_thang: pc(x.w, x.n), tl_hoa: pc(x.h, x.n), tl_thua: pc(x.l, x.n), toi: uid ? x.uid === uid : false }));
  let toi = null;
  if (uid) {
    const me = await db.prepare('SELECT * FROM (' + agg + ') WHERE uid=?').bind(...args, uid).first();
    if (me) {
      let hang = null;
      if (me.n >= PV_MIN) { const ab = await db.prepare('SELECT COUNT(*) c FROM (' + agg + ') a WHERE a.n>=? AND (a.w*1.0/a.n > ? OR (a.w*1.0/a.n = ? AND (a.h*1.0/a.n > ? OR (a.h*1.0/a.n = ? AND a.n > ?))))').bind(...args, PV_MIN, me.w / me.n, me.w / me.n, me.h / me.n, me.h / me.n, me.n).first(); hang = ab.c + 1; }
      toi = { hang, van: me.n, thang: me.w, hoa: me.h, thua: me.l, tl_thang: pc(me.w, me.n), tl_hoa: pc(me.h, me.n), tl_thua: pc(me.l, me.n), can: Math.max(0, PV_MIN - me.n) };
    } else toi = { hang: null, van: 0, thang: 0, hoa: 0, thua: 0, tl_thang: 0, tl_hoa: 0, tl_thua: 0, can: PV_MIN };
  }
  return { top, toi, min: PV_MIN };
}
async function pvRoute(db, req, p, m, me, url) {
  await pvTables(db);
  const a = p[2], code = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(6)); return Array.from(b, x => A[x % A.length]).join(''); };
  const mine = 'SELECT * FROM tc_tran WHERE ((u1=? OR u2=?) AND tt=\'dang\') OR (chu=? AND tt=\'cho\') ORDER BY tao DESC LIMIT 1';
  if (m === 'GET' && a === 'dangchoi') { let t = await db.prepare(mine).bind(me.id, me.id, me.id).first(); if (t) t = await pvClock(db, t); return J({ ok: true, tran: t && t.tt !== 'xong' ? await pvView(db, t, me.id) : null }); }
  if (m === 'POST' && (a === 'tim' || a === 'phong')) {
    if (!await rate(db, 'pvtim:' + me.id, 120, 3600000)) return bad('Thao tác quá nhanh, thử lại sau', 429);
    const b = await req.json(), game = b.game; if (!TC_GAME[game]) return bad('Trò chơi không hợp lệ');
    let cur = await db.prepare(mine).bind(me.id, me.id, me.id).first();
    if (cur) cur = await pvClock(db, cur);
    if (cur && cur.tt === 'dang') return J({ ok: true, tran: await pvView(db, cur, me.id) });
    if (cur && cur.tt === 'cho') await db.prepare('DELETE FROM tc_tran WHERE id=?').bind(cur.id).run();
    const now = Date.now();
    if (a === 'tim') {
      const ds = await db.prepare("SELECT * FROM tc_tran WHERE game=? AND tt='cho' AND ma IS NULL AND chu<>? AND cho_ts>? ORDER BY tao LIMIT 5").bind(game, me.id, now - PV_WAIT).all();
      for (const t of ds.results || []) { const s = await pvStart(db, t, me.id); if (s) return J({ ok: true, tran: await pvView(db, s, me.id) }); }
    }
    const id = b64u(crypto.getRandomValues(new Uint8Array(15))), ma = a === 'phong' ? code() : null;
    await db.prepare("INSERT INTO tc_tran(id,game,ma,chu,tt,tao,cho_ts) VALUES(?,?,?,?,'cho',?,?)").bind(id, game, ma, me.id, now, now).run();
    return J({ ok: true, tran: await pvView(db, await db.prepare('SELECT * FROM tc_tran WHERE id=?').bind(id).first(), me.id) });
  }
  if (m === 'POST' && a === 'vao') {
    const b = await req.json(), ma = String(b.ma || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const t = await db.prepare("SELECT * FROM tc_tran WHERE ma=? AND tt='cho'").bind(ma).first();
    if (!t) return bad('Không tìm thấy phòng (mã sai hoặc phòng đã bắt đầu / bị huỷ)', 404);
    if (t.chu === me.id) return J({ ok: true, tran: await pvView(db, t, me.id) });
    let cur = await db.prepare("SELECT * FROM tc_tran WHERE (u1=? OR u2=?) AND tt='dang' LIMIT 1").bind(me.id, me.id).first();
    if (cur) cur = await pvClock(db, cur);
    if (cur && cur.tt === 'dang') return bad('Bạn đang có một ván online chưa xong', 409);
    await db.prepare("DELETE FROM tc_tran WHERE chu=? AND tt='cho'").bind(me.id).run();
    const s = await pvStart(db, t, me.id); if (!s) return bad('Phòng vừa có người khác vào', 409);
    return J({ ok: true, tran: await pvView(db, s, me.id) });
  }
  const t0 = a ? await db.prepare('SELECT * FROM tc_tran WHERE id=?').bind(a).first() : null;
  if (!t0) return bad('Không tìm thấy ván', 404);
  let t = await pvClock(db, t0);
  const toi = t.u1 === me.id ? 1 : t.u2 === me.id ? 2 : 0;
  if (!toi && t.chu !== me.id) return bad('Bạn không ở trong ván này', 403);
  const act = p[3];
  if (m === 'GET' && !act) {
    if (t.tt === 'cho' && t.chu === me.id) { await db.prepare('UPDATE tc_tran SET cho_ts=? WHERE id=?').bind(Date.now(), t.id).run(); }
    return J({ ok: true, tran: await pvView(db, t, me.id) });
  }
  if (m === 'POST' && act === 'huy') {
    if (t.tt !== 'cho') return bad('Ván đã bắt đầu, hãy dùng Đầu hàng');
    await db.prepare("DELETE FROM tc_tran WHERE id=? AND tt='cho'").bind(t.id).run(); return J({ ok: true });
  }
  if (t.tt !== 'dang') return J({ ok: false, error: 'Ván đã kết thúc', tran: await pvView(db, t, me.id) }, 409);
  if (m === 'POST' && act === 'di') {
    const b = await req.json(), turn = t.n % 2 === 0 ? 1 : 2;
    if (turn !== toi) return J({ ok: false, error: 'Chưa tới lượt bạn', tran: await pvView(db, t, me.id) }, 409);
    if (+b.n !== t.n) return J({ ok: false, error: 'Bàn cờ đã thay đổi', tran: await pvView(db, t, me.id) }, 409);
    const moves = JSON.parse(t.moves || '[]'); moves.push(String(b.mv || ''));
    const { E } = TC_GAME[t.game]; let s = E.fromFEN(E.START); const keys = [E.posKey(s)];
    for (const id of moves) {
      const mv = E.legal(s).find(x => x.f + '-' + x.t + (x.promo ? x.promo.toLowerCase() : '') === id);
      if (!mv) return J({ ok: false, error: 'Nước đi không hợp lệ', tran: await pvView(db, t, me.id) }, 400);
      s = E.make(s, mv); keys.push(E.posKey(s));
    }
    const now = Date.now(), used = now - t.last;
    if (toi === 1) t.t1 = t.t1 - used + PV_INC; else t.t2 = t.t2 - used + PV_INC;
    const r = await db.prepare("UPDATE tc_tran SET moves=?, n=n+1, t1=?, t2=?, last=?, hoa=0 WHERE id=? AND n=? AND tt='dang'").bind(JSON.stringify(moves), t.t1, t.t2, now, t.id, t.n).run();
    if (!r.meta.changes) return J({ ok: false, error: 'Bàn cờ đã thay đổi', tran: await pvView(db, await db.prepare('SELECT * FROM tc_tran WHERE id=?').bind(t.id).first(), me.id) }, 409);
    Object.assign(t, { moves: JSON.stringify(moves), n: t.n + 1, last: now, hoa: 0 });
    const res = E.result(s, keys);
    if (res) { const [s1] = pvSides(t.game); await pvFinish(db, t, res.kind === 'mate' ? (res.winner === s1 ? '1' : '2') : 'd', res.kind); }
    return J({ ok: true, tran: await pvView(db, t, me.id) });
  }
  if (m === 'POST' && act === 'thua') { await pvFinish(db, t, t.n < 2 ? 'huy' : toi === 1 ? '2' : '1', 'dauhang'); return J({ ok: true, tran: await pvView(db, t, me.id) }); }
  if (m === 'POST' && act === 'hoa') {
    if (t.n < 2) return bad('Phải đi ít nhất 1 nước mỗi bên mới xin hoà được');
    if (t.hoa && t.hoa !== toi) { await pvFinish(db, t, 'd', 'thoathuan'); return J({ ok: true, tran: await pvView(db, t, me.id) }); }
    await db.prepare("UPDATE tc_tran SET hoa=? WHERE id=? AND tt='dang'").bind(toi, t.id).run(); t.hoa = toi;
    return J({ ok: true, tran: await pvView(db, t, me.id) });
  }
  if (m === 'POST' && act === 'tuchoi') { if (t.hoa && t.hoa !== toi) await db.prepare('UPDATE tc_tran SET hoa=0 WHERE id=?').bind(t.id).run(); t.hoa = 0; return J({ ok: true, tran: await pvView(db, t, me.id) }); }
  return bad('Không rõ yêu cầu', 404);
}
async function tcRoute(db, req, p, m, ip, url) {
  await tkTables(db); await tcTables(db);
  const a = p[1];
  if (m === 'GET' && a === 'bxh') {
    const game = ['covua', 'cotuong', 'all'].includes(url.searchParams.get('game')) ? url.searchParams.get('game') : 'all';
    const ky = ['thang', 'tuan', 'all'].includes(url.searchParams.get('ky')) ? url.searchParams.get('ky') : 'all';
    const me = await tkMe(db, req);
    return J(Object.assign({ ok: true, game, ky }, await tcBxh(db, game, ky, me && me.id)));
  }
  if (m === 'GET' && a === 'bxhpv') {
    await pvTables(db);
    const game = ['covua', 'cotuong', 'all'].includes(url.searchParams.get('game')) ? url.searchParams.get('game') : 'all';
    const ky = ['thang', 'tuan', 'all'].includes(url.searchParams.get('ky')) ? url.searchParams.get('ky') : 'all';
    const me = await tkMe(db, req);
    return J(Object.assign({ ok: true, game, ky }, await pvBxh(db, game, ky, me && me.id)));
  }
  const me = await tkMe(db, req);
  if (!me) return bad(a === 'pv' ? 'Cần đăng nhập tài khoản TGU để đấu với người khác' : 'Cần đăng nhập tài khoản TGU để lên bảng xếp hạng', 401);
  if (a === 'pv') return pvRoute(db, req, p, m, me, url);
  if (m === 'GET' && a === 'toi') {
    const [cv, ct, all] = [await tcBxh(db, 'covua', 'all', me.id), await tcBxh(db, 'cotuong', 'all', me.id), await tcBxh(db, 'all', 'all', me.id)];
    const ls = await db.prepare('SELECT game,lv,kq,diem,nuoc,ts FROM tc_kq WHERE uid=? ORDER BY id DESC LIMIT 20').bind(me.id).all();
    await pvTables(db);
    const pv = await pvBxh(db, 'all', 'all', me.id);
    const pl = await db.prepare("SELECT t.game,t.kq,t.lydo,t.n,t.xong_ts ts,t.u1,u.ten dt FROM tc_tran t LEFT JOIN cc_users u ON u.id = (CASE WHEN t.u1=? THEN t.u2 ELSE t.u1 END) WHERE (t.u1=? OR t.u2=?) AND t.tt='xong' ORDER BY t.xong_ts DESC LIMIT 15").bind(me.id, me.id, me.id).all();
    const pvl = (pl.results || []).map(x => ({ game: x.game, kq: x.kq === 'd' || x.kq === 'huy' ? x.kq : (x.kq === '1') === (x.u1 === me.id) ? 'w' : 'l', lydo: x.lydo, nuoc: x.n, ts: x.ts, dt: x.dt || '?' }));
    return J({ ok: true, covua: cv.toi, cotuong: ct.toi, tong: all.toi, list: ls.results || [], pv: pv.toi, pvmin: pv.min, pvlist: pvl });
  }
  if (m === 'POST' && a === 'batdau') {
    if (!await rate(db, 'tcbd:' + me.id, 120, 3600000)) return bad('Tạo ván quá nhanh, thử lại sau', 429);
    const b = await req.json(), game = b.game, lv = +b.lv;
    if (!TC_GAME[game] || ![1, 2, 3].includes(lv)) return bad('Dữ liệu ván không hợp lệ');
    const side = game === 'covua' ? (b.side === 'b' ? 'b' : 'w') : (b.side === 'b' ? 'b' : 'r');
    const id = b64u(crypto.getRandomValues(new Uint8Array(18)));
    await db.prepare('DELETE FROM tc_van WHERE uid=? AND bd<?').bind(me.id, Date.now() - 3 * DAY).run();
    await db.prepare('INSERT INTO tc_van(id,uid,game,lv,side,bd) VALUES(?,?,?,?,?,?)').bind(id, me.id, game, lv, side, Date.now()).run();
    return J({ ok: true, van: id });
  }
  if (m === 'POST' && a === 'ketqua') {
    if (!await rate(db, 'tckq:' + me.id, 60, 3600000)) return bad('Gửi kết quả quá nhiều, thử lại sau', 429);
    const b = await req.json();
    const v = await db.prepare('SELECT * FROM tc_van WHERE id=? AND uid=?').bind(String(b.van || ''), me.id).first();
    if (!v) return bad('Không tìm thấy ván (có thể đã hết hạn)', 404);
    if (v.xong) return bad('Ván này đã được tính rồi', 409);
    if (!Array.isArray(b.moves) || b.moves.length < 2 || b.moves.length > 700) return bad('Ván cờ không hợp lệ');
    const res = tcReplay(v.game, b.moves);
    if (!res) return bad('Ván cờ chưa kết thúc hoặc có nước đi sai luật');
    const kq = res.kind === 'mate' ? (res.winner === v.side ? 'w' : 'l') : 'd';
    const myMoves = Math.ceil(b.moves.length / 2), secs = (Date.now() - v.bd) / 1000;
    if (kq === 'w' && (myMoves < 4 || secs < myMoves * 1.2)) return bad('Ván thắng quá nhanh, không được tính điểm');
    const diem = (TC_PT[kq] || [0, 0, 0, 0])[v.lv] || 0;
    const up = await db.prepare('UPDATE tc_van SET xong=1 WHERE id=? AND xong=0').bind(v.id).run();
    if (!up.meta.changes) return bad('Ván này đã được tính rồi', 409);
    await db.prepare('INSERT INTO tc_kq(uid,game,lv,kq,diem,nuoc,ts) VALUES(?,?,?,?,?,?,?)').bind(me.id, v.game, v.lv, kq, diem, b.moves.length, Date.now()).run();
    const r = await tcBxh(db, v.game, 'all', me.id);
    return J({ ok: true, kq, diem, toi: r.toi });
  }
  return bad('Không rõ yêu cầu', 404);
}
// ===== Lớp đệm cho Apps Script (đăng / đọc confession) =====
// Đọc (bootstrap, list, comments): lưu đệm ở Cloudflare vài chục giây → mọi người dùng chung 1 lượt gọi Apps Script.
// Ghi (submit, comment, feedback): chuyển thẳng tới Apps Script; nếu Apps Script nghẽn → cất vào hàng đợi D1 và tự gửi lại sau.
const CFS_TTL = { bootstrap: 30, list: 30, comments: 20 };
const CFS_QUEUE = new Set(['submit', 'comment', 'feedback']);
const CFS_PASS = new Set(['react']);
async function cfsTables(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS cfs_q(id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT, payload TEXT, ts INTEGER, tries INTEGER DEFAULT 0, err TEXT, st INTEGER DEFAULT 0, dts INTEGER)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cfs_q_st ON cfs_q(st,id)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT, ts INTEGER)')
  ]);
}
async function gasPost(payload, ms) {
  const r = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow', signal: AbortSignal.timeout(ms) });
  const t = await r.text(); let j;
  try { j = JSON.parse(t); } catch (e) { throw new Error('busy: Apps Script không trả JSON (HTTP ' + r.status + ')'); }
  return j;
}
// lỗi do nghẽn / quá tải (khác với lỗi nội dung như "quá ngắn")
const gasBusy = m => /busy|bận|quá tải|too many|invoked|quota|timeout|timed out|lock|khoá|thử lại|try again|exceeded|Service|Internal|không trả JSON|storage|dung lượng|đầy|permission|quyền truy cập|Exception/i.test(String(m || ''));
const gasMark = db => db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('gas:busy','1',?)").bind(Date.now()).run().catch(() => {});
async function cfsFlush(db, max) {
  const now = Date.now(), last = await db.prepare("SELECT v FROM cfg WHERE k='cfsq:last'").first();
  if (last && now - +last.v < 20000) return 0;
  await db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('cfsq:last',?,?)").bind(String(now), now).run();
  const rs = (await db.prepare('SELECT * FROM cfs_q WHERE st=0 ORDER BY id LIMIT ?').bind(max || 3).all()).results || [];
  let sent = 0;
  for (const q of rs) {
    let j = null, err = '';
    try { j = await gasPost(JSON.parse(q.payload), 25000); } catch (e) { err = 'busy: ' + (e.message || e); }
    if (j && j.ok) { await db.prepare('UPDATE cfs_q SET st=1, dts=?, err=NULL, tries=tries+1 WHERE id=?').bind(Date.now(), q.id).run(); sent++; continue; }
    if (j && !j.ok && !gasBusy(j.error)) { await db.prepare('UPDATE cfs_q SET st=2, err=?, dts=?, tries=tries+1 WHERE id=?').bind(String(j.error || '').slice(0, 300), Date.now(), q.id).run(); continue; }
    await db.prepare('UPDATE cfs_q SET tries=tries+1, err=? WHERE id=?').bind(String(err || (j && j.error) || '').slice(0, 300), q.id).run();
    break; // vẫn nghẽn → để lần sau
  }
  if (Math.random() < 0.05) await db.prepare('DELETE FROM cfs_q WHERE st>0 AND dts<?').bind(now - 14 * DAY).run();
  return sent;
}
// Ảnh confession lưu ở D1 riêng (tgu-anh-cfs) thay cho Google Drive
const ANH_MAX = 1500 * 1024;
async function cfsAnh(adb, db, req, p, m, ip, url, ctx) {
  if (!adb) return bad('Chưa cấu hình nơi lưu ảnh', 500);
  await adb.prepare('CREATE TABLE IF NOT EXISTS anh(id TEXT PRIMARY KEY, mime TEXT, size INTEGER, data BLOB, ts INTEGER, ip TEXT)').run();
  if (m === 'GET' && /^[A-Za-z0-9_-]{16,40}$/.test(p[2] || '')) {
    const key = new Request(url.origin + '/api/cfs/anh/' + p[2]), hit = await caches.default.match(key); if (hit) return hit;
    const r = await adb.prepare('SELECT mime,data FROM anh WHERE id=?').bind(p[2]).first();
    if (!r) return new Response('Không có ảnh', { status: 404 });
    const res = new Response(new Uint8Array(r.data), { headers: { 'content-type': r.mime, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    ctx.waitUntil(caches.default.put(key, res.clone()));
    return res;
  }
  if (m === 'POST' && !p[2]) {
    if (!await rate(db, 'cfsanh:' + ip, 40, 3600000)) return bad('Tải ảnh quá nhiều, thử lại sau', 429);
    const buf = new Uint8Array(await req.arrayBuffer());
    if (buf.length < 100) return bad('Ảnh rỗng'); if (buf.length > ANH_MAX) return bad('Ảnh quá lớn (tối đa 1,5 MB sau khi nén)', 413);
    const mime = buf[0] === 0xFF && buf[1] === 0xD8 ? 'image/jpeg' : buf[0] === 0x89 && buf[1] === 0x50 ? 'image/png' : buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57 ? 'image/webp' : '';
    if (!mime) return bad('Chỉ nhận ảnh JPG, PNG hoặc WebP');
    const id = b64u(crypto.getRandomValues(new Uint8Array(15)));
    await adb.prepare('INSERT INTO anh(id,mime,size,data,ts,ip) VALUES(?,?,?,?,?,?)').bind(id, mime, buf.length, buf, Date.now(), ip).run();
    return J({ ok: true, url: (/^https:\/\//.test(url.origin) ? 'https://tgu-confessions.pages.dev' : url.origin) + '/api/cfs/anh/' + id });
  }
  return bad('Không rõ yêu cầu', 404);
}
async function cfsRoute(db, req, p, m, ctx) {
  await cfsTables(db);
  if (m === 'GET' && p[1] === 'hangdoi') { // số bài đang chờ gửi lại (công khai, chỉ là con số)
    const r = await db.prepare('SELECT COUNT(*) n, MIN(ts) cu FROM cfs_q WHERE st=0').first();
    ctx.waitUntil(cfsFlush(db, 5).catch(() => {}));
    return J({ ok: true, cho: r.n || 0, tu: r.cu || null });
  }
  if (m !== 'POST') return bad('Không rõ yêu cầu', 404);
  const raw = await req.text(); if (raw.length > 12 * 1024 * 1024) return bad('Dữ liệu quá lớn', 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return bad('Dữ liệu không hợp lệ'); }
  const a = String(b.action || '');
  if (a === 'ping') { // thống kê lượt xem: gửi nền, bỏ qua khi Apps Script đang nghẽn
    const bz = await db.prepare("SELECT ts FROM cfg WHERE k='gas:busy'").first();
    if (!bz || Date.now() - bz.ts > 120000) ctx.waitUntil(gasPost(b, 15000).then(j => { if (!j || (!j.ok && gasBusy(j.error))) return gasMark(db); }, () => gasMark(db)));
    return J({ ok: true });
  }
  ctx.waitUntil(cfsFlush(db, 3).catch(() => {}));
  if (CFS_TTL[a]) {
    const key = new Request('https://cfs-cache.local/' + a + '/' + (a === 'comments' ? (+b.number || 0) : ''), { method: 'GET' }), cache = caches.default;
    const hit = await cache.match(key); if (hit) return hit;
    const stKey = 'cfs:st:' + a + (a === 'comments' ? ':' + (+b.number || 0) : '');
    try {
      const j = await gasPost(a === 'comments' ? { action: a, number: b.number } : { action: a }, 20000);
      if (j && j.ok) {
        const body = JSON.stringify(j), res = new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + CFS_TTL[a] } });
        ctx.waitUntil(cache.put(key, res.clone()));
        if (a !== 'comments' && body.length < 900000) ctx.waitUntil(db.prepare('INSERT OR REPLACE INTO cfg(k,v,ts) VALUES(?,?,?)').bind(stKey, body, Date.now()).run());
        return res;
      }
      if (j && !gasBusy(j.error)) return J(j);
    } catch (e) {}
    ctx.waitUntil(gasMark(db));
    // Apps Script nghẽn → trả bản đã lưu gần nhất
    const st = a !== 'comments' ? await db.prepare('SELECT v,ts FROM cfg WHERE k=?').bind(stKey).first() : null;
    if (st) { const j = JSON.parse(st.v); j.stale = true; j.staleTs = st.ts; return J(j); }
    return J({ ok: false, error: 'Máy chủ bài viết đang quá tải, thử lại sau ít phút nhé.' }, 503);
  }
  if (CFS_QUEUE.has(a) || CFS_PASS.has(a)) {
    let j = null, err = '';
    try { j = await gasPost(b, a === 'submit' ? 28000 : 15000); } catch (e) { err = String(e.message || e); }
    if (j && (j.ok || !gasBusy(j.error))) {
      if (j.ok && a === 'comment') ctx.waitUntil(caches.default.delete(new Request('https://cfs-cache.local/comments/' + (+b.number || 0))));
      return J(j);
    }
    ctx.waitUntil(gasMark(db));
    if (CFS_QUEUE.has(a) && raw.length < 1800000) {
      const ip = req.headers.get('cf-connecting-ip') || '';
      if (!await rate(db, 'cfsq:' + ip, 6, 3600000)) return J({ ok: false, error: 'Bạn đã gửi nhiều lần trong lúc hệ thống bận, chờ chút rồi thử lại nhé.' }, 429);
      await db.prepare('INSERT INTO cfs_q(action,payload,ts) VALUES(?,?,?)').bind(a, raw, Date.now()).run();
      return J({ ok: true, queued: true, message: a === 'submit' ? 'Hệ thống đang đông nên bài của bạn được xếp hàng — sẽ tự gửi tới ban quản trị trong ít phút, bạn không cần gửi lại.' : 'Đã nhận, sẽ tự gửi khi hệ thống bớt đông.' });
    }
    return J({ ok: false, error: (j && j.error) || 'Máy chủ bài viết đang quá tải, thử lại sau ít phút nhé.' }, 503);
  }
  return bad('Thao tác không được hỗ trợ qua lớp đệm', 400);
}
// ===== Giọng đọc AI (Taogiongai.com) — khoá API giữ trên máy chủ (biến môi trường TAOGIONG_KEY) =====
const TG = 'https://api.taogiongai.com', TG_MAX = 1500;
const TG_LIM = { chars: 3000, tts: 5, hoithoai: 5, doigiong: 3, chuchu: 5, longtieng: 1 }; // mỗi người / 24 giờ
const TG_SIZE = { doigiong: 10, chuchu: 20, longtieng: 30 }; // MB
const TG_PROV = { capcut: { model: 'capcut' }, minimax: { model: 'speech-2.8-hd' }, elevenlabs: { model: 'eleven_v3' } };
const TG_MM_LANG = { vi: 'Vietnamese', en: 'English', zh: 'Chinese (Mandarin)', ja: 'Japanese', ko: 'Korean', th: 'Thai', fr: 'French' };
async function tgFetch(env, path, init) {
  init = init || {}; const h = Object.assign({ 'xi-api-key': env.TAOGIONG_KEY }, init.headers || {});
  if (!(init.body instanceof FormData) && init.body) h['content-type'] = 'application/json';
  const r = await fetch(TG + path, Object.assign({}, init, { headers: h }));
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { j = { error: t.slice(0, 200) }; }
  return { s: r.status, j };
}
const tgErr = r => String(r.j.error || r.j.detail || r.j.message || r.s).slice(0, 200);
function tgVS(prov, b) {
  const sp = +b.speed || 1, pitch = Math.min(12, Math.max(-12, Math.round(+b.pitch || 0)));
  if (prov === 'elevenlabs') return { stability: 0.5, speed: Math.min(1.2, Math.max(.7, sp)) };
  if (prov === 'minimax') return { speed: Math.min(2, Math.max(.5, sp)), pitch, vol: 1 };
  return { speed: Math.min(2, Math.max(.5, sp)), pitch };
}
const tgLang = (prov, l) => prov === 'minimax' ? (TG_MM_LANG[l] || 'Vietnamese') : (/^[a-z]{2,3}$/.test(l || '') ? l : 'vi');
async function tgUsed(db, uid) {
  const r = await db.prepare("SELECT kind, COUNT(*) n, COALESCE(SUM(chars),0) c FROM ai_giong WHERE uid=? AND ts>? GROUP BY kind").bind(uid, Date.now() - DAY).all();
  const u = { chars: 0, tts: 0, hoithoai: 0, doigiong: 0, chuchu: 0, longtieng: 0 };
  for (const x of r.results || []) { const k = x.kind || 'tts'; if (k === 'tts' || k === 'hoithoai') u.chars += x.c; u[k] = (u[k] || 0) + x.n; }
  return u;
}
async function giongRoute(db, env, req, p, m, url, ctx) {
  if (!env.TAOGIONG_KEY) return bad('Công cụ giọng đọc chưa được cấu hình khoá API', 503);
  const a = p[2];
  if (m === 'GET' && a === 'voices') { // danh sách giọng theo nhà cung cấp (lưu đệm 1 giờ)
    const prov = TG_PROV[url.searchParams.get('prov')] ? url.searchParams.get('prov') : 'capcut';
    const lang = /^[a-z]{2}$/.test(url.searchParams.get('lang') || '') ? url.searchParams.get('lang') : 'vi';
    const key = new Request('https://giong.local/v2/' + prov + '/' + lang), hit = await caches.default.match(key); if (hit) return hit;
    let r, list = [];
    if (prov === 'capcut') { r = await tgFetch(env, '/v1/capcut/system-voices?page=1&page_size=100&language=' + lang); list = (r.j.voice_list || []).map(v => ({ id: v.voice_id, ten: v.name, gioitinh: v.gender, anh: v.image_url, nghe: v.preview_url, the: v.tags || [] })); }
    else if (prov === 'minimax') { r = await tgFetch(env, '/v1/minimax/system-voices?page=1&page_size=100&language=' + encodeURIComponent(TG_MM_LANG[lang] || 'Vietnamese')); list = (r.j.voice_list || []).map(v => ({ id: v.uniq_id || v.voice_id, ten: v.voice_name, gioitinh: (v.tag_list || []).indexOf('Female') > -1 ? 'Female' : (v.tag_list || []).indexOf('Male') > -1 ? 'Male' : '', anh: v.cover_url, nghe: v.sample_audio, the: (v.tag_list || []).slice(1, 4) })); }
    else { r = await tgFetch(env, '/v1/shared-voices?page_size=60&sort=trending&required_languages=' + lang); list = (r.j.voices || []).map(v => ({ id: v.voice_id, ten: v.name, gioitinh: v.gender === 'female' ? 'Female' : v.gender === 'male' ? 'Male' : '', anh: v.image_url || '', nghe: v.preview_url, the: [v.accent, v.use_case, v.descriptive].filter(Boolean).slice(0, 3) })); }
    if (r.s !== 200) return bad('Không tải được danh sách giọng (' + r.s + ': ' + tgErr(r) + ')', 502);
    const res = J({ ok: true, voices: list }); res.headers.set('cache-control', 'public, max-age=3600'); ctx.waitUntil(caches.default.put(key, res.clone())); return res;
  }
  await tkTables(db); const me = await tkMe(db, req);
  if (!me) return bad('Cần đăng nhập tài khoản TGU để dùng công cụ giọng nói AI', 401);
  await db.prepare('CREATE TABLE IF NOT EXISTS ai_giong(id TEXT PRIMARY KEY, uid INTEGER, chars INTEGER, ts INTEGER)').run();
  try { await db.prepare("ALTER TABLE ai_giong ADD COLUMN kind TEXT DEFAULT 'tts'").run(); } catch (e) {}
  const used = await tgUsed(db, me.id);
  const own = (id, kind) => db.prepare('INSERT INTO ai_giong(id,uid,chars,ts,kind) VALUES(?,?,?,?,?)').bind(id, me.id, kind === 'tts' || kind === 'hoithoai' ? used._c || 0 : 0, Date.now(), kind).run();
  if (m === 'GET' && a === 'han-muc') return J({ ok: true, da_dung: used, toi_da: TG_LIM, moi_lan: TG_MAX, file_mb: TG_SIZE });
  if (m === 'POST' && a === 'tao') { // đọc văn bản
    const b = await req.json(), text = String(b.text || '').trim(), voice = String(b.voice || ''), prov = TG_PROV[b.prov] ? b.prov : 'capcut';
    if (text.length < 2) return bad('Nhập nội dung cần đọc'); if (text.length > TG_MAX) return bad('Tối đa ' + TG_MAX + ' ký tự mỗi lần');
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(voice)) return bad('Chọn giọng đọc');
    if (used.tts >= TG_LIM.tts) return bad('Hôm nay bạn đã dùng hết ' + TG_LIM.tts + ' lượt đọc văn bản. Quay lại sau 24 giờ nhé.', 429);
    if (used.chars + text.length > TG_LIM.chars) return bad('Bạn đã dùng ' + used.chars + '/' + TG_LIM.chars + ' ký tự trong 24 giờ qua.', 429);
    const r = await tgFetch(env, '/v1/text-to-speech/' + encodeURIComponent(voice), { method: 'POST', body: JSON.stringify({ text, provider: prov, model_id: TG_PROV[prov].model, language_code: tgLang(prov, b.lang), voice_settings: tgVS(prov, b), export_transcript: !!b.srt }) });
    if ((r.s !== 202 && r.s !== 200) || !r.j.id) return bad('Máy chủ giọng đọc báo lỗi: ' + tgErr(r), 502);
    used._c = text.length; await own(r.j.id, 'tts'); return J({ ok: true, id: r.j.id, kind: 'tts' });
  }
  if (m === 'POST' && a === 'hoithoai') { // hội thoại nhiều giọng: lines [{ten, voice, prov}], text "Ten: câu"
    const b = await req.json(), text = String(b.text || '').trim(), sp = b.speakers || {}, names = Object.keys(sp).slice(0, 6);
    if (names.length < 2) return bad('Cần ít nhất 2 người nói');
    if (used.hoithoai >= TG_LIM.hoithoai) return bad('Hôm nay bạn đã dùng hết ' + TG_LIM.hoithoai + ' lượt hội thoại. Quay lại sau 24 giờ nhé.', 429); if (text.length > TG_MAX * 2) return bad('Kịch bản tối đa ' + TG_MAX * 2 + ' ký tự');
    if (used.chars + text.length > TG_LIM.chars) return bad('Bạn đã dùng ' + used.chars + '/' + TG_LIM.chars + ' ký tự trong 24 giờ qua.', 429);
    const speakers = {};
    for (const n of names) {
      if (!/^[\p{L}\p{N} _-]{1,20}$/u.test(n)) return bad('Tên người nói không hợp lệ: ' + n);
      const c = sp[n] || {}, prov = TG_PROV[c.prov] ? c.prov : 'capcut';
      if (!/^[A-Za-z0-9_-]{3,80}$/.test(c.voice || '')) return bad('Chọn giọng cho ' + n);
      speakers[n] = { provider: prov, voice_id: c.voice, model_id: TG_PROV[prov].model, language_code: tgLang(prov, b.lang), voice_settings: tgVS(prov, c) };
    }
    const r = await tgFetch(env, '/v1/dialogue', { method: 'POST', body: JSON.stringify({ text, speakers, pause_between_turns: Math.min(3, Math.max(0, +b.pause || .4)) }) });
    if ((r.s !== 202 && r.s !== 200) || !r.j.id) return bad('Máy chủ giọng đọc báo lỗi: ' + tgErr(r), 502);
    used._c = text.length; await own(r.j.id, 'hoithoai'); return J({ ok: true, id: r.j.id, kind: 'hoithoai' });
  }
  if (m === 'POST' && (a === 'doigiong' || a === 'chuchu' || a === 'longtieng')) { // tác vụ có tải file lên
    if (used[a] >= TG_LIM[a]) return bad('Hôm nay bạn đã dùng hết ' + TG_LIM[a] + ' lượt cho tính năng này. Quay lại sau 24 giờ nhé.', 429);
    const fd = await req.formData(), f = fd.get('file');
    if (!f || typeof f === 'string') return bad('Chọn file âm thanh / video');
    if (f.size > TG_SIZE[a] * 1048576) return bad('File quá lớn (tối đa ' + TG_SIZE[a] + ' MB)');
    let r, kind = a;
    if (a === 'doigiong') {
      const v = String(fd.get('voice') || ''); if (!/^[A-Za-z0-9_-]{3,80}$/.test(v)) return bad('Chọn giọng muốn đổi sang (ElevenLabs)');
      const o = new FormData(); o.append('audio', f, f.name || 'audio.mp3'); o.append('voice_id', v); o.append('remove_background_noise', fd.get('noise') === '1' ? 'true' : 'false');
      r = await tgFetch(env, '/v1/voice-changer', { method: 'POST', body: o });
    } else if (a === 'chuchu') {
      const o = new FormData(); o.append('file', f, f.name || 'audio.mp3'); o.append('language_code', /^[a-z]{2,3}$/.test(fd.get('lang') || '') ? fd.get('lang') : 'vi');
      o.append('additional_formats', 'srt'); o.append('tag_audio_events', 'false'); if (fd.get('nguoi') === '1') o.append('diarize', 'true');
      r = await tgFetch(env, '/v1/speech-to-text', { method: 'POST', body: o });
    } else {
      const v = String(fd.get('voice') || ''), prov = ['minimax', 'elevenlabs', 'capcut'].indexOf(fd.get('prov')) > -1 ? fd.get('prov') : 'minimax';
      const src = String(fd.get('src') || ''), dst = String(fd.get('dst') || '');
      if (!/^[a-z]{2,3}$/.test(src) || !/^[a-z]{2,3}$/.test(dst)) return bad('Chọn ngôn ngữ gốc và ngôn ngữ đích');
      if (!/^[A-Za-z0-9_-]{3,80}$/.test(v)) return bad('Chọn giọng lồng tiếng');
      const init = await tgFetch(env, '/v1/aidubbing/upload/init', { method: 'POST' });
      if (init.s !== 200 || !init.j.upload_id) return bad('Không mở được phiên tải lên: ' + tgErr(init), 502);
      const ch = new FormData(); ch.append('upload_id', init.j.upload_id); ch.append('index', '0'); ch.append('chunk', f, f.name || 'source');
      const up = await tgFetch(env, '/v1/aidubbing/upload/chunk', { method: 'POST', body: ch });
      if (up.s !== 200) return bad('Tải file lên thất bại: ' + tgErr(up), 502);
      const c = new FormData(); c.append('upload_id', init.j.upload_id); c.append('total_chunks', '1'); c.append('filename', f.name || 'source'); c.append('content_type', f.type || '');
      c.append('target_language', dst); c.append('source_language', src); c.append('provider', prov); c.append('voice_id', v);
      r = await tgFetch(env, '/v1/aidubbing/upload/complete', { method: 'POST', body: c });
    }
    const id = r.j.task_id || r.j.id;
    if ((r.s !== 202 && r.s !== 200) || !id) return bad('Máy chủ giọng nói báo lỗi: ' + tgErr(r), r.s === 402 ? 402 : 502);
    await own(id, kind); return J({ ok: true, id, kind });
  }
  if (m === 'GET' && a === 'ket-qua' && /^[A-Za-z0-9-]{8,60}$/.test(p[3] || '')) {
    const row = await db.prepare('SELECT kind FROM ai_giong WHERE id=? AND uid=?').bind(p[3], me.id).first(); if (!row) return bad('Không tìm thấy', 404);
    const path = { tts: '/v1/history/', hoithoai: '/v1/history/', doigiong: '/v1/voice-changer/history/', chuchu: '/v1/speech-to-text/', longtieng: '/v1/aidubbing/history/' }[row.kind || 'tts'];
    const r = await tgFetch(env, path + p[3]), t = r.j, res = t.result || {};
    const srt = res.srt_url || ((res.additional_formats || []).filter(x => x.file_extension === 'srt')[0] || {}).content || null;
    return J({ ok: true, kind: row.kind, status: t.status, progress: t.progress || 0, audio: res.audio_url || null, text: res.text || null, srt, error: t.error || t.detail_error || null });
  }
  return bad('Không rõ yêu cầu', 404);
}
// ===== Tạo ảnh AI (Cloudflare Workers AI — FLUX.1 schnell), cần đăng nhập, giới hạn mỗi ngày =====
const ANHAI_DAY = 5; // giai đoạn thử nghiệm: tối đa 5 lượt/ngày mỗi tính năng AI
async function anhAiRoute(db, env, req, p, m, url) {
  if (!env.AI) return bad('Chưa bật Workers AI cho web', 503);
  await tkTables(db); const me = await tkMe(db, req);
  await db.prepare('CREATE TABLE IF NOT EXISTS ai_anh(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, prompt TEXT, ts INTEGER)').run();
  const used = me ? (await db.prepare('SELECT COUNT(*) n FROM ai_anh WHERE uid=? AND ts>?').bind(me.id, Date.now() - DAY).first()).n : 0;
  if (m === 'GET' && p[2] === 'han-muc') return J({ ok: true, da_dung: used, toi_da: ANHAI_DAY, dang_nhap: !!me });
  if (!me) return bad('Cần đăng nhập tài khoản TGU để tạo ảnh AI', 401);
  if (m !== 'POST' || p[2] !== 'tao') return bad('Không rõ yêu cầu', 404);
  if (used >= ANHAI_DAY) return bad('Hôm nay bạn đã tạo đủ ' + ANHAI_DAY + ' ảnh. Quay lại sau 24 giờ nhé.', 429);
  const b = await req.json(); let prompt = String(b.prompt || '').trim().replace(/\s+/g, ' ');
  if (prompt.length < 3) return bad('Mô tả bức ảnh bạn muốn tạo'); if (prompt.length > 1500) return bad('Mô tả tối đa 1500 ký tự');
  const style = { anime: ', anime style, vibrant colors, detailed illustration', thuc: ', photorealistic, highly detailed, natural lighting, 4k photo', tranh: ', digital painting, artstation, soft brush strokes', '3d': ', 3d render, pixar style, soft lighting', logo: ', flat vector logo, minimal, clean background' }[b.style] || '';
  let en = prompt;
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(prompt)) { // dịch tiếng Việt sang tiếng Anh cho mô hình hiểu tốt hơn
    try { const t = await env.AI.run('@cf/meta/m2m100-1.2b', { text: prompt, source_lang: 'vietnamese', target_lang: 'english' }); if (t && t.translated_text) en = t.translated_text; } catch (e) {}
  }
  const steps = Math.min(8, Math.max(4, +b.steps || 6));
  let out;
  try { out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: en + style, steps }); }
  catch (e) { return bad('Máy tạo ảnh đang bận hoặc mô tả không hợp lệ: ' + String(e.message || e).slice(0, 160), 502); }
  if (!out || !out.image) return bad('Không nhận được ảnh, thử lại nhé', 502);
  await db.prepare('INSERT INTO ai_anh(uid,prompt,ts) VALUES(?,?,?)').bind(me.id, prompt.slice(0, 1500), Date.now()).run();
  return J({ ok: true, image: 'data:image/jpeg;base64,' + out.image, en, con: ANHAI_DAY - used - 1 });
}
// ===== Tạo content AI (Workers AI — LLM), cần đăng nhập, giới hạn mỗi ngày =====
const CONTENT_DAY = 5; // mỗi tính năng (content / prompt video / prompt ảnh) tính riêng 5 lượt/ngày
const CT_LOAI = { caption: 'caption mạng xã hội (Facebook/Instagram/TikTok), có emoji vừa phải và 3–6 hashtag', baidang: 'bài đăng Facebook hoàn chỉnh có tiêu đề cuốn hút, thân bài chia đoạn ngắn và lời kêu gọi hành động', kichban: 'kịch bản video ngắn (TikTok/Reels) chia theo từng cảnh: thời lượng, hình ảnh, lời thoại, chữ trên màn hình', email: 'email hoàn chỉnh có dòng Tiêu đề, lời chào, nội dung, lời kết và chữ ký', thuyettrinh: 'dàn ý bài thuyết trình theo từng slide: tiêu đề slide, 3–5 gạch đầu dòng và lời nói gợi ý cho người trình bày' };
const CT_GIONG = { thanthien: 'thân thiện, gần gũi', chuyennghiep: 'chuyên nghiệp, lịch sự', haihuoc: 'hài hước, dí dỏm', truyencamhung: 'truyền cảm hứng', ngangon: 'ngắn gọn, súc tích' };
const CT_DAI = { ngan: 'ngắn (khoảng 60–100 chữ)', vua: 'vừa (khoảng 150–250 chữ)', dai: 'dài và chi tiết (khoảng 350–500 chữ)' };
async function contentAiRoute(db, env, req, p, m) {
  if (!env.AI) return bad('Chưa bật Workers AI cho web', 503);
  await tkTables(db); const me = await tkMe(db, req);
  await db.prepare('CREATE TABLE IF NOT EXISTS ai_content(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, loai TEXT, ts INTEGER)').run();
  const tinh = (p[2] === 'han-muc' ? p[3] : p[2]) || ''; // mỗi tính năng một hạn mức riêng
  const nhom = tinh === 'video-prompt' || tinh === 'anh-prompt' ? "loai='" + tinh + "'" : "loai NOT IN ('video-prompt','anh-prompt')";
  const used = me ? (await db.prepare('SELECT COUNT(*) n FROM ai_content WHERE uid=? AND ts>? AND ' + nhom).bind(me.id, Date.now() - DAY).first()).n : 0;
  if (m === 'GET' && p[2] === 'han-muc') return J({ ok: true, da_dung: used, toi_da: CONTENT_DAY, dang_nhap: !!me });
  if (!me) return bad('Cần đăng nhập tài khoản TGU để dùng Tạo content AI', 401);
  if (m === 'POST' && (p[2] === 'video-prompt' || p[2] === 'anh-prompt')) {
    const isAnh = p[2] === 'anh-prompt';
    if (used >= CONTENT_DAY) return bad('Hôm nay bạn đã dùng đủ ' + CONTENT_DAY + ' lượt AI. Quay lại sau 24 giờ nhé.', 429);
    const b = await req.json(); const nhap = String(b.nhap || '').trim().slice(0, 2500); const model = String(b.model || 'Veo 3').slice(0, 40);
    if (nhap.length < 10) return bad('Mô tả video còn quá ngắn');
    const sys = isAnh ? 'You are an expert prompt engineer for AI image generators (Google Nano Banana / Gemini, Midjourney, FLUX, ChatGPT image / DALL-E, Ideogram, Stable Diffusion). Rewrite the user brief into ONE optimized prompt for ' + model + '. Rules: write in English as one rich paragraph ordered as: subject (detailed, consistent character description), action/pose, setting, composition & camera/lens, lighting, color palette, mood, art style, quality keywords. If the model is Midjourney append parameters like --ar and --v 7 / --style raw when suitable; for Stable Diffusion use comma-separated tags. Keep any text that must appear in the image EXACTLY as given, in quotes. If the brief says to use an uploaded reference image, keep that instruction (keep face/product 100% identical). Add a final line starting with "Negative:" listing things to avoid. Then add a line "---" and a short Vietnamese explanation (2-3 bullet points) of what you optimized. Do not invent brand names or real people.' : 'You are an expert prompt engineer for AI video generators (Google Veo 3, Kling, Sora, Runway Gen-4, Hailuo MiniMax, Pika). Rewrite the user brief into ONE optimized prompt for ' + model + '. Rules: write the visual prompt in English as one flowing paragraph ordered as: shot type & camera movement, subject (detailed, consistent character description), action, setting, lighting, mood, style, aspect ratio and duration. Keep any spoken dialogue EXACTLY in Vietnamese inside quotes and describe the voice (gender, accent, tone) when dialogue exists (Veo 3 supports audio; for other models mention dialogue as lip-sync action only). Add a final line starting with "Negative:" listing things to avoid. Then add a line "---" and a short Vietnamese explanation (2-3 bullet points) of what you optimized. Do not invent brand names or real people.';
    let out = '';
    for (const mdl of ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-3-12b-it']) {
      try { const r = await env.AI.run(mdl, { messages: [{ role: 'system', content: sys }, { role: 'user', content: nhap }], max_tokens: 1200, temperature: 0.6 }); out = String((r && r.response) || '').trim(); if (out) break; } catch (e) {}
    }
    if (!out) return bad('AI đang bận, thử lại sau ít giây nhé', 502);
    await db.prepare('INSERT INTO ai_content(uid,loai,ts) VALUES(?,?,?)').bind(me.id, p[2], Date.now()).run();
    return J({ ok: true, text: out, con: CONTENT_DAY - used - 1 });
  }
  if (m !== 'POST' || p[2] !== 'tao') return bad('Không rõ yêu cầu', 404);
  if (used >= CONTENT_DAY) return bad('Hôm nay bạn đã dùng đủ ' + CONTENT_DAY + ' lượt. Quay lại sau 24 giờ nhé.', 429);
  const b = await req.json();
  const chude = String(b.chude || '').trim().slice(0, 1500), them = String(b.them || '').trim().slice(0, 600);
  if (chude.length < 4) return bad('Nhập chủ đề hoặc nội dung chính bạn muốn viết');
  const loai = CT_LOAI[b.loai] ? b.loai : 'caption', giong = CT_GIONG[b.giong] || CT_GIONG.thanthien, dai = CT_DAI[b.dai] || CT_DAI.vua;
  const n = Math.min(3, Math.max(1, +b.so || 1));
  const sys = 'Bạn là chuyên gia viết nội dung tiếng Việt cho sinh viên Trường Đại học Tiền Giang (TGU). Luôn viết bằng tiếng Việt có dấu, tự nhiên, đúng chính tả, không bịa số liệu hay thông tin cá nhân. Không viết nội dung xúc phạm, sai sự thật hay vi phạm pháp luật. Chỉ trả về nội dung, không giải thích thêm.';
  const user = 'Viết ' + CT_LOAI[loai] + '.\nChủ đề / thông tin chính: ' + chude + (them ? '\nYêu cầu thêm: ' + them : '') + '\nGiọng văn: ' + giong + '.\nĐộ dài: ' + dai + '.' + (n > 1 ? '\nViết ' + n + ' phiên bản khác nhau, mỗi phiên bản bắt đầu bằng dòng "--- Phiên bản X ---".' : '');
  let out = '';
  for (const model of ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-3-12b-it']) {
    try { const r = await env.AI.run(model, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 1800, temperature: 0.8 }); out = String((r && (r.response || r.result && r.result.response)) || '').trim(); if (out) break; } catch (e) {}
  }
  if (!out) return bad('AI đang bận, thử lại sau ít giây nhé', 502);
  await db.prepare('INSERT INTO ai_content(uid,loai,ts) VALUES(?,?,?)').bind(me.id, loai, Date.now()).run();
  return J({ ok: true, text: out, con: CONTENT_DAY - used - 1 });
}
// ===== Tóm tắt & dịch AI (Workers AI — LLM), cần đăng nhập, giới hạn mỗi ngày =====
const TOMTAT_DAY = 5;
const TT_KIEU = { ngan: 'một đoạn tóm tắt ngắn gọn 3–5 câu nêu ý quan trọng nhất', y: 'danh sách 5–10 gạch đầu dòng các ý chính, mỗi ý một dòng', chitiet: 'bản tóm tắt chi tiết chia theo từng phần/mục có tiêu đề nhỏ, giữ số liệu và thuật ngữ quan trọng', onthi: 'đề cương ôn tập: các khái niệm/định nghĩa, ý chính cần nhớ, và 5 câu hỏi tự kiểm tra kèm đáp án ngắn', tukhoa: 'một câu tóm tắt chung, sau đó 8–12 từ khoá/thuật ngữ quan trọng kèm giải thích ngắn' };
const TT_NN = { vi: 'tiếng Việt', en: 'English', zh: '中文 (Chinese, simplified)', ja: '日本語 (Japanese)', ko: '한국어 (Korean)', fr: 'Français (French)' };
const TT_LLM = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-3-12b-it'];
async function ttRun(env, sys, user, max) {
  for (const mdl of TT_LLM) {
    try { const r = await env.AI.run(mdl, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: max || 1500, temperature: 0.3 }); const o = String((r && (r.response || r.result && r.result.response)) || '').trim(); if (o) return o; } catch (e) {}
  }
  return '';
}
function ttChia(t, n) { // cắt văn bản thành các đoạn ~n ký tự theo ranh giới đoạn/câu
  const out = []; let cur = '';
  for (const para of t.split(/\n{2,}|(?<=[.!?。])\s+/)) {
    if (cur && (cur.length + para.length) > n) { out.push(cur); cur = ''; }
    if (para.length > n) { for (let i = 0; i < para.length; i += n) out.push(para.slice(i, i + n)); continue; }
    cur += (cur ? '\n' : '') + para;
  }
  if (cur.trim()) out.push(cur); return out;
}
async function tomTatRoute(db, env, req, p, m) {
  if (!env.AI) return bad('Chưa bật Workers AI cho web', 503);
  await tkTables(db); const me = await tkMe(db, req);
  await db.prepare('CREATE TABLE IF NOT EXISTS ai_tomtat(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, loai TEXT, n INTEGER, ts INTEGER)').run();
  const used = me ? (await db.prepare('SELECT COUNT(*) n FROM ai_tomtat WHERE uid=? AND ts>?').bind(me.id, Date.now() - DAY).first()).n : 0;
  if (m === 'GET' && p[2] === 'han-muc') return J({ ok: true, da_dung: used, toi_da: TOMTAT_DAY, dang_nhap: !!me });
  if (!me) return bad('Cần đăng nhập tài khoản TGU để dùng Tóm tắt & dịch AI', 401);
  if (m !== 'POST' || !['tom-tat', 'dich', 'hoi'].includes(p[2])) return bad('Không rõ yêu cầu', 404);
  if (used >= TOMTAT_DAY) return bad('Hôm nay bạn đã dùng đủ ' + TOMTAT_DAY + ' lượt. Quay lại sau 24 giờ nhé.', 429);
  const b = await req.json();
  const text = String(b.text || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 30) return bad('Văn bản quá ngắn — dán hoặc mở tài liệu cần xử lý');
  const nn = TT_NN[b.nn] ? b.nn : 'vi', tenNN = TT_NN[nn];
  let out = '';
  if (p[2] === 'tom-tat') {
    if (text.length > 40000) return bad('Tài liệu quá dài (tối đa 40.000 ký tự mỗi lần) — hãy chọn bớt trang');
    const kieu = TT_KIEU[b.kieu] ? b.kieu : 'y', them = String(b.them || '').trim().slice(0, 400);
    const sys = 'You are an expert academic assistant for Vietnamese university students. You summarize documents faithfully: never invent facts, numbers or citations that are not in the text. Always answer in ' + tenNN + '. Use plain text with simple markdown (## headings, - bullets, **bold**). Output only the summary.';
    let src = text;
    const parts = ttChia(text, 9000);
    if (parts.length > 1) { // tóm tắt từng phần rồi gộp
      const notes = (await Promise.all(parts.slice(0, 5).map((pt, i) => ttRun(env, sys, 'This is part ' + (i + 1) + '/' + parts.length + ' of a document. Write detailed notes (bullets) of every important idea, definition and number in this part:\n\n' + pt, 1000).then(o => o ? '### Phần ' + (i + 1) + '\n' + o : '')))).filter(Boolean);
      if (!notes.length) return bad('AI đang bận, thử lại sau ít giây nhé', 502);
      src = notes.join('\n\n');
    }
    out = await ttRun(env, sys, 'Viết ' + TT_KIEU[kieu] + ' cho tài liệu sau' + (parts.length > 1 ? ' (đây là ghi chú đã rút ra từ các phần của tài liệu)' : '') + '.' + (them ? '\nYêu cầu thêm: ' + them : '') + '\nNgôn ngữ trả lời: ' + tenNN + '.\n\n"""\n' + src + '\n"""', 1800);
  } else if (p[2] === 'dich') {
    if (text.length > 15000) return bad('Văn bản quá dài để dịch một lần (tối đa 15.000 ký tự)');
    const giong = { tunhien: 'natural and fluent', hocthuat: 'formal academic', sat: 'close to the original wording' }[b.giong] || 'natural and fluent';
    const sys = 'You are a professional translator. Translate the user text into ' + tenNN + ' with a ' + giong + ' style. Preserve meaning, numbers, names, line breaks, bullet lists and markdown. Keep technical terms accurate (you may add the original term in parentheses the first time when helpful). Output ONLY the translation, no notes, no quotes.';
    const res = await Promise.all(ttChia(text, 3500).map(part => ttRun(env, sys, part, 2000)));
    if (res.some(o => !o)) return bad('AI đang bận, thử lại sau ít giây nhé', 502);
    out = res.join('\n\n');
  } else {
    if (text.length > 40000) return bad('Tài liệu quá dài (tối đa 40.000 ký tự)');
    const q = String(b.hoi || '').trim().slice(0, 600); if (q.length < 3) return bad('Nhập câu hỏi về tài liệu');
    const sys = 'You answer questions strictly based on the provided document. If the answer is not in the document, say so clearly. Quote short relevant passages when useful. Answer in ' + tenNN + '.';
    const src = text.length > 24000 ? text.slice(0, 24000) : text;
    out = await ttRun(env, sys, 'Tài liệu:\n"""\n' + src + '\n"""\n\nCâu hỏi: ' + q, 1200);
  }
  if (!out) return bad('AI đang bận, thử lại sau ít giây nhé', 502);
  await db.prepare('INSERT INTO ai_tomtat(uid,loai,n,ts) VALUES(?,?,?,?)').bind(me.id, p[2], text.length, Date.now()).run();
  return J({ ok: true, text: out, con: TOMTAT_DAY - used - 1 });
}
// ===== Tải video: gói Pro trả bằng điểm (1 điểm = 1.000đ). YouTube & Facebook miễn phí; trang khác cần Pro =====
const VD_GOI = { ngay: { diem: 20, ms: DAY, ten: 'Pro 1 ngày' }, nam: { diem: 99, ms: 365 * DAY, ten: 'Pro 1 năm' } };
async function vdThuPhi(db) { // Quản trị › Công cụ › bật/tắt thu phí Tải video (mặc định: bật)
  try { const r = await db.prepare("SELECT v FROM cfg WHERE k='congcu_full'").first(); const o = r ? JSON.parse(r.v) : null; return !(o && o.phi && o.phi.video_thu_phi === false); } catch (e) { return true; }
}
async function videoRoute(db, req, p, m, url) {
  await tkTables(db);
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS vd_pro(uid INTEGER PRIMARY KEY, het INTEGER, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS vd_ve(h TEXT PRIMARY KEY, uid INTEGER, exp INTEGER)')
  ]);
  const a = p[2], now = Date.now();
  if (m === 'GET' && a === 'kiem-tra') { // máy chủ tải video gọi để xác minh vé Pro
    if (!(await vdThuPhi(db))) return J({ ok: true, pro: true, mien_phi: true }); // đang tắt thu phí: mọi trang miễn phí
    const ve = url.searchParams.get('ve') || ''; if (ve.length < 30 || ve.length > 80) return J({ ok: true, pro: false });
    const r = await db.prepare('SELECT v.exp, p.het FROM vd_ve v JOIN vd_pro p ON p.uid=v.uid WHERE v.h=?').bind(await sha(ve)).first();
    return J({ ok: true, pro: !!(r && r.exp > now && r.het > now) });
  }
  const me = await tkMe(db, req);
  const pro = me ? await db.prepare('SELECT het FROM vd_pro WHERE uid=?').bind(me.id).first() : null, het = pro && pro.het > now ? pro.het : 0;
  const thuPhi = await vdThuPhi(db);
  if (m === 'GET' && a === 'trang-thai') return J({ ok: true, thu_phi: thuPhi, dang_nhap: !!me, diem: me ? me.diem || 0 : 0, pro_het: het, goi: VD_GOI });
  if (!me) return bad('Cần đăng nhập tài khoản TGU', 401);
  if (m === 'POST' && a === 'mua') {
    if (!thuPhi) return bad('Tải video đang miễn phí cho mọi trang — không cần mua Pro');
    const b = await req.json().catch(() => ({})), g = VD_GOI[b.goi]; if (!g) return bad('Chọn gói Pro');
    const dec = await db.prepare('UPDATE cc_users SET diem=diem-? WHERE id=? AND diem>=?').bind(g.diem, me.id, g.diem).run();
    if (dec.meta.changes !== 1) return bad('Không đủ điểm: ' + g.ten + ' cần ' + g.diem + ' điểm, bạn đang có ' + (me.diem || 0) + ' điểm. Hãy nạp thêm điểm.', 402);
    const moi = Math.max(now, het) + g.ms;
    await db.batch([
      db.prepare('INSERT INTO vd_pro(uid,het,ts) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET het=excluded.het, ts=excluded.ts').bind(me.id, moi, now),
      db.prepare("INSERT INTO cc_tx(uid,loai,diem,tt,ma,ghichu,ts) VALUES(?,'video',?,'xong','',?,?)").bind(me.id, -g.diem, 'Tải video — ' + g.ten, now)
    ]);
    return J({ ok: true, pro_het: moi, diem: (me.diem || 0) - g.diem });
  }
  if (m === 'POST' && a === 've') { // vé ngắn hạn để gửi kèm yêu cầu tới máy chủ tải video
    if (!het) return bad('Bạn chưa có gói Pro hoặc gói đã hết hạn', 402);
    const ve = b64u(crypto.getRandomValues(new Uint8Array(32)));
    await db.batch([db.prepare('DELETE FROM vd_ve WHERE exp<?').bind(now), db.prepare('INSERT INTO vd_ve(h,uid,exp) VALUES(?,?,?)').bind(await sha(ve), me.id, Math.min(het, now + 2 * 3600e3))]);
    return J({ ok: true, ve, pro_het: het });
  }
  return bad('Không rõ yêu cầu', 404);
}
// ===== Tài khoản Công cụ: đăng ký / đăng nhập / điểm (1 điểm = 1.000đ) / nạp / lịch sử =====
const TK_SESS = 60 * DAY;
const tkPhone = s => { s = String(s || '').replace(/[\s.()-]/g, ''); if (s.startsWith('+84')) s = '0' + s.slice(3); else if (s.startsWith('84') && s.length === 11) s = '0' + s.slice(2); return /^0[35789]\d{8}$/.test(s) ? s : ''; };
const tkMail = s => { s = String(s || '').trim().toLowerCase(); return /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/.test(s) && !/\.\./.test(s) ? s : ''; };
const b64u = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function tkHash(pw, salt) {
  salt = salt || b64u(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256);
  return salt + '$' + b64u(new Uint8Array(bits));
}
async function tkTables(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS cc_users(id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT, sdt TEXT UNIQUE, email TEXT UNIQUE, mk TEXT, avatar TEXT, mau TEXT, diem INTEGER DEFAULT 0, xm_sdt INTEGER DEFAULT 0, xm_email INTEGER DEFAULT 0, khoa INTEGER DEFAULT 0, tao INTEGER, cuoi INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cc_sess(h TEXT PRIMARY KEY, uid INTEGER, ts INTEGER, exp INTEGER)'),
    db.prepare("CREATE TABLE IF NOT EXISTS cc_tx(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, loai TEXT, diem INTEGER, tt TEXT, ma TEXT, ghichu TEXT, ts INTEGER)"),
    db.prepare('CREATE TABLE IF NOT EXISTS cc_dung(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, cc TEXT, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cc_tai(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, cc TEXT, os TEXT, ver TEXT, ip TEXT, ts INTEGER)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cc_tai_uid ON cc_tai(uid,cc)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cc_files(id TEXT PRIMARY KEY, cc TEXT, os TEXT, ver TEXT, name TEXT, size INTEGER, chunks INTEGER, done INTEGER DEFAULT 0, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS cc_chunks(fid TEXT, idx INTEGER, data BLOB, PRIMARY KEY(fid,idx))'),
    db.prepare('CREATE INDEX IF NOT EXISTS cc_tx_uid ON cc_tx(uid,id)'),
    db.prepare('CREATE INDEX IF NOT EXISTS cc_dung_uid ON cc_dung(uid,id)')
  ]);
}
const tkPub = u => ({ id: u.id, ten: u.ten, sdt: u.sdt, email: u.email, avatar: u.avatar || '', mau: u.mau || '', diem: u.diem || 0, xm_sdt: !!u.xm_sdt, xm_email: !!u.xm_email, tao: u.tao });
async function tkNewSess(db, uid) {
  const tok = b64u(crypto.getRandomValues(new Uint8Array(32))), now = Date.now();
  await db.prepare('INSERT INTO cc_sess(h,uid,ts,exp) VALUES(?,?,?,?)').bind(await sha(tok), uid, now, now + TK_SESS).run();
  await db.prepare('UPDATE cc_users SET cuoi=? WHERE id=?').bind(now, uid).run();
  return tok;
}
async function tkMe(db, req) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (tok.length < 30 || tok.length > 80) return null;
  const s = await db.prepare('SELECT uid,exp FROM cc_sess WHERE h=?').bind(await sha(tok)).first();
  if (!s || s.exp < Date.now()) return null;
  const u = await db.prepare('SELECT * FROM cc_users WHERE id=?').bind(s.uid).first();
  return u && !u.khoa ? Object.assign(u, { _tok: tok }) : null;
}
const TK_OWNER_ID = 1;
function tkTenCam(ten, uid) {
  if (uid === TK_OWNER_ID) return false;
  const k = String(ten).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
    .replace(/[@4]/g, 'a').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/[^a-z]/g, '');
  return /adm[il]n|quantri|chuweb/.test(k.replace(/badminton/g, ''));
}
async function tkRoute(db, req, p, m, ip) {
  await tkTables(db);
  const a = p[1];
  if (m === 'POST' && a === 'dangky') {
    if (!await rate(db, 'tkreg:' + ip, 10, 3600000)) return bad('Đăng ký quá nhiều lần, thử lại sau', 429);
    const b = await req.json(); const ten = String(b.ten || '').trim().replace(/\s+/g, ' '), sdt = tkPhone(b.sdt), email = tkMail(b.email), mk = String(b.mk || '');
    if (ten.length < 2 || ten.length > 40) return bad('Tên hiển thị 2–40 ký tự');
    if (tkTenCam(ten, 0)) return bad('Tên này dành riêng cho quản trị viên, hãy chọn tên khác');
    if (!sdt) return bad('Số điện thoại không đúng (VD: 0912345678)');
    if (!email) return bad('Gmail không đúng (phải là địa chỉ @gmail.com)');
    if (mk.length < 6 || mk.length > 100) return bad('Mật khẩu tối thiểu 6 ký tự');
    if (await db.prepare('SELECT 1 FROM cc_users WHERE sdt=?').bind(sdt).first()) return bad('Số điện thoại này đã có tài khoản', 409);
    if (await db.prepare('SELECT 1 FROM cc_users WHERE email=?').bind(email).first()) return bad('Gmail này đã có tài khoản', 409);
    const now = Date.now(), MAU = ['#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#22c55e', '#3b82f6', '#eab308'];
    const r = await db.prepare('INSERT INTO cc_users(ten,sdt,email,mk,mau,diem,tao,cuoi) VALUES(?,?,?,?,?,0,?,?)').bind(ten, sdt, email, await tkHash(mk), MAU[Math.floor(Math.random() * MAU.length)], now, now).run();
    const uid = r.meta.last_row_id, u = await db.prepare('SELECT * FROM cc_users WHERE id=?').bind(uid).first();
    return J({ ok: true, token: await tkNewSess(db, uid), user: tkPub(u) });
  }
  if (m === 'POST' && a === 'dangnhap') {
    if (!await rate(db, 'tklog:' + ip, 20, 900000)) return bad('Đăng nhập sai quá nhiều, thử lại sau 15 phút', 429);
    const b = await req.json(), dn = String(b.dn || '').trim(), mk = String(b.mk || '');
    const key = tkMail(dn) || tkPhone(dn); if (!key || !mk) return bad('Nhập số điện thoại hoặc Gmail và mật khẩu');
    const u = await db.prepare('SELECT * FROM cc_users WHERE sdt=? OR email=?').bind(key, key).first();
    if (!u || await tkHash(mk, u.mk.split('$')[0]) !== u.mk) return bad('Sai tài khoản hoặc mật khẩu', 401);
    if (u.khoa) return bad('Tài khoản đã bị khoá', 403);
    return J({ ok: true, token: await tkNewSess(db, u.id), user: tkPub(u) });
  }
  const me = await tkMe(db, req);
  if (!me) return bad('Phiên đăng nhập hết hạn, đăng nhập lại nhé', 401);
  if (m === 'GET' && a === 'toi') return J({ ok: true, user: tkPub(me) });
  if (m === 'POST' && a === 'dangxuat') { await db.prepare('DELETE FROM cc_sess WHERE h=?').bind(await sha(me._tok)).run(); return J({ ok: true }); }
  if (m === 'POST' && a === 'capnhat') {
    const b = await req.json(), ten = String(b.ten || '').trim().replace(/\s+/g, ' '), av = String(b.avatar || '').slice(0, 8), mau = /^#[0-9a-f]{6}$/i.test(b.mau || '') ? b.mau : me.mau;
    if (ten.length < 2 || ten.length > 40) return bad('Tên hiển thị 2–40 ký tự');
    if (ten !== me.ten && tkTenCam(ten, me.id)) return bad('Tên này dành riêng cho quản trị viên, hãy chọn tên khác');
    await db.prepare('UPDATE cc_users SET ten=?,avatar=?,mau=? WHERE id=?').bind(ten, av, mau, me.id).run();
    return J({ ok: true, user: tkPub(Object.assign(me, { ten, avatar: av, mau })) });
  }
  if (m === 'POST' && a === 'doimk') {
    const b = await req.json();
    if (await tkHash(String(b.cu || ''), me.mk.split('$')[0]) !== me.mk) return bad('Mật khẩu hiện tại không đúng');
    if (String(b.moi || '').length < 6) return bad('Mật khẩu mới tối thiểu 6 ký tự');
    await db.prepare('UPDATE cc_users SET mk=? WHERE id=?').bind(await tkHash(String(b.moi)), me.id).run();
    await db.prepare('DELETE FROM cc_sess WHERE uid=? AND h<>?').bind(me.id, await sha(me._tok)).run();
    return J({ ok: true });
  }
  if (a === 'tratiem' || a === 'tiem') await db.prepare("CREATE TABLE IF NOT EXISTS cc_tiem(code TEXT PRIMARY KEY, uid INTEGER, diem INTEGER, total INTEGER, tt TEXT, ghichu TEXT, ts INTEGER, dts INTEGER)").run();
  if (m === 'POST' && a === 'tratiem') { // trả đơn Tiệm tạp hoá bằng điểm nạp (1 điểm = 1.000đ)
    const b = await req.json(), code = String(b.code || '').trim().slice(0, 40), stok = String(b.shopToken || '');
    if (!code || !stok) return bad('Thiếu mã đơn hoặc chưa liên kết tài khoản Tiệm');
    if (!await rate(db, 'tratiem:' + me.id, 20, 3600000)) return bad('Thử lại sau', 429);
    let orders;
    try {
      const r = await fetch(SHOP_GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ v: 2, action: 'myOrders', data: {}, token: stok }), redirect: 'follow', signal: AbortSignal.timeout(20000) });
      const j = JSON.parse(await r.text()); if (!j.ok) return bad('Tiệm báo: ' + (j.error || 'không xác minh được đơn'));
      orders = j.data || [];
    } catch (e) { return bad('Không kết nối được Tiệm để kiểm tra đơn, thử lại sau'); }
    const o = orders.find(x => x.code === code);
    if (!o) return bad('Không tìm thấy đơn ' + code + ' trong tài khoản Tiệm đã liên kết');
    if (o.status !== 'pending') return bad('Đơn này không còn ở trạng thái chờ thanh toán');
    const need = Math.ceil((+o.total || 0) / 1000); if (!(need > 0)) return bad('Đơn không hợp lệ');
    const now = Date.now();
    const ins = await db.prepare("INSERT OR IGNORE INTO cc_tiem(code,uid,diem,total,tt,ghichu,ts) VALUES(?,?,?,?,'cho','',?)").bind(code, me.id, need, +o.total || 0, now).run();
    if (ins.meta.changes !== 1) return bad('Đơn ' + code + ' đã được trả bằng điểm rồi');
    const dec = await db.prepare('UPDATE cc_users SET diem=diem-? WHERE id=? AND diem>=?').bind(need, me.id, need).run();
    if (dec.meta.changes !== 1) { await db.prepare('DELETE FROM cc_tiem WHERE code=?').bind(code).run(); return bad('Không đủ điểm: đơn cần ' + need.toLocaleString('vi-VN') + ' điểm, bạn đang có ' + (me.diem || 0).toLocaleString('vi-VN') + ' điểm'); }
    await db.prepare("INSERT INTO cc_tx(uid,loai,diem,tt,ma,ghichu,ts) VALUES(?,'tiem',?,'xong',?,'Chờ tiệm xác nhận',?)").bind(me.id, -need, code, now).run();
    return J({ ok: true, diem: need, code });
  }
  if (m === 'GET' && a === 'tiem') return J({ ok: true, list: (await db.prepare('SELECT code,diem,total,tt,ghichu,ts FROM cc_tiem WHERE uid=? ORDER BY ts DESC LIMIT 100').bind(me.id).all()).results });
  if (m === 'GET' && a === 'giaodich') return J({ ok: true, list: (await db.prepare('SELECT id,loai,diem,tt,ma,ghichu,ts FROM cc_tx WHERE uid=? ORDER BY id DESC LIMIT 100').bind(me.id).all()).results });
  if (m === 'GET' && a === 'lichsu') return J({ ok: true, list: (await db.prepare('SELECT cc,ts FROM cc_dung WHERE uid=? ORDER BY id DESC LIMIT 100').bind(me.id).all()).results,
    tai: (await db.prepare('SELECT t.cc,t.os,t.ver,t.ts FROM cc_tai t JOIN (SELECT cc,os,MAX(id) mx FROM cc_tai WHERE uid=? GROUP BY cc,os) x ON t.id=x.mx ORDER BY t.ts DESC').bind(me.id).all()).results });
  if (m === 'POST' && a === 'taive') {
    const b = await req.json(), id = String(b.cc || ''), os = String(b.os || '');
    if (!/^[a-z0-9_-]{1,40}$/.test(id) || !['mac', 'win'].includes(os)) return bad('Sai yêu cầu');
    if (!await rate(db, 'tktai:' + me.id, 30, 3600000)) return bad('Bạn tải quá nhiều lần, thử lại sau', 429);
    await ccTable(db);
    const r = await db.prepare("SELECT v FROM cfg WHERE k='congcu_full'").first();
    const t = r && JSON.parse(r.v).congcu.find(x => x.id === id && !x.an), f = t && t.tai && t.tai[os];
    if (!f || !(f.url || f.file)) return bad('Phần mềm này chưa có bản tải cho ' + (os === 'mac' ? 'macOS' : 'Windows'), 404);
    let file = null;
    if (f.file) {
      file = await db.prepare('SELECT id,name,size,chunks FROM cc_files WHERE id=? AND done=1').bind(f.file).first();
      if (!file && !f.url) return bad('File phần mềm đang được cập nhật, thử lại sau ít phút', 404);
    }
    await db.prepare('INSERT INTO cc_tai(uid,cc,os,ver,ip,ts) VALUES(?,?,?,?,?,?)').bind(me.id, id, os, f.ver, ip, Date.now()).run();
    return file ? J({ ok: true, file, ver: f.ver, chunk: CC_CHUNK }) : J({ ok: true, url: driveDirect(f.url), ver: f.ver });
  }
  if (m === 'GET' && a === 'manh') {
    const fid = p[2] || '', idx = +p[3];
    if (!/^[a-f0-9]{32}$/.test(fid) || !(idx >= 0 && idx < 4096)) return bad('Sai yêu cầu');
    if (!await rate(db, 'tkmanh:' + me.id, 3000, 3600000)) return bad('Tải quá nhiều, thử lại sau', 429);
    const f = await db.prepare('SELECT chunks FROM cc_files WHERE id=? AND done=1').bind(fid).first();
    if (!f || idx >= f.chunks) return bad('File không tồn tại', 404);
    const r = await db.prepare('SELECT data FROM cc_chunks WHERE fid=? AND idx=?').bind(fid, idx).first();
    if (!r) return bad('Thiếu mảnh file', 404);
    return new Response(new Uint8Array(r.data), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store' } });
  }
  if (m === 'POST' && a === 'dung') {
    const id = String((await req.json()).cc || ''); if (!/^[a-z0-9_-]{1,40}$/.test(id)) return bad('Sai mã');
    if (await rate(db, 'tkdung:' + me.id, 120, 3600000)) await db.prepare('INSERT INTO cc_dung(uid,cc,ts) VALUES(?,?,?)').bind(me.id, id, Date.now()).run();
    return J({ ok: true });
  }
  if (m === 'POST' && a === 'nap') {
    const d = Math.floor(+(await req.json()).diem || 0);
    if (d < 10 || d > 50000) return bad('Số điểm nạp từ 10 đến 50.000');
    if ((await db.prepare("SELECT COUNT(*) n FROM cc_tx WHERE uid=? AND loai='nap' AND tt='cho'").bind(me.id).first()).n >= 3) return bad('Bạn đang có 3 yêu cầu nạp chờ duyệt, đợi xử lý xong nhé');
    const ma = 'CC' + me.id + 'N' + Math.random().toString(36).slice(2, 7).toUpperCase(), now = Date.now();
    const r = await db.prepare("INSERT INTO cc_tx(uid,loai,diem,tt,ma,ghichu,ts) VALUES(?,'nap',?,'cho',?,'',?)").bind(me.id, d, ma, now).run();
    return J({ ok: true, tx: { id: r.meta.last_row_id, loai: 'nap', diem: d, tt: 'cho', ma, ts: now } });
  }
  if (m === 'POST' && a === 'huynap') {
    const id = +(await req.json()).id;
    await db.prepare("UPDATE cc_tx SET tt='huy',ghichu='Bạn đã huỷ' WHERE id=? AND uid=? AND tt='cho'").bind(id, me.id).run();
    return J({ ok: true });
  }
  return bad('Không có API này', 404);
}
async function tkAdmin(db, req, p, m, q) {
  await tkTables(db);
  if (m === 'GET' && p[2] === 'nap') {
    const tt = ['cho', 'xong', 'huy'].includes(q.get('tt')) ? q.get('tt') : 'cho';
    return J({ ok: true, list: (await db.prepare('SELECT t.*,u.ten,u.sdt,u.email FROM cc_tx t LEFT JOIN cc_users u ON u.id=t.uid WHERE t.tt=? ORDER BY t.id DESC LIMIT 200').bind(tt).all()).results });
  }
  if (m === 'POST' && p[2] === 'duyet') {
    const b = await req.json(), id = +b.id;
    const t = await db.prepare("SELECT * FROM cc_tx WHERE id=? AND tt='cho'").bind(id).first(); if (!t) return bad('Yêu cầu không còn chờ duyệt');
    if (b.ok) {
      const r = await db.prepare("UPDATE cc_tx SET tt='xong',ghichu=? WHERE id=? AND tt='cho'").bind(String(b.ghichu || 'Đã nhận tiền').slice(0, 200), id).run();
      if (r.meta.changes === 1) await db.prepare('UPDATE cc_users SET diem=diem+? WHERE id=?').bind(t.diem, t.uid).run();
    }
    else await db.prepare("UPDATE cc_tx SET tt='huy',ghichu=? WHERE id=? AND tt='cho'").bind(String(b.ghichu || 'Không nhận được tiền').slice(0, 200), id).run();
    return J({ ok: true });
  }
  if (p[2] === 'file' || p[2] === 'files') return ccFileAdmin(db, req, p, m);
  if (m === 'GET' && p[2] === 'tai') {
    return J({ ok: true, list: (await db.prepare('SELECT t.cc,t.os,t.ver,t.ts,u.ten,u.sdt,u.email FROM cc_tai t LEFT JOIN cc_users u ON u.id=t.uid ORDER BY t.id DESC LIMIT 200').all()).results,
      total: (await db.prepare('SELECT COUNT(*) n FROM cc_tai').first()).n });
  }
  if (p[2] === 'tiem' || p[2] === 'tiemxl') await db.prepare("CREATE TABLE IF NOT EXISTS cc_tiem(code TEXT PRIMARY KEY, uid INTEGER, diem INTEGER, total INTEGER, tt TEXT, ghichu TEXT, ts INTEGER, dts INTEGER)").run();
  if (m === 'GET' && p[2] === 'tiem') {
    const tt = ['cho', 'xong', 'hoan'].includes(q.get('tt')) ? q.get('tt') : 'cho';
    return J({ ok: true, list: (await db.prepare('SELECT t.*,u.ten,u.sdt,u.email FROM cc_tiem t LEFT JOIN cc_users u ON u.id=t.uid WHERE t.tt=? ORDER BY t.ts DESC LIMIT 200').bind(tt).all()).results });
  }
  if (m === 'POST' && p[2] === 'tiemxl') { // ok: tiệm đã nhận (đã đổi đơn sang Đã thanh toán) · không: hoàn điểm
    const b = await req.json(), code = String(b.code || ''), t = await db.prepare("SELECT * FROM cc_tiem WHERE code=? AND tt='cho'").bind(code).first();
    if (!t) return bad('Đơn không còn chờ xử lý');
    const note = String(b.ghichu || '').slice(0, 200);
    if (b.ok) { await db.prepare("UPDATE cc_tiem SET tt='xong',ghichu=?,dts=? WHERE code=? AND tt='cho'").bind(note || 'Tiệm đã xác nhận', Date.now(), code).run(); await db.prepare("UPDATE cc_tx SET ghichu='Tiệm đã xác nhận' WHERE loai='tiem' AND ma=?").bind(code).run(); }
    else {
      const r = await db.prepare("UPDATE cc_tiem SET tt='hoan',ghichu=?,dts=? WHERE code=? AND tt='cho'").bind(note || 'Đã hoàn điểm', Date.now(), code).run();
      if (r.meta.changes === 1) await db.batch([db.prepare('UPDATE cc_users SET diem=diem+? WHERE id=?').bind(t.diem, t.uid), db.prepare("INSERT INTO cc_tx(uid,loai,diem,tt,ma,ghichu,ts) VALUES(?,'hoan',?,'xong',?,?,?)").bind(t.uid, t.diem, code, note || 'Hoàn điểm đơn Tiệm', Date.now())]);
    }
    return J({ ok: true });
  }
  if (m === 'GET' && p[2] === 'users') {
    const s = '%' + (q.get('q') || '').trim() + '%';
    return J({ ok: true, list: (await db.prepare('SELECT id,ten,sdt,email,diem,khoa,tao,cuoi FROM cc_users WHERE ten LIKE ? OR sdt LIKE ? OR email LIKE ? ORDER BY id DESC LIMIT 200').bind(s, s, s).all()).results,
      total: (await db.prepare('SELECT COUNT(*) n FROM cc_users').first()).n });
  }
  if (m === 'POST' && p[2] === 'diem') {
    const b = await req.json(), uid = +b.uid, d = Math.trunc(+b.diem || 0);
    if (!d || Math.abs(d) > 1000000) return bad('Số điểm không hợp lệ');
    await db.batch([db.prepare("INSERT INTO cc_tx(uid,loai,diem,tt,ma,ghichu,ts) VALUES(?,'admin',?,'xong','',?,?)").bind(uid, d, String(b.ghichu || 'Admin điều chỉnh').slice(0, 200), Date.now()),
      db.prepare('UPDATE cc_users SET diem=MAX(0,diem+?) WHERE id=?').bind(d, uid)]);
    return J({ ok: true });
  }
  if (m === 'POST' && p[2] === 'khoa') {
    const b = await req.json(); await db.prepare('UPDATE cc_users SET khoa=? WHERE id=?').bind(b.khoa ? 1 : 0, +b.uid).run();
    if (b.khoa) await db.prepare('DELETE FROM cc_sess WHERE uid=?').bind(+b.uid).run();
    return J({ ok: true });
  }
  return bad('Không có API này', 404);
}
/* ---------- Rà soát Fanpage: bài cfs nào đã lên Page, ai đăng ---------- */
const FP_GRAPH = 'https://graph.facebook.com/v21.0/';
const FP_ADMINS = ['Trần Thị Thu Mai', 'Nguyễn Trần Tiến Đạt', 'Ngân Ngân', 'Nguyễn Thành Trung- Mr.Seven', 'Hoàng Thái', 'Thanh Thý', 'Bình', 'Tài Đinh'];
async function fpAdmins(db) { const r = await db.prepare("SELECT v FROM cfg WHERE k='fb_admins'").first(); try { const a = r ? JSON.parse(r.v) : null; return Array.isArray(a) && a.length ? a : FP_ADMINS; } catch (e) { return FP_ADMINS; } }
async function fpGraph(path, token) {
  const r = await fetch(FP_GRAPH + path + (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(token), { signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (j.error) { const e = new Error(j.error.message || 'Facebook báo lỗi'); e.code = j.error.code; throw e; }
  return j;
}
function fpSo(msg) { const m = String(msg || '').slice(0, 80).match(/#\s?(?:cfs\s?)?(\d{1,6})(?!\d)/i); return m ? +m[1] : 0; }
async function fpCredit(db, so, nguoi, who, toi) { // +1 điểm QT cho tài khoản quản trị là người đăng bài lên Page
  await admDiemTables(db);
  await db.prepare("DELETE FROM adm_diem WHERE loai='page' AND ref=?").bind(String(so)).run();
  let user = '';
  if (nguoi) { const r = await db.prepare('SELECT user FROM adm_fbname WHERE fb=?').bind(nguoi).first() || await db.prepare('SELECT user FROM adm_gperm WHERE name=?').bind(nguoi).first(); user = r ? r.user : ''; }
  if (user) await admCredit(db, user, 'page', so);
}
async function fpRoute(db, req, p, m, who) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS fb_ra(so INTEGER PRIMARY KEY, post_id TEXT, link TEXT, nguoi TEXT, tg INTEGER, cach TEXT, ghi TEXT, boi TEXT, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS adm_gperm(user TEXT PRIMARY KEY, perms TEXT, name TEXT, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS adm_fbname(user TEXT PRIMARY KEY, fb TEXT, ts INTEGER)')
  ]);
  const g = await db.prepare('SELECT perms,name FROM adm_gperm WHERE user=?').bind(who.user || '').first();
  if (!who.owner && !(g && (g.perms || '').split(',').includes('facebook'))) return bad('Bạn chưa được cấp quyền Fanpage. Nhờ Owner bật trong tab Quản lý.', 403);
  const toi = (g && g.name) || (who.owner ? 'Owner' : who.user);
  const fr = who.user ? await db.prepare('SELECT fb FROM adm_fbname WHERE user=?').bind(who.user).first() : null, fbToi = (fr && fr.fb) || '';
  const cr = await db.prepare("SELECT v FROM cfg WHERE k='fb_ra_cfg'").first(), cfg = cr ? JSON.parse(cr.v) : {};
  const a = p[2], now = Date.now();
  const saveCfg = o => db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('fb_ra_cfg',?,?)").bind(JSON.stringify(o), now).run();
  if (m === 'GET' && a === 'trang-thai') {
    const rows = (await db.prepare('SELECT so,post_id,link,nguoi,tg,cach,ghi,boi,ts FROM fb_ra').all()).results;
    let bang = null;
    if (await admLeader(db, who)) {
      const vn = new Date(now + 7 * 3600000), d0 = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * 3600000, m0 = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - 7 * 3600000;
      bang = (await db.prepare("SELECT COALESCE(NULLIF(nguoi,''),'(chưa rõ)') ten, COUNT(*) tong, SUM(tg>=?) thang, SUM(tg>=?) homnay, MAX(tg) cuoi FROM fb_ra GROUP BY ten ORDER BY (ten='(chưa rõ)'), tong DESC").bind(m0, d0).all()).results;
    }
    return J({ ok: true, bang, ds_admin: await fpAdmins(db), fb_ten: fbToi, co_tk: !!who.user, owner: !!who.owner, ket_noi: !!cfg.token, pageId: who.owner ? cfg.pageId || '' : '', pageName: cfg.pageName || '', lan_quet: cfg.lanQuet || 0, ket_qua: cfg.ketQua || null, toi, ds: rows });
  }
  const b = m === 'POST' ? await req.json().catch(() => ({})) : {};
  if ((a === 'ket-noi' || a === 'ngat') && !who.owner) return bad('Chỉ Owner mới kết nối / ngắt kết nối Fanpage', 403);
  if (m === 'POST' && a === 'ket-noi') {
    const pageId = String(b.pageId || '').trim(), token = String(b.token || '').trim();
    if (!/^\d{5,25}$/.test(pageId)) return bad('Page ID chỉ gồm chữ số');
    if (token.length < 20) return bad('Dán Page access token');
    let info; try { info = await fpGraph(pageId + '?fields=name', token); } catch (e) { return bad('Token không dùng được: ' + e.message); }
    await saveCfg(Object.assign(cfg, { pageId, token, pageName: info.name || '' }));
    return J({ ok: true, pageName: info.name || '' });
  }
  if (m === 'POST' && a === 'ngat') { await db.prepare("DELETE FROM cfg WHERE k='fb_ra_cfg'").run(); return J({ ok: true }); }
  if (m === 'POST' && a === 'ds-admin') { // Owner sửa danh sách quản trị viên Page
    if (!who.owner) return bad('Chỉ Owner sửa được danh sách quản trị Page', 403);
    const list = (Array.isArray(b.list) ? b.list : []).map(x => String(x || '').trim().replace(/\s+/g, ' ').slice(0, 60)).filter((x, i, arr) => x.length >= 2 && arr.indexOf(x) === i).slice(0, 50);
    if (!list.length) return bad('Danh sách trống');
    await db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('fb_admins',?,?)").bind(JSON.stringify(list), now).run();
    return J({ ok: true, list });
  }
  if (m === 'POST' && a === 'ten-fb') { // tên Facebook của tài khoản quản trị (đúng tên hiện ở "Người đăng" trên Page)
    if (!who.user) return bad('Phiên Owner bằng khoá quản trị không có tài khoản — đăng nhập bằng tài khoản quản trị');
    const fb = String(b.fb || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (fb.length < 2) return bad('Nhập đúng tên Facebook của bạn');
    const old = fbToi;
    await db.prepare('INSERT OR REPLACE INTO adm_fbname(user,fb,ts) VALUES(?,?,?)').bind(who.user, fb, now).run();
    await db.prepare("UPDATE fb_ra SET nguoi=? WHERE (nguoi=? OR nguoi=?) AND boi=?").bind(fb, old || toi, toi, toi).run(); // bài mình đánh dấu trước đây (ghi tên tài khoản) → đổi sang tên Facebook
    return J({ ok: true, fb });
  }
  if (m === 'POST' && a === 'quet') {
    if (!cfg.token) return bad('Chưa kết nối Fanpage (cần Page ID + token để đọc bài)');
    const maxTrang = Math.min(Math.max(+b.trang || 4, 1), 20);
    let url = cfg.pageId + '/posts?fields=id,message,created_time,permalink_url,admin_creator&limit=100', coNguoi = true, posts = [];
    for (let i = 0; i < maxTrang && url; i++) {
      let j;
      try { j = await fpGraph(url, cfg.token); }
      catch (e) {
        if (coNguoi && i === 0 && /admin_creator/i.test(e.message)) { coNguoi = false; url = cfg.pageId + '/posts?fields=id,message,created_time,permalink_url&limit=100'; i--; continue; }
        return bad('Không đọc được bài trên Page: ' + e.message);
      }
      posts = posts.concat(j.data || []);
      const nx = j.paging && j.paging.next; url = nx ? nx.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//, '').replace(/([?&])access_token=[^&]*&?/, '$1') : '';
    }
    const cu = {}; (await db.prepare('SELECT so,cach,nguoi,post_id FROM fb_ra').all()).results.forEach(r => cu[r.so] = r);
    const st = []; let khop = 0, moi = 0, khongSo = 0;
    for (const x of posts) {
      const so = fpSo(x.message); if (!so) { khongSo++; continue; }
      khop++;
      const nguoi = (x.admin_creator && x.admin_creator.name) || '', tg = Date.parse(x.created_time) || now, c = cu[so];
      if (!c) moi++;
      if (c && c.cach === 'thu-cong') { // giữ người đăng nhập tay, chỉ bổ sung link bài
        st.push(db.prepare('UPDATE fb_ra SET post_id=?,link=?,tg=?,nguoi=CASE WHEN nguoi IS NULL OR nguoi=\'\' THEN ? ELSE nguoi END WHERE so=?').bind(x.id, x.permalink_url || '', tg, nguoi, so));
      } else if (!c || !c.post_id || c.post_id === x.id || tg < (c.tg || Infinity)) {
        st.push(db.prepare("INSERT OR REPLACE INTO fb_ra(so,post_id,link,nguoi,tg,cach,ghi,boi,ts) VALUES(?,?,?,?,?,'tu-dong','',?,?)").bind(so, x.id, x.permalink_url || '', nguoi || (c && c.nguoi) || '', tg, toi, now));
      }
    }
    for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
    { // cộng điểm cho bài có người đăng trùng tên tài khoản quản trị
      await admDiemTables(db);
      const ad = {}; (await db.prepare('SELECT user,name FROM adm_gperm').all()).results.forEach(r => { if (r.name) ad[r.name] = r.user; });
      (await db.prepare('SELECT user,fb FROM adm_fbname').all()).results.forEach(r => { if (r.fb) ad[r.fb] = r.user; });
      const cs = (await db.prepare('SELECT so,nguoi,tg FROM fb_ra').all()).results.filter(r => ad[r.nguoi])
        .map(r => db.prepare('INSERT OR IGNORE INTO adm_diem(user,loai,ref,ts) VALUES(?,?,?,?)').bind(ad[r.nguoi], 'page', String(r.so), r.tg || now));
      for (let i = 0; i < cs.length; i += 50) await db.batch(cs.slice(i, i + 50));
    }
    const ketQua = { bai: posts.length, khop, moi, khong_so: khongSo, co_nguoi: coNguoi, cu_nhat: posts.length ? Date.parse(posts[posts.length - 1].created_time) : 0 };
    await saveCfg(Object.assign(cfg, { lanQuet: now, ketQua }));
    return J(Object.assign({ ok: true }, ketQua));
  }
  if (m === 'POST' && a === 'danh-dau') {
    const so = Math.floor(+b.so || 0); if (!(so > 0)) return bad('Thiếu số confession');
    const nguoi = (String(b.nguoi || '').trim() || fbToi || toi).slice(0, 60), link = String(b.link || '').trim().slice(0, 400), ghi = String(b.ghi || '').trim().slice(0, 200);
    if (link && !/^https:\/\/(www\.|m\.|web\.)?facebook\.com\//.test(link)) return bad('Link phải là bài viết facebook.com');
    const c = await db.prepare('SELECT * FROM fb_ra WHERE so=?').bind(so).first();
    if (b.tu_dong) { // bấm nhanh: tự tìm bài trên Page để điền link, giờ đăng, người đăng
      let hit = null;
      if (cfg.token) {
        let url = cfg.pageId + '/posts?fields=id,message,created_time,permalink_url,admin_creator&limit=100';
        for (let i = 0; i < 3 && url && !hit; i++) {
          let j; try { j = await fpGraph(url, cfg.token); } catch (e) { if (i === 0 && /admin_creator/i.test(e.message)) { url = cfg.pageId + '/posts?fields=id,message,created_time,permalink_url&limit=100'; i--; continue; } break; }
          hit = (j.data || []).filter(x => fpSo(x.message) === so).pop() || null;
          const nx = j.paging && j.paging.next; url = nx ? nx.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//, '').replace(/([?&])access_token=[^&]*&?/, '$1') : '';
        }
      }
      const fbName = hit && hit.admin_creator && hit.admin_creator.name;
      if (!fbName && !fbToi) return J({ ok: false, can_ten_fb: true, error: 'Nhập tên Facebook của bạn (đúng tên hiện ở "Người đăng" trên Page) trước khi đánh dấu' }, 400);
      const ng = fbName || fbToi;
      const gc = hit ? 'Tự tìm thấy trên Page' : (cfg.token ? 'Chưa tìm thấy bài trên Page (300 bài gần nhất)' : 'Đánh dấu nhanh');
      await db.prepare("INSERT OR REPLACE INTO fb_ra(so,post_id,link,nguoi,tg,cach,ghi,boi,ts) VALUES(?,?,?,?,?,?,?,?,?)")
        .bind(so, hit ? hit.id : '', hit ? hit.permalink_url || '' : '', ng, hit ? Date.parse(hit.created_time) || now : now, hit ? 'tu-dong' : 'thu-cong', gc, toi, now).run();
      await fpCredit(db, so, ng, who, toi);
      return J({ ok: true, tim_thay: !!hit, nguoi: ng, link: hit ? hit.permalink_url || '' : '' });
    }
    await db.prepare("INSERT OR REPLACE INTO fb_ra(so,post_id,link,nguoi,tg,cach,ghi,boi,ts) VALUES(?,?,?,?,?,'thu-cong',?,?,?)")
      .bind(so, c ? c.post_id : '', link || (c ? c.link : ''), nguoi, c && c.tg ? c.tg : now, ghi, toi, now).run();
    await fpCredit(db, so, nguoi, who, toi);
    return J({ ok: true });
  }
  if (m === 'POST' && a === 'bo-danh-dau') {
    const so = Math.floor(+b.so || 0); await admDiemTables(db);
    await db.batch([db.prepare('DELETE FROM fb_ra WHERE so=?').bind(so), db.prepare("DELETE FROM adm_diem WHERE loai='page' AND ref=?").bind(String(so))]); return J({ ok: true });
  }
  return bad('Không rõ yêu cầu', 404);
}
const CC_CHUNK = 1024 * 1024, CC_FILE_MAX = 300 * 1024 * 1024;
const ccHuman = n => n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1) + ' MB' : Math.ceil(n / 1024) + ' KB';
async function ccPatchTai(db, cc, os, patch) {
  for (const k of ['congcu_full', 'congcu']) {
    const r = await db.prepare('SELECT v FROM cfg WHERE k=?').bind(k).first(); if (!r) continue;
    const o = JSON.parse(r.v), t = o.congcu.find(x => x.id === cc); if (!t) continue;
    t.tai = t.tai || {}; const b = Object.assign(t.tai[os] || {}, patch);
    if (k === 'congcu') { b.co = true; delete b.file; delete b.url; }
    t.tai[os] = b;
    await db.prepare('UPDATE cfg SET v=?,ts=? WHERE k=?').bind(JSON.stringify(o), Date.now(), k).run();
  }
}
async function ccFileAdmin(db, req, p, m) {
  if (m === 'GET' && p[2] === 'files') {
    const list = (await db.prepare('SELECT id,cc,os,ver,name,size,chunks,done,ts FROM cc_files ORDER BY ts DESC LIMIT 100').all()).results;
    return J({ ok: true, list, used: (await db.prepare('SELECT COALESCE(SUM(size),0) n FROM cc_files').first()).n });
  }
  if (m === 'POST' && !p[3]) { // bắt đầu tải lên
    const b = await req.json(), cc = String(b.cc || ''), os = String(b.os || ''), ver = String(b.ver || ''), size = Math.floor(+b.size || 0);
    const name = String(b.name || 'phan-mem.zip').replace(/[^\w.()\- ]+/g, '_').slice(0, 120);
    if (!/^[a-z0-9_-]{1,40}$/.test(cc) || !['mac', 'win'].includes(os)) return bad('Sai công cụ / hệ điều hành');
    if (!/^[0-9A-Za-z._-]{1,20}$/.test(ver)) return bad('Nhập số phiên bản (VD 0.18.0)');
    if (!(size > 0 && size <= CC_FILE_MAX)) return bad('File tối đa 300 MB');
    const full = await db.prepare("SELECT v FROM cfg WHERE k='congcu_full'").first();
    if (!full || !JSON.parse(full.v).congcu.some(x => x.id === cc)) return bad('Hãy bấm 💾 Lưu danh sách công cụ trước khi tải file lên');
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    await db.prepare('INSERT INTO cc_files(id,cc,os,ver,name,size,chunks,done,ts) VALUES(?,?,?,?,?,?,?,0,?)').bind(id, cc, os, ver, name, size, Math.ceil(size / CC_CHUNK), Date.now()).run();
    return J({ ok: true, id, chunk: CC_CHUNK, chunks: Math.ceil(size / CC_CHUNK) });
  }
  const id = p[3] || ''; if (!/^[a-f0-9]{32}$/.test(id)) return bad('Sai mã file');
  const f = await db.prepare('SELECT * FROM cc_files WHERE id=?').bind(id).first(); if (!f) return bad('Không có file này', 404);
  if (m === 'PUT') {
    const idx = +p[4]; if (!(idx >= 0 && idx < f.chunks)) return bad('Sai số mảnh');
    const buf = await req.arrayBuffer(); if (buf.byteLength > CC_CHUNK || !buf.byteLength) return bad('Mảnh không hợp lệ');
    await db.prepare('INSERT OR REPLACE INTO cc_chunks(fid,idx,data) VALUES(?,?,?)').bind(id, idx, buf).run();
    return J({ ok: true });
  }
  if (m === 'POST' && p[4] === 'xong') {
    const b = await req.json().catch(() => ({}));
    const n = (await db.prepare('SELECT COUNT(*) n, COALESCE(SUM(LENGTH(data)),0) s FROM cc_chunks WHERE fid=?').bind(id).first());
    if (n.n !== f.chunks || n.s !== f.size) return bad('File tải lên chưa đủ (' + n.n + '/' + f.chunks + ' mảnh) — thử tải lại');
    await db.prepare('UPDATE cc_files SET done=1 WHERE id=?').bind(id).run();
    const patch = { ver: f.ver, size: ccHuman(f.size), file: id, fname: f.name }; if (b.note) patch.note = String(b.note).slice(0, 500);
    await ccPatchTai(db, f.cc, f.os, patch);
    const old = (await db.prepare('SELECT id FROM cc_files WHERE cc=? AND os=? AND id<>?').bind(f.cc, f.os, id).all()).results;
    for (const o of old) await db.batch([db.prepare('DELETE FROM cc_chunks WHERE fid=?').bind(o.id), db.prepare('DELETE FROM cc_files WHERE id=?').bind(o.id)]);
    return J({ ok: true, patch, removed: old.length });
  }
  if (m === 'DELETE') {
    await db.batch([db.prepare('DELETE FROM cc_chunks WHERE fid=?').bind(id), db.prepare('DELETE FROM cc_files WHERE id=?').bind(id)]);
    return J({ ok: true });
  }
  return bad('Không có API này', 404);
}
// ===== TGU Library: ảnh trường do sinh viên đăng (chỉ ảnh), lưu ở CSDL riêng env.TV =====
const SHOP_GAS = 'https://script.google.com/macros/s/AKfycbwzfud5732Z-J9zf1lyP0JaqwMpG447TPCiuW2p7y1j1h0Aa9r065888GdmPRdubcrG/exec';
const TV_ALBUMS = ['Khuôn viên', 'Sự kiện', 'Lớp học', 'Câu lạc bộ', 'Thể thao', 'Kỷ niệm', 'Khác'];
async function tvTables(tv) {
  await tv.batch([
    tv.prepare("CREATE TABLE IF NOT EXISTS tv_anh(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, ten TEXT, album TEXT, cap TEXT, w INTEGER, h INTEGER, size INTEGER, tt TEXT, ly TEXT, likes INTEGER DEFAULT 0, bc INTEGER DEFAULT 0, ts INTEGER, dts INTEGER, ai TEXT, ai_ly TEXT)"),
    tv.prepare('CREATE TABLE IF NOT EXISTS tv_img(id INTEGER, k TEXT, data BLOB, PRIMARY KEY(id,k))'),
    tv.prepare('CREATE TABLE IF NOT EXISTS tv_like(id INTEGER, uid INTEGER, PRIMARY KEY(id,uid))'),
    tv.prepare('CREATE TABLE IF NOT EXISTS tv_bc(id INTEGER PRIMARY KEY AUTOINCREMENT, aid INTEGER, ly TEXT, ip TEXT, ts INTEGER)'),
    tv.prepare('CREATE TABLE IF NOT EXISTS tv_cfg(k TEXT PRIMARY KEY, v TEXT)'),
    tv.prepare('CREATE INDEX IF NOT EXISTS tv_anh_tt ON tv_anh(tt,id)'),
    tv.prepare('CREATE INDEX IF NOT EXISTS tv_anh_uid ON tv_anh(uid,id)')
  ]);
  if (!tvTables.mig) { try { await tv.prepare('ALTER TABLE tv_anh ADD COLUMN own TEXT').run(); } catch (e) {} tvTables.mig = 1; }
}
// Khoá "chủ ảnh" ngẫu nhiên lưu trên trình duyệt người đăng → người đăng ẩn danh vẫn xem / xoá được ảnh của mình
async function tvOwn(req) { const k = req.headers.get('x-tv-own') || ''; return /^[A-Za-z0-9_-]{24,64}$/.test(k) ? await sha('tvown:' + k) : ''; }
async function tvCfg(tv) {
  const r = await tv.prepare("SELECT v FROM tv_cfg WHERE k='cfg'").first();
  const c = r ? JSON.parse(r.v) : {}; if (!Array.isArray(c.albums) || !c.albums.length) c.albums = TV_ALBUMS; return c; // luôn phải duyệt tay, không có chế độ tự duyệt
}
const tvIsImg = u => (u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF) || (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50);
const tvMime = u => u[0] === 0xFF ? 'image/jpeg' : 'image/webp';
const TV_COLS = 'id,ten,album,cap,w,h,likes,ts';
// AI (Gemini) chấm sơ ảnh: green / yellow / red — CHỈ gợi ý cho admin, không tự duyệt.
const TV_AI_PROMPT = 'Bạn kiểm duyệt ảnh cho thư viện ảnh trường Đại học Tiền Giang, nơi sinh viên đăng ảnh về trường. Chấm ảnh: "red" nếu có khoả thân/gợi dục/nhạy cảm, bạo lực/máu me, vũ khí, ma tuý, ký hiệu thù ghét, nội dung xúc phạm, hoặc lộ rõ giấy tờ/thông tin cá nhân; "yellow" nếu không chắc chắn, ảnh mờ/không liên quan đến trường, có trẻ em, ảnh chụp màn hình có chữ, hoặc cận mặt một người; "green" nếu là ảnh bình thường về trường, sự kiện, lớp học, sinh hoạt. Khi lưỡng lự chọn mức cao hơn. Chỉ trả JSON: {"flag":"green|yellow|red","reason":"lý do tiếng Việt dưới 15 từ"}';
async function tvScore(env, tv, id) {
  if (!env.GEMINI_API_KEY) return;
  try {
    const r = await tv.prepare("SELECT data FROM tv_img WHERE id=? AND k='t'").bind(id).first(); if (!r) return;
    const u = new Uint8Array(r.data); let bin = ''; for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    const cap = (await tv.prepare('SELECT cap FROM tv_anh WHERE id=?').bind(id).first() || {}).cap || '';
    const body = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: TV_AI_PROMPT + (cap ? '\nChú thích kèm ảnh: ' + cap : '') }, { inline_data: { mime_type: tvMime(u), data: btoa(bin) } }] }], generationConfig: { temperature: 0, maxOutputTokens: 200 } });
    for (const m of [env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-flash-latest']) {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (!res || !res.ok) { await new Promise(ok => setTimeout(ok, 1200)); continue; }
      const j = await res.json(), txt = ((j.candidates || [])[0]?.content?.parts || []).map(x => x.text || '').join('').replace(/```json|```/g, '');
      let o = {}; try { o = JSON.parse((txt.match(/\{[\s\S]*\}/) || ['{}'])[0]); } catch (e) {}
      const blocked = j.promptFeedback && j.promptFeedback.blockReason;
      const flag = blocked ? 'red' : ['green', 'yellow', 'red'].includes(o.flag) ? o.flag : 'yellow';
      await tv.prepare('UPDATE tv_anh SET ai=?, ai_ly=? WHERE id=?').bind(flag, String(blocked ? 'AI từ chối phân tích — có thể nhạy cảm' : o.reason || 'AI chưa chấm rõ').slice(0, 160), id).run();
      return;
    }
  } catch (e) {}
}
async function tvRoute(db, tv, req, p, m, ip, url, env, ctx) {
  if (!tv) return bad('Thư viện ảnh chưa được cấu hình', 503);
  await tvTables(tv);
  const a = p[1], q = url.searchParams;
  if (m === 'GET' && a === 'anh') {
    const id = +p[2], k = p[3] === 't' ? 't' : 'f';
    const row = await tv.prepare('SELECT tt,uid FROM tv_anh WHERE id=?').bind(id).first(); if (!row) return bad('Không có ảnh', 404);
    if (row.tt !== 'ok') {
      const own = await tvOwn(req), o2 = own && (await tv.prepare('SELECT 1 FROM tv_anh WHERE id=? AND own=?').bind(id, own).first());
      let mine = !!o2; if (!mine && row.uid) { await tkTables(db); const me = await tkMe(db, req); mine = !!me && me.id === row.uid; }
      if (!mine) return bad('Ảnh chưa được duyệt', 403);
    }
    const r = await tv.prepare('SELECT data FROM tv_img WHERE id=? AND k=?').bind(id, k).first(); if (!r) return bad('Thiếu ảnh', 404);
    const u = new Uint8Array(r.data);
    return new Response(u, { headers: { 'content-type': tvMime(u), 'cache-control': row.tt === 'ok' ? 'public, max-age=604800, immutable' : 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
  }
  if (m === 'GET' && a === 'mot') {
    const r = await tv.prepare("SELECT " + TV_COLS + " FROM tv_anh WHERE id=? AND tt='ok'").bind(+p[2]).first();
    return r ? J({ ok: true, anh: r }) : bad('Ảnh không tồn tại hoặc chưa được duyệt', 404);
  }
  if (m === 'GET' && a === 'album') {
    const c = await tvCfg(tv), n = (await tv.prepare("SELECT album, COUNT(*) n FROM tv_anh WHERE tt='ok' GROUP BY album").all()).results;
    const tot = (await tv.prepare("SELECT COUNT(*) n, COUNT(DISTINCT uid) u FROM tv_anh WHERE tt='ok'").first());
    return J({ ok: true, albums: c.albums.map(x => ({ ten: x, n: (n.find(y => y.album === x) || {}).n || 0 })), tong: tot.n, nguoi: tot.u });
  }
  if (m === 'GET' && a === 'ds') {
    const o = Math.max(0, Math.min(5000, +q.get('o') || 0)), al = q.get('album') || '', s = (q.get('q') || '').trim().slice(0, 60), hot = q.get('sort') === 'hot';
    let sql = "SELECT " + TV_COLS + " FROM tv_anh WHERE tt='ok'", b = [];
    if (al) { sql += ' AND album=?'; b.push(al); }
    if (s) { sql += ' AND (cap LIKE ? OR ten LIKE ?)'; b.push('%' + s + '%', '%' + s + '%'); }
    sql += (hot ? ' ORDER BY likes DESC, id DESC' : ' ORDER BY id DESC') + ' LIMIT 41 OFFSET ' + o;
    const rs = (await tv.prepare(sql).bind(...b).all()).results;
    let liked = [];
    if (req.headers.get('authorization') && rs.length) {
      await tkTables(db); const me = await tkMe(db, req);
      if (me) liked = (await tv.prepare('SELECT id FROM tv_like WHERE uid=? AND id IN (' + rs.map(() => '?').join(',') + ')').bind(me.id, ...rs.map(x => x.id)).all()).results.map(x => x.id);
    }
    return J({ ok: true, list: rs.slice(0, 40), more: rs.length > 40, liked });
  }
  if (m === 'POST' && a === 'baocao') {
    const b = await req.json(), id = +b.id; if (!await rate(db, 'tvbc:' + ip, 20, 3600000)) return bad('Báo cáo quá nhiều, thử lại sau', 429);
    await tv.prepare('INSERT INTO tv_bc(aid,ly,ip,ts) VALUES(?,?,?,?)').bind(id, String(b.ly || '').slice(0, 200), ip, Date.now()).run();
    await tv.prepare("UPDATE tv_anh SET bc=bc+1, tt=CASE WHEN bc+1>=5 AND tt='ok' THEN 'cho' ELSE tt END WHERE id=?").bind(id).run();
    return J({ ok: true });
  }
  await tkTables(db);
  const me = req.headers.get('authorization') ? await tkMe(db, req) : null, own = await tvOwn(req);
  if (m === 'POST' && a === 'dang') { // đăng nhập hoặc ẩn danh đều được — ảnh luôn phải chờ duyệt
    if (me ? !await rate(db, 'tvup:' + me.id, 40, 86400000) : !await rate(db, 'tvupip:' + ip, 15, 86400000)) return bad(me ? 'Bạn đã đăng 40 ảnh hôm nay, mai đăng tiếp nhé' : 'Đã đăng 15 ảnh ẩn danh hôm nay, mai đăng tiếp nhé', 429);
    if (!own) return bad('Thiếu mã trình duyệt, tải lại trang rồi thử lại');
    const f = await req.formData(), full = f.get('full'), th = f.get('thumb');
    if (!full || !th || typeof full === 'string' || typeof th === 'string') return bad('Thiếu ảnh');
    if (full.size > 1600 * 1024 || th.size > 250 * 1024) return bad('Ảnh quá lớn');
    const fu = new Uint8Array(await full.arrayBuffer()), tu = new Uint8Array(await th.arrayBuffer());
    if (!tvIsImg(fu) || !tvIsImg(tu)) return bad('Chỉ được đăng hình ảnh (JPG / WEBP)');
    const c = await tvCfg(tv), album = c.albums.includes(f.get('album')) ? f.get('album') : c.albums[c.albums.length - 1];
    const cap = String(f.get('cap') || '').trim().replace(/\s+/g, ' ').slice(0, 300), w = Math.min(10000, +f.get('w') || 0), h = Math.min(10000, +f.get('h') || 0);
    if ((await tv.prepare("SELECT COUNT(*) n FROM tv_anh WHERE " + (me ? 'uid=?' : 'own=?') + " AND tt='cho'").bind(me ? me.id : own).first()).n >= (me ? 60 : 30)) return bad('Bạn có quá nhiều ảnh đang chờ duyệt, đợi admin duyệt nhé');
    const andanh = !me || f.get('andanh') === '1';
    const tt = 'cho', now = Date.now(); // mọi ảnh phải qua kiểm duyệt trước khi hiện công khai
    const r = await tv.prepare('INSERT INTO tv_anh(uid,ten,album,cap,w,h,size,tt,ly,likes,bc,ts,dts,own) VALUES(?,?,?,?,?,?,?,?,?,0,0,?,?,?)').bind(me ? me.id : 0, andanh ? 'Ẩn danh' : me.ten, album, cap, w, h, fu.length + tu.length, tt, '', now, null, own).run();
    const id = r.meta.last_row_id;
    await tv.batch([tv.prepare("INSERT INTO tv_img(id,k,data) VALUES(?,'f',?)").bind(id, fu), tv.prepare("INSERT INTO tv_img(id,k,data) VALUES(?,'t',?)").bind(id, tu)]);
    if (ctx && ctx.waitUntil) ctx.waitUntil(tvScore(env, tv, id));
    return J({ ok: true, id, tt });
  }
  if (m === 'GET' && a === 'cuatoi') {
    if (!me && !own) return J({ ok: true, list: [] });
    const w = me ? (own ? '(uid=? OR own=?)' : 'uid=?') : 'own=?', b = me ? (own ? [me.id, own] : [me.id]) : [own];
    return J({ ok: true, list: (await tv.prepare('SELECT ' + TV_COLS + ',tt,ly FROM tv_anh WHERE ' + w + ' ORDER BY id DESC LIMIT 300').bind(...b).all()).results });
  }
  if (m === 'POST' && a === 'xoa') {
    const id = +(await req.json()).id, row = await tv.prepare('SELECT uid,own FROM tv_anh WHERE id=?').bind(id).first();
    if (!row || !((me && row.uid && row.uid === me.id) || (own && row.own === own))) return bad('Không xoá được ảnh này', 403);
    await tv.batch([tv.prepare('DELETE FROM tv_img WHERE id=?').bind(id), tv.prepare('DELETE FROM tv_like WHERE id=?').bind(id), tv.prepare('DELETE FROM tv_anh WHERE id=?').bind(id)]);
    return J({ ok: true });
  }
  if (!me) return bad('Đăng nhập để tiếp tục', 401);
  if (m === 'POST' && a === 'thich') {
    const id = +(await req.json()).id;
    const row = await tv.prepare("SELECT 1 FROM tv_anh WHERE id=? AND tt='ok'").bind(id).first(); if (!row) return bad('Không có ảnh', 404);
    const had = await tv.prepare('SELECT 1 FROM tv_like WHERE id=? AND uid=?').bind(id, me.id).first();
    if (had) await tv.batch([tv.prepare('DELETE FROM tv_like WHERE id=? AND uid=?').bind(id, me.id), tv.prepare('UPDATE tv_anh SET likes=MAX(0,likes-1) WHERE id=?').bind(id)]);
    else await tv.batch([tv.prepare('INSERT INTO tv_like(id,uid) VALUES(?,?)').bind(id, me.id), tv.prepare('UPDATE tv_anh SET likes=likes+1 WHERE id=?').bind(id)]);
    return J({ ok: true, liked: !had, likes: (await tv.prepare('SELECT likes FROM tv_anh WHERE id=?').bind(id).first()).likes });
  }
  return bad('Không có API này', 404);
}
async function tvAdmin(tv, req, p, m, q, env, ctx, who) {
  if (!tv) return bad('Thư viện ảnh chưa được cấu hình', 503);
  await tvTables(tv);
  const a = p[2];
  if (m === 'GET' && a === 'ds') {
    const tt = q.get('tt') || 'cho', o = Math.max(0, +q.get('o') || 0);
    const where = tt === 'bc' ? 'bc>0' : "tt='" + (['cho', 'ok', 'tu'].includes(tt) ? tt : 'cho') + "'";
    const list = (await tv.prepare('SELECT id,uid,ten,album,cap,w,h,size,tt,ly,likes,bc,ts,ai,ai_ly FROM tv_anh WHERE ' + where + ' ORDER BY ' + (tt === 'bc' ? 'bc DESC, id DESC' : 'id DESC') + ' LIMIT 60 OFFSET ' + o).all()).results;
    const dem = (await tv.prepare("SELECT SUM(tt='cho') cho, SUM(tt='ok') ok, SUM(tt='tu') tu, SUM(bc>0) bc, COALESCE(SUM(size),0) dl FROM tv_anh").first());
    return J({ ok: true, list, dem });
  }
  if (m === 'GET' && a === 'anh') {
    const r = await tv.prepare('SELECT data FROM tv_img WHERE id=? AND k=?').bind(+p[3], p[4] === 'f' ? 'f' : 't').first(); if (!r) return bad('Thiếu ảnh', 404);
    const u = new Uint8Array(r.data); return new Response(u, { headers: { 'content-type': tvMime(u), 'cache-control': 'private, max-age=3600' } });
  }
  if (m === 'POST' && a === 'duyet') {
    const b = await req.json(), ids = (b.ids || []).map(Number).filter(Boolean).slice(0, 200); if (!ids.length) return bad('Chưa chọn ảnh');
    const ph = ids.map(() => '?').join(',');
    if (b.ok) {
      const before = (await tv.prepare("SELECT id,cap FROM tv_anh WHERE tt='cho' AND id IN (" + ph + ') ORDER BY id DESC').bind(...ids).all()).results;
      await tv.prepare("UPDATE tv_anh SET tt='ok', ly='', bc=0, dts=? WHERE id IN (" + ph + ')').bind(Date.now(), ...ids).run();
      if (who && who.user && env && env.DB) for (const x of before) await admCredit(env.DB, who.user, 'anh', x.id); // +1 điểm quản trị / ảnh
      if (before.length && env && env.DB) { try { await pushNotify(env.DB, new URL(req.url).origin, ctx, 'tv', '📸 ' + (before.length === 1 ? 'Ảnh mới trên TGU Library' : before.length + ' ảnh mới trên TGU Library'), before[0].cap || 'Xem khoảnh khắc mới về trường ĐH Tiền Giang', '/thuvien/?anh=' + before[0].id); } catch (e) {} }
    }
    else await tv.prepare("UPDATE tv_anh SET tt='tu', ly=? WHERE id IN (" + ph + ')').bind(String(b.ly || 'Không phù hợp').slice(0, 200), ...ids).run();
    return J({ ok: true });
  }
  if (m === 'POST' && a === 'xoa') {
    const ids = ((await req.json()).ids || []).map(Number).filter(Boolean).slice(0, 200); if (!ids.length) return bad('Chưa chọn ảnh');
    const ph = ids.map(() => '?').join(',');
    await tv.batch([tv.prepare('DELETE FROM tv_img WHERE id IN (' + ph + ')').bind(...ids), tv.prepare('DELETE FROM tv_like WHERE id IN (' + ph + ')').bind(...ids), tv.prepare('DELETE FROM tv_bc WHERE aid IN (' + ph + ')').bind(...ids), tv.prepare('DELETE FROM tv_anh WHERE id IN (' + ph + ')').bind(...ids)]);
    return J({ ok: true });
  }
  if (a === 'cauhinh') {
    if (m === 'GET') return J({ ok: true, cfg: await tvCfg(tv) });
    const b = await req.json(), albums = (b.albums || []).map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 30);
    if (!albums.length) return bad('Cần ít nhất 1 album');
    await tv.prepare("INSERT OR REPLACE INTO tv_cfg(k,v) VALUES('cfg',?)").bind(JSON.stringify({ albums })).run();
    return J({ ok: true });
  }
  if (m === 'POST' && a === 'ai') {
    if (!env.GEMINI_API_KEY) return bad('Chưa cấu hình khoá AI (GEMINI_API_KEY)');
    const ids = ((await req.json()).ids || []).map(Number).filter(Boolean).slice(0, 10);
    for (const id of ids) await tvScore(env, tv, id);
    return J({ ok: true, list: (await tv.prepare('SELECT id,ai,ai_ly FROM tv_anh WHERE id IN (' + (ids.map(() => '?').join(',') || 'NULL') + ')').bind(...ids).all()).results });
  }
  if (m === 'GET' && a === 'bc') return J({ ok: true, list: (await tv.prepare('SELECT ly,ts FROM tv_bc WHERE aid=? ORDER BY id DESC LIMIT 50').bind(+p[3]).all()).results });
  return bad('Không có API này', 404);
}
// ===== Thông báo đẩy (Web Push). Gửi KHÔNG kèm nội dung → service worker tự hỏi /api/push/moi để lấy tiêu đề.
// Khoá VAPID tự tạo lần đầu và lưu trong D1 (bảng cfg). Mỗi lượt gửi tối đa 40 máy rồi tự gọi tiếp (giới hạn subrequest).
const PUSH_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com|googleapis\.com)\//i;
async function pushTables(db) {
  await ccTable(db);
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS push_sub(ep TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, topics TEXT, ts INTEGER, fail INTEGER DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS push_tb(id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT, title TEXT, body TEXT, url TEXT, ts INTEGER)')
  ]);
}
async function cfgGet(db, k) { const r = await db.prepare('SELECT v FROM cfg WHERE k=?').bind(k).first(); return r ? r.v : null; }
async function cfgSet(db, k, v) { await db.prepare('INSERT OR REPLACE INTO cfg(k,v,ts) VALUES(?,?,?)').bind(k, String(v), Date.now()).run(); }
async function vapidKeys(db) {
  const v = await cfgGet(db, 'push_vapid'); if (v) return JSON.parse(v);
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const o = { pub: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))), jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), int: b64u(crypto.getRandomValues(new Uint8Array(24))) };
  await db.prepare("INSERT OR IGNORE INTO cfg(k,v,ts) VALUES('push_vapid',?,?)").bind(JSON.stringify(o), Date.now()).run();
  return JSON.parse(await cfgGet(db, 'push_vapid'));
}
async function vapidHeader(v, endpoint, cache) {
  const aud = new URL(endpoint).origin; if (cache[aud]) return cache[aud];
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const data = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://tgu-confessions.pages.dev' });
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(data)));
  return (cache[aud] = 'vapid t=' + data + '.' + b64u(sig) + ', k=' + v.pub);
}
async function pushRun(db, origin, nid, off, ctx) {
  const n = await db.prepare('SELECT topic FROM push_tb WHERE id=?').bind(nid).first(); if (!n) return;
  const subs = (await db.prepare('SELECT ep FROM push_sub WHERE topics LIKE ? ORDER BY rowid LIMIT 40 OFFSET ?').bind('%' + n.topic + '%', off).all()).results;
  const v = await vapidKeys(db), cache = {};
  await Promise.all(subs.map(async s => {
    try {
      const r = await fetch(s.ep, { method: 'POST', headers: { TTL: '86400', Urgency: 'normal', Authorization: await vapidHeader(v, s.ep, cache), 'Content-Length': '0' } });
      if (r.status === 404 || r.status === 410) await db.prepare('DELETE FROM push_sub WHERE ep=?').bind(s.ep).run();
      else if (!r.ok) await db.prepare('UPDATE push_sub SET fail=fail+1 WHERE ep=?').bind(s.ep).run();
    } catch (e) {}
  }));
  await db.prepare('DELETE FROM push_sub WHERE fail>=8').run();
  if (subs.length === 40) {
    const next = fetch(origin + '/api/push/chay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ n: nid, o: off + 40, k: v.int }) }).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(next); else await next;
  }
}
async function pushNotify(db, origin, ctx, topic, title, body, url) {
  await pushTables(db);
  const r = await db.prepare('INSERT INTO push_tb(topic,title,body,url,ts) VALUES(?,?,?,?,?)').bind(topic, String(title).slice(0, 120), String(body || '').slice(0, 240), url || '/', Date.now()).run();
  await db.prepare('DELETE FROM push_tb WHERE ts<?').bind(Date.now() - 30 * DAY).run();
  const job = pushRun(db, origin, r.meta.last_row_id, 0, ctx);
  if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
}
// Kiểm tra confession mới trên Apps Script (tối đa 1 lần / 60 giây) → báo cho người đã bật thông báo
async function pushCheckCfs(db, origin, ctx, force) {
  await pushTables(db);
  const now = Date.now(), lastTs = +(await cfgGet(db, 'push_cfs_ts') || 0);
  if (!force && now - lastTs < 60000) return { skip: true };
  await cfgSet(db, 'push_cfs_ts', now);
  let items = [];
  try {
    const r = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'list' }), redirect: 'follow', signal: AbortSignal.timeout(20000) });
    items = (JSON.parse(await r.text()).items || []);
  } catch (e) { return { error: 'gas' }; }
  const nums = items.map(x => +x.number || 0), maxN = nums.length ? Math.max(...nums) : 0, last = +(await cfgGet(db, 'push_cfs_last') || 0);
  if (!maxN) return { none: true };
  if (!last) { await cfgSet(db, 'push_cfs_last', maxN); return { baseline: maxN }; }
  if (maxN <= last) return { last };
  await cfgSet(db, 'push_cfs_last', maxN);
  const fresh = items.filter(x => +x.number > last).sort((a, b) => b.number - a.number), top = fresh[0];
  const snip = String(top.content || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  await pushNotify(db, origin, ctx, 'cfs', fresh.length === 1 ? '💌 Confession #' + top.number + ' mới' : '💌 Có ' + fresh.length + ' confession mới', snip, '/#cfs-' + top.number);
  return { sent: fresh.length };
}
// ===== Thông báo đẩy cho TGU Chat: báo "có tin nhắn mới" (không lộ nội dung — tin vẫn mã hoá đầu-cuối) =====
async function chatPushTables(db) {
  await pushTables(db);
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS chat_sub(ep TEXT PRIMARY KEY, boxes TEXT, ts INTEGER, fail INTEGER DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS chat_tb(box TEXT PRIMARY KEY, title TEXT, body TEXT, ts INTEGER)')
  ]);
}
async function chatPush(db, to, from, body) {
  try {
    await chatPushTables(db);
    const now = Date.now(), old = await db.prepare('SELECT ts FROM chat_tb WHERE box=?').bind(to).first();
    const gn = to[0] === 'g' ? String((parseBody(body) || {}).gn || '').slice(0, 40) : '';
    const title = to[0] === 'u' ? '💬 Bạn có tin nhắn mới' : '👥 ' + (gn ? gn : 'Nhóm của bạn') + ' có tin nhắn mới';
    await db.prepare('INSERT OR REPLACE INTO chat_tb(box,title,body,ts) VALUES(?,?,?,?)').bind(to, title, 'Mở TGU Chat để đọc', now).run();
    if (old && now - old.ts < 45000) return; // gộp: tối đa 1 thông báo / 45 giây cho mỗi cuộc trò chuyện
    const subs = (await db.prepare('SELECT ep FROM chat_sub WHERE boxes LIKE ? AND boxes NOT LIKE ? LIMIT 40').bind('%,' + to + ',%', '%,u:' + from + ',%').all()).results;
    if (!subs.length) return;
    const v = await vapidKeys(db), cache = {};
    await Promise.all(subs.map(async s => {
      try {
        const r = await fetch(s.ep, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: await vapidHeader(v, s.ep, cache), 'Content-Length': '0' } });
        if (r.status === 404 || r.status === 410) await db.prepare('DELETE FROM chat_sub WHERE ep=?').bind(s.ep).run();
        else if (!r.ok) await db.prepare('UPDATE chat_sub SET fail=fail+1 WHERE ep=?').bind(s.ep).run();
      } catch (e) {}
    }));
    await db.prepare('DELETE FROM chat_sub WHERE fail>=8').run();
  } catch (e) {}
}
async function pushRoute(db, req, p, m, ip, url, ctx) {
  await pushTables(db);
  const a = p[1], origin = url.origin;
  if (m === 'GET' && a === 'key') return J({ ok: true, pub: (await vapidKeys(db)).pub });
  if (m === 'POST' && a === 'dangky') {
    if (!await rate(db, 'push:' + ip, 30, 3600000)) return bad('Thử lại sau', 429);
    const b = await req.json(), s = b.sub || {}, ep = String(s.endpoint || '');
    if (!PUSH_HOSTS.test(ep) || ep.length > 900) return bad('Trình duyệt này chưa hỗ trợ thông báo');
    const topics = (Array.isArray(b.topics) ? b.topics : ['cfs', 'tv']).filter(x => ['cfs', 'tv'].includes(x)).join(',');
    await db.prepare('INSERT OR REPLACE INTO push_sub(ep,p256dh,auth,topics,ts,fail) VALUES(?,?,?,?,?,0)').bind(ep, String((s.keys || {}).p256dh || '').slice(0, 200), String((s.keys || {}).auth || '').slice(0, 100), topics, Date.now()).run();
    return J({ ok: true, topics });
  }
  if (m === 'POST' && a === 'huy') { const ep = String((await req.json()).endpoint || ''); await db.prepare('DELETE FROM push_sub WHERE ep=?').bind(ep).run(); return J({ ok: true }); }
  if (m === 'GET' && a === 'moi') {
    const ep = url.searchParams.get('ep') || '', s = ep ? await db.prepare('SELECT topics FROM push_sub WHERE ep=?').bind(ep).first() : null;
    const tps = (s && s.topics ? s.topics : 'cfs,tv').split(',');
    const list = (await db.prepare('SELECT id,topic,title,body,url,ts FROM push_tb WHERE ts>? ORDER BY id DESC LIMIT 5').bind(Date.now() - 6 * 3600000).all()).results.filter(x => tps.includes(x.topic));
    return J({ ok: true, list: list.slice(0, 1) });
  }
  if (m === 'POST' && a === 'chatdk') {
    await chatPushTables(db);
    if (!await rate(db, 'pushc:' + ip, 60, 3600000)) return bad('Thử lại sau', 429);
    const b = await req.json(), ep = String((b.sub || {}).endpoint || '');
    if (!PUSH_HOSTS.test(ep) || ep.length > 900) return bad('Trình duyệt này chưa hỗ trợ thông báo');
    const toks = (b.toks || []).slice(0, 20), map = await uidsFromTokens(db, toks), boxes = [];
    toks.forEach(t => { if (map[t]) boxes.push('u:' + map[t]); });
    (b.gids || []).slice(0, 60).forEach(g => { if (ID.test(String(g))) boxes.push('g:' + g); });
    if (!boxes.length) return bad('Chưa có danh tính chat');
    await db.prepare('INSERT OR REPLACE INTO chat_sub(ep,boxes,ts,fail) VALUES(?,?,?,0)').bind(ep, ',' + boxes.join(',') + ',', Date.now()).run();
    return J({ ok: true, n: boxes.length });
  }
  if (m === 'POST' && a === 'chathuy') { await chatPushTables(db); await db.prepare('DELETE FROM chat_sub WHERE ep=?').bind(String((await req.json()).endpoint || '')).run(); return J({ ok: true }); }
  if (m === 'GET' && a === 'chatmoi') {
    await chatPushTables(db);
    const s = await db.prepare('SELECT boxes FROM chat_sub WHERE ep=?').bind(url.searchParams.get('ep') || '').first();
    if (!s) return J({ ok: true, list: [] });
    const rs = (await db.prepare('SELECT box,title,body,ts FROM chat_tb WHERE ts>? ORDER BY ts DESC LIMIT 30').bind(Date.now() - 3600000).all()).results.filter(x => s.boxes.indexOf(',' + x.box + ',') > -1);
    return J({ ok: true, list: rs.slice(0, 1).map(x => ({ title: x.title, body: x.body, ts: x.ts, tag: x.box })) });
  }
  if (m === 'POST' && a === 'kiemtra') return J(Object.assign({ ok: true }, await pushCheckCfs(db, origin, ctx, false)));
  if (m === 'POST' && a === 'chay') {
    const b = await req.json(), v = await vapidKeys(db);
    if (b.k !== v.int) return bad('Sai khoá', 403);
    await pushRun(db, origin, +b.n, Math.max(0, +b.o || 0), ctx); return J({ ok: true });
  }
  return bad('Không có API này', 404);
}
// ===== Quyền ban quản trị cho các mục mới (lưu trên Cloudflare, gắn theo tên đăng nhập của Apps Script) =====
const CF_PERMS = { chat: 'Kiểm duyệt TGU Chat', congcu: 'Quản trị Công cụ', thuvien: 'Duyệt ảnh TGU Library', thongbao: 'Gửi thông báo đẩy', taikhoan: 'Tài khoản & nạp điểm' };
async function cfTables(db) {
  await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS asess(h TEXT PRIMARY KEY, user TEXT, owner INTEGER, ts INTEGER)'), db.prepare('CREATE TABLE IF NOT EXISTS cf_perm(user TEXT PRIMARY KEY, perms TEXT, ts INTEGER)')]);
  if (!cfTables.mig) { try { await db.prepare('ALTER TABLE cf_perm ADD COLUMN vaitro TEXT').run(); } catch (e) {} cfTables.mig = 1; } // vai trò chi tiết (phó QT, thủ quỹ, trưởng KD…)
}
async function cfRoleOf(db, user) { const r = await db.prepare('SELECT vaitro FROM cf_perm WHERE user=?').bind(user).first(); return (r && r.vaitro) || ''; }
async function adminWho(db, tok) { // { user, owner } của người đang đăng nhập trang quản trị (nhớ 10 phút)
  if (tok.length < 10 || tok.length > 300) return null;
  const h = 'who:' + await sha(tok), now = Date.now();
  await cfTables(db);
  const c = await db.prepare('SELECT user,owner,ts FROM asess WHERE h=?').bind(h).first();
  if (c && now - c.ts < 600000) return c.user || c.owner ? { user: c.user, owner: !!c.owner } : null;
  let who = null;
  try {
    const r = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'adminInfo', token: tok }), redirect: 'follow', signal: AbortSignal.timeout(15000) });
    const j = JSON.parse(await r.text()), me = j && j.ok && j.info && j.info.me;
    if (me) who = { user: String(me.user || '').toLowerCase(), owner: !!me.isOwner };
    if (me) { await db.prepare('CREATE TABLE IF NOT EXISTS adm_gperm(user TEXT PRIMARY KEY, perms TEXT, name TEXT, ts INTEGER)').run(); await db.prepare('INSERT OR REPLACE INTO adm_gperm(user,perms,name,ts) VALUES(?,?,?,?)').bind(String(me.user || '').toLowerCase(), (me.perms || []).join(','), String(me.name || '').slice(0, 60), Date.now()).run(); }
    if (me) { await db.prepare('CREATE TABLE IF NOT EXISTS adm_info(user TEXT PRIMARY KEY, name TEXT, role TEXT, ts INTEGER)').run(); await db.prepare('INSERT OR REPLACE INTO adm_info(user,name,role,ts) VALUES(?,?,?,?)').bind(who.user, String(me.name || '').slice(0, 60), me.isOwner ? 'owner' : String(me.role || ''), Date.now()).run(); }
  } catch (e) { return null; }
  await db.prepare('INSERT OR REPLACE INTO asess(h,user,owner,ts) VALUES(?,?,?,?)').bind(h, who ? who.user : '', who && who.owner ? 1 : 0, now).run();
  return who;
}
async function cfPermsOf(db, user) { const r = await db.prepare('SELECT perms FROM cf_perm WHERE user=?').bind(user).first(); return r && r.perms ? r.perms.split(',').filter(x => CF_PERMS[x]) : []; }
function cfNeed(p) { // quyền cần cho từng đường dẫn /api/admin/...
  const a = p[1], b = p[2];
  if (a === 'quyen') return b === 'toi' ? '*' : null; // null = chỉ Owner
  if (a === 'luotxem') return null; // thống kê truy cập theo trang: chỉ Owner
  if (a === 'diem') return '*'; // bảng điểm: kiểm tra cấp lãnh đạo trong admRoute
  if (a === 'fanpage') return '*'; // rà soát Fanpage: Owner hoặc quyền GAS 'facebook' (kiểm trong fpRoute)
  if (a === 'congcu') return 'congcu';
  if (a === 'tk') return ['file', 'files', 'tai'].includes(b) ? 'congcu' : 'taikhoan';
  if (a === 'tv') return 'thuvien';
  if (a === 'push') return 'thongbao';
  return 'chat'; // các đường dẫn kiểm duyệt TGU Chat
}
// ===== Điểm quản trị (KHÁC điểm nạp): mỗi bài / ảnh duyệt đăng = +1 điểm cho người duyệt =====
async function admDiemTables(db) { await db.prepare('CREATE TABLE IF NOT EXISTS adm_diem(id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, loai TEXT, ref TEXT, ts INTEGER, UNIQUE(loai,ref))').run(); }
async function admCredit(db, user, loai, ref) { // trả về true nếu cộng mới
  if (!user) return false; await admDiemTables(db);
  const r = await db.prepare('INSERT OR IGNORE INTO adm_diem(user,loai,ref,ts) VALUES(?,?,?,?)').bind(user, loai, String(ref), Date.now()).run();
  return r.meta.changes === 1;
}
async function admStats(db, user) {
  await admDiemTables(db);
  const now = new Date(Date.now() + 7 * 3600000), d0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 7 * 3600000; // nửa đêm giờ VN
  const m0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 7 * 3600000;
  const q = (w, b) => db.prepare('SELECT COUNT(*) n FROM adm_diem WHERE user=?' + w).bind(user, ...b).first();
  return { diem: (await q('', [])).n, homnay: (await q(' AND ts>=?', [d0])).n, thang: (await q(' AND ts>=?', [m0])).n,
    gan: (await db.prepare('SELECT loai,ref,ts FROM adm_diem WHERE user=? ORDER BY id DESC LIMIT 20').bind(user).all()).results };
}
async function admLeader(db, who) { // Owner · Phó quản trị · Quản trị viên
  if (who.owner) return true;
  const vt = await cfRoleOf(db, who.user); if (vt) return vt === 'pho' || vt === 'qtv';
  const r = await db.prepare('SELECT role FROM adm_info WHERE user=?').bind(who.user).first().catch(() => null);
  return !!r && r.role === 'admin'; // chưa đặt vai trò chi tiết: vai trò "Quản trị viên" bên Apps Script
}
async function admRoute(db, req, p, m, who) {
  await admDiemTables(db);
  const a = p[2];
  if (m === 'GET' && a === 'toi') return J(Object.assign({ ok: true, user: who.user, leader: await admLeader(db, who) }, await admStats(db, who.user)));
  if (m === 'POST' && a === 'duyet') { // gọi ngay sau khi duyệt & đăng confession trên Apps Script
    const n = +(await req.json()).number; if (!(n > 0)) return bad('Thiếu số bài');
    if (!who.user) return J({ ok: true, added: false });
    let found = false;
    try {
      const r = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'list' }), redirect: 'follow', signal: AbortSignal.timeout(20000) });
      found = (JSON.parse(await r.text()).items || []).some(x => +x.number === n);
    } catch (e) { return bad('Không kiểm tra được bài trên bảng tin, thử lại sau'); }
    if (!found) return bad('Bài #' + n + ' chưa có trên bảng tin nên chưa cộng điểm');
    const added = await admCredit(db, who.user, 'cfs', n);
    return J({ ok: true, added, diem: (await admStats(db, who.user)).diem });
  }
  if (m === 'POST' && a === 'go') { // gỡ bài khỏi bảng tin → trừ điểm đã cộng cho bài đó
    const n = +(await req.json()).number; if (!(n > 0)) return bad('Thiếu số bài');
    await db.prepare("DELETE FROM adm_diem WHERE loai='cfs' AND ref=?").bind(String(n)).run();
    return J({ ok: true });
  }
  if (m === 'GET' && a === 'bang') { // Owner, Phó quản trị, Quản trị viên xem điểm của mọi người
    if (!await admLeader(db, who)) return bad('Chỉ Owner, Phó quản trị và Quản trị viên xem được bảng điểm', 403);
    await db.prepare('CREATE TABLE IF NOT EXISTS adm_info(user TEXT PRIMARY KEY, name TEXT, role TEXT, ts INTEGER)').run();
    const now = new Date(Date.now() + 7 * 3600000), m0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 7 * 3600000;
    const d0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 7 * 3600000;
    return J({ ok: true, list: (await db.prepare("SELECT d.user, COUNT(*) diem, SUM(d.ts>=?) thang, SUM(d.ts>=?) homnay, SUM(d.loai='cfs') cfs, SUM(d.loai='anh') anh, MAX(d.ts) cuoi, i.name ten, c.vaitro FROM adm_diem d LEFT JOIN adm_info i ON i.user=d.user LEFT JOIN cf_perm c ON c.user=d.user GROUP BY d.user ORDER BY diem DESC").bind(m0, d0).all()).results });
  }
  return bad('Không có API này', 404);
}
const pairKey = (x, y) => 'p:' + (x < y ? x + '|' + y : y + '|' + x);
async function ensureMod(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS locks(k TEXT PRIMARY KEY, ts INTEGER, note TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS botlog(id INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT, role TEXT, text TEXT, ts INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS fmeta(id TEXT PRIMARY KEY, name TEXT, mime TEXT, size INTEGER, ts INTEGER)')
  ]);
}
const parseBody = b => { try { const o = JSON.parse(b); return o.v === 0 ? o.d : { t: 'enc' }; } catch (e) { return { t: 'enc' }; } };
async function cleanup(db) {
  const old = Date.now() - KEEP;
  await db.batch([
    db.prepare('DELETE FROM msgs WHERE ts<?').bind(old),
    db.prepare('DELETE FROM chunks WHERE fid IN (SELECT id FROM files WHERE ts<?)').bind(old),
    db.prepare('DELETE FROM files WHERE ts<?').bind(old),
    db.prepare('DELETE FROM fmeta WHERE ts<?').bind(old),
    db.prepare('DELETE FROM botlog WHERE ts<?').bind(old)
  ]);
}
async function uidsFromTokens(db, toks) {
  const out = {};
  for (const t of (toks || []).slice(0, 40)) {
    if (typeof t !== 'string' || t.length < 20 || t.length > 100) continue;
    const r = await db.prepare('SELECT id FROM users WHERE read_hash=?').bind(await sha(t)).first();
    if (r) out[t] = r.id;
  }
  return out;
}

export async function onRequest(ctx) {
  const { request: req, env } = ctx, db = env.DB;
  const url = new URL(req.url), p = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean), m = req.method;
  const ip = req.headers.get('cf-connecting-ip') || '0';
  try {
    if (m === 'GET' && p[0] === 'ping') return J({ ok: true, t: Date.now() });

    if (m === 'POST' && p[0] === 'register') {
      const b = await req.json(); const encPub = String(b.encPub || ''), tok = String(b.readToken || '');
      if (encPub.length < 40 || encPub.length > 400 || tok.length < 20 || tok.length > 100) return bad('Dữ liệu không hợp lệ');
      if (!await rate(db, 'reg:' + ip, 40, 3600000)) return bad('Tạo danh tính quá nhanh, thử lại sau', 429);
      const id = (await sha(encPub)).slice(0, 22), now = Date.now(), h = await sha(tok);
      await db.prepare('INSERT OR IGNORE INTO users(id,enc_pub,read_hash,created,last) VALUES(?,?,?,?,?)').bind(id, encPub, h, now, now).run();
      const u = await db.prepare('SELECT read_hash FROM users WHERE id=?').bind(id).first();
      if (u.read_hash !== h) return bad('Khoá không khớp', 409);
      return J({ ok: true, id });
    }

    if (m === 'GET' && p[0] === 'user' && ID.test(p[1] || '')) {
      const u = await db.prepare('SELECT id,enc_pub FROM users WHERE id=?').bind(p[1]).first();
      return u ? J({ ok: true, id: u.id, encPub: u.enc_pub }) : bad('Không tìm thấy mã này', 404);
    }

    if (m === 'POST' && p[0] === 'send') {
      const b = await req.json(); const to = String(b.to || ''), from = String(b.from || ''), body = String(b.body || '');
      if (!/^[ug]:[A-Za-z0-9_-]{16,44}$/.test(to) || !ID.test(from)) return bad('Địa chỉ không hợp lệ');
      if (body.length > MAX_BODY) return bad('Tin quá dài');
      if (await db.prepare('SELECT 1 FROM bans WHERE id=?').bind(from).first()) return bad('Danh tính này đã bị khoá do vi phạm', 403);
      await ensureMod(db);
      const lk = to[0] === 'g' ? to : pairKey(from, to.slice(2));
      if (await db.prepare('SELECT 1 FROM locks WHERE k=?').bind(lk).first()) return bad('Cuộc trò chuyện này đã bị quản trị viên khoá', 403);
      if (!await rate(db, 'snd:' + from, 40, 60000) || !await rate(db, 'sip:' + ip, 150, 60000)) return bad('Gửi quá nhanh, chờ chút nhé', 429);
      if (to[0] === 'u') {
        const rid = to.slice(2);
        if (!await db.prepare('SELECT 1 FROM users WHERE id=?').bind(rid).first()) return bad('Người nhận không tồn tại', 404);
        if (await db.prepare('SELECT 1 FROM blocks WHERE owner=? AND blocked=?').bind(rid, from).first()) return J({ ok: true, id: 0 });
      }
      const r = await db.prepare('INSERT INTO msgs(box,sender,body,ts) VALUES(?,?,?,?)').bind(to, from, body, Date.now()).run();
      if ((parseBody(body) || {}).t !== 'r') ctx.waitUntil(chatPush(db, to, from, body)); // thả cảm xúc: không gửi thông báo đẩy
      if (Math.random() < 0.03) ctx.waitUntil(cleanup(db));
      return J({ ok: true, id: r.meta.last_row_id });
    }

    if (m === 'POST' && p[0] === 'inbox') {
      const b = await req.json(); const boxes = (b.boxes || []).slice(0, 60);
      const map = await uidsFromTokens(db, boxes.filter(x => x.tok).map(x => x.tok));
      const out = [];
      for (const x of boxes) {
        let box;
        if (x.tok) { if (!map[x.tok]) continue; box = 'u:' + map[x.tok]; }
        else if (x.gid && ID.test(x.gid)) box = 'g:' + x.gid; else continue;
        const rs = await db.prepare('SELECT id,box,sender,body,ts FROM msgs WHERE box=? AND id>? ORDER BY id LIMIT 150').bind(box, Math.max(0, +x.after || 0)).all();
        for (const r of rs.results) out.push(r);
      }
      return J({ ok: true, msgs: out, ids: map, t: Date.now() });
    }

    if (m === 'POST' && p[0] === 'ack') {
      const b = await req.json(); const uid = (await uidsFromTokens(db, [b.tok]))[b.tok];
      if (!uid) return bad('Sai khoá', 403);
      return J({ ok: true });
    }

    if (m === 'POST' && p[0] === 'block') {
      const b = await req.json(); const uid = (await uidsFromTokens(db, [b.tok]))[b.tok];
      if (!uid || !ID.test(b.id || '')) return bad('Sai dữ liệu', 403);
      await db.prepare(b.on ? 'INSERT OR IGNORE INTO blocks(owner,blocked) VALUES(?,?)' : 'DELETE FROM blocks WHERE owner=? AND blocked=?').bind(uid, b.id).run();
      return J({ ok: true });
    }

    if (m === 'POST' && p[0] === 'report') {
      const b = await req.json();
      if (!await rate(db, 'rep:' + ip, 20, 3600000)) return bad('Báo cáo quá nhiều', 429);
      await db.prepare('INSERT INTO reports(reporter,sender,box,content,ts) VALUES(?,?,?,?,?)')
        .bind(String(b.reporter || '').slice(0, 44), String(b.sender || '').slice(0, 44), String(b.box || '').slice(0, 50), String(b.content || '').slice(0, 4000), Date.now()).run();
      return J({ ok: true });
    }

    if (p[0] === 'rnd') {
      await db.batch([
        db.prepare('CREATE TABLE IF NOT EXISTS rq(uid TEXT PRIMARY KEY, pid TEXT, ts INTEGER)'),
        db.prepare('CREATE TABLE IF NOT EXISTS rs(id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT, pa TEXT, b TEXT, pb TEXT, ts INTEGER, la INTEGER DEFAULT 0, lb INTEGER DEFAULT 0, ended INTEGER DEFAULT 0)'),
        db.prepare('CREATE TABLE IF NOT EXISTS rh(pk TEXT PRIMARY KEY, ts INTEGER)')
      ]);
      const b = await req.json().catch(() => ({}));
      const uid = (await uidsFromTokens(db, [b.tok]))[b.tok];
      if (!uid) return bad('Sai khoá', 403);
      if (await db.prepare('SELECT 1 FROM bans WHERE id=?').bind(uid).first()) return bad('Danh tính này đã bị khoá do vi phạm', 403);
      const now = Date.now(), COOL = 15 * 60000;
      const pk = (x, y) => x < y ? x + '|' + y : y + '|' + x;
      const view = r => { const A = r.a === uid; return { ok: true, sid: r.id, peer: A ? r.pb : r.pa, since: r.ts, now, my: A ? r.la : r.lb, their: A ? r.lb : r.la, ended: r.ended }; };
      const endS = async (r, code) => {
        await db.prepare('UPDATE rs SET ended=? WHERE id=? AND ended=0').bind(code, r.id).run();
        await db.prepare('INSERT OR REPLACE INTO rh(pk,ts) VALUES(?,?)').bind(pk(r.a, r.b), now).run();
      };
      const active = () => db.prepare('SELECT * FROM rs WHERE (a=? OR b=?) AND ended=0 ORDER BY id DESC LIMIT 1').bind(uid, uid).first();
      if (p[1] === 'join') {
        if (!ID.test(b.pid || '')) return bad('Sai dữ liệu');
        if (!await rate(db, 'rnj:' + uid, 30, 60000)) return bad('Đổi người quá nhanh, chờ chút nhé', 429);
        const cur = await active(); if (cur) await endS(cur, 2);
        await db.prepare('DELETE FROM rq WHERE uid=? OR ts<?').bind(uid, now - 15000).run();
        const cands = (await db.prepare('SELECT uid,pid FROM rq WHERE uid!=? ORDER BY ts LIMIT 25').bind(uid).all()).results;
        for (const c of cands) {
          const h = await db.prepare('SELECT ts FROM rh WHERE pk=?').bind(pk(uid, c.uid)).first();
          if (h && now - h.ts < COOL) continue;
          if (await db.prepare('SELECT 1 FROM blocks WHERE (owner=? AND blocked=?) OR (owner=? AND blocked=?)').bind(c.pid, b.pid, b.pid, c.pid).first()) continue;
          const del = await db.prepare('DELETE FROM rq WHERE uid=?').bind(c.uid).run();
          if (!del.meta.changes) continue;
          const ins = await db.prepare('INSERT INTO rs(a,pa,b,pb,ts) VALUES(?,?,?,?,?)').bind(c.uid, c.pid, uid, b.pid, now).run();
          if (Math.random() < 0.05) ctx.waitUntil(db.batch([db.prepare('DELETE FROM rs WHERE ts<?').bind(now - DAY), db.prepare('DELETE FROM rh WHERE ts<?').bind(now - COOL)]));
          return J(view({ id: ins.meta.last_row_id, a: c.uid, pa: c.pid, b: uid, pb: b.pid, ts: now, la: 0, lb: 0, ended: 0 }));
        }
        await db.prepare('INSERT OR REPLACE INTO rq(uid,pid,ts) VALUES(?,?,?)').bind(uid, b.pid, now).run();
        return J({ ok: true, wait: true });
      }
      if (p[1] === 'st') {
        if (+b.sid) { const r = await db.prepare('SELECT * FROM rs WHERE id=? AND (a=? OR b=?)').bind(+b.sid, uid, uid).first(); if (r) return J(view(r)); }
        const r = await active(); if (r) return J(view(r));
        const q = await db.prepare('UPDATE rq SET ts=? WHERE uid=?').bind(now, uid).run();
        return J({ ok: true, wait: !!q.meta.changes });
      }
      if (p[1] === 'like' || p[1] === 'leave') {
        const r = await db.prepare('SELECT * FROM rs WHERE id=? AND (a=? OR b=?)').bind(+b.sid, uid, uid).first();
        if (!r) { await db.prepare('DELETE FROM rq WHERE uid=?').bind(uid).run(); return J({ ok: true }); }
        if (r.ended) return J(view(r));
        if (p[1] === 'leave') { await endS(r, 2); r.ended = 2; return J(view(r)); }
        const v = +b.v === 1 ? 1 : -1, col = r.a === uid ? 'la' : 'lb';
        await db.prepare('UPDATE rs SET ' + col + '=? WHERE id=?').bind(v, r.id).run(); r[col] = v;
        if (v === -1) { await endS(r, 3); r.ended = 3; }
        else if (r.la === 1 && r.lb === 1) { await endS(r, 9); r.ended = 9; }
        return J(view(r));
      }
      if (p[1] === 'quit') { await db.prepare('DELETE FROM rq WHERE uid=?').bind(uid).run(); return J({ ok: true }); }
    }

    if (p[0] === 'file') {
      if (m === 'POST' && p[1] === 'init') {
        const b = await req.json(); const size = +b.size, chunks = +b.chunks;
        if (!(size > 0 && size <= MAX_FILE + 64 * 1024) || !(chunks > 0 && chunks <= 52)) return bad('Tệp tối đa 50 MB');
        if (!await rate(db, 'fil:' + ip, 40, 3600000)) return bad('Gửi tệp quá nhiều, thử lại sau', 429);
        const id = crypto.randomUUID().replace(/-/g, '');
        await db.prepare('INSERT INTO files(id,size,chunks,ts) VALUES(?,?,?,?)').bind(id, size, chunks, Date.now()).run();
        await ensureMod(db);
        await db.prepare('INSERT OR REPLACE INTO fmeta(id,name,mime,size,ts) VALUES(?,?,?,?,?)').bind(id, String(b.name || '').slice(0, 120), String(b.mime || '').slice(0, 80), size, Date.now()).run();
        return J({ ok: true, id });
      }
      const fid = p[1], idx = +p[2];
      if (!/^[a-f0-9]{32}$/.test(fid || '') || !(idx >= 0 && idx < 52)) return bad('Sai tệp');
      const f = await db.prepare('SELECT chunks FROM files WHERE id=?').bind(fid).first();
      if (!f || idx >= f.chunks) return bad('Tệp không tồn tại hoặc đã hết hạn (7 ngày)', 404);
      if (m === 'PUT') {
        const buf = await req.arrayBuffer(); if (buf.byteLength > CHUNK + 64) return bad('Mảnh quá lớn');
        await db.prepare('INSERT OR REPLACE INTO chunks(fid,idx,data) VALUES(?,?,?)').bind(fid, idx, buf).run();
        return J({ ok: true });
      }
      if (m === 'GET') {
        const r = await db.prepare('SELECT data FROM chunks WHERE fid=? AND idx=?').bind(fid, idx).first();
        if (!r) return bad('Thiếu mảnh tệp', 404);
        return new Response(new Uint8Array(r.data), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=86400' } });
      }
    }

    if (p[0] === 'push') return await pushRoute(db, req, p, m, ip, url, ctx);
    if (p[0] === 'tv') return await tvRoute(db, env.TV, req, p, m, ip, url, env, ctx);
    if (p[0] === 'tk') return await tkRoute(db, req, p, m, ip);
    if (p[0] === 'cfs' && p[1] === 'anh') return await cfsAnh(env.ANH, db, req, p, m, ip, url, ctx);
    if (p[0] === 'cfs') return await cfsRoute(db, req, p, m, ctx);
    if (p[0] === 'trochoi') return await tcRoute(db, req, p, m, ip, url);
    if (p[0] === 'ai' && p[1] === 'giong') return await giongRoute(db, env, req, p, m, url, ctx);
    if (p[0] === 'ai' && p[1] === 'anh') return await anhAiRoute(db, env, req, p, m, url);
    if (p[0] === 'ai' && p[1] === 'content') return await contentAiRoute(db, env, req, p, m);
    if (p[0] === 'ai' && p[1] === 'tomtat') return await tomTatRoute(db, env, req, p, m);
    if (p[0] === 'ai' && p[1] === 'video') return await videoRoute(db, req, p, m, url);

    if (m === 'GET' && p[0] === 'congcu') {
      await ccTable(db);
      const r = await db.prepare("SELECT v,ts FROM cfg WHERE k='congcu'").first();
      if (!r) return bad('Chưa có dữ liệu', 404);
      return new Response(r.v, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=30' } });
    }

    if (p[0] === 'hit' && m === 'POST') { // đếm lượt vào từng trang/tính năng (không lưu IP, chỉ cộng dồn theo ngày)
      let b = {}; try { b = await req.json(); } catch (e) {}
      let path = String(b.p || '/').split(/[?#]/)[0].replace(/index\.html$/, '').replace(/\.html$/, '').slice(0, 80) || '/';
      if (!/^\/[\w\-\/.%]*$/.test(path)) return J({ ok: true });
      const ev = String(b.e || '').replace(/[^\w\-:.]/g, '').slice(0, 40);
      const key = ev ? path + '#' + ev : path, day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      await db.prepare('CREATE TABLE IF NOT EXISTS hit_day(day TEXT, path TEXT, n INTEGER DEFAULT 0, u INTEGER DEFAULT 0, PRIMARY KEY(day,path))').run();
      await db.prepare('INSERT INTO hit_day(day,path,n,u) VALUES(?,?,1,?) ON CONFLICT(day,path) DO UPDATE SET n=n+1, u=u+excluded.u').bind(day, key, b.u ? 1 : 0).run();
      return J({ ok: true });
    }
    if (p[0] === 'admin') {
      const key = req.headers.get('x-admin-key') || '', cfs = req.headers.get('x-cfs-token') || '';
      let who = env.ADMIN_KEY && key === env.ADMIN_KEY ? { user: '', owner: true } : (cfs ? await adminWho(db, cfs) : null);
      if (!who) return bad('Sai khoá quản trị — hãy đăng nhập lại trang quản trị', 403);
      await cfTables(db);
      const need = cfNeed(p), myPerms = who.owner ? Object.keys(CF_PERMS) : await cfPermsOf(db, who.user);
      if (!who.owner && need !== '*' && (!need || !myPerms.includes(need))) return bad(need ? 'Bạn chưa được cấp quyền: ' + CF_PERMS[need] + '. Nhờ Owner bật trong tab Quản lý.' : 'Chỉ Owner mới làm được việc này', 403);
      if (p[1] === 'quyen') {
        if (p[2] === 'toi') return J({ ok: true, owner: who.owner, user: who.user, perms: myPerms, vaitro: who.owner ? 'owner' : await cfRoleOf(db, who.user), all: CF_PERMS });
        if (m === 'GET') { const rs = (await db.prepare('SELECT user,perms,vaitro FROM cf_perm').all()).results, map = {}, roles = {}; rs.forEach(r => { map[r.user] = (r.perms || '').split(',').filter(x => CF_PERMS[x]); if (r.vaitro) roles[r.user] = r.vaitro; }); return J({ ok: true, map, roles, all: CF_PERMS }); }
        const b = await req.json(), u = String(b.user || '').toLowerCase().trim();
        if (!/^[a-z0-9._-]{3,30}$/.test(u)) return bad('Tên đăng nhập không hợp lệ');
        const ps = (b.perms || []).filter((x, i, arr) => CF_PERMS[x] && arr.indexOf(x) === i), vt = /^[a-z]{2,16}$/.test(b.vaitro || '') ? b.vaitro : '';
        if (ps.length || vt) await db.prepare('INSERT OR REPLACE INTO cf_perm(user,perms,ts,vaitro) VALUES(?,?,?,?)').bind(u, ps.join(','), Date.now(), vt).run();
        else await db.prepare('DELETE FROM cf_perm WHERE user=?').bind(u).run();
        return J({ ok: true, perms: ps });
      }
      if (p[1] === 'luotxem') {
        const q = url.searchParams;
        await db.prepare('CREATE TABLE IF NOT EXISTS hit_day(day TEXT, path TEXT, n INTEGER DEFAULT 0, u INTEGER DEFAULT 0, PRIMARY KEY(day,path))').run();
        const fq = /^\d{4}-\d{2}-\d{2}$/.test(q.get('from') || '') ? q.get('from') : '', days = fq ? Math.max(1, Math.round((Date.now() + 7 * 3600e3 - Date.parse(fq)) / DAY) + 1) : Math.min(365, Math.max(1, +q.get('days') || 14)), from = fq || new Date(Date.now() + 7 * 3600e3 - (days - 1) * DAY).toISOString().slice(0, 10);
        const rows = (await db.prepare('SELECT path, SUM(n) n, SUM(u) u FROM hit_day WHERE day>=? GROUP BY path ORDER BY n DESC LIMIT 300').bind(from).all()).results;
        const daily = (await db.prepare("SELECT day, SUM(n) n, SUM(u) u FROM hit_day WHERE day>=? AND path NOT LIKE '%#%' GROUP BY day ORDER BY day").bind(from).all()).results;
        const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
        const now = (await db.prepare("SELECT path, n, u FROM hit_day WHERE day=? AND path NOT LIKE '%#%' ORDER BY n DESC LIMIT 15").bind(today).all()).results;
        const first = await db.prepare('SELECT MIN(day) d FROM hit_day').first();
        return J({ ok: true, days, from, first: first && first.d, rows, daily, today: now });
      }
      if (p[1] === 'diem') return await admRoute(db, req, p, m, who);
      if (p[1] === 'fanpage') return await fpRoute(db, req, p, m, who);
      await ensureMod(db);
      const q = url.searchParams;
      if (p[1] === 'push') {
        await pushTables(db);
        if (m === 'GET') return J({ ok: true, subs: (await db.prepare('SELECT COUNT(*) n FROM push_sub').first()).n, list: (await db.prepare('SELECT id,topic,title,body,url,ts FROM push_tb ORDER BY id DESC LIMIT 20').all()).results });
        const b = await req.json();
        if (b.check) return J(Object.assign({ ok: true }, await pushCheckCfs(db, url.origin, ctx, true)));
        if (!String(b.title || '').trim()) return bad('Nhập tiêu đề thông báo');
        await pushNotify(db, url.origin, ctx, ['cfs', 'tv'].includes(b.topic) ? b.topic : 'cfs', b.title, b.body, String(b.url || '/').startsWith('/') ? b.url : '/');
        return J({ ok: true });
      }
      if (p[1] === 'tv') return await tvAdmin(env.TV, req, p, m, q, env, ctx, who);
      if (p[1] === 'tk') return await tkAdmin(db, req, p, m, q);
      if (p[1] === 'congcu') {
        await ccTable(db);
        if (m === 'GET') { const r = await db.prepare("SELECT v,ts FROM cfg WHERE k='congcu_full'").first() || await db.prepare("SELECT v,ts FROM cfg WHERE k='congcu'").first(); return J({ ok: true, data: r ? JSON.parse(r.v) : null, ts: r ? r.ts : 0 }); }
        if (m === 'POST') {
          const raw = await req.text(); if (raw.length > CC_MAX) return bad('Dữ liệu quá lớn');
          let o; try { o = ccClean(JSON.parse(raw)); } catch (e) { return bad(e.message || 'JSON lỗi'); }
          const ts = Date.now();
          await db.batch([db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('congcu_full',?,?)").bind(JSON.stringify(o), ts),
            db.prepare("INSERT OR REPLACE INTO cfg(k,v,ts) VALUES('congcu',?,?)").bind(JSON.stringify(ccPublic(o)), ts)]);
          return J({ ok: true, ts });
        }
        if (m === 'DELETE') { await db.prepare("DELETE FROM cfg WHERE k IN ('congcu','congcu_full')").run(); return J({ ok: true }); }
      }
      if (m === 'GET' && p[1] === 'convs') {
        const g = (await db.prepare("SELECT box, COUNT(*) n, MAX(ts) last, MAX(id) mx FROM msgs WHERE box LIKE 'g:%' GROUP BY box ORDER BY last DESC LIMIT 300").all()).results;
        for (const x of g) { const r = await db.prepare('SELECT body FROM msgs WHERE id=?').bind(x.mx).first(); x.name = (r && parseBody(r.body).gn) || ''; x.k = x.box; }
        const d = (await db.prepare("SELECT box, sender, COUNT(*) n, MAX(ts) last FROM msgs WHERE box LIKE 'u:%' GROUP BY box, sender").all()).results;
        const pm = {};
        for (const x of d) { const a = x.box.slice(2), k = pairKey(a, x.sender); const o = pm[k] || (pm[k] = { k, a: a < x.sender ? a : x.sender, b: a < x.sender ? x.sender : a, n: 0, last: 0 }); o.n += x.n; o.last = Math.max(o.last, x.last); }
        const locks = (await db.prepare('SELECT k FROM locks').all()).results.map(x => x.k);
        const bots = (await db.prepare('SELECT sid, COUNT(*) n, MAX(ts) last FROM botlog GROUP BY sid ORDER BY last DESC LIMIT 200').all()).results;
        return J({ ok: true, groups: g, dms: Object.values(pm).sort((x, y) => y.last - x.last).slice(0, 400), bots, locks });
      }
      if (m === 'GET' && p[1] === 'msgs') {
        const k = q.get('k') || '';
        let rs;
        if (/^g:[A-Za-z0-9_-]{16,44}$/.test(k)) rs = await db.prepare('SELECT id,box,sender,body,ts FROM msgs WHERE box=? ORDER BY id LIMIT 1000').bind(k).all();
        else if (/^p:[A-Za-z0-9_-]{16,44}\|[A-Za-z0-9_-]{16,44}$/.test(k)) { const [a, b2] = k.slice(2).split('|'); rs = await db.prepare('SELECT id,box,sender,body,ts FROM msgs WHERE (box=? AND sender=?) OR (box=? AND sender=?) ORDER BY id LIMIT 1000').bind('u:' + a, b2, 'u:' + b2, a).all(); }
        else if (/^b:[A-Za-z0-9_-]{4,30}$/.test(k)) { const r2 = await db.prepare('SELECT id,role,text,ts FROM botlog WHERE sid=? ORDER BY id LIMIT 1000').bind(k.slice(2)).all(); return J({ ok: true, msgs: r2.results.map(x => ({ id: x.id, sender: x.role === 'user' ? 'Người dùng' : 'Bot TGU', ts: x.ts, p: { t: 'x', text: x.text } })) }); }
        else return bad('Sai mã cuộc trò chuyện');
        const out = [];
        for (const x of rs.results) { const pp = parseBody(x.body); if (pp.t === 'f' && pp.f) { const fm = await db.prepare('SELECT chunks FROM files WHERE id=?').bind(pp.f.id).first(); pp.f.alive = !!fm; } out.push({ id: x.id, sender: x.sender, ts: x.ts, p: pp }); }
        return J({ ok: true, msgs: out });
      }
      if (m === 'POST' && p[1] === 'lock') {
        const b = await req.json(); const k = String(b.k || '');
        if (!/^(g|p):/.test(k) || k.length > 100) return bad('Sai mã');
        await db.prepare(b.on ? 'INSERT OR REPLACE INTO locks(k,ts,note) VALUES(?,?,?)' : 'DELETE FROM locks WHERE k=?').bind(...(b.on ? [k, Date.now(), 'admin'] : [k])).run();
        return J({ ok: true });
      }
      if (m === 'POST' && p[1] === 'purge') {
        const b = await req.json(); const k = String(b.k || '');
        let ids = [];
        if (/^g:[A-Za-z0-9_-]{16,44}$/.test(k)) ids = (await db.prepare('SELECT id,body FROM msgs WHERE box=?').bind(k).all()).results;
        else if (/^p:/.test(k)) { const [a, b2] = k.slice(2).split('|'); ids = (await db.prepare('SELECT id,body FROM msgs WHERE (box=? AND sender=?) OR (box=? AND sender=?)').bind('u:' + a, b2, 'u:' + b2, a).all()).results; }
        else if (/^b:/.test(k)) { await db.prepare('DELETE FROM botlog WHERE sid=?').bind(k.slice(2)).run(); return J({ ok: true }); }
        else return bad('Sai mã');
        for (const x of ids) {
          const pp = parseBody(x.body);
          if (pp.t === 'f' && pp.f && /^[a-f0-9]{32}$/.test(pp.f.id)) await db.batch([db.prepare('DELETE FROM chunks WHERE fid=?').bind(pp.f.id), db.prepare('DELETE FROM files WHERE id=?').bind(pp.f.id), db.prepare('DELETE FROM fmeta WHERE id=?').bind(pp.f.id)]);
          await db.prepare('DELETE FROM msgs WHERE id=?').bind(x.id).run();
        }
        return J({ ok: true, deleted: ids.length });
      }
      if (m === 'GET' && p[1] === 'rnd') {
        const one = async (sql) => { try { return await db.prepare(sql).first(); } catch (e) { return null; } };
        const now = Date.now();
        const wait = await one('SELECT COUNT(*) n FROM rq WHERE ts>' + (now - 15000));
        const live = await one('SELECT COUNT(*) n FROM rs WHERE ended=0 AND ts>' + (now - 3 * 3600000));
        const today = await one('SELECT COUNT(*) n, SUM(CASE WHEN ended=9 THEN 1 ELSE 0 END) m FROM rs WHERE ts>' + (now - DAY));
        const bot = await one('SELECT COUNT(DISTINCT sid) n FROM botlog WHERE ts>' + (now - DAY));
        return J({ ok: true, waiting: wait ? wait.n : 0, live: live ? live.n : 0, today: today ? today.n : 0, matched: today ? (today.m || 0) : 0, botToday: bot ? bot.n : 0 });
      }
      if (m === 'GET' && p[1] === 'files') {
        const rs = await db.prepare('SELECT m.id,m.name,m.mime,m.size,m.ts,f.chunks FROM fmeta m JOIN files f ON f.id=m.id ORDER BY m.ts DESC LIMIT 300').all();
        return J({ ok: true, files: rs.results });
      }
      if (m === 'GET' && p[1] === 'reports') {
        const rs = await db.prepare("SELECT * FROM reports ORDER BY (status='new') DESC, id DESC LIMIT 200").all();
        return J({ ok: true, reports: rs.results });
      }
      if (m === 'POST' && p[1] === 'resolve') {
        const b = await req.json();
        await db.prepare('UPDATE reports SET status=? WHERE id=?').bind(b.ban ? 'banned' : 'done', +b.id).run();
        if (b.ban && ID.test(b.sender || '')) {
          await db.prepare('INSERT OR REPLACE INTO bans(id,ts,reason) VALUES(?,?,?)').bind(b.sender, Date.now(), 'report#' + b.id).run();
          await db.prepare('DELETE FROM msgs WHERE sender=?').bind(b.sender).run();
        }
        return J({ ok: true });
      }
    }
    return bad('Không có API này', 404);
  } catch (e) { return bad('Lỗi máy chủ: ' + (e && e.message || e), 500); }
}
