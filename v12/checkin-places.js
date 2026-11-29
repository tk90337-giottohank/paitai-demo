// v12.31 小姐報班位置（依分店：開啟／關閉、座標、半徑；與少爺打卡 storeLat 分開）
(function(global){
const DEF_R=100;
function lvNow(){
  try{if(global.Cloud&&typeof Cloud.lv==='function'){const n=Cloud.lv();if(n||n===0)return n}}catch(e){}
  try{return typeof lvl==='function'?lvl():(typeof staffLv==='function'?staffLv():0)}catch(e){return 0}
}
function canView(){return lvNow()>=2}
function canEdit(){return lvNow()>=4}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function yenName(n){n=String(n||'');return n==='特殊'?'冠廷':n}
function roleTxt(r){return typeof RL==='function'?RL(r):(r==='特殊'?'冠廷':(r||''))}
function defBranch(){return (typeof DEFAULT_BRANCH!=='undefined'&&DEFAULT_BRANCH)||'xindian'}
function bidNow(){return typeof currentBranch==='function'?currentBranch():defBranch()}
function branchList(){return typeof branches==='function'?branches():[{id:'xindian',name:'新店',vi:'Tân Điếm'},{id:'other',name:'另一間店',vi:'Cửa hàng khác'}]}
function taipeiNow(){return new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}
function nid(){return 'p'+Math.random().toString(36).slice(2,9)}

function emptyBranch(){return {open:true,locations:[],log:[]}}
function ensurePlaces(){
  const S=global.S;if(!S)return{};
  const cur=(S.girlCheckinPlaces&&typeof S.girlCheckinPlaces==='object')?S.girlCheckinPlaces:{};
  const out={};
  branchList().forEach(b=>{
    const src=cur[b.id]&&typeof cur[b.id]==='object'?cur[b.id]:{};
    const locs=Array.isArray(src.locations)?src.locations.map(normLoc).filter(Boolean):[];
    out[b.id]={open:src.open===false?false:true,locations:locs,log:Array.isArray(src.log)?src.log.slice():[]};
  });
  Object.keys(cur).forEach(k=>{if(!out[k]&&cur[k]&&typeof cur[k]==='object'){
    const src=cur[k];
    out[k]={open:src.open===false?false:true,locations:(Array.isArray(src.locations)?src.locations.map(normLoc).filter(Boolean):[]),log:Array.isArray(src.log)?src.log.slice():[]};
  }});
  S.girlCheckinPlaces=out;
  return out;
}
function normLoc(x){
  if(!x||typeof x!=='object')return null;
  const lat=parseFloat(x.lat),lng=parseFloat(x.lng),r=parseFloat(x.radiusM);
  if(!isFinite(lat)||!isFinite(lng))return null;
  return {id:x.id||nid(),name:String(x.name||'報班位置').slice(0,40),lat:+lat.toFixed(7),lng:+lng.toFixed(7),radiusM:isFinite(r)&&r>0?Math.round(r):DEF_R};
}
function placesOf(bid){
  const all=ensurePlaces();
  bid=bid||bidNow();
  return all[bid]||emptyBranch();
}
function distanceM(a,b,c,d){
  if(typeof Att!=='undefined'&&typeof Att.distanceM==='function')return Att.distanceM(a,b,c,d);
  if([a,b,c,d].some(v=>typeof v!=='number'||!isFinite(v)))return null;
  const R=6371008.8,r=x=>x*Math.PI/180,dLat=r(c-a),dLng=r(d-b);
  const x=Math.sin(dLat/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(x)));
}
function nearestPlace(lat,lng,bid){
  const locs=placesOf(bid).locations||[];
  let best=null;
  locs.forEach(loc=>{
    const d=distanceM(lat,lng,loc.lat,loc.lng);
    if(d==null)return;
    if(!best||d<best.distM)best={loc,distM:d,inRange:d<=(loc.radiusM||DEF_R)};
  });
  return best;
}
function getPosition(){
  if(typeof Att!=='undefined'&&typeof Att.getPosition==='function')return Att.getPosition();
  return new Promise(resolve=>{
    if(!navigator.geolocation)return resolve({error:'此瀏覽器不支援定位，請改用 iPhone 的 Safari 或 Chrome。'});
    navigator.geolocation.getCurrentPosition(
      p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:Math.round(p.coords.accuracy||0),posTs:Math.round(p.timestamp||0)}),
      e=>resolve({error:e.code===1?'未允許定位。請到設定開啟定位服務，並允許此網站使用位置後再試。':(e.code===3?'定位逾時，請移到收訊較好處再試。':'無法取得位置，請確認手機定位已開啟。')}),
      {enableHighAccuracy:true,timeout:20000,maximumAge:0});
  });
}

let cpBid=null;

function appendLog(bid,detail){
  const all=ensurePlaces();
  const br=all[bid]||(all[bid]=emptyBranch());
  const who=(global.S&&S.cur)||{};
  br.log.push({at:Date.now(),atTaipei:taipeiNow(),byName:yenName(who.name||''),byRole:who.role||'',detail:String(detail||'')});
  br.log=br.log.slice(-40);
}

function savePlaces(){
  ensurePlaces();
  if(typeof save==='function')save();
}

function openGirlCheckinPlaces(bid){
  if(!canView()){
    if(typeof needRole==='function')return needRole(2,'小姐報班位置');
    return alert('需幹部以上才能查看小姐報班位置');
  }
  const all=ensurePlaces();
  const list=branchList();
  cpBid=bid||cpBid||bidNow();
  if(!list.some(b=>b.id===cpBid))cpBid=list[0]&&list[0].id||defBranch();
  const br=placesOf(cpBid);
  const edit=canEdit();
  const bname=b=>{
    if(typeof branchHTML==='function')return branchHTML(b.id||b);
    return esc(b.name||b.id)+(b.vi?`<span class=vi>${esc(b.vi)}</span>`:'');
  };
  const tabs=list.map(b=>`<button type=button class="${b.id===cpBid?'':'s'}" onclick="openGirlCheckinPlaces('${b.id}')">${bname(b)}</button>`).join(' ');
  const locs=br.locations||[];
  const locRows=locs.length?locs.map((loc,i)=>`<tr>
    <td>${edit?`<input data-cpname="${esc(loc.id)}" value="${esc(loc.name)}" style="width:8em;min-height:44px;font-size:16px">`:esc(loc.name)}</td>
    <td>${edit?`<input data-cplat="${esc(loc.id)}" value="${loc.lat}" inputmode=decimal style="width:8em;min-height:44px;font-size:16px">`:loc.lat}</td>
    <td>${edit?`<input data-cplng="${esc(loc.id)}" value="${loc.lng}" inputmode=decimal style="width:8em;min-height:44px;font-size:16px">`:loc.lng}</td>
    <td>${edit?`<input data-cprad="${esc(loc.id)}" type=number inputmode=numeric min=1 step=1 value="${loc.radiusM||DEF_R}" style="width:5em;min-height:44px;font-size:16px">`:((loc.radiusM||DEF_R)+' m')}</td>
    <td>${edit?`<button class=s type=button onclick="removeCheckinPlace('${esc(loc.id)}')">刪除</button>`:''}</td>
  </tr>`).join(''):`<tr><td colspan=5>尚未設定報班位置。未設定時，小姐仍可報班，紀錄會標「未驗證位置」。</td></tr>`;
  const logs=(br.log||[]).slice().sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,20);
  const logHtml=logs.length?`<div class=tw><table class=sch><tr><th>時間（台北）</th><th>誰</th><th>變更</th></tr>${logs.map(x=>`<tr><td>${esc(x.atTaipei||'')}</td><td>${esc(yenName(x.byName||''))}${x.byRole?'（'+esc(roleTxt(x.byRole))+'）':''}</td><td>${esc(x.detail||'')}</td></tr>`).join('')}</table></div>`:'<p style="font-size:13px;color:#aaa">尚無變更紀錄</p>';
  const storeHint=(typeof C==='function'&&C()&&isFinite(parseFloat(C().storeLat)))?'（少爺打卡座標已在「店家設定」，與此處分開）':'（少爺／公主打卡座標在「店家設定」，目前可能尚未填寫，與此處分開）';

  pageOpen(`<h2>小姐報班位置</h2>
<p style="font-size:14px">依分店設定是否開放小姐自行報班，以及報班必須在哪些位置的範圍內。幹部以上可代為報班，不受位置與開關限制。${storeHint}</p>
<p>${tabs}</p>
<div class=cpibox>
  <p><b>此分店小姐報班：</b> ${br.open?'<span style="color:#8c8">開啟</span>':'<span style="color:#f88">關閉</span>'}
    ${edit?`<button type=button class=s onclick="toggleGirlCheckinOpen()">${br.open?'改為關閉':'改為開啟'}</button>`:''}</p>
  <p style="font-size:13px;color:#9ab">關閉時，小姐報班頁會顯示「報班未開放」。預設半徑 ${DEF_R} 公尺；可新增多個位置（例如大門與另一入口）。</p>
  <div class=tw><table class=sch><tr><th>名稱</th><th>緯度</th><th>經度</th><th>半徑（公尺）</th><th></th></tr>${locRows}</table></div>
  ${edit?`<p style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
    <button type=button onclick="pinGirlCheckinPlace()">用目前位置設為報班位置</button>
    <span id=cpPinSt style="font-size:13px;color:#aaa"></span>
  </p>
  <details><summary>手動輸入經緯度後新增</summary>
    <p class=cprow><label>名稱 <input id=cpNewName value="報班位置" style="min-height:44px;font-size:16px;width:8em"></label>
    <label>緯度 <input id=cpNewLat inputmode=decimal placeholder="25.0" style="min-height:44px;font-size:16px;width:8em"></label>
    <label>經度 <input id=cpNewLng inputmode=decimal placeholder="121.5" style="min-height:44px;font-size:16px;width:8em"></label>
    <label>半徑 <input id=cpNewRad type=number inputmode=numeric min=1 step=1 value="${DEF_R}" style="min-height:44px;font-size:16px;width:5em"> 公尺</label>
    <button type=button onclick="addGirlCheckinPlaceManual()">新增位置</button></p>
  </details>
  <p><button type=button onclick="saveGirlCheckinPlaces()">儲存此分店設定</button></p>`:'<p style="font-size:13px;color:#9ab">幹部可查看；店長以上才能修改。</p>'}
</div>
<details><summary>變更紀錄</summary>${logHtml}</details>
<style>
.cpibox{background:var(--card,#222);border:1px solid var(--line,#333);border-radius:12px;padding:12px;margin:12px 0}
.cprow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.cprow label{display:flex;align-items:center;gap:6px;min-height:44px}
</style>`);
}

function collectEdits(bid){
  const br=placesOf(bid);
  const next=[];
  (br.locations||[]).forEach(loc=>{
    const nameEl=document.querySelector('[data-cpname="'+loc.id+'"]');
    const latEl=document.querySelector('[data-cplat="'+loc.id+'"]');
    const lngEl=document.querySelector('[data-cplng="'+loc.id+'"]');
    const radEl=document.querySelector('[data-cprad="'+loc.id+'"]');
    const rec=normLoc({
      id:loc.id,
      name:nameEl?nameEl.value:loc.name,
      lat:latEl?latEl.value:loc.lat,
      lng:lngEl?lngEl.value:loc.lng,
      radiusM:radEl?radEl.value:loc.radiusM
    });
    if(rec)next.push(rec);
  });
  return next;
}

function toggleGirlCheckinOpen(){
  if(!canEdit())return alert('需店長以上才能修改');
  const bid=cpBid||bidNow();
  collectAndApply(bid,false);
  const br=placesOf(bid);
  br.open=!br.open;
  appendLog(bid,br.open?'開啟小姐報班':'關閉小姐報班');
  savePlaces();
  if(typeof log==='function')log((br.open?'開啟':'關閉')+'「'+(typeof branchText==='function'?branchText(bid):bid)+'」小姐報班');
  openGirlCheckinPlaces(bid);
}
function collectAndApply(bid,doLog){
  const br=placesOf(bid);
  const next=collectEdits(bid);
  if(doLog){
    const before=JSON.stringify(br.locations||[]);
    const after=JSON.stringify(next);
    if(before!==after)appendLog(bid,'更新報班位置（'+next.length+' 處）');
  }
  br.locations=next;
}
function saveGirlCheckinPlaces(){
  if(!canEdit())return alert('需店長以上才能修改');
  const bid=cpBid||bidNow();
  collectAndApply(bid,true);
  savePlaces();
  if(typeof log==='function')log('已儲存「'+(typeof branchText==='function'?branchText(bid):bid)+'」小姐報班位置');
  if(typeof toast==='function')toast('已儲存');else alert('已儲存');
  openGirlCheckinPlaces(bid);
}
function removeCheckinPlace(id){
  if(!canEdit())return;
  if(!confirm('刪除這個報班位置？'))return;
  const bid=cpBid||bidNow();
  collectAndApply(bid,false);
  const br=placesOf(bid);
  const gone=(br.locations||[]).find(x=>x.id===id);
  br.locations=(br.locations||[]).filter(x=>x.id!==id);
  appendLog(bid,'刪除報班位置'+(gone?(' '+gone.name):''));
  savePlaces();
  openGirlCheckinPlaces(bid);
}
async function pinGirlCheckinPlace(){
  if(!canEdit())return alert('需店長以上才能修改');
  const st=document.getElementById('cpPinSt');
  if(st)st.textContent='正在取位置…';
  const pos=await getPosition();
  if(pos.error){if(st)st.textContent='';return alert(pos.error)}
  const bid=cpBid||bidNow();
  collectAndApply(bid,false);
  const br=placesOf(bid);
  const rec=normLoc({id:nid(),name:br.locations.length?'報班位置 '+(br.locations.length+1):'報班位置',lat:pos.lat,lng:pos.lng,radiusM:DEF_R});
  br.locations.push(rec);
  appendLog(bid,'用目前位置新增報班位置（±'+(pos.accuracy||0)+'m，半徑 '+DEF_R+' 公尺）');
  savePlaces();
  if(typeof log==='function')log('已用目前位置新增「'+(typeof branchText==='function'?branchText(bid):bid)+'」小姐報班位置');
  if(st)st.textContent='已加入目前位置';
  openGirlCheckinPlaces(bid);
}
function addGirlCheckinPlaceManual(){
  if(!canEdit())return alert('需店長以上才能修改');
  const lat=parseFloat((document.getElementById('cpNewLat')||{}).value);
  const lng=parseFloat((document.getElementById('cpNewLng')||{}).value);
  const rad=parseFloat((document.getElementById('cpNewRad')||{}).value);
  const name=((document.getElementById('cpNewName')||{}).value||'報班位置').trim();
  if(!isFinite(lat)||!isFinite(lng))return alert('請填有效的緯度、經度');
  const bid=cpBid||bidNow();
  collectAndApply(bid,false);
  const br=placesOf(bid);
  const rec=normLoc({id:nid(),name,lat,lng,radiusM:isFinite(rad)&&rad>0?rad:DEF_R});
  if(!rec)return alert('座標無效');
  br.locations.push(rec);
  appendLog(bid,'手動新增報班位置 '+rec.name);
  savePlaces();
  openGirlCheckinPlaces(bid);
}

global.ensureCheckinPlaces=ensurePlaces;
global.placesOf=placesOf;
global.nearestCheckinPlace=nearestPlace;
global.openGirlCheckinPlaces=openGirlCheckinPlaces;
global.toggleGirlCheckinOpen=toggleGirlCheckinOpen;
global.saveGirlCheckinPlaces=saveGirlCheckinPlaces;
global.removeCheckinPlace=removeCheckinPlace;
global.pinGirlCheckinPlace=pinGirlCheckinPlace;
global.addGirlCheckinPlaceManual=addGirlCheckinPlaceManual;
global.GIRL_CHECKIN_RADIUS=DEF_R;
})(typeof window!=='undefined'?window:globalThis);
