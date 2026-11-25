/* ===== BẢNG TIN: thông báo chung do văn thư đăng, hiện ở Tổng quan của mọi cấp, tự xóa sau 30 ngày =====
   Dữ liệu ANN lấy từ bootstrap (máy chủ đã lọc thông báo hết hạn). S.annf: đang mở khung soạn; S.annx: thông báo đang mở rộng. Danh sách dài hơn 5 thông báo thì cuộn trong khung (fitLists trong app.js). */
let ANN=[];
function annItem(a){const open=S.annx?.has(a.id),long=a.c.length>220||a.c.split('\n').length>3,del=isA()||(isSec()&&a.byId==myId());
 return `<article class="annit"><div class="annh"><b>${esc(a.t)}</b>${a.d==TD?'<span class="bd b">Mới</span>':''}<span style="flex:1"></span>${del?`<button class="lnk r" data-a="anndel" data-id="${esc(a.id)}">Xóa</button>`:''}</div>
<div class="annc${long&&!open?' clamp3':''}">${esc(a.c)}</div>${long?`<button class="lnk" data-a="annmore" data-id="${esc(a.id)}">${open?'Thu gọn':'Xem thêm'}</button>`:''}
<div class="sub" style="margin-top:6px">${esc(a.by||'Văn thư')} · ${fd(a.d)} · tự xóa sau ${a.left} ngày</div></article>`}
function annBoard(){const sec=isSec(),L=ANN.filter(a=>a.left>0);
 const form=sec&&S.annf?`<form class="annf" data-f="ann"><input name="title" id="anntitle" maxlength="150" placeholder="Tiêu đề thông báo" required>
<textarea name="content" rows="4" maxlength="3000" placeholder="Nội dung thông báo" required></textarea>
<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn t">Đăng và gửi cho mọi người</button><button type="button" class="btn" data-a="annx">Hủy</button><span class="sub">Thông báo gửi đến toàn trường và tự xóa sau 30 ngày.</span></div></form>`:'';
 return `<section class="card ann"><div class="ovh"><h2>Bảng tin</h2><span style="display:flex;gap:8px;align-items:center">${L.length>OV_MAX?`<button class="btn" data-a="annall" style="padding:4px 10px;font-size:12px;color:var(--bt)">${S.anna?'Thu gọn':'Xem tất cả ('+L.length+') ›'}</button>`:''}${sec&&!S.annf?'<button class="btn t" data-a="annnew" style="padding:6px 12px;font-size:13px">+ Tạo thông báo</button>':(L.length>OV_MAX?'':'<span class="sub">Thông báo chung của nhà trường</span>')}</span></div>
${form}${L.length?`<div class="ovlist${S.anna?' full':''}">${L.map(annItem).join('')}</div>`:(S.annf?'':'<p class="sub" style="margin:8px 0 0">Chưa có thông báo nào.</p>')}</section>`}
function annClick(a,b){
 if(a=='annnew'){S.annf=true;draw();setTimeout(()=>document.getElementById('anntitle')?.focus(),0);return true}
 if(a=='annx'){S.annf=false;draw();return true}
 if(a=='annall'){S.anna=!S.anna;draw();return true}
 if(a=='annmore'){S.annx=S.annx||new Set();const id=b.dataset.id;S.annx.has(id)?S.annx.delete(id):S.annx.add(id);draw();return true}
 if(a=='anndel'){const x=ANN.find(z=>z.id==b.dataset.id);if(x&&confirm(`Xóa thông báo “${x.t}” khỏi Bảng tin?\n\nThông báo cũng bị gỡ khỏi mục Thông báo của mọi người.`))act('annDelete',{id:x.id},'Đã xóa thông báo');return true}
 return false}
function annSubmit(k,F){if(k!='ann')return false;const t=(F.title||'').trim(),c=(F.content||'').trim();
 if(!t||!c){toast('Hãy nhập tiêu đề và nội dung');return true}
 act('annCreate',{title:t,content:c},null,r=>{S.annf=false;toast(`Đã đăng thông báo và gửi đến ${r.sent} người.`);draw()});return true}
