/**
 * app.js – GIAO DIỆN VÀ XỬ LÝ SỰ KIỆN
 * Thứ tự nạp (xem index.html): config.js → api.js → app.js
 *  - Dữ liệu lấy từ backend qua API.call(...) rồi đưa vào các biến T (nhiệm vụ), D (văn bản), N (thông báo), PPL (nhân sự), TAGS.
 *  - Các hàm vẽ giao diện (aOv, sOv, dtl, modal, draw...) đọc các biến này và dựng HTML.
 *  - Mọi thao tác ghi dữ liệu đi qua act(...) → API.call → backend kiểm tra quyền → tải lại dữ liệu → vẽ lại.
 */
let ME='',TD='',TAGS=[],T=[],D=[],N=[],PPL=[],NS=[],SUG=[],AGS=[],TF={},AIOK=0,BV='',AIPAR=3;const FV='16';
const PR={a:null,s:null,l:null};   // hồ sơ người đang đăng nhập (dùng chung cho 3 vai trò)
const $=s=>document.querySelector(s),fd=i=>i.split('-').reverse().join('/'),ini=n=>n.split(' ').slice(-2).map(w=>w[0]).join('');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TO=['Ban giám hiệu','Tổ GDTC – Nghệ thuật','Tổ KHTN – Công nghệ','Tổ Ngữ văn – GDCD','Tổ Sử – Địa','Tổ Tiếng Anh','Tổ Toán – Tin','Tổ Văn phòng'];
const ST=['Chưa tiếp nhận','Đang thực hiện','Chờ duyệt','Chờ Hiệu trưởng duyệt','Yêu cầu bổ sung','Đã hoàn thành'];
const SC={'Chưa tiếp nhận':'g','Đang thực hiện':'b','Chờ duyệt':'a','Chờ Hiệu trưởng duyệt':'t','Yêu cầu bổ sung':'p','Đã hoàn thành':'ok'};
const POS=['Hiệu trưởng','Phó hiệu trưởng','Tổ trưởng chuyên môn','Tổ phó chuyên môn','Giáo viên','Nhân viên'],CS=['Trường chính','Phân hiệu'],PRI=['Cao','Trung bình','Thấp'];
const ROLE={admin:'Toàn quyền: quản lý nhân sự, mọi nhiệm vụ, duyệt cuối, xóa văn bản',leader:'Tạo và giám sát nhiệm vụ do mình tạo, duyệt cấp 1, tải và phân loại văn bản, nhận đề xuất AI',staff:'Thực hiện nhiệm vụ được giao, tải văn bản lên chờ phân loại',secretary:'Văn thư: quyền của staff, cộng tiếp nhận hồ sơ công văn (Sổ công văn đến), thêm/sửa/xóa tệp thành phần'};
const F0=()=>({q:'',st:'',cs:'',to:'',who:'',pri:'',by:''});
const S={role:'s',page:'ov',tid:null,m:null,tab:'Tất cả',f:F0(),nf:{q:'',r:'',t:'',c:'',on:'',role:''},nid:null,pick:[],dp:[],rf:{a:'',b:'',who:'',to:'',cs:'',st:''},err:'',ef:[],ea:[],kf:{q:'',k:'',ag:''},edit:null,sug:null,sel:{}};
const rk=()=>S.role=='a'?'a':'s',nl=r=>N.filter(n=>n.r==r&&(r=='a'||!n.id||/^TB-/.test(n.id)||!!find(n.id)));
// Vai trò: a = admin (Hiệu trưởng), l = leader, s = staff. mgr: được tạo nhiệm vụ, tải và phân loại văn bản, nhận đề xuất AI.
const isA=()=>S.role=='a',isL=()=>S.role=='l',mgr=()=>isA()||isL(),myId=()=>PR[S.role]?.id;
// owned: được duyệt/gia hạn/sửa/xóa nhiệm vụ (Hiệu trưởng: mọi nhiệm vụ; leader: nhiệm vụ do mình tạo)
const owned=t=>isA()||(isL()&&t.byId==myId()),created=()=>T.filter(t=>t.byId==myId());
const needRev=t=>isA()?['Chờ duyệt','Chờ Hiệu trưởng duyệt'].includes(t.st):t.st=='Chờ duyệt'&&t.byId==myId();
const prb=p=>`<span class="bd ${p=='Cao'?'r':p=='Trung bình'?'a':'g'}">${esc(p)}</span>`;
const nextId=()=>'NV-0'+(Math.max(0,...T.map(t=>+t.id.slice(3)))+1);
const od=t=>t.st!='Đã hoàn thành'&&t.due<TD,find=id=>T.find(t=>t.id==id),mine=()=>T.filter(t=>t.as.includes(ME));
const soon=t=>t.st!='Đã hoàn thành'&&t.due>=TD&&(new Date(t.due)-new Date(TD))/864e5<=3;
const bds=t=>`<span class="bd ${SC[t.st]}">${t.st}</span>`+(od(t)?'<span class="bd r">Quá hạn</span>':'')+(t.ext?'<span class="bd t">Chờ gia hạn</span>':'');
const flt=(L,f)=>L.filter(t=>(!f.q||(t.id+t.title+t.as.join()+(t.by||'')).toLowerCase().includes(f.q.toLowerCase()))&&(!f.st||(f.st=='Quá hạn'?od(t):f.st=='Yêu cầu gia hạn'?t.ext:f.st=='Sắp đến hạn'?soon(t):f.st=='Cần duyệt'?needRev(t):t.st==f.st))&&(!f.cs||t.cs==f.cs)&&(!f.to||t.to==f.to)&&(!f.who||t.as.includes(f.who))&&(!f.pri||t.pri==f.pri)&&(!f.by||t.by==f.by));
const opt=(a,v,all)=>(all?`<option value="">${all}</option>`:'')+a.map(x=>`<option ${x==v?'selected':''}>${esc(x)}</option>`).join('');
const stat=(c,n,l,s,a)=>`<button class="card st" data-a="${a}" style="font:inherit;color:inherit"><div><b>${n}</b><div>${l}</div><div class="sub">${s}</div></div><i class="bd ${c}">${n}</i></button>`;
const pc=(d,n)=>`<div class="sub">${esc(d)} · ${n[0]}/${n[1]} hoàn thành</div><div class="bar"><i style="width:${n[1]?n[0]/n[1]*100:0}%"></i></div>`;
const cnt=(L,k,v)=>[L.filter(t=>t[k]==v&&t.st=='Đã hoàn thành').length,L.filter(t=>t[k]==v).length];
const prog=L=>`<h2>Tiến độ theo tổ</h2><div style="height:8px"></div>${TO.map(x=>pc(x,cnt(L,'to',x))).join('')}<h3>Theo cơ sở</h3>${['Trường chính','Phân hiệu'].map(x=>pc(x,cnt(L,'cs',x))).join('')}`;
// Danh sách nhiệm vụ: tên (mã, trạng thái), người tạo, người thực hiện, cơ sở, mức ưu tiên, hạn
const RG='grid-template-columns:minmax(220px,2.4fr) minmax(130px,1.1fr) minmax(150px,1.3fr) 110px 110px 100px 20px;min-width:960px';
const rows=L=>`<div class="sc"><div class="tr h" style="${RG}"><span>NHIỆM VỤ</span><span>NGƯỜI TẠO</span><span>NGƯỜI THỰC HIỆN</span><span>CƠ SỞ</span><span>ƯU TIÊN</span><span>HẠN</span><span></span></div>${L.map(t=>`<div class="tr" style="${RG}" tabindex="0" data-a="open" data-id="${t.id}"><div><span class="id">${t.id}</span><div class="tt">${esc(t.title)}</div><div>${bds(t)}</div></div><div>${esc(t.by||'')}${t.byP?`<div class="sub">${esc(t.byP)}</div>`:''}</div><div>${t.as.map(a=>`<div style="display:flex;gap:6px;align-items:center;margin:2px 0"><span class="av" style="width:24px;height:24px;font-size:9px">${ini(a)}</span>${esc(a)}</div>`).join('')}</div><div>${esc(t.cs)}</div><div>${prb(t.pri)}</div><div class="${od(t)?'late':''}">${fd(t.due)}</div><span>›</span></div>`).join('')||'<p class="sub" style="padding:20px">Chưa có nhiệm vụ phù hợp bộ lọc. Hãy thử bỏ bớt điều kiện lọc.</p>'}</div>`;
const nots=(r,k)=>nl(r).slice(0,k||99).map(n=>`<div class="nt ${n.n?'':'rd'}" data-a="${n.id?(/^TB-/.test(n.id)?'go':'open'):''}" data-p="ov" data-id="${n.id}" style="cursor:pointer"><div style="flex:1"><b>${esc(n.t)}</b><div class="sub">${n.id?n.id+' · ':''}${n.at}</div></div></div>`).join('')||'<p class="sub">Chưa có thông báo.</p>';
// Thứ tự: Tổng quan, Tạo nhiệm vụ, Đề xuất AI, Giám sát nhiệm vụ / Nhiệm vụ của tôi, Tải công văn, Danh sách công văn, Tải văn bản, Kho văn bản, Thống kê, Nhân sự, Cài đặt, Thông báo
// Menu: mục lớn (Nhiệm vụ, Công văn, Văn bản) bấm để mở/đóng danh sách mục nhỏ; nhóm chỉ còn một mục thì hiện như mục thường.
const NAVG={nv:'Nhiệm vụ',cv:'Công văn',vb:'Văn bản'};
function navItems(){
 if(isA())return [['ov','Tổng quan'],['g','nv',[['cr','Tạo nhiệm vụ'],['ai','Đề xuất nhiệm vụ từ AI'],['mo','Giám sát nhiệm vụ']]],['g','cv',[['tn','Tải công văn'],['so','Danh sách công văn']]],['g','vb',[['up','Tải văn bản'],['dc','Kho văn bản']]],['rp','Thống kê'],['ns','Nhân sự'],['cfg','Cài đặt'],['nt','Thông báo']];
 if(isL())return [['ov','Tổng quan'],['g','nv',[['cr','Tạo nhiệm vụ'],['ai','Đề xuất nhiệm vụ từ AI'],['gm','Giám sát nhiệm vụ'],['mo','Nhiệm vụ của tôi']]],...(rcvMe()?[['g','cv',[['so','Danh sách công văn'],['hm','Công văn tôi phụ trách']]]]:[]),['g','vb',[['up','Tải văn bản'],['dc','Kho văn bản']]],['nt','Thông báo']];
 if(isSec())return [['ov','Tổng quan'],['mo','Nhiệm vụ'],['g','cv',[['tn','Tải công văn'],['so','Danh sách công văn']]],['dc','Kho văn bản'],['nt','Thông báo']];
 return [['ov','Tổng quan'],['mo','Nhiệm vụ'],['dc','Kho văn bản'],['nt','Thông báo']]}
const navOpen=(g,kids)=>S.navo&&g in S.navo?S.navo[g]:kids.some(([k])=>k==S.page);
function nav(){const a=isA(),cur=S.page;const unread=nl(rk()).filter(n=>n.n).length,pend=D.filter(d=>!d.ok&&!d.hs&&d.cl).length,dr=hsDraft().length;
 const badge=k=>`${k=='nt'&&unread?'<span class="dot"></span>':''}${k=='mo'&&!a?`<em>${mine().length}</em>`:''}${k=='mo'&&a?`<em>${T.length}</em>`:''}${k=='gm'?`<em>${created().length}</em>`:''}${k=='ns'?`<em>${NS.length}</em>`:''}${k=='ai'&&SUG.length?`<em>${SUG.length}</em>`:''}${k=='up'&&pend?`<em>${pend}</em>`:''}${k=='so'?`<em>${HS.length}</em>`:''}${k=='hm'?`<em>${HS.filter(h=>h.ld==myId()).length}</em>`:''}${k=='tn'&&dr?`<em>${dr}</em>`:''}`;
 const need=k=>(k=='ai'&&SUG.length)||(k=='up'&&pend)||(k=='tn'&&dr);   // mục nhỏ đang có việc chờ: nhóm đóng thì hiện chấm xanh
 const item=(k,l,sub)=>`<button class="nv${sub?' nvc':''} ${cur==k?'on':''}" data-a="go" data-p="${k}">${l}${badge(k)}</button>`;
 return navItems().map(x=>{if(x[0]!='g')return item(x[0],x[1]);const [,g,kids]=x;if(kids.length==1)return item(kids[0][0],kids[0][1]);
  const open=navOpen(g,kids),inG=kids.some(([k])=>k==cur);
  return `<div class="nvg${open?' open':''}"><button class="nv nvh${inG?' in':''}" data-a="navg" data-g="${g}" aria-expanded="${open}">${NAVG[g]}${!open&&kids.some(([k])=>need(k))?'<span class="dot"></span>':''}<span class="car" aria-hidden="true">▾</span></button>${open?`<div class="nvs">${kids.map(([k,l])=>item(k,l,1)).join('')}</div>`:''}</div>`}).join('')}
/* ---------- ADMIN ---------- */
/* aOv: xem phần TỔNG QUAN bên dưới */
function paintPick(){const s=$('#sg'),c=$('#chips');if(!s)return;c.innerHTML=S.pick.map(n=>`<span class="chip">${esc(n)}<button type="button" data-a="unpick" data-v="${esc(n)}" aria-label="Bỏ ${esc(n)}">✕</button></span>`).join('');
const q=($('#ps').value||'').toLowerCase(),f=$('#cf');const tof=f.to.value,cs=f.cs.value,k=f.kind.value;
const r=PPL.filter(p=>!S.pick.includes(p.n)&&p.n.toLowerCase().includes(q)&&(!tof||p.t==tof)&&(!cs||p.c==cs)&&(!k||p.r==k));
s.innerHTML=r.map(p=>`<div data-a="pick" data-v="${esc(p.n)}"><b>${esc(p.n)}</b> <span class="sub">${p.r} · ${p.t} · ${p.c}</span></div>`).join('')||'<div class="sub">Không tìm thấy nhân sự phù hợp.</div>'}
function paintEa(){const c=$('#eac'),s=$('#esg');if(!c)return;const done=find(S.tid)?.st=='Đã hoàn thành';
// Leader sửa nhiệm vụ mình tạo: không bớt được người do Hiệu trưởng phân công (🔒)
c.innerHTML=S.ea.map(x=>`<span class="chip">${esc(x.n)}${x.by=='l'?` <span class="sub" style="font-weight:400">· ${esc(x.byN||'Leader')} thêm</span>`:x.by=='new'?' <span class="sub" style="font-weight:400">· mới</span>':isA()?'':' <span class="sub" style="font-weight:400">· Hiệu trưởng giao</span>'}${done?'':!isA()&&x.by=='a'?' <span title="Do Hiệu trưởng phân công">🔒</span>':`<button type="button" data-a="eunpick" data-v="${esc(x.id)}" aria-label="Bớt ${esc(x.n)}">✕</button>`}</span>`).join('')||'<span class="sub">Chưa có người thực hiện</span>';
if(!s)return;const q=nrm($('#es').value||'').trim();if(!q){s.innerHTML='';return}
const r=PPL.filter(p=>!S.ea.some(x=>x.id==p.id)&&nrm(p.n+' '+p.t+' '+p.r+' '+p.c).includes(q)).slice(0,30);
s.innerHTML=r.map(p=>`<div data-a="epick" data-v="${esc(p.id)}"><b>${esc(p.n)}</b> <span class="sub">${esc(p.r)} · ${esc(p.t)} · ${esc(p.c)}</span></div>`).join('')||'<div class="sub">Không tìm thấy nhân sự phù hợp.</div>'}
const docPick=()=>`<input id="ds" type="search" placeholder="Tìm văn bản trong kho theo mã, tên, số ký hiệu…" autocomplete="off" style="width:100%"><div id="dchips"></div><div id="dsg" class="sg"></div>`;
function paintDocs(){const s=$('#dsg'),c=$('#dchips');if(!s||!c)return;const nm=id=>D.find(d=>d.id==id)?.n||'';
c.innerHTML=S.dp.map(id=>`<span class="chip">${esc(id)} · ${esc(nm(id))}<button type="button" data-a="dunpick" data-v="${esc(id)}" aria-label="Bỏ ${esc(id)}">✕</button></span>`).join('');
const q=nrm($('#ds').value||'').trim();
const r=D.filter(d=>d.ok&&!S.dp.includes(d.id)&&(!q||nrm([d.id,d.n,d.no,d.sm].join(' ')).includes(q))).slice(0,8);
s.innerHTML=r.map(d=>`<div data-a="dpick" data-v="${esc(d.id)}"><b>${esc(d.id)}</b> ${esc(d.n)} <span class="sub">${d.k?esc(d.k)+' · ':''}${d.ag?esc(AGN(d.ag)):''}</span></div>`).join('')||'<div class="sub">Kho chưa có văn bản phù hợp.</div>'}
function taskForm(o){return `<form class="card fm" id="cf" data-f="${o.f}" style="max-width:760px">${o.top||''}<label>Tên nhiệm vụ</label><input name="title" style="width:100%" value="${esc(o.title||'')}" required>
<label>Nội dung chi tiết</label><textarea name="desc">${esc(o.desc||'')}</textarea><label>Tài liệu liên quan</label><input type="file" name="fl" multiple>
<div class="sub" style="margin:10px 0 4px">Hoặc đính kèm văn bản có sẵn trong Kho văn bản:</div>${docPick()}
<div class="row"><div><label>Đơn vị</label><select name="cs"><option value="">Tất cả</option><option>Trường chính</option><option>Phân hiệu</option></select></div><div><label>Loại đối tượng</label><select name="kind"><option value="">Tất cả</option><option>Phó hiệu trưởng</option><option>Tổ trưởng chuyên môn</option><option>Tổ phó chuyên môn</option><option>Giáo viên</option><option>Nhân viên</option></select></div><div><label>Tổ chuyên môn</label><select name="to">${opt(TO,'','Tất cả')}</select></div></div>
<div class="row"><div><label>Mức ưu tiên</label><select name="pri"><option>Thấp</option><option selected>Trung bình</option><option>Cao</option></select></div><div><label>Thời hạn hoàn thành</label><input type="date" name="due" min="${TD}" value="${esc(o.due||'')}" required>${o.dueNote||''}</div></div>
<label>Người được giao</label><input id="ps" type="search" placeholder="Tìm tên nhân sự trong danh mục…" autocomplete="off"><div id="chips"></div><div id="sg" class="sg"></div>
<div class="err">${esc(S.err)}</div><button class="btn t" style="margin-top:14px">${o.btn}</button>${o.extra||''}</form>`}
function aCr(){return `<h1>Giao nhiệm vụ</h1>${taskForm({f:'create',btn:'Giao nhiệm vụ'})}`}
// Giám sát tiến độ: Hiệu trưởng xem mọi nhiệm vụ; leader xem nhiệm vụ do mình tạo
function monitor(L,h,sub){const f=S.f,R=flt(L,f),bys=[...new Set(L.map(t=>t.by).filter(Boolean))].sort();return `<div class="hd"><div><h1>${h}</h1><div class="sub">${sub}</div></div>${mgr()?'<button class="btn p" data-a="go" data-p="cr">+ Tạo nhiệm vụ</button>':''}</div>
<div class="fl" data-f2><input data-k="q" placeholder="Tìm theo mã, tên, người tạo, người thực hiện" value="${esc(f.q)}" style="min-width:260px"><select data-k="st">${opt([...ST,'Cần duyệt','Quá hạn','Yêu cầu gia hạn'],f.st,'Mọi trạng thái')}</select><select data-k="pri">${opt(PRI,f.pri,'Mọi mức ưu tiên')}</select><select data-k="cs">${opt(CS,f.cs,'Mọi cơ sở')}</select><select data-k="to">${opt(TO,f.to,'Mọi tổ')}</select><select data-k="who">${opt(PPL.map(p=>p.n),f.who,'Mọi người thực hiện')}</select>${isA()?`<select data-k="by">${opt(bys,f.by,'Mọi người tạo')}</select>`:''}</div>
<div class="sub" style="margin:0 0 8px">${R.length==L.length?L.length+' nhiệm vụ':R.length+' / '+L.length+' nhiệm vụ'}</div><div class="card">${rows(R)}</div>`}
const aMo=()=>monitor(T,'Giám sát nhiệm vụ','Toàn bộ nhiệm vụ trong trường. Theo dõi trạng thái và xử lý đề nghị từ nhân viên.');
const lMo=()=>monitor(created(),'Giám sát nhiệm vụ','Các nhiệm vụ do bạn tạo. Bạn duyệt kết quả, sau đó Hiệu trưởng duyệt cuối mới được tính là hoàn thành.');
/* ---------- VĂN BẢN ---------- */
const AGN=c=>AGS.find(a=>a.c==c)?.n||'';
const nrm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/[-_.\/]+/g,' ');
const kfl=L=>{const f=S.kf,q=nrm(f.q).trim();return L.filter(d=>(!q||nrm(d.id+' '+d.n+' '+d.no+' '+d.sm).includes(q))&&(!f.k||d.k==f.k)&&(!f.ag||d.ag==f.ag))};
const RUN=new Set(),KICK=new Set(),AIW=[];let aiN=0;   // AIW: tệp chờ đến lượt; aiN: số tệp AI đang đọc
const upForm=adm=>`<form class="card fm" data-f="doc" style="margin-bottom:14px"><input type="file" name="fl" required>${adm&&mgr()?`<label class="chk"><input type="checkbox" name="sug" value="1"> Nhận đề xuất nhiệm vụ từ AI cho văn bản tải lên</label>`:''} <button class="btn t">Tải lên</button><div class="sub" style="margin-top:8px">${adm?(AIOK?'Sau khi tải lên, AI đọc văn bản và gợi ý phân loại để bạn xác nhận. ':'AI chưa được bật nên bạn phân loại thủ công. '):'Văn bản bạn tải lên sẽ chờ được xác nhận phân loại rồi mới vào kho. '}Hệ thống chặn văn bản trùng tên và dung lượng.</div><div class="err">${esc(S.err)}</div></form>`;
const tagCard=()=>`<div class="card" style="margin-bottom:14px"><h2>Thẻ phân loại theo loại văn bản</h2><div class="sub" style="margin-bottom:8px">Thêm, đổi tên hoặc xóa thẻ. AI chỉ chọn trong các thẻ này. Đổi tên sẽ cập nhật cho mọi văn bản đang dùng thẻ đó.</div>${TAGS.map(g=>`<span class="chip">${esc(g)}<button data-a="tren" data-v="${esc(g)}" aria-label="Đổi tên ${esc(g)}">✎</button><button data-a="tdel" data-v="${esc(g)}" aria-label="Xóa ${esc(g)}">✕</button></span>`).join('')}<form data-f="tag" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><input name="g" placeholder="Tên thẻ mới" required><button class="btn o">Thêm thẻ</button></form></div>
<div class="card" style="margin-bottom:14px"><h2>Thẻ phân loại theo cơ quan ban hành</h2><div class="sub" style="margin-bottom:8px">Thêm cơ quan mới khi cần (hệ thống tự tạo thư mục tương ứng trong Drive). Đổi tên chỉ đổi tên hiển thị. Chỉ xóa được cơ quan chưa có văn bản nào.</div>${AGS.map(g=>`<span class="chip">${esc(g.n)}<button data-a="aren" data-v="${g.c}" aria-label="Đổi tên ${esc(g.n)}">✎</button><button data-a="adel" data-v="${g.c}" aria-label="Xóa ${esc(g.n)}">✕</button></span>`).join('')}<form data-f="agency" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><input name="g" placeholder="Tên cơ quan mới" required style="min-width:260px"><button class="btn o">Thêm cơ quan</button></form></div>`;
const svp=(k,c)=>{const g=AGS.find(x=>x.c==c);return k&&g?`Sẽ lưu vào: Drive › <b>${esc(g.f)}</b> › <b>${esc(TF[k]||k)}</b>`:'Hãy chọn loại văn bản và cơ quan ban hành để đưa văn bản vào kho.'};
const UPG='95px minmax(150px,1.3fr) 90px minmax(140px,1fr) minmax(170px,1.2fr) 70px 200px';
function upRow(d){const a=d.ai||{},r=a.r,run=RUN.has(d.id)||a.st=='reading'||a.st=='queued',sel=S.sel[d.id]||{k:r?.k||'',ag:r?.ag||''};
 const cf=r?`<span class="bd ${r.conf>=80?'ok':r.conf>=60?'a':'r'}">${r.conf}%</span>`:'<span class="sub">—</span>';
 let l1;if(r)l1=[r.num&&`<b>${esc(r.num)}</b>`,r.date&&fd(r.date),r.sum&&esc(r.sum),'tải bởi '+esc(d.by)].filter(Boolean).join(' · ');
 else l1=`Tải bởi ${esc(d.by)} · `+(run?'<span class="aitag">✦ AI đang đọc văn bản…</span>':a.st=='failed'?`<span style="color:#d23b3b">AI không đọc được: ${esc(a.err||'lỗi không rõ')}</span>`:a.st=='skipped'?esc(a.err||'AI không đọc được tệp này'):AIOK?'chưa có gợi ý AI, bạn phân loại thủ công':'AI đang tắt, bạn phân loại thủ công');
 return `<div class="upw"><div class="tr" style="grid-template-columns:${UPG};min-width:1000px;cursor:default;border-top:0"><b style="color:var(--bt)">${d.id}</b><span>${esc(d.n)}<div class="sub"><button class="btn" data-a="ddl" data-id="${d.id}" style="padding:2px 8px;font-size:12px">⬇ Tải</button></div></span><span>${fd(d.d)}</span>
<select data-sel="k" data-id="${d.id}" aria-label="Loại văn bản"><option value="">Chọn loại văn bản</option>${TAGS.map(g=>`<option ${g==sel.k?'selected':''}>${esc(g)}</option>`).join('')}</select>
<select data-sel="ag" data-id="${d.id}" aria-label="Cơ quan ban hành"><option value="">Chọn cơ quan ban hành</option>${AGS.map(x=>`<option value="${x.c}" ${x.c==sel.ag?'selected':''}>${esc(x.n)}</option>`).join('')}</select>${cf}
<span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn t" data-a="cfm" data-id="${d.id}" ${run?'disabled':''}>Lưu và đồng ý</button>${AIOK&&!run&&a.st!='ready'?`<button class="btn" data-a="runai" data-id="${d.id}">Chạy AI</button>`:''}${isA()?`<button class="btn" data-a="ddel" data-id="${d.id}" style="color:#d23b3b" aria-label="Xóa ${d.id}">Xóa</button>`:''}</span></div>
<div class="upd"><div>${l1}</div>${r?.q?`<div class="sub"><i>“${esc(r.q)}”</i></div>`:''}<div id="sv-${d.id}">${svp(sel.k,sel.ag)}</div>${d.sg&&r?.nt?`<div class="sub">✦ AI tìm thấy ${r.nt} việc cần làm. Sau khi bạn đồng ý, các việc này xuất hiện ở mục “Đề xuất nhiệm vụ từ AI”.</div>`:''}${!d.sg&&r?'<div class="sub">Không nhận đề xuất nhiệm vụ cho văn bản này.</div>':''}${d.sg&&r&&!r.nt&&!r.mat?`<div class="sub">✦ AI không thấy việc nào nhà trường cần làm${r.tn?': '+esc(r.tn):' (văn bản chỉ để biết)'}. Bạn vẫn có thể tự giao việc ở mục Tạo nhiệm vụ.</div>`:''}${r?.mat?'<div style="color:#d23b3b">⚠ Văn bản Mật: AI không gợi ý nhiệm vụ. Không nên tải văn bản mật lên hệ thống.</div>':''}</div></div>`}
const verBar=()=>BV?`<div class="sub" style="margin:-6px 0 10px">Giao diện v${FV} · Máy chủ ${esc(BV)}</div>`:`<div class="card" style="background:#fdecec;border-color:#d23b3b;margin-bottom:12px"><b style="color:#d23b3b">Máy chủ (Apps Script) đang chạy bản CŨ, chưa có tính năng AI.</b><div class="sub">Hãy dán lại các file .gs, rồi Deploy → Manage deployments → bút chì → New version → Deploy. Nếu bạn tạo “New deployment” thì địa chỉ /exec đổi, phải sửa API_URL trong config.js.</div></div>`;
function aUp(){const P=D.filter(d=>!d.ok&&!d.hs&&d.cl);
return `<h1>Tải văn bản</h1>${verBar()}<p class="sub">Tải văn bản mới lên. AI (nếu bật) đọc và gợi ý phân loại; nếu không bạn tự chọn. <b>Văn bản chỉ vào Kho văn bản sau khi bạn chọn loại văn bản, cơ quan ban hành và bấm “Lưu và đồng ý”.</b></p>${upForm(1)}
<div class="card sc" style="margin-bottom:14px"><h2>Chờ xác nhận phân loại (${P.length})</h2><div class="sub" style="margin-bottom:8px">Chỉ gồm văn bản bạn tải lên${isA()?' và văn bản nhân viên, văn thư tải lên':''}. Muốn sửa gợi ý của AI, đổi lựa chọn trong ô rồi bấm “Lưu và đồng ý”.</div><div class="tr h" style="grid-template-columns:${UPG};min-width:1000px"><span>MÃ VĂN BẢN</span><span>TÊN TỆP</span><span>NGÀY TẢI</span><span>LOẠI${AIOK?' (AI GỢI Ý)':''}</span><span>CƠ QUAN${AIOK?' (AI GỢI Ý)':''}</span><span>TIN CẬY</span><span>THAO TÁC</span></div>${P.map(upRow).join('')||'<p class="sub" style="padding:20px">Không có văn bản nào đang chờ phân loại.</p>'}</div><p class="sub">${isA()?'Thẻ loại văn bản và cơ quan ban hành nay quản lý ở mục <button class="btn" data-a="go" data-p="cfg" style="padding:2px 8px;font-size:12px">Cài đặt</button>. Tệp của hồ sơ công văn được xác nhận ở mục Sổ công văn đến.':'Thẻ phân loại và cơ quan ban hành do Hiệu trưởng quản lý. Chỉ Hiệu trưởng được xóa văn bản.'}</p>`}
function khoList(adm){const L=kfl(D.filter(d=>d.ok)),gt=`110px minmax(180px,2fr) 90px 130px minmax(150px,1.3fr) 120px ${adm?80:0}px`;   // adm: hiện nút Xóa (chỉ Hiệu trưởng)
 // Bấm tên tệp để tải; cột NGUỒN: mã hồ sơ công văn (bấm để mở hồ sơ) hoặc "Tải lẻ"
 const src=d=>d.hs&&d.hs!='NHAP'?(hsBy(d.hs)?`<button class="btn" data-a="hsopen" data-id="${esc(d.hs)}" style="padding:2px 8px;font-size:12px;color:var(--bt)">${esc(d.hs)}</button>`:`<span class="id" style="font-size:12px">${esc(d.hs)}</span>`)+`<div class="sub">${d.hr=='main'?'Văn bản chính':'Phụ lục'}</div>`:'<span class="sub">Tải lẻ</span>';
 return `<div class="tr h" style="grid-template-columns:${gt};min-width:960px"><span>MÃ VĂN BẢN</span><span>TÊN TỆP</span><span>NGÀY TẢI</span><span>LOẠI VĂN BẢN</span><span>CƠ QUAN BAN HÀNH</span><span>NGUỒN</span><span></span></div>`
 +(L.map(d=>`<div class="tr" style="grid-template-columns:${gt};min-width:960px;cursor:default;align-items:start"><b>${esc(d.id)}</b><span><span class="flink" data-a="dldoc" data-v="${esc(d.id)}" data-g="${esc(d.g||'')}" data-dk="d:${esc(d.id)}" title="Bấm để xem trong tab mới">${esc(d.n)}</span>${dlx('getdoc',d.id,d.g||'')}${d.no?`<div class="sub" style="margin-top:3px">Số ${esc(d.no)}</div>`:''}</span><span>${fd(d.d)}</span><span>${d.k?`<span class="bd b">${esc(d.k)}</span>`:'<span class="sub">—</span>'}</span><span>${d.ag?esc(AGN(d.ag)):'<span class="sub">—</span>'}</span><span>${src(d)}</span><span>${adm?`<button class="btn" data-a="ddel" data-id="${d.id}" style="color:#d23b3b;padding:6px 12px" aria-label="Xóa ${d.id}">Xóa</button>`:''}</span></div>`).join('')||'<p class="sub" style="padding:20px">Không có văn bản phù hợp. Hãy thử bỏ bớt điều kiện lọc.</p>')}
const khoCount=()=>{const n=kfl(D.filter(d=>d.ok)).length,t=D.filter(d=>d.ok).length;return n==t?t+' văn bản':n+' / '+t+' văn bản'};
function khoUpd(){const l=$('#kl'),c=$('#kc');if(l)l.innerHTML=khoList(isA());if(c)c.textContent=khoCount()}
// mode: 'a' Hiệu trưởng (được xóa), 'l' leader (phân loại ở mục Tải văn bản, không xóa), 's' nhân viên (tải lên chờ phân loại)
function kho(mode){const f=S.kf,adm=mode=='a',my=mode=='s'?D.filter(d=>!d.ok&&d.mine&&!d.hs):[];
return `<h1>Kho văn bản</h1><p class="sub">${mode!='s'?'Các văn bản đã được phân loại. Văn bản mới tải lên được xác nhận ở mục Tải văn bản.':'Tìm và tải các văn bản đã được phân loại. Bạn cũng có thể tải văn bản lên để Hiệu trưởng hoặc tổ trưởng phân loại.'}</p>${mode=='s'?upForm(0):''}
${my.length?`<div class="card" style="margin-bottom:14px"><h2>Văn bản bạn tải lên, chờ phân loại</h2>${my.map(d=>`<div class="li" style="cursor:default"><b>${d.id}</b><span style="flex:1">${esc(d.n)}</span><span class="bd a">Chờ phân loại</span></div>`).join('')}</div>`:''}
<div class="fl" data-f4><input data-k="q" placeholder="Tìm theo mã văn bản, tên tệp, số ký hiệu" value="${esc(f.q)}" style="min-width:280px"><select data-k="k">${opt(TAGS,f.k,'Mọi loại văn bản')}</select><select data-k="ag"><option value="">Mọi cơ quan ban hành</option>${AGS.map(x=>`<option value="${x.c}" ${x.c==f.ag?'selected':''}>${esc(x.c+' · '+x.n)}</option>`).join('')}</select></div>
<div class="sub" style="margin:0 0 8px" id="kc">${khoCount()}</div><div class="card sc" id="kl">${khoList(adm)}</div>`}
const aDc=()=>kho('a'),lDc=()=>kho('l'),sDc=()=>kho('s');
/* ---------- ĐỀ XUẤT NHIỆM VỤ TỪ AI ---------- */
const docN=id=>D.find(d=>d.id==id)?.n||'';
function aAi(){if(S.sug){const s=SUG.find(x=>x.id==S.sug);if(s)return sugForm(s);S.sug=null}
const gt='minmax(200px,2fr) minmax(160px,1.3fr) 130px 210px';
return `<h1>Đề xuất nhiệm vụ từ AI</h1>
<div class="card sc"><div class="tr h" style="grid-template-columns:${gt};min-width:760px"><span>ĐỀ XUẤT</span><span>VĂN BẢN NGUỒN</span><span>HẠN GỢI Ý</span><span></span></div>${SUG.map(s=>`<div class="tr" style="grid-template-columns:${gt};min-width:760px;cursor:default;align-items:start"><span><b>${esc(s.title)}</b><div class="sub">${esc(s.desc)}</div></span><span><b>${esc(s.doc)}</b><div class="sub">${esc(docN(s.doc))}</div></span><span>${s.due?fd(s.due):'<span class="sub">Chưa có hạn</span>'}</span><span style="display:flex;gap:6px"><button class="btn t" data-a="sugopen" data-id="${s.id}">Xem và giao việc</button><button class="btn" data-a="sugskip" data-id="${s.id}">Bỏ qua</button></span></div>`).join('')||'<p class="sub" style="padding:20px">Chưa có đề xuất nào. Đề xuất xuất hiện sau khi bạn xác nhận phân loại một văn bản có việc cần thực hiện.</p>'}</div>`}
function sugForm(s){return `<div class="hd"><div><button class="btn" data-a="sugback">← Quay lại danh sách đề xuất</button><h1 style="margin-top:12px">Giao nhiệm vụ từ đề xuất của AI</h1></div></div>`+taskForm({f:'sug',title:s.title,desc:s.desc,due:s.due,btn:'Giao nhiệm vụ',
 top:`<div class="card" style="background:var(--hi);margin-bottom:12px"><b>✦ AI đã điền: tên nhiệm vụ, nội dung, thời hạn.</b> Các mục còn lại bạn tự bổ sung trước khi giao.<div class="sub" style="margin-top:6px">Văn bản nguồn: <b>${esc(s.doc)}</b> ${esc(docN(s.doc))}${s.src?`<br>Căn cứ trong văn bản: “${esc(s.src)}”`:''}</div></div>`,
 dueNote:`<div class="sub" style="margin-top:4px">✦ ${esc(s.how||'')}</div>`})}
function aRp(){const r=S.rf,L=T.filter(t=>(!r.a||t.made>=r.a)&&(!r.b||t.made<=r.b)&&(!r.who||t.as.includes(r.who))&&(!r.to||t.to==r.to)&&(!r.cs||t.cs==r.cs)&&(!r.st||(r.st=='Quá hạn'?od(t):t.st==r.st)));
const bx=[['g','Chưa tiếp nhận'],['b','Đang thực hiện'],['a','Chờ duyệt'],['t','Chờ Hiệu trưởng duyệt'],['p','Yêu cầu bổ sung'],['ok','Đã hoàn thành'],['r','Quá hạn']];
return `<div class="hd"><div><h1>Thống kê</h1><p class="sub" style="margin:0">Kết quả thực hiện nhiệm vụ theo bộ lọc.</p></div><button class="btn p" data-a="pdf">⬇ Tải PDF thống kê</button></div><div class="fl" data-f3>Từ <input type="date" data-k="a" value="${r.a}"> đến <input type="date" data-k="b" value="${r.b}"><select data-k="who">${opt(PPL.map(p=>p.n),r.who,'Mọi người')}</select><select data-k="to">${opt(TO,r.to,'Mọi tổ')}</select><select data-k="cs">${opt(['Trường chính','Phân hiệu'],r.cs,'Mọi cơ sở')}</select><select data-k="st">${opt([...ST,'Quá hạn'],r.st,'Mọi trạng thái')}</select></div>
<div class="g4">${bx.map(([c,s])=>`<div class="card" style="border-left:4px solid"><b style="font-size:28px" class="bd ${c}" >${L.filter(t=>s=='Quá hạn'?od(t):t.st==s).length}</b><div>${s}</div></div>`).join('')}</div>
<div class="cols" style="grid-template-columns:1fr 1fr"><div class="card">${prog(L)}</div><div class="card"><h2>Theo người thực hiện</h2><div style="height:8px"></div>${PPL.filter(p=>L.some(t=>t.as.includes(p.n))).map(p=>pc(p.n,[L.filter(t=>t.as.includes(p.n)&&t.st=='Đã hoàn thành').length,L.filter(t=>t.as.includes(p.n)).length])).join('')}</div></div>`}
/* ---------- NHÂN SỰ (chỉ Hiệu trưởng) ---------- */
const onb=x=>x.on?'<span class="bd ok">Hoạt động</span>':'<span class="bd g">Đã tạm dừng</span>';
// Tên hiển thị của app role (backend vẫn dùng admin / leader / staff / secretary)
const RLN={admin:'Lãnh đạo',leader:'Quản lý',secretary:'Văn thư',staff:'Nhân viên'},rln=r=>RLN[r]||r,RLO=['admin','leader','secretary','staff'];
const rlb=r=>`<span class="bd ${r=='admin'?'r':r=='leader'?'b':r=='secretary'?'p':'g'}">${esc(rln(r))}</span>`;
const nsl=()=>{const f=S.nf,q=nrm(f.q).trim();return NS.filter(x=>(!q||nrm(x.n+' '+x.em+' '+x.ph).includes(q))&&(!f.r||x.r==f.r)&&(!f.t||x.t==f.t)&&(!f.c||x.c==f.c)&&(!f.on||String(x.on)==f.on)&&(!f.role||x.role==f.role))
 .sort((a,b)=>(TO.indexOf(a.t)-TO.indexOf(b.t))||(POS.indexOf(a.r)-POS.indexOf(b.r))||a.n.localeCompare(b.n,'vi'))};
const NG='grid-template-columns:minmax(220px,1.8fr) minmax(140px,1fr) minmax(160px,1.2fr) 110px 120px 90px 20px;min-width:900px';
function nsList(){const L=nsl();return `<div class="tr h" style="${NG}"><span>HỌ VÀ TÊN</span><span>CHỨC VỤ</span><span>TỔ CHUYÊN MÔN</span><span>CƠ SỞ</span><span>TRẠNG THÁI</span><span>PHÂN QUYỀN</span><span></span></div>`
 +(L.map(x=>`<div class="tr" style="${NG}" tabindex="0" data-a="nsopen" data-id="${esc(x.id)}"><div style="display:flex;gap:10px;align-items:center"><span class="av">${esc(ini(x.n))}</span><div><b>${esc(x.n)}</b><div class="sub">${esc(x.em)}</div></div></div><span>${esc(x.r)||'<span class="sub">—</span>'}</span><span>${esc(x.t)}</span><span>${esc(x.c)}</span><span>${onb(x)}</span><span>${rlb(x.role)}</span><span>›</span></div>`).join('')||'<p class="sub" style="padding:20px">Không có nhân sự phù hợp bộ lọc.</p>')}
const nsCount=()=>{const n=nsl().length;return n==NS.length?NS.length+' nhân sự':n+' / '+NS.length+' nhân sự'};
function nsUpd(){const l=$('#nl'),c=$('#nc');if(l)l.innerHTML=nsList();if(c)c.textContent=nsCount()}
function aNs(){const f=S.nf,ps=[...new Set([...POS,...NS.map(x=>x.r)].filter(Boolean))];
return `<div class="hd"><div><h1>Nhân sự</h1><div class="sub">Danh sách nhân sự toàn trường. Bấm vào tên để xem chi tiết, sửa thông tin, phân quyền, tạm dừng hoặc xóa tài khoản.</div></div><button class="btn p" data-m="nsa">+ Thêm nhân sự</button></div>
<div class="fl" data-f5><input data-k="q" type="search" placeholder="Tìm theo tên, email, số điện thoại" value="${esc(f.q)}" style="min-width:240px"><select data-k="r">${opt(ps,f.r,'Mọi chức vụ')}</select><select data-k="t">${opt(TO,f.t,'Mọi tổ chuyên môn')}</select><select data-k="c">${opt(CS,f.c,'Mọi cơ sở')}</select><select data-k="on"><option value="">Mọi trạng thái</option><option value="1" ${f.on=='1'?'selected':''}>Hoạt động</option><option value="0" ${f.on=='0'?'selected':''}>Đã tạm dừng</option></select><select data-k="role"><option value="">Mọi phân quyền</option>${RLO.map(r=>`<option value="${r}" ${r==f.role?'selected':''}>${rln(r)}</option>`).join('')}</select></div>
<div class="sub" style="margin:0 0 8px" id="nc">${nsCount()}</div><div class="card sc" id="nl">${nsList()}</div>`}
/* ---------- STAFF ---------- */
/* ---------- TỔNG QUAN: "Hôm nay tôi cần làm gì" ----------
 Không gọi thêm máy chủ: mọi con số tính từ dữ liệu đã tải (T, D, HS, SUG). Mỗi dòng có nút dẫn thẳng tới nơi xử lý. */
const OVB={r:['Quá hạn','r'],a:['Hôm nay','a'],b:['Sắp đến hạn','b'],c:['Cần kiểm tra','r'],p:['Yêu cầu bổ sung','p'],n:['Mới giao','g'],w:['Chờ xử lý','g'],l:['Chờ lâu','r'],ai:['Chờ AI đọc','p']},OVR={r:0,l:1,c:2,a:3,p:4,b:5,n:6,w:7,ai:8};
const dago=d=>Math.round((new Date(TD)-new Date(d))/864e5),dleft=d=>Math.round((new Date(d)-new Date(TD))/864e5);
const ovStat=(n,l,sub,c,attrs)=>`<button class="card ovs" ${attrs} style="font:inherit;color:inherit"><b class="bd-n ${c}">${n}</b><span class="ovl">${l}</span><span class="sub">${sub}</span><span class="ovx">Xem ›</span></button>`;
const ovRow=x=>`<div class="ovr"><div class="ovb"><span class="bd ${OVB[x.lv][1]}">${OVB[x.lv][0]}</span></div><div class="ovt"><b>${esc(x.t)}</b><div class="sub">${esc(x.s)}</div></div><button class="btn ${x.p===false?'o':'t'}" ${x.at}>${esc(x.b)}</button></div>`;
const ovIt=(lv,t,s,b,at,p)=>({lv,t,s,b,at,p});
const tAt=t=>`data-a="open" data-id="${esc(t.id)}"`;
// Việc của người được giao (nhân viên, văn thư, quản lý cũng có thể được giao)
function myTaskItems(){const it=[];mine().filter(t=>t.st!='Đã hoàn thành').forEach(t=>{const acc=t.acc.includes(ME),dl=dleft(t.due),hd='Hạn '+fd(t.due)+' · '+(t.by||'')+' giao';
 if(!acc)it.push(ovIt(od(t)?'r':'n','Tiếp nhận '+t.id+' · '+t.title,hd,'Tiếp nhận',tAt(t)));
 else if(t.st=='Yêu cầu bổ sung')it.push(ovIt('p',t.id+' · '+t.title,'Nhận xét: '+(t.review||'cần bổ sung'),'Nộp lại',tAt(t)));
 else if(od(t))it.push(ovIt('r',t.id+' · '+t.title,'Quá hạn '+(-dl)+' ngày · '+hd,'Nộp kết quả',tAt(t)));
 else if(['Chờ duyệt','Chờ Hiệu trưởng duyệt'].includes(t.st))return;
 else if(dl==0)it.push(ovIt('a',t.id+' · '+t.title,'Hạn hôm nay · '+(t.by||'')+' giao','Nộp kết quả',tAt(t)));
 else if(soon(t))it.push(ovIt('b',t.id+' · '+t.title,'Còn '+dl+' ngày · '+hd,'Nộp kết quả',tAt(t)));
 else it.push(ovIt('w',t.id+' · '+t.title,hd,'Báo cáo tiến độ',tAt(t),false))});return it}
// Việc của người giao (Hiệu trưởng: mọi nhiệm vụ; quản lý: nhiệm vụ do mình tạo)
function bossItems(L){const it=[];L.forEach(t=>{
 if(needRev(t))it.push(ovIt('a','Duyệt kết quả '+t.id+' · '+t.title,t.st=='Chờ Hiệu trưởng duyệt'?t.by+' đã duyệt cấp 1':'Đã nộp kết quả · '+t.as.join(', '),'Duyệt',tAt(t)));
 if(t.ext)it.push(ovIt('a',t.ext.by+' xin gia hạn '+t.id+' đến '+fd(t.ext.to),'Lý do: '+t.ext.reason,'Xem',tAt(t),false));
 if(od(t)&&!t.ext)it.push(ovIt('r',t.id+' · '+t.title,'Quá hạn '+dago(t.due)+' ngày · '+t.as.join(', '),'Mở',tAt(t),false))});return it}
const ovSort=L=>L.sort((x,y)=>OVR[x.lv]-OVR[y.lv]);
const hsAt=(h,x)=>`data-a="hsopen" data-id="${esc(h.id)}"${x||''}`;
const ovMini=(h,extra)=>`<div class="ovm"><div style="flex:1;min-width:0"><div class="ovc">${esc(h.id)} · <span>${esc(h.idest)}</span></div><div class="clamp2" style="font-size:13px;margin-top:2px">${esc(hsTy(h))}</div></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">${extra||`<span class="bd ${HSC[hsSt(h)]}">${esc(hsSt(h))}</span>`}</div></div>`;
// Tệp thành phần văn thư cần xem lại: AI chưa chắc (dưới 75%) mà chưa ai sửa tay, thiếu thông tin, hoặc chưa đưa vào kho
function fileChecks(){return D.filter(d=>d.hs&&d.hs!='NHAP'&&hsBy(d.hs)&&hsBy(d.hs).st!=PEND&&!aiBusy(d)).map(d=>{const v=fval(d),r=d.ai?.r,touched=r&&['num','date','ag','k','sum'].some(k=>String(r[k]||'')!=String(v[k]||''));
 const why=!d.ok?'chưa đưa vào kho':!v.k||!v.ag||v.ag=='09'?'thiếu cơ quan ban hành hoặc loại văn bản':!v.sum?'thiếu tóm tắt':r&&r.conf<75&&!touched?'AI chỉ chắc '+r.conf+'%':'';
 return why?ovIt('c',d.n+' · '+d.hs,why.charAt(0).toUpperCase()+why.slice(1),d.ok?'Nhập tay':'Kiểm tra',`data-a="ovhsed" data-id="${esc(d.id)}" data-hs="${esc(d.hs)}"`,d.ok):null}).filter(Boolean)}
function ovPage(o){const it=ovSort(o.items);
return `<div class="hd"><div><h1>${esc(o.hello)}</h1><div class="sub" style="font-size:14px">${o.sum}</div></div>${o.btn||''}</div>
${annBoard()}
<div class="g4">${o.stats.join('')}</div>
<div class="ovg"><section class="card"><div class="ovh"><h2>Việc cần xử lý</h2><span class="sub">Xếp theo độ gấp</span></div>${it.length?`<div class="ovlist">${it.map(ovRow).join('')}</div>`:'<p class="sub" style="padding:14px 0 0">Không có việc nào cần xử lý.</p>'}</section>
<section class="card"><div class="ovh"><h2>${esc(o.st)}</h2>${o.sa?`<button class="btn" ${o.sa} style="padding:4px 10px;font-size:12px;color:var(--bt)">Xem tất cả ›</button>`:''}</div><div class="sub" style="margin:2px 0 4px">${o.ss||''}</div>${o.side?`<div class="ovlist">${o.side}</div>`:'<p class="sub">Chưa có.</p>'}</section></div>`}
// Mọi danh sách trên Tổng quan hiện tối đa 5 mục; nhiều hơn thì cuộn bên trong khung (chiều cao đo theo 5 mục đầu vì mỗi mục cao khác nhau).
const OV_MAX=5;
function fitLists(keep){document.querySelectorAll('.ovlist').forEach((l,i)=>{const c=l.children;l.style.maxHeight='';const lim=c.length>OV_MAX&&!l.classList.contains('full');l.classList.toggle('scr',lim);
 if(lim){l.style.maxHeight=c[OV_MAX].offsetTop+'px';if(keep&&keep[i])l.scrollTop=keep[i]}})}
addEventListener('resize',()=>{clearTimeout(fitLists.t);fitLists.t=setTimeout(()=>fitLists([...document.querySelectorAll('.ovlist')].map(x=>x.scrollTop)),150)});
const hon=()=>{const g=PR.s?.g;return g=='Nữ'?'cô ':g=='Nam'?'thầy ':''};
const sumLine=(n,parts)=>n?`Hôm nay có ${n} việc cần ${hon()||'bạn '}xử lý${parts.filter(Boolean).length?': '+parts.filter(Boolean).join(', '):''}.`:'Không có việc nào cần xử lý hôm nay.';
function aOv(){const rev=T.filter(needRev),ex=T.filter(t=>t.ext),ov=T.filter(od),free=HS.filter(h=>!h.ld&&h.st=='Chờ xác nhận'),pend=D.filter(d=>!d.ok&&!d.hs&&d.cl).length;
 const items=[...bossItems(T),...free.map(h=>ovIt(dago(h.up)>=3?'l':'w',h.id+' · '+h.idest+' chưa có người phụ trách','Tải lên '+(dago(h.up)?dago(h.up)+' ngày trước':'hôm nay')+(h.lv?' · '+h.lv:''),'Chọn người phụ trách',hsAt(h)))];
 HS.filter(h=>h.st==PEND).forEach(h=>{const p=hsProg(h.id);if(!p.busy&&p.n)items.push(ovIt(dago(h.up)>=1?'a':'w',h.id+' · '+h.idest+' · Chờ tạo hồ sơ',(h.by?'Văn thư '+h.by+' đã lưu':'Đã lưu')+' · Hiệu trưởng cũng xác nhận được','Xác nhận',hsAt(h),dago(h.up)>=1))});
 if(pend)items.push(ovIt('w',pend+' văn bản chờ phân loại','Xem gợi ý của AI và xác nhận','Phân loại','data-a="go" data-p="up"',false));
 if(SUG.length)items.push(ovIt('w',SUG.length+' nhiệm vụ AI đề xuất','Xem lại và giao việc','Xem','data-a="go" data-p="ai"',false));
 const newest=HS.slice().sort((a,b)=>a.up<b.up?1:a.up>b.up?-1:a.id<b.id?1:-1).slice(0,30);
 return ovPage({hello:'Chào '+hon()+PR.a.n,sum:sumLine(items.length,[rev.length&&rev.length+' kết quả chờ duyệt',ex.length&&ex.length+' đề nghị gia hạn',free.length&&free.length+' công văn chưa có người phụ trách']),
  stats:[ovStat(rev.length,'Kết quả chờ duyệt','Gồm kết quả quản lý đã duyệt cấp 1','a','data-a="f-Cần duyệt"'),ovStat(ex.length,'Yêu cầu gia hạn','Đang chờ quyết định','b','data-a="f-Yêu cầu gia hạn"'),ovStat(ov.length,'Nhiệm vụ quá hạn','Cần nhắc hoặc gia hạn','r','data-a="f-Quá hạn"'),ovStat(free.length,'Công văn chưa có người phụ trách','Chờ quản lý nhận','p','data-a="hsf-Chờ xác nhận"')],
  items,st:'Công văn mới đến',ss:newest.length+' hồ sơ gần nhất',sa:'data-a="go" data-p="so"',side:newest.map(h=>`<div class="ovlink" ${hsAt(h)} tabindex="0">${ovMini(h)}</div>`).join('')})}
function sOv(){const me=myId(),my=mine().filter(t=>t.st!='Đã hoàn thành'),c=s=>my.filter(t=>t.st==s).length;
 if(isL()){const cr=created(),rev=cr.filter(needRev),mineHs=HS.filter(h=>h.ld==me),noTask=mineHs.filter(h=>!h.nv.length),free=rcvMe()?HS.filter(h=>!h.ld&&h.st=='Chờ xác nhận'):[];
  const items=[...myTaskItems(),...bossItems(cr),...noTask.map(h=>ovIt(dago(h.up)>=3?'a':'w',h.id+' · '+h.idest+' đã nhận, chưa giao việc',h.ty,'Giao việc',`data-a="ovasg" data-id="${esc(h.id)}"`))];
  const lvs=[...new Set(mineHs.map(h=>h.lv).filter(Boolean))],pick=free.slice().sort((a,b)=>(lvs.includes(b.lv)-lvs.includes(a.lv))||(a.up<b.up?1:-1));
  const stats=[ovStat(my.filter(soon).length,'Việc của tôi sắp đến hạn','Trong 3 ngày tới','a','data-a="f-Sắp đến hạn"'),ovStat(rev.length,'Kết quả chờ tôi duyệt','Nhiệm vụ do bạn giao','b','data-a="f-Cần duyệt"')];
  if(rcvMe())stats.push(ovStat(noTask.length,'Công văn chưa giao việc','Bạn đang phụ trách','p','data-a="go" data-p="hm"'),ovStat(free.length,'Công văn mới chờ nhận','Chưa có người phụ trách','g','data-a="hsf-Chờ xác nhận"'));
  else stats.push(ovStat(my.filter(od).length,'Việc của tôi quá hạn','Cần nộp hoặc xin gia hạn','r','data-a="f-Quá hạn"'),ovStat(c('Yêu cầu bổ sung'),'Yêu cầu bổ sung','Cần chỉnh và nộp lại','p','data-a="f-Yêu cầu bổ sung"'));
  const side=rcvMe()?{st:'Công văn mới chưa có người nhận',ss:lvs.length?'Ưu tiên lĩnh vực bạn thường phụ trách: '+lvs.join(', '):'Chọn công văn thuộc lĩnh vực của bạn',sa:'data-a="hsf-Chờ xác nhận"',side:pick.map(h=>ovMini(h,`<span class="bd g">${esc(h.lv||'Chưa phân loại')}</span><button class="btn o" data-a="hstake" data-id="${esc(h.id)}" style="padding:5px 10px;font-size:12px">Nhận phụ trách</button>`)).join('')}
   :{st:'Nhiệm vụ bạn giao',ss:cr.length+' nhiệm vụ do bạn tạo',sa:'data-a="go" data-p="gm"',side:cr.filter(t=>t.st!='Đã hoàn thành').sort((a,b)=>a.due<b.due?-1:1).map(t=>`<div class="ovlink" ${tAt(t)} tabindex="0"><div class="ovm"><div style="flex:1;min-width:0"><div class="ovc">${esc(t.id)}</div><div class="clamp2" style="font-size:13px">${esc(t.title)}</div></div><div style="text-align:right">${bds(t)}<div class="sub">Hạn ${fd(t.due)}</div></div></div></div>`).join('')};
  return ovPage({hello:'Chào '+hon()+PR.l.n,sum:sumLine(items.length,[rev.length&&rev.length+' kết quả chờ duyệt',noTask.length&&noTask.length+' công văn chưa giao việc',free.length&&free.length+' công văn mới chờ nhận']),stats,items,...side})}
 if(isSec()){const dr=hsDraft(),chk=fileChecks(),free=HS.filter(h=>!h.ld&&h.st=='Chờ xác nhận'),today=HS.filter(h=>h.up==TD),pd=HS.filter(h=>h.st==PEND),ready=pd.filter(h=>!hsProg(h.id).busy);
  const items=[...(dr.length?[ovIt('a','Đang tải dở'+(S.hn.idest?' '+S.hn.idest:'')+' ('+dr.length+' tệp)',dr.some(aiBusy)?'AI đang đọc tệp':'Chưa bấm “Lưu” hoặc “Xác nhận và tạo hồ sơ”','Tiếp tục','data-a="go" data-p="tn"')]:[]),
   ...pd.map(h=>{const p=hsProg(h.id);return p.busy?ovIt('ai',h.id+' · '+h.idest+' đang chờ AI đọc','AI đã đọc '+(p.n-p.busy)+'/'+p.n+' tệp','Xem',hsAt(h),false):ovIt('a',h.id+' · '+h.idest+' · Chờ tạo hồ sơ (AI đã đọc xong)',hsTy(h),'Xác nhận',hsAt(h))}),...chk,...myTaskItems()];
  return ovPage({hello:'Chào '+hon()+PR.s.n,sum:sumLine(items.length,[ready.length&&ready.length+' hồ sơ cần xác nhận',dr.length&&'1 công văn đang tải dở',chk.length&&chk.length+' tệp cần kiểm tra',my.length&&my.length+' nhiệm vụ']),btn:'<button class="btn t" data-a="go" data-p="tn">+ Tải công văn</button>',
   stats:[ovStat(pd.length+(dr.length?1:0),'Công văn chưa xác nhận',ready.length?ready.length+' hồ sơ AI đã đọc xong':'Đang tải hoặc chờ AI đọc','a',pd.length?'data-a="hsf-'+(ready.length?READY:PEND)+'"':'data-a="go" data-p="tn"'),ovStat(chk.length,'Tệp cần kiểm tra','AI chưa chắc hoặc thiếu thông tin','r','data-a="go" data-p="so"'),ovStat(free.length,'Công văn chưa có người phụ trách','Chờ quản lý nhận','p','data-a="hsf-Chờ xác nhận"'),ovStat(my.length,'Nhiệm vụ của tôi','Chưa hoàn thành','b','data-a="go" data-p="mo"')],
   items,st:'Công văn đã tải hôm nay',ss:today.length+' hồ sơ · '+D.filter(d=>d.ok&&today.some(h=>h.id==d.hs)).length+' tệp đã vào Kho văn bản',sa:'data-a="go" data-p="so"',side:today.map(h=>`<div class="ovlink" ${hsAt(h)} tabindex="0">${ovMini(h)}</div>`).join('')})}
 // Nhân viên
 const items=myTaskItems(),mo=TD.slice(0,7),done=mine().filter(t=>t.st=='Đã hoàn thành').map(t=>({t,at:(t.hist.filter(h=>/hoàn thành/.test(h[1])).pop()||[''])[0]})).filter(x=>x.at.slice(0,7)==mo),ontime=done.filter(x=>x.at<=x.t.due).length;
 return ovPage({hello:'Chào '+hon()+PR.s.n,sum:sumLine(items.length,[c('Chưa tiếp nhận')&&c('Chưa tiếp nhận')+' việc mới giao',my.filter(soon).length&&my.filter(soon).length+' việc đến hạn trong 3 ngày',c('Yêu cầu bổ sung')&&c('Yêu cầu bổ sung')+' yêu cầu bổ sung']),
  stats:[ovStat(my.filter(t=>!t.acc.includes(ME)).length,'Chưa tiếp nhận','Cần xác nhận','g','data-a="f-Chưa tiếp nhận"'),ovStat(my.filter(soon).length,'Đến hạn trong 3 ngày','Nộp kết quả sớm','a','data-a="f-Sắp đến hạn"'),ovStat(my.filter(od).length,'Quá hạn','Cần nộp hoặc xin gia hạn','r','data-a="f-Quá hạn"'),ovStat(c('Yêu cầu bổ sung'),'Yêu cầu bổ sung','Cần chỉnh và nộp lại','p','data-a="f-Yêu cầu bổ sung"')],
  items,st:'Tháng này',ss:'Kết quả thực hiện của bạn',sa:'data-a="go" data-p="mo"',side:`<div style="padding:12px 0;border-top:1px solid var(--line)"><div style="display:flex;align-items:baseline;gap:8px"><b style="font-size:32px;color:#1f9d63">${done.length}</b><b>nhiệm vụ đã hoàn thành</b></div><div class="sub" style="margin:4px 0 10px">${done.length?ontime+'/'+done.length+' hoàn thành đúng hạn':'Chưa có nhiệm vụ hoàn thành trong tháng này'}</div><div class="bar"><i style="width:${done.length?ontime/done.length*100:0}%;background:#1f9d63"></i></div></div>`})}
function sMo(){const f=S.f,L=flt(mine(),f);return `<div class="hd"><div><h1>${isL()?'Nhiệm vụ của tôi':'Nhiệm vụ'}</h1><div class="sub">Tất cả nhiệm vụ được giao cho bạn</div></div></div>
<div class="fl" data-f2><input data-k="q" placeholder="Tìm theo mã, tên nhiệm vụ, người tạo" value="${esc(f.q)}" style="min-width:240px"><select data-k="st">${opt([...ST,'Sắp đến hạn','Quá hạn','Yêu cầu gia hạn'],f.st,'Mọi trạng thái')}</select><select data-k="pri">${opt(PRI,f.pri,'Mọi mức ưu tiên')}</select><select data-k="cs">${opt(CS,f.cs,'Mọi cơ sở')}</select></div><div class="card">${rows(L)}</div>`}
function nt(){const r=rk();return `<h1>Thông báo</h1><p class="sub">${r=='a'?'Cập nhật trạng thái và tin nhắn từ nhân viên.':'Nhiệm vụ mới, phản hồi và kết quả phê duyệt.'}</p><div class="card">${nots(r)}</div>`}
/* Tài liệu liên quan: tệp Hiệu trưởng tải lên, văn bản thêm từ kho và văn bản nguồn (AI tạo nhiệm vụ) – bấm tên để tải */
const tdocs=t=>{const kd=[...(t.src&&!t.src.gone?[t.src]:[]),...t.docs.filter(d=>!t.src||d.id!=t.src.id)],ld=k=>DLP.has(k)?' ld':'';
const it=[...t.files.map(f=>`<div><span class="flink${ld('f:'+t.fmap[f])}" data-a="dl" data-v="${esc(f)}" data-dk="f:${esc(t.fmap[f])}" title="Bấm để xem trong tab mới">${esc(f)}</span>${dlx('getf',f)}</div>`),
...kd.map(d=>`<div><span class="sub">${esc(d.id)}</span> <span class="flink${ld('d:'+d.id)}" data-a="dldoc" data-v="${esc(d.id)}" data-g="${esc(d.g||'')}" data-dk="d:${esc(d.id)}" title="Bấm để xem trong tab mới">${esc(d.n)}</span>${dlx('getdoc',d.id,d.g||'')}</div>`),
...(t.src&&t.src.gone?[`<span class="sub">${esc(t.src.id)} (văn bản đã bị xóa khỏi kho)</span>`]:[])];
return it.join('')||'<span class="sub">Không có</span>'};
/* ---------- DETAIL ---------- */
function dtl(){const t=find(S.tid),a=isA(),own=owned(t),mem=t.as.includes(ME),sub=t.subs.at(-1),pend=t.acc.length<t.as.length,done=t.st=='Đã hoàn thành';
const me=myId(),ax=t.asx||[],rvw=t.byP=='Hiệu trưởng'?'Hiệu trưởng':t.by;   // rvw: người duyệt cấp 1 (người tạo)
// Thẻ nhanh thêm/bớt người cho leader ĐƯỢC GIAO (leader tạo nhiệm vụ thì dùng nút Sửa nhiệm vụ)
const can=isL()&&!own&&ax.some(x=>x.id==me)&&!done,el=PPL.filter(p=>!ax.some(x=>x.id==p.id));
const add=can?`<div class="card"><h2>Nhân sự thực hiện</h2><div class="sub" style="margin:2px 0 10px">Bạn có thể thêm hoặc bớt nhân sự. Người do Hiệu trưởng phân công không thể bớt.</div>
<div>${ax.map(x=>`<span class="chip">${esc(x.n)}${x.id==me?' <span class="sub">(bạn)</span>':''}${x.by=='a'?' <span class="sub" title="Do Hiệu trưởng phân công">🔒</span>':x.id!=me?`<button type="button" data-a="rmp" data-v="${esc(x.id)}" aria-label="Bớt ${esc(x.n)}" title="Bớt khỏi nhiệm vụ">✕</button>`:''}</span>`).join('')}</div>
<div style="margin-top:10px">${el.length?`<select id="ap">${el.map(p=>`<option value="${esc(p.id)}">${esc(p.n)} · ${esc(p.r)} · ${esc(p.t)}</option>`).join('')}</select> <button class="btn t" data-a="addp">Thêm vào nhiệm vụ</button>`:'<span class="sub">Không còn nhân sự phù hợp để thêm.</span>'}</div></div>`:'';
const parts=[];
// Người tạo / Hiệu trưởng: duyệt 2 cấp, gia hạn, sửa, xóa
if(own){let o='';
 if(t.st=='Chờ duyệt')o+=`<p><b>Kết quả chờ duyệt.</b>${a?'':' Sau khi bạn duyệt, kết quả được chuyển Hiệu trưởng duyệt cuối.'} Nhận xét (bắt buộc khi yêu cầu bổ sung):</p><textarea id="cm"></textarea><div style="margin-top:8px"><button class="btn t" data-a="approve">${a?'Duyệt hoàn thành':'Duyệt, chuyển Hiệu trưởng'}</button> <button class="btn o" data-a="more">Yêu cầu bổ sung</button></div>`;
 if(t.st=='Chờ Hiệu trưởng duyệt')o+=a?`<p><b>${esc(t.by)} đã duyệt kết quả, chờ bạn duyệt cuối.</b> Nhận xét (bắt buộc khi yêu cầu bổ sung):</p><textarea id="cm"></textarea><div style="margin-top:8px"><button class="btn t" data-a="approve">Duyệt hoàn thành</button> <button class="btn o" data-a="more">Yêu cầu bổ sung</button></div>`:'<p class="sub"><b>Bạn đã duyệt kết quả.</b> Đang chờ Hiệu trưởng duyệt cuối để đánh dấu hoàn thành.</p>';
 if(t.ext)o+=`<div class="card" style="margin:12px 0;background:var(--hi)"><b>${esc(t.ext.by)} xin gia hạn đến ${fd(t.ext.to)}</b><div class="sub">Lý do: ${esc(t.ext.reason)}</div><textarea id="ec" placeholder="Ý kiến (bắt buộc khi không đồng ý)" style="min-height:50px;margin-top:8px"></textarea><div style="margin-top:8px"><button class="btn t" data-a="exok">Đồng ý</button> <button class="btn" data-a="exno">Không đồng ý</button></div></div>`;
 if(!done)o+=`<div class="sub" style="margin-top:12px">Gia hạn trực tiếp đến ngày</div><input type="date" id="xd" min="${TD}"> <button class="btn o" data-a="xt">Gia hạn</button>`;
 o+=a||!done?`<div style="margin-top:12px"><button class="btn" data-a="edit">Sửa nhiệm vụ</button> <button class="btn" data-a="del" style="color:#d23b3b">Xóa</button></div>`:'<p class="sub">Nhiệm vụ đã hoàn thành. Chỉ Hiệu trưởng được sửa hoặc xóa.</p>';
 if(!a)o=`<div class="sub" style="margin-bottom:6px">Bạn là người tạo nhiệm vụ này.</div>`+o;
 parts.push(o)}
// Người được giao: tiếp nhận, tiến độ, nộp, xin gia hạn
if(!a&&mem){let m;if(!done){const cs=['Đang thực hiện','Yêu cầu bổ sung','Chờ duyệt'].includes(t.st)&&t.acc.includes(ME),lock=t.st=='Chờ duyệt'||t.st=='Chờ Hiệu trưởng duyệt';
 m=(!t.acc.includes(ME)?`<button class="btn t" data-a="acc">Xác nhận tiếp nhận</button> `:'')+`<button class="btn o" data-m="prog" ${t.acc.includes(ME)?'':'disabled'}>Báo cáo tiến độ</button> <button class="btn t" data-m="sub" ${cs?'':'disabled'}>Nộp kết quả</button> <button class="btn" data-m="ext" ${t.ext||lock?'disabled':''}>Xin gia hạn</button>
<div class="sub" style="margin-top:8px">${t.ext?'Yêu cầu gia hạn đang chờ '+esc(rvw)+' xem xét.':t.st=='Chờ Hiệu trưởng duyệt'?'Kết quả đã được '+esc(t.by)+' duyệt, đang chờ Hiệu trưởng duyệt cuối.':t.st=='Chờ duyệt'?`Đã có kết quả được nộp (${esc(sub.by)}), đang chờ ${esc(rvw)} duyệt. Mọi thành viên đều có thể nộp thêm hoặc nộp lại.`:!t.acc.includes(ME)?'Hãy xác nhận tiếp nhận trước khi cập nhật tiến độ hoặc nộp kết quả.':'Cập nhật tiến độ không đồng nghĩa với hoàn thành. Việc hoàn thành do Hiệu trưởng xác nhận.'}</div>`}
 else m='<span class="sub">Nhiệm vụ đã hoàn thành, không còn thao tác.</span>';
 parts.push(own?'<div class="sub" style="margin-bottom:6px">Bạn cũng là người thực hiện:</div>'+m:m)}
const act=parts.join('<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">')||'<span class="sub">Bạn chỉ có quyền xem nhiệm vụ này.</span>';
const fl=a=>a.map(f=>`<span class="file" data-a="dl" data-v="${esc(f)}" title="Bấm để xem trong tab mới">📎 ${esc(f)}</span>${dlx('getf',f)}`).join('')||'<span class="sub">Không có</span>';
return `<div class="hd"><div><button class="btn" data-a="back">← Quay lại</button><h1 style="margin-top:12px">${esc(t.title)}</h1><div><span class="id">${t.id}</span> ${bds(t)}<span class="bd ${t.pri=='Cao'?'r':t.pri=='Thấp'?'g':'a'}">Ưu tiên ${t.pri.toLowerCase()}</span></div></div></div>
<div class="dt"><div class="stk"><div class="card"><p style="margin-top:0">${esc(t.desc)}</p><div class="kv"><span>Người tạo</span><span>${esc(t.by||'')}${t.byP?` <span class="sub">· ${esc(t.byP)}</span>`:''}</span><span>Người thực hiện</span><span>${t.as.map(esc).join(', ')}</span><span>Đã tiếp nhận</span><span>${t.acc.map(esc).join(', ')||'Chưa có'}${pend&&t.acc.length?` (chưa: ${t.as.filter(x=>!t.acc.includes(x)).map(esc).join(', ')})`:''}</span><span>Cơ sở · Tổ</span><span>${t.cs} · ${t.to}</span>${t.hs?`<span>Hồ sơ công văn</span><span>${hsBy(t.hs)?`<button class="btn" data-a="hsopen" data-id="${esc(t.hs)}" style="padding:2px 8px;font-size:12px">${esc(t.hs)}</button> ${esc(hsBy(t.hs).idest)}`:esc(t.hs)}</span>`:''}<span>Ngày giao</span><span>${fd(t.made)}</span><span>Hạn hoàn thành</span><b class="${od(t)?'late':''}">${fd(t.due)}</b><span>Tài liệu liên quan</span><span>${tdocs(t)}</span></div></div>
<div class="card"><h2>Hành động</h2><div style="margin-top:10px">${act}</div></div>
${add}<div class="card"><h2>Tài liệu và kết quả đã nộp</h2>${t.subs.length?t.subs.map(s=>`<div class="hs"><small>${fd(s.at)} · ${esc(s.by)}</small>${esc(s.text)}<div>${fl(s.files)}</div></div>`).join(''):'<p class="sub">Chưa có lượt nộp nào.</p>'}${t.review?`<p class="sub">Nhận xét gần nhất: ${esc(t.review)}</p>`:''}</div>
<div class="card"><h2>Lịch sử</h2><div style="height:8px"></div>${[...t.hist.map(h=>[h[0],h[1]]),...t.prog.map(p=>[p.at,`${p.by} cập nhật tiến độ: ${p.done}. Kết quả: ${p.res}. Còn lại: ${p.left||'—'}`]),...t.extH.map(e=>[e.at,`Gia hạn: ${fd(e.old)} → ${fd(e.nw)} (${e.why}; duyệt: ${e.by})`])].sort((x,y)=>x[0]<y[0]?-1:1).map(h=>`<div class="hs"><small>${fd(h[0])}</small>${esc(h[1])}</div>`).join('')}</div></div>
<div class="card chat"><div style="padding:14px 14px 0"><h2>Trao đổi</h2><div class="sub">Gắn với ${t.id}, không thay đổi thời hạn chính thức</div></div><div class="msgs" id="ms">${t.chat.map(m=>`<div class="m ${m.f==(a?'Hiệu trưởng':ME)?'me2':''}"><small>${esc(m.f)} · ${m.at}</small>${esc(m.t)}</div>`).join('')||'<p class="sub">Chưa có tin nhắn. Hãy bắt đầu trao đổi.</p>'}</div><form class="cin" data-f="chat"><input name="t" placeholder="Nhập tin nhắn…" autocomplete="off"><button class="btn t">Gửi</button></form></div></div>`}
/* ---------- MODALS ---------- */
function modal(){const t=find(S.tid),fi='<label>Tải tệp minh chứng</label><input type="file" name="fl" multiple>';let h='';
if(S.m=='prog')h=`<h2>Cập nhật tiến độ</h2><div class="sub">${t.id} · ${esc(t.title)} · Người thực hiện: ${ME}</div><form class="fm" data-f="prog"><label>Công việc đã thực hiện</label><textarea name="done" required></textarea><label>Kết quả đạt được</label><textarea name="res" required></textarea><label>Công việc còn lại, khó khăn</label><textarea name="left"></textarea>${fi}<button class="btn t" style="width:100%;margin-top:14px">Gửi cập nhật</button></form>`;
if(S.m=='sub')h=`<h2>Nộp kết quả</h2><div class="sub">${t.id} · Mọi thành viên (${t.as.length} người) đều có quyền nộp như nhau</div><form class="fm" data-f="sub"><label>Báo cáo hoàn thành</label><textarea name="text" required></textarea>${fi.replace('minh chứng','sản phẩm')}<label>Ghi chú cho người kiểm tra</label><textarea name="nt" style="min-height:50px"></textarea><button class="btn t" style="width:100%;margin-top:14px">Xác nhận nộp</button></form>`;
if(S.m=='ext')h=`<h2>Xin gia hạn</h2><form class="fm" data-f="ext"><label>Thời hạn hiện tại</label><div>${fd(t.due)}</div><label>Thời hạn đề nghị mới</label><input type="date" name="to" min="${t.due}" required><label>Lý do đề nghị gia hạn</label><textarea name="why" required></textarea><button class="btn t" style="width:100%;margin-top:14px">Gửi đề nghị</button></form>`;
if(S.m=='edit')h=`<h2>Sửa nhiệm vụ</h2><form class="fm" data-f="edit"><label>Tên</label><input name="title" value="${esc(t.title)}" required><label>Nội dung</label><textarea name="desc">${esc(t.desc)}</textarea><label>Mức ưu tiên</label><select name="pri">${opt(['Thấp','Trung bình','Cao'],t.pri)}</select><label>Nhân sự thực hiện</label>${t.st=='Đã hoàn thành'?'<div class="sub">Nhiệm vụ đã hoàn thành, không thể thay đổi nhân sự.</div>':''}<div id="eac"></div>${t.st=='Đã hoàn thành'?'':'<input id="es" type="search" placeholder="Tìm nhân sự để thêm theo tên, tổ, chức vụ…" autocomplete="off" style="width:100%;margin-top:6px"><div id="esg" class="sg"></div>'}<label>Tài liệu liên quan (tệp tải lên)</label><div id="efl">${efh()}</div><input type="file" name="fl" multiple style="margin-top:6px"><label>Văn bản từ Kho văn bản</label>${docPick()}<button class="btn t" style="width:100%;margin-top:14px">Lưu thay đổi</button></form>`;
if(S.m=='me'||S.m=='pe'){const q=PR[S.role],p=[q.n,q.em,q.y,q.g,q.ph,q.ad,q.r,q.t,q.c],K=['Họ và tên','Email','Năm sinh','Giới tính','Số điện thoại','Địa chỉ','Chức vụ','Tổ chuyên môn','Cơ sở'];
h=S.m=='me'?`<h2>Hồ sơ cá nhân</h2><div class="sub" style="margin-bottom:12px">Lấy từ tài khoản đã đăng ký với nhà trường.</div><div class="kv">${K.map((k,i)=>`<span>${k}</span><span>${esc(p[i])||'<span class="sub">—</span>'}</span>`).join('')}</div><button class="btn o" style="margin-top:12px;width:100%" data-m="pe">Chỉnh sửa thông tin</button>`
:`<h2>Chỉnh sửa hồ sơ</h2><form class="fm" data-f="pe"><label>Họ và tên</label><input name="n" value="${esc(q.n)}" required><div class="row"><div><label>Năm sinh</label><input name="y" type="number" min="1940" max="2012" value="${esc(q.y)}"></div><div><label>Giới tính</label><select name="g">${opt(['Nam','Nữ'],q.g,'—')}</select></div></div><label>Số điện thoại</label><input name="ph" type="tel" value="${esc(q.ph)}"><label>Địa chỉ</label><input name="ad" value="${esc(q.ad)}"><label>Chức vụ</label><select name="r" ${isA()?'':'disabled'}>${opt([...new Set([...POS,q.r].filter(Boolean))],q.r)}</select><div class="row"><div><label>Tổ chuyên môn</label><select name="t" ${isA()?'':'disabled'}>${opt(TO,q.t)}</select></div><div><label>Cơ sở</label><select name="c" ${isA()?'':'disabled'}>${opt(CS,q.c)}</select></div></div>${isA()?'':'<div class="sub" style="margin-top:8px">Email, chức vụ, tổ chuyên môn và cơ sở do Hiệu trưởng cập nhật.</div>'}<button class="btn t" style="width:100%;margin-top:14px">Lưu hồ sơ</button></form>`}
if(S.m=='nsv'){const x=NS.find(y=>y.id==S.nid);if(!x){S.m=null;return ''}const self=x.id==myId(),K=[['Họ và tên',x.n],['Email',x.em],['Năm sinh',x.y],['Giới tính',x.g],['Số điện thoại',x.ph],['Địa chỉ',x.ad],['Chức vụ',x.r],['Tổ chuyên môn',x.t],['Cơ sở',x.c]];
h=`<h2>${esc(x.n)}</h2><div style="margin:-4px 0 12px">${onb(x)} ${rlb(x.role)}</div><div class="kv">${K.map(([k,v])=>`<span>${k}</span><span>${esc(v)||'<span class="sub">—</span>'}</span>`).join('')}</div>
${self?'<p class="sub" style="margin-top:12px">Đây là tài khoản của bạn: không thể tự đổi phân quyền, tạm dừng hoặc xóa.</p>':`<label style="display:block;font-weight:700;margin:16px 0 5px">Phân quyền tài khoản</label><div style="display:flex;gap:8px"><select id="nrole" style="flex:1">${RLO.map(r=>`<option value="${r}" ${r==x.role?'selected':''}>${rln(r)}</option>`).join('')}</select><button class="btn o" data-a="nsrole">Lưu phân quyền</button></div><div class="sub" id="nrd" style="margin-top:4px">${esc(ROLE[x.role]||'')}</div>`}
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px"><button class="btn t" data-m="nse">Sửa thông tin</button>${self?'':`<button class="btn" data-a="nson">${x.on?'Tạm dừng truy cập':'Mở lại truy cập'}</button><button class="btn" data-a="nsdel" style="color:#d23b3b">Xóa nhân sự</button>`}</div>`}
if(S.m=='nse'||S.m=='nsa'){const ed=S.m=='nse',x=ed?NS.find(y=>y.id==S.nid)||{}:{c:'Trường chính',role:'staff',on:1},self=ed&&x.id==myId();
h=`<h2>${ed?'Sửa thông tin nhân sự':'Thêm nhân sự mới'}</h2><form class="fm" data-f="nsf"><label>Họ và tên</label><input name="n" value="${esc(x.n||'')}" required><label>Email đăng nhập (Gmail)</label><input name="em" type="email" value="${esc(x.em||'')}" ${self?'readonly':''} required>${self?'<div class="sub">Không đổi được email đăng nhập của chính bạn tại đây.</div>':''}
<div class="row"><div><label>Năm sinh</label><input name="y" type="number" min="1940" max="2012" value="${esc(x.y||'')}"></div><div><label>Giới tính</label><select name="g">${opt(['Nam','Nữ'],x.g,'—')}</select></div></div><label>Số điện thoại</label><input name="ph" type="tel" value="${esc(x.ph||'')}"><label>Địa chỉ</label><input name="ad" value="${esc(x.ad||'')}">
<label>Chức vụ</label><select name="r" required>${opt([...new Set([...POS,x.r].filter(Boolean))],x.r||'Giáo viên')}</select><div class="row"><div><label>Tổ chuyên môn</label><select name="t" required>${opt(TO,x.t,'Chọn tổ')}</select></div><div><label>Cơ sở</label><select name="c">${opt(CS,x.c)}</select></div></div>
${ed?'':`<label>Phân quyền tài khoản</label><select name="role">${['staff','secretary','leader','admin'].map(r=>`<option value="${r}">${rln(r)} – ${ROLE[r]}</option>`).join('')}</select><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" name="on" checked style="width:auto"> Cho phép truy cập ngay</label>`}
<button class="btn t" style="width:100%;margin-top:14px">${ed?'Lưu thay đổi':'Thêm nhân sự'}</button></form>${ed?'<button class="btn" style="margin-top:8px;width:100%" data-m="nsv">← Quay lại</button>':''}`}
return `<div class="ov" data-a="x"><div class="card md" role="dialog" aria-modal="true">${h}<button class="btn" style="margin-top:12px;width:100%" data-a="close">Đóng</button></div></div>`}
/* ---------- RENDER ---------- */
function draw(){const a=isA(),p=S.page,u=a?{n:PR.a.n,r:PR.a.r}:{n:PR[S.role].n,r:PR[S.role].r+' · '+PR[S.role].t};let v;
const pages=a?{ov:aOv,so:hsSo,tn:hsNew,cr:aCr,ai:aAi,mo:aMo,up:aUp,dc:aDc,rp:aRp,ns:aNs,cfg:hsCfg,nt}:isL()?{ov:sOv,...(rcvMe()?{so:hsSo,hm:hsMine}:{}),mo:sMo,cr:aCr,ai:aAi,gm:lMo,up:aUp,dc:lDc,nt}:isSec()?{ov:sOv,so:hsSo,tn:hsNew,mo:sMo,dc:sDc,nt}:{ov:sOv,mo:sMo,dc:sDc,nt};
if(!pages[p])S.page='ov';   // vai trò vừa đổi: trang cũ không còn quyền thì về Tổng quan
if(S.tid&&!find(S.tid))S.tid=null;
if(S.hs&&(!hsSee()||!hsBy(S.hs)))S.hs=null;
if(S.tid)v=dtl();else if(S.hs)v=hsDtl();else v=pages[S.page]();
const sc=$('#ms')?.scrollTop,osc=S._lp==S.page+'|'+(S.tid||'')+'|'+(S.hs||'')?[...document.querySelectorAll('.ovlist')].map(x=>x.scrollTop):null;S._lp=S.page+'|'+(S.tid||'')+'|'+(S.hs||'');
$('#root').innerHTML=`<div class="app"><aside class="sb"><div class="logo"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/></svg></i>THCS NGÔ MÂY</div>${nav()}<button class="me" data-m="me"><span class="av">${ini(u.n)}</span><span style="flex:1"><b>${u.n}</b><small>${u.r}</small></span>›</button></aside>
<div class="mn"><div class="top"><span style="flex:1"></span><span class="sub who">${esc(u.r)}</span><button class="btn" data-a="logout">Đăng xuất</button><button class="ibtn" data-a="go" data-p="nt" aria-label="Thông báo">🔔${nl(rk()).some(n=>n.n)?'<b></b>':''}</button></div><main>${v}</main></div></div>${S.m?modal():''}`;
if(mgr()&&(S.page=='cr'||(S.page=='ai'&&S.sug)||(S.hs&&S.hsa))&&!S.tid)paintPick();paintDocs();paintEa();const m=$('#ms');if(m)m.scrollTop=sc??m.scrollHeight;fitLists(osc)}
function toast(x){const e=document.createElement('div');e.className='tst';e.textContent=x;document.body.append(e);setTimeout(()=>e.remove(),2200)}
const go=(p,t)=>{if(S.page=='nt'&&p!='nt')markRead();S.page=p;S.tid=t||null;S.m=null;S.err='';S.edit=null;if(!t){S.hs=S.hsBack||null;S.hsBack=null;S.hsa=false;S.hed=null}if(p!='ai')S.sug=null;if(p!='cr'&&p!='ai')S.dp=[];scrollTo(0,0);draw();if(t)API.warm();if(!editing())refreshSoon()}
const editing=()=>S.page=='cr'||(S.page=='ai'&&!!S.sug)||(!!S.hs&&S.hsa)||!!S.hed||!!S.annf||!!S.hrn;
// Mỗi khi chuyển trang, lấy dữ liệu mới nhất ở nền rồi vẽ lại (trừ khi người dùng đang nhập liệu).
let lastList=Date.now();
// dirty(): người dùng đang nhập hoặc đã chọn tệp trong biểu mẫu thì không vẽ lại, tránh mất dữ liệu đang nhập.
function dirty(){const m=document.querySelector('main');if(!m)return false;if(S.edit||S.hed)return true;if(document.activeElement?.matches?.('input,textarea,select'))return true;
 return [...m.querySelectorAll('form[data-f] input[type=file]')].some(i=>i.files.length)||[...m.querySelectorAll('form[data-f] textarea,form[data-f] input:not([type=file]):not([type=search])')].some(i=>i.value&&i.value!==i.defaultValue)}
function refreshSoon(){if(busy||Date.now()-lastList<(CONFIG.NAV_REFRESH_MS??15000))return;load().then(()=>{if(!S.m&&!busy&&!editing()&&!dirty())draw()}).catch(e=>{if(e.code=='AUTH')logout(true)})}
const efh=()=>S.ef.map(f=>`<span class="chip">${esc(f)}<button type="button" data-a="rmf" data-v="${esc(f)}" aria-label="Xóa ${esc(f)}">✕</button></span>`).join('')||'<span class="sub">Chưa có tài liệu</span>';
const rl=()=>{const r=S.rf;return T.filter(t=>(!r.a||t.made>=r.a)&&(!r.b||t.made<=r.b)&&(!r.who||t.as.includes(r.who))&&(!r.to||t.to==r.to)&&(!r.cs||t.cs==r.cs)&&(!r.st||(r.st=='Quá hạn'?od(t):t.st==r.st)))};
function mkpdf(J){const en=new TextEncoder(),parts=[],off=[];let len=0;const add=v=>{const u=typeof v=='string'?en.encode(v):v;parts.push(u);len+=u.length},N=J.length;
add('%PDF-1.4\n');off[1]=len;add('1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n');off[2]=len;add(`2 0 obj\n<</Type/Pages/Count ${N}/Kids[${J.map((_,i)=>(3+3*i)+' 0 R').join(' ')}]>>\nendobj\n`);
J.forEach((j,i)=>{const p=3+3*i,c=p+1,m=p+2,ct='q 595 0 0 842 0 0 cm /Im0 Do Q';off[p]=len;add(`${p} 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</Im0 ${m} 0 R>>>>/Contents ${c} 0 R>>\nendobj\n`);off[c]=len;add(`${c} 0 obj\n<</Length ${ct.length}>>\nstream\n${ct}\nendstream\nendobj\n`);off[m]=len;add(`${m} 0 obj\n<</Type/XObject/Subtype/Image/Width ${j.w}/Height ${j.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.b.length}>>\nstream\n`);add(j.b);add('\nendstream\nendobj\n')});
const xr=len,n=3+3*N;add(`xref\n0 ${n}\n0000000000 65535 f \n`);for(let i=1;i<n;i++)add(String(off[i]).padStart(10,'0')+' 00000 n \n');add(`trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);return new Blob(parts,{type:'application/pdf'})}
async function exportPdf(){try{await document.fonts.load('700 20px Manrope')}catch{}
const r=S.rf,L=rl(),W=1240,H=1754,P=80,pg=[];let c,x,y;const F=(w,z)=>`${w} ${z}px Manrope,"Segoe UI",Arial,sans-serif`;
const np=()=>{c=document.createElement('canvas');c.width=W;c.height=H;x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.textBaseline='top';pg.push(c);y=P};
const tx=(t,px,py,f,col,al)=>{x.font=f;x.fillStyle=col||'#0f2340';x.textAlign=al||'left';x.fillText(t,px,py)};
const cut=(t,w,f)=>{x.font=f;if(x.measureText(t).width<=w)return t;while(t.length&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t+'…'};
const sec=t=>{if(y+90>H-P)np();y+=10;tx(t,P,y,F(800,26),'#12376b');y+=44};
const bar=(l,v)=>{if(y+50>H-P)np();tx(l+' · '+v[0]+'/'+v[1]+' hoàn thành',P,y,F(600,19));y+=28;x.fillStyle='#e6eaf0';x.fillRect(P,y,W-2*P,12);x.fillStyle='#0f6b68';x.fillRect(P,y,v[1]?(W-2*P)*v[0]/v[1]:0,12);y+=26};
const hd=()=>{x.fillStyle='#eef3fa';x.fillRect(P,y,W-2*P,38);[['MÃ',P+10],['NHIỆM VỤ',200],['NGƯỜI THỰC HIỆN',650],['TRẠNG THÁI',890],['HẠN',1070]].forEach(([t,px])=>tx(t,px,y+9,F(700,15),'#6b7a90'));y+=44};
np();tx('THCS NGÔ MÂY',P,y,F(800,26),'#12376b');y+=36;tx('BÁO CÁO THỐNG KÊ NHIỆM VỤ',P,y,F(800,40));y+=56;
tx('Ngày lập: '+fd(TD)+' · Người lập: '+PR.a.n+' ('+PR.a.r+')',P,y,F(500,20),'#6b7a90');y+=30;
const fl=[r.a&&'Từ '+fd(r.a),r.b&&'đến '+fd(r.b),r.who,r.to,r.cs,r.st].filter(Boolean);tx('Bộ lọc: '+(fl.join(' · ')||'Không áp dụng')+' · Tổng: '+L.length+' nhiệm vụ',P,y,F(500,20),'#6b7a90');y+=50;
const bx=[['Chưa tiếp nhận','#6b7a90'],['Đang thực hiện','#2f6fb5'],['Chờ duyệt','#b7791f'],['Chờ HT duyệt','#0e8aa8','Chờ Hiệu trưởng duyệt'],['Yêu cầu bổ sung','#7c4dcc'],['Đã hoàn thành','#1f9d63'],['Quá hạn','#d23b3b']],bw=(W-2*P-96)/7;
bx.forEach(([t,col,st],i)=>{const q=P+i*(bw+16);x.strokeStyle='#e6eaf0';x.lineWidth=2;x.strokeRect(q,y,bw,100);x.fillStyle=col;x.fillRect(q,y,6,100);tx(String(L.filter(k=>t=='Quá hạn'?od(k):k.st==(st||t)).length),q+20,y+10,F(800,38),col);tx(cut(t,bw-26,F(600,15)),q+20,y+64,F(600,15),'#6b7a90')});y+=130;
sec('Tiến độ theo tổ chuyên môn');TO.forEach(t=>bar(t,cnt(L,'to',t)));sec('Tiến độ theo cơ sở');['Trường chính','Phân hiệu'].forEach(t=>bar(t,cnt(L,'cs',t)));
sec('Theo người thực hiện');PPL.filter(p=>L.some(t=>t.as.includes(p.n))).forEach(p=>bar(p.n,[L.filter(t=>t.as.includes(p.n)&&t.st=='Đã hoàn thành').length,L.filter(t=>t.as.includes(p.n)).length]));
sec('Danh sách nhiệm vụ');if(y+90>H-P)np();hd();if(!L.length)tx('Không có nhiệm vụ phù hợp bộ lọc.',P,y,F(500,18),'#6b7a90');
L.forEach(t=>{if(y+44>H-P){np();hd()}tx(t.id,P+10,y,F(700,17),'#2f6fb5');tx(cut(t.title,430,F(600,18)),200,y,F(600,18));tx(cut(t.as.join(', '),225,F(500,17)),650,y,F(500,17));tx(cut(t.st+(od(t)?' · Quá hạn':''),170,F(600,17)),890,y,F(600,17),od(t)?'#d23b3b':'#0f2340');tx(fd(t.due),1070,y,F(500,17));x.fillStyle='#e6eaf0';x.fillRect(P,y+34,W-2*P,1);y+=44});
pg.forEach((k,i)=>{const g=k.getContext('2d');g.textBaseline='top';g.font=F(500,16);g.fillStyle='#6b7a90';g.textAlign='center';g.fillText(`Trang ${i+1}/${pg.length}`,W/2,H-50)});
const J=pg.map(k=>{const b=atob(k.toDataURL('image/jpeg',.9).split(',')[1]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return{b:u,w:W,h:H}});
saveFile('thong-ke-nhiem-vu-'+TD+'.pdf',mkpdf(J))}
/* ---------- TẢI DỮ LIỆU ---------- */
// loadSeq: nếu có nhiều lần tải chạy song song, chỉ lần gọi MỚI NHẤT được áp dụng (tránh dữ liệu cũ ghi đè dữ liệu mới).
let loadSeq=0;
function applyState(d){TD=d.today;ME=d.me.n;PR.a=PR.s=PR.l=d.me;S.role={admin:'a',staff:'s',secretary:'s',leader:'l'}[d.me.role];
 T=d.tasks;D=d.docs;N=d.notifs;PPL=d.people;NS=d.staff||[];TAGS=d.tags;SUG=d.sug||[];AGS=d.ags||[];TF=d.tf||{};AIOK=d.ai||0;BV=d.v||'';AIPAR=d.aiPar||3;HS=d.hs||[];ANN=d.ann||[];LVS=d.lvs||[];RCV=d.rcv||[];RCVME=d.me.rcv||0;CONFIG.MAX_FILE_MB=d.maxFileMB||CONFIG.MAX_FILE_MB;lastList=Date.now();setTimeout(kickAi,0)}
async function load(){const my=++loadSeq;const d=await API.call('bootstrap');if(my!==loadSeq)return;applyState(d)}
function markRead(){N.forEach(n=>n.n=0);API.call('readNotifs').catch(()=>{})}
const OK_EXT=/\.(pdf|docx|xlsx|pptx|png|jpe?g|mp4|csv|txt)$/i;
async function readFiles(list){const out=[];for(const f of list){
 if(!OK_EXT.test(f.name))throw new Error('Định dạng chưa được hỗ trợ: '+f.name+'. Hãy dùng PDF, DOCX, XLSX, PPTX, ảnh, MP4, CSV hoặc TXT.');
 if(f.size>CONFIG.MAX_FILE_MB*1048576)throw new Error('Tệp '+f.name+' vượt quá '+CONFIG.MAX_FILE_MB+' MB');
 const data=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).slice(String(fr.result).indexOf(',')+1));fr.onerror=()=>no(new Error('Không đọc được tệp '+f.name));fr.readAsDataURL(f)});
 out.push({name:f.name,mime:f.type||'application/octet-stream',data})}return out}
function b64blob(b64,mime){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:mime})}
function saveFile(name,data){const b=data instanceof Blob?data:new Blob([data]),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Đã lưu '+name)}
/* Tải tệp: mỗi tệp chỉ gửi MỘT yêu cầu dù bấm nhiều lần; tệp đã tải được giữ trong bộ nhớ của tab (tối đa ~60 MB) nên lần sau mở ngay. */
const DLC=new Map(),DLP=new Map();let dlBytes=0;
const dlMark=(k,on)=>document.querySelectorAll(`[data-dk="${CSS.escape(k)}"]`).forEach(e=>e.classList.toggle('ld',on));
async function dlRun(k,name,fetcher){if(DLC.has(k)){const c=DLC.get(k);return saveFile(c.name,c.blob)}
 if(DLP.has(k))return toast('Đang tải '+name+'…');
 const w=document.createElement('div');w.className='tst';w.textContent='Đang tải '+name+'…';document.body.append(w);dlMark(k,true);
 const pr=(async()=>{try{const f=await fetcher(),blob=b64blob(f.data,f.mime);
  if(blob.size<20*1048576){DLC.set(k,{name:f.name||name,blob});dlBytes+=blob.size;while(dlBytes>60*1048576&&DLC.size){const [k0,v0]=DLC.entries().next().value;DLC.delete(k0);dlBytes-=v0.blob.size}}
  saveFile(f.name||name,blob)}catch(e){if(e.code=='AUTH')return logout(true);toast(e.message||'Tải không thành công, vui lòng thử lại')}
  finally{w.remove();DLP.delete(k);dlMark(k,false)}})();DLP.set(k,pr);return pr}
// Tải THẲNG từ Google Drive (tệp đã được chia sẻ link): không đi qua Apps Script nên nhanh. Không có mã Drive thì tải theo cách cũ.
function dlDrive(g,name){const a=document.createElement('a');a.href='https://drive.google.com/uc?export=download&id='+encodeURIComponent(g);a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove();toast('Đang tải '+name+'…')}
function dlDoc(id,g){const d=D.find(x=>x.id==id),n=d?.n||id;g=g||d?.g;if(g)return dlDrive(g,n);return dlRun('d:'+id,n,()=>API.call('downloadDoc',{docId:id}))}
// Bấm tên văn bản: XEM trong tab mới bằng trình xem của Google Drive (PDF, Word, Excel, ảnh…). Nút ⬇ bên cạnh để tải xuống.
// Tệp chưa có mã Drive thì lấy qua Apps Script rồi mở trong tab mới (trình duyệt tự hiển thị PDF, ảnh).
const DRV=g=>'https://drive.google.com/file/d/'+encodeURIComponent(g)+'/view';
function viewDrive(g,name){const a=document.createElement('a');a.href=DRV(g);a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove()}
async function viewBlob(name,fetcher){const w=window.open('','_blank');try{const f=await fetcher(),blob=b64blob(f.data,f.mime);if(w)w.location.href=URL.createObjectURL(blob);else saveFile(f.name||name,blob)}
 catch(e){if(w)w.close();if(e.code=='AUTH')return logout(true);toast(e.message||'Không mở được tệp, vui lòng thử lại')}}
function viewDoc(id,g){const d=D.find(x=>x.id==id),n=d?.n||id;g=g||d?.g;if(g)return viewDrive(g,n);return viewBlob(n,()=>API.call('downloadDoc',{docId:id}))}
function viewTask(t,name){const fid=t?.fmap?.[name];if(!fid)return;if(t.fg?.[name])return viewDrive(t.fg[name],name);return viewBlob(name,()=>API.call('downloadTaskFile',{fileId:fid}))}
const dlx=(a,v,g)=>`<button type="button" class="dlx" data-a="${a}" data-v="${esc(v)}"${g!=null?` data-g="${esc(g)}"`:''} title="Tải xuống" aria-label="Tải xuống">⬇</button>`;
function dlTask(t,name){const fid=t?.fmap?.[name];if(!fid)return;if(t.fg?.[name])return dlDrive(t.fg[name],name);return dlRun('f:'+fid,name,()=>API.call('downloadTaskFile',{fileId:fid}))}

// AI đọc văn bản ở nền: tải lên xong trả về ngay, rồi website gọi aiProcess cho từng văn bản đang xếp hàng (lần lượt, không chặn thao tác khác).
// AI đọc song song tối đa AIPAR tệp (Script property AI_PARALLEL); máy chủ chỉ trả về văn bản vừa đọc, không gửi lại toàn bộ dữ liệu.
function runAi(id,retry){RUN.add(id);if(retry){toast('AI đang đọc văn bản…');if(!S.m&&!dirty())draw()}
 const job=async()=>{aiN++;try{const r=await API.call('aiProcess',{docId:id,retry:!!retry});if(r&&r.doc){const i=D.findIndex(x=>x.id==r.doc.id);if(i>=0)D[i]=r.doc;else D.push(r.doc)}}
  catch(e){if(e.code=='AUTH')return logout(true);if(retry)toast(e.message)}
  finally{aiN--;RUN.delete(id);const nx=AIW.shift();if(nx)nx();if(!S.m&&!busy&&!dirty())draw()}};
 if(aiN<Math.max(1,AIPAR))job();else AIW.push(job)}
function kickAi(){if(!sessionStorage.getItem('tok'))return;D.forEach(d=>{if(!d.ok&&d.ai&&d.ai.st=='queued'&&(mgr()||d.mine||(isSec()&&d.hs))&&!KICK.has(d.id)){KICK.add(d.id);runAi(d.id,false)}})}
/* ---------- SỰ KIỆN ---------- */
let busy=false;
// act: gửi một thao tác ghi lên backend, tải lại dữ liệu, thông báo kết quả và vẽ lại.
async function act(action,payload,okMsg,done){if(busy)return;busy=true;document.body.style.cursor='progress';document.body.classList.add('busy');
 try{const {data:r,state}=await API.callR(action,payload);if(state){++loadSeq;applyState(state)}else await load();if(okMsg)toast(okMsg);S.m=null;S.err='';if(done)done(r);else draw();return r}
 catch(e){if(e.code=='AUTH')return logout(true);toast(e.message||'Có lỗi xảy ra, vui lòng thử lại')}
 finally{busy=false;document.body.style.cursor='';document.body.classList.remove('busy')}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a],[data-m]');if(!b)return;const a=b.dataset.a,t=S.tid&&find(S.tid),v=b.dataset.v,id=t&&t.id;
if(b.dataset.m){S.m=b.dataset.m;return draw()}
if(a&&hsClick(a,b,e))return;
if(a&&annClick(a,b))return;
if(a=='navg'){const g=b.dataset.g,x=navItems().find(y=>y[0]=='g'&&y[1]==g);S.navo=S.navo||{};S.navo[g]=!navOpen(g,x?x[2]:[]);draw();return}
if(a=='x'){if(e.target!=b)return;S.m=null;return draw()}if(a=='close'){S.m=null;return draw()}
if(a=='go'){S.hsBack=null;return go(b.dataset.p)}if(a=='open')return go(S.page=='nt'||S.page=='ov'?'mo':S.page,b.dataset.id);if(a=='back')return go(S.page);
if(a=='go-mo'){S.f=F0();return go('mo')}
if(a?.startsWith('f-')){S.f={...F0(),st:a.slice(2)};return go(isL()&&a=='f-Cần duyệt'?'gm':'mo')}
if(a=='tab'){S.tab=v;return draw()}
if(a=='logout')return logout();
if(a=='pick'){S.pick.push(v);$('#ps').value='';return paintPick()}if(a=='unpick'){S.pick=S.pick.filter(x=>x!=v);return paintPick()}
if(a=='dl')return viewTask(t,v);if(a=='getf')return dlTask(t,v);
if(a=='dldoc')return viewDoc(v,b.dataset.g);if(a=='getdoc')return dlDoc(v,b.dataset.g);if(a=='dpick'){S.dp.push(v);$('#ds').value='';return paintDocs()}if(a=='dunpick'){S.dp=S.dp.filter(x=>x!=v);return paintDocs()}
if(a=='acc')return act('acceptTask',{id},'Đã tiếp nhận nhiệm vụ');
if(a=='approve')return act('approveTask',{id},isA()?'Đã duyệt hoàn thành':'Đã duyệt, chờ Hiệu trưởng duyệt cuối');
if(a=='more'){const c=$('#cm').value.trim();if(!c)return toast('Hãy nhập nhận xét trước khi yêu cầu bổ sung');return act('requestMore',{id,comment:c},'Đã gửi yêu cầu bổ sung')}
if(a=='exok')return act('decideExt',{id,ok:true},'Đã đồng ý gia hạn');
if(a=='exno'){const c=$('#ec').value.trim();if(!c)return toast('Hãy nhập ý kiến khi không đồng ý');return act('decideExt',{id,ok:false,note:c},'Đã từ chối, thời hạn giữ nguyên')}
if(a=='xt'){const d=$('#xd').value;if(!d||d<=t.due)return toast('Hãy chọn ngày mới sau thời hạn hiện tại');return act('extendTask',{id,date:d},'Đã gia hạn')}
if(a=='addp'){const v2=$('#ap')?.value,p=PPL.find(x=>x.id==v2);if(!p)return;return act('addAssignee',{id,userId:p.id},'Đã thêm '+p.n)}
if(a=='rmp'){const x=t.asx.find(y=>y.id==v);if(!x||!confirm('Bớt '+x.n+' khỏi nhiệm vụ '+id+'?'))return;return act('removeAssignee',{id,userId:v},'Đã bớt '+x.n)}
if(a=='epick'){const p=PPL.find(x=>x.id==v);if(p)S.ea.push({id:p.id,n:p.n,by:'new'});$('#es').value='';$('#es').focus();return paintEa()}
if(a=='eunpick'){S.ea=S.ea.filter(x=>x.id!=v);return paintEa()}
if(a=='cfm'){const id=b.dataset.id,k=$(`[data-sel=k][data-id="${id}"]`).value,ag=$(`[data-sel=ag][data-id="${id}"]`).value;if(!k)return toast('Hãy chọn loại văn bản');if(!ag)return toast('Hãy chọn cơ quan ban hành');
 return act('confirmDoc',{docId:id,tag:k,agency:ag},null,r=>{delete S.sel[id];toast(r.tasks?`Đã phân loại ${id}. AI đề xuất ${r.tasks} nhiệm vụ, xem ở mục Đề xuất nhiệm vụ từ AI`:'Đã phân loại '+id+' và đưa vào Kho văn bản');draw()})}
if(a=='aren'){const g=AGS.find(x=>x.c==v),n=(prompt('Đổi tên cơ quan “'+g.n+'”',g.n)||'').trim();if(!n||n==g.n)return;return act('renameAgency',{code:v,name:n},'Đã đổi tên cơ quan')}
if(a=='adel'){const g=AGS.find(x=>x.c==v);if(!confirm('Xóa cơ quan “'+g.n+'”? Chỉ xóa được khi chưa có văn bản nào thuộc cơ quan này. Thư mục trong Drive được giữ nguyên.'))return;return act('deleteAgency',{code:v},'Đã xóa cơ quan')}
if(a=='runai')return runAi(b.dataset.id,true);
if(a=='sugopen'){S.sug=b.dataset.id;S.pick=[];S.dp=[];S.err='';scrollTo(0,0);return draw()}if(a=='sugback'){S.sug=null;S.pick=[];S.dp=[];return draw()}
if(a=='sugskip'){const s=SUG.find(x=>x.id==b.dataset.id);if(!confirm('Bỏ qua đề xuất “'+s.title+'”? Đề xuất sẽ biến mất khỏi danh sách.'))return;return act('skipSuggestion',{id:s.id},'Đã bỏ qua đề xuất')}
if(a=='findsrc'){S.kf={q:v,k:'',ag:''};return go('dc')}
if(a=='ddl')return dlDoc(b.dataset.id);if(a=='pdf')return exportPdf();
if(a=='ddel'){const d=D.find(x=>x.id==b.dataset.id);if(!confirm('Xóa văn bản '+d.id+' ('+d.n+')?\n\n• Xóa toàn bộ thông tin văn bản này trong Google Sheets (kể cả đề xuất nhiệm vụ AI chưa duyệt).\n• Tệp trong Google Drive được chuyển vào thùng rác (khôi phục được trong 30 ngày).\n• Các nhiệm vụ đã giao từ văn bản này vẫn giữ nguyên.\n\nKhông thể hoàn tác trong hệ thống.'))return;return act('deleteDoc',{docId:d.id},'Đã xóa '+d.id)}
if(a=='edit'){S.m='edit';S.ef=[...t.files];S.dp=t.docs.map(x=>x.id);S.ea=(t.asx||[]).map(x=>({...x}));return draw()}
if(a=='rmf'){S.ef=S.ef.filter(x=>x!=v);$('#efl').innerHTML=efh();return}
if(a=='tren'){const n=(prompt('Đổi tên thẻ “'+v+'”',v)||'').trim();if(!n||n==v)return;return act('renameTag',{old:v,nw:n},'Đã đổi tên thẻ')}
if(a=='tdel'){if(!confirm('Xóa thẻ “'+v+'”? Văn bản đang dùng thẻ này sẽ chuyển về “Chưa phân loại”.'))return;return act('deleteTag',{name:v},'Đã xóa thẻ')}
if(a=='del'){if(!confirm('Xóa nhiệm vụ '+id+'?\n\nToàn bộ trao đổi, lịch sử, tiến độ, kết quả nộp, gia hạn và thông báo của nhiệm vụ sẽ bị xóa khỏi Google Sheets và không thể khôi phục.\nCác tệp đã tải lên Drive (tài liệu giao, bài nhân viên nộp) được giữ nguyên.'))return;return act('deleteTask',{id},'Đã xóa '+id,()=>go(S.page))}
// ---- Nhân sự ----
if(a=='nsopen'){S.nid=b.dataset.id;S.m='nsv';return draw()}
const nx=S.nid&&NS.find(y=>y.id==S.nid),back=()=>{S.m='nsv';draw()};
if(a=='nsrole'&&nx){const r=$('#nrole').value;if(r==nx.role)return toast('Phân quyền không thay đổi');if(!confirm(`Đổi phân quyền của ${nx.n} từ ${rln(nx.role)} thành ${rln(r)}?\n\n${rln(r)}: ${ROLE[r]}.\n\nCó hiệu lực ngay ở lần tải trang tiếp theo của người này.`))return;return act('setUserRole',{id:nx.id,role:r},'Đã đổi phân quyền thành '+rln(r),back)}
if(a=='nson'&&nx){if(nx.on&&!confirm(`Tạm dừng truy cập của ${nx.n}?\n\nNgười này bị đăng xuất và không đăng nhập được cho tới khi bạn mở lại. Dữ liệu và nhiệm vụ được giữ nguyên.`))return;return act('setUserActive',{id:nx.id,on:!nx.on},nx.on?'Đã tạm dừng truy cập của '+nx.n:'Đã mở lại truy cập cho '+nx.n,back)}
if(a=='nsdel'&&nx){if(!confirm(`Xóa nhân sự ${nx.n} (${nx.em})?\n\n• Tài khoản bị khóa vĩnh viễn và biến mất khỏi danh sách.\n• Người này được đưa ra khỏi các nhiệm vụ CHƯA hoàn thành (không xóa được nếu đang là người thực hiện duy nhất).\n• Lịch sử các nhiệm vụ cũ vẫn giữ tên người này.\n\nNếu chỉ nghỉ tạm thời, hãy dùng “Tạm dừng truy cập”.`))return;
 return act('deleteUser',{id:nx.id},null,r=>{toast('Đã xóa '+nx.n+(r.removedFrom?.length?', bỏ khỏi '+r.removedFrom.join(', '):''));S.nid=null;draw()})}
draw()});
document.addEventListener('change',e=>{const el=e.target,w=el.closest('[data-f2]'),r=el.closest('[data-f3]');
if(hsChange(el))return;
if(el.id=='nrole'){const d=$('#nrd');if(d)d.textContent=ROLE[el.value]||'';return}
if(el.closest('[data-f5]')&&el.tagName=='SELECT'){S.nf[el.dataset.k]=el.value;return nsUpd()}
if(el.dataset.sel){const id=el.dataset.id,k=$(`[data-sel=k][data-id="${id}"]`).value,ag=$(`[data-sel=ag][data-id="${id}"]`).value;S.sel[id]={k,ag};const sv=$('#sv-'+id);if(sv)sv.innerHTML=svp(k,ag);return}
if(w){S.f[el.dataset.k]=el.value;draw();$('[data-f2] [data-k=q]')?.focus()}if(r){S.rf[el.dataset.k]=el.value;draw()}
if(el.closest('[data-f4]')&&el.tagName=='SELECT'){S.kf[el.dataset.k]=el.value;return khoUpd()}
if(el.closest('#cf')&&el.id!='ps'&&el.id!='ds')paintPick()});
document.addEventListener('input',e=>{const el=e.target;if(hsInput(el))return;if(el.closest('[data-f4]')&&el.dataset.k=='q'){S.kf.q=el.value;return khoUpd()}if(el.closest('[data-f5]')&&el.dataset.k=='q'){S.nf.q=el.value;return nsUpd()}if(el.id=='ps')paintPick();if(el.id=='ds')paintDocs();if(el.id=='es')paintEa();if(el.closest('[data-f2]')&&el.dataset.k=='q'){S.f.q=el.value;const c=el.selectionStart;draw();const n=$('[data-f2] [data-k=q]');n.focus();n.setSelectionRange(c,c)}});
document.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.id=='gs'){S.f={...F0(),q:e.target.value};go('mo')}if(e.key=='Escape'&&S.m){S.m=null;draw()}if(e.key=='Enter'&&['open','nsopen','hsopen'].includes(e.target.dataset.a))e.target.click()});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,k=f.dataset.f,F=Object.fromEntries(new FormData(f)),t=S.tid&&find(S.tid),id=t&&t.id;
let fl=[];try{fl=await readFiles(f.fl?.files||[])}catch(x){return toast(x.message)}
if(annSubmit(k,F))return;
if(hsSubmit(k,F,fl,f))return;
if(k=='chat'){const x=(F.t||'').trim();if(!x)return;return act('sendMsg',{id,text:x})}
if(k=='create'||k=='sug'){if(!S.pick.length)return toast('Hãy chọn ít nhất một người được giao.');const ids=S.pick.map(n=>PPL.find(p=>p.n==n)?.id).filter(Boolean);
 return act(k=='sug'?'approveSuggestion':'createTask',{id:S.sug,title:F.title,desc:F.desc,pri:F.pri,cs:F.cs,to:F.to,kind:F.kind,due:F.due,assignees:ids,files:fl,docs:S.dp},'Đã giao nhiệm vụ',r=>{S.pick=[];S.dp=[];S.sug=null;go('mo',r.id)})}
if(k=='doc'){if(!fl.length)return toast('Hãy chọn một tệp');if(busy)return;busy=true;document.body.classList.add('busy');
 const w=document.createElement('div');w.className='tst';w.textContent='Đang tải lên '+fl[0].name+' ('+(fl[0].data.length*.75/1048576).toFixed(1)+' MB)… vui lòng chờ, không đóng trang';document.body.append(w);
 try{const r=await API.call('uploadDoc',{...fl[0],sug:F.sug=="1"});if(r.doc){D=D.filter(x=>x.id!=r.doc.id);D.unshift(r.doc)}AIOK=r.ai?1:0;
  toast(mgr()?(r.ai?'Đã tải lên, mã '+r.id+'. AI đang đọc văn bản…':'Đã tải lên, mã '+r.id+'. AI chưa bật, hãy phân loại thủ công.'):'Đã tải lên, mã '+r.id+'. Văn bản chờ được phân loại.');draw();kickAi()}
 catch(x){if(x.code=='AUTH')return logout(true);toast(x.message||'Tải lên không thành công, vui lòng thử lại')}
 finally{w.remove();busy=false;document.body.classList.remove('busy')}return}
if(k=='prog')return act('progress',{id,done:F.done,res:F.res,left:F.left,files:fl},'Đã gửi cập nhật');
if(k=='sub')return act('submitTask',{id,text:F.text,note:F.nt,files:fl},'Đã nộp, chờ Hiệu trưởng duyệt');
if(k=='ext'){if(F.to<=t.due)return toast('Thời hạn mới phải sau thời hạn hiện tại');return act('requestExt',{id,to:F.to,why:F.why},'Đã gửi đề nghị gia hạn')}
if(k=='edit'){if(!S.ea.length)return toast('Nhiệm vụ phải có ít nhất một người thực hiện');const gone=(t.asx||[]).filter(x=>!S.ea.some(y=>y.id==x.id));
 if(gone.length&&!confirm('Bớt '+gone.map(x=>x.n).join(', ')+' khỏi nhiệm vụ '+id+'?'))return;
 return act('editTask',{id,title:F.title,desc:F.desc,pri:F.pri,keep:S.ef,files:fl,docs:S.dp,as:S.ea.map(x=>x.id)},'Đã lưu')}
if(k=='pe')return act('updateProfile',{n:F.n,y:F.y,g:F.g,ph:F.ph,ad:F.ad,r:F.r,t:F.t,c:F.c},'Đã lưu hồ sơ');
if(k=='nsf'){const ed=S.m=='nse';if(!F.t)return toast('Hãy chọn tổ chuyên môn');
 return act(ed?'updateUser':'addUser',{id:S.nid,n:F.n,em:F.em,y:F.y,g:F.g,ph:F.ph,ad:F.ad,r:F.r,t:F.t,c:F.c,role:F.role,on:!!F.on},ed?'Đã lưu thông tin':'Đã thêm '+F.n,r=>{if(!ed)S.nid=r.id;S.m='nsv';draw()})}
if(k=='tag')return act('addTag',{name:F.g},'Đã thêm thẻ');
if(k=='agency')return act('addAgency',{name:F.g},'Đã thêm cơ quan')});

/* ---------- ĐĂNG NHẬP / ĐĂNG XUẤT / LÀM MỚI ---------- */
function logout(expired){sessionStorage.removeItem('tok');try{google.accounts.id.disableAutoSelect()}catch{}
 if(expired)sessionStorage.setItem('msg','Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');location.reload()}
function showLogin(){$('#root').innerHTML='';$('#login').hidden=false;const m=sessionStorage.getItem('msg');if(m){setMsg(m);sessionStorage.removeItem('msg')}
 const t=setInterval(()=>{if(window.google?.accounts?.id){clearInterval(t);
  google.accounts.id.initialize({client_id:CONFIG.GOOGLE_CLIENT_ID,callback:onCred,auto_select:false});
  google.accounts.id.renderButton($('#gbtn'),{theme:'outline',size:'large',text:'signin_with',width:280,locale:'vi'})}},150)}
function setMsg(x,err){const e=$('#lmsg');e.textContent=x;e.className=err?'err':'sub'}
async function onCred(resp){document.body.classList.add('busy');try{setMsg('Đang kiểm tra tài khoản…');const {data,state}=await API.callR('login',{idToken:resp.credential});sessionStorage.setItem('tok',data.token);
 if(state){applyState(state);$('#login').hidden=true;S.page='ov';draw()}else await boot()}catch(e){setMsg(e.message,true)}finally{document.body.classList.remove('busy')}}
async function boot(){document.body.classList.add('busy');$('#login').hidden=true;$('#root').innerHTML='<div class="boot" role="status">Đang tải dữ liệu…</div>';try{await load();S.page='ov';draw()}catch(e){if(e.code=='AUTH'){sessionStorage.removeItem('tok');showLogin()}else{showLogin();setMsg(e.message||'Không kết nối được máy chủ, vui lòng thử lại.',true)}} finally{document.body.classList.remove('busy')}}
function keepChat(fn){const i=document.querySelector('.cin input'),v=i?.value,had=document.activeElement===i;fn();const n=document.querySelector('.cin input');if(n&&v){n.value=v;if(had)n.focus()}}
// Làm mới định kỳ (Apps Script không có kết nối thời gian thực nên hỏi lại máy chủ)
setInterval(async()=>{if(document.hidden||busy||S.m||!sessionStorage.getItem('tok'))return;
 try{const el=document.activeElement;
  if(S.tid){const nt=await API.call('getTask',{id:S.tid}),i=T.findIndex(x=>x.id==S.tid);if(nt&&i>=0&&JSON.stringify(T[i])!==JSON.stringify(nt)){T[i]=nt;keepChat(draw)}}
  else if(!editing()&&Date.now()-lastList>(CONFIG.POLL_LIST_MS||45000)&&!dirty()){lastList=Date.now();await load();draw()}}
 catch(e){if(e.code=='AUTH')logout(true)}},CONFIG.POLL_DETAIL_MS);
window.addEventListener('load',()=>{if(sessionStorage.getItem('tok'))boot();else{API.warm();showLogin()}});
