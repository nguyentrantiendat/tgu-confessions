// Tự lấy việc làm còn hạn từ Cổng thông tin việc làm Trường ĐH Tiền Giang (vieclam.tgu.edu.vn).
// Cache 30 phút: trang /vieclam gộp các tin này với tin đăng trên TGU Confessions.
const SRC = 'https://vieclam.tgu.edu.vn';
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; TGU-Confessions-Reader/1.0)' };
const TTL = 1800;

const decode = s => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const lines = s => decode(String(s || '').replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ''))
  .split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean);
const toDate = s => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1], 23, 59) : null; };

async function job(url) {
  const p = await (await fetch(url, { headers: UA, cf: { cacheTtl: 3600 } })).text();
  const t = /<title>\s*Việc làm ([\s\S]+?) tại ([\s\S]+?), Tuyển dụng/.exec(p);
  const info = {}; const ri = /job-detail-info__item-title[^>]*>([\s\S]*?)<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/g; let m;
  while ((m = ri.exec(p))) info[lines(m[1]).join(' ')] = lines(m[2]).join(' ');
  const dl = (/Hạn nộp:\s*([\d/]+)/.exec(p) || [])[1] || '';
  const c = /class="[^"]*job-detail-content[^"]*"[^>]*>([\s\S]*?)<\/section>/.exec(p);
  const sec = { _: [] }; let cur = '_';
  for (const l of lines(c ? c[1] : '')) {
    if (/^(Thông tin công ty|Giới thiệu)$/.test(l)) break;
    if (/^(Cách thức ứng tuyển|Ứng viên nộp hồ sơ trực tuyến|Ứng tuyển$|Tạo CV$)/i.test(l)) continue;
    const U = l.toUpperCase();
    if (U === 'MÔ TẢ CÔNG VIỆC' || U === 'YÊU CẦU CÔNG VIỆC' || U === 'QUYỀN LỢI ĐƯỢC HƯỞNG') { cur = U; sec[cur] = []; continue; }
    (sec[cur] = sec[cur] || []).push(l);
  }
  const ci = /Thông tin công ty([\s\S]*?)Việc làm tương tự/.exec(p);
  const intro = (ci ? lines(ci[1]) : []).filter(l => !/^(Giới thiệu|Xem thêm|Quy mô|Địa chỉ)$/.test(l));
  const logo = /<img[^>]+src="(https:\/\/[^"]*ComLogo[^"]+)"/.exec(p);
  const bl = a => (a || []).map(x => /^[-+•]/.test(x) ? x : '- ' + x).join('\n');
  const desc = sec['MÔ TẢ CÔNG VIỆC'] || sec._;
  const company = t ? decode(t[2]).trim() : '';
  const phones = [...new Set((intro.join(' ').match(/0\d{2,3}[.\s]?\d{3}[.\s]?\d{3,4}/g) || []))];
  return {
    id: 'tgu-' + ((/-jx\w?(\d+)/.exec(url) || [])[1] || url.length), source: 'tgu', url,
    title: t ? decode(t[1]).trim() : '', company, type: 'fulltime', field: '',
    location: info['Địa điểm'] || '', salary: info['Mức lương'] || '', quantity: '', deadline: dl,
    description: desc.length ? bl(desc) : ('Giới thiệu công ty: ' + intro.slice(1).join(' ').slice(0, 450)),
    requirements: bl(sec['YÊU CẦU CÔNG VIỆC']), benefits: bl(sec['QUYỀN LỢI ĐƯỢC HƯỞNG']),
    contact: 'Ứng tuyển trực tuyến tại Cổng việc làm TGU (bấm nút bên dưới).' + (phones.length ? '\nSĐT tuyển dụng: ' + phones.join(' / ') : ''),
    images: logo ? [logo[1]] : [], createdAt: new Date().toISOString(),
    _exp: toDate(dl)
  };
}

async function build() {
  const home = await (await fetch(SRC + '/', { headers: UA, cf: { cacheTtl: 600 } })).text();
  const links = [...new Set([...home.matchAll(/href="(\/[^"]+-jx\w?\d+)"/g)].map(m => SRC + m[1]))].slice(0, 40);
  const jobs = (await Promise.all(links.map(u => job(u).catch(() => null)))).filter(Boolean);
  const now = new Date();
  const items = jobs.filter(j => j.title && (!j._exp || j._exp >= now)).map(j => { delete j._exp; return j; });
  return { ok: true, source: SRC, updatedAt: now.toISOString(), items };
}

export async function onRequestGet(ctx) {
  const cache = caches.default, key = new Request('https://cache.local/tgu-jobs-v1');
  if (new URL(ctx.request.url).searchParams.get('fresh') !== '1') { const hit = await cache.match(key); if (hit) return hit; }
  try {
    const res = new Response(JSON.stringify(await build()), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + TTL } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e), items: [] }), { status: 502, headers: { 'content-type': 'application/json; charset=utf-8' } });
  }
}
