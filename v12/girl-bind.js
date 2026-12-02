// v12.34 小姐裝置綁定（一次性 QR／連結）與每日台數對帳報表
(function(global){
function lvNow(){
  try{if(global.Cloud&&typeof Cloud.lv==='function'){const n=Cloud.lv();if(n||n===0)return n}}catch(e){}
  try{return typeof lvl==='function'?lvl():(typeof staffLv==='function'?staffLv():0)}catch(e){return 0}
}
function canView(){return lvNow()>=2}
function need(n,what){
  if(typeof needRole==='function')return needRole(n,what);
  if(lvNow()>=n)return true;
  alert('需幹部以上'+(what?'（'+what+'）':''));
  return false;
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function yenName(n){n=String(n||'');return n==='特殊'?'冠廷':n}
function bidNow(){return typeof currentBranch==='function'?currentBranch():'xindian'}
function branchName(id){return typeof branchText==='function'?branchText(id||bidNow()):(id||'新店')}
function girlName(id){
  try{
    if(typeof G==='function'){const g=G(id);if(g)return (typeof gNick==='function'?gNick(g):(g.name||g.nm||id))}
    if(typeof gNick==='function'){const live=(typeof girlsHere==='function'?girlsHere():[]).find(x=>String(x.id)===String(id));if(live)return gNick(live)}
  }catch(e){}
  return String(id||'');
}
function taipeiNow(){return new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}
function taipeiText(ms,fallback){
  if(fallback)return fallback;
  if(!ms)return '';
  try{return new Date(+ms).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}catch(e){return String(ms)}
}
function page(html){
  if(typeof pageOpen==='function')pageOpen(`<div class="gb">${html}</div>`,{reopen:page._reopen,print:true});
  else document.body.innerHTML=html;
}
function girlUrl(token){
  const base=(global.Cloud&&typeof Cloud.girlPageUrl==='function')?Cloud.girlPageUrl()
    :(location.origin+location.pathname.replace(/index\.html$/,'').replace(/\/?$/,'/')+'girl/');
  const root=String(base).replace(/\?.*$/,'').replace(/\/?$/,'/');
  return root+'?bind='+encodeURIComponent(token);
}
function loadQr(){
  return new Promise((res,rej)=>{
    if(global.qrcode)return res();
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
    s.onload=()=>res();s.onerror=()=>rej(new Error('無法載入 QR 套件'));
    document.head.appendChild(s);
  });
}
function drawQr(el,text){
  if(!el||!global.qrcode){if(el)el.textContent=text;return}
  const qr=global.qrcode(0,'M');
  qr.addData(text);qr.make();
  el.innerHTML=qr.createSvgTag(5,2);
  const svg=el.querySelector('svg');
  if(svg){svg.style.width='min(72vw,280px)';svg.style.height='auto';svg.style.background='#fff'}
}

const ST={list:[],logs:[],tokens:[],busy:false,err:'',msg:'',qr:null,filter:'live',month:'',days:30};

function liveGirls(){
  const all=typeof girlsHere==='function'?girlsHere():(global.S&&S.girls)||[];
  return (all||[]).filter(g=>g&&g.id&&!g.gone);
}
function bindDispName(g){
  const n=typeof gNick==='function'?gNick(g):(g&&(g.name||g.nm))||((g&&g.id)||'');
  return n==='特殊'?'冠廷':n;
}
function sortBindGirls(list){
  const mode=(typeof rosterSortMode==='function'?rosterSortMode():'name');
  return (list||[]).slice().sort((a,b)=>{
    if(mode==='id')return String(a.id).localeCompare(String(b.id),undefined,{numeric:true});
    const c=String(bindDispName(a)).localeCompare(String(bindDispName(b)),'zh-Hant',{numeric:true,sensitivity:'base'});
    return c||String(a.id).localeCompare(String(b.id),undefined,{numeric:true});
  });
}
function bindOf(girlId,binds){
  return (binds||[]).find(b=>String(b.girlId)===String(girlId)&&!b.disabled)||null;
}

async function refresh(){
  ST.busy=true;ST.err='';
  renderList();
  try{
    if(!global.Cloud||typeof Cloud.listGirlBinds!=='function'){ST.err='雲端尚未就緒，請稍後再試。';ST.busy=false;renderList();return}
    const bid=bidNow();
    ST.list=await Cloud.listGirlBinds(bid);
    ST.tokens=await Cloud.listGirlBindTokens(bid);
    ST.logs=await Cloud.listGirlBindLogs(bid);
  }catch(e){ST.err='讀取失敗：'+(e&&e.message||e)}
  ST.busy=false;renderList();
}

function renderList(){ page._reopen=renderList;

  const bid=bidNow();
  const binds=ST.list||[];
  const girls=sortBindGirls(liveGirls());
  if(ST.sel&&!girls.some(g=>String(g.id)===String(ST.sel)))ST.sel='';
  const rows=girls.map(g=>{
    const b=bindOf(g.id,binds);
    const name=bindDispName(g);
    return `<button type=button class="gchip ${b?'is-lounge':'is-off'}${String(g.id)===String(ST.sel)?' on':''}" data-pick="${esc(g.id)}"><span class="gchip-id">${esc(g.id)}</span><b class="gchip-name">${esc(name)}</b><span class="gchip-st">${b?'已綁定':'未綁定'}</span></button>`;
  }).join('')||'<p class=hint roster-empty>目前分店名冊沒有在職小姐。<span class=vi>Danh sách chi nhánh này chưa có tiếp viên.</span></p>';
  const sg=ST.sel?girls.find(x=>String(x.id)===String(ST.sel)):null;
  const sb=sg?bindOf(sg.id,binds):null;
  const splat=sb?(sb.platform==='ios'?'iPhone':sb.platform==='android'?'Android':(sb.platform||'裝置')):'尚未綁定';
  const swhen=sb?taipeiText(sb.boundAt,sb.atTaipei):'';
  const slast=sb&&sb.lastSeen?('上次使用 '+taipeiText(sb.lastSeen,sb.lastAtTaipei)):'';
  const selHtml=sg?`<div class="roster-detail">
      <div class="roster-detail-h"><b>${esc(sg.id)}</b> ${esc(bindDispName(sg))} <span class="gchip-st">${sb?'已綁定':'未綁定'}</span></div>
      <div class="roster-detail-meta">${sb?esc(splat+(swhen?' · '+swhen:''))+(slast?' · '+slast:''):'尚未綁定手機'}<span class=vi>${sb?'Đã gắn thiết bị':'Chưa gắn điện thoại'}</span></div>
      <div class="roster-detail-act">
        ${sb?`<button type=button class=s data-unbind="${esc(sb.id||sb.uid)}" style="min-height:44px">解除綁定<span class=vi>Hủy gắn</span></button>`:''}
        <button type=button data-issue="${esc(sg.id)}" style="min-height:44px">${sb?'重新綁定':'產生綁定 QR'}<span class=vi>${sb?'Gắn lại':'Tạo mã QR'}</span></button>
        <button type=button class=s data-leave="${esc(sg.id)}" style="min-height:44px">離職解除<span class=vi>Nghỉ việc / hủy gắn</span></button>
      </div>
    </div>`:'';
  const left=sortBindGirls((typeof girlsHere==='function'?girlsHere():[]).filter(g=>g&&g.gone));
  const leftHtml=left.length?`<h3 style="margin-top:18px">已離職／不做（歷史台數保留）<span class=vi>Đã nghỉ việc (giữ số bàn cũ)</span></h3>
    <p class=hint>已解除所有綁定裝置，無法再報班。復職後必須重新掃 QR。<span class=vi>Đã hủy gắn máy, không điểm danh được. Đi làm lại phải quét QR mới.</span></p>
    <div class="gb-grid">${left.map(g=>{
      const name=bindDispName(g);
      return `<button type=button class="gchip is-gone" data-return="${esc(g.id)}"><span class="gchip-id">${esc(g.id)}</span><b class="gchip-name">${esc(name)}</b><span class="gchip-st">復職</span></button>`;
    }).join('')}</div>`:'';
  const logs=(ST.logs||[]).slice(0,40).map(l=>{

    const act=l.action==='issue'?'發出綁定碼':l.action==='bind'?'完成綁定':l.action==='unbind'?'解除綁定':l.action==='revoke'?'作廢綁定碼':(l.action||'');
    return `<div class=hint style="padding:4px 0">${esc(taipeiText(l.at,l.atTaipei))}　${esc(l.girlId||'')} ${esc(l.name||'')}　${esc(act)}　${esc(yenName(l.byName||''))}</div>`;
  }).join('')||'<p class=hint>尚無綁定紀錄。<span class=vi>Chưa có nhật ký gắn máy.</span></p>';
  page(`<h2>綁定手機報班 <small style="font-size:13px">（${esc(branchName(bid))}）</small></h2>
    <p class=hint>幹部以上可為目前分店的小姐（依編號）產生一次性綁定 QR／連結，約 30 分鐘內、只能用一次。小姐用自己的手機掃描後，之後打開報班頁會直接進她的報班。身分跟著編號，改名不會掉綁定。換手機請先解除再重新綁定。Google 登入與編號密碼仍可當後備。<span class=vi>Cán bộ trở lên tạo mã QR dùng một lần (khoảng 30 phút). Tiếp viên quét bằng điện thoại của mình, lần sau mở trang điểm danh sẽ vào thẳng tài khoản của cô ấy. Đổi tên không mất liên kết. Đăng nhập Google / mã số vẫn dùng được.</span></p>
    ${ST.busy?'<p class=hint>讀取中…<span class=vi>Đang tải…</span></p>':''}
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${ST.msg?`<p class=ok>${esc(ST.msg)}</p>`:''}
    <div class="gb-grid">${rows}</div>${selHtml}
    ${leftHtml}
    <h3 style="margin-top:20px">綁定紀錄<span class=vi>Nhật ký gắn máy</span></h3>
    <div>${logs}</div>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button type=button class=s id=gbReload style="min-height:44px">重新整理<span class=vi>Tải lại</span></button>
      <button type=button class=s id=gbTai style="min-height:44px">小姐台數對帳<span class=vi>Đối chiếu số bàn</span></button>
      <button type=button class=s id=gbBack style="min-height:44px">返回<span class=vi>Quay lại</span></button>
    </div>`);
  document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{const id=b.getAttribute('data-pick');ST.sel=(ST.sel===id)?'':id;renderList()});
  document.querySelectorAll('[data-issue]').forEach(b=>b.onclick=()=>issueBind(b.getAttribute('data-issue')));
  document.querySelectorAll('[data-unbind]').forEach(b=>b.onclick=()=>doUnbind(b.getAttribute('data-unbind')));
  document.querySelectorAll('[data-leave]').forEach(b=>b.onclick=()=>doLeave(b.getAttribute('data-leave')));
  document.querySelectorAll('[data-return]').forEach(b=>b.onclick=()=>doReturn(b.getAttribute('data-return')));
  const rel=document.getElementById('gbReload');if(rel)rel.onclick=()=>refresh();
  const tai=document.getElementById('gbTai');if(tai)tai.onclick=()=>openGirlTaiReport();
  const back=document.getElementById('gbBack');if(back)back.onclick=()=>{if(typeof pageClose==='function')pageClose()};
}

async function issueBind(girlId){
  if(!need(2,'綁定手機'))return;
  const exist=bindOf(girlId,ST.list||[]);
  if(exist&&!confirm('編號 '+girlId+' 已有綁定裝置。產生新 QR 前請先確認舊手機不再使用；發出後舊綁定仍有效，直到你按「解除綁定」。是否繼續只發新碼？\nSố '+girlId+' đã gắn máy. Mã mới không tự hủy máy cũ.'))return;
  ST.busy=true;ST.err='';ST.msg='';renderList();
  try{
    if(!global.Cloud||typeof Cloud.issueGirlBind!=='function')throw new Error('雲端尚未就緒');
    const rec=await Cloud.issueGirlBind(girlId);
    ST.qr=rec;
    ST.msg='已產生綁定碼，請讓小姐在 30 分鐘內用自己的手機掃描。';
    await showQr(rec);
    await refresh();
  }catch(e){ST.busy=false;ST.err=String(e&&e.message||e);renderList()}
}

async function showQr(rec){ page._reopen=function(){showQr(rec)};

  const url=rec.url||girlUrl(rec.token);
  const exp=taipeiText(rec.expiresAtMs);
  const name=girlName(rec.girlId)+'（'+rec.girlId+'）';
  page(`<h2>綁定 QR：${esc(name)}</h2>
    <p class=hint>請用這位小姐自己的手機相機或報班頁掃描。連結 30 分鐘內有效，且只能用一次。不要把連結傳到群組。<span class=vi>Dùng điện thoại của chính tiếp viên này để quét. Mã có hiệu lực 30 phút, chỉ dùng một lần. Đừng gửi link vào nhóm.</span></p>
    <div id=gbQr style="text-align:center;margin:12px 0;background:#fff;padding:12px;border-radius:12px;display:inline-block"></div>
    <p style="word-break:break-all;font-size:13px"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
    <p class=hint>有效至 ${esc(exp)}（台北時間）<span class=vi>Hết hạn ${esc(exp)}</span></p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap">
      <button type=button id=gbCopy style="min-height:44px">複製連結<span class=vi>Sao chép liên kết</span></button>
      <button type=button class=s id=gbBackList style="min-height:44px">回綁定清單<span class=vi>Về danh sách</span></button>
    </div>`);
  try{await loadQr();drawQr(document.getElementById('gbQr'),url)}catch(e){
    const el=document.getElementById('gbQr');if(el)el.innerHTML='<p class=hint>QR 圖無法顯示，請改用上方連結。</p>';
  }
  const cp=document.getElementById('gbCopy');
  if(cp)cp.onclick=async()=>{
    try{await navigator.clipboard.writeText(url);alert('已複製連結')}catch(e){prompt('請手動複製：',url)}
  };
  const back=document.getElementById('gbBackList');if(back)back.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(refresh);else refresh()};
}

async function doUnbind(uid){
  if(!need(2,'解除綁定'))return;
  if(!uid)return;
  const b=(ST.list||[]).find(x=>String(x.id||x.uid)===String(uid));
  const label=b?((b.girlId||'')+' '+(b.name||'')):uid;
  if(!confirm('確定解除「'+label+'」的裝置綁定？換新手機後再產生新的 QR。\nHủy gắn thiết bị của '+label+'?'))return;
  try{
    await Cloud.unbindGirl(uid);
    ST.msg='已解除綁定。舊手機再打開報班頁會回到登入畫面。';
    await refresh();
  }catch(e){ST.err='解除失敗：'+(e&&e.message||e);renderList()}
}

function openGirlBinds(girlId){
  if(!need(2,'綁定手機報班'))return;
  ST.qr=null;ST.msg='';ST.err='';
  refresh().then(()=>{if(girlId)issueBind(girlId)});
}

function curMonth(){
  if(ST.month)return ST.month;
  try{
    if(typeof bizDay==='function')return bizDay(typeof now==='function'?now():Date.now()).slice(0,7);
  }catch(e){}
  const t=new Date();
  return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0');
}
function daysOfMonth(ym){
  const [y,m]=String(ym||'').split('-').map(Number);
  if(!y||!m)return [];
  const last=new Date(y,m,0).getDate();
  const out=[];
  for(let d=1;d<=last;d++)out.push(ym+'-'+String(d).padStart(2,'0'));
  return out;
}
function taiCell(id,day){
  try{
    if(global.S&&S.openDay===day&&typeof girlDay==='function'){
      const r=girlDay(id,day);return {tai:+(r&&r.tai)||0,priv:+(r&&r.priv)||0,order:+(r&&(r.obN||r.order))||0,sessions:0};
    }
    const rec=(global.S&&S.hist&&S.hist[day])||null;
    const g=rec&&rec.girls&&rec.girls[id];
    if(g)return {tai:+g.tai||0,priv:+g.priv||0,order:+(g.order||g.obN||0),sessions:Array.isArray(rec.rows)?rec.rows.filter(r=>r&&(r.girls||[]).includes(id)).length:0};
    if(typeof girlDay==='function'){const r=girlDay(id,day);return {tai:+(r&&r.tai)||0,priv:+(r&&r.priv)||0,order:+(r&&(r.obN||r.order))||0,sessions:0}}
  }catch(e){}
  return {tai:0,priv:0,order:0,sessions:0};
}

function openGirlTaiReport(month){
  if(!need(2,'小姐台數對帳'))return;
  ST.month=month||curMonth();
  try{if(global.Cloud&&typeof Cloud.publishGirlHistRange==='function')Cloud.publishGirlHistRange(ST.month)}catch(e){}
  renderTaiReport();
}

function renderTaiReport(){ page._reopen=renderTaiReport;

  const ym=ST.month||curMonth();
  const days=daysOfMonth(ym);
  const girls=liveGirls();
  const today=(typeof bizDay==='function'?bizDay(typeof now==='function'?now():Date.now()):'');
  const body=girls.map(g=>{
    const name=typeof gNick==='function'?gNick(g):(g.name||g.id);
    let sum=0;
    const cells=days.map(d=>{
      const c=taiCell(g.id,d);
      sum+=c.tai||0;
      const dim=!c.tai?'style="color:#666"':'';
      return `<td ${dim}>${c.tai||''}</td>`;
    }).join('');
    return `<tr><th style="text-align:left;white-space:nowrap">${esc(g.id)} ${esc(name)}</th>${cells}<td><b>${sum||''}</b></td></tr>`;
  }).join('')||'<tr><td colspan="40">目前分店沒有在職小姐</td></tr>';
  const head=days.map(d=>`<th>${d.slice(8)}</th>`).join('');
  const prev=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  const next=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  page(`<h2>小姐台數對帳 <small style="font-size:13px">（${esc(branchName(bidNow()))}　${esc(ym)}）</small></h2>
    <p class=hint>每位小姐、每個營業日的坐台數，方便之後調資料對帳。數字來自當日排檯／日結資料。今日欄會隨現場更新。可匯出 CSV。<span class=vi>Số bàn mỗi tiếp viên theo ngày, để đối chiếu. Có thể xuất CSV.</span></p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <button type=button class=s id=trPrev style="min-height:44px">上月<span class=vi>Tháng trước</span></button>
      <b>${esc(ym)}</b>
      <button type=button class=s id=trNext style="min-height:44px">下月<span class=vi>Tháng sau</span></button>
      <button type=button id=trCsv style="min-height:44px">匯出 CSV<span class=vi>Xuất CSV</span></button>
      <button type=button class=s id=trPay style="min-height:44px">小姐台數（薪資）<span class=vi>Lương theo bàn</span></button>
      <button type=button class=s id=trBind style="min-height:44px">綁定手機<span class=vi>Gắn điện thoại</span></button>
    </div>
    <div class=tw>
      <table class=sch>
        <tr><th>編號／藝名</th>${head}<th>合計</th></tr>
        ${body}
      </table>
    </div>
    <p class=hint style="margin-top:8px">今日營業日：${esc(today||'—')}。詳細包廂／番次時間在小姐報班頁也可看到。<span class=vi>Chi tiết phòng / giờ cũng hiện trên trang điểm danh.</span></p>`);
  const p=document.getElementById('trPrev');if(p)p.onclick=()=>openGirlTaiReport(prev);
  const n=document.getElementById('trNext');if(n)n.onclick=()=>openGirlTaiReport(next);
  const c=document.getElementById('trCsv');if(c)c.onclick=()=>exportTaiCsv(ym,days,girls);
  const pay=document.getElementById('trPay');if(pay)pay.onclick=()=>{if(typeof openGirlPay==='function')openGirlPay()};
  const b=document.getElementById('trBind');if(b)b.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(openGirlBinds);else openGirlBinds()};
}

function exportTaiCsv(ym,days,girls){
  const lines=[['編號','藝名'].concat(days).concat(['合計']).map(csvEsc).join(',')];
  girls.forEach(g=>{
    const name=typeof gNick==='function'?gNick(g):(g.name||g.id);
    let sum=0;
    const cells=days.map(d=>{const t=taiCell(g.id,d).tai||0;sum+=t;return t||''});
    lines.push([g.id,name].concat(cells).concat([sum||'']).map(csvEsc).join(','));
  });
  const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='小姐台數對帳-'+branchName(bidNow())+'-'+ym+'.csv';
  a.click();
}
function csvEsc(v){
  const s=String(v??'');
  return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}


async function doLeave(girlId){
  if(!need(2,'離職解除'))return;
  if(!girlId)return;
  const name=girlName(girlId);
  if(!confirm('確定將「'+girlId+' '+name+'」標為離職／不做？會立刻解除她所有已綁手機，她不能再報班。歷史報班與坐台紀錄會保留，方便對帳。復職後必須重新掃 QR。\nĐánh dấu nghỉ việc, hủy mọi máy đã gắn, giữ số bàn cũ.'))return;
  try{
    const r=await Cloud.markGirlLeft(girlId);
    if(r&&r.cancelled)return;
    ST.msg='已離職解除「'+(r&&r.name||name)+'」，綁定已撤銷'+(r&&r.revoked?(' '+r.revoked+' 組'):'')+'。';
    await refresh();
  }catch(e){ST.err='離職解除失敗：'+(e&&e.message||e);renderList()}
}
async function doReturn(girlId){
  if(!need(2,'復職'))return;
  if(!girlId)return;
  const name=girlName(girlId);
  if(!confirm('確定讓「'+girlId+' '+name+'」復職？舊手機綁定不會恢復，必須重新產生 QR 給她掃。\nĐi làm lại phải quét QR mới.'))return;
  try{
    const r=await Cloud.restoreGirl(girlId);
    ST.msg='已復職「'+(r&&r.name||name)+'」。請按「產生綁定 QR」讓她用新手機（或原手機）重新綁定。';
    await refresh();
  }catch(e){ST.err='復職失敗：'+(e&&e.message||e);renderList()}
}
function markGirlLeftUI(id){
  if(!need(2,'離職解除'))return;
  ST.qr=null;ST.msg='';ST.err='';
  doLeave(id);
}
function restoreGirlUI(id){
  if(!need(2,'復職'))return;
  ST.qr=null;ST.msg='';ST.err='';
  doReturn(id);
}

function hookImportRoster(){
  try{
    if(typeof importRoster!=='function'||importRoster._bindHook)return;
    const orig=importRoster;
    const w=function(txt,silent){
      const d=orig.apply(this,arguments);
      try{
        if(d&&d.gone&&d.gone.length&&global.Cloud&&typeof Cloud.revokeGirlDevices==='function'){
          d.gone.forEach(g=>{
            const id=g&&g.id;
            if(!id)return;
            Cloud.revokeGirlDevices(id,{reason:'leave'}).catch(e=>console.warn('revoke after roster',e));
          });
        }
      }catch(e){}
      return d;
    };
    w._bindHook=true;global.importRoster=w;
  }catch(e){}
}

function hookPublish(){
  try{
    if(typeof closeDay==='function'&&!closeDay._histHook){
      const orig=closeDay;
      const w=function(d,how){const r=orig.apply(this,arguments);try{if(global.Cloud&&Cloud.publishGirlHist)Cloud.publishGirlHist(d)}catch(e){}return r};
      w._histHook=true;global.closeDay=w;
    }
    if(typeof applySheet==='function'&&!applySheet._histHook){
      const orig=applySheet;
      const w=function(p,pol){const r=orig.apply(this,arguments);try{const d=p&&p.day;if(d&&global.Cloud&&Cloud.publishGirlHist)Cloud.publishGirlHist(d)}catch(e){}return r};
      w._histHook=true;global.applySheet=w;
    }
  }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{hookPublish();hookImportRoster()});
else{hookPublish();hookImportRoster()}
setTimeout(()=>{hookPublish();hookImportRoster()},1500);

global.openGirlBinds=openGirlBinds;
global.openGirlBind=function(id){openGirlBinds(id)};
global.openGirlTaiReport=openGirlTaiReport;
global.openGirlAttendStats=openGirlAttendStats;

function openGirlAttendStats(month){
  if(!need(2,'小姐報班統計'))return;
  ST.attMonth=month||curMonth();
  renderAttendStats();
}
function renderAttendStats(){ page._reopen=renderAttendStats;
  const ym=ST.attMonth||curMonth();
  const days=daysOfMonth(ym);
  const girls=typeof sortBindGirls==='function'?sortBindGirls(liveGirls()):liveGirls();
  const lines=[];
  const body=girls.map(g=>{
    const name=typeof bindDispName==='function'?bindDispName(g):(typeof gNick==='function'?gNick(g):(g.name||g.id));
    const nm=name==='特殊'?'冠廷':name;
    let early=0,normal=0,work=0,leave=0;
    const notes=[];
    days.forEach(d=>{
      const att=((S.att||{})[d]||{})[g.id]||((S.hist&&S.hist[d]&&S.hist[d].att)||{})[g.id];
      if(att==='上班')work++;
      else if(att==='請假')leave++;
      const meta=(((S.clockOutMeta||{})[d])||{})[g.id]||((S.hist&&S.hist[d]&&S.hist[d].clockOutMeta)||{})[g.id];
      if(meta&&meta.kind==='early'){early++;if(meta.reason||meta.at)notes.push(d.slice(5)+(meta.at&&typeof hm==='function'?' '+hm(meta.at):'')+(meta.reason?' '+meta.reason:'')+(meta.by?' · '+meta.by:''))}
      else if(meta&&meta.kind==='normal')normal++;
    });
    lines.push({id:g.id,name:nm,work,leave,early,normal,notes});
    return `<tr><td>${esc(g.id)}</td><td>${esc(nm)}</td><td>${work||''}</td><td>${leave||''}</td><td>${early||''}</td><td>${normal||''}</td><td style="font-size:12px;color:#bbb">${esc(notes.join('；'))}</td></tr>`;
  }).join('')||'<tr><td colspan="7">目前分店沒有在職小姐</td></tr>';
  const prev=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  const next=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  ST._attLines=lines;
  page(`<h2>小姐報班統計 <small style="font-size:13px">（${esc(branchName(bidNow()))}　${esc(ym)}）</small></h2>
    <p class=hint>幹部以上可看。提早下班仍計為上班天，不影響全勤。明細含時間、原因與登記人。<span class=vi>Cán bộ trở lên xem được. Về sớm vẫn tính ngày làm.</span></p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <button type=button class=s id=asPrev style="min-height:44px">上月<span class=vi>Tháng trước</span></button>
      <b>${esc(ym)}</b>
      <button type=button class=s id=asNext style="min-height:44px">下月<span class=vi>Tháng sau</span></button>
      <button type=button id=asCsv style="min-height:44px">匯出 CSV<span class=vi>Xuất CSV</span></button>
      <button type=button class=s id=asRep style="min-height:44px">月出勤報表<span class=vi>Chấm công tháng</span></button>
    </div>
    <div class=tw>
      <table class=sch>
        <tr><th>編號</th><th>名字</th><th>報班天</th><th>請假</th><th>提早下班</th><th>正常下班</th><th>提早明細</th></tr>
        ${body}
      </table>
    </div>`);
  const pbtn=document.getElementById('asPrev');if(pbtn)pbtn.onclick=()=>openGirlAttendStats(prev);
  const nbtn=document.getElementById('asNext');if(nbtn)nbtn.onclick=()=>openGirlAttendStats(next);
  const c=document.getElementById('asCsv');if(c)c.onclick=()=>{
    const rows=[['編號','名字','報班天','請假','提早下班','正常下班','提早明細']];
    (ST._attLines||[]).forEach(r=>rows.push([r.id,r.name,r.work,r.leave,r.early,r.normal,(r.notes||[]).join('；')]));
    const csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='小姐報班統計-'+branchName(bidNow())+'-'+ym+'.csv';a.click();
  };
  const r=document.getElementById('asRep');if(r)r.onclick=()=>{if(typeof openReport==='function')openReport()};
}

global.markGirlLeftUI=markGirlLeftUI;
global.restoreGirlUI=restoreGirlUI;
})(typeof window!=='undefined'?window:this);
