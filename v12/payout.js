// v12.35–v12.36 當日領錢簽收（仲介介紹費、櫃檯寄放與店家補貼）（小姐／少爺／公主；幹部發放、本人或現場確認）
(function(global){
function lvNow(){
  try{if(global.Cloud&&typeof Cloud.lv==='function'){const n=Cloud.lv();if(n||n===0)return n}}catch(e){}
  try{return typeof lvl==='function'?lvl():(typeof staffLv==='function'?staffLv():0)}catch(e){return 0}
}
function canFixLocked(){
  if(lvNow()>=4)return true;
  try{if(global.Cloud&&typeof Cloud.canFixLockedPay==='function')return !!Cloud.canFixLockedPay()}catch(e){}
  try{const p=global.Cloud&&Cloud.prof&&Cloud.prof();return lvNow()>=2&&!!(p&&p.canAdjustLockedPay)}catch(e){return false}
}
function need(n,what){
  if(typeof needRole==='function')return needRole(n,what);
  if(lvNow()>=n)return true;
  alert('權限不足'+(what?'（'+what+'）':''));
  return false;
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function yenName(n){n=String(n||'');return n==='特殊'?'冠廷':n}
function bidNow(){return typeof currentBranch==='function'?currentBranch():'xindian'}
function branchName(id){return typeof branchText==='function'?branchText(id||bidNow()):(id||'新店')}
function dayNow(){
  try{if(global.S&&S.openDay)return S.openDay;
    if(typeof bizDay==='function')return bizDay(typeof now==='function'?now():Date.now())}catch(e){}
  const t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
}
function taipeiText(ms,fallback){
  if(fallback)return fallback;
  if(!ms)return '';
  try{return new Date(+ms).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}catch(e){return String(ms)}
}
function yen(v){const n=Math.round(+v||0),s=n<0?'-':'';return s+Math.abs(n).toLocaleString('zh-Hant')}
function page(html){
  if(typeof pageOpen==='function')pageOpen(`<div class="payw">${html}</div>`,{reopen:page._reopen,print:true});
  else document.body.innerHTML=html;
}
function zv(zh,vi){return `${zh}<span class=vi>${vi}</span>`}
function payId(day,kind,id,bid){return String(day)+'_'+kind+'_'+String(id)+'_'+(bid||bidNow())}
function stLabel(st){
  return st==='confirmed'?'已確認':st==='disputed'?'有異議':st==='paid'?'已發待確認':'未發';
}
function stVi(st){
  return st==='confirmed'?'Đã xác nhận':st==='disputed'?'Có khiếu nại':st==='paid'?'Đã phát, chờ xác nhận':'Chưa phát';
}
function stTh(st){
  return st==='confirmed'?'ยืนยันแล้ว':st==='disputed'?'มีข้อโต้แย้ง':st==='paid'?'จ่ายแล้ว รอการยืนยัน':'ยังไม่จ่าย';
}
function stColor(st){
  return st==='confirmed'?'#8d8':st==='disputed'?'#fc6':st==='paid'?'#9cf':'#aaa';
}
function locked(rec){return rec&&(rec.status==='confirmed')}
function totalOf(rec){
  const adj=(rec&&rec.adjustments)||[];
  return Math.round(+(rec&&rec.amount||0)+adj.reduce((a,x)=>a+(+x.amt||0),0));
}

function girlNick(g){
  if(typeof gNick==='function'&&g)return gNick(g);
  return String((g&&(g.name||g.nm))||'').replace(/^\s*\d+\s*號?\s*/,'')||((g&&g.id)||'');
}
function girlCandidates(day){
  const here=(typeof girlsHere==='function'?girlsHere():(global.S&&S.girls)||[]).filter(g=>g&&g.id&&!g.gone);
  const ck=((global.S&&S.checkin)||{})[day]||[];
  const onIds=new Set(ck.filter(c=>c&&c.on!==false).map(c=>String(c.id||c.girlId||'')));
  return here.filter(g=>{
    if(onIds.has(String(g.id)))return true;
    if(g.on&&day===((global.S&&S.openDay)||dayNow()))return true;
    try{if(typeof girlDay==='function'){const r=girlDay(g.id,day);if(r&&(r.tai||r.obN||r.total))return true}}catch(e){}
    return false;
  });
}
function defaultIntroRate(){
  const n=Math.round(+(ST.payCfg&&ST.payCfg.introFeeRate));
  return Number.isFinite(n)&&n>=0?n:100;
}
function settingFor(girlId,day){
  const bid=bidNow();
  const sid=bid+'_'+String(girlId);
  const cur=(ST.settings||[]).find(s=>String(s.girlId)===String(girlId)&&(s.branchId===bid||!s.branchId))||null;
  const hist=ST.settingHist[sid]||(cur&&ST.settingHist[cur.id])||[];
  const periods=[];
  hist.forEach(h=>periods.push(h));
  if(cur)periods.push(cur);
  const ok=periods.filter(p=>p&&p.effectiveFrom&&String(p.effectiveFrom)<=String(day))
    .sort((a,b)=>String(a.effectiveFrom).localeCompare(b.effectiveFrom)||((+a.at||+a.updatedAt||0)-(+b.at||+b.updatedAt||0)));
  const p=ok[ok.length-1];
  const def=defaultIntroRate();
  if(!p||!p.introOn)return {on:false,rate:def,agentName:'',agentCode:'',effectiveFrom:p&&p.effectiveFrom||''};
  const rate=Math.round(+p.rate);
  return {on:true,rate:Number.isFinite(rate)&&rate>=0?rate:def,agentName:p.agentName||'',agentCode:p.agentCode||'',effectiveFrom:p.effectiveFrom||''};
}
function linesOf(girlId,day){
  return (ST.lines||[]).filter(l=>String(l.girlId)===String(girlId)&&(!day||l.day===day)&&!l.voided);
}
function lineSums(girlId,day){
  const L=linesOf(girlId,day);
  const sum=ty=>L.filter(l=>l.type===ty).reduce((a,x)=>a+(+x.amt||0),0);
  return {hold:sum('hold'),tipHold:sum('tipHold'),subsidy:sum('subsidy'),list:L};
}
const PAY_KEYS={
  tai:{zh:'台費金額',vi:'Tiền bàn',th:'ค่าโต๊ะ'},
  intro:{zh:'介紹費',vi:'Phí môi giới',th:'ค่าแนะนำ'},
  hold:{zh:'寄放櫃檯',vi:'Tiền gửi quầy',th:'เงินฝากเคาน์เตอร์'},
  tipHold:{zh:'小費寄放',vi:'Tip gửi quầy',th:'ทิปฝากเคาน์เตอร์'},
  subsidy:{zh:'店家補貼',vi:'Cửa hàng hỗ trợ',th:'ร้านสนับสนุนเพิ่ม'},
  order:{zh:'訂番獎金',vi:'Thưởng đặt bàn',th:'โบนัสจอง'},
  adj:{zh:'預支／扣款／獎金',vi:'Tạm ứng / khấu trừ / thưởng',th:'เบิก / หัก / โบนัส'},
  manual:{zh:'手填差額',vi:'Chênh lệch điền tay',th:'ส่วนต่างกรอกมือ'}
};
function payItem(key,amt,extra){
  const m=PAY_KEYS[key]||{zh:key,vi:'',th:''};
  const label=m.zh+(extra||'');
  return {key,label,labelVi:m.vi,labelTh:m.th,amt:Math.round(+amt||0)};
}
function itemAmt(items,key){
  return (items||[]).filter(it=>it&&it.key===key).reduce((a,x)=>a+(+x.amt||0),0);
}
function formatPayItem(it){
  const zh=esc((it&&it.label)||(PAY_KEYS[it&&it.key]||{}).zh||'項目');
  const vi=esc((it&&it.labelVi)||(PAY_KEYS[it&&it.key]||{}).vi||'');
  return vi?zh+'<span class=vi>'+vi+'</span>':zh;
}
function girlSuggest(id,day){
  const items=[];
  let amount=0,tai=0,rate=0,manual=false;
  try{
    if(typeof girlDay==='function'){
      const r=girlDay(id,day);
      tai=+r.tai||0;rate=+(typeof C==='function'&&C().girlTaiRate)||0;
      const taiAmt=r.taiAmt!=null&&rate?+r.taiAmt:(rate?tai*rate:0);
      if(rate)items.push(payItem('tai',taiAmt,'（'+tai+' 台 × '+rate+'）'));
      else if(tai){items.push(payItem('tai',0,'（'+tai+' 台，每台抽成尚未設定）'));manual=true}
      else items.push(payItem('tai',0));
      if(r.obAmt)items.push(payItem('order',+r.obAmt||0,' × '+(r.obN||0)));
      if(r.adjAmt)items.push(payItem('adj',+r.adjAmt||0));
    }
  }catch(e){}
  const stg=settingFor(id,day);
  const intro=stg.on?-(tai*(+stg.rate||0)):0;
  if(stg.on)items.push(payItem('intro',intro,'（'+tai+' 台 × '+stg.rate+(stg.agentName?'，'+stg.agentName:'')+'）'));
  const ls=lineSums(id,day);
  if(ls.hold)items.push(payItem('hold',ls.hold));
  if(ls.tipHold)items.push(payItem('tipHold',ls.tipHold));
  if(ls.subsidy)items.push(payItem('subsidy',ls.subsidy));
  amount=Math.round(items.reduce((a,x)=>a+(+x.amt||0),0));
  if(!rate&&!amount&&!stg.on&&!ls.hold&&!ls.tipHold&&!ls.subsidy)manual=true;
  return {amount,items,tai,rate,manual,intro,introOn:!!stg.on,introRate:stg.on?stg.rate:0,agentName:stg.agentName||'',hold:ls.hold,tipHold:ls.tipHold,subsidy:ls.subsidy};
}
function staffOnShift(day){
  const all=(global.S&&S.staff)||[];
  const pay=(()=>{try{if(typeof staffPayGet==='function')return staffPayGet(day)}catch(e){}return (global.S&&S.staffPay&&S.staffPay[day])||null})();
  let ids=[];
  if(pay&&Array.isArray(pay.present)&&pay.present.length)ids=pay.present.slice();
  else{
    const punches=(global.HR&&HR.punches||[]).filter(x=>x&&x.day===day);
    ids=[...new Set(punches.map(p=>p.staffId).filter(Boolean))];
  }
  if(!ids.length)return [];
  const want=new Set(ids.map(String));
  return all.filter(s=>s&&want.has(String(s.id)));
}
function staffSuggest(id,day){
  const items=[];
  let amount=0,manual=true;
  try{
    if(typeof staffPayGet==='function'&&typeof staffPayCalc==='function'){
      const rec=staffPayGet(day),c=staffPayCalc(rec);
      if(c&&(rec.saved||c.tip||c.pay)){
        amount=Math.round(+c.pay||0);
        items.push({label:'日薪（小費分配）',amt:amount});
        if(c.tip)items.push({label:'當日小費總計 '+yen(c.tip)+'，可分配 '+yen(c.pool)+'，人數 '+(c.n||0),amt:0});
        manual=!rec.saved;
      }
    }
  }catch(e){}
  return {amount,items,manual};
}

const ST={day:'',tab:'all',list:[],busy:false,err:'',msg:'',cur:null,mine:[],spot:null,payCfg:null,settings:[],settingHist:{},lines:[],introMonth:''};

async function loadPayMeta(day){
  const bid=bidNow();
  ST.payCfg={introFeeRate:100};
  ST.settings=[];ST.lines=[];
  if(!global.Cloud)return;
  const jobs=[];
  if(typeof Cloud.getPaySettings==='function')jobs.push(Cloud.getPaySettings().then(v=>{ST.payCfg=v||ST.payCfg}).catch(()=>{}));
  if(typeof Cloud.listGirlPaySettings==='function')jobs.push(Cloud.listGirlPaySettings(bid).then(v=>{ST.settings=v||[]}).catch(()=>{}));
  if(typeof Cloud.listGirlPayLines==='function')jobs.push(Cloud.listGirlPayLines(day,bid).then(v=>{ST.lines=v||[]}).catch(()=>{}));
  await Promise.all(jobs);
  const need=(ST.settings||[]).filter(s=>s.effectiveFrom&&String(s.effectiveFrom)>String(day));
  if(need.length&&typeof Cloud.listGirlPaySettingHistory==='function'){
    await Promise.all(need.map(async s=>{
      const id=s.id||(s.branchId+'_'+s.girlId);
      try{ST.settingHist[id]=await Cloud.listGirlPaySettingHistory(id)}catch(e){ST.settingHist[id]=ST.settingHist[id]||[]}
    }));
  }
}
async function loadDay(day){
  ST.busy=true;ST.err='';
  renderMain();
  try{
    if(!global.Cloud||typeof Cloud.listPayouts!=='function'){ST.err='雲端尚未就緒，請稍後再試。';ST.busy=false;renderMain();return}
    ST.list=await Cloud.listPayouts(day,bidNow());
    await loadPayMeta(day);
  }catch(e){ST.err='讀取失敗：'+(e&&e.message||e)}
  ST.busy=false;renderMain();
}
function recOf(kind,id){
  const key=payId(ST.day,kind,id,bidNow());
  return (ST.list||[]).find(r=>r.id===key||(r.kind===kind&&String(r.personId)===String(id)))||null;
}
function mergeRows(){
  const day=ST.day;
  const girls=girlCandidates(day).map(g=>{
    const sug=girlSuggest(g.id,day);
    const rec=recOf('girl',g.id);
    return {kind:'girl',personId:g.id,name:girlNick(g),dept:'小姐',sug,rec,rowKey:'girl-'+g.id};
  });
  const staff=staffOnShift(day).map(s=>{
    const sug=staffSuggest(s.id,day);
    const rec=recOf('staff',s.id);
    const dept=(typeof staffDept==='function'?staffDept(s):(s.dept||'外場少爺'));
    return {kind:'staff',personId:s.id,name:s.name||s.id,dept,sug,rec,rowKey:'staff-'+s.id};
  });
  // include payouts that are no longer on today's live list
  (ST.list||[]).forEach(r=>{
    if(girls.some(x=>x.kind===r.kind&&String(x.personId)===String(r.personId)))return;
    if(staff.some(x=>x.kind===r.kind&&String(x.personId)===String(r.personId)))return;
    const bucket=r.kind==='girl'?girls:staff;
    bucket.push({kind:r.kind,personId:r.personId,name:r.name||r.personId,dept:r.dept||(r.kind==='girl'?'小姐':'少爺'),sug:{amount:+r.amount||0,items:r.breakdown||[],manual:false},rec:r,rowKey:(r.kind||'')+'-'+r.personId});
  });
  return {girls,staff};
}

function openDailyPayout(day){
  if(!need(2,'當日發薪'))return;
  ST.day=day||dayNow();ST.tab='all';ST.msg='';ST.err='';ST.cur=null;ST.spot=null;
  const go=()=>loadDay(ST.day);
  if(global.Cloud&&typeof Cloud.refreshPayPerm==='function')Cloud.refreshPayPerm().then(go).catch(go);
  else go();
}

function counts(rows){
  const all=rows.girls.concat(rows.staff);
  const c={unpaid:0,paid:0,confirmed:0,disputed:0,sum:0,paidSum:0,confirmedSum:0};
  all.forEach(x=>{
    const st=(x.rec&&x.rec.status)||'unpaid';
    const amt=x.rec?totalOf(x.rec):(x.sug&&x.sug.amount||0);
    c[st]=(c[st]||0)+1;
    c.sum+=amt;
    if(st==='paid'||st==='confirmed'||st==='disputed')c.paidSum+=amt;
    if(st==='confirmed')c.confirmedSum+=amt;
  });
  c.n=all.length;
  return c;
}

function renderMain(){ page._reopen=renderMain;

  if(ST.spot){renderSpot();return}
  if(ST.cur&&ST.cur.mode==='detail'){renderDetail();return}
  const day=ST.day||dayNow();
  const rows=mergeRows();
  const tab=ST.tab||'all';
  const shown=tab==='girl'?rows.girls:tab==='staff'?rows.staff:rows.girls.concat(rows.staff);
  const c=counts(rows);
  const prev=shiftDay(day,-1),next=shiftDay(day,1);
  const body=shown.map(x=>rowHtml(x)).join('')||'<p class=hint>這一天目前分店沒有可發放的名單。可先讓小姐報班或勾選少爺日薪出勤，或按「手動加入」。<span class=vi>Chưa có danh sách chi hôm nay.</span></p>';
  page(`<h2>當日發薪／領錢簽收 <small style="font-size:13px">（${esc(branchName(bidNow()))}）</small></h2>
    <p class=hint>${zv('幹部以上把當天要發的金額填好並標記已發放。小姐用已綁定的手機確認；少爺／公主用自己的員工登入確認。也可在這支手機做現場簽收（輸入編號＋簽名）。確認後金額鎖定，更正只能由店長以上，或經店長授予「可修正已鎖金額」的幹部另寫一筆調整，不會改掉原金額。','Cán bộ ghi số tiền và đánh dấu đã phát. Tiếp viên xác nhận trên điện thoại đã gắn; cậu / công chúa đăng nhập tài khoản của mình. Cũng có thể ký nhận tại chỗ. Sau khi xác nhận, số tiền bị khóa.')}</p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0">
      <button type=button class=s id=pyPrev style="min-height:44px">‹ 前一日</button>
      <input id=pyDay type=date value="${esc(day)}" style="min-height:44px">
      <button type=button class=s id=pyNext style="min-height:44px">後一日 ›</button>
      <button type=button class=s id=pyToday style="min-height:44px">營業日</button>
    </div>
    <p>未發 ${c.unpaid||0}　已發待確認 ${c.paid||0}　已確認 ${c.confirmed||0}　有異議 ${c.disputed||0}　· 名單 ${c.n} 位　已發合計 ${yen(c.paidSum)} 元　已確認 ${yen(c.confirmedSum)} 元</p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
      <button type=button class="${tab==='all'?'':'s'}" data-tab="all" style="min-height:44px">全部</button>
      <button type=button class="${tab==='girl'?'':'s'}" data-tab="girl" style="min-height:44px">小姐</button>
      <button type=button class="${tab==='staff'?'':'s'}" data-tab="staff" style="min-height:44px">少爺／公主</button>
      <button type=button class=s id=pyAdd style="min-height:44px">手動加入<span class=vi>Thêm tay</span></button>
      <button type=button class=s id=pyLines style="min-height:44px">櫃檯寄放／補貼<span class=vi>Gửi quầy / hỗ trợ</span></button>
      <button type=button class=s id=pyIntro style="min-height:44px">仲介介紹費設定<span class=vi>Phí môi giới</span></button>
      <button type=button class=s id=pyIntroRpt style="min-height:44px">仲介介紹費報表<span class=vi>Báo cáo môi giới</span></button>
      <button type=button class=s id=pyCsv style="min-height:44px">匯出 CSV</button>
      <button type=button class=s id=pyReload style="min-height:44px">重新整理</button>
    </div>
    ${ST.busy?'<p class=hint>讀取中…</p>':''}
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${ST.msg?`<p class=ok style="color:#8d8">${esc(ST.msg)}</p>`:''}
    <div>${body}</div>`);
  const d=document.getElementById('pyDay');if(d)d.onchange=()=>{ST.day=d.value;loadDay(ST.day)};
  const p=document.getElementById('pyPrev');if(p)p.onclick=()=>{ST.day=prev;loadDay(ST.day)};
  const n=document.getElementById('pyNext');if(n)n.onclick=()=>{ST.day=next;loadDay(ST.day)};
  const t=document.getElementById('pyToday');if(t)t.onclick=()=>{ST.day=dayNow();loadDay(ST.day)};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ST.tab=b.getAttribute('data-tab');renderMain()});
  document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(b.getAttribute('data-kind'),b.getAttribute('data-id')));
  document.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>quickPay(b.getAttribute('data-kind'),b.getAttribute('data-id')));
  document.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>openSpot(b.getAttribute('data-kind'),b.getAttribute('data-id')));
  const add=document.getElementById('pyAdd');if(add)add.onclick=manualAdd;
  const ln=document.getElementById('pyLines');if(ln)ln.onclick=()=>openPayLines();
  const inn=document.getElementById('pyIntro');if(inn)inn.onclick=()=>openIntroSettings();
  const ir=document.getElementById('pyIntroRpt');if(ir)ir.onclick=()=>openIntroReport();
  const csv=document.getElementById('pyCsv');if(csv)csv.onclick=exportCsv;
  const rel=document.getElementById('pyReload');if(rel)rel.onclick=()=>loadDay(ST.day);
}
function shiftDay(day,n){
  const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function rowHtml(x){
  const rec=x.rec,st=rec?rec.status:'unpaid';
  const amt=rec?totalOf(rec):(x.sug&&x.sug.amount||0);
  const hint=!rec&&x.sug&&x.sug.manual?'（請核對或手填）':'';
  const canPay=st==='unpaid'||st==='paid';
  const canSpot=st==='paid';
  return `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-bottom:1px solid #333">
    <div><b>${esc(x.personId)}</b> ${esc(x.name)} <small style="color:#aaa">${esc(x.dept)}</small>
      <div style="font-size:13px;color:${stColor(st)}">${stLabel(st)}　${yen(amt)} 元${esc(hint)}</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type=button class=s data-open data-kind="${esc(x.kind)}" data-id="${esc(x.personId)}" style="min-height:44px">明細</button>
      ${canPay?`<button type=button data-pay data-kind="${esc(x.kind)}" data-id="${esc(x.personId)}" style="min-height:44px">${st==='paid'?'更新已發放':'標記已發放'}</button>`:''}
      ${canSpot?`<button type=button class=s data-spot data-kind="${esc(x.kind)}" data-id="${esc(x.personId)}" style="min-height:44px">現場簽收</button>`:''}
    </div>
  </div>`;
}

function openDetail(kind,id){
  const rows=mergeRows();
  const x=(kind==='girl'?rows.girls:rows.staff).find(r=>String(r.personId)===String(id))
    ||{kind,personId:id,name:id,dept:kind==='girl'?'小姐':'',sug:kind==='girl'?girlSuggest(id,ST.day):staffSuggest(id,ST.day),rec:recOf(kind,id)};
  ST.cur={mode:'detail',...x};
  renderDetail();
}
function renderDetail(){ page._reopen=renderDetail;

  const x=ST.cur;if(!x){renderMain();return}
  const rec=x.rec,st=rec?rec.status:'unpaid';
  const sug=x.sug||{amount:0,items:[],manual:true};
  const amt=rec?rec.amount:(sug.amount||0);
  const items=(rec&&rec.breakdown&&rec.breakdown.length)?rec.breakdown:(sug.items||[]);
  const adj=(rec&&rec.adjustments)||[];
  const canEdit=!locked(rec)&&(st==='unpaid'||st==='paid'||!rec);
  const itemsHtml=items.map(it=>`<div class=row style="display:flex;gap:8px;align-items:center;margin:4px 0"><span style="flex:1">${formatPayItem(it)}</span><b>${yen(it.amt)} 元</b></div>`).join('')||'<p class=hint>沒有系統預填明細，請手填金額。</p>';
  const adjHtml=adj.length?adj.map(a=>`<div class=hint>${esc(taipeiText(a.at,a.atTaipei))}　${yen(a.amt)} 元　${esc(a.reason||'')}　${esc(yenName(a.byName||''))}</div>`).join(''):'<p class=hint>沒有調整。確認後如需更正，由店長以上或獲授權的幹部另寫一筆，不會改掉原金額。</p>';
  page(`<h2>${esc(x.personId)} ${esc(x.name)}　領錢明細</h2>
    <p class=hint>${esc(x.dept||'')}　${esc(ST.day)}　${esc(branchName(bidNow()))}　<span style="color:${stColor(st)}">${stLabel(st)}</span></p>
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${itemsHtml}
    <label style="display:block;margin:12px 0 6px">發放金額（元）<span class=vi>Số tiền phát</span></label>
    <input id=pyAmt type=number inputmode=numeric step=1 value="${Math.round(+amt||0)}" style="width:100%;min-height:48px;font-size:22px" ${canEdit?'':'disabled'}>
    ${rec&&rec.paidAt?`<p class=hint>已發放：${esc(taipeiText(rec.paidAt,rec.paidAtTaipei))}　${esc(yenName(rec.paidByName||''))}</p>`:''}
    ${rec&&rec.confirmedAt?`<p class=hint>簽收：${esc(taipeiText(rec.confirmedAt,rec.confirmedAtTaipei))}　${esc(rec.confirmMethod||'')}　${rec.confirmNote?'備註：'+esc(rec.confirmNote):''}</p>`:''}
    ${rec&&rec.signature?`<p class=hint>現場簽名</p><img src="${rec.signature}" alt="簽名" style="max-width:100%;background:#fff;border-radius:8px">`:''}
    <h3>調整（不改原金額）</h3>
    ${adjHtml}
    <p><b>實領 ${yen(rec?totalOf(rec):amt)} 元</b><span class=vi>Thực nhận</span></p>
    ${x.kind==='girl'?`<p><button type=button class=s id=pyAddLine style="min-height:44px">新增寄放／補貼<span class=vi>Thêm gửi quầy / hỗ trợ</span></button></p>`:''}
    ${canFixLocked()&&rec?`<div style="margin:10px 0"><input id=pyAdjAmt type=number step=1 placeholder="調整金額（可負）" style="min-height:44px;width:40%"> <input id=pyAdjWhy placeholder="原因（必填）" style="min-height:44px;width:50%"> <button type=button id=pyAdj style="min-height:44px">新增調整</button></div>`:''}
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      ${canEdit?`<button type=button id=pyMark style="min-height:44px">${st==='paid'?'更新已發放':'標記已發放'}</button>`:''}
      ${st==='paid'?`<button type=button class=s id=pySpot style="min-height:44px">現場簽收</button>`:''}
      ${canFixLocked()&&(st==='disputed'||st==='confirmed')?`<button type=button class=s id=pyRe style="min-height:44px">請再確認（不改原金額）</button>`:''}
      <button type=button class=s id=pyBack style="min-height:44px">返回名單</button>
    </div>`);
  const addL=document.getElementById('pyAddLine');if(addL)addL.onclick=()=>openAddPayLine(x.personId);
  const mark=document.getElementById('pyMark');if(mark)mark.onclick=()=>doMark(x);
  const spot=document.getElementById('pySpot');if(spot)spot.onclick=()=>openSpot(x.kind,x.personId);
  const back=document.getElementById('pyBack');if(back)back.onclick=()=>{ST.cur=null;if(typeof pageBackOr==='function')pageBackOr(renderMain);else renderMain()};
  const adjB=document.getElementById('pyAdj');if(adjB)adjB.onclick=()=>doAdj(x);
  const re=document.getElementById('pyRe');if(re)re.onclick=()=>doReopen(x);
}
async function doMark(x){
  if(!need(2,'標記已發放'))return;
  const el=document.getElementById('pyAmt');
  const amount=Math.round(+(el?el.value:(x.rec&&x.rec.amount)||(x.sug&&x.sug.amount)||0));
  if(!confirm('確定標記「'+x.personId+' '+x.name+'」已發放 '+yen(amount)+' 元？對方確認後金額會鎖定。'))return;
  try{
    let breakdown=(x.kind==='girl'?(girlSuggest(x.personId,ST.day).items):((x.sug&&x.sug.items)||[])).slice();
    const sum=breakdown.reduce((a,it)=>a+(+it.amt||0),0);
    if(Math.round(sum)!==amount)breakdown.push(payItem('manual',amount-sum));
    await Cloud.markPayoutPaid({
      day:ST.day,kind:x.kind,personId:x.personId,name:x.name,dept:x.dept,
      branchId:bidNow(),amount,breakdown
    });
    ST.msg='已標記發放 '+x.name+' '+yen(amount)+' 元，等待確認。';
    ST.cur=null;
    await loadDay(ST.day);
  }catch(e){ST.err=String(e&&e.message||e);renderDetail()}
}
async function quickPay(kind,id){
  const rows=mergeRows();
  const x=(kind==='girl'?rows.girls:rows.staff).find(r=>String(r.personId)===String(id));
  if(!x)return openDetail(kind,id);
  const rec=x.rec;
  const amount=rec&&(rec.status==='paid'||rec.status==='unpaid')?+rec.amount:(x.sug&&x.sug.amount||0);
  if(x.sug&&x.sug.manual&&!rec&&!amount){openDetail(kind,id);return}
  if(!confirm('標記「'+x.personId+' '+x.name+'」已發放 '+yen(amount)+' 元？'))return;
  try{
    let breakdown=(x.kind==='girl'?(girlSuggest(x.personId,ST.day).items):((x.sug&&x.sug.items)||[])).slice();
    if(rec&&rec.breakdown&&rec.breakdown.length&&x.kind!=='girl')breakdown=rec.breakdown.slice();
    const sum=breakdown.reduce((a,it)=>a+(+it.amt||0),0);
    if(Math.round(sum)!==amount)breakdown.push(payItem('manual',amount-sum));
    await Cloud.markPayoutPaid({
      day:ST.day,kind:x.kind,personId:x.personId,name:x.name,dept:x.dept,
      branchId:bidNow(),amount,breakdown
    });
    ST.msg='已標記發放 '+x.name+' '+yen(amount)+' 元。';
    await loadDay(ST.day);
  }catch(e){ST.err=String(e&&e.message||e);renderMain()}
}
async function doAdj(x){
  if(!canFixLocked())return alert('需店長以上，或經店長授予「可修正已鎖金額」的幹部，才能新增調整');
  const amt=Math.round(+((document.getElementById('pyAdjAmt')||{}).value||0));
  const reason=String(((document.getElementById('pyAdjWhy')||{}).value)||'').trim();
  if(!amt)return alert('請填調整金額');
  if(!reason)return alert('請填原因');
  try{
    await Cloud.addPayoutAdjustment(payId(ST.day,x.kind,x.personId,bidNow()),{amt,reason});
    ST.msg='已新增調整 '+yen(amt)+' 元（原發放金額未改）。';
    await loadDay(ST.day);
    openDetail(x.kind,x.personId);
  }catch(e){alert('調整失敗：'+(e&&e.message||e))}
}
async function doReopen(x){
  if(!canFixLocked())return alert('需店長以上，或經店長授予「可修正已鎖金額」的幹部');
  if(!confirm('請對方再確認一次？原發放金額不會改，合計會含已新增的調整。'))return;
  try{
    await Cloud.reopenPayout(payId(ST.day,x.kind,x.personId,bidNow()));
    ST.msg='已改回「已發待確認」。';
    await loadDay(ST.day);
    openDetail(x.kind,x.personId);
  }catch(e){alert(e&&e.message||e)}
}
function manualAdd(){
  const kind=confirm('按「確定」加入小姐，按「取消」加入少爺／公主。')?'girl':'staff';
  const id=prompt(kind==='girl'?'小姐編號':'員工編號');
  if(!id)return;
  const name=prompt('姓名／藝名',id)||id;
  openDetail(kind,String(id).trim());
  ST.cur.name=name;
  if(kind==='staff')ST.cur.dept='外場少爺';
  renderDetail();
}

function openSpot(kind,id){
  if(!need(2,'現場簽收'))return;
  const rows=mergeRows();
  const x=(kind==='girl'?rows.girls:rows.staff).find(r=>String(r.personId)===String(id));
  if(!x||!x.rec||x.rec.status!=='paid'){alert('請先標記已發放，再做現場簽收。');return}
  ST.spot={kind,personId:id,x,ok:false,note:''};
  renderSpot();
}
function renderSpot(){ page._reopen=renderSpot;

  const s=ST.spot,x=s&&s.x;if(!x){ST.spot=null;renderMain();return}
  const rec=x.rec;
  page(`<h2>現場簽收</h2>
    <p>${zv('請本人核對金額後，輸入自己的編號，並在白框簽名，再按「確認已領到」。若金額不對，填簡短說明並按「金額有問題」。','Người nhận kiểm tra số tiền, nhập số hiệu của mình và ký, rồi bấm xác nhận. Nếu sai số tiền, ghi chú ngắn và bấm số tiền không đúng.')}</p>
    <div style="padding:12px;background:#1a1a1a;border-radius:12px;margin:10px 0">
      <div style="font-size:20px">${esc(x.personId)} ${esc(x.name)}</div>
      <div style="font-size:28px;margin-top:6px"><b>${yen(totalOf(rec))} 元</b></div>
      <div class=hint>${esc(ST.day)}　${stLabel(rec.status)}</div>
    </div>
    <label style="display:block;margin:10px 0 6px">請輸入你的編號<span class=vi>Nhập số hiệu của bạn</span></label>
    <input id=spId inputmode=numeric autocomplete=off style="width:100%;min-height:48px;font-size:22px">
    <label style="display:block;margin:12px 0 6px">簽名<span class=vi>Chữ ký</span></label>
    <canvas id=spCv width="600" height="220" style="width:100%;max-width:600px;height:160px;background:#fff;border-radius:8px;touch-action:none"></canvas>
    <div class=row style="display:flex;gap:8px;margin:8px 0"><button type=button class=s id=spClear style="min-height:44px">清除簽名</button></div>
    <label style="display:block;margin:10px 0 6px">若金額有問題，請簡短說明<span class=vi>Ghi chú nếu số tiền không đúng</span></label>
    <input id=spNote style="width:100%;min-height:44px" maxlength="80">
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button type=button id=spOk style="min-height:48px;background:#2a6">確認已領到</button>
      <button type=button id=spBad style="min-height:48px;background:#a53">金額有問題</button>
      <button type=button class=s id=spBack style="min-height:44px">返回</button>
    </div>`);
  bindCanvas(document.getElementById('spCv'));
  const clr=document.getElementById('spClear');if(clr)clr.onclick=()=>clearCanvas(document.getElementById('spCv'));
  const ok=document.getElementById('spOk');if(ok)ok.onclick=()=>submitSpot(false);
  const bad=document.getElementById('spBad');if(bad)bad.onclick=()=>submitSpot(true);
  const back=document.getElementById('spBack');if(back)back.onclick=()=>{ST.spot=null;ST.err='';if(typeof pageBackOr==='function')pageBackOr(renderMain);else renderMain()};
}
function bindCanvas(cv){
  if(!cv)return;
  const ctx=cv.getContext('2d');
  ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
  let draw=false,last=null;
  const pos=e=>{
    const r=cv.getBoundingClientRect(),t=e.touches?e.touches[0]:e;
    return {x:(t.clientX-r.left)*cv.width/r.width,y:(t.clientY-r.top)*cv.height/r.height};
  };
  const start=e=>{e.preventDefault();draw=true;last=pos(e);cv._dirty=true};
  const move=e=>{if(!draw)return;e.preventDefault();const p=pos(e);ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p};
  const end=()=>{draw=false};
  cv.addEventListener('pointerdown',start);cv.addEventListener('pointermove',move);
  cv.addEventListener('pointerup',end);cv.addEventListener('pointerleave',end);
  cv.addEventListener('touchstart',start,{passive:false});cv.addEventListener('touchmove',move,{passive:false});cv.addEventListener('touchend',end);
  cv._dirty=false;
}
function clearCanvas(cv){if(!cv)return;cv.getContext('2d').clearRect(0,0,cv.width,cv.height);cv._dirty=false}
function canvasData(cv){
  if(!cv||!cv._dirty)return '';
  try{return cv.toDataURL('image/jpeg',0.55)}catch(e){return ''}
}
async function submitSpot(dispute){
  const s=ST.spot,x=s&&s.x;if(!x)return;
  const typed=String((document.getElementById('spId')||{}).value||'').trim();
  const expect=String(x.personId);
  const okId=typed===expect||typed===expect.replace(/^0+/,'')||String(typed).padStart(2,'0')===expect||String(typed).padStart(expect.length,'0')===expect;
  if(!okId){ST.err='編號不符，請本人輸入自己的編號。';renderSpot();return}
  const note=String((document.getElementById('spNote')||{}).value||'').trim();
  if(dispute&&!note){ST.err='金額有問題時請填簡短說明。';renderSpot();return}
  const sig=canvasData(document.getElementById('spCv'));
  if(!dispute&&!sig){if(!confirm('還沒簽名。確定只以編號確認已領到？'))return}
  try{
    await Cloud.confirmPayout(payId(ST.day,x.kind,x.personId,bidNow()),{
      dispute,note,signature:sig,method:sig?'spot-sign':'spot-id',spot:true
    });
    ST.msg=(dispute?'已記錄異議：':'已現場簽收：')+x.name;
    ST.spot=null;ST.err='';
    await loadDay(ST.day);
  }catch(e){ST.err=String(e&&e.message||e);renderSpot()}
}

function exportCsv(){
  const rows=mergeRows();
  const all=rows.girls.concat(rows.staff);
  const lines=[['營業日','分店','身分','編號','姓名','部門','狀態','台費金額','介紹費','寄放櫃檯','小費寄放','店家補貼','其他','預估實領','已發金額','調整後實領','發放時間','發放人','簽收時間','方式','備註'].map(csvEsc).join(',')];
  all.forEach(x=>{
    const rec=x.rec,st=rec?stLabel(rec.status):'未發';
    const its=(rec&&rec.breakdown&&rec.breakdown.length)?rec.breakdown:((x.sug&&x.sug.items)||[]);
    const other=(its||[]).filter(it=>!['tai','intro','hold','tipHold','subsidy'].includes(it.key)).reduce((a,it)=>a+(+it.amt||0),0);
    lines.push([ST.day,branchName(bidNow()),x.kind==='girl'?'小姐':'職員',x.personId,x.name,x.dept,st,
      itemAmt(its,'tai'),itemAmt(its,'intro'),itemAmt(its,'hold'),itemAmt(its,'tipHold'),itemAmt(its,'subsidy'),other,
      x.sug&&x.sug.amount||0,rec?rec.amount:'',rec?totalOf(rec):'',
      rec?taipeiText(rec.paidAt,rec.paidAtTaipei):'',rec?yenName(rec.paidByName||''):'',
      rec?taipeiText(rec.confirmedAt,rec.confirmedAtTaipei):'',rec&&rec.confirmMethod||'',rec&&rec.confirmNote||''
    ].map(csvEsc).join(','));
  });
  const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='當日發薪簽收-'+branchName(bidNow())+'-'+ST.day+'.csv';a.click();
}
function csvEsc(v){const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}

async function openMyPayout(){
  const p=(global.Cloud&&Cloud.prof&&Cloud.prof())||(global.S&&S.cur)||{};
  if(p.role==='小姐'){alert('小姐請到報班頁確認今日領錢。');return}
  if(!p||!(p.staffId||p.name)){if(typeof openLogin==='function')openLogin();return}
  ST.err='';ST.msg='';
  page('<h2>今日領錢簽收</h2><p class=hint>讀取中…</p>');
  try{
    const sid=(typeof Cloud.myStaffId==='function'?Cloud.myStaffId():null)||p.staffId||'';
    if(!sid){page('<h2>今日領錢簽收</h2><p>這個帳號還沒對到少爺／公主編號，請找幹部確認。</p>');return}
    const day=dayNow();
    const rec=await Cloud.getPayout(payId(day,'staff',sid,bidNow()));
    const past=[];
    for(let i=1;i<=6;i++){
      const d=shiftDay(day,-i);
      try{const r=await Cloud.getPayout(payId(d,'staff',sid,bidNow()));if(r)past.push(r)}catch(e){}
    }
    renderMine(rec,past,p,sid,day);
  }catch(e){page('<h2>今日領錢簽收</h2><p class=err style="color:#fc6">讀取失敗：'+esc(e&&e.message||e)+'</p>')}
}
function renderMine(rec,past,p,sid,day){ page._reopen=function(){renderMine(rec,past,p,sid,day)};

  const name=yenName(p.name||sid);
  let body='';
  if(!rec){
    body=`<p class=hint>${zv('今天還沒有你的發放紀錄。幹部標記已發放後，這裡會出現金額與確認按鈕。','Hôm nay chưa có bản ghi phát tiền của bạn.')}</p>`;
  }else{
    const adj=rec.adjustments||[];
    const items=(rec.breakdown||[]).map(it=>`<div class=row style="display:flex;justify-content:space-between"><span>${esc(it.label||'')}</span><b>${yen(it.amt)}</b></div>`).join('');
    const adjH=adj.map(a=>`<div class=hint>調整 ${yen(a.amt)}　${esc(a.reason||'')}</div>`).join('');
    body=`<div style="padding:12px;background:#1a1a1a;border-radius:12px">
        <div style="color:${stColor(rec.status)}">${stLabel(rec.status)}<span class=vi> ${stVi(rec.status)}</span></div>
        <div style="font-size:32px;margin:8px 0"><b>${yen(totalOf(rec))} 元</b></div>
        ${items}${adjH}
        ${rec.paidAt?`<p class=hint>發放時間 ${esc(taipeiText(rec.paidAt,rec.paidAtTaipei))}</p>`:''}
      </div>
      ${rec.status==='paid'?`
        <label style="display:block;margin:12px 0 6px">若金額有問題，請簡短說明<span class=vi>Ghi chú nếu số tiền không đúng</span></label>
        <input id=myNote style="width:100%;min-height:44px" maxlength="80">
        <div class=row style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button type=button id=myOk style="min-height:48px;background:#2a6">確認已領到<span class=vi>Xác nhận đã nhận tiền</span></button>
          <button type=button id=myBad style="min-height:48px;background:#a53">金額有問題<span class=vi>Số tiền không đúng</span></button>
        </div>`:rec.status==='confirmed'?`<p class=ok style="color:#8d8">你已確認收到 ${yen(totalOf(rec))} 元（${esc(taipeiText(rec.confirmedAt,rec.confirmedAtTaipei))}）。</p>`
        :rec.status==='disputed'?`<p style="color:#fc6">已送出異議${rec.confirmNote?'：'+esc(rec.confirmNote):''}。請等候幹部或店長處理。</p>`
        :`<p class=hint>幹部尚未標記已發放。</p>`}`;
  }
  const hist=(past||[]).map(r=>`<div class=row style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #333"><span>${esc(r.day)}</span><span>${yen(totalOf(r))}　${stLabel(r.status)}</span></div>`).join('');
  page(`<h2>今日領錢簽收</h2>
    <p>${esc(sid)} ${esc(name)}　${esc(day)}</p>
    ${body}
    ${hist?`<h3 style="margin-top:18px">最近簽收<span class=vi>Xác nhận gần đây</span></h3>${hist}`:''}
    <p style="margin-top:14px"><button type=button class=s id=myBack style="min-height:44px">返回</button> <button type=button class=s id=myReload style="min-height:44px">重新整理</button></p>`);
  const ok=document.getElementById('myOk');if(ok)ok.onclick=()=>mineConfirm(false,rec);
  const bad=document.getElementById('myBad');if(bad)bad.onclick=()=>mineConfirm(true,rec);
  const back=document.getElementById('myBack');if(back)back.onclick=()=>{if(typeof pageClose==='function')pageClose()};
  const rel=document.getElementById('myReload');if(rel)rel.onclick=()=>openMyPayout();
}
async function mineConfirm(dispute,rec){
  const note=String((document.getElementById('myNote')||{}).value||'').trim();
  if(dispute&&!note){alert('金額有問題時請填簡短說明。');return}
  if(!dispute&&!confirm('確定已領到 '+yen(totalOf(rec))+' 元？'))return;
  try{
    await Cloud.confirmPayout(rec.id,{dispute,note,method:'self'});
    alert(dispute?'已送出異議，請等候處理。':'已確認領到。');
    openMyPayout();
  }catch(e){alert('送出失敗：'+(e&&e.message||e))}
}


function lineTypeLabel(ty){
  return ty==='hold'?'寄放櫃檯':ty==='tipHold'?'小費寄放':ty==='subsidy'?'店家補貼':ty;
}
function payoutLockedFor(kind,id){
  const rec=recOf(kind,id);
  return !!(rec&&rec.status==='confirmed');
}
function todayBizOr(day){return day||dayNow()}
async function openIntroSettings(){
  if(!need(2,'仲介介紹費設定'))return;
  page._reopen=openIntroSettings;
  page('<h2>仲介介紹費設定</h2><p class=hint>讀取中…</p>');
  try{await loadPayMeta(ST.day||dayNow())}catch(e){}
  const canEdit=lvNow()>=4;
  const def=defaultIntroRate();
  const live=(typeof girlsHere==='function'?girlsHere():[]).filter(g=>g&&g.id&&!g.gone);
  const byId=new Map((ST.settings||[]).map(s=>[String(s.girlId),s]));
  const rows=live.map(g=>{
    const s=byId.get(String(g.id))||{};
    const on=!!s.introOn;
    const rate=s.rate!=null&&s.rate!==''?s.rate:def;
    return `<div class=g style="padding:10px 0;border-bottom:1px solid #333">
      <div><b>${esc(g.id)}</b> ${esc(girlNick(g))}</div>
      <label style="display:flex;align-items:center;gap:8px;margin:8px 0"><input type=checkbox data-intro-on="${esc(g.id)}" ${on?'checked':''} ${canEdit?'':'disabled'}> 有介紹費<span class=vi>Có phí môi giới</span></label>
      <label>每台介紹費（元）<span class=vi>Phí / bàn</span><br>
        <input type=number min=0 step=1 data-intro-rate="${esc(g.id)}" value="${esc(rate)}" style="width:100%;min-height:44px" ${canEdit?'':'disabled'}></label>
      <label>仲介（選填）<span class=vi>Người giới thiệu</span><br>
        <input data-intro-agent="${esc(g.id)}" value="${esc(s.agentName||'')}" style="width:100%;min-height:44px" ${canEdit?'':'disabled'}></label>
      <label>仲介代號（選填）<br>
        <input data-intro-code="${esc(g.id)}" value="${esc(s.agentCode||'')}" style="width:46%;min-height:44px" ${canEdit?'':'disabled'}></label>
      ${s.effectiveFrom?`<div class=hint>目前自 ${esc(s.effectiveFrom)} 起生效${s.updatedByName?'　'+esc(yenName(s.updatedByName))+'　'+esc(taipeiText(s.updatedAt,s.updatedAtTaipei)):''}</div>`:''}
      ${canEdit?`<p><button type=button data-intro-save="${esc(g.id)}" style="min-height:44px">儲存這位<span class=vi>Lưu</span></button></p>`:''}
    </div>`;
  }).join('')||'<p class=hint>這個分店目前沒有在職小姐。</p>';
  page(`<h2>仲介介紹費設定</h2>
    <p class=hint>${zv('店長以上可開關每位小姐「有介紹費」，並自由調整每台金額。分店預設 100 元；勾選有介紹費時會帶入預設，仍可改成這位自己的單價。自你儲存的營業日起算，已鎖定的發放不會回溯修改。幹部可查看。介紹費＝當日台數 × 單價，從該小姐實領扣除。','Chỉ quản lý cửa hàng trở lên được bật / tắt và sửa số tiền mỗi bàn. Mặc định chi nhánh là 100. Có hiệu lực từ ngày lưu, không sửa các khoản đã khóa.')}</p>
    <label>分店預設每台介紹費（元）<span class=vi>Mức mặc định / bàn</span><br>
      <input id=introDef type=number min=0 step=1 value="${esc(def)}" style="width:100%;min-height:48px;font-size:20px" ${canEdit?'':'disabled'}></label>
    ${canEdit?`<p><button type=button id=introDefSave style="min-height:44px">儲存預設單價<span class=vi>Lưu mặc định</span></button></p>`:'<p class=hint>預設單價僅店長以上可改。</p>'}
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${ST.msg?`<p class=ok style="color:#8d8">${esc(ST.msg)}</p>`:''}
    <h3>各小姐設定<span class=vi>Từng tiếp viên</span></h3>
    <div>${rows}</div>
    <p style="margin-top:14px"><button type=button class=s id=introBack style="min-height:44px">返回</button></p>`);
  const defSave=document.getElementById('introDefSave');
  if(defSave)defSave.onclick=async()=>{
    const n=Math.round(+((document.getElementById('introDef')||{}).value));
    if(!Number.isFinite(n)||n<0)return alert('請填 0 或正整數');
    try{await Cloud.setIntroFeeRate(n);ST.payCfg=ST.payCfg||{};ST.payCfg.introFeeRate=n;ST.msg='已儲存預設每台 '+yen(n)+' 元。';openIntroSettings()}catch(e){alert(e&&e.message||e)}
  };
  document.querySelectorAll('[data-intro-on]').forEach(box=>{
    box.addEventListener('change',()=>{
      if(!box.checked)return;
      const id=box.getAttribute('data-intro-on');
      const inp=document.querySelector('[data-intro-rate="'+id+'"]');
      if(inp&&!String(inp.value||'').trim())inp.value=defaultIntroRate();
    });
  });
  document.querySelectorAll('[data-intro-save]').forEach(btn=>{
    btn.onclick=()=>saveIntroOne(btn.getAttribute('data-intro-save'));
  });
  const back=document.getElementById('introBack');if(back)back.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(renderMain);else renderMain()};
}
async function saveIntroOne(girlId){
  if(lvNow()<4)return alert('需店長以上才能設定介紹費');
  const on=!!(document.querySelector('[data-intro-on="'+girlId+'"]')||{}).checked;
  let rate=Math.round(+((document.querySelector('[data-intro-rate="'+girlId+'"]')||{}).value));
  if(on&&(!Number.isFinite(rate)||rate<0))rate=defaultIntroRate();
  if(!Number.isFinite(rate)||rate<0)return alert('每台介紹費請填 0 或正整數');
  const agentName=String(((document.querySelector('[data-intro-agent="'+girlId+'"]')||{}).value)||'').trim();
  const agentCode=String(((document.querySelector('[data-intro-code="'+girlId+'"]')||{}).value)||'').trim();
  const effectiveFrom=dayNow();
  if(!confirm((on?'開啟':'關閉')+'編號 '+girlId+' 的介紹費（每台 '+rate+' 元）？自今日營業日 '+effectiveFrom+' 起算，已鎖定的發放不會改。'))return;
  try{
    await Cloud.setGirlIntroFee({branchId:bidNow(),girlId,introOn:on,rate,agentName,agentCode,effectiveFrom});
    ST.msg=girlId+' 已儲存，自 '+effectiveFrom+' 起生效。';
    await loadPayMeta(ST.day||effectiveFrom);
    openIntroSettings();
  }catch(e){alert('儲存失敗：'+(e&&e.message||e))}
}
async function openPayLines(girlId){
  if(!need(2,'櫃檯寄放／補貼'))return;
  page._reopen=function(){openPayLines(girlId)};
  const day=ST.day||dayNow();
  page('<h2>櫃檯寄放／店家補貼</h2><p class=hint>讀取中…</p>');
  try{
    if(!ST.day)ST.day=day;
    if(!(ST.lines&&ST.lines.length)||!(ST.list&&ST.list.length)){
      if(global.Cloud&&typeof Cloud.listPayouts==='function'){try{ST.list=await Cloud.listPayouts(day,bidNow())}catch(e){}}
    }
    await loadPayMeta(day);
  }catch(e){}

  const live=(typeof girlsHere==='function'?girlsHere():[]).filter(g=>g&&g.id&&!g.gone);
  const ids=girlId?[girlId]:[...new Set(live.map(g=>String(g.id)).concat((ST.lines||[]).map(l=>String(l.girlId))))];
  const blocks=ids.map(id=>{
    const g=(typeof G==='function'?G(id):null);
    const name=g?girlNick(g):id;
    const locked=payoutLockedFor('girl',id);
    const all=(ST.lines||[]).filter(l=>String(l.girlId)===String(id));
    const rows=all.map(l=>`<div class=hint style="padding:8px 0;border-bottom:1px solid #333;${l.voided?'opacity:.5;text-decoration:line-through':''}">
      ${esc(taipeiText(l.at,l.atTaipei))}　${esc(lineTypeLabel(l.type))}　${yen(l.amt)} 元
      ${l.note?'　'+esc(l.note):''}　${esc(yenName(l.byName||''))}
      ${l.voided?'　已作廢':(!locked?` <button type=button class=s data-void="${esc(l.id)}" style="min-height:40px">作廢</button>`:'')}
    </div>`).join('')||'<p class=hint>這天還沒有櫃檯加減。</p>';
    const sums=lineSums(id,day);
    return `<section style="margin:14px 0 22px">
      <h3>${esc(id)} ${esc(name)}</h3>
      <p class=hint>寄放 ${yen(sums.hold)}　小費寄放 ${yen(sums.tipHold)}　店家補貼 ${yen(sums.subsidy)}</p>
      ${rows}
      ${locked?'<p class=hint>此筆已確認鎖定，更正請用領錢明細的「調整」。</p>':`<p><button type=button class=s data-addline="${esc(id)}" style="min-height:44px">新增一筆<span class=vi>Thêm</span></button></p>`}
    </section>`;
  }).join('')||'<p class=hint>沒有可顯示的小姐。</p>';
  page(`<h2>櫃檯寄放／店家補貼</h2>
    <p class=hint>${zv(day+'　小姐自己寄放在櫃檯的錢、小費寄放、店家要多補給她的錢，都會加進當天實領。可同一天多筆，會記下誰、何時、備註。店家補貼必須填說明。已確認鎖定後只能走調整。','Tiền gửi quầy, tip gửi quầy và hỗ trợ của cửa hàng được cộng vào thực nhận trong ngày.')}</p>
    ${ST.err?`<p class=err style="color:#fc6">${esc(ST.err)}</p>`:''}
    ${ST.msg?`<p class=ok style="color:#8d8">${esc(ST.msg)}</p>`:''}
    <div>${blocks}</div>
    <p><button type=button class=s id=lnBack style="min-height:44px">返回</button></p>`);
  document.querySelectorAll('[data-addline]').forEach(b=>b.onclick=()=>openAddPayLine(b.getAttribute('data-addline')));
  document.querySelectorAll('[data-void]').forEach(b=>b.onclick=()=>voidPayLine(b.getAttribute('data-void')));
  const back=document.getElementById('lnBack');if(back)back.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(renderMain);else renderMain()};
}
function openAddPayLine(girlId){
  if(!need(2,'新增寄放／補貼'))return;
  if(payoutLockedFor('girl',girlId))return alert('已確認鎖定，請改用領錢明細的調整。');
  page._reopen=function(){openAddPayLine(girlId)};
  const g=(typeof G==='function'?G(girlId):null);
  const name=g?girlNick(g):girlId;
  page(`<h2>新增寄放／補貼</h2>
    <p>${esc(girlId)} ${esc(name)}　${esc(ST.day||dayNow())}</p>
    <label>項目<span class=vi>Hạng mục</span><br>
      <select id=lnType style="width:100%;min-height:48px">
        <option value=hold>寄放櫃檯（加給她）</option>
        <option value=tipHold>小費寄放櫃檯（加給她）</option>
        <option value=subsidy>店家補貼（加給她，必填說明）</option>
      </select></label>
    <label>金額（元）<span class=vi>Số tiền</span><br>
      <input id=lnAmt type=number min=1 step=1 style="width:100%;min-height:48px;font-size:20px"></label>
    <label>說明<span class=vi>Ghi chú</span><br>
      <input id=lnNote maxlength=80 style="width:100%;min-height:44px" placeholder="店家補貼必填"></label>
    <p style="margin-top:14px"><button type=button id=lnSave style="min-height:44px">儲存</button>
      <button type=button class=s id=lnCancel style="min-height:44px">返回</button></p>`);
  document.getElementById('lnSave').onclick=async()=>{
    const type=(document.getElementById('lnType')||{}).value;
    const amt=Math.round(+((document.getElementById('lnAmt')||{}).value||0));
    const note=String(((document.getElementById('lnNote')||{}).value)||'').trim();
    try{
      await Cloud.addGirlPayLine({day:ST.day||dayNow(),branchId:bidNow(),girlId,type,amt,note});
      ST.msg='已新增 '+lineTypeLabel(type)+' '+yen(amt)+' 元。';
      ST.lines=await Cloud.listGirlPayLines(ST.day||dayNow(),bidNow());
      openPayLines(girlId);
    }catch(e){alert(e&&e.message||e)}
  };
  document.getElementById('lnCancel').onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(function(){openPayLines(girlId)});else openPayLines(girlId)};
}
async function voidPayLine(lineId){
  const row=(ST.lines||[]).find(l=>l.id===lineId);
  if(!row)return;
  if(payoutLockedFor('girl',row.girlId))return alert('已確認鎖定，請改用調整。');
  if(!confirm('作廢這筆 '+lineTypeLabel(row.type)+' '+yen(row.amt)+' 元？'))return;
  try{
    await Cloud.voidGirlPayLine(ST.day||row.day,bidNow(),lineId);
    ST.msg='已作廢。';
    ST.lines=await Cloud.listGirlPayLines(ST.day||row.day,bidNow());
    openPayLines(row.girlId);
  }catch(e){alert(e&&e.message||e)}
}
function daysOfMonth(ym){
  const [y,m]=String(ym||'').split('-').map(Number);
  if(!y||!m)return [];
  const last=new Date(y,m,0).getDate(),out=[];
  for(let d=1;d<=last;d++)out.push(ym+'-'+String(d).padStart(2,'0'));
  return out;
}
async function openIntroReport(month){
  if(!need(2,'仲介介紹費報表'))return;
  page._reopen=function(){openIntroReport(month)};
  const ym=month||ST.introMonth||String(ST.day||dayNow()).slice(0,7);
  ST.introMonth=ym;
  page(`<h2>仲介介紹費報表</h2><p class=hint>讀取中…</p>`);
  try{
    await loadPayMeta(ym+'-01');
    const settings=ST.settings||[];
    const ids=[...new Set(settings.map(s=>s.id||(s.branchId+'_'+s.girlId)))];
    await Promise.all(ids.map(async id=>{
      if(ST.settingHist[id]&&ST.settingHist[id].length)return;
      try{ST.settingHist[id]=await Cloud.listGirlPaySettingHistory(id)}catch(e){ST.settingHist[id]=[]}
    }));
  }catch(e){}
  const days=daysOfMonth(ym);
  const rows=[];
  const byAgent={},byGirl={};
  days.forEach(day=>{
    const girls=(typeof girlsHere==='function'?girlsHere():[]).filter(g=>g&&g.id);
    const seen=new Set(girls.map(g=>String(g.id)));
    (ST.settings||[]).forEach(s=>{if(s.girlId&&!seen.has(String(s.girlId))){seen.add(String(s.girlId));girls.push({id:s.girlId,name:s.girlId})}});
    girls.forEach(g=>{
      const stg=settingFor(g.id,day);
      if(!stg.on)return;
      let tai=0;
      try{if(typeof girlDay==='function')tai=+(girlDay(g.id,day).tai||0)}catch(e){}
      const fee=Math.round(tai*(+stg.rate||0));
      if(!tai&&!fee)return;
      const name=typeof girlNick==='function'&&(typeof G==='function'?G(g.id):g)?girlNick((typeof G==='function'&&G(g.id))||g):(g.name||g.id);
      const agent=stg.agentName||'(未填仲介)';
      const rec={day,girlId:g.id,name,agent,agentCode:stg.agentCode||'',tai,rate:stg.rate,fee};
      rows.push(rec);
      byAgent[agent]=(byAgent[agent]||{tai:0,fee:0,n:0});byAgent[agent].tai+=tai;byAgent[agent].fee+=fee;byAgent[agent].n++;
      const gk=g.id+' '+name;byGirl[gk]=(byGirl[gk]||{tai:0,fee:0,n:0});byGirl[gk].tai+=tai;byGirl[gk].fee+=fee;byGirl[gk].n++;
    });
  });
  const prev=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  const next=(()=>{const [y,m]=ym.split('-').map(Number);const d=new Date(y,m,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')})();
  const sum=rows.reduce((a,r)=>a+r.fee,0),tai=rows.reduce((a,r)=>a+r.tai,0);
  const agentTbl=Object.keys(byAgent).sort().map(k=>`<tr><td>${esc(k)}</td><td>${byAgent[k].n}</td><td>${byAgent[k].tai}</td><td>${yen(byAgent[k].fee)}</td></tr>`).join('')||'<tr><td colspan=4>無</td></tr>';
  const girlTbl=Object.keys(byGirl).sort().map(k=>`<tr><td>${esc(k)}</td><td>${byGirl[k].n}</td><td>${byGirl[k].tai}</td><td>${yen(byGirl[k].fee)}</td></tr>`).join('')||'<tr><td colspan=4>無</td></tr>';
  const dayTbl=rows.map(r=>`<tr><td>${esc(r.day)}</td><td>${esc(r.girlId)}</td><td>${esc(r.name)}</td><td>${esc(r.agent)}${r.agentCode?'（'+esc(r.agentCode)+'）':''}</td><td>${r.tai}</td><td>${yen(r.rate)}</td><td>${yen(r.fee)}</td></tr>`).join('')||'<tr><td colspan=7>這個月沒有須付介紹費的台數（請確認已設定「有介紹費」，且當日有台數資料）。</td></tr>';
  page(`<h2>仲介介紹費報表</h2>
    <p class=hint>${zv(branchName(bidNow())+'　依各小姐當時生效的設定計算：介紹費＝當日台數 × 該小姐單價。已鎖定發放不會因後來改設定而變動；本表用「設定生效日＋當日台數」供店家支付仲介。','Phí môi giới = số bàn trong ngày × đơn giá lúc có hiệu lực.')}</p>
    <div class=row style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button type=button class=s id=irPrev style="min-height:44px">‹ 上月</button>
      <input id=irMonth type=month value="${esc(ym)}" style="min-height:44px">
      <button type=button class=s id=irNext style="min-height:44px">下月 ›</button>
      <button type=button class=s id=irCsv style="min-height:44px">匯出 CSV</button>
    </div>
    <p>合計 ${rows.length} 筆　台數 ${tai}　介紹費 ${yen(sum)} 元</p>
    <h3>依仲介彙總<span class=vi>Theo người giới thiệu</span></h3>
    <div class=tw><table class=sch><tr><th>仲介</th><th>筆數</th><th>台數</th><th>介紹費</th></tr>${agentTbl}</table></div>
    <h3>依小姐彙總<span class=vi>Theo tiếp viên</span></h3>
    <div class=tw><table class=sch><tr><th>小姐</th><th>天數</th><th>台數</th><th>介紹費</th></tr>${girlTbl}</table></div>
    <h3>按日明細</h3>
    <div class=tw><table class=sch><tr><th>日期</th><th>編號</th><th>藝名</th><th>仲介</th><th>台數</th><th>每台</th><th>介紹費</th></tr>${dayTbl}</table></div>
    <p style="margin-top:14px"><button type=button class=s id=irBack style="min-height:44px">返回</button></p>`);
  const m=document.getElementById('irMonth');if(m)m.onchange=()=>openIntroReport(m.value);
  const pr=document.getElementById('irPrev');if(pr)pr.onclick=()=>openIntroReport(prev);
  const nx=document.getElementById('irNext');if(nx)nx.onclick=()=>openIntroReport(next);
  const back=document.getElementById('irBack');if(back)back.onclick=()=>{if(typeof pageBackOr==='function')pageBackOr(renderMain);else renderMain()};
  const csv=document.getElementById('irCsv');if(csv)csv.onclick=()=>{
    const lines=[['營業日','分店','編號','藝名','仲介','仲介代號','台數','每台介紹費','介紹費'].map(csvEsc).join(',')];
    rows.forEach(r=>lines.push([r.day,branchName(bidNow()),r.girlId,r.name,r.agent,r.agentCode,r.tai,r.rate,r.fee].map(csvEsc).join(',')));
    const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='仲介介紹費-'+branchName(bidNow())+'-'+ym+'.csv';a.click();
  };
}

global.openDailyPayout=openDailyPayout;
global.openMyPayout=openMyPayout;
global.openIntroSettings=openIntroSettings;
global.openIntroReport=openIntroReport;
global.openPayLines=openPayLines;
})(typeof window!=='undefined'?window:this);
