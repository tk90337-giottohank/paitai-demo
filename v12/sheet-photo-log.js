// v12.32 傳統排檯表照片紀錄（依營業日＋分店備查；除老闆+外不可刪）
(function(global){
function lvNow(){
  try{if(global.Cloud&&typeof Cloud.lv==='function'){const n=Cloud.lv();if(n||n===0)return n}}catch(e){}
  try{return typeof lvl==='function'?lvl():(typeof staffLv==='function'?staffLv():0)}catch(e){return 0}
}
function need(n,what){
  if(n>=5){
    if(lvNow()>=5)return true;
    alert('需老闆以上才能'+(what||'刪除排檯表照片')+'。');
    return false;
  }
  if(typeof needRole==='function')return needRole(n,what);
  if(lvNow()>=n)return true;
  alert('需幹部以上'+(what?'（'+what+'）':''));
  return false;
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function yenName(n){n=String(n||'');return n==='特殊'?'冠廷':n}
function bidNow(){return typeof currentBranch==='function'?currentBranch():'xindian'}
function branchName(id){return typeof branchText==='function'?branchText(id||bidNow()):(id||'新店')}
function taipeiText(ms,fallback){
  if(fallback)return fallback;
  if(!ms)return '';
  try{return new Date(+ms).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}catch(e){return String(ms)}
}
function page(html){
  if(typeof pageOpen==='function')pageOpen(`<div class="spl">${html}</div>`,{reopen:page._reopen,print:true});
  else document.body.innerHTML=html;
}

const ST={list:[],busy:false,err:'',msg:'',day:'',branch:'',cur:null,photos:[]};

async function refresh(){
  ST.busy=true;ST.err='';
  renderList();
  try{
    if(!global.Cloud||typeof Cloud.listSheetImports!=='function'){ST.err='雲端尚未就緒，請稍後再試。';ST.busy=false;renderList();return}
    ST.list=await Cloud.listSheetImports();
  }catch(e){ST.err='讀取失敗：'+(e&&e.message||e)}
  ST.busy=false;renderList();
}

function filtered(){
  const bid=ST.branch||'';
  const day=ST.day||'';
  return (ST.list||[]).filter(r=>{
    if(day&&String(r.day||'')!==day)return false;
    if(bid&&String(r.branchId||'')&&String(r.branchId)!==bid)return false;
    return true;
  });
}
function daysInList(){
  const s=new Set();
  (ST.list||[]).forEach(r=>{if(r.day)s.add(r.day)});
  return [...s].sort().reverse();
}

function renderList(){ page._reopen=renderList;

  const items=filtered();
  const days=daysInList();
  const branches=(typeof branches==='function'?branches():[{id:'xindian',name:'新店'},{id:'other',name:'另一間店'}]);
  const rows=items.map(r=>{
    const n=+r.photoCount||0;
    const when=taipeiText(r.createdAt,r.atTaipei);
    const br=r.branchName||(r.branchId?branchName(r.branchId):'（未標分店）');
    const drive=r.driveSynced?'已同步雲端硬碟':'尚未同步雲端硬碟';
    return `<div class=arc-card style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid #333">
      <div><b>${esc(r.day||'（無日期）')}</b>　${esc(br)}
        <div class=hint style="color:#aaa;font-size:13px">${esc(when)}　${esc(yenName(r.byName||''))}　照片 ${n}　${esc(r.status||'')}　${esc(drive)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type=button data-open="${esc(r.id)}" style="min-height:44px">查看照片<span class=vi>Xem ảnh</span></button>
        ${lvNow()>=5?`<button type=button class=s data-del="${esc(r.id)}" style="min-height:44px">刪除<span class=vi>Xóa</span></button>`:''}
      </div>
    </div>`;
  }).join('')||'<p class=hint>還沒有排檯表照片紀錄。幹部或店長匯入／辨識傳統排檯表時，原圖會自動依營業日與分店留下來。<span class=vi>Chưa có ảnh bảng xếp bàn. Ảnh gốc sẽ được lưu theo ngày và chi nhánh khi nhập.</span></p>';
  page(`<h2>排檯表照片紀錄</h2>
    <p class=hint>店長／幹部匯入或辨識傳統排檯表時，原始照片會依營業日與分店留存備查。幹部以上可查看；只有老闆或冠廷可以刪除。系統在 Spark 免費方案，照片存在 Firestore（壓縮分塊，每份文件小於 1MB），並由每日雲端硬碟同步當異地備份；沒有使用 Firebase Storage，也不升級付費方案。<span class=vi>Ảnh gốc bảng xếp bàn được lưu theo ngày và chi nhánh. Chỉ chủ quán trở lên mới xóa được.</span></p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0">
      <label>營業日 <select id=spDay style="min-height:44px"><option value="">全部</option>${days.map(d=>`<option value="${esc(d)}" ${ST.day===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label>
      <label>分店 <select id=spBr style="min-height:44px"><option value="">全部分店</option>${branches.map(b=>`<option value="${esc(b.id)}" ${ST.branch===b.id?'selected':''}>${esc(b.name||b.id)}</option>`).join('')}</select></label>
    </div>
    ${ST.busy?'<p class=hint>讀取中…</p>':''}
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${ST.msg?`<p class=ok>${esc(ST.msg)}</p>`:''}
    <div>${rows}</div>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button type=button class=s id=spReload style="min-height:44px">重新整理<span class=vi>Tải lại</span></button>
      <button type=button class=s id=spImp style="min-height:44px">匯入傳統排檯表<span class=vi>Nhập bảng</span></button>
      <button type=button class=s id=spArc style="min-height:44px">匯入校對<span class=vi>Đối chiếu nhập</span></button>
      <button type=button class=s id=spBack style="min-height:44px">返回<span class=vi>Quay lại</span></button>
    </div>`);
  const day=document.getElementById('spDay');if(day)day.onchange=()=>{ST.day=day.value;renderList()};
  const br=document.getElementById('spBr');if(br)br.onchange=()=>{ST.branch=br.value;renderList()};
  document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(b.getAttribute('data-open')));
  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>doDelete(b.getAttribute('data-del')));
  const rel=document.getElementById('spReload');if(rel)rel.onclick=()=>refresh();
  const imp=document.getElementById('spImp');if(imp)imp.onclick=()=>{if(typeof openPaperImport==='function')openPaperImport()};
  const arc=document.getElementById('spArc');if(arc)arc.onclick=()=>{if(typeof openImportArchive==='function')openImportArchive()};
  const back=document.getElementById('spBack');if(back)back.onclick=()=>{if(typeof pageClose==='function')pageClose()};
}

async function openDetail(id){
  if(!need(2,'查看排檯表照片'))return;
  ST.busy=true;ST.err='';ST.cur=null;ST.photos=[];
  page._reopen=function(){openDetail(id)};
  page('<h2>排檯表照片</h2><p class=hint>讀取中…</p>');
  try{
    const rec=(ST.list||[]).find(x=>x.id===id)||(Cloud.getSheetImport?await Cloud.getSheetImport(id):null);
    ST.cur=rec||{id};
    ST.photos=await Cloud.getSheetImportPhotos(id);
  }catch(e){ST.err='讀取照片失敗：'+(e&&e.message||e)}
  ST.busy=false;renderDetail();
}

function renderDetail(){
  if(ST.cur&&ST.cur.id)page._reopen=function(){openDetail(ST.cur.id)};
  const rec=ST.cur||{};
  const thumbs=(ST.photos||[]).filter(p=>p.dataUrl).map((p,i)=>`<figure style="margin:0 0 16px"><img src="${p.dataUrl}" alt="${esc(p.name||('原圖'+(i+1)))}" style="max-width:100%;height:auto;border-radius:8px;background:#111"><figcaption class=hint>${esc(p.name||('照片 '+(i+1)))}${p.w&&p.h?'　'+p.w+'×'+p.h:''}</figcaption></figure>`).join('')
    ||'<p class=hint>這筆沒有可顯示的原圖（可能還在上傳，或只留下文字匯入）。<span class=vi>Không có ảnh gốc để xem.</span></p>';
  const br=rec.branchName||(rec.branchId?branchName(rec.branchId):'（未標分店）');
  page(`<h2>排檯表照片　${esc(rec.day||'')}　${esc(br)}</h2>
    <p class=hint>${esc(taipeiText(rec.createdAt,rec.atTaipei))}　${esc(yenName(rec.byName||''))}　${esc(rec.status||'')}　${rec.driveSynced?'已同步雲端硬碟':'尚未同步雲端硬碟'}
      <span class=vi>Ảnh gốc lưu để đối chiếu, không xóa trừ chủ quán.</span></p>
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    <div>${thumbs}</div>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      ${lvNow()>=5?`<button type=button class=s id=spDel style="min-height:44px;background:#c33">刪除這組照片<span class=vi>Xóa bộ ảnh này</span></button>`:''}
      <button type=button class=s id=spBackList style="min-height:44px">回照片清單<span class=vi>Về danh sách</span></button>
    </div>`);
  const del=document.getElementById('spDel');if(del)del.onclick=()=>doDelete(rec.id);
  const back=document.getElementById('spBackList');if(back)back.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(renderList);else renderList()};
}

async function doDelete(id){
  if(!need(5,'刪除排檯表照片'))return;
  if(!id)return;
  if(!confirm('確定刪除這組排檯表照片？系統內無法還原。若已同步到雲端硬碟，那裡可能還有副本。\nXóa bộ ảnh này? Không khôi phục được trong hệ thống.'))return;
  try{
    await Cloud.deleteSheetImport(id);
    ST.msg='已刪除這組照片。';
    ST.cur=null;ST.photos=[];
    ST.list=(ST.list||[]).filter(x=>x.id!==id);
    renderList();
  }catch(e){alert('刪除失敗：'+(e&&e.message||e))}
}

function openSheetPhotoLog(){
  if(!need(2,'排檯表照片紀錄'))return;
  ST.msg='';ST.err='';ST.cur=null;ST.day='';ST.branch=bidNow();
  refresh();
}

global.openSheetPhotoLog=openSheetPhotoLog;
})(typeof window!=='undefined'?window:this);
