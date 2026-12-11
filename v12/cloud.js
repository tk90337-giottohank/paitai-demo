// v12.38 小姐轉台時間提醒（手動計時；days.rot 幹部以上才寫、config rotRemind 店長以上才寫）
// v12.31 小姐報班位置（依分店開關與座標）
// v12.30 幹部薪資（底薪＋當月總番數×職位每番抽成）
// v12.29 小姐名冊改以 2026-11-24 名牌為在職名單；報班頁隱藏已標離職者
// v12.28 傳統排檯表照片瀏覽器自動辨識（Firebase AI Logic）＋匯入雲端備份（Firestore sheetImports）
// v12.27 修正 iPhone Google 登入：具名 app 的 redirect 結果不再被 [DEFAULT]／setPersistence 清掉；popup 優先
// v12.26 主程式／報班／包廂三個登入分開（具名 Firebase app）；v12.25 匯入備份／校對、包廂鎖頭登出、店長職級；v12.24 登入畫面跟主題色
// v12.23 Google 登入＋幹部改權限＋kt 與 Google 合併
// v12.22 介面五組選單；換日重設離看板
// v12.21.4 換日補跑＋交易鎖修正（不把複製的舊 dayRoll 當成已完成）
// v12.21.2 可點規則：滿 bookedMax 間／他房私檯／暫停才灰；1–2 間仍可點
// v12.18 照片壓縮上傳＋分塊＋辨識佇列
// v12.16（過期換日不把已關帳舊房寫進今日；小姐報班頁幹部不導走）＋v12.15（拿掉 Apple 登入；打卡地圖／5 公尺）＋v12.14（打卡／請假／週排班、小姐獨立報班、Google 登入、客人點檯 QR）＋v12.13（新店 7 包廂清單；停用舊房不刪歷史）＋v12.12（07:10 自動換日＋昨日未完成＋重設包廂）＋v12.11（自動排台計分：偏藍勾＋今日台數＋無資料補台）＋v12.10（自動排台學習）＋v12.9（客人隨機點檯）＋v12.6（客人點檯平板）＋v12.5（換包廂・時間調整）＋v12.4（傳統排檯表）＋v12.3（登入紀錄）＋v12.2.1（餐點系統＋廚房收單）
// v12 雲端同步層：Firebase Auth（員工編號＋密碼）＋ Firestore 即時同步
import {firebaseConfig} from './firebase-config.js';
import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {bootNamedApp,clearLegacyDefaultSession,authReady} from './auth-scope.js?v=12.40';
import {recognizeSheetPhotos} from './recognize-sheet.js?v=12.40';
import {getAuth,connectAuthEmulator,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,onAuthStateChanged,updatePassword,updateProfile,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,linkWithPopup,linkWithRedirect} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {where,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,doc,collection,onSnapshot,setDoc,deleteDoc,getDoc,writeBatch,addDoc,query,orderBy,limit,updateDoc,onSnapshotsInSync,serverTimestamp,getDocs,runTransaction} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const EMU=/[?&]emu=1/.test(location.search);
const {app,auth}=bootNamedApp('staff');
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
if(EMU){try{connectFirestoreEmulator(db,'127.0.0.1',8080)}catch(e){}}
const authGate=authReady(auth);
let authGateDone=false;
authGate.finally(()=>{authGateDone=true;clearLegacyDefaultSession(['room'])});
const DOMAIN='paitai-system.local',mail=id=>String(id).trim().toLowerCase()+'@'+DOMAIN;
const RANK={'小姐':1,'少爺':1,'幹部':2,'經理':3,'店長':4,'老闆':5,'特殊':6,'tv':0,'kitchen':0,'room':0,'pending':0};const RL=r=>r=='特殊'?'冠廷':r=='kitchen'?'廚房':r=='room'?'房間平板':r=='pending'?'待核准':r;const ROLE_ALL=['小姐','少爺','幹部','經理','店長','老闆','特殊','tv','kitchen','room','pending'];
const KT_UID='PJGFBvQAUxSQQTdWgMLBsGwx7VN2';
const KT_GOOGLE_EMAILS=['tk90337@gmail.com'];
function googleEmailsOf(u){const out=[];if(!u)return out;if(u.email)out.push(String(u.email).toLowerCase());(u.providerData||[]).forEach(p=>{if(p&&p.email)out.push(String(p.email).toLowerCase())});return out}
function isKtGoogle(u){return googleEmailsOf(u).some(e=>KT_GOOGLE_EMAILS.includes(e))}
function isGuarded(u){return !!(u&&(u.role=='特殊'||String(u.staffId||'').toLowerCase()=='kt'||u.uid==KT_UID))}
function isGuanting(){return !!(st.prof&&st.prof.role=='特殊')||lv()>=(RANK['特殊']||6)}
function isOwnerPlus(){return lv()>=(RANK['老闆']||5)}
function canEditUser(u){if(!u||!st.user||u.uid==st.user.uid)return false;if(isGuarded(u)&&!isGuanting())return false;return (RANK[u.role]||0)<lv()}
function assignableRoles(){return ROLE_ALL.filter(r=>(RANK[r]||0)<lv()&&r!='pending')}
function taipeiNow(){return new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}
function isInAppBrowser(){const ua=navigator.userAgent||'';return /Line\//i.test(ua)||/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)||/Instagram/i.test(ua)||/MicroMessenger/i.test(ua)||(/Android/i.test(ua)&&/\;\s*wv\)/i.test(ua))||(/Android/i.test(ua)&&/Version\/\d/i.test(ua)&&/Safari/i.test(ua)&&!/Chrome\//i.test(ua)&&!/Firefox/i.test(ua))}
function googleHint(){return isInAppBrowser()?'Google 無法在 LINE 或其他 App 內建瀏覽器完成登入。請用系統的 Chrome 或 Safari 開啟本頁，再按「使用 Google 登入」。':''}
async function writePermLog(o){const rec={by:st.user&&st.user.uid,byName:(st.prof&&st.prof.name)||'',byRole:st.prof&&st.prof.role,targetUid:o.targetUid||'',targetName:o.targetName||'',targetStaffId:o.targetStaffId||'',fromRole:o.fromRole||'',toRole:o.toRole||'',action:o.action||'setRole',at:Date.now(),atTaipei:taipeiNow()};try{await addDoc(collection(db,'permLog'),rec)}catch(e){}if(typeof log==='function')log((rec.byName||'')+' 將 '+(rec.targetName||rec.targetStaffId)+' 權限 '+RL(rec.fromRole)+' → '+RL(rec.toRole)+'（'+rec.atTaipei+' 台北）')}

const LOCAL=new Set(['cur','op','users','usersExample','impSnap','wsSeq','rosterNames','renameLog','rosterMap','branches','branchId']);
const SETTINGS=['cfg','wines','catalog','cb','attVer','cutVer','cleanVer','imp1026','beerVer','sheetLearn','cadrePay','girlCheckinPlaces','rotRemind'];
const isDayKey=k=>!LOCAL.has(k)&&!SETTINGS.includes(k)&&!['hist','wineStore','wsLog','ledger','dayRoll'].includes(k);
const J=v=>JSON.stringify(v===undefined?null:v);
const st={user:null,prof:null,inited:null,dayId:null,unsub:[],dayUnsub:null,last:{set:{},day:{},hist:{},wine:{},led:{},wlog:new Set()},timer:null,pending:0,err:'',online:navigator.onLine};
const lv=()=>st.prof&&!st.prof.disabled?RANK[st.prof.role]||0:0;
const isOps=()=>lv()>=1&&st.prof&&st.prof.role!='小姐'&&st.prof.role!='pending';
const ROLL_ROLES=['特殊','老闆','店長','經理','幹部','少爺','小姐','room','tv','kitchen'];
const canRoll=()=>!!(st.user&&st.inited===true&&st.prof&&!st.prof.disabled&&ROLL_ROLES.includes(st.prof.role));
const girlPageUrl=()=>{const p=location.pathname.replace(/index\.html$/,'').replace(/\/?$/,'/');return p+'girl/'+location.search+location.hash};
// ---- 狀態指示 ----
function status(){const el=document.getElementById('sync');if(!el)return;let t,c;
 if(!st.user){t='☁ 未登入';c='#888'}else if(st.err){t='⚠ '+st.err;c='#e44'}else if(st.inited===false){t='☁ 雲端尚未初始化';c='#e90'}
 else if(!st.online){t=`📴 離線（本機暫存${st.pending?'・待上傳':''}）`;c='#e90'}else if(st.pending){t='⟳ 同步中…';c='#4af'}else{t='✓ 已同步';c='#2b8'}
 el.textContent=t;el.style.color=c;el.title=EMU?'模擬器模式':'Firebase paitai-system'}
addEventListener('online',()=>{st.online=true;status()});addEventListener('offline',()=>{st.online=false;status()});
onSnapshotsInSync(db,()=>status());
const ok=p=>{st.pending++;st.writes=(st.writes||0)+1;status();return p.then(()=>{st.pending=Math.max(0,st.pending-1);st.err='';status()}).catch(e=>{st.pending=Math.max(0,st.pending-1);st.err=e.code=='permission-denied'?'權限不足（未寫入）':'同步錯誤';console.warn(e);status();setTimeout(()=>{st.err='';status()},4000)})};
// ---- 由雲端套用到 S ----
function rerender(){try{render();if(typeof renderTV=='function'&&TVMODE)renderTV()}catch(e){console.warn(e)}}
function applyFields(data,bucket,keys){let ch=false;for(const k of keys){if(!(k in data))continue;if(bucket[k]===data[k])continue;bucket[k]=data[k];try{S[k]=JSON.parse(data[k])}catch(e){}ch=true}return ch}
function subDay(id){if(st.dayUnsub)st.dayUnsub();st.dayId=id;st.last.day={};
 st.dayUnsub=onSnapshot(doc(db,'days',id),snap=>{if(snap.metadata.hasPendingWrites)return;
  if(!snap.exists()){if(st.inited&&lv()>=1)push(true);return}
  const d=snap.data();if(applyFields(d,st.last.day,Object.keys(d))){if(typeof applyRosterNames==='function')applyRosterNames();rerender()}},e=>fail(e))}
function fail(e){console.warn(e);st.err=e.code=='permission-denied'?'權限不足':'連線錯誤';status()}
function startSync(){stopSync();foodSub();
 if(isKit()){openKitchen();status();return}
 st.unsub.push(onSnapshot(doc(db,'config','settings'),snap=>{if(snap.metadata.hasPendingWrites)return;st.inited=snap.exists();
  if(snap.exists()&&applyFields(snap.data(),st.last.set,SETTINGS))rerender();status();if(!st.inited&&isOwnerPlus())banner();if(st.inited){syncServerTime();if(typeof maybeDayRoll==='function')setTimeout(()=>maybeDayRoll({reason:'sync'}),600)}},fail));
 st.unsub.push(onSnapshot(doc(db,'config','roster'),snap=>{if(snap.metadata.hasPendingWrites)return;if(!snap.exists())return;const d=snap.data()||{};
  try{let n=typeof d.names==='string'?JSON.parse(d.names):(d.names||{});const nested=n&&typeof n==='object'&&!Array.isArray(n)&&Object.values(n)[0]&&typeof Object.values(n)[0]==='object'&&!Array.isArray(Object.values(n)[0]);S.rosterMap=nested?n:{xindian:n||{}};if(typeof defaultBranches==='function'&&!Array.isArray(S.branches))S.branches=defaultBranches();if(d.branches){try{const b=typeof d.branches==='string'?JSON.parse(d.branches):d.branches;if(Array.isArray(b)&&b.length)S.branches=b}catch(e){}}}catch(e){}
  try{S.renameLog=typeof d.log==='string'?JSON.parse(d.log):(d.log||S.renameLog||[])}catch(e){}
  if(typeof syncRosterNamesView==='function')syncRosterNamesView();
  st.last.roster=J({names:J(S.rosterMap||S.rosterNames||{}),log:J(S.renameLog||[]),branches:J(S.branches||[]),at:d.at,by:d.by});
  if(typeof applyRosterNames==='function')applyRosterNames();if(typeof paintBranchBar==='function')try{paintBranchBar()}catch(e){}rerender()},fail));
 subDay(S.openDay||bizDay(now()));
 if(isOps()){subGirlCheckin();subHr()}
 if(lv()>=2){
  st.unsub.push(onSnapshot(collection(db,'hist'),qs=>{if(qs.metadata.hasPendingWrites)return;const h={};qs.forEach(d=>{h[d.id]=JSON.parse(d.data().json);st.last.hist[d.id]=d.data().json});S.hist=Object.assign(S.hist||{},h);for(const k of Object.keys(S.hist))if(!h[k]&&st.last.hist[k]){delete S.hist[k];delete st.last.hist[k]}rerender()},fail));
  st.unsub.push(onSnapshot(collection(db,'wine'),qs=>{if(qs.metadata.hasPendingWrites)return;const L=[];qs.forEach(d=>{L.push(JSON.parse(d.data().json));st.last.wine[d.id]=d.data().json});L.sort((a,b)=>a.id-b.id);S.wineStore=L;rerender()},fail));
  st.unsub.push(onSnapshot(collection(db,'ledger'),qs=>{if(qs.metadata.hasPendingWrites)return;const L=[];qs.forEach(d=>{L.push(JSON.parse(d.data().json));st.last.led[d.id]=d.data().json});S.ledger=L;rerender()},fail));
  st.unsub.push(onSnapshot(query(collection(db,'wineLog'),orderBy('t','desc'),limit(200)),qs=>{if(qs.metadata.hasPendingWrites)return;const L=[];qs.forEach(d=>{st.last.wlog.add(d.id);L.push(JSON.parse(d.data().json))});S.wsLog=L;rerender()},fail))}
 status()}
function stopSync(){F.unsub.forEach(u=>u());F.unsub=[];st.unsub.forEach(u=>u());st.unsub=[];if(st.dayUnsub)st.dayUnsub();st.dayUnsub=null}
// ---- 由 S 寫回雲端（只寫有變動的欄位）----
function push(now_){if(!st.user||TVMODE||!isOps())return;clearTimeout(st.timer);st.timer=null;if(now_)return flush();st.timer=setTimeout(flush,600);status()}
function flush(){st.timer=null;if(!st.user||st.inited!==true||!isOps()){status();return}
 if(typeof applyRosterNames==='function')applyRosterNames();
 const id=S.openDay||bizDay(now());if(id!=st.dayId)subDay(id);
 // 當日
 const dch={};for(const k of Object.keys(S))if(isDayKey(k)){if(k==='rot'&&lv()<2)continue;const j=J(S[k]);if(st.last.day[k]!==j){dch[k]=j}}
 if(Object.keys(dch).length){const size=Object.values(dch).reduce((a,v)=>a+v.length,0);if(size>900000){st.err='當日資料過大';status()}Object.assign(st.last.day,dch);ok(setDoc(doc(db,'days',id),dch,{merge:true}))}
 // 設定（經理以上）
 if(lv()>=3){const sch={};for(const k of SETTINGS){const j=J(S[k]);if(st.last.set[k]!==j)sch[k]=j}if(Object.keys(sch).length){Object.assign(st.last.set,sch);ok(setDoc(doc(db,'config','settings'),sch,{merge:true}))}}
 if(lv()>=2){if(typeof ensureRosterMap==='function')ensureRosterMap();if(typeof syncRosterNamesView==='function')syncRosterNamesView();const rec={names:J(S.rosterMap||S.rosterNames||{}),log:J(S.renameLog||[]),branches:J(S.branches||(typeof defaultBranches==='function'?defaultBranches():[])),at:Date.now(),by:st.user.uid};const j=J(rec);if(st.last.roster!==j){st.last.roster=j;ok(setDoc(doc(db,'config','roster'),rec))}}
 // 歷史
 for(const [d,v] of Object.entries(S.hist||{})){const j=J(v);if(st.last.hist[d]===j)continue;if(lv()<2&&st.last.hist[d]!==undefined)continue;st.last.hist[d]=j;ok(setDoc(doc(db,'hist',d),{json:j,by:st.user.uid,at:Date.now()}))}
 if(lv()>=3)for(const d of Object.keys(st.last.hist))if(!(S.hist||{})[d]){delete st.last.hist[d];ok(deleteDoc(doc(db,'hist',d)))}
 // 寄酒
 if(lv()>=2){for(const w of S.wineStore||[]){const j=J(w);if(st.last.wine[w.id]===j)continue;st.last.wine[w.id]=j;ok(setDoc(doc(db,'wine',String(w.id)),{json:j}))}
  if(lv()>=3)for(const wid of Object.keys(st.last.wine))if(!(S.wineStore||[]).some(w=>String(w.id)==wid)){delete st.last.wine[wid];ok(deleteDoc(doc(db,'wine',wid)))}
  for(const e of S.ledger||[]){const j=J(e);if(st.last.led[e.id]===j)continue;if(st.last.led[e.id]!==undefined&&lv()<3)continue;st.last.led[e.id]=j;ok(setDoc(doc(db,'ledger',String(e.id)),{json:j,uid:st.user.uid,at:Date.now()}))}
  if(lv()>=3)for(const k of Object.keys(st.last.led))if(!(S.ledger||[]).some(e=>String(e.id)==k)){delete st.last.led[k];ok(deleteDoc(doc(db,'ledger',k)))}
  for(const e of S.wsLog||[]){const k=`${e.t}-${e.id}-${(e.act||'').length}`;if(st.last.wlog.has(k))continue;st.last.wlog.add(k);ok(setDoc(doc(db,'wineLog',k),{uid:st.user.uid,t:e.t,json:J(e)}))}}
 status()}
function audit(m){if(!st.user||TVMODE||!isOps()||st.inited!==true)return;addDoc(collection(db,'audit'),{uid:st.user.uid,name:st.prof.name,role:RL(st.prof.role),t:Date.now(),msg:String(m).slice(0,500)}).catch(()=>{})}
// ---- 登入畫面 ----
const ov=document.createElement('div');ov.id='fbLogin';ov.className='fb-login';ov.style.cssText='position:fixed;inset:0;z-index:9999;display:none;overflow:auto;padding:calc(24px + env(safe-area-inset-top,0px)) 24px calc(24px + env(safe-area-inset-bottom,0px));font-size:17px;background:var(--bg,#1b1d24)';document.body.appendChild(ov);
const APP_VER='v12.40';
function isiOS(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function isStandalone(){return !!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)}
function useRedirect(){return false} // 主畫面 App 也先走 popup；只有彈窗被擋才退回 redirect
let loginHold='';
function socialErr(e){
  const c=(e&&e.code)||'';
  const m=(e&&e.message)||'';
  if(c=='auth/operation-not-allowed')return 'Google 登入尚未在 Firebase 開啟（'+c+'）。請用員工編號密碼，或到 Firebase 主控台啟用 Google 登入。';
  if(c=='auth/unauthorized-domain')return '這個網址尚未列入 Google 登入授權網域（'+c+'）。請用編號密碼，並檢查 Firebase 授權網域是否包含 github.io。';
  if(c=='auth/network-request-failed')return '網路連不上 Google 登入（'+c+'）。請檢查網路後再試，或改用員工編號密碼。';
  if(c=='auth/popup-blocked')return '瀏覽器擋住了 Google 登入彈窗（'+c+'）。請允許彈窗後再試，或改用員工編號密碼。';
  if(c=='auth/popup-closed-by-user'||c=='auth/cancelled-popup-request')return '已取消 Google 登入（'+c+'）。若不是你關掉的，請再點一次，或改用員工編號密碼。';
  if(c=='auth/account-exists-with-different-credential')return '這個 Google 已用其他方式註冊（'+c+'）。請先用員工編號密碼登入再綁定。';
  if(c=='auth/web-storage-unsupported'||c=='auth/operation-not-supported-in-this-environment')return '這個環境無法完成 Google 登入（'+c+'）。請改用 Safari 打開本頁，或用員工編號密碼。';
  return 'Google 登入失敗：'+(c||m||'未知錯誤')+'。請再試一次，或改用員工編號密碼。';
}
async function logLoginFail(code,err){
  try{
    const rec={
      atMs:Date.now(),
      atTaipei:taipeiNow(),
      type:'google-fail',
      code:String(code||(err&&err.code)||'').slice(0,80),
      message:String((err&&(err.message||err))||code||'').slice(0,300),
      userAgent:(navigator.userAgent||'').slice(0,400),
      device:(typeof devSum==='function'?devSum():''),
      standalone:isStandalone(),
      ver:APP_VER,
      page:'staff'
    };
    await addDoc(collection(db,'loginFails'),rec);
  }catch(e){}
}
function consumeRedirectFlag(){
  try{
    if(sessionStorage.getItem('paitai-google-redirect')==='1'){
      sessionStorage.removeItem('paitai-google-redirect');
      return true;
    }
  }catch(e){}
  return false;
}
function loginUI(msg){if(msg)loginHold=msg;ov.style.display='block';const hint=msg||loginHold||googleHint();const stand=isStandalone();ov.innerHTML=`<div style="max-width:380px;margin:6vh auto"><h2>🔐 排檯系統登入</h2>${hint?`<p style="color:#f88">${hint}</p>`:''}
 <button id=fbG type=button style="width:100%;font-size:18px;padding:12px;margin:0 0 16px;background:#fff;color:#222;border-radius:10px;border:0;min-height:48px">使用 Google 登入</button>
 <p style="text-align:center;color:#888;font-size:13px;margin:0 0 12px">或用員工編號與密碼</p>
 <label>員工編號<br><input id=fbId autocomplete=username autocapitalize=none style="width:100%;font-size:20px;padding:8px"></label><br><br>
 <label>密碼<br><input id=fbPw type=password autocomplete=current-password style="width:100%;font-size:20px;padding:8px"></label><br><br>
 <button id=fbGo style="width:100%;font-size:20px;padding:12px">登入</button>
 <p style="font-size:14px"><a href="#" id=fbBoot class="login-link">首次啟用：建立最高權限帳號</a>・<a href="#" id=fbHelp class="login-link">登入教學</a>・<a href="girl/" class="login-link">小姐報班頁</a>・<a href="guest.html" class="login-link">包廂客人頁</a>${EMU?'・<b style="color:#e90">模擬器</b>':''}</p>
 ${stand?`<p style="color:#9ab;font-size:13px;margin:14px 0 0">你現在用的是主畫面 App。請直接點「使用 Google 登入」（會開彈窗）。若這裡沒有顯示 ${APP_VER}，請刪掉主畫面圖示，用 Safari 打開本頁再重新加入。</p>`:''}
 <p style="text-align:center;color:#667;font-size:12px;margin:18px 0 0">${APP_VER}${stand?' · 主畫面 App':''}</p></div>`;
 const go=async()=>{const id=fbId.value,pw=fbPw.value;if(!id||!pw)return;st.manual=true;fbGo.disabled=true;fbGo.textContent='登入中…';try{await signInWithEmailAndPassword(auth,mail(id),pw)}catch(e){loginUI(e.code=='auth/network-request-failed'?'網路連不上，請稍後再試（'+(e.code||'')+'）':'員工編號或密碼錯誤'+(e.code?'（'+e.code+'）':''))}};
 fbGo.onclick=go;fbPw.onkeydown=e=>{if(e.key=='Enter')go()};fbHelp.onclick=e=>{e.preventDefault();helpOverlay()};fbBoot.onclick=e=>{e.preventDefault();bootUI()};
 fbG.onclick=()=>socialLogin('google')}
async function socialLogin(kind){
  st.manual=true;
  if(kind==='apple')return loginUI('目前僅提供 Google 與編號密碼登入。');
  const hint=googleHint();
  if(hint)return loginUI(hint);
  const p=new GoogleAuthProvider();
  try{
    // GitHub Pages 無法代理 /__/auth；iOS 主畫面 App 的 redirect 常丟失結果。一律先 popup（含 standalone）。
    try{await signInWithPopup(auth,p);return}
    catch(e){
      const c=e.code||'';
      if(c=='auth/popup-closed-by-user'||c=='auth/cancelled-popup-request'){loginUI(socialErr(e));logLoginFail(c,e);return}
      if(!(c=='auth/popup-blocked'||c=='auth/operation-not-supported-in-this-environment'||c=='auth/web-storage-unsupported')){loginUI(socialErr(e));logLoginFail(c,e);return}
    }
    try{sessionStorage.setItem('paitai-google-redirect','1')}catch(e){}
    loginUI('彈窗無法使用，改為跳轉到 Google。完成後會回到本頁…');
    await signInWithRedirect(auth,p);
  }catch(e){
    const c=e.code||'';
    if(c=='auth/popup-closed-by-user'||c=='auth/cancelled-popup-request'){loginUI(socialErr(e));logLoginFail(c,e);return}
    loginUI(socialErr(e));
    logLoginFail(c,e);
  }
}
async function createPending(u){
  if(isKtGoogle(u)&&u.uid!==KT_UID)throw new Error('kt-google-must-link');
  const name=(u.displayName||(u.email||'').split('@')[0]||'新朋友').slice(0,40);
  const rec={staffId:('g-'+u.uid.slice(0,10)).toLowerCase(),name,role:'pending',rank:0,disabled:false,createdAt:Date.now(),provider:(u.providerData||[]).map(x=>x.providerId).join(','),email:u.email||''};
  await setDoc(doc(db,'users',u.uid),rec);return rec;
}
function pendingUI(){
  const p=st.prof||{};
  ov.style.display='block';
  ov.innerHTML=`<div style="max-width:380px;margin:6vh auto"><h2>等候核准</h2>
    <p>你的 Google 帳號已進來，但還沒有權限。請等幹部以上核准，並綁定身分（小姐編號或少爺編號）。尚無使用權，直到被指定職級。</p>
    <p>目前顯示名稱：<b>${esc(p.name||'')}</b></p>
    <label>修改顯示名稱<br><input id=pdNm value="${esc(p.name||'')}" style="width:100%;font-size:18px;padding:8px;min-height:44px"></label>
    <p><button id=pdSv type=button style="font-size:18px;padding:10px 16px;min-height:44px">儲存名字</button>
       <button id=pdOut type=button class=s style="font-size:18px;padding:10px 16px;min-height:44px">登出</button></p></div>`;
  pdSv.onclick=async()=>{const n=pdNm.value.trim().slice(0,40);if(!n)return;try{await updateDoc(doc(db,'users',st.user.uid),{name:n});st.prof={...st.prof,name:n};if(S.cur)S.cur.name=n;if(auth.currentUser)updateProfile(auth.currentUser,{displayName:n}).catch(()=>{});alert('已更新名字')}catch(e){alert('無法改名：'+(e.code||e.message))}};
  pdOut.onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}
function disabledUI(){
  const p=st.prof||{};
  ov.style.display='block';
  ov.innerHTML=`<div style="max-width:380px;margin:6vh auto"><h2>帳號已停用</h2>
    <p>此帳號已停用，請找老闆或冠廷。你仍可登出後改用其他帳號。</p>
    <p>目前顯示名稱：<b>${esc(p.name||'')}</b></p>
    <p><button id=dsOut type=button class=s style="font-size:18px;padding:10px 16px;min-height:44px">登出</button></p></div>`;
  dsOut.onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}

function wrongPageUI(kind){
  const p=st.prof||{};
  const room=p.room||String(p.staffId||'').replace(/^room-?/i,'');
  ov.style.display='block';
  ov.innerHTML=`<div style="max-width:380px;margin:6vh auto"><h2>這是排檯主程式</h2>
    <p>目前登入的是「${esc(room||'?')} 包廂平板」帳號，不能在主程式使用。請到包廂客人頁用房間平板帳號登入。主程式、報班頁、包廂頁的登入已分開，這裡登出不會把包廂頁一起登出。</p>
    <p><a class="login-link" href="guest.html">開啟包廂客人頁</a></p>
    <p><button id=wpOut type=button class=s style="font-size:18px;padding:10px 16px;min-height:44px">登出</button></p></div>`;
  wpOut.onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}

function bootUI(msg){ov.innerHTML=`<div style="max-width:380px;margin:6vh auto"><h2>首次啟用：建立最高權限帳號</h2><p style="font-size:14px">只能做一次。之後所有帳號都在系統內建立。</p><label>帳號類型<br><select id=bRole style="width:100%;font-size:20px;padding:8px"><option value="特殊" selected>冠廷（最高權限）</option><option value="老闆">老闆</option></select></label><br><br>${msg?`<p style="color:#f88">${msg}</p>`:''}
 <label>員工編號（英數）<br><input id=bId autocapitalize=none value="guanting" style="width:100%;font-size:20px;padding:8px"></label><br><br><label>名字<br><input id=bNm value="冠廷" style="width:100%;font-size:20px;padding:8px"></label><br><br>
 <label>密碼（至少 6 碼）<br><input id=bPw type=password autocomplete=new-password style="width:100%;font-size:20px;padding:8px"></label><br><br><button id=bGo style="width:100%;font-size:20px;padding:12px">建立並登入</button> <p><a href="#" id=bBack class="login-link">← 返回登入</a></p></div>`;
 bBack.onclick=e=>{e.preventDefault();loginUI()};
 bGo.onclick=async()=>{st.manual=true;const id=bId.value.trim(),pw=bPw.value;if(!/^[A-Za-z0-9._-]+$/.test(id))return bootUI('員工編號只能用英文、數字');if(pw.length<6)return bootUI('密碼至少 6 碼');bGo.disabled=true;
  let cred;try{cred=await createUserWithEmailAndPassword(auth,mail(id),pw)}catch(e){return bootUI(e.code=='auth/email-already-in-use'?'這個編號已存在，請直接登入':'建立失敗：'+e.code)}
  try{const b=writeBatch(db);const br=bRole.value=='老闆'?'老闆':'特殊';b.set(doc(db,'users',cred.user.uid),{staffId:id.toLowerCase(),name:bNm.value.trim()||RL(br),role:br,rank:RANK[br],disabled:false,createdAt:Date.now()});b.set(doc(db,'config','boot'),{uid:cred.user.uid,at:Date.now()});await b.commit();await savePw(cred.user.uid,pw).catch(()=>{})}
  catch(e){try{await cred.user.delete()}catch(_){}await signOut(auth).catch(()=>{});return bootUI('系統已經啟用過，不能再建立。請用老闆給你的帳號登入。')}}}
onAuthStateChanged(auth,async u=>{stopSync();st.user=u;st.prof=null;st.inited=null;
 if(!u){
  if(!authGateDone){
    if(ov.style.display!=='block')loginUI('正在確認登入狀態…');
    await authGate;
    if(auth.currentUser)return;
    if(loginHold==='正在確認登入狀態…'||loginHold.indexOf('改為跳轉到 Google')>=0||loginHold==='正在前往 Google，完成後會自動回到本頁…')loginHold='';
  }
  if(consumeRedirectFlag()&&!auth.currentUser){
    loginHold='Google 登入沒有完成（redirect-lost）。從主畫面 App 跳轉到 Google 再回來時，iPhone 常會失去登入結果。請再點「使用 Google 登入」（會開彈窗），或用 Safari 打開本頁，或用員工編號密碼。';
    logLoginFail('redirect-lost','standalone or redirect returned no user');
  }
  S.cur=null;status();loginUI();return
 }
 loginHold='';
 if(isKtGoogle(u)&&u.uid!==KT_UID){loginHold='這個 Google 帳號應與 kt（冠廷）合併（帳號未連結）。請先用 kt 編號密碼登入，再於「人員帳號管理」或個人設定按「綁定 Google」。';logLoginFail('kt-google-must-link','uid '+u.uid);await signOut(auth);loginUI(loginHold);return}
 let p;try{const s=await getDoc(doc(db,'users',u.uid));p=s.exists()?s.data():null;if(!p)p=await createPending(u)}catch(e){p=null;if(String(e&&e.message||'').includes('kt-google-must-link')){loginHold='這個 Google 帳號應與 kt（冠廷）合併（帳號未連結）。請先用 kt 編號密碼登入，再按「綁定 Google」。';logLoginFail('kt-google-must-link',e);await signOut(auth);loginUI(loginHold);return}}
 if(!p){loginHold='此帳號沒有權限資料，請找老闆';logLoginFail('no-profile','users doc missing');await signOut(auth);loginUI(loginHold);return}
 if(p.disabled){st.prof=p;disabledUI();status();return}
 if(p.role=='room'){st.prof=p;wrongPageUI('room');status();return}
 if(p.role=='小姐'){location.replace(girlPageUrl());return}
 st.prof=p;S.cur={name:p.name,role:p.role,uid:u.uid,staffId:p.staffId,girlId:p.girlId,branchId:p.branchId||'xindian'};S.op=p.name;S.branchId=(isOwnerPlus()&&S.branchId)||p.branchId||'xindian';const op=document.getElementById('op');if(op)op.value=p.name;
 if(p.role=='pending'){pendingUI();status();return}
 ov.style.display='none';startSync();if(location.hash=='#kitchen')openKitchen();rerender();log(`登入：${p.name}${p.role=='特殊'?'':'（'+RL(p.role)+'）'}`);const ty=st.manual?'登入':'自動登入';st.manual=false;loginLog(ty)});
// ---- 帳號選單 / 人員管理 ----
function openAccount(){const f=document.getElementById('dform'),p=st.prof||{};
 f.innerHTML=`<h3>👤 ${esc(p.name||'')}${p.role=='特殊'?'':'（'+esc(RL(p.role||''))+'）'}</h3><p style="font-size:13px">員工編號：${esc(p.staffId||'')}${p.email?'<br>'+esc(p.email):''}</p>
 <p><label>顯示名稱（可自行修改，不能改權限）<br><input id=myNm value="${esc(p.name||'')}" style="width:100%;max-width:280px;font-size:16px;padding:8px;min-height:44px"></label>
 <button type=button onclick="Cloud.setMyName()">儲存名字</button></p>
 <p><button type=button class=s onclick="Cloud.linkSocial('google')">綁定 Google</button></p>
 <button type=button onclick="Cloud.changePw()">改密碼</button> ${lv()>=2?'<button type=button onclick="Cloud.openStaff()">人員帳號管理</button> ':''}${isOwnerPlus()?'<button type=button class=s onclick="Cloud.migrate()">上傳本機資料到雲端（一次性）</button> ':''}<button type=button class=s onclick="openHelp()">登入教學</button>
 <p><button value=out>登出／切換人員</button> <button class=s value="">關閉</button></p>`;
 const d=document.getElementById('dlg');d.returnValue='';d.onclose=()=>{if(d.returnValue=='out'){if(!confirm('確定登出？'))return;log(`登出：${p.name}`);signOut(auth)}};if(d.open)d.close();d.showModal()}
async function changePw(){const pw=prompt('新密碼（至少 6 碼）');if(!pw)return;if(pw.length<6)return alert('至少 6 碼');try{await updatePassword(auth.currentUser,pw);await savePw(auth.currentUser.uid,pw).catch(()=>{});alert('已更新密碼')}catch(e){alert(e.code=='auth/requires-recent-login'?'為了安全，請先登出再登入一次後再改密碼':'失敗：'+e.code)}}
let usersUnsub=null,USERS=[];const PW={},PWshow={};
const canPw=u=>u&&(isGuanting()||(lv()>=4&&(RANK[u.role]||0)<lv()&&!isGuarded(u)));
const savePw=(uid,pw)=>setDoc(doc(db,'secrets',uid),{pw,updatedAt:Date.now(),updatedBy:st.user?st.user.uid:uid});
async function loadPw(uid){if(PW[uid]!==undefined)return PW[uid];try{const d=await getDoc(doc(db,'secrets',uid));PW[uid]=d.exists()?d.data().pw:null}catch(e){PW[uid]=null}return PW[uid]}
async function togglePw(uid){PWshow[uid]=!PWshow[uid];if(PWshow[uid])await loadPw(uid);redrawTbl()}
async function copyPw(uid){const pw=await loadPw(uid);if(!pw)return alert('未記錄');try{await navigator.clipboard.writeText(pw);alert('已複製')}catch(e){prompt('複製這個密碼',pw)}}
function redrawTbl(){const t=document.getElementById('stTbl');if(t)t.outerHTML=staffTbl()}
async function resetPw(uid){const u=USERS.find(x=>x.uid==uid);if(!canPw(u))return;const old=await loadPw(uid);if(!old)return alert('這個帳號沒有記錄密碼，無法在網頁上重設。\n請先停用舊帳號，再建立新編號。');
 const np=prompt(`替 ${u.name} 設定新密碼（至少 6 碼）`);if(!np)return;if(np.length<6)return alert('至少 6 碼');
 const sec=initializeApp(firebaseConfig,'rs'+Date.now()),sa=getAuth(sec);if(EMU)connectAuthEmulator(sa,'http://127.0.0.1:9099',{disableWarnings:true});
 try{const c=await signInWithEmailAndPassword(sa,mail(u.staffId),old);await updatePassword(c.user,np);await signOut(sa);await savePw(uid,np);PW[uid]=np;log(`重設密碼：${u.staffId}`);alert('已重設密碼');redrawTbl()}
 catch(e){alert(e.code=='auth/invalid-credential'||e.code=='auth/wrong-password'?'記錄的密碼已不正確（可能本人在別處改過），無法重設。請停用後重建。':'重設失敗：'+(e.code||e.message))}finally{deleteApp(sec).catch(()=>{})}}
let permUnsub=null,PERMLOGS=[];
function openStaff(){if(lv()<2)return alert('需幹部以上');document.getElementById('dlg').close();
 const uq=isGuanting()?query(collection(db,'users')):query(collection(db,'users'),where('rank','<',lv()));
 if(!usersUnsub)usersUnsub=onSnapshot(uq,qs=>{USERS=[];qs.forEach(d=>USERS.push({uid:d.id,...d.data()}));USERS.sort((a,b)=>(RANK[b.role]||0)-(RANK[a.role]||0)||String(a.staffId||'').localeCompare(String(b.staffId||'')));redrawTbl();const box=document.getElementById('permLogBox');if(box)box.outerHTML=permLogHtml()},fail);
 if(!permUnsub)permUnsub=onSnapshot(query(collection(db,'permLog'),orderBy('at','desc'),limit(30)),qs=>{PERMLOGS=[];qs.forEach(d=>PERMLOGS.push({id:d.id,...d.data()}));const box=document.getElementById('permLogBox');if(box)box.outerHTML=permLogHtml()},()=>{});
 drawStaff()}
function staffTbl(){const roles=assignableRoles();return`<table class=sch id=stTbl><tr><th>編號</th><th>名字</th><th>分店<span class=vi>Cửa hàng</span></th><th>角色</th><th>幹部職位<span class=vi>Chức vụ cán bộ</span></th><th>可修正已鎖金額<span class=vi>Sửa số đã khóa</span></th><th>狀態</th>${lv()>=4?'<th>密碼</th>':''}<th></th></tr>${USERS.map(u=>{const mine=u.uid==st.user.uid,can=canEditUser(u);
  return`<tr class="${u.test?'testacct':''}"><td>${esc(u.staffId)}${u.room?`<br><small>包廂 ${esc(u.room)}</small>`:''}${u.girlId?`<br><small>小姐 ${esc(u.girlId)}</small>`:''}${u.email?`<br><small>${esc(u.email)}</small>`:''}${u.test?`<br><small style="color:#fc3">測試帳號</small>`:''}</td><td>${esc(u.name)}${u.test?`<br><small style="color:#fc3">測試用・可稍後停用</small>`:''}</td><td>${isOwnerPlus()&&!mine?`<select onchange="Cloud.setBranch('${u.uid}',this.value)">${(typeof branches==='function'?branches():[{id:'xindian',name:'新店'},{id:'other',name:'另一間店'}]).map(b=>`<option value="${b.id}" ${(u.branchId||'xindian')==b.id?'selected':''}>${b.name}</option>`).join('')}</select>`:esc((typeof branchText==='function'?branchText(u.branchId||'xindian'):(u.branchId==='other'?'另一間店':'新店')))}</td><td>${can?`<select onchange="Cloud.setRole('${u.uid}',this.value)">${roles.map(r=>`<option value="${r}" ${r==u.role?'selected':''}>${r=='特殊'?'冠廷（最高）':RL(r)}</option>`).join('')}</select>`:esc(RL(u.role))+(mine?'（自己）':'')}</td><td>${lv()>=4?`<select onchange="Cloud.setCadrePost('${u.uid}',this.value)"><option value="">（未指定）</option>${(window.CADRE_POSTS||['店長','主要幹部','現場經理','儲備幹部']).map(p=>`<option value="${p}" ${(u.cadrePost||(typeof cadrePostOf==='function'&&cadrePostOf(u.uid))||'')==p?'selected':''}>${p}</option>`).join('')}</select>`:esc(u.cadrePost||(typeof cadrePostOf==='function'&&cadrePostOf(u.uid))||'—')}</td><td>${lv()>=4&&(RANK[u.role]||0)>=2&&(RANK[u.role]||0)<4?`<label style="display:inline-flex;align-items:center;gap:6px;min-height:44px"><input type=checkbox ${u.canAdjustLockedPay?'checked':''} onchange="Cloud.setCanAdjustLockedPay('${u.uid}',this.checked)"><span>授權</span></label>`:(u.canAdjustLockedPay?'已授權':(lv()>=4&&(RANK[u.role]||0)>=4?'職權內':'—'))}</td><td>${u.disabled?'<b style="color:#e44">停用</b>':'啟用'}</td>${lv()>=4?`<td>${canPw(u)?(PWshow[u.uid]?(PW[u.uid]?`<code>${esc(PW[u.uid])}</code>`:'<span style="color:#aaa">未記錄</span>'):'••••')+` <button type=button class=s onclick="Cloud.togglePw('${u.uid}')">${PWshow[u.uid]?'隱藏':'👁 顯示'}</button> <button type=button class=s onclick="Cloud.copyPw('${u.uid}')">複製</button> <button type=button class=s onclick="Cloud.resetPw('${u.uid}')">重設密碼</button>`:'—'}</td>`:''}<td>${can?`<button type=button class=s onclick="Cloud.setDisabled('${u.uid}',${!u.disabled})">${u.disabled?'啟用':'停用'}</button>`:''}</td></tr>`}).join('')}</table>`}
function permLogHtml(){return`<div id=permLogBox style="margin-top:16px"><h3>權限變更紀錄</h3>
  ${PERMLOGS.length?`<table class=sch><tr><th>誰</th><th>對象</th><th>從 → 到</th><th>時間（台北）</th></tr>${PERMLOGS.map(x=>`<tr><td>${esc(x.byName||x.by||'')}</td><td>${esc(x.targetName||x.targetStaffId||x.targetUid||'')}</td><td>${esc(x.action=='setCanAdjustLockedPay'||x.action=='setDisabled'?(x.fromRole||'')+' → '+(x.toRole||''):(RL(x.fromRole||'')+' → '+RL(x.toRole||'')))}${x.action=='setCanAdjustLockedPay'?'（可修正已鎖金額）':''}</td><td>${esc(x.atTaipei||'')}</td></tr>`).join('')}</table>`:'<p style="font-size:13px;color:#aaa">尚無紀錄</p>'}</div>`}
function drawStaff(){const roles=assignableRoles();
 const pend=USERS.filter(u=>u.role=='pending'&&!u.disabled);
 pageOpen(`<h2>人員帳號管理</h2>
 <p style="font-size:13px;color:#ccc">幹部以上可改職級低於自己的人。只能指派低於自己的職級。除冠廷外，誰都不能改冠廷的帳號。每次變更會先確認，並留下紀錄（誰、從→到、台北時間）。</p>
 ${pend.length?`<div style="background:#3a2a10;padding:12px;border-radius:12px;margin-bottom:12px"><h3>待核准的 Google 登入（${pend.length}）</h3>
  ${pend.map(u=>`<p style="margin:8px 0;padding:8px;background:#221">${esc(u.name)} <small>${esc(u.email||u.staffId||'')}</small><br>
    <input id="apId_${u.uid}" placeholder="員工編號或小姐編號（如 08 或 S01）" style="min-height:40px">
    <select id="apRole_${u.uid}">${roles.map(r=>`<option value="${r}" ${r=='小姐'?'selected':''}>${r=='特殊'?'冠廷（最高）':RL(r)}</option>`).join('')}</select>
    <button type=button onclick="Cloud.approveUser('${u.uid}')">核准並綁定</button>
    <button type=button class=s onclick="Cloud.setDisabled('${u.uid}',true)">拒絕／停用</button></p>`).join('')}</div>`:''}
 ${isOwnerPlus()?`<details open><summary>新增帳號（老闆以上）</summary><label>員工編號（英數）<input id=nId autocapitalize=none></label> <label>名字<input id=nNm></label> <label>角色 <select id=nRole>${roles.map(r=>`<option value="${r}" ${r=='少爺'?'selected':''}>${r=='特殊'?'冠廷（最高）':RL(r)}</option>`).join('')}</select></label> <label>所屬分店<span class=vi>Cửa hàng</span> <select id=nBranch>${(typeof branches==='function'?branches():[{id:'xindian',name:'新店'},{id:'other',name:'另一間店'}]).map(b=>`<option value="${b.id}" ${b.id==='xindian'?'selected':''}>${b.name}</option>`).join('')}</select></label> <label>小姐編號（角色選「小姐」時必填，如 08）<input id=nGirl placeholder="08"></label> <label>初始密碼（≥6）<input id=nPw></label> <button type=button onclick="Cloud.createStaff()">建立</button><p><button type=button onclick="Cloud.createRoomTabs()">🔑 一鍵建立每個包廂的房間平板帳號</button></p><p style="font-size:12px;color:#aaa">小姐請走獨立報班頁 <a href="girl/" target="_blank" rel="noopener">/v12/girl/</a>（不能進主系統）。TV 看板請建立角色「tv」的帳號。</p></details>`:''}
 <div class=tw>${staffTbl()}</div>
 ${permLogHtml()}
 <p style="font-size:12px;color:#aaa">密碼：店長可看經理以下；老闆可看店長以下；冠廷可看全部。有記錄密碼的帳號可按「重設密碼」；顯示「未記錄」的舊帳號忘記密碼時，請先停用再建立新編號。</p>`)}
async function createStaff(){if(!isOwnerPlus())return alert('只有老闆以上可以建立帳號');const id=nId.value.trim(),nm=nNm.value.trim()||id,role=nRole.value,pw=nPw.value;if((RANK[role]||0)>=lv())return alert('只能建立低於自己職級的帳號');let room='',girlId='';if(role=='room'){room=(prompt('這台房間平板綁定哪個包廂？（例 208）')||'').trim();if(!room)return}if(role=='小姐'){girlId=(document.getElementById('nGirl')&&nGirl.value.trim())||id;if(!girlId)return alert('請填小姐編號（如 08）')}if(role=='pending')return alert('請改選實際角色');if(!/^[A-Za-z0-9._-]+$/.test(id))return alert('員工編號只能用英文、數字');if(pw.length<6)return alert('密碼至少 6 碼');
 const sec=initializeApp(firebaseConfig,'sec'+Date.now()),sa=getAuth(sec);if(EMU)connectAuthEmulator(sa,'http://127.0.0.1:9099',{disableWarnings:true});
 try{const c=await createUserWithEmailAndPassword(sa,mail(id),pw);const branchId=(document.getElementById('nBranch')&&nBranch.value)||'xindian';await setDoc(doc(db,'users',c.user.uid),{staffId:id.toLowerCase(),name:nm,role,rank:RANK[role]||0,disabled:false,createdAt:Date.now(),by:st.user.uid,branchId,...(room?{room}:{}),...(girlId?{girlId}:{})});await signOut(sa);await savePw(c.user.uid,pw).catch(()=>{});log(`建立帳號 ${id}（${nm}・${RL(role)}${girlId?'・小姐'+girlId:''}）`);alert(`已建立：${id}（${RL(role)}${girlId?'・小姐編號 '+girlId:''}）`+(role=='小姐'?'\n請使用報班頁：'+girlPageUrl():''))}
 catch(e){alert(e.code=='auth/email-already-in-use'?'此編號已被使用':'建立失敗：'+(e.code||e.message))}finally{deleteApp(sec).catch(()=>{})}}
// v12.6.1 一鍵建立房間平板帳號（老闆以上；走同一個建立流程，密碼存 secrets）
async function mkUser(id,nm,role,pw,room){const sec=initializeApp(firebaseConfig,'sec'+Date.now()+Math.random()),sa=getAuth(sec);if(EMU)connectAuthEmulator(sa,'http://127.0.0.1:9099',{disableWarnings:true});
 try{const c=await createUserWithEmailAndPassword(sa,mail(id),pw);await setDoc(doc(db,'users',c.user.uid),{staffId:id.toLowerCase(),name:nm,role,rank:RANK[role]||0,disabled:false,createdAt:Date.now(),by:st.user.uid,branchId:'xindian',...(room?{room}:{})});await signOut(sa);await savePw(c.user.uid,pw).catch(()=>{});log(`建立帳號 ${id}（${nm}・${RL(role)}${room?'・'+room:''}）`);return c.user.uid}finally{deleteApp(sec).catch(()=>{})}}
function rndPw(){const A='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',b=new Uint32Array(16);crypto.getRandomValues(b);return [...b].map(x=>A[x%A.length]).join('')}
async function createRoomTabs(){if(!isOwnerPlus())return alert('只有老闆以上可以建立');const have=new Set(USERS.filter(u=>u.role=='room'&&u.room).map(u=>u.room));const todo=(typeof officialRooms==='function'?officialRooms():roomList()).filter(r=>!have.has(r));
 if(!todo.length)return alert('每個包廂都已經有房間平板帳號');if(!confirm(`建立 ${todo.length} 個房間平板帳號？\n${todo.map(r=>'room-'+r.toLowerCase()+' → '+r).join('\n')}\n（密碼隨機產生，可在本頁「查看密碼」）`))return;
 const done=[],bad=[];for(const r of todo){const id='room-'+r.toLowerCase();try{await mkUser(id,r+' 平板','room',rndPw(),r);done.push(id+'→'+r)}catch(e){bad.push(id+'：'+(e.code=='auth/email-already-in-use'?'編號已被使用':(e.code||e.message)))}}
 alert(`已建立 ${done.length} 個：\n${done.join('\n')}${bad.length?'\n\n失敗：\n'+bad.join('\n'):''}`);openStaff()}

async function setBranch(uid,branchId){
  if(!isOwnerPlus())return alert('只有老闆以上可以改所屬分店');
  const u=USERS.find(x=>x.uid==uid);if(!u)return;
  if((RANK[u.role]||0)>=lv()&&!isGuanting())return alert('只能改低於自己職級的帳號');
  const rec={...u,branchId:branchId||'xindian'};
  try{await updateDoc(doc(db,'users',uid),{branchId:rec.branchId});if(typeof setCadrePostLocal==='function'&&typeof cadrePostOf==='function'&&cadrePostOf(uid))setCadrePostLocal(uid,cadrePostOf(uid),{staffId:u.staffId,name:u.name,branchId:rec.branchId,disabled:!!u.disabled});log('將 '+(u.name||u.staffId)+' 所屬分店改為 '+(typeof branchText==='function'?branchText(rec.branchId):rec.branchId));openStaff()}
  catch(e){alert('無法改分店：'+(e.code||e.message))}
}
async function setRole(uid,role){
  const u=USERS.find(x=>x.uid==uid);
  if(lv()<2){alert('需幹部以上');return redrawTbl()}
  if(!u||!canEditUser(u)){alert('只能修改職級低於自己的人，且除冠廷外不能改冠廷的帳號');return redrawTbl()}
  if((RANK[role]||0)>=lv()||role=='pending'){alert('只能指派低於自己的職級');return redrawTbl()}
  if(u.role==role)return;
  if(!confirm('確定將「'+(u.name||u.staffId)+'」的權限從「'+RL(u.role)+'」改為「'+RL(role)+'」？'))return redrawTbl();
  const from=u.role;
  await ok(updateDoc(doc(db,'users',uid),{role,rank:RANK[role]||0}));
  await writePermLog({targetUid:uid,targetName:u.name,targetStaffId:u.staffId,fromRole:from,toRole:role,action:'setRole'});
}

async function setCadrePost(uid,post){
  if(lv()<4){alert('需店長以上才能指定幹部職位');return typeof redrawTbl==='function'&&redrawTbl()}
  const u=(typeof USERS!=='undefined'?USERS:[]).find(x=>x.uid==uid);
  if(!u)return;
  if(u.uid!==st.user.uid && !canEditUser(u) && !isGuanting()){alert('只能修改職級低於自己的人，且除冠廷外不能改冠廷的帳號');return redrawTbl()}
  const allow=['','店長','主要幹部','現場經理','儲備幹部'];
  if(!allow.includes(post)){alert('無效的幹部職位');return redrawTbl()}
  const meta={staffId:u.staffId,name:u.name,branchId:u.branchId||'xindian',disabled:!!u.disabled};
  if(typeof setCadrePostLocal==='function')setCadrePostLocal(uid,post,meta);
  try{await updateDoc(doc(db,'users',uid),{cadrePost:post||''})}catch(e){}
  const shown=(u.name==='特殊'?'冠廷':(u.name||u.staffId));
  if(typeof log==='function')log('將 '+shown+' 的幹部職位改為 '+(post||'（未指定）'));
  try{if(typeof drawStaff==='function')drawStaff()}catch(err){}
}
function canFixLockedPay(){
  if(lv()>=4)return true;
  const p=st.prof||{};
  return lv()>=2 && !!p.canAdjustLockedPay;
}
async function refreshPayPerm(){
  try{
    if(!st.user)return canFixLockedPay();
    const d=await getDoc(doc(db,'users',st.user.uid));
    if(d.exists()&&st.prof)st.prof.canAdjustLockedPay=!!d.data().canAdjustLockedPay;
  }catch(e){}
  return canFixLockedPay();
}
async function setCanAdjustLockedPay(uid,on){
  if(lv()<4){alert('需店長以上才能授予或收回「可修正已鎖金額」');return typeof redrawTbl==='function'&&redrawTbl()}
  const u=(typeof USERS!=='undefined'?USERS:[]).find(x=>x.uid==uid);
  if(!u)return;
  if(!isGuanting() && (RANK[u.role]||0)>=lv()){alert('只能修改職級低於自己的人');return redrawTbl()}
  if((RANK[u.role]||0)<2||(RANK[u.role]||0)>=4){alert('此權限只能授予幹部或經理');return redrawTbl()}
  const next=!!on;
  if(!!u.canAdjustLockedPay===next)return;
  const shown=(u.name==='特殊'?'冠廷':(u.name||u.staffId));
  if(!confirm((next?'授予':'收回')+'「'+shown+'」可修正已鎖金額？更正仍只能新增調整、不會改掉原金額。'))return redrawTbl();
  try{await updateDoc(doc(db,'users',uid),{canAdjustLockedPay:next})}catch(e){alert('更新失敗：'+(e.code||e.message));return redrawTbl()}
  u.canAdjustLockedPay=next;
  if(st.prof&&st.prof.uid===uid||(st.user&&st.user.uid===uid))st.prof.canAdjustLockedPay=next;
  await writePermLog({targetUid:uid,targetName:u.name,targetStaffId:u.staffId,fromRole:next?'無':'可修正已鎖金額',toRole:next?'可修正已鎖金額':'已收回',action:'setCanAdjustLockedPay'});
  try{if(typeof drawStaff==='function')drawStaff()}catch(err){}
}
async function getUsers(){
  try{
    const q=isGuanting()?query(collection(db,'users')):query(collection(db,'users'),where('rank','<',lv()));
    const qs=await getDocs(q);
    const L=[];qs.forEach(d=>L.push({uid:d.id,...d.data()}));
    return L;
  }catch(e){return (typeof USERS!=='undefined'?USERS.slice():[])}
}
async function getDayFields(id){
  st.daySnaps=st.daySnaps||{};
  if(st.daySnaps[id])return st.daySnaps[id];
  try{
    const snap=await getDoc(doc(db,'days',id));
    if(!snap.exists()){st.daySnaps[id]={exists:false,id};return st.daySnaps[id]}
    const d=snap.data()||{},rec={exists:true,id};
    for(const k of Object.keys(d)){
      try{rec[k]=typeof d[k]==='string'?JSON.parse(d[k]):d[k]}catch(e){rec[k]=d[k]}
    }
    st.daySnaps[id]=rec;return rec;
  }catch(e){return{exists:false,id}}
}
async function loadMonthDaySnaps(month,opts){
  const skip=(opts&&opts.skip)||new Set();
  const N=typeof daysIn==='function'?daysIn(month):31;
  const jobs=[];
  for(let i=1;i<=N;i++){
    const d=month+'-'+String(i).padStart(2,'0');
    if(skip&&skip.has&&skip.has(d))continue;
    jobs.push(getDayFields(d));
  }
  const L=await Promise.all(jobs);
  const out={};L.forEach(r=>{if(r&&r.id)out[r.id]=r});
  return out;
}

async function setDisabled(uid,v){
  const u=USERS.find(x=>x.uid==uid);
  if(lv()<2)return alert('需幹部以上');
  if(!u||!canEditUser(u))return alert('只能修改職級低於自己的人，且除冠廷外不能改冠廷的帳號');
  if(!confirm((v?'停用':'啟用')+'「'+(u.name||u.staffId)+'」（目前權限：'+RL(u.role)+'）？'))return;
  await ok(updateDoc(doc(db,'users',uid),{disabled:v}));
  await writePermLog({targetUid:uid,targetName:u.name,targetStaffId:u.staffId,fromRole:u.role,toRole:v?'停用':'啟用',action:'setDisabled'});
}
// ---- 一次性上傳本機資料 ----
function banner(){if(document.getElementById('fbBan'))return;const b=document.createElement('div');b.id='fbBan';b.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:9000;background:#e90;color:#000;padding:10px;font-size:16px;text-align:center';b.innerHTML='雲端還沒有資料。<button onclick="Cloud.migrate()">把這台裝置的資料上傳到雲端</button>';document.body.appendChild(b)}
async function migrate(){if(!isOwnerPlus())return alert('只有老闆以上可以上傳');if(!confirm('把「這台裝置」的資料上傳到雲端？\n（名冊、設定、訊息卡、當日營業、歷史、寄酒）\n雲端已有的同名資料會被覆蓋。'))return;
 const ops=[];const dd={};for(const k of Object.keys(S))if(isDayKey(k))dd[k]=J(S[k]);const ss={};for(const k of SETTINGS)ss[k]=J(S[k]);
 const id=S.openDay||bizDay(now());ops.push(['set','days/'+id,dd]);for(const [d,v] of Object.entries(S.hist||{}))ops.push(['set','hist/'+d,{json:J(v),by:st.user.uid,at:Date.now()}]);
 for(const w of S.wineStore||[])ops.push(['set','wine/'+w.id,{json:J(w)}]);for(const e of S.ledger||[])ops.push(['set','ledger/'+e.id,{json:J(e),uid:st.user.uid,at:Date.now()}]);for(const e of S.wsLog||[]){const k=`${e.t}-${e.id}-${(e.act||'').length}`;ops.push(['set','wineLog/'+k,{uid:st.user.uid,t:e.t,json:J(e)}])}
 ops.push(['set','config/settings',ss]);
 try{for(let i=0;i<ops.length;i+=400){const b=writeBatch(db);ops.slice(i,i+400).forEach(([,p,v])=>b.set(doc(db,...p.split('/')),v));await b.commit()}
  Object.assign(st.last.day,dd);Object.assign(st.last.set,ss);log(`上傳本機資料到雲端（${ops.length} 筆）`);document.getElementById('fbBan')?.remove();alert('上傳完成（'+ops.length+' 份文件）');startSync()}catch(e){alert('上傳失敗：'+(e.code||e.message))}}
// ---- 登入教學 ----
const HELP=`<h2>📖 登入教學</h2>
<h3>1. 每個人用「員工編號＋密碼」登入</h3><p>老闆會給你一組員工編號（例如 <b>sy01</b>）和初始密碼。打開排檯網址，輸入編號和密碼，按「登入」。不需要電子郵件。登入後會一直保持登入，直到按「登出」。</p>
<p>第一次登入後，點右上角 👤 →「改密碼」換成自己的密碼（至少 6 碼，可以用 6 位數字當 PIN）。</p>
<h3>2. 共用的手機或電腦（換人）</h3><p>點 👤 →「登出／切換人員」，再用自己的編號登入。每個操作都會記錄是誰做的，所以請不要用別人的帳號。</p>
<h3>3. 冠廷／老闆：建立和停用帳號</h3><p>第一次使用：冠廷在登入畫面點「首次啟用：建立最高權限帳號」（只能做一次），帳號類型選「冠廷（最高權限）」，編號建議 <b>guanting</b>，密碼自己設定。之後點 👤 →「人員帳號管理」→ 填 員工編號、名字、角色、初始密碼 →「建立」。離職或手機遺失：按「停用」，那個帳號馬上不能看也不能改。忘記密碼：停用舊帳號，再建一個新編號。</p>
<p>權限：小姐／少爺（排檯操作）＜ 幹部（手動匯入、寄酒、歷史紀錄、帳本新增）＜ 經理（設定、看金額、改角色）＜ 店長（經理的權限，並可管理經理及以下）＜ 老闆（建立帳號，可管理店長及以下）＜ 冠廷（最高，可管理老闆帳號）。老闆看不到也改不了冠廷的帳號；只有冠廷能建立同等權限的帳號；任何人都不能改自己的權限。</p>
<h3>4. TV 看板帳號</h3><p>老闆建立一個角色選「tv」的帳號（例如 <b>tv1</b>）。在電視的瀏覽器打開「排檯網址 + <b>#tv</b>」，用 tv 帳號登入一次就好。TV 帳號只能看，不能改任何資料，畫面會即時更新。</p>
<h3>5. iPhone 加入主畫面</h3><p>用 <b>Safari</b> 打開排檯網址 → 點下方「分享」⬆️ →「加入主畫面」→「新增」。之後從主畫面的圖示打開，就像 App 一樣。登入一次後會記住。</p>
<h3>6. 右上角的同步燈號</h3><p>✓ 已同步＝所有裝置都看到一樣的資料；⟳ 同步中＝正在上傳；📴 離線＝網路斷了，資料先存在這台，恢復網路後會自動上傳；⚠＝權限不足或錯誤。</p>`;
function helpOverlay(){ov.innerHTML=`<div style="max-width:560px;margin:3vh auto">${HELP}<p><button id=hBack style="font-size:18px;padding:10px">← 返回登入</button></p></div>`;hBack.onclick=()=>loginUI()}
// ===== v12.2 餐點系統＋廚房收單 =====
const FOOD_ROOMS=['102','103','105','106','201','202','203'];
const KIT_ST=['待做','製作中','已出餐'];
const MENU_SEED=[
 ['炒泡麵','Mì xào',0,'套餐內含'],['炒飯','Cơm chiên',0,'套餐內含'],['水餃','Sủi cảo',0,'套餐內含'],['蛋湯','Canh trứng',0,'套餐內含'],['桌面','Đồ ăn bàn',0,'套餐內含'],
 ['鹹豬肉','Thịt heo muối',300,'加點'],['乾煎虱目魚肚','Cá đối phi lê chiên',300,'加點','肚'],['炸物拼盤','Món chiên tổng hợp',500,'加點','炸'],['炸斑鳩','Chim cút chiên',300,'加點'],
 ['香腸','Lạp sườn chiên',300,'加點'],['烤魷魚','Mực nướng',300,'加點','魷'],['炸魚下巴','Mang cá chiên',300,'加點'],['虱目魚肚湯','Bụng cá đối nấu canh',300,'加點'],
 ['烤扁魚','Nướng cá chỉ vàng',300,'加點','烏'],['和風洋蔥','Nộm hành tây',300,'加點'],['炸雞翅（待確認）','Cánh gà rán',300,'加點'],['烤五花（待確認）','Thịt ba chỉ quay',300,'加點']];
// v12.6.1 英文／泰文（客人平板）；第三欄 1＝待確認
const TR={'炒泡麵':['Fried instant noodles','บะหมี่กึ่งสำเร็จรูปผัด'],'炒飯':['Fried rice','ข้าวผัด'],'水餃':['Boiled dumplings','เกี๊ยวต้ม'],'蛋湯':['Egg drop soup','ซุปไข่'],'桌面':['Table snacks','ของว่างบนโต๊ะ',1],
 '鹹豬肉':['Salted pork','หมูเค็ม'],'乾煎虱目魚肚':['Pan-fried milkfish belly','ท้องปลานวลจันทร์ทอด'],'炸物拼盤':['Fried platter','ของทอดรวม'],'炸斑鳩':['Fried turtledove','นกเขาทอด',1],
 '香腸':['Taiwanese sausage','ไส้กรอกไต้หวัน'],'烤魷魚':['Grilled squid','ปลาหมึกย่าง'],'炸魚下巴':['Fried fish collar','คางปลาทอด'],'虱目魚肚湯':['Milkfish belly soup','ซุปท้องปลานวลจันทร์'],
 '烤扁魚':['Grilled flatfish','ปลาตัวแบนย่าง',1],'和風洋蔥':['Japanese-style onion salad','สลัดหอมใหญ่สไตล์ญี่ปุ่น'],'炸雞翅（待確認）':['Fried chicken wings','ปีกไก่ทอด',1],'烤五花（待確認）':['Grilled pork belly','หมูสามชั้นย่าง',1],
 '百威（一手）':['Budweiser (1 pack)','บัดไวเซอร์ (1 แพ็ค)'],'金牌（一手）':['Taiwan Gold Medal beer (1 pack)','เบียร์ไต้หวันโกลด์เมดัล (1 แพ็ค)'],'海尼根（一手）':['Heineken (1 pack)','ไฮเนเก้น (1 แพ็ค)']};
const BR=[['皇家禮炮','Royal Salute','รอยัลซาลูท'],['約翰走路','Johnnie Walker','จอห์นนี่ วอล์กเกอร์'],['麥卡倫','Macallan','แมคคาลแลน'],['軒尼詩','Hennessy','เฮนเนสซี่'],['人頭馬','Rémy Martin','เรมี่ มาร์แตง'],['馬爹利','Martell','มาร์เทล'],['起瓦士','Chivas Regal','ชีวาส รีกัล'],['格蘭菲迪','Glenfiddich','เกลนฟิดดิช'],['百齡罈','Ballantine\'s','บัลแลนไทน์'],['高粱','Kaoliang liquor','เหล้าเกาเหลียง'],['蘇格登','The Singleton','เดอะ ซิงเกิลตัน'],['大摩','The Dalmore','เดอะ ดัลมอร์'],['白蘭地','Brandy','บรั่นดี'],['金門','Kinmen Kaoliang','เหล้าเกาเหลียงจินเหมิน'],['格蘭','Glen','เกลน'],['紅酒','Red wine','ไวน์แดง'],['香檳','Champagne','แชมเปญ'],['啤酒','Beer','เบียร์']];
function trOf(zh){if(TR[zh])return{en:TR[zh][0],th:TR[zh][1],trTodo:!!TR[zh][2]};const b=BR.find(x=>zh.includes(x[0]));if(b){const y=(zh.match(/(\d+)\s*年/)||[])[1],z=y?'':((zh.replace(b[0],'').match(/^\s*(\d+)\s*$/)||[])[1]||'');return{en:b[1]+(y?' '+y+' Year':z?' '+z:''),th:b[2]+(y?' '+y+' ปี':z?' '+z:''),trTodo:zh.replace(b[0],'').replace(/\d+\s*年/,'').replace(/[（）()\s]/g,'')!=''}}return{en:'',th:'',trTodo:true}}
const OLD_D={m06:'D 炸（待確認）',m07:'D 肚（待確認）',m08:'D 烏（待確認）',m09:'D 魷（待確認）'};
const F={dFix:false,menu:[],orders:[],seen:new Set(),first:true,day:null,unsub:[],sound:false,fo:{room:'',q:{},note:''}};
const isKit=()=>st.prof&&!st.prof.disabled&&st.prof.role=='kitchen';
function foodSub(){F.unsub.forEach(u=>u());F.unsub=[];F.first=true;F.day=bizDay(now());if(!isKit())gqSub();
 F.unsub.push(onSnapshot(collection(db,'menu'),qs=>{const L=[];qs.forEach(d=>L.push({id:d.id,...d.data()}));L.sort((a,b)=>(a.ord||0)-(b.ord||0));F.menu=L;
  if(!L.length&&lv()>=3&&!qs.metadata.fromCache)seedMenu();if(L.length&&lv()>=3&&!qs.metadata.fromCache&&S.cfg&&!S.cfg.drinkSeed){S.cfg.drinkSeed=1;save();seedDrinks(L)}
  if(L.length&&lv()>=3&&!F.dFix){F.dFix=true;const bad=L.filter(m=>OLD_D[m.id]&&m.zh==OLD_D[m.id]&&!m.vn&&!m.price&&m.cat=='套餐內含');if(bad.length){bad.forEach(m=>ok(deleteDoc(doc(db,'menu',m.id))));log('餐點：移除白板 D 區預設品項（冠廷確認非套餐內含）')}
   const SH={'炸物拼盤':'炸','乾煎虱目魚肚':'肚','烤扁魚':'烏','烤魷魚':'魷'};L.forEach(m=>{if(SH[m.zh]&&m.short===undefined)ok(setDoc(doc(db,'menu',m.id),{short:SH[m.zh]},{merge:true}))})}if(L.length&&lv()>=3&&!qs.metadata.fromCache&&true){F.trDone=F.trDone||new Set();let n=0;L.forEach(m=>{if(m.en===undefined&&!F.trDone.has(m.id)){F.trDone.add(m.id);ok(setDoc(doc(db,'menu',m.id),trOf(m.zh||''),{merge:true}));n++}});if(n)log(`餐點：補上英文／泰文名 ${n} 項（待確認者有標記）`)}
  foodDraw()},fail));
 F.unsub.push(onSnapshot(query(collection(db,'orders'),where('businessDay','==',F.day)),qs=>{const L=[];qs.forEach(d=>L.push({id:d.id,...d.data()}));L.sort((a,b)=>a.createdAt-b.createdAt);
  const fresh=L.filter(o=>!F.seen.has(o.id)&&o.status=='待做');if(!F.first&&!isKit())fresh.filter(o=>o.fromGuest).forEach(o=>{try{toast(`🛎 ${o.room} 客人點${o.items.some(i=>i.cat=='酒水')?'酒／餐':'餐'}：${o.items.map(i=>i.name+'×'+i.qty).join('、')}`);beep()}catch(e){}});L.forEach(o=>F.seen.add(o.id));
  F.orders=L;if(!F.first&&fresh.length)ding(fresh);F.first=false;foodDraw();try{render()}catch(e){}},fail))}
setInterval(()=>{if(st.user&&F.day&&bizDay(now())!=F.day)foodSub();kitDraw()},30000);
async function seedMenu(){const b=writeBatch(db);MENU_SEED.forEach((m,i)=>{const n=i<5?i+1:i+5;b.set(doc(db,'menu','m'+String(n).padStart(2,'0')),{zh:m[0],vn:m[1],price:m[2],cat:m[3],short:m[4]||'',on:true,ord:n})});await ok(b.commit());log('餐點：載入預設菜單（待確認）')}
// 帳單：本番已點的「加點」餐點
function foodBill(r,x){const L=[];for(const o of F.orders)if(o.room==r&&o.status!='取消'&&o.createdAt>=(x.start||0))for(const it of o.items||[])if((it.cat=='加點'||it.cat=='酒水')&&it.price>0)L.push([`餐點 ${it.name} × ${it.qty}`,it.price*it.qty]);return L}
// ---- 點餐 ----
function openOrder(room){if(lv()<1)return alert('需要少爺以上');if(room!==undefined){F.fo={room,q:{},note:''}}pageOpen('<div id=foodPg></div>');F.pg='order';foodDraw()}
function foQ(id,d){const q=F.fo.q;q[id]=Math.max(0,(q[id]||0)+d);if(!q[id])delete q[id];foodDraw()}
async function foSend(){const fo=F.fo;if(!fo.room)return alert('請先選包廂');const nt=document.getElementById('foNote');fo.note=nt?nt.value.trim():'';
 const items=Object.entries(fo.q).map(([id,qty])=>{const m=F.menu.find(z=>z.id==id);return m&&{id,name:m.zh,vn:m.vn||'',short:m.short||'',qty,price:m.cat!='套餐內含'?+m.price||0:0,cat:m.cat}}).filter(Boolean);
 if(!items.length)return alert('請點選餐點');
 const o={room:fo.room,items,note:fo.note,status:'待做',createdBy:st.user.uid,createdByName:st.prof.name,createdAt:Date.now(),businessDay:bizDay(now())};
 ok(addDoc(collection(db,'orders'),o));log(`點餐 ${fo.room}：${items.map(i=>i.name+'×'+i.qty).join('、')}${fo.note?'（'+fo.note+'）':''}`);if(nt)nt.value='';F.fo={room:fo.room,q:{},note:''};foodDraw();toastF('已送出到廚房')}
function toastF(t){const d=document.createElement('div');d.textContent=t;d.style.cssText='position:fixed;left:50%;top:20%;transform:translateX(-50%);background:#2b8;color:#fff;padding:14px 22px;border-radius:10px;font-size:20px;z-index:9999';document.body.appendChild(d);setTimeout(()=>d.remove(),1400)}
async function foCancel(id){const o=F.orders.find(z=>z.id==id);if(!o||!confirm(`取消 ${o.room} 這張單？`))return;ok(updateDoc(doc(db,'orders',id),{status:'取消',statusAt:Date.now(),statusBy:st.user.uid}));log(`取消點餐 ${o.room}：${o.items.map(i=>i.name+'×'+i.qty).join('、')}`)}
const ago=t=>{const m=Math.floor((Date.now()-t)/60000);return m<1?'剛剛':m+' 分'};
const stC={'待做':'#e44','製作中':'#e90','已出餐':'#2b8','取消':'#777'};
function orderHtml(){const fo=F.fo,rooms=[...new Set([...roomList(),...FOOD_ROOMS])];
 const grp=c=>F.menu.filter(m=>m.on!==false&&m.cat==c).map(m=>{const n=fo.q[m.id]||0;return`<div class=foIt style="display:flex;align-items:center;gap:6px;padding:8px;border-bottom:1px solid #333${n?';background:#234':''}"><div style="flex:1"><b style="font-size:17px">${m.short?`<span style="color:#fc6">[${esc(m.short)}]</span> `:''}${esc(m.zh)}</b>${m.price&&c=='加點'?` <span style="color:#fc6">$${m.price}</span>`:''}<div style="font-size:12px;color:#9ab">${esc(m.vn||'')}</div></div><button type=button style="width:44px;height:44px;font-size:22px" onclick="Food.q('${m.id}',-1)">−</button><b style="min-width:28px;text-align:center;font-size:20px">${n}</b><button type=button style="width:44px;height:44px;font-size:22px" onclick="Food.q('${m.id}',1)">＋</button></div>`}).join('');
 const sum=Object.entries(fo.q).reduce((a,[id,q])=>{const m=F.menu.find(z=>z.id==id);return a+(m&&m.cat!='套餐內含'?(+m.price||0)*q:0)},0);
 const mine=F.orders.filter(o=>o.room==fo.room).slice().reverse();
 return`<h2>🍽 點餐</h2><p>包廂：${rooms.map(r=>`<button type=button class=s style="min-width:56px;height:40px;${r==fo.room?'background:#4af;color:#000':''}" onclick="Food.room('${r}')">${esc(r)}${S.rooms&&S.rooms[r]?'●':''}</button>`).join(' ')}</p>
 ${!F.menu.length?'<p>菜單尚未建立（經理以上開啟後會自動載入預設菜單）</p>':''}
 <h3>套餐內含（$0）</h3>${grp('套餐內含')}<h3>加點（計價，會加進買單）</h3>${grp('加點')}${F.menu.some(m=>m.cat=='酒水'&&m.on!==false)?`<h3>酒水（計價）</h3>${grp('酒水')}`:''}
 <p><label>備註 <input id=foNote value="${esc(fo.note||'')}" placeholder="例：不要辣、先上" style="width:70%"></label></p>
 <p style="position:sticky;bottom:0;background:#111;padding:8px 0"><button type=button style="font-size:20px;padding:12px 28px;background:#2b8;color:#fff" onclick="Food.send()">送出 ${fo.room||'（未選包廂）'}${sum?` ・加點 $${sum}`:''}</button> ${lv()>=3?'<button type=button class=s onclick="Food.menuPg()">⚙ 餐點設定</button>':''} <button type=button class=s onclick="Food.kitchen()">🍳 廚房畫面</button></p>
 ${fo.room?`<h3>${esc(fo.room)} 今日點單</h3>${mine.map(o=>`<div style="padding:6px;border-left:4px solid ${stC[o.status]};margin:4px 0">${new Date(o.createdAt).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'})} <b style="color:${stC[o.status]}">${o.status}</b> ${o.items.map(i=>esc(i.name)+'×'+i.qty).join('、')}${o.note?' 📝'+esc(o.note):''} <small>${esc(o.createdByName||'')}</small> ${o.status=='待做'||lv()>=2&&o.status!='取消'?`<button type=button class=s onclick="Food.cancel('${o.id}')">取消</button>`:''}</div>`).join('')||'<p>尚無</p>'}`:''}`}
// ---- 餐點設定（經理以上）----
function menuHtml(){return`<h2>⚙ 餐點設定</h2><p style="font-size:12px;color:#aaa">「套餐內含」＝免費（$0），「加點」＝計價並加進該包廂買單。品名、越南文、價格、分類都可改（待冠廷確認）。</p>
 <div class=tw><table><tr><th>序</th><th>中文名</th><th>白板簡寫</th><th>越南文</th><th>英文名</th><th>泰文名</th><th>價格</th><th>分類</th><th>啟用</th><th></th></tr>${F.menu.map(m=>`<tr><td><input id=mo_${m.id} value="${m.ord||0}" style="width:40px"></td><td><input id=mz_${m.id} value="${esc(m.zh)}"></td><td><input id=ms_${m.id} value="${esc(m.short||'')}" style="width:40px"></td><td><input id=mv_${m.id} value="${esc(m.vn||'')}"></td><td><input id=mn_${m.id} value="${esc(m.en||'')}"></td><td><input id=mt_${m.id} value="${esc(m.th||'')}">${m.trTodo?'<div style="color:#fc6;font-size:12px">⚠ 待確認</div>':''}</td><td><input id=mp_${m.id} value="${m.price||0}" inputmode=numeric style="width:60px"></td><td><select id=mc_${m.id}>${['套餐內含','加點','酒水'].map(c=>`<option ${c==m.cat?'selected':''}>${c}</option>`).join('')}</select></td><td><input type=checkbox id=me_${m.id} ${m.on!==false?'checked':''}></td><td><button type=button class=s onclick="Food.mSave('${m.id}')">儲存</button> <button type=button class=s onclick="Food.mDel('${m.id}')">刪除</button></td></tr>`).join('')}</table></div>
 <p><button type=button onclick="Food.mAdd()">＋ 新增品項</button> <button type=button class=s onclick="Food.order()">← 回點餐</button></p>`}
function mSave(id){if(lv()<3)return;const g=k=>document.getElementById(k+'_'+id);const d0={zh:g('mz').value.trim(),short:g('ms').value.trim(),vn:g('mv').value.trim(),en:g('mn').value.trim(),th:g('mt').value.trim(),trTodo:(()=>{const m=F.menu.find(z=>z.id==id)||{};return !!m.trTodo&&g('mn').value.trim()==(m.en||'')&&g('mt').value.trim()==(m.th||'')})(),price:Math.max(0,+g('mp').value||0),cat:g('mc').value,on:g('me').checked,ord:+g('mo').value||0};const d=d0;if(!d.zh)return alert('請填中文名');ok(setDoc(doc(db,'menu',id),d));log(`餐點設定：${d.zh} ${d.cat} $${d.price}${d.on?'':'（停用）'}`);toastF('已儲存')}
function mDel(id){const m=F.menu.find(z=>z.id==id);if(lv()<3||!m||!confirm(`刪除 ${m.zh}？`))return;ok(deleteDoc(doc(db,'menu',id)));log(`餐點設定：刪除 ${m.zh}`)}
function mAdd(){if(lv()<3)return;const zh=prompt('中文名');if(!zh)return;const id='m'+Date.now().toString(36);ok(setDoc(doc(db,'menu',id),{zh,vn:'',price:300,cat:'加點',on:true,ord:(F.menu.length?Math.max(...F.menu.map(m=>m.ord||0)):0)+1}));log(`餐點設定：新增 ${zh}`)}
function foodDraw(){const p=document.getElementById('foodPg');if(p){const a=document.activeElement&&document.activeElement.id;const nt=document.getElementById('foNote');if(nt)F.fo.note=nt.value;if(a&&a.startsWith('m')&&a.includes('_')&&F.pg=='menu')return;p.innerHTML=F.pg=='menu'?menuHtml():orderHtml()}kitDraw()}
// ---- 廚房收單 ----
let kitEl=null;
function openKitchen(){if(!kitEl){kitEl=document.createElement('div');kitEl.id='kitchen';kitEl.style.cssText='background:#0b0d12;color:#eee;min-height:100vh;min-height:100dvh;padding:calc(8px + env(safe-area-inset-top,0px)) 8px calc(12px + env(safe-area-inset-bottom,0px));font-family:system-ui,sans-serif';document.body.appendChild(kitEl)}kitEl.style.display='block';document.documentElement.classList.add('view-kitchen');document.body.classList.add('view-kitchen');kitDraw()}
function closeKitchen(){if(kitEl)kitEl.style.display='none';document.documentElement.classList.remove('view-kitchen');document.body.classList.remove('view-kitchen');if(location.hash=='#kitchen')history.replaceState(null,'',location.pathname+location.search)}
function kitDraw(){if(!kitEl||kitEl.style.display=='none')return;const open=F.orders.filter(o=>o.status=='待做'||o.status=='製作中'),done=F.orders.filter(o=>o.status=='已出餐'&&Date.now()-(o.statusAt||0)<20*60000);
 const rooms=[...FOOD_ROOMS,...[...new Set(F.orders.map(o=>o.room))].filter(r=>!FOOD_ROOMS.includes(r))];
 kitEl.innerHTML=`<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px"><b style="font-size:22px">🍳 廚房收單 Bếp</b><span>待做 ${open.filter(o=>o.status=='待做').length}・製作中 ${open.filter(o=>o.status=='製作中').length}</span><span style="flex:1"></span>${F.sound?'🔔':`<button onclick="Food.snd()" style="font-size:16px">🔔 啟用聲音 Bật âm thanh</button>`} <span id=kclk>${new Date().toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'})}</span>${isKit()?' <button onclick="Cloud.logout&&Cloud.logout()" style="font-size:12px">登出<span class=vi>Đăng xuất</span></button>':' <button onclick="Food.closeK()">返回<span class=vi>Quay lại</span></button>'}</div>
 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px">${rooms.map(r=>{const os=open.filter(o=>o.room==r),ds=done.filter(o=>o.room==r);return`<div class=kcard data-room="${esc(r)}" style="border:3px solid ${os.some(o=>o.status=='待做')?'#e44':os.length?'#e90':'#333'};border-radius:10px;padding:8px;min-height:150px;background:#151923${os.some(o=>F.flash&&F.flash.has(o.id))?';animation:kfl 1s 4':''}"><div style="font-size:26px;font-weight:bold">${esc(r)}${S.rooms&&S.rooms[r]?' <small style="font-size:13px;color:#2b8">●在番</small>':''}</div>
  ${os.map(o=>`<div onclick="Food.next('${o.id}')" style="cursor:pointer;margin:6px 0;padding:6px;border-radius:8px;background:${o.status=='待做'?'#3a1518':'#3a2a10'}"><div style="display:flex;justify-content:space-between"><b style="color:${stC[o.status]}">${o.status=='待做'?'待做 Chờ':'製作中 Đang làm'}</b><span>${ago(o.createdAt)}</span></div>${o.movedFrom?`<div style="color:#fc6;font-size:13px">🔀 由 ${esc(o.movedFrom)} 換來</div>`:''}${o.items.map(i=>`<div style="font-size:20px">${i.short?`<b style="background:#fc6;color:#000;border-radius:4px;padding:0 5px;margin-right:4px">${esc(i.short)}</b>`:''}${esc(i.name)} <b style="color:#fc6">×${i.qty}</b><div style="font-size:13px;color:#9ab;margin-top:-2px">${esc(i.vn||'')}</div></div>`).join('')}${o.note?`<div style="color:#fc6">📝 ${esc(o.note)}</div>`:''}<div style="font-size:12px;color:#aaa;text-align:right">點一下 → ${o.status=='待做'?'製作中':'已出餐 Xong'}</div></div>`).join('')}
  ${ds.map(o=>`<div style="opacity:.45;font-size:13px">✓ ${o.items.map(i=>esc(i.name)+'×'+i.qty).join('、')}</div>`).join('')}</div>`}).join('')}</div><style>@keyframes kfl{50%{background:#7a1d22}}</style>`}
function kitNext(id){const o=F.orders.find(z=>z.id==id);if(!o)return;const n=o.status=='待做'?'製作中':'已出餐';ok(updateDoc(doc(db,'orders',id),{status:n,statusAt:Date.now(),statusBy:st.user.uid}));o.status=n;o.statusAt=Date.now();kitDraw()}
function ding(fresh){F.flash=new Set(fresh.map(o=>o.id));setTimeout(()=>{F.flash=null;kitDraw()},4500);if(!F.sound||!kitEl||kitEl.style.display=='none')return;try{const a=F.ac||(F.ac=new AudioContext());[0,.25,.5].forEach(t=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=880;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.3,a.currentTime+t);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+t+.2);o.start(a.currentTime+t);o.stop(a.currentTime+t+.22)})}catch(e){}}

// ===== v12.6 客人點檯平板：員工端 =====
const GQ={list:[],seen:new Set(),first:true};
function gqSub(){F.unsub.push(onSnapshot(query(collection(db,'guestReq'),where('businessDay','==',F.day)),qs=>{const L=[];qs.forEach(d=>L.push({id:d.id,...d.data()}));L.sort((a,b)=>a.createdAt-b.createdAt);
 const fresh=L.filter(q=>!GQ.seen.has(q.id)&&q.status=='已送出');L.forEach(q=>GQ.seen.add(q.id));if(!GQ.first&&fresh.length){try{beep()}catch(e){}}GQ.first=false;GQ.list=L;gqDraw()},fail))}
let gqEl=null;
function gqDraw(){if(!gqEl){gqEl=document.createElement('div');gqEl.id='guestQ';gqEl.style.cssText='position:fixed;right:8px;bottom:8px;z-index:940;max-width:min(460px,96vw);display:flex;flex-direction:column;gap:6px';document.body.appendChild(gqEl)}
 const P=GQ.list.filter(q=>q.status=='已送出');if(!P.length){gqEl.innerHTML='';return}const ro=TVMODE||lv()<1;
 gqEl.innerHTML=`<div style="background:#123;border:2px solid #fc3;border-radius:10px;padding:6px 8px;color:#fff;box-shadow:0 2px 10px #000"><b>🛎 包廂客人需求（${P.length}）</b>${P.map(q=>`<div style="border-top:1px solid #345;padding:5px 0;font-size:17px"><b style="color:#fc3">${esc(q.room)}</b> ${q.type=='呼叫'?'<b>呼叫 少爺/公主</b>':q.type=='續番選擇'?('<b>續番：'+(q.renewChoice=='keep'?'維持原樣':'更換小姐')+'</b>'):`${q.random?'🎲 隨機點檯：':'點小姐：'}<b>${(q.girls||[]).map(id=>{const g=G(id);return esc(id)+(g?' '+esc(String(g.name).replace(/^\s*\d+\s*/,'')):'')}).join('、')}</b>`} <small>${ago(q.createdAt)}</small>${q.note?`<div style="font-size:13px">📝 ${esc(q.note)}</div>`:''}${ro?'':`<div style="margin-top:3px">${q.type=='呼叫'?`<button onclick="Food.gq('${q.id}','已處理')" style="background:#2b8;color:#fff">✓ 知道了，馬上去</button>`:`<button onclick="Food.gq('${q.id}','已確認')" style="background:#2b8;color:#fff">✓ 確認（紅勾${q.random?'・隨機':''}）</button> <button onclick="Food.gq('${q.id}','已拒絕')" class=s>✕ 婉拒</button>`}</div>`}</div>`).join('')}</div>`}
async function gqAct(id,stt){const q=GQ.list.find(z=>z.id==id);if(!q)return;if(lv()<1)return alert('請先登入');
 if(stt=='已確認'){if(lv()<1)return;const x=S.rooms[q.room];if(!x)return alert(`${q.room} 目前沒有開番，請先開番再確認`);const bad=[];
  for(const gid of q.girls||[]){const g=G(gid);if(!g){bad.push(gid);continue}if(g.room&&g.room!=q.room&&!confirm(`${g.id} 目前在 ${g.room}，改到 ${q.room}？`)){bad.push(gid);continue}if(g.room!=q.room)seat(g,q.room,'red');else S.redLog.unshift({t:now(),girl:g.id,room:q.room})}
  log(`🛎 ${q.room} 客人${q.random?'隨機點檯':'點小姐'}確認：${(q.girls||[]).filter(z=>!bad.includes(z)).join('、')||'無'}${bad.length?'（未排：'+bad.join('、')+'）':''}`);save();render()}
 else log(`🛎 ${q.room} ${q.type=='呼叫'?'呼叫 少爺/公主 已處理':(q.random?'客人隨機點檯 婉拒':'客人點小姐 婉拒')}`);
 ok(updateDoc(doc(db,'guestReq',id),{status:stt,handledBy:st.user.uid,handledByName:st.prof.name,handledAt:Date.now()}))}
// 可點小姐清單（給包廂平板，只有編號、名字、照片）
let availLast='';
function buildAvailList(room){if(typeof guestAvailList==='function')return guestAvailList(room);
 if(typeof guestPickState==='function')return(typeof girlsHere==='function'?girlsHere('xindian'):(S.girls||[])).map(g=>{const st=guestPickState(g,room);if(st.st=='hide')return null;const item={id:g.id,name:String(g.name||'').replace(/^\s*\d+\s*號?\s*/,''),...(g.photo?{photo:g.photo}:{})};if(st.st=='grey'){item.busy=true;item.reason=st.reason;if(st.room)item.room=st.room}return item}).filter(Boolean);
 const d=bizDay(now()),X=(S.dayExt||{})[d]||{},early=X.early||{};
 return (typeof girlsHere==='function'?girlsHere('xindian'):(S.girls||[])).filter(g=>g&&g.on&&!g.gone&&!g.leave&&g.status!='下班'&&!(early&&early[g.id])&&!((X.others||[]).includes(g.id))).map(g=>({id:g.id,name:String(g.name||'').replace(/^\s*\d+\s*號?\s*/,'')}))}
setInterval(()=>{if(!st.user||!isOps()||TVMODE||st.inited!==true||!S.girls)return;const d=bizDay(now());
 const list=buildAvailList();
 const j=JSON.stringify({list,d});if(j==availLast)return;availLast=j;ok(setDoc(doc(db,'public','avail'),{list,day:d,at:Date.now()}));syncGuestTokenViews()},5000);
async function seedDrinks(L){if(L.some(m=>m.cat=='酒水'))return;const b=writeBatch(db);let n=100;(S.wines||[]).forEach((w,i)=>{if(!w||!w.name)return;b.set(doc(db,'menu','w'+String(i+1).padStart(2,'0')),{zh:w.name,vn:'',price:+w.price||0,cat:'酒水',on:true,ord:n++})});
 [['百威','beerAdd_百威'],['金牌','beerAdd_金牌'],['海尼根','beerAdd_海尼根']].forEach(([k,c],i)=>b.set(doc(db,'menu','b'+(i+1)),{zh:k+'（一手）',vn:'',price:+((S.cfg||{})[c])||0,cat:'酒水',on:true,ord:n++}));await ok(b.commit());log('餐點：由酒單建立「酒水」分類（待確認）')}

window.Food={gq:gqAct,q:foQ,send:foSend,cancel:foCancel,room:r=>{const nt=document.getElementById('foNote');if(nt)nt.value='';F.fo={room:r,q:{},note:''};foodDraw()},order:()=>{F.pg='order';foodDraw()},menuPg:()=>{if(lv()<3)return;F.pg='menu';foodDraw()},mSave,mDel,mAdd,kitchen:openKitchen,closeK:closeKitchen,next:kitNext,snd:()=>{F.sound=true;try{(F.ac||(F.ac=new AudioContext())).resume()}catch(e){}kitDraw()},bill:foodBill,state:F,moveRoom:(from,to,since)=>{F.orders.filter(o=>o.room==from&&o.createdAt>=since-60000&&o.status!='取消').forEach(o=>{o.room=to;ok(updateDoc(doc(db,'orders',o.id),{room:to,movedFrom:from}))});foodDraw()},open:openOrder};
window.openOrder=()=>openOrder();window.openKitchen=openKitchen;
addEventListener('hashchange',()=>{if(location.hash=='#kitchen'&&st.user)openKitchen()});

// ===== v12.3 登入紀錄 =====
function devSum(){const u=navigator.userAgent;const os=/iPhone/.test(u)?'iPhone':/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows 電腦':/Macintosh/.test(u)?'Mac 電腦':/Linux/.test(u)?'Linux 電腦':'其他裝置';
 const br=/Edg\//.test(u)?'Edge':/Line\//.test(u)?'LINE 內建瀏覽器':/CriOS|Chrome\//.test(u)?'Chrome':/FxiOS|Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'瀏覽器';return os+' '+br+(matchMedia('(display-mode: standalone)').matches||navigator.standalone?'（主畫面 App）':'')}
const tmo=(u,ms)=>Promise.race([fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject(r.status)),new Promise((_,j)=>setTimeout(()=>j('timeout'),ms))]);
async function ipInfo(){let ip='未知',city='',country='';
 try{const j=await tmo('https://ipapi.co/json/',3500);if(j&&j.ip){ip=j.ip;city=j.city||'';country=j.country_name||''}}catch(e){}
 if(ip=='未知')try{const j=await tmo('https://api.ipify.org?format=json',3500);if(j&&j.ip)ip=j.ip}catch(e){}
 return {ip,city,country}}
async function loginLog(type){try{const u=st.user,p=st.prof;if(!u||!p)return;const k='ll_'+u.uid;if(type=='自動登入'&&sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1');
 const g=await ipInfo();await addDoc(collection(db,'loginLogs'),{uid:u.uid,staffId:p.staffId||'',name:p.name||'',role:p.role,rank:RANK[p.role]||0,at:serverTimestamp(),atMs:Date.now(),ip:g.ip,city:g.city,country:g.country,userAgent:navigator.userAgent.slice(0,300),device:devSum(),type})}catch(e){console.warn('loginLog',e)}}
const LL={rows:[],who:'',d1:'',d2:''};
const tpe=ms=>new Date(ms).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const tpeDay=ms=>new Date(ms).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
async function openLoginLogs(){if(!isOwnerPlus())return alert('只有老闆以上可以看登入紀錄');
 pageOpen('<h2>🔐 登入紀錄</h2><div id=llPg>載入中…</div>');
 try{const q=isGuanting()?query(collection(db,'loginLogs'),orderBy('atMs','desc'),limit(1000)):query(collection(db,'loginLogs'),where('rank','<',lv()),limit(3000));
  const qs=await getDocs(q);LL.rows=[];qs.forEach(d=>LL.rows.push({id:d.id,...d.data()}));LL.rows.sort((a,b)=>b.atMs-a.atMs);llDraw()}
 catch(e){const el=document.getElementById('llPg');if(el)el.innerHTML='讀取失敗：'+(e.code=='permission-denied'?'權限不足（規則可能尚未發布）':e.code||e.message)}}
function llDraw(){const el=document.getElementById('llPg');if(!el)return;const ppl=[...new Map(LL.rows.map(r=>[r.uid,r.name+'（'+r.staffId+'）'])).entries()];
 const R=LL.rows.filter(r=>(!LL.who||r.uid==LL.who)&&(!LL.d1||tpeDay(r.atMs)>=LL.d1)&&(!LL.d2||tpeDay(r.atMs)<=LL.d2));
 el.innerHTML=`<p>人員 <select onchange="Cloud.llF('who',this.value)"><option value="">全部</option>${ppl.map(([u,n])=>`<option value="${u}" ${u==LL.who?'selected':''}>${esc(n)}</option>`).join('')}</select>
 日期 <input type=date value="${LL.d1}" onchange="Cloud.llF('d1',this.value)"> ～ <input type=date value="${LL.d2}" onchange="Cloud.llF('d2',this.value)"> <span style="color:#aaa">共 ${R.length} 筆（台北時間）</span></p>
 <div class=tw><table><tr><th>時間</th><th>人員</th><th>角色</th><th>方式</th><th>裝置</th><th>IP</th><th>地點</th>${isGuanting()?'<th></th>':''}</tr>${R.map(r=>`<tr><td>${tpe(r.atMs)}</td><td>${esc(r.name)}<br><small>${esc(r.staffId)}</small></td><td>${esc(RL(r.role))}</td><td>${esc(r.type)}</td><td title="${esc(r.userAgent||'')}">${esc(r.device||'')}</td><td>${esc(r.ip||'未知')}</td><td>${esc([r.city,r.country].filter(Boolean).join('，'))||'—'}</td>${isGuanting()?`<td><button type=button class=s onclick="Cloud.llDel('${r.id}')">刪除</button></td>`:''}</tr>`).join('')}</table></div>
 <p style="font-size:12px;color:#aaa">冠廷可看全部；老闆只看得到老闆以下的人。IP／地點由免費服務查詢，僅供參考（手機網路的地點常不準）。</p>`}
function llF(k,v){LL[k]=v;llDraw()}
async function llDel(id){if(!isGuanting()||!confirm('刪除這筆登入紀錄？'))return;try{await deleteDoc(doc(db,'loginLogs',id));LL.rows=LL.rows.filter(r=>r.id!=id);llDraw()}catch(e){alert('刪除失敗：'+e.code)}}
window.openLoginLogs=openLoginLogs;

window.openHelp=()=>pageOpen(HELP);
window.openLogin=()=>st.user?openAccount():loginUI();

// ---- v12.12 伺服器時間＋換日鎖（Spark 無排程，由任一職員裝置觸發）----
st.timeOffset=0;st.pongAt=0;
async function syncServerTime(){
 const id=S.openDay||((typeof bizDay==='function')?bizDay(Date.now()):null);if(!id)return;
 try{
  if(isOps()&&!TVMODE){
   const ref=doc(db,'days',id);
   await setDoc(ref,{_pong:serverTimestamp()},{merge:true});
   const snap=await getDoc(ref);const ts=snap.exists()&&snap.data()._pong;
   if(ts&&ts.toMillis){st.timeOffset=ts.toMillis()-Date.now();st.pongAt=Date.now()}
  }else{
   const snap=await getDoc(doc(db,'days',id));const ts=snap.exists()&&snap.data()._pong;
   if(ts&&ts.toMillis){st.timeOffset=ts.toMillis()-Date.now();st.pongAt=Date.now()}
  }
 }catch(e){console.warn('syncServerTime',e)}
}
function serverNow(){if(!st.pongAt||Date.now()-st.pongAt>15*60000)syncServerTime();return Date.now()+(st.timeOffset||0)}
function parseRoll(v){if(!v)return null;if(typeof v==='object')return v;try{return JSON.parse(v)}catch(e){return null}}
function parseOpenDay(v){if(v==null||v==='')return'';if(typeof v==='object')return v.day||v.id||'';try{const x=typeof v==='string'&&(v[0]==='"'||v[0]==='{'||v[0]==='[')?JSON.parse(v):v;return typeof x==='string'?x:(x&&(x.day||x.id)||'')}catch(e){return String(v)}}
async function peekDay(id){
 if(!id)return{exists:false};
 try{const snap=await getDoc(doc(db,'days',id));if(!snap.exists())return{exists:false};
  const d=snap.data()||{};
  return{exists:true,openDay:parseOpenDay(d.openDay),dayRoll:parseRoll(d.dayRoll)}
 }catch(e){return{exists:false}}
}
async function tryDayRoll(from,to){
 if(!canRoll())return{ok:false,reason:'no-write'};
 if(!from||!to||from==to)return{ok:false,reason:'same'};
 const ref=doc(db,'days',to);
 try{
  const won=await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   const data=snap.exists()?snap.data():{};
   const cur=parseRoll(data.dayRoll);
   const open=parseOpenDay(data.openDay);
   const age=cur&&cur.at?Date.now()-cur.at:9e99;
   // 只有「同一段 from→to 已完成」才算已換日；複製過來的舊 dayRoll（from/to 不同）不當成完成
   if(cur&&cur.status==='done'&&cur.from===from&&cur.to===to)return 'done';
   if(open===to&&cur&&cur.status==='done'&&cur.to===to&&cur.from===from)return 'done';
   if(cur&&cur.status==='pending'&&age<120000&&cur.uid&&st.user&&cur.uid!==st.user.uid)return 'busy';
   tx.set(ref,{dayRoll:J({status:'pending',from,to,at:Date.now(),by:(st.prof&&st.prof.name)||'',uid:st.user&&st.user.uid})},{merge:true});
   return 'won'
  });
  if(won==='done')return{ok:true,won:false,already:true};
  if(won==='busy')return{ok:true,won:false,reason:'busy'};
  return{ok:true,won:won==='won'}
 }catch(e){console.warn('tryDayRoll',e);return{ok:false,reason:e.code||String(e)}}
}
async function markDayRollDone(from,to){
 if(!canRoll())return;
 const rec=J({status:'done',from,to,at:Date.now(),by:(st.prof&&st.prof.name)||'',uid:st.user&&st.user.uid});
 try{await setDoc(doc(db,'days',to),{dayRoll:rec,openDay:J(to)},{merge:true});if(st.last.day)st.last.day.dayRoll=rec}catch(e){console.warn(e)}
}
async function followDayRoll(from,to){
 try{const snap=await getDoc(doc(db,'days',to));if(!snap.exists())return false;const cur=parseRoll(snap.data().dayRoll);const open=parseOpenDay(snap.data().openDay);
  return!!((cur&&cur.status==='done'&&cur.to===to&&(!from||cur.from===from))||(open===to&&cur&&cur.status==='done'&&cur.to===to))}catch(e){return false}
}
function followDay(id){if(!id)return;if(st.dayId!=id)subDay(id)}
async function flushTo(id,extra){
 if(!canRoll())throw new Error('cannot-flush');
 if(id!=st.dayId)subDay(id);
 const dch={};for(const k of Object.keys(S))if(isDayKey(k)){if(k==='rot'&&lv()<2)continue;dch[k]=J(S[k])}
 if(S.carryover)dch.carryover=J(S.carryover);
 if(S.openDay)dch.openDay=J(id);
 if(extra&&('dayRoll' in extra)){if(extra.dayRoll==null){/* 歸檔舊日時不要把新日的鎖寫回去 */}else dch.dayRoll=typeof extra.dayRoll==='string'?extra.dayRoll:J(extra.dayRoll)}
 Object.assign(st.last.day,dch);
 st.pending++;status();
 try{await setDoc(doc(db,'days',id),dch,{merge:true})}finally{st.pending=Math.max(0,st.pending-1);status()}
 if(S.hist){for(const [d,v] of Object.entries(S.hist)){const j=J(v);if(st.last.hist[d]===j)continue;if(lv()<2&&st.last.hist[d]!==undefined)continue;st.last.hist[d]=j;try{await setDoc(doc(db,'hist',d),{json:j,by:st.user.uid,at:Date.now()})}catch(e){console.warn(e)}}}
}

// ---- v12.14 小姐報班自動匯入、打卡／請假、社群綁定、客人 QR ----
window.HR=window.HR||{punches:[],leaves:[],tokens:[]};
function girlHasSessions(id,day){
  if((S.sheetLog||[]).some(e=>e&&e.day==day&&(e.girls||[]).includes(id)))return true;
  if((S.taiLog||[]).some(e=>e&&e.day==day&&e.girl==id))return true;
  for(const r of Object.keys(S.rooms||{})){
    const x=S.rooms[r]; if(!x)continue;
    const bans=[].concat(...(x.bans||[]));
    if(bans.includes(id))return true;
  }
  return false;
}
function applyGirlCheckins(rows){
  if(!isOps())return;
  let ch=false;
  const today=S.openDay||(typeof bizDay==='function'?bizDay(now()):'');
  S.checkin=S.checkin||{}; S.att=S.att||{}; S.girlCancelReq=S.girlCancelReq||[];
  (rows||[]).forEach(r=>{
    const id=String(r.girlId||'').trim(); if(!id)return;
    if(r.test||id==='T57')return; // 測試報班不匯入正式排檯／台數
    const day=r.day; if(!day)return;
    const g=typeof G==='function'?G(id):null;
    if(r.on && !r.cancelReq){
      S.checkin[day]=S.checkin[day]||[];
      if(!S.checkin[day].some(c=>c.id==id)){
        S.checkin[day].push({order:S.checkin[day].length+1,id,t:r.at||Date.now(),src:'self'});
        ch=true;
      }
      S.att[day]=S.att[day]||{};
      if(S.att[day][id]!='上班'){S.att[day][id]='上班';ch=true}
      if(day==today&&g){
        if(!g.on){g.on=true;ch=true}
        if(g.leave){g.leave=false;ch=true}
        if(!g.clockAt)g.clockAt=r.at||Date.now();
        if(g.status==='未到'||!g.status)g.status='休息室';
      }
    }else if(r.offKind==='early'||r.offKind==='normal'||r.clockOut){
      const at=r.offAt||r.at||Date.now();
      const kind=r.offKind==='early'?'early':'normal';
      S.att[day]=S.att[day]||{};
      if(S.att[day][id]!='上班'){S.att[day][id]='上班';ch=true}
      S.checkin[day]=S.checkin[day]||[];
      if(!S.checkin[day].some(c=>c.id==id)){
        S.checkin[day].push({order:S.checkin[day].length+1,id,t:r.at||at,src:r.src||'self'});
        ch=true;
      }
      const prev=typeof clockOutMetaOf==='function'?clockOutMetaOf(id,day):(((S.clockOutMeta||{})[day]||{})[id]);
      if(!prev||prev.at!==at||prev.kind!==kind){
        const opt={kind,at,reason:r.offReason||'',by:r.offBy||r.by||'',src:r.offSrc||r.src||'self',silent:true};
        if(day==today&&typeof applyClockOut==='function')applyClockOut(id,opt);
        else if(typeof saveClockOutMeta==='function')saveClockOutMeta(id,Object.assign({day},opt));
        else{
          (S.clockOut=S.clockOut||{})[day]=S.clockOut[day]||{};
          S.clockOut[day][id]=at;
          (S.clockOutMeta=S.clockOutMeta||{})[day]=S.clockOutMeta[day]||{};
          S.clockOutMeta[day][id]={kind,at,day,reason:opt.reason,by:opt.by,src:opt.src};
        }
        ch=true;
      }
    }else if(r.cancelReq || r.on===false){
      if(girlHasSessions(id,day)){
        if(r.review!='需幹部處理'){
          ok(updateDoc(doc(db,'girlCheckin',r.id||(day+'_'+id)),{review:'需幹部處理',on:true,reviewNote:'已有番，不能自行取消',reviewAt:Date.now()}));
        }
        if(!S.girlCancelReq.some(x=>x.girlId==id&&x.day==day)){
          S.girlCancelReq.push({girlId:id,name:r.name|| (g&&g.name)||id,day,at:r.cancelAt||Date.now()});
          ch=true; if(typeof log==='function')log('小姐 '+id+' 申請取消報班，但今日已有番，請幹部處理');
        }
      }else{
        const list=(S.checkin[day]||[]).filter(c=>c.id!=id);
        if((S.checkin[day]||[]).length!=list.length){S.checkin[day]=list;ch=true}
        if(S.att[day]&&S.att[day][id]){delete S.att[day][id];ch=true}
        if(day==today&&g&&g.on&&!g.room){g.on=false;ch=true}
      }
    }
  });
  if(ch){if(typeof save==='function')save();publishGirlHist(today);rerender()}
}
function subGirlCheckin(){
  const today=S.openDay||(typeof bizDay==='function'?bizDay(now()):'');
  const prev=(()=>{try{const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-1);return d.toISOString().slice(0,10)}catch(_){return today}})();
  const days=[...new Set([today,prev].filter(Boolean))];
  if(!days.length)return;
  st.unsub.push(onSnapshot(query(collection(db,'girlCheckin'),where('day','in',days)),qs=>{
    if(!isOps()||qs.metadata.hasPendingWrites)return;
    applyGirlCheckins(qs.docs.map(d=>({id:d.id,...d.data()})));
  },fail));
}
function dayStartMs(day){
  const m=String(day||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m)return 0;
  const n=Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T07:10:00+08:00');
  return Number.isFinite(n)?n:0;
}
function compactSessionRow(e,id){
  const tm=e&&(e.tm||e.start||e.t||e.beg);
  const end=e&&(e.end||e.endedAt||e.fin||e.endTm);
  const fmt=v=>{
    if(v==null||v==='')return '';
    if(typeof v==='number'||/^\d{11,}$/.test(String(v))){
      try{return new Date(+v).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'})}catch(err){return String(v)}
    }
    const s=String(v);const m=s.match(/(\d{1,2}:\d{2})/);return m?m[1]:s;
  };
  return {
    room:(e&&(e.room||e.rm))||'',
    start:fmt(tm),end:fmt(end),
    ended:!!(e&&(e.ended||e.end||e.fin)),
    ban:(e&&(e.ban||e.seq||e.mark))||'',
    priv:!!(e&&(e.priv||(Array.isArray(e.privs)&&e.privs.includes(id)))),
    why:(e&&(e.why||e.reason))||''
  };
}
function sessionRowsForGirl(day,id){
  let rows=[];
  try{if(typeof sheetRows==='function')rows=(sheetRows(day)||[]).filter(r=>r&&(r.girls||[]).includes(id))}catch(e){}
  if(!rows.length)rows=(S.sheetLog||[]).filter(e=>e&&e.day==day&&(e.girls||[]).includes(id));
  if((!rows.length||day!==S.openDay)&&S.hist&&S.hist[day]&&Array.isArray(S.hist[day].rows)){
    const hr=S.hist[day].rows.filter(r=>r&&(r.girls||[]).includes(id));
    if(hr.length)rows=hr;
  }
  return rows.map(e=>compactSessionRow(e,id));
}
function girlDayStats(day,id){
  const sessions=sessionRowsForGirl(day,id);
  let tai=0,priv=0,order=0;
  try{
    if(S.openDay===day&&typeof girlDay==='function'){
      const r=girlDay(id,day);
      tai=+(r&&r.tai)||0;priv=+(r&&r.priv)||0;order=+(r&&(r.obN||r.order))||0;
    }else{
      const rec=(S.hist||{})[day];
      const g=rec&&rec.girls&&rec.girls[id];
      if(g){tai=+g.tai||0;priv=+g.priv||0;order=+(g.order||g.obN||0)}
      else if(typeof girlDay==='function'){
        const r=girlDay(id,day);
        tai=+(r&&r.tai)||0;priv=+(r&&r.priv)||0;order=+(r&&(r.obN||r.order))||0;
      }else{
        const tlog=(S.taiLog||[]).filter(e=>e&&e.day==day&&e.girl==id);
        const srows=(S.sheetLog||[]).filter(e=>e&&e.day==day&&(e.girls||[]).includes(id));
        priv=tlog.filter(e=>e.priv).length;
        order=(S.orderBonus||[]).filter(e=>e&&e.girl==id&&(e.day==day||(typeof bizDay==='function'&&bizDay(e.t)==day))).length;
        tai=tlog.reduce((a,e)=>a+(+e.tai||1),0)||srows.length;
      }
    }
  }catch(e){}
  if(!tai&&sessions.length)tai=sessions.length;
  const g=(typeof G==='function'&&G(id))||{id};
  const name=(typeof gNick==='function'?gNick(g):(g&&(g.name||g.nm))||id);
  const branchId=(typeof branchOf==='function'&&g&&branchOf(g))||(typeof currentBranch==='function'?currentBranch():'');
  return {day,girlId:id,name,tai,priv,order,sessions:sessions.length,rows:sessions,branchId,dayStartMs:dayStartMs(day),updatedAt:Date.now()};
}
function idsForGirlHist(day){
  const ids=new Set();
  (S.checkin[day]||[]).forEach(c=>{if(c&&c.id)ids.add(c.id)});
  Object.keys(((S.att||{})[day])||{}).forEach(id=>ids.add(id));
  if(day===(S.openDay||'')&&typeof girlsHere==='function')girlsHere().forEach(g=>{if(g&&g.on)ids.add(g.id)});
  const rec=(S.hist||{})[day];
  if(rec&&rec.girls)Object.keys(rec.girls).forEach(id=>ids.add(id));
  if(rec&&Array.isArray(rec.rows))rec.rows.forEach(r=>(r.girls||[]).forEach(id=>ids.add(id)));
  try{if(typeof sheetRows==='function')(sheetRows(day)||[]).forEach(r=>(r.girls||[]).forEach(id=>ids.add(id)))}catch(e){}
  (S.sheetLog||[]).filter(e=>e&&e.day==day).forEach(e=>(e.girls||[]).forEach(id=>ids.add(id)));
  return ids;
}
function publishGirlHist(day){
  if(!isOps()||!day)return;
  idsForGirlHist(day).forEach(id=>{
    const rec=girlDayStats(day,id);
    ok(setDoc(doc(db,'girlHist',day+'_'+id),rec,{merge:true}));
  });
}
function publishGirlHistRange(month){
  if(!isOps()||!month)return;
  const days=new Set(Object.keys(S.hist||{}).filter(d=>String(d).startsWith(month)));
  if(S.openDay&&String(S.openDay).startsWith(month))days.add(S.openDay);
  days.forEach(d=>publishGirlHist(d));
}
function subHr(){
  if(!isOps())return;
  const today=S.openDay||(typeof bizDay==='function'?bizDay(now()):'');
  st.unsub.push(onSnapshot(query(collection(db,'punches'),where('day','==',today)),qs=>{
    HR.punches=qs.docs.map(d=>({id:d.id,...d.data()}));HR.punches.sort((a,b)=>(a.clientAt||0)-(b.clientAt||0));
  },fail));
  st.unsub.push(onSnapshot(collection(db,'leaves'),qs=>{
    HR.leaves=qs.docs.map(d=>({id:d.id,...d.data()}));
  },fail));
  st.unsub.push(onSnapshot(query(collection(db,'guestTokens'),where('day','==',today)),qs=>{
    HR.tokens=qs.docs.map(d=>({id:d.id,...d.data()}));
    syncGuestTokenViews();
  },fail));
}
function myStaffId(){
  const p=st.prof||{};
  if(p.staffId&&(S.staff||[]).some(s=>s.id==p.staffId))return p.staffId;
  const byName=(S.staff||[]).find(s=>s.name==p.name);
  return byName?byName.id:p.staffId||'';
}
function canPunchRole(){return isOps()}
function markPresent(staffId,day){
  if(!staffId)return;
  S.staffPay=S.staffPay||{};
  const rec=S.staffPay[day]||{day,present:[],saved:false};
  rec.present=rec.present||[];
  if(!rec.present.includes(staffId)){rec.present=rec.present.concat([staffId]);rec.auto=rec.auto||[];if(!rec.auto.includes(staffId))rec.auto.push(staffId);S.staffPay[day]=rec;if(typeof save==='function')save()}
}
async function writePunch(rec){
  if(!canPunchRole())throw new Error('沒有打卡權限');
  const day=typeof bizDay==='function'?bizDay(now()):'';
  const sid=myStaffId();
  const flags=rec.flags||[];
  const id=day+'_'+(sid||st.user.uid)+'_'+rec.type+'_'+Date.now();
  const row={
    uid:st.user.uid,staffId:sid,name:(st.prof&&st.prof.name)||'',role:RL(st.prof&&st.prof.role),
    type:rec.type,day,at:Date.now(),clientAt:Date.now(),posTs:rec.posTs||Date.now(),
    lat:rec.lat,lng:rec.lng,accuracy:rec.accuracy,address:rec.address||'',
    distM:rec.distM,inRange:rec.inRange,flags,ua:rec.ua||'',
    review:(rec.needsReview===false?'':(rec.needsReview||flags.length)?'待審':''),
  };
  await ok(setDoc(doc(db,'punches',id),row));
  if(rec.type==='in')markPresent(sid,day);
  if(typeof log==='function')log((rec.type==='in'?'上班':'下班')+'打卡'+(flags.length?'（'+flags.join('、')+'）':''));
}
async function reviewPunch(id,v,note){
  if(lv()<2)return alert('需幹部以上');
  await ok(updateDoc(doc(db,'punches',id),{review:v,reviewBy:st.user.uid,reviewByName:st.prof.name,reviewNote:note||'',reviewAt:Date.now()}));
}
async function askLeave(o){
  const sid=myStaffId();
  const id='L_'+st.user.uid+'_'+Date.now();
  await ok(setDoc(doc(db,'leaves',id),{uid:st.user.uid,staffId:sid,name:st.prof.name,role:RL(st.prof.role),kind:o.kind,start:o.start,end:o.end,note:o.note||'',status:'待核准',createdAt:Date.now(),updatedAt:Date.now()}));
  if(typeof log==='function')log('送出請假 '+o.start+'～'+o.end+'（'+o.kind+'）');
}
async function cancelLeave(id){await ok(updateDoc(doc(db,'leaves',id),{status:'已取消',updatedAt:Date.now()}))}
async function decideLeave(id,okv,note){
  if(lv()<2)return alert('需幹部以上');
  await ok(updateDoc(doc(db,'leaves',id),{status:okv?'已核准':'已駁回',decidedBy:st.user.uid,decidedByName:st.prof.name,decisionNote:note||'',decidedAt:Date.now(),updatedAt:Date.now()}));
  const L=(HR.leaves||[]).find(x=>x.id==id);
  if(okv&&L){ // mark 排班 請假
    const addDays=(s,e)=>{const a=[];let d=new Date(s+'T12:00:00');const end=new Date(e+'T12:00:00');for(;d<=end;d.setDate(d.getDate()+1))a.push(new Date(d));return a};
    addDays(L.start,L.end).forEach(dt=>{
      const month=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0'),day=dt.getDate();
      if(!L.staffId)return;
      const m=(S.sched[month]=S.sched[month]||{}),row=(m[L.staffId]=m[L.staffId]||{});
      row[day]={st:'請假',sh:(row[day]||{}).sh||''};
    });
    if(typeof save==='function')save();
  }
}
async function setMyName(){
  const n=(document.getElementById('myNm')&&myNm.value.trim().slice(0,40))||'';
  if(!n)return alert('請填顯示名稱');
  await updateDoc(doc(db,'users',st.user.uid),{name:n});
  st.prof={...st.prof,name:n};if(S.cur)S.cur.name=n;S.op=n;
  if(auth.currentUser)updateProfile(auth.currentUser,{displayName:n}).catch(()=>{});
  if(typeof log==='function')log('已修改顯示名稱');
  alert('已更新名字');
}
async function linkSocial(kind){
  if(!auth.currentUser)return;
  if(kind==='apple')return alert('目前僅提供綁定 Google。');
  const hint=googleHint();
  if(hint)return alert(hint);
  const keepName=(auth.currentUser.uid===KT_UID)||(st.prof&&(st.prof.role=='特殊'||String(st.prof.staffId||'').toLowerCase()=='kt'));
  try{
    const p=new GoogleAuthProvider();
    if(useRedirect())await linkWithRedirect(auth.currentUser,p);
    else {
      try{await linkWithPopup(auth.currentUser,p)}
      catch(e){
        const c=e.code||'';
        if(c=='auth/popup-blocked'||c=='auth/operation-not-supported-in-this-environment'||c=='auth/web-storage-unsupported'){await linkWithRedirect(auth.currentUser,p);return}
        throw e;
      }
    }
    const cu=auth.currentUser;
    if(keepName)await updateProfile(cu,{displayName:'冠廷'}).catch(()=>{});
    const emails=googleEmailsOf(cu).filter(e=>e&&!e.endsWith('@paitai-system.local'));
    const patch={provider:(cu.providerData||[]).map(x=>x.providerId).join(',')};
    if(emails[0])patch.email=emails[0];
    try{await updateDoc(doc(db,'users',cu.uid),patch)}catch(_){}
    if(keepName&&st.prof)st.prof={...st.prof,...patch,name:'冠廷'};
    alert('已綁定 Google'+(emails[0]?'（'+emails[0]+'）':''));
  }catch(e){
    const c=e.code||'';
    if(c=='auth/credential-already-in-use')alert('這個 Google 帳號已經綁給其他使用者');
    else if(c=='auth/provider-already-linked')alert('已經綁定 Google');
    else if(c=='auth/operation-not-allowed')alert('Google 登入尚未開啟。請冠廷到 Firebase 主控台 Authentication → Sign-in method → Google → 啟用 → 儲存。');
    else if(c=='auth/popup-closed-by-user'||c=='auth/cancelled-popup-request')return;
    else alert('綁定失敗：'+(c||e.message));
  }
}
async function approveUser(uid){
  if(lv()<2)return alert('需幹部以上');
  const u=USERS.find(x=>x.uid==uid); if(!u)return;
  const role=(document.getElementById('apRole_'+uid)||{}).value;
  const id=((document.getElementById('apId_'+uid)||{}).value||'').trim();
  if(!role||role=='pending')return alert('請選擇角色');
  if(!id)return alert('請填員工編號或小姐編號');
  if((RANK[role]||0)>=lv())return alert('只能指派低於自己的職級');
  if(isGuarded(u)&&!isGuanting())return alert('除冠廷外不能改冠廷的帳號');
  if(!confirm('確定核准「'+(u.name||'')+'」為「'+RL(role)+'」（編號 '+id+'）？'))return;
  const upd={role,rank:RANK[role]||0,staffId:id.toLowerCase(),approvedBy:st.user.uid,approvedAt:Date.now()};
  if(role=='小姐')upd.girlId=id;
  await ok(updateDoc(doc(db,'users',uid),upd));
  await writePermLog({targetUid:uid,targetName:u.name,targetStaffId:id,fromRole:u.role||'pending',toRole:role,action:'approve'});
  alert('已核准：'+RL(role)+(role=='小姐'?'（報班頁 /v12/girl/）':''));
}

function guestQrUrl(token){
  const base=location.origin+location.pathname.replace(/index\.html$/,'').replace(/\/?$/,'/');
  return base+'guest.html?t='+encodeURIComponent(token);
}
function newTokenId(){
  const b=new Uint8Array(18);crypto.getRandomValues(b);
  return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
}
async function issueGuestToken(room, replaceId){
  if(!(lv()>=2 || (st.prof&&st.prof.role=='room'&&st.prof.room==room)))return alert('需幹部以上，或本房平板');
  const x=S.rooms&&S.rooms[room];
  if(!x||!x.start)return alert(room+' 目前沒有開番，請先開番再產生 QR');
  if(replaceId)await ok(updateDoc(doc(db,'guestTokens',replaceId),{valid:false,voidedAtMs:Date.now(),voidedBy:st.user.uid}));
  const t=newTokenId(), nowMs=Date.now(), exp=nowMs+2*3600*1000;
  const rec={
    token:t,room,day:S.openDay||(typeof bizDay==='function'?bizDay(x.start||nowMs):''),
    sessionStart:x.sesStart||x.start,sessions:x.sessions||1,
    issuedAtMs:nowMs,expiresAtMs:exp,valid:true,renewAsk:0,
    issuedBy:st.user.uid,issuedByName:(st.prof&&st.prof.name)||'',issuedByRole:RL(st.prof&&st.prof.role)
  };
  await ok(setDoc(doc(db,'guestTokens',t),rec));
  await writeTokenViews(t,room);
  if(typeof log==='function')log(room+' 產生客人點檯 QR（兩小時內有效）');
  return t;
}
async function writeTokenViews(t,room){
  const avail=((typeof window!=='undefined'&&document.getElementById('sync'))?null:null);
  // use same list as public/avail
  const d=S.openDay||(typeof bizDay==='function'?bizDay(now()):'');
  const X=(S.dayExt||{})[d]||{},early=X.early||{};
  const list=buildAvailList(room);
  const menu=((window.Food&&Food.state&&Food.state.menu)||[]).filter(m=>m&&m.on!==false);
  await ok(setDoc(doc(db,'guestTokens',t,'view','avail'),{list,day:d,room,at:Date.now()}));
  if(menu.length){
    await ok(setDoc(doc(db,'guestTokens',t,'view','menu'),{list:menu.map(m=>({id:m.id,zh:m.zh,vn:m.vn,en:m.en,th:m.th,price:m.price,cat:m.cat,short:m.short})),at:Date.now()}));
  }
}
function syncGuestTokenViews(){
  if(!isOps()&&!(st.prof&&st.prof.role=='room'))return;
  const nowMs=Date.now();
  (HR.tokens||[]).filter(t=>t.valid&&t.expiresAtMs>nowMs).forEach(t=>writeTokenViews(t.id||t.token,t.room));
}
async function invalidateGuestTokens(room){
  const nowMs=Date.now();
  const list=(HR.tokens||[]).filter(t=>t.room==room&&t.valid);
  for(const t of list){
    await ok(updateDoc(doc(db,'guestTokens',t.id||t.token),{valid:false,voidedAtMs:nowMs,voidReason:'買單',voidedBy:st.user?st.user.uid:''}));
  }
}
async function extendGuestTokens(room){
  const x=S.rooms&&S.rooms[room]; if(!x)return;
  const nowMs=Date.now(), exp=nowMs+2*3600*1000;
  const list=(HR.tokens||[]).filter(t=>t.room==room&&t.valid);
  for(const t of list){
    await ok(updateDoc(doc(db,'guestTokens',t.id||t.token),{expiresAtMs:exp,renewAsk:(x.sessions||1),renewAtMs:nowMs,sessionStart:x.sesStart||x.start,sessions:x.sessions||1}));
  }
}
function openGuestQr(room){
  if(!(lv()>=2 || (st.prof&&st.prof.role=='room'&&st.prof.room==room)))return alert('需幹部以上，或本房平板');
  const x=S.rooms&&S.rooms[room];
  if(!x||!x.start)return alert(room+' 目前沒有開番，請先開番再產生 QR');
  const live=(HR.tokens||[]).filter(t=>t.room==room&&t.valid&&t.expiresAtMs>Date.now()).sort((a,b)=>b.issuedAtMs-a.issuedAtMs)[0];
  const show=async tok=>{
    const url=guestQrUrl(tok);
    const exp=(HR.tokens||[]).find(t=>(t.id||t.token)==tok);
    const until=exp?new Date(exp.expiresAtMs).toLocaleTimeString('zh-TW',{hour12:false}):'';
    const f=document.getElementById('dform');
    f.innerHTML=`<h3>${esc(room)} 客人點檯 QR</h3>
      <p style="text-align:center"><img alt="QR" style="width:min(86vw,360px);height:auto;background:#fff;padding:12px;border-radius:12px" src="https://api.qrserver.com/v1/create-qr-code/?size=360x360&ecc=M&data=${encodeURIComponent(url)}"></p>
      <p style="word-break:break-all;font-size:13px;color:#aaa">${esc(url)}</p>
      <p>效期至 <b>${esc(until)}</b>（開出後 2 小時；買單立即失效；續番再延長 2 小時）</p>
      <p><button type=button onclick="Cloud.reissueGuestQr('${esc(room)}','${esc(tok)}')">重新產生</button>
         <button type=button class=s onclick="Cloud.voidGuestQr('${esc(tok)}','${esc(room)}')">作廢</button>
         <button type=button class=s value="">關閉</button></p>`;
    const d=document.getElementById('dlg');d.returnValue='';d.showModal();
  };
  if(live)return show(live.id||live.token);
  issueGuestToken(room).then(t=>{if(t){// allow snapshot to land
    setTimeout(()=>show(t),400);}});
}
async function reissueGuestQr(room,old){const t=await issueGuestToken(room,old);if(t)openGuestQr(room)}
async function voidGuestQr(id,room){
  if(!confirm('作廢這個 QR？客人將無法再用。'))return;
  await ok(updateDoc(doc(db,'guestTokens',id),{valid:false,voidedAtMs:Date.now(),voidReason:'作廢',voidedBy:st.user.uid}));
  if(typeof log==='function')log((room||'')+' 客人點檯 QR 已作廢');
  const d=document.getElementById('dlg');if(d&&d.open)d.close();
}
function paintQrBtns(){
  if(TVMODE||!(lv()>=2))return;
  document.querySelectorAll('#rooms .room').forEach((el,i)=>{
    const r=(typeof roomList==='function'?roomList():[])[i];
    if(!r||!S.rooms||!S.rooms[r]||el.querySelector('.qrbtn'))return;
    const b=document.createElement('button');
    b.className='s qrbtn';b.type='button';b.textContent='出 QR 給客人';
    b.style.cssText='margin:6px 4px 0;min-height:40px';
    b.onclick=ev=>{ev.stopPropagation();openGuestQr(r)};
    el.appendChild(b);
  });
}



async function recognizeSheet(photos,day){
  if(lv()<2)throw new Error('需幹部以上才能自動辨識');
  if(!auth.currentUser)throw new Error('需登入才能自動辨識');
  const roster=(typeof namesFor==='function'?namesFor():(typeof S!=='undefined'&&S.rosterNames))||{};
  return await recognizeSheetPhotos({app,photos,day,roster});
}
async function updateSheetImport(id,patch){
  if(lv()<2||!id)throw new Error('需幹部以上');
  const allowed=['status','note','error','model','aiRaw','aiText','draft','draftJson','recognizedAt','sessions','marks','driveSynced','driveSyncedAt','driveUrl','archiveId','archivedAt'];
  const upd={};
  Object.keys(patch||{}).forEach(k=>{if(allowed.includes(k)&&patch[k]!==undefined)upd[k]=patch[k]});
  if(!Object.keys(upd).length)return;
  await updateDoc(doc(db,'sheetImports',id),upd);
}
async function queueSheetImport(meta,photos){
  if(lv()<2)throw new Error('需幹部以上才能上傳排檯表照片');
  const CHUNK=400000;
  const rec={
    day:String((meta&&meta.day)||''),
    status:'queued',
    by:st.user?st.user.uid:'',
    byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    createdAt:Date.now(),
    source:'app',
    photoCount:Array.isArray(photos)?photos.length:0,
    sessions:meta&&meta.sessions||0,
    marks:meta&&meta.marks||0,
    note:(meta&&meta.note)||'傳統排檯表照片，待辨識',
    files:(meta&&meta.files||[]).map(f=>({name:f.name,size:f.size,type:f.type})),
    branchId:(meta&&meta.branchId)||(typeof currentBranch==='function'?currentBranch():'xindian'),
    branchName:(meta&&meta.branchName)||(typeof branchText==='function'?branchText((meta&&meta.branchId)||(typeof currentBranch==='function'?currentBranch():'xindian')):''),
    driveSynced:false
  };
  const ref=await addDoc(collection(db,'sheetImports'),rec);
  for(let i=0;i<(photos||[]).length;i++){
    const p=photos[i]||{};
    const data=p.dataUrl||'';
    const chunks=[];
    if(data){for(let o=0;o<data.length;o+=CHUNK)chunks.push(data.slice(o,o+CHUNK))}
    await setDoc(doc(db,'sheetImports',ref.id,'photos',String(i)),{
      name:p.name||('photo-'+i),mime:p.mime||'image/jpeg',w:p.w||0,h:p.h||0,
      createdAt:Date.now(),chunkCount:chunks.length,tooLarge:false,
      data:chunks.length<=1?(data||null):null
    });
    for(let c=0;c<chunks.length;c++){
      if(chunks.length===1)break;
      await setDoc(doc(db,'sheetImports',ref.id,'chunks',i+'-'+c),{photo:String(i),i:c,data:chunks[c]});
    }
  }
  // 瀏覽器已辨識：把草稿寫回佇列並標「已辨識」，避免後備 worker 重跑；照片已在此備份（不依賴 Storage）
  if(meta&&meta.recognized&&(meta.draft||meta.draftJson)){
    const draft=meta.draft||meta.draftJson;
    const js=typeof draft==='string'?draft:JSON.stringify(draft);
    try{
      await updateDoc(doc(db,'sheetImports',ref.id),{
        status:'已辨識，待核對',
        note:(meta.note||'傳統排檯表照片，已自動辨識，待核對'),
        model:String(meta.model||meta.aiModel||''),
        aiRaw:typeof meta.aiRaw==='string'?meta.aiRaw:JSON.stringify(meta.aiRaw||{}),
        draft:js,
        draftJson:js,
        recognizedAt:Date.now(),
        sessions:meta.sessions||0,
        marks:meta.marks||0
      });
    }catch(e){}
  }
  return ref.id;
}
async function getSheetImport(id){
  if(!id||lv()<2)return null;
  const d=await getDoc(doc(db,'sheetImports',id));
  return d.exists()?Object.assign({id:d.id},d.data()):null;
}


async function getSheetImportPhotos(id){
  if(!id||lv()<2)return [];
  const qs=await getDocs(collection(db,'sheetImports',id,'photos'));
  const out=[];
  for(const d of qs.docs){
    const p=d.data()||{};
    let data=p.data||'';
    const n=+p.chunkCount||0;
    if(!data&&n>1){
      const parts=[];
      for(let c=0;c<n;c++){
        const ch=await getDoc(doc(db,'sheetImports',id,'chunks',d.id+'-'+c));
        if(ch.exists())parts.push((ch.data()||{}).data||'');
      }
      data=parts.join('');
    }
    out.push({id:d.id,name:p.name||('photo-'+d.id),mime:p.mime||'image/jpeg',w:p.w||0,h:p.h||0,dataUrl:data||''});
  }
  out.sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));
  return out;
}
async function saveImportArchive(rec){
  if(lv()<2)throw new Error('需幹部以上才能存匯入備份');
  const clean=JSON.parse(JSON.stringify(rec||{}));
  const docRec={
    day:String(clean.day||''),
    at:Date.now(),
    atTaipei:taipeiNow(),
    by:st.user?st.user.uid:'',
    byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    byRole:(st.prof&&st.prof.role)||'',
    queueId:String(clean.queueId||''),
    files:Array.isArray(clean.files)?clean.files:[],
    photoCount:+clean.photoCount||0,
    mode:String(clean.mode||''),
    livePol:String(clean.livePol||''),
    raw:clean.raw||{},
    saved:clean.saved||{},
    diffs:Array.isArray(clean.diffs)?clean.diffs:[],
    stat:clean.stat&&typeof clean.stat==='object'?clean.stat:{},
    sessions:+clean.sessions||0,
    marks:+clean.marks||0,
    branchId:clean.branchId||(typeof currentBranch==='function'?currentBranch():'xindian'),
    branchName:clean.branchName||(typeof branchText==='function'?branchText(clean.branchId||(typeof currentBranch==='function'?currentBranch():'xindian')):''),
    aiModel:String(clean.aiModel||clean.model||''),
    aiRaw:clean.aiRaw&&typeof clean.aiRaw==='object'?clean.aiRaw:(()=>{try{return JSON.parse(clean.aiRaw||'null')}catch(e){return clean.aiRaw||null}})(),
    status:'待校對',
    reviewed:false,
    reviewedRows:{},
    reviewedAt:null,
    reviewedBy:'',
    reviewedByName:'',
    reviewNote:''
  };
  if(!docRec.day)throw new Error('備份缺少營業日');
  const ref=await addDoc(collection(db,'importArchive'),docRec);
  if(docRec.queueId){
    try{await updateDoc(doc(db,'sheetImports',docRec.queueId),{archiveId:ref.id,archivedAt:Date.now()})}catch(e){}
  }
  return ref.id;
}
async function listImportArchives(){
  if(lv()<2)return [];
  const qs=await getDocs(query(collection(db,'importArchive'),orderBy('at','desc'),limit(200)));
  return qs.docs.map(d=>Object.assign({id:d.id},d.data()));
}
async function getImportArchive(id){
  if(!id||lv()<2)return null;
  const d=await getDoc(doc(db,'importArchive',id));
  return d.exists()?Object.assign({id:d.id},d.data()):null;
}
async function updateImportReview(id,patch){
  if(!id||lv()<2)throw new Error('需幹部以上才能標記校對');
  const allowed=['reviewed','reviewedAt','reviewedBy','reviewedByName','reviewedRows','status','reviewNote'];
  const upd={};
  allowed.forEach(k=>{if(patch&&patch[k]!==undefined)upd[k]=patch[k]});
  upd.reviewedAt=Date.now();
  upd.reviewedBy=st.user?st.user.uid:'';
  upd.reviewedByName=(st.prof&&(st.prof.name||st.prof.staffId))||'';
  if(upd.reviewed===true)upd.status='已校對';
  else if(upd.reviewed===false&&upd.status==null)upd.status='待校對';
  await updateDoc(doc(db,'importArchive',id),upd);
}


function taipeiStamp(){return new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}
function bindTokenId(){
  const a=new Uint8Array(24);
  (crypto.getRandomValues?crypto.getRandomValues(a):a.forEach((_,i)=>a[i]=Math.floor(Math.random()*256)));
  return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
}
function girlBindPageUrl(token){
  const base=typeof girlPageUrl==='function'?girlPageUrl():'';
  return String(base||'').replace(/\?.*$/,'').replace(/\/?$/,'/')+'?bind='+encodeURIComponent(token);
}
async function issueGirlBind(girlId){
  if(lv()<2)throw new Error('需幹部以上才能產生綁定');
  const id=String(girlId||'').trim();
  if(!id)throw new Error('請選擇小姐編號');
  const bid=typeof currentBranch==='function'?currentBranch():'xindian';
  const g=(typeof G==='function'&&G(id))||(typeof girlsHere==='function'&&girlsHere().find(x=>String(x.id)===id));
  if(g&&g.gone)throw new Error('這位小姐已離職，請先復職再產生新的綁定 QR');
  if(g&&typeof branchOf==='function'&&branchOf(g)&&branchOf(g)!==bid)throw new Error('只能為目前分店的小姐產生綁定');
  const name=(g&&(typeof gNick==='function'?gNick(g):(g.name||g.nm)))||id;
  const token=bindTokenId();
  const expiresAtMs=Date.now()+30*60*1000;
  const rec={
    girlId:id,branchId:bid,name,token,expiresAtMs,used:false,revoked:false,
    createdAt:Date.now(),atTaipei:taipeiStamp(),
    by:st.user?st.user.uid:'',byName:(st.prof&&(st.prof.name||st.prof.staffId))||''
  };
  await setDoc(doc(db,'girlBindTokens',token),rec);
  await addDoc(collection(db,'girlBindLog'),{
    at:Date.now(),atTaipei:taipeiStamp(),action:'issue',girlId:id,branchId:bid,name,
    tokenId:token,by:rec.by,byName:rec.byName
  });
  return Object.assign({id:token,url:girlBindPageUrl(token)},rec);
}
async function listGirlBinds(branchId){
  if(lv()<2)return [];
  const qs=await getDocs(collection(db,'girlBinds'));
  let rows=qs.docs.map(d=>Object.assign({id:d.id},d.data()));
  if(branchId)rows=rows.filter(r=>!r.branchId||r.branchId===branchId);
  rows.sort((a,b)=>(b.boundAt||0)-(a.boundAt||0));
  return rows;
}
async function listGirlBindTokens(branchId){
  if(lv()<2)return [];
  const qs=await getDocs(collection(db,'girlBindTokens'));
  let rows=qs.docs.map(d=>Object.assign({id:d.id},d.data()));
  if(branchId)rows=rows.filter(r=>!r.branchId||r.branchId===branchId);
  rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  return rows.slice(0,80);
}
async function unbindGirl(uid,note){
  if(lv()<2)throw new Error('需幹部以上才能解除綁定');
  if(!uid)throw new Error('缺少裝置');
  const ref=doc(db,'girlBinds',uid);
  const snap=await getDoc(ref);
  if(!snap.exists())throw new Error('找不到這筆綁定');
  const b=snap.data()||{};
  const patch={
    disabled:true,unboundAt:Date.now(),unboundBy:st.user?st.user.uid:'',
    unboundByName:(st.prof&&(st.prof.name||st.prof.staffId))||'',unboundNote:note||'staff-unbind'
  };
  await updateDoc(ref,patch);
  try{
    const u=await getDoc(doc(db,'users',uid));
    if(u.exists()&&(u.data().bind||u.data().role==='小姐')){
      const upd={disabled:true};
      if(note==='leave')upd.gone=true;
      await updateDoc(doc(db,'users',uid),upd);
    }
  }catch(e){}
  await addDoc(collection(db,'girlBindLog'),{
    at:Date.now(),atTaipei:taipeiStamp(),action:note==='leave'?'leave-unbind':'unbind',
    girlId:b.girlId||'',branchId:b.branchId||'',name:b.name||'',tokenId:b.token||'',
    uid,by:patch.unboundBy,byName:patch.unboundByName
  });
}
async function revokeUnusedTokens(girlId,branchId,reason){
  if(lv()<2)return 0;
  const qs=await getDocs(collection(db,'girlBindTokens'));
  let n=0;
  for(const d of qs.docs){
    const t=d.data()||{};
    if(String(t.girlId)!==String(girlId))continue;
    if(branchId&&t.branchId&&t.branchId!==branchId)continue;
    if(t.used||t.revoked)continue;
    await updateDoc(d.ref,{revoked:true,revokedAt:Date.now(),revokedBy:st.user?st.user.uid:'',revokeReason:reason||'revoke'});
    n++;
  }
  return n;
}
async function disableGirlUsers(girlId,branchId,asLeave){
  if(lv()<2)return 0;
  const qs=await getDocs(collection(db,'users'));
  let n=0;
  for(const d of qs.docs){
    const u=d.data()||{};
    if(u.role!=='小姐')continue;
    const gid=String(u.girlId||(/^\d{1,3}$/.test(String(u.staffId||''))?u.staffId:''));
    if(gid!==String(girlId))continue;
    if(branchId&&u.branchId&&u.branchId!==branchId)continue;
    const upd={disabled:true};
    if(asLeave)upd.gone=true;
    await updateDoc(d.ref,upd);
    n++;
  }
  return n;
}
async function revokeGirlDevices(girlId,opt){
  if(lv()<2)throw new Error('需幹部以上');
  const id=String(girlId||'').trim();
  if(!id)throw new Error('缺少編號');
  const bid=(opt&&opt.branchId)||(typeof currentBranch==='function'?currentBranch():'xindian');
  const reason=(opt&&opt.reason)||'revoke';
  const binds=await listGirlBinds(bid);
  let n=0;
  for(const b of binds){
    if(String(b.girlId)!==id)continue;
    if(b.disabled)continue;
    await unbindGirl(b.id||b.uid,reason==='leave'?'leave':'staff-unbind');
    n++;
  }
  await revokeUnusedTokens(id,bid,reason);
  await disableGirlUsers(id,bid,reason==='leave');
  return n;
}
function markGirlGoneLocal(id,leave){
  const g=typeof G==='function'?G(id):null;
  if(!g)throw new Error('找不到這位小姐');
  if(leave){
    if(g.on&&g.room&&!confirm('她目前在包廂中。仍要標成離職並解除綁定？歷史台數會保留。'))return false;
    if(g.on){g.on=false;g.offAt=(typeof now==='function'?now():Date.now());g.status='休息室'}
    g.gone=true;g.goneAt=(typeof now==='function'?now():Date.now());
  }else{
    g.gone=false;g.returnedAt=(typeof now==='function'?now():Date.now());
  }
  if(typeof log==='function')log((g.name||id)+(leave?' 離職解除（已解除綁定，歷史台數保留）':' 復職（需重新綁定手機）'));
  if(typeof save==='function')save();
  if(typeof Cloud!=='undefined'&&Cloud.pushRoster)Cloud.pushRoster();
  if(typeof render==='function')render();
  return true;
}
async function markGirlLeft(girlId){
  if(lv()<2)throw new Error('需幹部以上才能離職解除');
  const id=String(girlId||'').trim();
  if(!id)throw new Error('請選擇小姐編號');
  const bid=typeof currentBranch==='function'?currentBranch():'xindian';
  const g=typeof G==='function'?G(id):null;
  const name=(g&&(typeof gNick==='function'?gNick(g):(g.name||id)))||id;
  if(markGirlGoneLocal(id,true)===false)return {cancelled:true};
  const n=await revokeGirlDevices(id,{branchId:bid,reason:'leave'});
  await addDoc(collection(db,'girlBindLog'),{
    at:Date.now(),atTaipei:taipeiStamp(),action:'leave',girlId:id,branchId:bid,name,
    by:st.user?st.user.uid:'',byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    note:'離職解除，已撤銷綁定 '+n
  });
  return {ok:true,revoked:n,name};
}
async function restoreGirl(girlId){
  if(lv()<2)throw new Error('需幹部以上才能復職');
  const id=String(girlId||'').trim();
  if(!id)throw new Error('請選擇小姐編號');
  const bid=typeof currentBranch==='function'?currentBranch():'xindian';
  const g=typeof G==='function'?G(id):null;
  const name=(g&&(typeof gNick==='function'?gNick(g):(g.name||id)))||id;
  markGirlGoneLocal(id,false);
  // 舊綁定維持停用，復職後必須重新掃 QR。非綁定的 Google／編號帳號可再登入。
  try{
    const qs=await getDocs(collection(db,'users'));
    for(const d of qs.docs){
      const u=d.data()||{};
      if(u.role!=='小姐')continue;
      const gid=String(u.girlId||(/^\d{1,3}$/.test(String(u.staffId||''))?u.staffId:''));
      if(gid!==id)continue;
      if(u.branchId&&u.branchId!==bid)continue;
      if(u.bind)continue;
      await updateDoc(d.ref,{disabled:false,gone:false});
    }
  }catch(e){}
  await addDoc(collection(db,'girlBindLog'),{
    at:Date.now(),atTaipei:taipeiStamp(),action:'return',girlId:id,branchId:bid,name,
    by:st.user?st.user.uid:'',byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    note:'復職，需重新綁定手機'
  });
  return {ok:true,name};
}
async function listGirlBindLogs(branchId,girlId){
  if(lv()<2)return [];
  const qs=await getDocs(collection(db,'girlBindLog'));
  let rows=qs.docs.map(d=>Object.assign({id:d.id},d.data()));
  if(branchId)rows=rows.filter(r=>!r.branchId||r.branchId===branchId);
  if(girlId)rows=rows.filter(r=>String(r.girlId)===String(girlId));
  rows.sort((a,b)=>(b.at||0)-(a.at||0));
  return rows.slice(0,200);
}
async function listSheetImports(){
  if(lv()<2)return [];
  const qs=await getDocs(collection(db,'sheetImports'));
  const rows=qs.docs.map(d=>Object.assign({id:d.id},d.data()));
  rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  return rows.slice(0,400);
}
async function deleteSheetImport(id){
  if(lv()<5)throw new Error('需老闆以上才能刪除排檯表照片');
  if(!id)throw new Error('缺少照片紀錄');
  const photos=await getDocs(collection(db,'sheetImports',id,'photos'));
  const chunks=await getDocs(collection(db,'sheetImports',id,'chunks'));
  for(const d of photos.docs)await deleteDoc(d.ref);
  for(const d of chunks.docs)await deleteDoc(d.ref);
  await deleteDoc(doc(db,'sheetImports',id));
}


function payoutDocId(day,kind,personId,branchId){
  return String(day||'')+'_'+String(kind||'')+'_'+String(personId||'')+'_'+String(branchId||(typeof currentBranch==='function'?currentBranch():'xindian'));
}
function payoutDayStart(day){
  if(typeof dayStartMs==='function')return dayStartMs(day);
  const m=String(day||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m)return 0;
  const n=Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T07:10:00+08:00');
  return Number.isFinite(n)?n:0;
}
async function getPayout(id){
  if(!id)return null;
  if(lv()<1&&!(st.prof&&(st.prof.role==='小姐'||st.prof.role==='少爺'||st.prof.role==='kitchen'||st.prof.role==='公主')))return null;
  const d=await getDoc(doc(db,'payouts',id));
  if(!d.exists())return null;
  const rec=Object.assign({id:d.id},d.data());
  try{
    const adj=await getDocs(collection(db,'payouts',id,'adjustments'));
    rec.adjustments=adj.docs.map(x=>Object.assign({id:x.id},x.data())).sort((a,b)=>(a.at||0)-(b.at||0));
  }catch(e){rec.adjustments=rec.adjustments||[]}
  return rec;
}
async function listPayouts(day,branchId){
  if(lv()<2)return [];
  const bid=branchId||(typeof currentBranch==='function'?currentBranch():'xindian');
  const qs=await getDocs(collection(db,'payouts'));
  const rows=[];
  for(const d of qs.docs){
    const r=Object.assign({id:d.id},d.data());
    if(day&&r.day!==day)continue;
    if(bid&&r.branchId&&r.branchId!==bid)continue;
    rows.push(r);
  }
  for(const r of rows){
    try{
      const adj=await getDocs(collection(db,'payouts',r.id,'adjustments'));
      r.adjustments=adj.docs.map(x=>Object.assign({id:x.id},x.data())).sort((a,b)=>(a.at||0)-(b.at||0));
    }catch(e){r.adjustments=r.adjustments||[]}
  }
  rows.sort((a,b)=>String(a.kind).localeCompare(b.kind)||String(a.personId).localeCompare(String(b.personId),undefined,{numeric:true}));
  return rows;
}
async function writePayoutLog(row){
  try{
    await addDoc(collection(db,'payoutLog'),Object.assign({
      at:Date.now(),atTaipei:taipeiStamp(),
      by:st.user?st.user.uid:'',
      byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
      byRole:(st.prof&&st.prof.role)||''
    },row));
  }catch(e){}
}
async function markPayoutPaid(input){
  if(lv()<2)throw new Error('需幹部以上才能發放');
  const day=String(input&&input.day||'');
  const kind=String(input&&input.kind||'');
  const personId=String(input&&input.personId||'').trim();
  if(!day||!kind||!personId)throw new Error('缺少發放對象');
  if(kind!=='girl'&&kind!=='staff')throw new Error('身分不正確');
  const branchId=String(input.branchId||(typeof currentBranch==='function'?currentBranch():'xindian'));
  const id=payoutDocId(day,kind,personId,branchId);
  const amount=Math.round(+input.amount||0);
  const now=Date.now();
  const existing=await getDoc(doc(db,'payouts',id));
  if(existing.exists()){
    const cur=existing.data()||{};
    if(cur.status==='confirmed')throw new Error('對方已確認，金額已鎖定。如需更正請由店長以上新增調整。');
    if(cur.status==='disputed'&&lv()<4)throw new Error('此筆有異議，請店長以上新增調整或請對方再確認。');
  }
  const rec={
    day,kind,personId,branchId,
    name:String(input.name||personId).slice(0,40),
    dept:String(input.dept||(kind==='girl'?'小姐':'')).slice(0,20),
    amount,breakdown:Array.isArray(input.breakdown)?input.breakdown.map(x=>({label:String(x.label||'').slice(0,80),amt:Math.round(+x.amt||0)})):[],
    status:'paid',
    dayStartMs:payoutDayStart(day),
    paidAt:now,paidAtTaipei:taipeiStamp(),
    paidBy:st.user?st.user.uid:'',
    paidByName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    paidByRole:(st.prof&&st.prof.role)||'',
    updatedAt:now
  };
  if(!existing.exists()){
    rec.createdAt=now;
    rec.createdBy=st.user?st.user.uid:'';
    rec.confirmNote='';
    rec.confirmMethod='';
    rec.signature='';
    rec.confirmedAt=null;
    rec.confirmedAtTaipei='';
    rec.confirmUid='';
  }else{
    const cur=existing.data()||{};
    if(cur.status==='paid'||cur.status==='unpaid'||cur.status==='disputed'){
      rec.confirmedAt=null;
      rec.confirmedAtTaipei='';
      rec.confirmUid='';
      rec.confirmNote='';
      rec.confirmMethod='';
      rec.signature='';
    }
  }
  await setDoc(doc(db,'payouts',id),rec,{merge:true});
  await writePayoutLog({action:'paid',payoutId:id,day,kind,personId,amount,branchId});
  return id;
}
async function confirmPayout(id,opt){
  if(!id)throw new Error('缺少簽收紀錄');
  const snap=await getDoc(doc(db,'payouts',id));
  if(!snap.exists())throw new Error('找不到這筆發放');
  const cur=snap.data()||{};
  if(cur.status!=='paid')throw new Error(cur.status==='confirmed'?'已經確認過了':'此筆尚不可簽收');
  const dispute=!!(opt&&opt.dispute);
  if(dispute&&!String(opt.note||'').trim())throw new Error('金額有問題時請填說明');
  const now=Date.now();
  const patch={
    status:dispute?'disputed':'confirmed',
    confirmedAt:now,
    confirmedAtTaipei:taipeiStamp(),
    confirmUid:st.user?st.user.uid:'',
    confirmMethod:String((opt&&opt.method)||(opt&&opt.spot?'spot-id':'self')).slice(0,20),
    confirmNote:String((opt&&opt.note)||'').slice(0,80),
    confirmUa:(typeof navigator!=='undefined'&&navigator.userAgent||'').slice(0,200),
    updatedAt:now
  };
  const sig=opt&&opt.signature;
  if(typeof sig==='string'&&sig.indexOf('data:image/')===0){
    if(sig.length>700000)throw new Error('簽名圖太大，請再簽一次（簡單一點）');
    patch.signature=sig;
  }
  await updateDoc(doc(db,'payouts',id),patch);
  await writePayoutLog({
    action:dispute?'dispute':'confirm',payoutId:id,day:cur.day,kind:cur.kind,
    personId:cur.personId,amount:cur.amount,branchId:cur.branchId,
    method:patch.confirmMethod,note:patch.confirmNote,spot:!!(opt&&opt.spot)
  });
  return true;
}
async function addPayoutAdjustment(id,input){
  await refreshPayPerm();
  if(!canFixLockedPay())throw new Error('需店長以上，或經店長授予「可修正已鎖金額」的幹部，才能新增調整');
  if(!id)throw new Error('缺少紀錄');
  const amt=Math.round(+(input&&input.amt||0));
  const reason=String((input&&input.reason)||'').trim();
  if(!amt)throw new Error('請填調整金額');
  if(!reason)throw new Error('請填原因');
  const snap=await getDoc(doc(db,'payouts',id));
  if(!snap.exists())throw new Error('找不到這筆發放');
  const cur=snap.data()||{};
  const row={
    amt,reason:reason.slice(0,80),
    at:Date.now(),atTaipei:taipeiStamp(),
    by:st.user?st.user.uid:'',
    byName:(st.prof&&(st.prof.name||st.prof.staffId))||''
  };
  const ref=await addDoc(collection(db,'payouts',id,'adjustments'),row);
  await updateDoc(doc(db,'payouts',id),{updatedAt:Date.now()});
  await writePayoutLog({action:'adjust',payoutId:id,day:cur.day,kind:cur.kind,personId:cur.personId,amount:amt,reason,branchId:cur.branchId});
  return ref.id;
}
async function reopenPayout(id){
  await refreshPayPerm();
  if(!canFixLockedPay())throw new Error('需店長以上，或經店長授予「可修正已鎖金額」的幹部，才能請對方再確認');
  const snap=await getDoc(doc(db,'payouts',id));
  if(!snap.exists())throw new Error('找不到這筆發放');
  const cur=snap.data()||{};
  if(cur.status!=='confirmed'&&cur.status!=='disputed')throw new Error('此狀態不能請再確認');
  await updateDoc(doc(db,'payouts',id),{
    status:'paid',
    confirmedAt:null,confirmedAtTaipei:'',confirmUid:'',confirmNote:'',confirmMethod:'',signature:'',
    reopenedAt:Date.now(),reopenedBy:st.user?st.user.uid:'',updatedAt:Date.now()
  });
  await writePayoutLog({action:'reopen',payoutId:id,day:cur.day,kind:cur.kind,personId:cur.personId,amount:cur.amount,branchId:cur.branchId});
  return true;
}


// ===== v12.35 仲介介紹費與櫃檯加減 =====
function paySetId(branchId,girlId){return String(branchId||'')+'_'+String(girlId||'')}
function payDayId(day,branchId){return String(day||'')+'_'+String(branchId||'')}
async function getPaySettings(){
  if(lv()<2)return {introFeeRate:100};
  const d=await getDoc(doc(db,'config','paySettings'));
  const rec=d.exists()?d.data():{};
  const n=Math.round(+rec.introFeeRate);
  return {introFeeRate:Number.isFinite(n)&&n>=0?n:100, updatedAt:rec.updatedAt||0, updatedByName:rec.updatedByName||''};
}
async function setIntroFeeRate(rate){
  if(lv()<4)throw new Error('需店長以上才能改介紹費預設單價');
  const n=Math.round(+rate);
  if(!Number.isFinite(n)||n<0)throw new Error('介紹費單價請填 0 或正整數');
  const now=Date.now();
  await setDoc(doc(db,'config','paySettings'),{
    introFeeRate:n, updatedAt:now, updatedAtTaipei:taipeiStamp(),
    updatedBy:st.user?st.user.uid:'',
    updatedByName:(st.prof&&(st.prof.name||st.prof.staffId))||''
  },{merge:true});
  return n;
}
async function listGirlPaySettings(branchId){
  if(lv()<2)return [];
  const bid=branchId||(typeof currentBranch==='function'?currentBranch():'xindian');
  const qs=await getDocs(collection(db,'girlPaySettings'));
  const rows=[];
  qs.forEach(d=>{
    const r=Object.assign({id:d.id},d.data());
    if(bid&&r.branchId&&r.branchId!==bid)return;
    rows.push(r);
  });
  rows.sort((a,b)=>String(a.girlId).localeCompare(String(b.girlId),undefined,{numeric:true}));
  return rows;
}
async function listGirlPaySettingHistory(id){
  if(lv()<2||!id)return [];
  const qs=await getDocs(collection(db,'girlPaySettings',id,'history'));
  return qs.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(a.at||0)-(b.at||0));
}
async function setGirlIntroFee(input){
  if(lv()<4)throw new Error('需店長以上才能設定介紹費');
  const branchId=String((input&&input.branchId)||(typeof currentBranch==='function'?currentBranch():'xindian'));
  const girlId=String((input&&input.girlId)||'').trim();
  if(!girlId)throw new Error('缺少小姐編號');
  const introOn=!!(input&&input.introOn);
  const rate=Math.round(+(input&&input.rate));
  if(!Number.isFinite(rate)||rate<0)throw new Error('介紹費單價請填 0 或正整數');
  const effectiveFrom=String((input&&input.effectiveFrom)||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom))throw new Error('請填生效營業日');
  const id=paySetId(branchId,girlId);
  const now=Date.now();
  const rec={
    branchId,girlId,introOn,rate,
    agentName:String((input&&input.agentName)||'').slice(0,40),
    agentCode:String((input&&input.agentCode)||'').slice(0,20),
    effectiveFrom,
    updatedAt:now,updatedAtTaipei:taipeiStamp(),
    updatedBy:st.user?st.user.uid:'',
    updatedByName:(st.prof&&(st.prof.name||st.prof.staffId))||''
  };
  const existing=await getDoc(doc(db,'girlPaySettings',id));
  if(existing.exists()){
    const cur=existing.data()||{};
    await addDoc(collection(db,'girlPaySettings',id,'history'),{
      introOn:!!cur.introOn,rate:Math.round(+cur.rate||0),
      agentName:String(cur.agentName||''),agentCode:String(cur.agentCode||''),
      effectiveFrom:String(cur.effectiveFrom||''),
      at:now,atTaipei:taipeiStamp(),
      by:st.user?st.user.uid:'',
      byName:(st.prof&&(st.prof.name||st.prof.staffId))||''
    });
  }
  rec.createdAt=existing.exists()?((existing.data()||{}).createdAt||now):now;
  await setDoc(doc(db,'girlPaySettings',id),rec,{merge:true});
  return id;
}
async function listGirlPayLines(day,branchId){
  if(lv()<2)return [];
  const bid=branchId||(typeof currentBranch==='function'?currentBranch():'xindian');
  const id=payDayId(day,bid);
  const qs=await getDocs(collection(db,'girlPayDays',id,'lines'));
  return qs.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(a.at||0)-(b.at||0));
}
async function addGirlPayLine(input){
  if(lv()<2)throw new Error('需幹部以上才能登記櫃檯加減');
  const day=String((input&&input.day)||'');
  const girlId=String((input&&input.girlId)||'').trim();
  const type=String((input&&input.type)||'');
  const amt=Math.round(+(input&&input.amt||0));
  const note=String((input&&input.note)||'').trim();
  if(!day||!girlId)throw new Error('缺少日期或小姐編號');
  if(!['hold','tipHold','subsidy'].includes(type))throw new Error('項目不正確');
  if(!amt||amt<=0)throw new Error('金額須為正數');
  if(type==='subsidy'&&!note)throw new Error('店家補貼請填說明');
  const branchId=String((input&&input.branchId)||(typeof currentBranch==='function'?currentBranch():'xindian'));
  const pid=payDayId(day,branchId);
  const now=Date.now();
  const parent=doc(db,'girlPayDays',pid);
  await setDoc(parent,{day,branchId,updatedAt:now,updatedBy:st.user?st.user.uid:''},{merge:true});
  const row={
    day,branchId,girlId,type,amt,note:note.slice(0,80),
    at:now,atTaipei:taipeiStamp(),
    by:st.user?st.user.uid:'',
    byName:(st.prof&&(st.prof.name||st.prof.staffId))||'',
    voided:false
  };
  const ref=await addDoc(collection(db,'girlPayDays',pid,'lines'),row);
  return ref.id;
}
async function voidGirlPayLine(day,branchId,lineId){
  if(lv()<2)throw new Error('需幹部以上才能作廢');
  if(!day||!lineId)throw new Error('缺少紀錄');
  const bid=branchId||(typeof currentBranch==='function'?currentBranch():'xindian');
  const ref=doc(db,'girlPayDays',payDayId(day,bid),'lines',lineId);
  const snap=await getDoc(ref);
  if(!snap.exists())throw new Error('找不到這筆');
  const cur=snap.data()||{};
  if(cur.voided)return true;
  await updateDoc(ref,{
    voided:true,
    voidedAt:Date.now(),
    voidedAtTaipei:taipeiStamp(),
    voidedBy:st.user?st.user.uid:'',
    voidedByName:(st.prof&&(st.prof.name||st.prof.staffId))||''
  });
  return true;
}

window.publishGirlHist=publishGirlHist;
window.publishGirlHistRange=publishGirlHistRange;
window.Cloud={ver:"v12.40",llF,llDel,openLoginLogs,logout:()=>signOut(auth),togglePw,copyPw,resetPw,push,audit,openAccount,openStaff,createStaff,createRoomTabs,setRole,setBranch,setCadrePost,setDisabled,migrate,getUsers,getDayFields,loadMonthDaySnaps,changePw,status:()=>({...st,last:undefined}),auth,db,lv,isOps,canRoll,serverNow,syncServerTime,peekDay,tryDayRoll,markDayRollDone,followDayRoll,followDay,flushTo,setMyName,linkSocial,approveUser,writePunch,reviewPunch,askLeave,cancelLeave,decideLeave,canPunch:canPunchRole,prof:()=>st.prof,issueGuestToken,openGuestQr,reissueGuestQr,voidGuestQr,invalidateGuestTokens,extendGuestTokens,paintQrBtns,girlPageUrl,RL,recognizeSheet,updateSheetImport,queueSheetImport,getSheetImport,getSheetImportPhotos,saveImportArchive,listImportArchives,getImportArchive,updateImportReview,pushRoster:()=>{if(lv()>=2){if(typeof ensureRosterMap==='function')ensureRosterMap();if(typeof syncRosterNamesView==='function')syncRosterNamesView();const rec={names:J(S.rosterMap||S.rosterNames||{}),log:J(S.renameLog||[]),branches:J(S.branches||(typeof defaultBranches==='function'?defaultBranches():[])),at:Date.now(),by:st.user&&st.user.uid};st.last.roster=J(rec);ok(setDoc(doc(db,'config','roster'),rec))}},issueGirlBind,listGirlBinds,listGirlBindTokens,unbindGirl,revokeGirlDevices,markGirlLeft,restoreGirl,listGirlBindLogs,listSheetImports,deleteSheetImport,publishGirlHist,publishGirlHistRange,getPayout,listPayouts,markPayoutPaid,confirmPayout,addPayoutAdjustment,reopenPayout,payoutDocId,myStaffId,setCanAdjustLockedPay,canFixLockedPay,refreshPayPerm,getPaySettings,setIntroFeeRate,listGirlPaySettings,listGirlPaySettingHistory,setGirlIntroFee,listGirlPayLines,addGirlPayLine,voidGirlPayLine};
status();
