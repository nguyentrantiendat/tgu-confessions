// Trợ lý TGU: hỏi đáp bằng Gemini, trả lời dựa trên tin trường (/api/tgu) và việc làm (/vieclam).
// Khoá API nằm trong biến bí mật GEMINI_API_KEY của Cloudflare — trình duyệt không bao giờ thấy.
const CFS = 'https://script.google.com/macros/s/AKfycbzVqs37MWmJnUKUQVd_R8YDyOvCpoCdDMIGvhUC_ztZsAL0SqnhTUGr3lzejMirPdi6-g/exec';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function rate(db, key, limit, winMs) {
  if (!db) return true;
  const w = Math.floor(Date.now() / winMs);
  const r = await db.prepare('SELECT n,win FROM rate WHERE k=?').bind(key).first();
  if (!r || r.win !== w) { await db.prepare('INSERT OR REPLACE INTO rate(k,n,win) VALUES(?,1,?)').bind(key, w).run(); return true; }
  if (r.n >= limit) return false;
  await db.prepare('UPDATE rate SET n=n+1 WHERE k=?').bind(key).run(); return true;
}

async function context(origin) {
  const cache = caches.default, key = new Request('https://cache.local/ai-context-v1');
  const hit = await cache.match(key); if (hit) return hit.text();
  const [news, tgu, own] = await Promise.all([
    fetch(origin + '/api/tgu', { signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => ({ items: [] })),
    fetch(origin + '/api/tgujobs', { signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => ({ items: [] })),
    fetch(CFS, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'vlList' }), redirect: 'follow', signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => ({ items: [] }))
  ]);
  const n = (news.items || []).slice(0, 70).map(x => `- [${x.section}] ${x.title}${x.date ? ' (' + x.date + ')' : ''}: ${(x.desc || '').slice(0, 220)} | Link: ${origin}/truong?bai=${x.id}`).join('\n');
  const seen = new Set(); const jobs = [];
  for (const j of [...(own.items || []), ...(tgu.items || [])]) {
    const k = (j.company + '|' + j.title).toLowerCase(); if (seen.has(k)) continue; seen.add(k);
    jobs.push(`- ${j.title} — ${j.company} | ${j.type || ''} | Lương: ${j.salary || 'thoả thuận'} | Nơi làm: ${j.location || ''}${j.deadline ? ' | Hạn: ' + j.deadline : ''}`);
  }
  const depts = (news.depts || []).map(d => d.name).join(', ');
  const txt = `TIN TỨC & THÔNG BÁO MỚI NHẤT CỦA TRƯỜNG (nguồn tgu.edu.vn):\n${n}\n\nKHOA / PHÒNG BAN: ${depts}\n\nVIỆC LÀM ĐANG TUYỂN (xem tại ${origin}/vieclam):\n${jobs.slice(0, 60).join('\n')}`;
  ctx_put(cache, key, txt);
  return txt;
}
function ctx_put(cache, key, txt) { try { cache.put(key, new Response(txt, { headers: { 'cache-control': 'public, max-age=900' } })); } catch (e) {} }

/* Người dùng gõ mã bài: "#365" (confession) hoặc "bài 20351" / link ?bai=20351 (tin trường) → lấy nội dung để tóm tắt */
const plain = h => String(h || '').replace(/<(br|\/p|\/li|\/h\d|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
async function findPost(q, origin) {
  const tgu = /bai=(\d{4,7})/i.exec(q) || /(?:bài|tin|mã|ma|bai)\s*(?:viết|số|so)?\s*#?\s*(\d{5,7})\b/i.exec(q) || /(?:^|\s)#?(\d{5,7})(?:\s|$)/.exec(q);
  if (tgu && +tgu[1] >= 10000) {
    const d = await fetch(origin + '/api/tgu?id=' + tgu[1], { signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => null);
    if (d && d.ok) return { kind: 'tin trường', ref: 'bài ' + tgu[1], title: d.title, date: d.date, link: origin + '/truong?bai=' + tgu[1], text: plain(d.html).slice(0, 6000), files: (d.html.match(/drive\.google\.com\/file/g) || []).length };
    return { missing: 'bài ' + tgu[1] + ' trên tgu.edu.vn' };
  }
  const cf = /#\s*(\d{1,5})\b/.exec(q) || /(?:confession|cfs|bài|mã|bai|ma)\s*(?:viết|số|so)?\s*#?\s*(\d{1,4})\b/i.exec(q);
  if (cf) {
    const n = +cf[1];
    const j = await fetch(CFS, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'list' }), redirect: 'follow', signal: AbortSignal.timeout(12000) }).then(r => r.json()).catch(() => ({ items: [] }));
    const it = (j.items || []).find(x => +x.number === n);
    if (it) return { kind: 'confession', ref: '#' + n, title: 'Confession #' + n, date: it.date, link: origin + '/#cfs-' + n, text: String(it.content || '').slice(0, 6000), category: it.category, likes: it.likes, comments: Array.isArray(it.comments) ? it.comments.length : it.comments };
    return { missing: 'confession #' + n };
  }
  return null;
}

const SYSTEM = (ctx, origin) => `Bạn là "Trợ lý TGU" trên web TGU Confessions (${origin}) — trợ lý thân thiện cho sinh viên Trường Đại học Tiền Giang (TGU), Đồng Tháp.
PHẠM VI (bắt buộc): Bạn CHỈ trả lời câu hỏi liên quan tới (1) Trường Đại học Tiền Giang: tin tức, thông báo, đào tạo, học phí, lịch thi, tuyển sinh, khoa/phòng ban; (2) các tiện ích và nội dung trên web TGU Confessions: confession, tóm tắt bài, việc làm, chợ đồ cũ, tiệm tạp hoá, giải đấu, tính điểm học phần.
Với MỌI câu hỏi nằm ngoài phạm vi trên (kiến thức chung, làm bài tập/giải đề, viết code, dịch thuật, thời sự, giải trí, tư vấn tình cảm, y tế, pháp lý…), KHÔNG trả lời nội dung, chỉ đáp đúng một câu: "Xin lỗi bạn 🙏 Câu hỏi này nằm ngoài khả năng của Trợ lý TGU. Mình chỉ hỗ trợ thông tin về Trường Đại học Tiền Giang và các tiện ích trên web TGU Confessions."
Chỉ chào lại khi người dùng chào; còn lại đi thẳng vào câu trả lời, KHÔNG mở đầu bằng lời chào hay giới thiệu bản thân.
Quy tắc:
- Trả lời bằng tiếng Việt, ngắn gọn, dễ hiểu, xưng "mình", gọi người dùng là "bạn".
- Ưu tiên dùng DỮ LIỆU bên dưới. Khi nhắc tới một tin/thông báo, ghi kèm link của tin đó. Khi nói về việc làm, gợi ý vào ${origin}/vieclam.
- Nếu dữ liệu không có câu trả lời, nói rõ là chưa thấy thông tin và gợi ý xem tgu.edu.vn hoặc liên hệ phòng ban liên quan. Không bịa ngày giờ, số tiền, tên người.
- Tiện ích trên web: Tính điểm học phần (${origin}/diem), Chợ đồ cũ (${origin}/cho), Tiệm tạp hoá (${origin}/shop), Giải đấu (${origin}/giaidau), Việc làm (${origin}/vieclam), Thông tin trường (${origin}/truong).
- Khi có mục "BÀI CẦN TÓM TẮT", hãy tóm tắt bài đó: 1 câu ý chính, rồi 3–6 gạch đầu dòng các điểm quan trọng (ngày giờ, đối tượng, việc cần làm, hạn chót nếu có), cuối cùng ghi link bài. Với confession: tóm tắt trung lập, không phán xét, không đoán danh tính người viết hay người được nhắc tên.
- Không yêu cầu, không ghi nhớ thông tin cá nhân. Không bàn nội dung nhạy cảm, xúc phạm; không giúp gian lận thi cử.
DỮ LIỆU (cập nhật tự động):
${ctx}`;

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return J({ ok: false, error: 'Trợ lý AI chưa được cấu hình (thiếu khoá Gemini).' }, 503);
  const ip = request.headers.get('cf-connecting-ip') || '0';
  if (!await rate(env.DB, 'ai:' + ip, 8, 60000) || !await rate(env.DB, 'aid:' + ip, 60, 86400000)) return J({ ok: false, error: 'Bạn hỏi hơi nhanh, chờ một chút rồi hỏi tiếp nhé 🙏' }, 429);
  let b; try { b = await request.json(); } catch (e) { return J({ ok: false, error: 'Dữ liệu không hợp lệ' }, 400); }
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-8)
    .map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: String(m.text || '').slice(0, 1500) }] }))
    .filter(m => m.parts[0].text.trim());
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return J({ ok: false, error: 'Hãy nhập câu hỏi.' }, 400);
  const origin = new URL(request.url).origin;
  const ctx = await context(origin);
  const lastQ = msgs[msgs.length - 1].parts[0].text;
  const post = await findPost(lastQ, origin).catch(() => null);
  if (post && post.missing) return J({ ok: true, text: 'Mình không tìm thấy ' + post.missing + '. Bạn kiểm tra lại mã bài nhé (confession dùng dạng #365, tin trường dùng dạng "bài 20351" hoặc dán link ?bai=…).' });
  if (post) msgs[msgs.length - 1].parts[0].text = lastQ + '\n\n--- BÀI CẦN TÓM TẮT (' + post.kind + ' ' + post.ref + ') ---\nTiêu đề: ' + post.title + (post.date ? '\nNgày: ' + post.date : '') + (post.category ? '\nChủ đề: ' + post.category : '') + '\nLink: ' + post.link + (post.files ? '\n(Bài có ' + post.files + ' tệp đính kèm, xem ở link)' : '') + '\nNội dung:\n' + (post.text || '(bài chỉ có hình ảnh/tệp, không có chữ)');
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM(ctx, origin) }] }, contents: msgs, generationConfig: { temperature: 0.4, maxOutputTokens: 900 } });
  /* "-latest" luôn trỏ tới model Flash mới nhất của Google, không lo bị ngừng hỗ trợ */
  const models = [...new Set([env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-flash-lite-latest'].filter(Boolean))];
  const t0 = Date.now();
  let last = '';
  for (const m of models) {
    if (Date.now() - t0 > 40000) break;
    let r;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body, signal: AbortSignal.timeout(25000) }); }
    catch (e) { last = 'high demand (timeout)'; continue; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      return J({ ok: true, text: text || 'Mình chưa trả lời được câu này, bạn hỏi lại cách khác nhé.' });
    }
    last = (j.error && j.error.message) || ('HTTP ' + r.status);
    if (r.status === 429) return J({ ok: false, error: 'Hệ thống đang quá tải (đang bảo trì), bạn thử lại sau ít phút nhé.' }, 429);
    if (r.status === 401 || r.status === 403) break;   // khoá sai: không thử tiếp
    /* 404/400 (model không có) hoặc 5xx (Google quá tải) → thử model dự phòng */
  }
  return J({ ok: false, error: /high demand|overload|unavailable|location|quota|exhaust|429|5\d\d/i.test(last) ? 'Hệ thống đang quá tải (đang bảo trì), bạn thử lại sau ít phút nhé.' : 'Trợ lý AI đang gặp lỗi: ' + last.slice(0, 160) }, 502);
}
