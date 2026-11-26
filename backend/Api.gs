/**
 * Api.gs – CÁC HÀNH ĐỘNG VỀ NHIỆM VỤ
 * Mỗi hàm nhận (user, req): user là tài khoản đã đăng nhập, req là dữ liệu website gửi lên.
 * QUY TẮC: backend tự kiểm tra quyền ở từng hàm, không tin vào việc giao diện đã ẩn nút.
 */

function routes_() {
  return {
    login: apiLogin_, bootstrap: apiBootstrap_, getTask: apiGetTask_, readNotifs: apiReadNotifs_,
    createTask: apiCreateTask_, editTask: apiEditTask_, deleteTask: apiDeleteTask_,
    acceptTask: apiAccept_, progress: apiProgress_, submitTask: apiSubmit_,
    requestExt: apiRequestExt_, decideExt: apiDecideExt_, extendTask: apiExtend_,
    approveTask: apiApprove_, requestMore: apiRequestMore_, addAssignee: apiAddAssignee_, removeAssignee: apiRemoveAssignee_, sendMsg: apiSendMsg_,
    downloadTaskFile: apiDownloadTaskFile_,
    uploadDoc: apiUploadDoc_, confirmDoc: apiConfirmDoc_, addAgency: apiAddAgency_, renameAgency: apiRenameAgency_, deleteAgency: apiDeleteAgency_, aiProcess: apiAiProcess_, approveSuggestion: apiApproveSuggestion_, skipSuggestion: apiSkipSuggestion_, deleteDoc: apiDeleteDoc_, downloadDoc: apiDownloadDoc_,
    addTag: apiAddTag_, renameTag: apiRenameTag_, deleteTag: apiDeleteTag_, updateProfile: apiUpdateProfile_,
    addUser: apiAddUser_, updateUser: apiUpdateUser_, setUserActive: apiSetUserActive_, setUserRole: apiSetUserRole_, deleteUser: apiDeleteUser_,
    // Sổ công văn đến (HoSo.gs)
    hsUploadFile: apiHsUploadFile_, hsCreate: apiHsCreate_, hsSave: apiHsSave_, hsConfirm: apiHsConfirm_, hsEditFile: apiHsEditFile_, hsRenameFile: apiHsRenameFile_, hsRemoveFile: apiHsRemoveFile_, hsUpdate: apiHsUpdate_,
    hsTake: apiHsTake_, hsSetLeader: apiHsSetLeader_, hsAssign: apiHsAssign_, hsDelete: apiHsDelete_,
    lvAdd: apiLvAdd_, lvDelete: apiLvDelete_, rcvAdd: apiRcvAdd_, rcvRemove: apiRcvRemove_,
    // Bảng tin (BangTin.gs)
    annCreate: apiAnnCreate_, annDelete: apiAnnDelete_
  };
}

// ===================== ĐỌC DỮ LIỆU =====================
function apiBootstrap_(u) {
  return {
    v: APP_VERSION, today: today_(), me: me_(u), tasks: tasksView_(u), docs: docsView_(u), notifs: notifsView_(u),
    people: peopleView_(u), staff: staffView_(u), sug: suggestionsView_(u), ai: aiEnabled_() ? 1 : 0,
    ags: agencies_().map(function (a) { return { c: a.code, n: a.name, f: a.folder }; }),
    tf: Db.all('DocTags').filter(function (t) { return yes_(t.active); }).reduce(function (m, t) { m[t.tag_name] = typeFolder_(t.tag_name); return m; }, {}),
    tags: Db.all('DocTags').filter(function (t) { return yes_(t.active); }).map(function (t) { return t.tag_name; }),
    maxFileMB: CFG.MAX_FILE_MB, aiPar: aiParallel_(),
    // Sổ công văn đến: danh sách hồ sơ (admin, văn thư, leader được tiếp nhận), lĩnh vực, người được tiếp nhận hồ sơ
    hs: hsView_(u), lvs: lvs_(), rcv: rcvView_(u),
    ann: annView_()   // Bảng tin: mọi cấp đều thấy
  };
}
function apiGetTask_(u, r) { return tasksView_(u, String(r.id))[0] || null; }
function apiReadNotifs_(u) {
  const admin = isAdmin_(u);
  Db.all('Notifications').filter(function (n) {
    return !yes_(n.is_read) && (n.to_user_id === u.user_id || (admin && n.to_user_id === 'ADMIN'));
  }).forEach(function (n) { Db.update('Notifications', n._row, { is_read: true }); });
  return true;
}
function me_(u) {
  return { id: u.user_id, n: u.full_name, em: u.email, y: u.birth_year === '' ? '' : String(u.birth_year), g: u.gender || '', ph: phoneView_(u.phone), ad: u.address || '', r: u.position, t: u.department, c: u.campus, role: u.app_role, rcv: isRcv_(u) ? 1 : 0 };
}
function peopleView_(u) {   // danh sách nhân sự có thể được giao việc: chỉ gửi cho admin và leader
  if (!isMgr_(u)) return [];
  return Db.all('Users').filter(function (x) { return yes_(x.active) && !yes_(x.is_deleted) && x.app_role !== 'admin'; })
    .map(function (x) { return { id: x.user_id, n: x.full_name, t: x.department, c: x.campus, r: x.position }; });
}
function notifsView_(u) {
  const admin = isAdmin_(u);
  return Db.all('Notifications').filter(function (n) { return n.to_user_id === u.user_id || (admin && n.to_user_id === 'ADMIN'); })
    .sort(function (a, b) { return String(a.created_at) < String(b.created_at) ? 1 : -1; }).slice(0, 60)
    .map(function (n) { return { r: admin ? 'a' : 's', t: n.text, id: n.task_id || '', at: fmtTime_(n.created_at), n: yes_(n.is_read) ? 0 : 1 }; });
}
function userNames_() {
  const name = {};
  Db.all('Users').forEach(function (x) { name[x.user_id] = x.full_name; });
  return name;
}
// mgr = admin hoặc leader: xem cả văn bản đang chờ phân loại và đầy đủ gợi ý của AI. Văn thư xem đầy đủ gợi ý AI của tệp thuộc hồ sơ công văn.
// hs: mã hồ sơ công văn ('NHAP' = đang tiếp nhận), hr: main (văn bản chính) | att (phụ lục), dd: ngày văn bản.
// cl: người đang xem được duyệt phân loại văn bản này; sg: người tải chọn nhận đề xuất nhiệm vụ từ AI.
function docView_(d, mgr, name, u, mgrIds) {
  return { cl: !yes_(d.reviewed) && !d.hs_id && canClassify_(u, d, mgrIds) ? 1 : 0, sg: yes_(d.ai_sug) ? 1 : 0, id: d.doc_id, n: d.name, sz: d.size_bytes, d: String(d.uploaded_at).slice(0, 10), by: name[d.uploaded_by] || '', k: d.tag || '', ok: yes_(d.reviewed) ? 1 : 0, g: d.drive_file_id, ag: code_(d.agency), no: d.doc_no || '', sm: d.summary || '', ai: aiDocView_(d, mgr || (isSec_(u) && !!d.hs_id)), mine: d.uploaded_by === u.user_id ? 1 : 0,
    hs: d.hs_id || '', hr: d.hs_role || '', dd: d.doc_date || '' };
}
function docsView_(u) {
  const mgr = isMgr_(u), name = userNames_(), ids = mgrIds_();
  const sec = isSec_(u);
  return Db.all('Documents').filter(function (d) { return !yes_(d.is_deleted) && (mgr || yes_(d.reviewed) || d.uploaded_by === u.user_id || (sec && d.hs_id && d.hs_id !== HS_DRAFT)); })
    .map(function (d) { return docView_(d, mgr, name, u, ids); });
}
function tasksView_(u, onlyId) {
  const admin = isAdmin_(u), name = {}, role = {}, pos = {};
  Db.all('Users').forEach(function (x) { name[x.user_id] = x.full_name; role[x.user_id] = x.app_role; pos[x.user_id] = x.position; });
  const nm = function (id) { return name[id] || id; };
  const docById = {};
  Db.all('Documents').forEach(function (d) { docById[d.doc_id] = d; });
  const A = group_(Db.all('TaskAssignees'), 'task_id'), F = group_(Db.all('TaskFiles'), 'task_id'), TD = group_(Db.all('TaskDocs'), 'task_id'), S = group_(Db.all('Submissions'), 'task_id'),
    P = group_(Db.all('ProgressReports'), 'task_id'), X = group_(Db.all('Extensions'), 'task_id'), M = group_(Db.all('Messages'), 'task_id'), H = group_(Db.all('History'), 'task_id');
  const asc = function (k) { return function (a, b) { return String(a[k]) < String(b[k]) ? -1 : String(a[k]) > String(b[k]) ? 1 : 0; }; };
  return Db.all('Tasks').filter(function (t) {
    // Hiệu trưởng thấy mọi nhiệm vụ; người khác thấy nhiệm vụ mình được giao HOẶC do mình tạo (leader giám sát).
    return !yes_(t.is_deleted) && (!onlyId || t.task_id === onlyId) && (admin || t.created_by === u.user_id || (A[t.task_id] || []).some(function (a) { return a.user_id === u.user_id; }));
  }).map(function (t) {
    const id = t.task_id, as = A[id] || [], fmap = {}, files = (F[id] || []).slice();
    files.forEach(function (f) {   // tên hiển thị duy nhất trong một nhiệm vụ
      let n = f.name, i = 2;
      while (fmap[n] && fmap[n] !== f.file_id) n = f.name + ' (' + (i++) + ')';
      fmap[n] = f.file_id; f._n = n;
    });
    const px = (X[id] || []).filter(function (x) { return x.status === 'Chờ xử lý'; }).pop();
    return {
      id: id, title: t.title, desc: t.description, pri: t.priority, cs: t.campus, to: t.department, kind: t.target_type,
      src: t.src_doc ? (docById[t.src_doc] && !yes_(docById[t.src_doc].is_deleted) ? { id: t.src_doc, n: docById[t.src_doc].name, g: docById[t.src_doc].drive_file_id } : { id: t.src_doc, n: '', gone: 1 }) : null,
      docs: (TD[id] || []).filter(function (x) { return docById[x.doc_id] && !yes_(docById[x.doc_id].is_deleted); }).map(function (x) { return { id: x.doc_id, n: docById[x.doc_id].name, g: docById[x.doc_id].drive_file_id }; }),
      due: t.due_date, st: t.status, made: String(t.created_at).slice(0, 10), review: t.review_comment || '', hs: t.hs_id || '',
      // người tạo: tên, mã, chức vụ (Hiệu trưởng nếu là admin)
      by: nm(t.created_by), byId: t.created_by, byP: role[t.created_by] === 'admin' ? 'Hiệu trưởng' : (pos[t.created_by] || ''),
      as: as.map(function (a) { return nm(a.user_id); }),
      // chi tiết người thực hiện: by = 'a' nếu do Hiệu trưởng (admin) giao, 'l' nếu do leader thêm
      asx: as.map(function (a) { return { id: a.user_id, n: nm(a.user_id), by: addedByAdmin_(a) ? 'a' : 'l', byN: a.added_by ? nm(a.added_by) : '' }; }),
      acc: as.filter(function (a) { return a.accepted_at; }).map(function (a) { return nm(a.user_id); }),
      files: files.filter(function (f) { return f.kind === 'giao'; }).map(function (f) { return f._n; }), fmap: fmap,
      fg: files.reduce(function (m, f) { m[f._n] = f.drive_file_id; return m; }, {}),   // tên hiển thị -> mã tệp Drive (tải thẳng)
      ext: px ? { to: px.new_due, reason: px.reason, by: nm(px.requested_by) } : null,
      extH: (X[id] || []).filter(function (x) { return x.status === 'Đồng ý' || x.status === 'Gia hạn trực tiếp'; })
        .map(function (x) { return { old: x.old_due, nw: x.new_due, why: x.reason, by: nm(x.decided_by || x.requested_by), at: String(x.decided_at || x.requested_at).slice(0, 10) }; }),
      subs: (S[id] || []).slice().sort(asc('submitted_at')).map(function (s) {
        return {
          by: nm(s.submitted_by), text: s.content + (s.note ? ' (Ghi chú: ' + s.note + ')' : ''), at: String(s.submitted_at).slice(0, 10),
          files: files.filter(function (f) { return f.kind === 'nop' && f.uploaded_by === s.submitted_by && f.uploaded_at === s.submitted_at; }).map(function (f) { return f._n; })
        };
      }),
      prog: (P[id] || []).slice().sort(asc('reported_at')).map(function (p) { return { by: nm(p.user_id), done: p.done, res: p.result, left: p.remaining, at: String(p.reported_at).slice(0, 10) }; }),
      chat: (M[id] || []).slice().sort(asc('sent_at')).map(function (m) { return { f: role[m.sender_id] === 'admin' ? 'Hiệu trưởng' : nm(m.sender_id), t: m.text, at: fmtTime_(m.sent_at) }; }),
      hist: (H[id] || []).slice().sort(asc('at')).map(function (h) { return [String(h.at).slice(0, 10), h.detail]; })
    };
  }).sort(function (a, b) { return a.id < b.id ? 1 : -1; });
}

// ===================== HÀM HỖ TRỢ =====================
function task_(id) {
  const t = Db.all('Tasks').find(function (x) { return x.task_id === id && !yes_(x.is_deleted); });
  if (!t) throw new AppError('Không tìm thấy nhiệm vụ', 'NOTFOUND');
  return t;
}
function assignees_(id) { return Db.all('TaskAssignees').filter(function (a) { return a.task_id === id; }); }
function member_(u, id) {
  const a = assignees_(id).find(function (x) { return x.user_id === u.user_id; });
  if (!a) throw new AppError('Bạn không được giao nhiệm vụ này', 'FORBIDDEN');
  return a;
}
// Được xem/trao đổi trong nhiệm vụ: Hiệu trưởng, người tạo nhiệm vụ, người được giao.
function access_(u, id) { const t = task_(id); if (!isAdmin_(u) && t.created_by !== u.user_id) member_(u, id); return t; }
// "Chủ" nhiệm vụ (duyệt kết quả, gia hạn, sửa, xóa): Hiệu trưởng với mọi nhiệm vụ; leader với nhiệm vụ DO MÌNH TẠO.
function owner_(u, t) { return isAdmin_(u) || (isLeader_(u) && t.created_by === u.user_id); }
function ownTask_(u, id) {
  const t = task_(String(id));
  if (!owner_(u, t)) throw new AppError('Bạn chỉ xử lý được nhiệm vụ do mình tạo', 'FORBIDDEN');
  return t;
}
// Người cần nhận thông báo khi nhân viên tiếp nhận / báo tiến độ / nộp / xin gia hạn:
// leader tạo nhiệm vụ (nếu tài khoản còn hoạt động và vẫn là leader), ngược lại là Hiệu trưởng ('ADMIN').
function boss_(t) {
  const c = userById_(t.created_by);
  return c && isLeader_(c) && yes_(c.active) && !yes_(c.is_deleted) ? c.user_id : 'ADMIN';
}
function notifyBoss_(t, text, actorId) { const b = boss_(t); if (b !== actorId) notify_(b, text, t.task_id); }
function leaderCreator_(t) { const b = boss_(t); return b === 'ADMIN' ? '' : b; }
// Tên hiển thị của người thao tác trong lịch sử
function who_(u) { return isAdmin_(u) ? 'Hiệu trưởng' : (u.position ? u.position + ' ' : '') + u.full_name; }
function setTask_(t, patch) { patch.updated_at = now_(); Db.update('Tasks', t._row, patch); }
function hist_(id, actor, action, detail) {
  Db.append('History', { hist_id: Db.nextId('History', 'hist_id', 'H', 4), task_id: id, actor_id: actor, action: action, detail: detail, at: now_() });
}
function notify_(to, text, taskId) {
  Db.append('Notifications', { notif_id: Db.nextId('Notifications', 'notif_id', 'N', 4), to_user_id: to, text: text, task_id: taskId || '', created_at: now_(), is_read: false });
}
function notifyMembers_(id, text, exceptUid) {
  assignees_(id).forEach(function (a) { if (a.user_id !== exceptUid) notify_(a.user_id, text, id); });
}
function userById_(id) { return Db.all('Users').find(function (x) { return x.user_id === id; }); }

// --- tệp ---
function files_(arr) {
  arr = arr || [];
  if (arr.pre) return arr;   // đã kiểm tra và lưu lên Drive ở preSaveFiles_
  if (arr.length > 5) throw new AppError('Mỗi lần chỉ được đính tối đa 5 tệp', 'BAD');
  return arr.map(function (f) {
    const name = str_(f.name, 120, 'Tên tệp', true);
    if (!CFG.EXT_OK.test(name)) throw new AppError('Định dạng tệp chưa được hỗ trợ: ' + name, 'BAD');
    const bytes = Utilities.base64Decode(String(f.data || ''));
    if (!bytes.length) throw new AppError('Tệp ' + name + ' bị rỗng', 'BAD');
    if (bytes.length > CFG.MAX_FILE_MB * 1048576) throw new AppError('Tệp ' + name + ' vượt quá ' + CFG.MAX_FILE_MB + ' MB', 'BAD');
    return { name: name, bytes: bytes, mime: String(f.mime || 'application/octet-stream').slice(0, 100) };
  });
}
function slug_(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80);
}
function child_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function saveDrive_(folderProp, sub, fl, prefix) {
  const root = DriveApp.getFolderById(prop_(folderProp));
  const dir = sub ? child_(root, sub) : root;
  return share_(dir.createFile(Utilities.newBlob(fl.bytes, fl.mime, prefix + slug_(fl.name)))).getId();
}
// Chia sẻ tệp dạng "bất kỳ ai có đường link đều xem được" để website tải THẲNG từ Google Drive (nhanh hơn nhiều so với tải qua Apps Script).
// Mã tệp Drive chỉ được gửi cho người có quyền xem tài liệu đó. Nếu tài khoản Google chặn chia sẻ link, tệp vẫn tải được theo cách cũ.
function share_(file) {
  try {
    if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { console.error('Không chia sẻ được tệp ' + file.getId() + ': ' + e); }
  return file;
}
function stamp_(at) { return at.replace(/[-:]/g, '').replace('T', '-').slice(0, 13); }
function taskDirId_(folder, taskId) {
  return dirId_(folder + '/' + taskId, function () { return child_(DriveApp.getFolderById(prop_(folder)), taskId); });
}
function saveTaskFiles_(taskId, kind, fls, userId, at) {
  const folder = kind === 'giao' ? 'FOLDER_GIAO' : 'FOLDER_NOPBAI', who = userById_(userId);
  if (!fls.length) return;
  const dirId = fls.pre ? taskDirId_(folder, taskId) : '';
  fls.forEach(function (fl) {
    const prefix = kind === 'giao' ? taskId + '_' : taskId + '_' + slug_(who.full_name) + '_' + stamp_(at) + '_';
    let driveId;
    if (fl.driveId) {   // tệp đã lưu trước khi vào khóa: sau khi nhả khóa mới chuyển vào thư mục nhiệm vụ và đặt tên chính thức
      driveId = fl.driveId;
      const name = prefix + slug_(fl.name);
      afterLock_(function () {
        const f = DriveApp.getFileById(driveId);
        try { f.moveTo(DriveApp.getFolderById(dirId)); }
        catch (e) { forgetDir_(folder + '/' + taskId); f.moveTo(child_(DriveApp.getFolderById(prop_(folder)), taskId)); }
        f.setName(name);
      });
    } else driveId = saveDrive_(folder, taskId, fl, prefix);
    Db.append('TaskFiles', { file_id: Db.nextId('TaskFiles', 'file_id', 'F', 3), task_id: taskId, kind: kind, name: fl.name, drive_file_id: driveId, uploaded_by: userId, uploaded_at: at });
  });
}
function b64_(fileId) {
  const blob = DriveApp.getFileById(fileId).getBlob();
  return { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

// Tài liệu liên quan lấy từ Kho văn bản: chỉ nhận văn bản đã phân loại (đã vào kho), bỏ trùng.
function refDocs_(ids) {
  const out = [];
  (Array.isArray(ids) ? ids : []).forEach(function (id) {
    const d = doc_(id);
    if (!yes_(d.reviewed)) throw new AppError('Văn bản ' + d.doc_id + ' chưa được phân loại nên chưa thể đính kèm', 'BAD');
    if (out.indexOf(d.doc_id) < 0) out.push(d.doc_id);
  });
  if (out.length > 10) throw new AppError('Mỗi nhiệm vụ chỉ đính tối đa 10 văn bản từ kho', 'BAD');
  return out;
}
// ===================== NHIỆM VỤ: ADMIN =====================
function apiCreateTask_(u, r) {
  mgr_(u);   // Hiệu trưởng và leader đều tạo được nhiệm vụ
  const title = str_(r.title, 200, 'Tên nhiệm vụ', true), desc = str_(r.desc, 3000, 'Nội dung chi tiết'),
    pri = oneOf_(r.pri || 'Trung bình', LISTS.pri, 'Mức ưu tiên'), due = date_(r.due, 'Thời hạn');
  if (due < today_()) throw new AppError('Thời hạn phải từ hôm nay trở đi', 'BAD');
  const ids = r.assignees || [];
  if (!ids.length) throw new AppError('Hãy chọn ít nhất một người được giao', 'BAD');
  const users = Db.all('Users'), seen = {};
  const picked = ids.map(function (id) {
    const x = users.find(function (y) { return y.user_id === id && yes_(y.active) && y.app_role !== 'admin'; });
    if (!x || seen[id]) throw new AppError('Người được giao không hợp lệ', 'BAD');
    seen[id] = 1; return x;
  });
  const cs = r.cs ? oneOf_(r.cs, LISTS.campus, 'Cơ sở') : picked[0].campus,
    to = r.to ? oneOf_(r.to, LISTS.dept, 'Tổ chuyên môn') : picked[0].department,
    kind = r.kind ? oneOf_(r.kind, LISTS.kind, 'Loại đối tượng') : (LISTS.kind.indexOf(picked[0].position) >= 0 ? picked[0].position : '');
  const fls = files_(r.files), id = Db.nextId('Tasks', 'task_id', 'NV-', 4), at = now_();
  const srcDoc = r.srcDoc ? doc_(r.srcDoc).doc_id : '', refDocs = refDocs_(r.docs);
  Db.append('Tasks', { task_id: id, title: title, description: desc || 'Chưa có nội dung chi tiết.', priority: pri, campus: cs, department: to, target_type: kind, due_date: due, status: 'Chưa tiếp nhận', created_by: u.user_id, created_at: at, updated_at: at, review_comment: '', ext_pending: false, is_deleted: false, src_doc: srcDoc });
  picked.forEach(function (p) {
    Db.append('TaskAssignees', { row_id: Db.nextId('TaskAssignees', 'row_id', 'A', 3), task_id: id, user_id: p.user_id, accepted_at: '', added_by: u.user_id, added_at: at });
    notify_(p.user_id, 'Có nhiệm vụ mới ' + id + ': ' + title, id);
  });
  saveTaskFiles_(id, 'giao', fls, u.user_id, at);
  refDocs.forEach(function (docId) { Db.append('TaskDocs', { row_id: Db.nextId('TaskDocs', 'row_id', 'D', 3), task_id: id, doc_id: docId, added_by: u.user_id, added_at: at }); });
  hist_(id, u.user_id, 'giao', who_(u) + ' giao nhiệm vụ');
  return { id: id };
}
function apiEditTask_(u, r) {
  const t = ownTask_(u, r.id), keep = r.keep || [];
  if (!isAdmin_(u) && t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành, chỉ Hiệu trưởng được chỉnh sửa', 'FORBIDDEN');
  const title = str_(r.title, 200, 'Tên nhiệm vụ', true), desc = str_(r.desc, 3000, 'Nội dung chi tiết'), pri = oneOf_(r.pri, LISTS.pri, 'Mức ưu tiên');
  const fls = files_(r.files), at = now_(), refDocs = Array.isArray(r.docs) ? refDocs_(r.docs) : null;
  // Nhân sự: r.as là danh sách user_id MỚI (nếu gửi lên). Kiểm tra hết trước khi ghi bất cứ thứ gì.
  let addIds = [], dropRows = [];
  if (Array.isArray(r.as)) {
    if (t.status === 'Đã hoàn thành') {
      const cur = assignees_(t.task_id).map(function (a) { return a.user_id; }).sort().join('|');
      if (r.as.map(String).slice().sort().join('|') !== cur) throw new AppError('Nhiệm vụ đã hoàn thành, không thể thay đổi nhân sự', 'BAD');
    }
    const want = {}, cur = assignees_(t.task_id);
    r.as.forEach(function (id) { want[String(id)] = 1; });
    if (!Object.keys(want).length) throw new AppError('Nhiệm vụ phải có ít nhất một người thực hiện', 'BAD');
    Object.keys(want).forEach(function (id) {
      if (cur.some(function (a) { return a.user_id === id; })) return;
      const x = userById_(id);
      if (!x || !yes_(x.active) || x.app_role === 'admin') throw new AppError('Người được giao không hợp lệ', 'BAD');
      addIds.push(id);
    });
    dropRows = cur.filter(function (a) { return !want[a.user_id]; });
    if (!isAdmin_(u) && dropRows.some(addedByAdmin_)) throw new AppError('Không thể bớt người do Hiệu trưởng phân công', 'FORBIDDEN');
  }
  // tên hiển thị -> file_id, phải tính giống tasksView_ để khớp với danh sách giao diện đang giữ
  const given = Db.all('TaskFiles').filter(function (f) { return f.task_id === t.task_id; }), fmap = {};
  given.forEach(function (f) { let n = f.name, i = 2; while (fmap[n] && fmap[n] !== f.file_id) n = f.name + ' (' + (i++) + ')'; fmap[n] = f.file_id; f._n = n; });
  given.filter(function (f) { return f.kind === 'giao' && keep.indexOf(f._n) < 0; }).forEach(function (f) {
    const gid = f.drive_file_id;
    afterLock_(function () { DriveApp.getFileById(gid).setTrashed(true); });
    Db.removeWhere('TaskFiles', function (x) { return x.file_id === f.file_id; });
  });
  saveTaskFiles_(t.task_id, 'giao', fls, u.user_id, at);
  if (refDocs) {   // danh sách văn bản từ kho được thay bằng danh sách mới
    Db.removeWhere('TaskDocs', function (x) { return x.task_id === t.task_id; });
    refDocs.forEach(function (docId) { Db.append('TaskDocs', { row_id: Db.nextId('TaskDocs', 'row_id', 'D', 3), task_id: t.task_id, doc_id: docId, added_by: u.user_id, added_at: at }); });
  }
  setTask_(t, { title: title, description: desc, priority: pri });
  hist_(t.task_id, u.user_id, 'sua', who_(u) + ' chỉnh sửa nội dung và tài liệu nhiệm vụ');
  notifyMembers_(t.task_id, 'Nhiệm vụ ' + t.task_id + ' đã được cập nhật', '');
  addIds.forEach(function (id) { addMember_(u, t, userById_(id)); });
  dropRows.forEach(function (a) { dropMember_(u, t, a); });
  return true;
}
// Xóa nhiệm vụ: xóa hẳn mọi dữ liệu của nhiệm vụ trong Google Sheets (chat, lịch sử, tiến độ, kết quả nộp, gia hạn, người được giao,
// danh sách tệp, thông báo). Các TỆP đã tải lên Drive (tài liệu giao, bài nhân viên nộp) KHÔNG bị xóa.
// Dòng nhiệm vụ trong sheet Tasks chỉ còn mã (đánh dấu đã xóa, bỏ tên và nội dung) để mã nhiệm vụ không bao giờ được cấp lại:
// nếu cấp lại, tệp mới sẽ lẫn vào thư mục Drive của nhiệm vụ cũ.
function purgeTaskData_(taskId) {
  let n = 0;
  ['TaskAssignees', 'TaskFiles', 'TaskDocs', 'Submissions', 'ProgressReports', 'Extensions', 'Messages', 'History', 'Notifications'].forEach(function (sh) {
    n += Db.removeWhere(sh, function (x) { return x.task_id === taskId; });
  });
  return n;
}
// Leader chỉ xóa được nhiệm vụ do mình tạo và chưa hoàn thành; nhiệm vụ đã hoàn thành chỉ Hiệu trưởng xóa được.
function apiDeleteTask_(u, r) {
  const t = ownTask_(u, r.id);
  if (!isAdmin_(u) && t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành chỉ Hiệu trưởng được xóa', 'FORBIDDEN');
  purgeTaskData_(t.task_id);
  setTask_(t, { is_deleted: true, title: '(đã xóa)', description: '', review_comment: '', ext_pending: false });
  return true;
}
// Duyệt kết quả – 2 cấp với nhiệm vụ do leader tạo:
//  - leader (người tạo) duyệt: 'Chờ duyệt' → 'Chờ Hiệu trưởng duyệt' (chưa hoàn thành)
//  - Hiệu trưởng duyệt: 'Chờ duyệt' hoặc 'Chờ Hiệu trưởng duyệt' → 'Đã hoàn thành'
function apiApprove_(u, r) {
  const t = ownTask_(u, r.id), admin = isAdmin_(u);
  const okSt = admin ? ['Chờ duyệt', 'Chờ Hiệu trưởng duyệt'] : ['Chờ duyệt'];
  if (okSt.indexOf(t.status) < 0) throw new AppError(t.status === 'Chờ Hiệu trưởng duyệt' ? 'Bạn đã duyệt kết quả này, đang chờ Hiệu trưởng duyệt cuối' : 'Nhiệm vụ này chưa có kết quả chờ duyệt', 'BAD');
  const last = Db.all('Submissions').filter(function (s) { return s.task_id === t.task_id; }).pop();
  if (!admin) {
    if (last) Db.update('Submissions', last._row, { result: 'Leader đã duyệt' });
    setTask_(t, { status: 'Chờ Hiệu trưởng duyệt', review_comment: '' });
    hist_(t.task_id, u.user_id, 'duyet_cap_1', who_(u) + ' duyệt kết quả, chuyển Hiệu trưởng duyệt cuối');
    notify_('ADMIN', u.full_name + ' đã duyệt kết quả ' + t.task_id + ', chờ Hiệu trưởng duyệt cuối', t.task_id);
    notifyMembers_(t.task_id, 'Kết quả ' + t.task_id + ' đã được ' + u.full_name + ' duyệt, chờ Hiệu trưởng duyệt cuối', u.user_id);
    return true;
  }
  if (last) Db.update('Submissions', last._row, { result: 'Đã duyệt' });
  setTask_(t, { status: 'Đã hoàn thành', review_comment: '' });
  hist_(t.task_id, u.user_id, 'duyet', 'Hiệu trưởng xác nhận hoàn thành');
  notifyMembers_(t.task_id, 'Kết quả ' + t.task_id + ' đã được xác nhận hoàn thành', '');
  const lc = leaderCreator_(t);
  if (lc && !assignees_(t.task_id).some(function (a) { return a.user_id === lc; })) notify_(lc, 'Hiệu trưởng đã xác nhận hoàn thành ' + t.task_id, t.task_id);
  return true;
}
function apiRequestMore_(u, r) {
  const t = ownTask_(u, r.id), c = str_(r.comment, 1000, 'Nhận xét', true);
  const okSt = isAdmin_(u) ? ['Chờ duyệt', 'Chờ Hiệu trưởng duyệt'] : ['Chờ duyệt'];
  if (okSt.indexOf(t.status) < 0) throw new AppError(t.status === 'Chờ Hiệu trưởng duyệt' ? 'Kết quả đang chờ Hiệu trưởng duyệt cuối' : 'Nhiệm vụ này chưa có kết quả chờ duyệt', 'BAD');
  const last = Db.all('Submissions').filter(function (s) { return s.task_id === t.task_id; }).pop();
  if (last) Db.update('Submissions', last._row, { result: 'Yêu cầu bổ sung', reviewer_comment: c });
  setTask_(t, { status: 'Yêu cầu bổ sung', review_comment: c });
  hist_(t.task_id, u.user_id, 'yeu_cau_bo_sung', who_(u) + ' yêu cầu bổ sung: ' + c);
  notifyMembers_(t.task_id, 'Yêu cầu bổ sung kết quả ' + t.task_id, '');
  const lc = leaderCreator_(t);
  if (lc && lc !== u.user_id && !assignees_(t.task_id).some(function (a) { return a.user_id === lc; })) notify_(lc, 'Hiệu trưởng yêu cầu bổ sung kết quả ' + t.task_id, t.task_id);
  return true;
}
function apiDecideExt_(u, r) {
  const t = ownTask_(u, r.id), x = Db.all('Extensions').filter(function (e) { return e.task_id === t.task_id && e.status === 'Chờ xử lý'; }).pop();
  if (!x) throw new AppError('Không có đề nghị gia hạn đang chờ', 'BAD');
  const at = now_();
  if (r.ok) {
    Db.update('Extensions', x._row, { status: 'Đồng ý', decided_by: u.user_id, decided_at: at });
    setTask_(t, { due_date: x.new_due, ext_pending: false });
    hist_(t.task_id, u.user_id, 'gia_han', 'Đồng ý gia hạn đến ' + x.new_due);
    notifyMembers_(t.task_id, 'Yêu cầu gia hạn ' + t.task_id + ' được đồng ý', '');
  } else {
    const note = str_(r.note, 1000, 'Ý kiến', true);
    Db.update('Extensions', x._row, { status: 'Từ chối', decided_by: u.user_id, decided_at: at, decision_note: note });
    setTask_(t, { ext_pending: false });
    hist_(t.task_id, u.user_id, 'tu_choi_gia_han', 'Từ chối gia hạn: ' + note);
    notifyMembers_(t.task_id, 'Yêu cầu gia hạn ' + t.task_id + ' bị từ chối', '');
  }
  return true;
}
function apiExtend_(u, r) {
  const t = ownTask_(u, r.id), d = date_(r.date, 'Thời hạn mới'), at = now_();
  if (d <= t.due_date) throw new AppError('Thời hạn mới phải sau thời hạn hiện tại', 'BAD');
  Db.all('Extensions').filter(function (e) { return e.task_id === t.task_id && e.status === 'Chờ xử lý'; }).forEach(function (e) {
    Db.update('Extensions', e._row, { status: 'Từ chối', decided_by: u.user_id, decided_at: at, decision_note: who_(u) + ' đã gia hạn trực tiếp' });
  });
  Db.append('Extensions', { ext_id: Db.nextId('Extensions', 'ext_id', 'E', 3), task_id: t.task_id, requested_by: u.user_id, old_due: t.due_date, new_due: d, reason: who_(u) + ' gia hạn trực tiếp', status: 'Gia hạn trực tiếp', decided_by: u.user_id, decided_at: at, requested_at: at });
  setTask_(t, { due_date: d, ext_pending: false });
  notifyMembers_(t.task_id, 'Thời hạn ' + t.task_id + ' đổi thành ' + d.split('-').reverse().join('/'), '');
  return true;
}

// ===================== NHIỆM VỤ: THÀNH VIÊN =====================
function apiAccept_(u, r) {
  const t = task_(r.id), a = member_(u, t.task_id);
  if (t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành', 'BAD');
  if (a.accepted_at) return true;
  Db.update('TaskAssignees', a._row, { accepted_at: now_() });
  if (t.status === 'Chưa tiếp nhận') setTask_(t, { status: 'Đang thực hiện' });
  hist_(t.task_id, u.user_id, 'tiep_nhan', u.full_name + ' xác nhận tiếp nhận');
  notifyBoss_(t, u.full_name + ' đã tiếp nhận ' + t.task_id, u.user_id);
  return true;
}
function acceptedMember_(u, t) {
  const a = member_(u, t.task_id);
  if (!a.accepted_at) throw new AppError('Hãy xác nhận tiếp nhận nhiệm vụ trước', 'BAD');
  if (t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành', 'BAD');
}
function apiProgress_(u, r) {
  const t = task_(r.id); acceptedMember_(u, t);
  const done = str_(r.done, 2000, 'Công việc đã thực hiện', true), res = str_(r.res, 2000, 'Kết quả đạt được', true), left = str_(r.left, 2000, 'Công việc còn lại');
  const fls = files_(r.files), at = now_();
  Db.append('ProgressReports', { report_id: Db.nextId('ProgressReports', 'report_id', 'P', 3), task_id: t.task_id, user_id: u.user_id, done: done, result: res, remaining: left, reported_at: at });
  saveTaskFiles_(t.task_id, 'tien_do', fls, u.user_id, at);
  notifyBoss_(t, u.full_name + ' cập nhật tiến độ ' + t.task_id, u.user_id);
  return true;
}
// Mọi thành viên đã tiếp nhận đều được nộp như nhau, kể cả khi đồng đội đã nộp hoặc khi Hiệu trưởng yêu cầu bổ sung.
function apiSubmit_(u, r) {
  const t = task_(r.id); acceptedMember_(u, t);
  if (t.status === 'Chờ Hiệu trưởng duyệt') throw new AppError('Kết quả đã được duyệt ở cấp tổ, đang chờ Hiệu trưởng duyệt cuối', 'BAD');
  const text = str_(r.text, 3000, 'Báo cáo hoàn thành', true), note = str_(r.note, 1000, 'Ghi chú'), fls = files_(r.files), at = now_();
  Db.append('Submissions', { sub_id: Db.nextId('Submissions', 'sub_id', 'S', 3), task_id: t.task_id, submitted_by: u.user_id, content: text, note: note, submitted_at: at, result: 'Chờ duyệt', reviewer_comment: '' });
  saveTaskFiles_(t.task_id, 'nop', fls, u.user_id, at);
  setTask_(t, { status: 'Chờ duyệt' });
  hist_(t.task_id, u.user_id, 'nop', u.full_name + ' nộp kết quả');
  notifyBoss_(t, u.full_name + ' đã nộp kết quả ' + t.task_id, u.user_id);
  return true;
}
function apiRequestExt_(u, r) {
  const t = task_(r.id); member_(u, t.task_id);
  if (['Đã hoàn thành', 'Chờ duyệt', 'Chờ Hiệu trưởng duyệt'].indexOf(t.status) >= 0) throw new AppError('Không thể xin gia hạn ở trạng thái hiện tại', 'BAD');
  if (Db.all('Extensions').some(function (e) { return e.task_id === t.task_id && e.status === 'Chờ xử lý'; })) throw new AppError('Đã có đề nghị gia hạn đang chờ xử lý', 'BAD');
  const to = date_(r.to, 'Thời hạn đề nghị'), why = str_(r.why, 1000, 'Lý do', true);
  if (to <= t.due_date) throw new AppError('Thời hạn mới phải sau thời hạn hiện tại', 'BAD');
  Db.append('Extensions', { ext_id: Db.nextId('Extensions', 'ext_id', 'E', 3), task_id: t.task_id, requested_by: u.user_id, old_due: t.due_date, new_due: to, reason: why, status: 'Chờ xử lý', requested_at: now_() });
  setTask_(t, { ext_pending: true });
  hist_(t.task_id, u.user_id, 'xin_gia_han', u.full_name + ' xin gia hạn đến ' + to.split('-').reverse().join('/'));
  notifyBoss_(t, u.full_name + ' xin gia hạn ' + t.task_id, u.user_id);
  return true;
}
// ===================== NHIỆM VỤ: NHÂN SỰ =====================
// Quyền CHỈ xét theo VAI TRÒ (cột app_role trong sheet Users: admin / leader / staff), KHÔNG xét chức vụ (position).
// Một vai trò có thể gồm nhiều chức vụ (leader: Phó hiệu trưởng, Tổ trưởng, Tổ phó chuyên môn…); chức vụ chỉ để hiển thị.
//  - admin (Hiệu trưởng): thêm/bớt bất kỳ ai, kể cả người do leader thêm (qua form "Sửa nhiệm vụ").
//  - leader đang được giao nhiệm vụ: thêm bất kỳ nhân sự nào đang hoạt động (trừ Hiệu trưởng),
//    và bớt người do leader thêm. KHÔNG bớt được người do Hiệu trưởng giao, không tự rút mình khỏi nhiệm vụ.
//  - staff: không thêm/bớt.
// Dòng cũ không ghi người thêm (added_by trống) được coi là do Hiệu trưởng giao.
function addedByAdmin_(a) {
  if (!a.added_by) return true;
  const x = userById_(a.added_by);
  return !x || x.app_role === 'admin';
}
function leaderManage_(u, t) {
  if (!isLeader_(u)) throw new AppError('Bạn không có quyền điều chỉnh nhân sự nhiệm vụ', 'FORBIDDEN');
  if (t.created_by !== u.user_id) member_(u, t.task_id);   // leader tạo nhiệm vụ hoặc leader được giao
  if (t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành', 'BAD');
}
function addMember_(u, t, x) {
  Db.append('TaskAssignees', { row_id: Db.nextId('TaskAssignees', 'row_id', 'A', 3), task_id: t.task_id, user_id: x.user_id, accepted_at: '', added_by: u.user_id, added_at: now_() });
  hist_(t.task_id, u.user_id, 'them_nguoi', who_(u) + ' thêm ' + x.full_name + ' vào nhiệm vụ');
  notify_(x.user_id, 'Bạn được thêm vào nhiệm vụ ' + t.task_id + ': ' + t.title, t.task_id);
  if (!isAdmin_(u)) notifyBoss_(t, u.full_name + ' thêm ' + x.full_name + ' vào ' + t.task_id, u.user_id);
}
function dropMember_(u, t, a) {
  Db.removeWhere('TaskAssignees', function (r) { return r.task_id === t.task_id && r.user_id === a.user_id; });
  const x = userById_(a.user_id), xn = x ? x.full_name : a.user_id;
  hist_(t.task_id, u.user_id, 'bot_nguoi', who_(u) + ' đưa ' + xn + ' ra khỏi nhiệm vụ');
  notify_(a.user_id, 'Bạn không còn tham gia nhiệm vụ ' + t.task_id + ': ' + t.title, t.task_id);
  if (!isAdmin_(u)) notifyBoss_(t, u.full_name + ' đưa ' + xn + ' ra khỏi ' + t.task_id, u.user_id);
}
function apiAddAssignee_(u, r) {
  const t = task_(String(r.id));
  if (isAdmin_(u)) { if (t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành', 'BAD'); }
  else leaderManage_(u, t);
  const x = userById_(String(r.userId));
  if (!x || !yes_(x.active) || x.app_role === 'admin') throw new AppError('Người được thêm không hợp lệ', 'BAD');
  if (assignees_(t.task_id).some(function (a) { return a.user_id === x.user_id; })) throw new AppError('Người này đã có trong nhiệm vụ', 'BAD');
  addMember_(u, t, x);
  return true;
}
function apiRemoveAssignee_(u, r) {
  const t = task_(String(r.id));
  if (isAdmin_(u)) { if (t.status === 'Đã hoàn thành') throw new AppError('Nhiệm vụ đã hoàn thành', 'BAD'); }
  else leaderManage_(u, t);
  const all = assignees_(t.task_id), a = all.find(function (x) { return x.user_id === String(r.userId); });
  if (!a) throw new AppError('Người này không có trong nhiệm vụ', 'BAD');
  if (!isAdmin_(u)) {
    if (a.user_id === u.user_id && t.created_by !== u.user_id) throw new AppError('Bạn không thể tự rút khỏi nhiệm vụ. Hãy liên hệ Hiệu trưởng.', 'FORBIDDEN');
    if (addedByAdmin_(a)) throw new AppError('Không thể bớt người do Hiệu trưởng phân công', 'FORBIDDEN');
  }
  if (all.length <= 1) throw new AppError('Nhiệm vụ phải có ít nhất một người thực hiện', 'BAD');
  dropMember_(u, t, a);
  return true;
}
function apiSendMsg_(u, r) {
  const t = access_(u, String(r.id)), text = str_(r.text, 2000, 'Tin nhắn', true);
  Db.append('Messages', { msg_id: Db.nextId('Messages', 'msg_id', 'M', 4), task_id: t.task_id, sender_id: u.user_id, text: text, sent_at: now_() });
  const isMember = assignees_(t.task_id).some(function (a) { return a.user_id === u.user_id; });
  if (isAdmin_(u) || (t.created_by === u.user_id && !isMember)) {
    notifyMembers_(t.task_id, 'Tin nhắn mới về ' + t.task_id, u.user_id);
    const lc = leaderCreator_(t);
    if (lc && lc !== u.user_id && !assignees_(t.task_id).some(function (a) { return a.user_id === lc; })) notify_(lc, 'Tin nhắn mới về ' + t.task_id, t.task_id);
  } else {
    notifyBoss_(t, 'Tin nhắn mới về ' + t.task_id + ' từ ' + u.full_name, u.user_id);
  }
  return true;
}
function apiDownloadTaskFile_(u, r) {
  const f = Db.all('TaskFiles').find(function (x) { return x.file_id === String(r.fileId); });
  if (!f) throw new AppError('Không tìm thấy tệp', 'NOTFOUND');
  access_(u, f.task_id);
  const b = b64_(f.drive_file_id);
  return { name: f.name, mime: b.mime, data: b.data };
}
