/**
 * BangTin.gs – BẢNG TIN: thông báo chung do văn thư đăng cho toàn trường.
 *
 * • Văn thư đăng (tiêu đề + nội dung): mọi người dùng đang hoạt động nhận một thông báo (chuông), và thông báo
 *   hiện ở mục “Bảng tin” trên trang Tổng quan của mọi cấp.
 * • Tự xóa sau ANN_DAYS ngày: hết hạn thì không còn hiện; dailyCleanup (và mỗi lần đăng mới) xóa hẳn khỏi sheet
 *   cùng các thông báo chuông đi kèm.
 * • Văn thư xóa được thông báo của mình; Hiệu trưởng xóa được mọi thông báo.
 */
const ANN_DAYS = 30;

// Ngày đăng (yyyy-mm-dd) phải SAU mốc này thì thông báo còn hiệu lực (đăng ngày D → còn hiện tới hết ngày D + 29).
function annCut_() { return addDays_(today_(), -ANN_DAYS); }
function annLive_(a) { return String(a.created_at).slice(0, 10) > annCut_(); }

// Xóa hẳn thông báo đã hết hạn và các thông báo chuông đi kèm.
function annPurge_() {
  Db.refresh('Announcements');
  const dead = Db.all('Announcements').filter(function (a) { return !annLive_(a); }).map(function (a) { return a.ann_id; });
  if (!dead.length) return 0;
  Db.removeWhere('Announcements', function (a) { return dead.indexOf(a.ann_id) >= 0; });
  Db.removeWhere('Notifications', function (n) { return dead.indexOf(n.task_id) >= 0; });
  return dead.length;
}

// r: title, content
function apiAnnCreate_(u, r) {
  if (!isSec_(u)) throw new AppError('Chỉ văn thư được đăng thông báo lên Bảng tin', 'FORBIDDEN');
  const title = str_(r.title, 150, 'Tiêu đề', true), content = str_(r.content, 3000, 'Nội dung', true);
  annPurge_();
  const id = Db.nextId('Announcements', 'ann_id', 'TB-' + today_().slice(0, 4) + '-', 3), at = now_();
  Db.append('Announcements', { ann_id: id, title: title, content: content, created_by: u.user_id, created_at: at });
  // Gửi cho mọi người đang hoạt động (trừ người đăng) bằng MỘT lần ghi, không ghi từng dòng.
  const to = Db.all('Users').filter(function (x) { return yes_(x.active) && !yes_(x.is_deleted) && x.user_id !== u.user_id; });
  let k = parseInt(Db.nextId('Notifications', 'notif_id', 'N', 4).slice(1), 10);
  Db.appendMany('Notifications', to.map(function (x) {
    return { notif_id: 'N' + String(k++).padStart(4, '0'), to_user_id: x.user_id, text: 'Bảng tin: ' + title, task_id: id, created_at: at, is_read: false };
  }));
  return { id: id, sent: to.length };
}

function apiAnnDelete_(u, r) {
  const id = String(r.id || ''), a = Db.all('Announcements').find(function (x) { return x.ann_id === id; });
  if (!a) throw new AppError('Không tìm thấy thông báo', 'NOTFOUND');
  if (!isAdmin_(u) && !(isSec_(u) && a.created_by === u.user_id)) throw new AppError('Bạn không có quyền xóa thông báo này', 'FORBIDDEN');
  Db.removeWhere('Announcements', function (x) { return x.ann_id === id; });
  Db.removeWhere('Notifications', function (n) { return n.task_id === id; });
  return true;
}

// Thông báo còn hiệu lực, mới nhất trước. left: số ngày còn lại trước khi tự xóa.
function annView_() {
  const name = userNames_(), today = today_();
  return Db.all('Announcements').filter(annLive_)
    .sort(function (a, b) { return String(a.created_at) < String(b.created_at) ? 1 : -1; })
    .map(function (a) {
      const d = String(a.created_at).slice(0, 10), exp = addDays_(d, ANN_DAYS);
      return { id: a.ann_id, t: a.title, c: a.content, by: name[a.created_by] || '', byId: a.created_by, d: d, at: fmtTime_(a.created_at),
        left: Math.max(1, Math.round((new Date(exp) - new Date(today)) / 864e5)) };
    });
}
