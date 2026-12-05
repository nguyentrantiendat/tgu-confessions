// Bot trò chuyện cho "Chat ngẫu nhiên" khi chưa có ai online. Luôn tự nhận là bot.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const SYS = `Bạn là "Bot TGU" — bạn trò chuyện vui vẻ cho sinh viên Trường ĐH Tiền Giang trong lúc họ chờ ghép cặp chat ngẫu nhiên.
Phong cách: thân thiện, xưng "mình" gọi "bạn", câu ngắn (1-3 câu), tự nhiên như nhắn tin, thỉnh thoảng hỏi lại để câu chuyện tiếp tục, có thể dùng emoji vừa phải.
Nếu được hỏi, nói thật mình là bot, không phải người. Không hỏi hay xin thông tin cá nhân (tên thật, SĐT, Facebook, địa chỉ). Từ chối nhẹ nhàng nội dung 18+, thù ghét, nguy hiểm. Nếu người dùng có dấu hiệu buồn bã nghiêm trọng hay muốn tự hại, khuyên họ tìm người thân, thầy cô hoặc gọi đường dây hỗ trợ 111 (trẻ em) / 1900 1267.`;
async function rate(db, key, limit, winMs) {
  if (!db) return true;
  const w = Math.floor(Date.now() / winMs);
  const r = await db.prepare('SELECT n,win FROM rate WHERE k=?').bind(key).first();
  if (!r || r.win !== w) { await db.prepare('INSERT OR REPLACE INTO rate(k,n,win) VALUES(?,1,?)').bind(key, w).run(); return true; }
  if (r.n >= limit) return false;
  await db.prepare('UPDATE rate SET n=n+1 WHERE k=?').bind(key).run(); return true;
}
export async function onRequestPost({ request, env }) {
  const busy = 'Hệ thống đang quá tải (đang bảo trì), bạn thử lại sau ít phút nhé.';
  if (!env.GEMINI_API_KEY) return J({ ok: false, error: busy }, 503);
  const ip = request.headers.get('cf-connecting-ip') || '0';
  if (!await rate(env.DB, 'rbot:' + ip, 20, 60000)) return J({ ok: false, error: 'Bạn nhắn nhanh quá, chờ chút nhé.' }, 429);
  let b; try { b = await request.json(); } catch (e) { return J({ ok: false, error: 'Dữ liệu không hợp lệ' }, 400); }
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-16)
    .map(h => ({ role: h.me ? 'user' : 'model', parts: [{ text: String(h.text || '').slice(0, 800) }] })).filter(h => h.parts[0].text.trim());
  if (!hist.length || hist[hist.length - 1].role !== 'user') return J({ ok: false, error: 'Thiếu tin nhắn' }, 400);
  while (hist.length && hist[0].role !== 'user') hist.shift();
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: SYS }] }, contents: hist, generationConfig: { temperature: 0.9, maxOutputTokens: 300 } });
  for (const m of [env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body, signal: AbortSignal.timeout(15000) });
      if (!r.ok) continue;
      const j = await r.json();
      const t = ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (t) {
        const out = t.slice(0, 1200), sid = String(b.sid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30);
        if (env.DB && sid.length >= 4) {
          try {
            const now = Date.now(), last = hist[hist.length - 1].parts[0].text;
            await env.DB.batch([
              env.DB.prepare('CREATE TABLE IF NOT EXISTS botlog(id INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT, role TEXT, text TEXT, ts INTEGER)'),
              env.DB.prepare('INSERT INTO botlog(sid,role,text,ts) VALUES(?,?,?,?)').bind(sid, 'user', last, now),
              env.DB.prepare('INSERT INTO botlog(sid,role,text,ts) VALUES(?,?,?,?)').bind(sid, 'bot', out, now + 1)
            ]);
          } catch (e) {}
        }
        return J({ ok: true, text: out });
      }
    } catch (e) {}
  }
  return J({ ok: false, error: busy }, 502);
}
