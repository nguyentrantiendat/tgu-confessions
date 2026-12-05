/* ======================= BAN QUẢN TRỊ: PHÂN QUYỀN =======================
   - Owner: tài khoản admin gốc (ADMIN_USER trong Script Properties), toàn quyền.
   - Cộng tác viên: do Owner tạo trong tab "Quản lý", lưu ở Script Properties
     (STAFF_ACCOUNTS), mật khẩu chỉ lưu hash + salt.
   - Mỗi thao tác quản trị đều kiểm tra quyền ở máy chủ (ADMIN_PERM_OF).
   - Mọi thao tác thay đổi dữ liệu được ghi vào sheet "NhatKyQuanTri". */
var PERMS = {
  review:   'Duyệt confession (chờ duyệt, đăng, từ chối, sửa)',
  remove:   'Xoá confession',
  comments: 'Quản lý bình luận',
  feedback: 'Xem và xử lý góp ý',
  stats:    'Xem thống kê',
  facebook: 'Đăng bài lên Fanpage',
  settings: 'Đổi cài đặt trang (bật/tắt tính năng)',
  cho:      'Quản lý Chợ đồ cũ (gỡ tin, khoá người bán)',
  shop:     'Quản lý Tiệm tạp hoá (mở/đóng tiệm)'
};
var ROLES = {
  owner:  { name: 'Chủ sở hữu (Owner)', level: 100, perms: ['review', 'remove', 'comments', 'feedback', 'stats', 'facebook', 'settings', 'cho', 'shop'] },
  admin:  { name: 'Quản trị viên', level: 80, perms: ['review', 'remove', 'comments', 'feedback', 'stats', 'facebook', 'settings', 'cho', 'shop'] },
  mod:    { name: 'Kiểm duyệt viên', level: 60, perms: ['review', 'comments', 'feedback', 'cho'] },
  editor: { name: 'Cộng tác viên', level: 40, perms: ['review'] },
  viewer: { name: 'Người xem', level: 20, perms: ['stats'] },
  custom: { name: 'Tuỳ chỉnh', level: 10, perms: [] }
};
var ADMIN_PERM_OF = {
  pending: 'review', approved: 'review', approve: 'review', unapprove: 'review', reject: 'review', update: 'review',
  remove: 'remove', stats: 'stats', adminComments: 'comments', removeComment: 'comments',
  adminFeedback: 'feedback', feedbackStatus: 'feedback', saveSettings: 'settings',
  facebookStatus: 'facebook', facebookConnect: 'facebook', facebookDisconnect: 'facebook',
  facebookQueue: 'facebook', facebookEnqueue: 'facebook', facebookInstallTrigger: 'facebook',
  admChoList: 'cho', admChoListing: 'cho', admChoUser: 'cho', shopToggle: 'shop'
};
var ADMIN_OWNER_ONLY = ['staffList', 'staffSave', 'staffResetPass', 'staffDelete', 'auditLog', 'admChoLog'];
var ADMIN_ACTIONS = ['session', 'logout', 'adminInfo', 'changePassword'].concat(Object.keys(ADMIN_PERM_OF), ADMIN_OWNER_ONLY);
var ADMIN_AUDIT = {
  login: 'Đăng nhập', approve: 'Duyệt đăng confession', unapprove: 'Gỡ confession về chờ duyệt',
  reject: 'Từ chối confession', update: 'Sửa confession', remove: 'Xoá confession',
  removeComment: 'Xoá bình luận', feedbackStatus: 'Cập nhật góp ý', saveSettings: 'Đổi cài đặt trang',
  facebookConnect: 'Kết nối Fanpage', facebookDisconnect: 'Ngắt kết nối Fanpage', facebookEnqueue: 'Xếp bài lên Fanpage',
  changePassword: 'Đổi mật khẩu', staffSave: 'Tạo/sửa tài khoản quản trị', staffResetPass: 'Đặt lại mật khẩu cho tài khoản',
  staffDelete: 'Xoá tài khoản quản trị', admChoListing: 'Chợ: đổi trạng thái tin đăng',
  admChoUser: 'Chợ: khoá/mở tài khoản người bán', shopToggle: 'Mở/đóng Tiệm tạp hoá'
};
var STAFF_PROP = 'STAFF_ACCOUNTS';

/* ---------- tài khoản ---------- */
function staffList() {
  return memo('staffList', function () {
    try {
      var a = JSON.parse(PropertiesService.getScriptProperties().getProperty(STAFF_PROP) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  });
}
function staffWrite(list) {
  PropertiesService.getScriptProperties().setProperty(STAFF_PROP, JSON.stringify(list));
  delete MEMO.staffList;
}
function staffPerms(s) {
  return (Array.isArray(s.perms) ? s.perms : []).filter(function (p, i, a) { return PERMS[p] && a.indexOf(p) === i; });
}
function staffPublic(s) {
  return { id: s.id, user: s.user, name: s.name, role: s.role, roleName: (ROLES[s.role] || ROLES.custom).name,
           perms: staffPerms(s), active: s.active !== false, createdAt: s.createdAt || '', lastLogin: s.lastLogin || '', note: s.note || '' };
}
function ownerMe() {
  var user = PropertiesService.getScriptProperties().getProperty(CFG.PROP_USER) || '';
  return { id: 'owner', user: user, name: 'Chủ sở hữu', role: 'owner', roleName: ROLES.owner.name,
           perms: ROLES.owner.perms.slice(), isOwner: true };
}
function staffMe(s) {
  return { id: s.id, user: s.user, name: s.name, role: s.role, roleName: (ROLES[s.role] || ROLES.custom).name,
           perms: staffPerms(s), isOwner: false };
}
function staffKillSessions(id) {
  var all = readSessions(), changed = false;
  Object.keys(all).forEach(function (k) { if (all[k] && all[k].u === id) { delete all[k]; changed = true; } });
  if (changed) writeSessions(all);
}

/* ---------- phiên đăng nhập (giá trị số = Owner, {e,u} = cộng tác viên) ---------- */
function sessExp(v) { return typeof v === 'number' ? v : (v && v.e) || 0; }
function newSession(uid) {
  var all = readSessions(), now = Date.now(), max = Math.max(CFG.MAX_SESSIONS, 60);
  Object.keys(all).forEach(function (k) { if (sessExp(all[k]) < now) delete all[k]; });
  var keys = Object.keys(all);
  while (keys.length >= max) {
    var oldest = keys.reduce(function (a, b) { return sessExp(all[a]) < sessExp(all[b]) ? a : b; });
    delete all[oldest];
    keys = Object.keys(all);
  }
  var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var exp = now + CFG.SESSION_HOURS * 3600 * 1000;
  all[token] = uid ? { e: exp, u: uid } : exp;
  writeSessions(all);
  return token;
}
function sessionUser(token) {
  var t = String(token || '');
  if (t.length < 32) return null;
  var all = readSessions(), v = all[t];
  if (!v) return null;
  if (sessExp(v) < Date.now()) { delete all[t]; writeSessions(all); return null; }
  if (typeof v === 'number') return ownerMe();
  var s = staffList().filter(function (x) { return x.id === v.u; })[0];
  if (!s || s.active === false) { delete all[t]; writeSessions(all); return null; }
  return staffMe(s);
}
function checkSession(token) { return !!sessionUser(token); }

/* ---------- đăng nhập: Owner trước, sau đó tới cộng tác viên ---------- */
function login(body) {
  var props = PropertiesService.getScriptProperties();
  var user = props.getProperty(CFG.PROP_USER);
  var salt = props.getProperty(CFG.PROP_SALT);
  var hash = props.getProperty(CFG.PROP_HASH);
  if (!hash) throw new Error('Chưa cài đặt tài khoản. Hãy chạy hàm setup() trong Apps Script một lần.');

  var u = String(body.user || '').trim(), p = String(body.pass || '');
  var cache = CacheService.getScriptCache(), rk = 'adm_login:' + u.toLowerCase();
  var fails = Number(cache.get(rk) || 0);
  if (fails >= 8) throw new Error('Đăng nhập sai quá nhiều lần. Thử lại sau 15 phút.');
  var fail = function (msg) {
    cache.put(rk, String(fails + 1), 900);
    Utilities.sleep(300);
    var e = new Error(msg || 'Tên đăng nhập hoặc mật khẩu không đúng.'); e.auth = true; throw e;
  };

  if (u.toLowerCase() === String(user).toLowerCase()) {
    if (!constantEquals(hashPass(p, salt), hash)) fail();
    var me = ownerMe();
    try { auditLog(me, 'login', ''); } catch (e) {}
    return { ok: true, token: newSession(), info: { user: user, usingDefaultPassword: props.getProperty(CFG.PROP_DEFAULT) === '1', me: me } };
  }
  var list = staffList();
  var s = list.filter(function (x) { return String(x.user).toLowerCase() === u.toLowerCase(); })[0];
  if (!s || !constantEquals(hashPass(p, s.salt), s.hash)) fail();
  if (s.active === false) fail('Tài khoản này đang bị khoá. Liên hệ Owner để mở lại.');
  s.lastLogin = new Date().toISOString();
  staffWrite(list);
  var sm = staffMe(s);
  try { auditLog(sm, 'login', ''); } catch (e) {}
  return { ok: true, token: newSession(s.id), info: { user: s.user, usingDefaultPassword: false, me: sm } };
}

/* ---------- định tuyến các thao tác quản trị ---------- */
function adminRoute(action, body) {
  var me = sessionUser(body.token);
  if (!me) {
    Utilities.sleep(400);
    return { ok: false, error: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé.', auth: false };
  }
  var need = ADMIN_PERM_OF[action];
  if (need && me.perms.indexOf(need) < 0) {
    return { ok: false, error: 'Tài khoản của bạn chưa được cấp quyền: ' + PERMS[need] + '.', perm: true };
  }
  if (ADMIN_OWNER_ONLY.indexOf(action) > -1 && !me.isOwner) {
    return { ok: false, error: 'Chỉ Owner mới làm được việc này.', perm: true };
  }
  var res = adminDispatch(action, body, me);
  if (ADMIN_AUDIT[action] && res && res.ok !== false) {
    try { auditLog(me, action, auditTarget(action, body)); } catch (e) {}
  }
  return res;
}

function adminDispatch(action, body, me) {
  if (action === 'session')        { var inf = adminInfo(); inf.me = me; return { ok: true, info: inf, settings: getSettings() }; }
  if (action === 'adminInfo')      { var inf2 = adminInfo(); inf2.me = me; return { ok: true, info: inf2 }; }
  if (action === 'logout')         return endSession(body.token);
  if (action === 'pending')        return { ok: true, items: listByStatus('pending') };
  if (action === 'approved')       return { ok: true, items: listByStatus('approved') };
  if (action === 'reject')         return setStatus(body.id, 'rejected');
  if (action === 'unapprove')      return setStatus(body.id, 'pending');
  if (action === 'approve')        return approve(body);
  if (action === 'update')         return updateRow(body);
  if (action === 'remove')         return removeRow(body.id);
  if (action === 'stats')          return { ok: true, stats: readStats(body.days || 14) };
  if (action === 'adminComments')  return { ok: true, items: listCommentsForAdmin(body.limit) };
  if (action === 'removeComment')  return removeComment(body.id);
  if (action === 'adminFeedback')  return { ok: true, items: listFeedback() };
  if (action === 'feedbackStatus') return setFeedbackStatus(body.id, body.status);
  if (action === 'saveSettings')   return saveSettings(body);
  if (action === 'facebookStatus') return facebookStatus();
  if (action === 'facebookConnect') return facebookConnect(body);
  if (action === 'facebookDisconnect') return facebookDisconnect();
  if (action === 'facebookQueue')  return facebookQueue();
  if (action === 'facebookEnqueue') return facebookEnqueue(body);
  if (action === 'facebookInstallTrigger') return facebookInstallTrigger();
  if (action === 'changePassword') return me.isOwner ? changePassword(body) : staffChangeOwnPassword(me, body);
  if (action === 'staffList')      return staffListForOwner();
  if (action === 'staffSave')      return staffSave(body);
  if (action === 'staffResetPass') return staffResetPass(body);
  if (action === 'staffDelete')    return staffDelete(body);
  if (action === 'auditLog')       return { ok: true, items: auditList(body.limit) };
  if (action === 'admChoList')   return admChoList();
  if (action === 'admChoLog')    return admChoLog(body);
  if (action === 'admChoListing') return admChoListing(body);
  if (action === 'admChoUser')   return admChoUser(body);
  if (action === 'shopToggle')     return shopToggle(body);
  return { ok: false, error: 'Hành động không hợp lệ: ' + action };
}

/* ---------- Owner quản lý tài khoản ---------- */
function staffListForOwner() {
  var roles = Object.keys(ROLES).filter(function (k) { return k !== 'owner'; }).map(function (k) {
    return { id: k, name: ROLES[k].name, level: ROLES[k].level, perms: ROLES[k].perms };
  });
  var perms = Object.keys(PERMS).map(function (k) { return { id: k, name: PERMS[k] }; });
  return { ok: true, owner: ownerMe(), items: staffList().map(staffPublic), roles: roles, perms: perms };
}

function staffSave(b) {
  var name = String(b.name || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
  var user = String(b.user || '').trim().toLowerCase();
  var role = (ROLES[b.role] && b.role !== 'owner') ? b.role : 'custom';
  var perms = (Array.isArray(b.perms) ? b.perms : []).filter(function (p, i, a) { return PERMS[p] && a.indexOf(p) === i; });
  var note = String(b.note || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  if (name.length < 2) throw new Error('Nhập tên người cộng tác.');
  if (!/^[a-z0-9._-]{3,30}$/.test(user)) throw new Error('Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu . _ -');
  var ownerUser = String(PropertiesService.getScriptProperties().getProperty(CFG.PROP_USER) || '').toLowerCase();
  if (user === ownerUser) throw new Error('Tên đăng nhập này trùng với tài khoản Owner.');

  return withLock(function () {
    var list = staffList().slice();
    var dup = list.filter(function (x) { return x.user === user && x.id !== b.id; })[0];
    if (dup) throw new Error('Tên đăng nhập "' + user + '" đã có người dùng.');
    var s;
    if (b.id) {
      s = list.filter(function (x) { return x.id === b.id; })[0];
      if (!s) throw new Error('Không tìm thấy tài khoản.');
      var wasActive = s.active !== false;
      s.name = name; s.user = user; s.role = role; s.perms = perms; s.note = note; s.active = b.active !== false;
      s.updatedAt = new Date().toISOString();
      if (wasActive && !s.active) staffKillSessions(s.id);
    } else {
      if (list.length >= 25) throw new Error('Tối đa 25 tài khoản cộng tác.');
      checkPasswordStrength(b.password);
      var salt = Utilities.getUuid() + Utilities.getUuid();
      s = { id: Utilities.getUuid().replace(/-/g, '').slice(0, 12), user: user, name: name, role: role, perms: perms, note: note,
            active: true, salt: salt, hash: hashPass(String(b.password), salt), createdAt: new Date().toISOString(), lastLogin: '' };
      list.push(s);
    }
    staffWrite(list);
    return { ok: true, item: staffPublic(s) };
  });
}

function staffResetPass(b) {
  checkPasswordStrength(b.password);
  return withLock(function () {
    var list = staffList().slice();
    var s = list.filter(function (x) { return x.id === b.id; })[0];
    if (!s) throw new Error('Không tìm thấy tài khoản.');
    s.salt = Utilities.getUuid() + Utilities.getUuid();
    s.hash = hashPass(String(b.password), s.salt);
    staffWrite(list);
    staffKillSessions(s.id);
    return { ok: true };
  });
}

function staffDelete(b) {
  return withLock(function () {
    var list = staffList().slice();
    var s = list.filter(function (x) { return x.id === b.id; })[0];
    if (!s) throw new Error('Không tìm thấy tài khoản.');
    staffWrite(list.filter(function (x) { return x.id !== b.id; }));
    staffKillSessions(s.id);
    return { ok: true, user: s.user };
  });
}

function staffChangeOwnPassword(me, body) {
  checkPasswordStrength(body.newPass);
  return withLock(function () {
    var list = staffList().slice();
    var s = list.filter(function (x) { return x.id === me.id; })[0];
    if (!s) throw new Error('Không tìm thấy tài khoản.');
    if (!constantEquals(hashPass(String(body.oldPass || ''), s.salt), s.hash)) throw new Error('Mật khẩu hiện tại không đúng.');
    s.salt = Utilities.getUuid() + Utilities.getUuid();
    s.hash = hashPass(String(body.newPass), s.salt);
    staffWrite(list);
    staffKillSessions(s.id);
    return { ok: true, loggedOut: true };
  });
}

/* ---------- nhật ký hoạt động ---------- */
var AUDIT_H = ['Thời gian', 'Người làm', 'Tài khoản', 'Vai trò', 'Hành động', 'Đối tượng'];
function auditSheet() { return choSheet('NhatKyQuanTri', AUDIT_H); }
function auditTarget(action, b) {
  if (/^staff/.test(action)) {
    var s = staffList().filter(function (x) { return x.id === b.id; })[0];
    return b.user || (s && s.user) || '';
  }
  if (b.number) return '#' + b.number;
  return b.id ? String(b.id).slice(0, 40) : '';
}
function auditLog(me, action, target) {
  auditSheet().appendRow([new Date(), safeCell(me.name), safeCell(me.user), (ROLES[me.role] || ROLES.custom).name,
    ADMIN_AUDIT[action] || action, safeCell(String(target || ''))]);
}
function auditList(limit) {
  var sh = auditSheet(), n = sh.getLastRow() - 1;
  if (n <= 0) return [];
  var take = Math.min(n, Math.max(10, Math.min(Number(limit) || 200, 500)));
  return sh.getRange(n - take + 2, 1, take, AUDIT_H.length).getValues().reverse().map(function (r) {
    var d = r[0] instanceof Date ? r[0] : new Date(r[0]);
    return { at: isNaN(d.getTime()) ? '' : d.toISOString(), name: String(r[1]), user: String(r[2]), role: String(r[3]),
             action: String(r[4]), target: String(r[5]) };
  });
}

/* ---------- quản lý Chợ đồ cũ ---------- */
function admChoList() {
  var users = choRows(choUsersSheet(), CHO_USER_H).map(function (u) {
    return { id: String(u.id), name: String(u.name), phone: choStr(u.phone), email: String(u.email || ''), status: String(u.status || 'active'),
             createdAt: new Date(choTime(u.createdAt)).toISOString() };
  });
  var items = choRows(choListSheet(), CHO_LIST_H)
    .filter(function (l) { return l.status !== 'deleted'; })
    .sort(function (a, b) { return choTime(b.createdAt) - choTime(a.createdAt); })
    .slice(0, 500).map(function (l) { var o = choPublic(l, true); o.userId = String(l.userId); return o; });
  return { ok: true, items: items, users: users, enabled: !!getSettings().choEnabled };
}
/* Owner: nhật ký đăng ký / đăng nhập / xem SĐT người bán của Chợ đồ cũ */
function admChoLog(b) {
  var sh = choSheet(CHO_LOG_SHEET, CHO_LOG_H), n = sh.getLastRow() - 1;
  if (n <= 0) return { ok: true, logs: [] };
  var take = Math.min(n, 800);
  var rows = sh.getRange(sh.getLastRow() - take + 1, 1, take, CHO_LOG_H.length).getValues().reverse();
  return { ok: true, logs: rows.map(function (r) {
    var o = {}; CHO_LOG_H.forEach(function (h, i) { o[h] = h === 'time' ? new Date(choTime(r[i])).toISOString() : choStr(r[i]); }); return o;
  }) };
}
/* status: 'removed' (gỡ, ẩn khỏi chợ) | 'active' (khôi phục) | 'deleted' (xoá hẳn + ảnh) */
function admChoListing(b) {
  var status = String(b.status || '');
  if (['removed', 'active', 'deleted'].indexOf(status) < 0) throw new Error('Trạng thái không hợp lệ.');
  var res = withLock(function () {
    var sh = choListSheet();
    var l = choRows(sh, CHO_LIST_H).filter(function (x) { return String(x.id) === String(b.id); })[0];
    if (!l) throw new Error('Không tìm thấy tin.');
    if (l.status === 'expired') throw new Error('Tin đã hết hạn 90 ngày.');
    if (status === 'deleted') { choTrashFiles(l.fileIds); sh.getRange(l.row, CHO_COL_IMAGES).setValue(''); }
    sh.getRange(l.row, CHO_COL_STATUS).setValue(status);
    return { ok: true };
  });
  CacheService.getScriptCache().remove('cho_pub');
  return res;
}
/* Khoá người bán: tài khoản không đăng nhập được và mọi tin đang bán bị gỡ */
function admChoUser(b) {
  var ban = !!b.ban;
  var res = withLock(function () {
    var us = choUsersSheet();
    var u = choRows(us, CHO_USER_H).filter(function (x) { return String(x.id) === String(b.id); })[0];
    if (!u) throw new Error('Không tìm thấy tài khoản chợ.');
    us.getRange(u.row, 7).setValue(ban ? 'banned' : 'active');
    if (ban) {
      var ls = choListSheet();
      choRows(ls, CHO_LIST_H).forEach(function (l) {
        if (String(l.userId) === String(u.id) && l.status === 'active') ls.getRange(l.row, CHO_COL_STATUS).setValue('removed');
      });
    }
    return { ok: true };
  });
  CacheService.getScriptCache().remove('cho_pub');
  return res;
}

/* ---------- Tiệm tạp hoá ---------- */
function shopToggle(b) {
  var raw = PropertiesService.getScriptProperties().getProperty(CFG.PROP_SETTINGS);
  var saved = {};
  try { saved = raw ? JSON.parse(raw) : {}; } catch (e) {}
  saved.shopEnabled = !!b.enabled;
  PropertiesService.getScriptProperties().setProperty(CFG.PROP_SETTINGS, JSON.stringify(saved));
  delete MEMO.settings;
  return { ok: true, enabled: saved.shopEnabled };
}
