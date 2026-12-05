// Lấy thông tin mới nhất từ https://tgu.edu.vn (trang chủ) và trả JSON cho trang /truong.
// Có cache 30 phút để không gửi quá nhiều yêu cầu tới web trường.
const SRC = 'https://tgu.edu.vn';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; TGU-Confessions-Reader/1.0)' };
const TTL = 1800;

const decode = s => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&([a-z]+);/gi, (m, n) => ({ agrave: 'à', aacute: 'á', egrave: 'è', eacute: 'é', ograve: 'ò', oacute: 'ó', igrave: 'ì', iacute: 'í', ugrave: 'ù', uacute: 'ú', atilde: 'ã', otilde: 'õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', Agrave: 'À', Aacute: 'Á' }[n] || m));
const strip = s => decode(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// ---------- đọc 1 bài: giữ chữ, ảnh, bảng, link tệp, file Drive nhúng (đã lọc an toàn) ----------
const ALLOW = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'a', 'img', 'iframe', 'span', 'div', 'blockquote', 'figure', 'figcaption', 'sup', 'sub', 'hr', 'caption']);
const IFRAME_OK = /^https:\/\/(drive\.google\.com|docs\.google\.com|www\.youtube\.com|www\.youtube-nocookie\.com)\//;
function absUrl(u) { try { return new URL(decode(u).trim(), SRC + '/topic/').href; } catch (e) { return ''; } }
function sanitize(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|form|object|embed)[\s\S]*?<\/\1>/gi, '');
  return html.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (all, tag, attrs) => {
    tag = tag.toLowerCase(); if (!ALLOW.has(tag)) return '';
    if (all[1] === '/') return tag === 'img' || tag === 'br' || tag === 'hr' || tag === 'iframe' ? '' : '</' + tag + '>';
    const get = n => { const m = new RegExp('\\b' + n + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(attrs); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : ''; };
    if (tag === 'a') { const h = absUrl(get('href')); return /^https?:/.test(h) ? '<a href="' + h.replace(/"/g, '%22') + '" target="_blank" rel="noopener">' : '<a>'; }
    if (tag === 'img') { const u = absUrl(get('src')); return /^https?:/.test(u) ? '<img src="' + u.replace(/"/g, '%22') + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : ''; }
    if (tag === 'iframe') { const u = absUrl(get('src')); return IFRAME_OK.test(u) ? '<iframe src="' + u.replace(/"/g, '%22') + '" loading="lazy" allow="fullscreen" referrerpolicy="no-referrer"></iframe>' : ''; }
    if (tag === 'td' || tag === 'th') { const c = get('colspan'), r = get('rowspan'); return '<' + tag + (/^\d+$/.test(c) ? ' colspan="' + c + '"' : '') + (/^\d+$/.test(r) ? ' rowspan="' + r + '"' : '') + '>'; }
    return '<' + tag + '>';
  }).replace(/(<p>\s*(&nbsp;|\s)*<\/p>\s*)+/g, '').trim();
}
async function article(id) {
  const h = await (await fetch(SRC + '/topic/?' + id, { headers: UA, cf: { cacheTtl: 3600 } })).text();
  const a = h.indexOf('box_topicdetail'); if (a < 0) throw new Error('Không tìm thấy bài viết.');
  const start = h.indexOf('>', a) + 1; let end = h.indexOf('box_tinkhac_detail', start); if (end < 0) end = h.indexOf('noi dung chi tiet', start);
  const body = h.slice(start, h.lastIndexOf('<div', end));
  const before = h.slice(Math.max(0, a - 3000), a);
  const tm = /<h3>([\s\S]*?)<\/h3>[\s\S]*?$/.exec(before.slice(before.lastIndexOf('<h3>'))); const dm = /topic-date">([^<]+)</.exec(before);
  const og = k => { const r = new RegExp('<meta[^>]+property=["\']og:' + k + '["\'][^>]+content=["\']([^"\']*)', 'i').exec(h); return r ? decode(r[1]).trim() : ''; };
  const html = sanitize(body);
  const files = []; html.replace(/href="([^"]+\.(pdf|docx?|xlsx?|pptx?|rar|zip))"/gi, (_, u) => { files.push(u); return _; });
  return { ok: true, id: +id, url: SRC + '/topic/?' + id, title: tm ? strip(tm[1]) : og('title'), date: dm ? dm[1].trim().replace(/-/g, '/') : '', image: og('image'), html, files };
}

// Nhãn chuyên mục theo vị trí trong trang chủ (tiêu đề khối xuất hiện gần nhất phía trên link)
const SECTIONS = [
  [/cus_carousel/, 'Tin nổi bật'],
  [/Thông báo lớp ngắn hạn/, 'Lớp ngắn hạn'],
  [/Thông báo đào tạo/, 'Thông báo đào tạo'],
  [/panel-title[^>]*>\s*Thông báo\s*</, 'Thông báo'],
  [/Tuyển dụng/, 'Tuyển dụng'],
  [/Hợp tác quốc tế|Quốc tế/, 'Hợp tác quốc tế'],
  [/Hoạt động sinh viên|Sinh viên/, 'Sinh viên'],
];

async function build() {
  const html = await (await fetch(SRC + '/', { headers: UA, cf: { cacheTtl: 600 } })).text();
  // các mốc vị trí của tiêu đề khối
  const marks = [];
  for (const [re, label] of SECTIONS) {
    const g = new RegExp(re.source, 'g'); let m;
    while ((m = g.exec(html))) marks.push([m.index, label]);
  }
  marks.sort((a, b) => a[0] - b[0]);
  const sectionAt = pos => { let l = 'Tin tức'; for (const [i, lab] of marks) { if (i <= pos) l = lab; else break; } return l; };

  const items = new Map();
  const re = /<a\b([^>]*?)href=['"]\/topic\/\?(\d+)['"]([^>]*)>([\s\S]*?)<\/a>/g; let m;
  while ((m = re.exec(html))) {
    const id = +m[2]; const attrs = m[1] + m[3];
    const t = /title=['"]([^'"]+)['"]/.exec(attrs);
    let title = strip(t ? t[1] : m[4]).replace(/\s*new!\s*$/i, '').replace(/\s*\.\.\.$/, '…');
    if (!title || title.length < 8) continue;
    const isCarousel = /cus_carousel/.test(attrs);
    const sec = isCarousel ? 'Tin nổi bật' : sectionAt(m.index);
    const img = /<img[^>]+src=['"]([^'"]+)['"]/.exec(m[4]);
    const prev = items.get(id);
    if (!prev || (title.length > prev.title.length && !/…$/.test(title))) {
      items.set(id, { id, title, url: SRC + '/topic/?' + id, section: prev ? prev.section : sec, image: img ? new URL(img[1], SRC).href : (prev && prev.image) || '', isNew: /new!/i.test(m[4]) || (prev && prev.isNew) });
    }
  }
  // bỏ các trang tĩnh trong menu (id nhỏ, tiêu đề kiểu "Sứ mạng", "Liên hệ"...)
  let list = [...items.values()].filter(x => x.id > 15000).sort((a, b) => b.id - a.id);
  // phân loại theo nội dung tiêu đề (chính xác hơn vị trí trên trang chủ)
  const CLS = [
    [/tuyển sinh|trúng tuyển|nhập học|xét tuyển|điểm chuẩn|chiêu sinh|thí sinh/i, 'Tuyển sinh'],
    [/tuyển dụng|viên chức|việc làm/i, 'Tuyển dụng'],
    [/^(thông báo|lịch thi|lịch|kế hoạch|danh sách|hướng dẫn|quyết định|kết quả)|học phí|học kỳ|tốt nghiệp|chứng chỉ/i, 'Thông báo – Đào tạo'],
    [/quốc tế|hợp tác|tình nguyện viên|hàn quốc|hoa kỳ|nhật bản|thực tập sinh pháp|xuyên biên giới/i, 'Hợp tác quốc tế'],
    [/sinh viên|clb|câu lạc bộ|startup|khởi nghiệp|cuộc thi|ngoại khóa/i, 'Sinh viên'],
  ];
  list.forEach(x => { const c = CLS.find(([re]) => re.test(x.title)); x.section = c ? c[1] : 'Tin tức – Sự kiện'; });

  // làm giàu 40 tin mới nhất bằng mô tả + ảnh đại diện (thẻ og:)
  await Promise.all(list.slice(0, 40).map(async x => {
    try {
      const h = await (await fetch(x.url, { headers: UA, cf: { cacheTtl: 3600 } })).text();
      const og = k => { const r = new RegExp('<meta[^>]+property=["\']og:' + k + '["\'][^>]+content=["\']([^"\']*)', 'i').exec(h); return r ? decode(r[1]).trim() : ''; };
      const t = og('title'); if (t) x.title = t;
      x.desc = og('description').slice(0, 400);
      const a = h.indexOf('box_topicdetail'), e = h.indexOf('box_tinkhac_detail');
      if (a > 0) x.text = strip(h.slice(a, e > a ? e : a + 20000)).slice(0, 2500);
      const dd = /topic-date">([^<]+)</.exec(h); if (dd) x.date = dd[1].trim().replace(/-/g, '/');
      x.hasFile = /drive\.google\.com\/file|\.pdf"|\.docx?"/i.test(h.slice(a, e > a ? e : a + 20000));
      const im = og('image'); if (im && !/logo|no-?image/i.test(im)) x.image = im;
    } catch (e) {}
  }));

  // khoa / phòng ban
  const depts = []; const seen = new Set(); const rd = /<a href=['"](\/dept\/\?\d+)['"]>\s*([^<]{3,80})<\/a>/g;
  while ((m = rd.exec(html))) { const n = strip(m[2]); if (!seen.has(n)) { seen.add(n); depts.push({ name: n, url: SRC + m[1] }); } }

  // trang giới thiệu tĩnh
  const about = []; const ra = /<a href=['"]\/topic\/\?(\d+)['"]>([^<]{3,60})<\/a>/g; const want = /Sứ mạng|Lịch sử|Ban giám hiệu|Sơ đồ|Cơ sở vật chất|Liên hệ|Chính sách bảo đảm/;
  const aseen = new Set();
  while ((m = ra.exec(html))) { const n = strip(m[2]); if (want.test(n) && !aseen.has(n)) { aseen.add(n); about.push({ name: n, url: SRC + '/topic/?' + m[1] }); } }

  return { ok: true, source: SRC, updatedAt: new Date().toISOString(), items: list.slice(0, 120), depts, about };
}

export async function onRequestGet(ctx) {
  const cache = caches.default;
  const id = new URL(ctx.request.url).searchParams.get('id');
  if (id) {
    if (!/^\d{1,7}$/.test(id)) return new Response(JSON.stringify({ ok: false, error: 'Mã bài không hợp lệ' }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8' } });
    const k = new Request('https://cache.local/tgu-article-v1-' + id);
    const hit = await cache.match(k); if (hit) return hit;
    try {
      const r = new Response(JSON.stringify(await article(id)), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      ctx.waitUntil(cache.put(k, r.clone())); return r;
    } catch (e) { return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json; charset=utf-8' } }); }
  }
  const key = new Request('https://cache.local/tgu-news-v1');
  const fresh = new URL(ctx.request.url).searchParams.get('fresh') === '1';
  if (!fresh) { const hit = await cache.match(key); if (hit) return hit; }
  try {
    const data = await build();
    const res = new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + TTL } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: 'Không lấy được dữ liệu từ tgu.edu.vn: ' + (e && e.message || e) }), { status: 502, headers: { 'content-type': 'application/json; charset=utf-8' } });
  }
}
