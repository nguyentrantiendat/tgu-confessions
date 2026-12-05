/* ============================== CHỢ ĐỒ CŨ ==============================
   Trang /cho (Cloudflare) gọi các action bắt đầu bằng "cho...".
   - Tài khoản: sheet ChoUsers (mật khẩu chỉ lưu hash + salt)
   - Tin đăng: sheet ChoListings, ảnh lưu trong thư mục Drive riêng
   - Tin và ảnh tự xoá sau CHO.KEEP_DAYS ngày (trigger chạy mỗi ngày lúc 3 giờ sáng)
   Cả chợ chỉ hoạt động khi admin bật "Mở nút Chợ đồ cũ" trong Cài đặt. */
var CHO = {
  USERS: 'ChoUsers', LISTINGS: 'ChoListings',
  PROP_FOLDER: 'CHO_FOLDER_ID', PROP_SECRET: 'CHO_SECRET', FOLDER_NAME: 'Cho do cu TGU - anh',
  KEEP_DAYS: 90, MAX_IMAGES: 6, MAX_IMAGE_BYTES: 2 * 1024 * 1024, SESSION_DAYS: 30,
  CATS: ['sach', 'dientu', 'xe', 'thoitrang', 'giadung', 'thethao', 'khac'],
  CONDS: ['moi', 'nhumoi', 'dadung']
};
var CHO_USER_H = ['id', 'createdAt', 'phone', 'name', 'salt', 'hash', 'status', 'email', 'lastLogin'];
var CHO_LOG_H = ['time', 'type', 'userId', 'name', 'phone', 'email', 'listingId', 'listingTitle', 'sellerId', 'sellerName', 'sellerPhone', 'device'];
var CHO_LOG_SHEET = 'ChoNhatKy', CHO_COL_EMAIL = 8, CHO_COL_LASTLOGIN = 9;
var CHO_LIST_H = ['id', 'createdAt', 'userId', 'sellerName', 'contact', 'title', 'price', 'category',
                  'condition', 'area', 'description', 'images', 'fileIds', 'status', 'expiresAt'];
var CHO_COL_IMAGES = 12, CHO_COL_STATUS = 14;

function choRoute(action, body) {
  if (!getSettings().choEnabled) throw new Error('Tính năng Chợ đồ cũ chưa được mở.');
  if (action === 'choList')     return choList();
  if (action === 'choRegister') return choRegister(body);
  if (action === 'choLogin')    return choLogin(body);
  if (action === 'choMe')       { var u = choAuth(body.token); return { ok: true, user: choUserOut(u) }; }
  if (action === 'choPost')     return choPost(body);
  if (action === 'choMine')     return choMine(body);
  if (action === 'choStatus')   return choSetStatus(body);
  if (action === 'choReveal')   return choReveal(body);
  if (action === 'choSetEmail') return choSetEmail(body);
  throw new Error('Hành động không hợp lệ: ' + action);
}

/* ---------- tiện ích ---------- */
function choStr(v) { return String(v == null ? '' : v).replace(/^'/, ''); }
function choClean(s, max, keepLines) {
  var re = keepLines ? /[\u0000-\u0009\u000b-\u001f]/g : /[\u0000-\u001f]/g;
  return String(s || '').replace(re, ' ').trim().slice(0, max);
}
function choPhone(v) {
  var d = String(v || '').replace(/[^\d+]/g, '').replace(/^\+84/, '0');
  return /^0\d{9}$/.test(d) ? d : '';
}
function choRate(key, max, seconds, msg) {
  var c = CacheService.getScriptCache(), n = Number(c.get(key) || 0);
  if (n >= max) throw new Error(msg);
  c.put(key, String(n + 1), seconds);
}
function choSheet(name, headers) {
  return memo('cho:' + name, function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.appendRow(headers);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    } else if (sh.getLastColumn() < headers.length) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    }
    return sh;
  });
}
function choEmail(v) {
  var e = String(v || '').trim().toLowerCase();
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) && e.length <= 120 ? e : '';
}
function choUserOut(u) { return { name: String(u.name), phone: choStr(u.phone), email: String(u.email || ''), needEmail: !u.email }; }
function choMaskName(n) {
  var w = String(n || '').trim().split(/\s+/)[0] || '?';
  return w.slice(0, Math.min(2, w.length)) + '***';
}
function choMaskPhone(p) { var d = choStr(p).replace(/\D/g, ''); return d ? d.slice(0, 4) + ' *** ***' : ''; }
/* Nhật ký chợ: đăng ký, đăng nhập, xem thông tin người bán — chỉ Owner xem được */
function choLog(type, u, l, device) {
  try {
    choSheet(CHO_LOG_SHEET, CHO_LOG_H).appendRow([new Date(), type, u ? String(u.id) : '', u ? safeCell(String(u.name)) : '',
      u ? "'" + choStr(u.phone) : '', u ? String(u.email || '') : '', l ? String(l.id) : '', l ? safeCell(String(l.title)) : '',
      l ? String(l.userId) : '', l ? safeCell(String(l.sellerName)) : '', l ? "'" + choStr(l.contact) : '',
      safeCell(choClean(device, 160))]);
  } catch (e) {}
}
function choUsersSheet() { return choSheet(CHO.USERS, CHO_USER_H); }
function choListSheet() { return choSheet(CHO.LISTINGS, CHO_LIST_H); }
function choRows(sh, headers) {
  var n = sh.getLastRow() - 1;
  if (n <= 0) return [];
  return sh.getRange(2, 1, n, headers.length).getValues().map(function (r, i) {
    var o = { row: i + 2 };
    headers.forEach(function (h, j) { o[h] = r[j]; });
    return o;
  });
}
function choTime(v) { var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? 0 : d.getTime(); }

/* ---------- phiên đăng nhập: token có chữ ký HMAC, không cần lưu ---------- */
function choSecret() {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty(CHO.PROP_SECRET);
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty(CHO.PROP_SECRET, s); }
  return s;
}
function choSign(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, choSecret())).replace(/=+$/, '');
}
function choToken(userId) {
  var p = userId + '.' + (Date.now() + CHO.SESSION_DAYS * 864e5);
  return p + '.' + choSign(p);
}
function choAuth(token) {
  var parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('Bạn cần đăng nhập.');
  var p = parts[0] + '.' + parts[1];
  if (choSign(p) !== parts[2] || Number(parts[1]) < Date.now()) throw new Error('Phiên đăng nhập đã hết hạn, đăng nhập lại nhé.');
  var u = choRows(choUsersSheet(), CHO_USER_H).filter(function (x) { return String(x.id) === parts[0]; })[0];
  if (!u || u.status === 'banned') throw new Error('Tài khoản không còn hoạt động.');
  return u;
}

/* ---------- tài khoản ---------- */
function choRegister(b) {
  var phone = choPhone(b.phone), name = choClean(b.name, 60), pass = String(b.password || ''), email = choEmail(b.email);
  if (!phone) throw new Error('Số điện thoại phải gồm 10 số, bắt đầu bằng 0.');
  if (!email) throw new Error('Nhập Gmail/email hợp lệ (dùng để lấy lại mật khẩu sau này).');
  if (name.length < 2) throw new Error('Nhập tên hiển thị.');
  if (pass.length < 6 || pass.length > 100) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
  choRate('cho_reg', 40, 3600, 'Đang có quá nhiều lượt đăng ký, thử lại sau ít phút nhé.');
  return withLock(function () {
    var all = choRows(choUsersSheet(), CHO_USER_H);
    if (all.some(function (u) { return choStr(u.phone) === phone; })) throw new Error('Số điện thoại này đã có tài khoản, hãy đăng nhập.');
    if (all.some(function (u) { return String(u.email || '').toLowerCase() === email; })) throw new Error('Email này đã được dùng cho tài khoản khác.');
    var id = Utilities.getUuid().replace(/-/g, '').slice(0, 12), salt = Utilities.getUuid();
    var now = new Date();
    choUsersSheet().appendRow([id, now, "'" + phone, safeCell(name), salt, hashPass(pass, salt), 'active', email, now]);
    choLog('register', { id: id, name: name, phone: phone, email: email }, null, b.device);
    return { ok: true, token: choToken(id), user: { name: name, phone: phone, email: email, needEmail: false } };
  });
}

function choLogin(b) {
  var raw = String(b.phone || '').trim(), email = raw.indexOf('@') > -1 ? choEmail(raw) : '', phone = email ? '' : choPhone(raw), pass = String(b.password || '');
  if ((!phone && !email) || !pass) throw new Error('Nhập số điện thoại (hoặc email) và mật khẩu.');
  choRate('cho_login:' + (phone || email), 10, 900, 'Đăng nhập sai quá nhiều lần, thử lại sau 15 phút.');
  var u = choRows(choUsersSheet(), CHO_USER_H).filter(function (x) { return phone ? choStr(x.phone) === phone : String(x.email || '').toLowerCase() === email; })[0];
  if (!u || hashPass(pass, u.salt) !== String(u.hash)) { Utilities.sleep(300); throw new Error('Sai số điện thoại/email hoặc mật khẩu.'); }
  if (u.status === 'banned') throw new Error('Tài khoản đã bị khoá.');
  try { choUsersSheet().getRange(u.row, CHO_COL_LASTLOGIN).setValue(new Date()); } catch (e) {}
  choLog('login', u, null, b.device);
  return { ok: true, token: choToken(u.id), user: choUserOut(u) };
}

/* ---------- ảnh ---------- */
function choFolder() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty(CHO.PROP_FOLDER);
  if (id) {
    try { var f = DriveApp.getFolderById(id); if (f && !f.isTrashed()) return f; } catch (e) {}
  }
  var it = DriveApp.getFoldersByName(CHO.FOLDER_NAME);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(CHO.FOLDER_NAME);
  props.setProperty(CHO.PROP_FOLDER, folder.getId());
  return folder;
}
function choSaveImage(dataUrl, i) {
  var m = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=]+)$/);
  if (!m) throw new Error('Ảnh không hợp lệ.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > CHO.MAX_IMAGE_BYTES) throw new Error('Ảnh quá nặng (tối đa 2MB mỗi ảnh).');
  var ext = m[1] === 'image/png' ? 'png' : (m[1] === 'image/webp' ? 'webp' : 'jpg');
  var file = choFolder().createFile(Utilities.newBlob(bytes, m[1], 'cho-' + Date.now() + '-' + i + '.' + ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { id: file.getId(), url: 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1000' };
}
function choTrashFiles(ids) {
  String(ids || '').split(/\s+/).filter(String).forEach(function (fid) {
    try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {}
  });
}

/* ---------- tin đăng ---------- */
function choPublic(l, full) {
  return {
    id: String(l.id), createdAt: new Date(choTime(l.createdAt)).toISOString(),
    sellerName: full ? String(l.sellerName) : choMaskName(l.sellerName),
    contact: full ? choStr(l.contact) : choMaskPhone(l.contact), masked: !full, title: String(l.title), price: Number(l.price) || 0, category: String(l.category),
    condition: String(l.condition), area: String(l.area), description: String(l.description),
    images: String(l.images || '').split(/\s+/).filter(String), status: String(l.status),
    expiresAt: new Date(choTime(l.expiresAt)).toISOString()
  };
}

function choPost(b) {
  var u = choAuth(b.token);
  var title = choClean(b.title, 100), desc = choClean(b.description, 2000, true), area = choClean(b.area, 60);
  var contact = choPhone(b.contact) || choStr(u.phone);
  var price = Math.round(Number(String(b.price == null ? '' : b.price).replace(/[^\d]/g, '')) || 0);
  var cat = CHO.CATS.indexOf(b.category) > -1 ? b.category : 'khac';
  var cond = CHO.CONDS.indexOf(b.condition) > -1 ? b.condition : 'dadung';
  var imgs = Array.isArray(b.images) ? b.images.slice(0, CHO.MAX_IMAGES) : [];
  if (title.length < 5) throw new Error('Tiêu đề cần ít nhất 5 ký tự.');
  if (price > 2000000000) throw new Error('Giá không hợp lệ.');
  if (!area) throw new Error('Nhập khu vực giao dịch.');
  if (!imgs.length) throw new Error('Thêm ít nhất 1 ảnh sản phẩm.');
  choRate('cho_post:' + u.id, 10, 86400, 'Mỗi tài khoản đăng tối đa 10 tin mỗi ngày.');

  var saved = [];
  try {
    imgs.forEach(function (d, i) { saved.push(choSaveImage(d, i)); });
  } catch (e) {
    choTrashFiles(saved.map(function (x) { return x.id; }).join(' '));
    throw e;
  }
  var now = new Date(), exp = new Date(now.getTime() + CHO.KEEP_DAYS * 864e5);
  var id = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  withLock(function () {
    choListSheet().appendRow([id, now, u.id, safeCell(String(u.name)), "'" + contact, safeCell(title), price, cat, cond,
      safeCell(area), safeCell(desc), saved.map(function (x) { return x.url; }).join(' '),
      saved.map(function (x) { return x.id; }).join(' '), 'active', exp]);
  });
  CacheService.getScriptCache().remove('cho_pub');
  choEnsureTrigger();
  return { ok: true, id: id };
}

function choList() {
  choMaybePurge();
  var cache = CacheService.getScriptCache(), txt = cache.get('cho_pub');
  if (txt) return { ok: true, items: JSON.parse(txt) };
  var now = Date.now();
  var items = choRows(choListSheet(), CHO_LIST_H)
    .filter(function (l) { return l.status === 'active' && choTime(l.expiresAt) > now; })
    .sort(function (a, b) { return choTime(b.createdAt) - choTime(a.createdAt); })
    .slice(0, 300).map(choPublic);
  try { cache.put('cho_pub', JSON.stringify(items), 120); } catch (e) {}
  return { ok: true, items: items };
}

function choMine(b) {
  var u = choAuth(b.token);
  var items = choRows(choListSheet(), CHO_LIST_H)
    .filter(function (l) { return String(l.userId) === String(u.id) && l.status !== 'deleted'; })
    .sort(function (a, b) { return choTime(b.createdAt) - choTime(a.createdAt); })
    .map(function (l) { return choPublic(l, true); });
  return { ok: true, user: choUserOut(u), items: items };
}

/* Người đã đăng nhập bấm "Xem thông tin người bán": trả về tên + SĐT đầy đủ và GHI NHẬT KÝ */
function choReveal(b) {
  var u = choAuth(b.token);
  if (!u.email) throw new Error('Cập nhật email cho tài khoản trước khi xem thông tin người bán.');
  choRate('cho_reveal:' + u.id, 40, 86400, 'Bạn đã xem quá nhiều người bán hôm nay, thử lại vào ngày mai.');
  var l = choRows(choListSheet(), CHO_LIST_H).filter(function (x) { return String(x.id) === String(b.id); })[0];
  if (!l || (l.status !== 'active' && l.status !== 'sold')) throw new Error('Tin không còn trên chợ.');
  if (String(l.userId) !== String(u.id)) choLog('reveal', u, l, b.device);
  return { ok: true, sellerName: String(l.sellerName), contact: choStr(l.contact) };
}

function choSetEmail(b) {
  var u = choAuth(b.token), email = choEmail(b.email);
  if (!email) throw new Error('Email không hợp lệ.');
  return withLock(function () {
    var taken = choRows(choUsersSheet(), CHO_USER_H).some(function (x) { return String(x.email || '').toLowerCase() === email && String(x.id) !== String(u.id); });
    if (taken) throw new Error('Email này đã được dùng cho tài khoản khác.');
    choUsersSheet().getRange(u.row, CHO_COL_EMAIL).setValue(email);
    u.email = email; choLog('email', u, null, b.device);
    return { ok: true, user: choUserOut(u) };
  });
}

function choSetStatus(b) {
  var u = choAuth(b.token), status = String(b.status || '');
  if (['active', 'sold', 'deleted'].indexOf(status) < 0) throw new Error('Trạng thái không hợp lệ.');
  var res = withLock(function () {
    var sh = choListSheet();
    var l = choRows(sh, CHO_LIST_H).filter(function (x) { return String(x.id) === String(b.id) && String(x.userId) === String(u.id); })[0];
    if (!l) throw new Error('Không tìm thấy tin này.');
    if (l.status === 'expired') throw new Error('Tin đã hết hạn 90 ngày, hãy đăng tin mới.');
    if (status === 'deleted') { choTrashFiles(l.fileIds); sh.getRange(l.row, CHO_COL_IMAGES).setValue(''); }
    sh.getRange(l.row, CHO_COL_STATUS).setValue(status);
    return { ok: true };
  });
  CacheService.getScriptCache().remove('cho_pub');
  return res;
}

/* ---------- tự xoá sau 90 ngày ---------- */
function purgeChoExpired() {
  var now = Date.now(), sh = choListSheet();
  choRows(sh, CHO_LIST_H).forEach(function (l) {
    if (l.status === 'expired' || l.status === 'deleted') return;
    if (choTime(l.expiresAt) > now) return;
    choTrashFiles(l.fileIds);
    sh.getRange(l.row, CHO_COL_IMAGES).setValue('');
    sh.getRange(l.row, CHO_COL_STATUS).setValue('expired');
  });
  /* dọn cả ảnh lẻ (không gắn với tin nào) quá 90 ngày trong thư mục */
  var cutoff = new Date(now - CHO.KEEP_DAYS * 864e5), it = choFolder().getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getDateCreated() < cutoff) f.setTrashed(true); }
  CacheService.getScriptCache().remove('cho_pub');
  return 'OK';
}
function choMaybePurge() {
  var c = CacheService.getScriptCache();
  if (c.get('cho_purged')) return;
  c.put('cho_purged', '1', 21600);
  try { purgeChoExpired(); } catch (e) {}
}
function choEnsureTrigger() {
  try {
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'purgeChoExpired'; });
    if (!has) ScriptApp.newTrigger('purgeChoExpired').timeBased().everyDays(1).atHour(3).create();
  } catch (e) {}
}
