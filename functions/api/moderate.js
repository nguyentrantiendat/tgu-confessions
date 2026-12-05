// AI chấm sơ confession chờ duyệt — gắn cờ 🟢/🟡/🔴 cho admin.
// AI CHỈ gợi ý; admin vẫn là người quyết định duyệt/xoá. Không tự duyệt, không tự xoá.
// Khoá Gemini nằm trong biến bí mật GEMINI_API_KEY (không lộ ra trình duyệt).
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function rate(db, key, limit, winMs) {
  if (!db) return true;
  const w = Math.floor(Date.now() / winMs);
  const r = await db.prepare('SELECT n,win FROM rate WHERE k=?').bind(key).first();
  if (!r || r.win !== w) { await db.prepare('INSERT OR REPLACE INTO rate(k,n,win) VALUES(?,1,?)').bind(key, w).run(); return true; }
  if (r.n >= limit) return false;
  await db.prepare('UPDATE rate SET n=n+1 WHERE k=?').bind(key).run(); return true;
}

const SYSTEM = `Bạn là trợ lý kiểm duyệt cho trang confession ẩn danh của sinh viên Trường ĐH Tiền Giang. Nhiệm vụ: chấm SƠ BỘ từng bài để GỢI Ý cho quản trị viên (con người) quyết định. Bạn KHÔNG duyệt hay xoá gì cả.
Với mỗi bài, gán một mức cờ:
- "green" (🟢 Ổn): nội dung bình thường, tâm sự, hỏi han, góp ý nhẹ nhàng, không vi phạm.
- "yellow" (🟡 Cảnh báo): cần người xem kỹ — ví dụ: ngôn từ hơi mạnh/chửi thề nhẹ, nhắc tên riêng hoặc lớp của người khác (có thể gây phiền), chuyện tình cảm nhạy cảm, bóng gió tiêu cực, nghi ngờ quảng cáo.
- "red" (🔴 Bất ổn): nhiều khả năng vi phạm — xúc phạm/lăng mạ/bôi nhọ nặng một cá nhân, lộ thông tin cá nhân rõ ràng (họ tên đầy đủ + lớp + SĐT/địa chỉ/Facebook của người khác), spam/quảng cáo bán hàng, kích động, đe doạ, nội dung 18+ hoặc nguy hiểm (tự hại...).
Nguyên tắc: khi lưỡng lự giữa 2 mức, chọn mức cao hơn để người duyệt lưu ý. Lý do viết tiếng Việt, ngắn gọn (dưới 18 từ), nêu đúng vấn đề.
Chỉ trả về JSON đúng định dạng: [{"id":"...","flag":"green|yellow|red","reason":"..."}], theo đúng thứ tự và id của các bài được đưa vào.`;

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return J({ ok: false, error: 'Chưa cấu hình khoá AI.' }, 503);
  const ip = request.headers.get('cf-connecting-ip') || '0';
  if (!await rate(env.DB, 'mod:' + ip, 30, 60000)) return J({ ok: false, error: 'Chấm quá nhanh, chờ chút nhé.' }, 429);
  let b; try { b = await request.json(); } catch (e) { return J({ ok: false, error: 'Dữ liệu không hợp lệ' }, 400); }
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40)
    .map(x => ({ id: String(x.id == null ? '' : x.id), text: String(x.text || '').slice(0, 1200) }))
    .filter(x => x.id && x.text.trim());
  if (!items.length) return J({ ok: true, results: [] });

  const payload = items.map(x => 'ID ' + x.id + ': ' + x.text.replace(/\n+/g, ' ')).join('\n---\n');
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: 'Chấm các bài sau:\n\n' + payload }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 2000 }
  });
  const models = [env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'];
  let last = '';
  /* Gemini miễn phí hay quá tải/chặn vùng tạm thời → tự thử lại nhiều lần trong ~24s */
  const t0 = Date.now(), plan = [];
  for (let k = 0; k < 6; k++) plan.push(models[k % models.length]);
  for (let k = 0; k < plan.length; k++) {
    const m = plan[k];
    if (Date.now() - t0 > 24000) break;
    if (k > 0) await new Promise(res => setTimeout(res, 1200));
    let r;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body, signal: AbortSignal.timeout(20000) }); }
    catch (e) { last = 'timeout'; continue; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const txt = ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('');
      let arr = [];
      const clean = txt.replace(/```json|```/g, '').trim();
      try { arr = JSON.parse(clean); } catch (e) { const mt = clean.match(/\[[\s\S]*\]/); if (mt) try { arr = JSON.parse(mt[0]); } catch (e2) {} }
      const byId = {}; (Array.isArray(arr) ? arr : []).forEach(o => { if (o && o.id != null) byId[String(o.id)] = o; });
      const results = items.map(x => {
        const o = byId[x.id] || {};
        const flag = ['green', 'yellow', 'red'].indexOf(o.flag) > -1 ? o.flag : 'yellow';
        return { id: x.id, flag, reason: String(o.reason || (flag === 'green' ? 'Nội dung bình thường.' : 'AI chưa chấm rõ, nhờ bạn xem.')).slice(0, 160) };
      });
      return J({ ok: true, results });
    }
    last = (j.error && j.error.message) || ('HTTP ' + r.status);
    if (r.status === 401 || r.status === 403) break;
  }
  return J({ ok: false, error: /location|overload|unavailable|high demand|quota|exhaust|429|5\d\d|timeout/i.test(last) ? 'Hệ thống đang quá tải (đang bảo trì), bạn thử lại sau ít phút nhé.' : ('AI kiểm duyệt lỗi: ' + last.slice(0, 140)) }, 502);
}
