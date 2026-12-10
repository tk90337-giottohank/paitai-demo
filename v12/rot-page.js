// v12.38 獨立轉台頁的本機示範宿主。
// 不載入 Firebase、不讀寫 Firestore。名冊與轉台只存在這台瀏覽器。
// 畫面邏輯仍交給 rot-core.js／rot.js；這裡只補它們要的全域與目前分店的名冊。
(function(root){
  const COPY='© GIOTTOHANK 陳冠廷 所有僅供授權者使用\u3000一旦查證未經授權將依法求償';
  const KEY='paitaiRotStandalone.v1238';
  const SORT_KEY='paitai-rot-standalone-sort';
  const DEFAULT_BRANCH='xindian';

  function branchIdOf(g){return (g&&g.branchId)||DEFAULT_BRANCH}
  function gNickOf(g){return String((g&&g.name)||'').replace(/^\s*\d+\s*號?\s*/,'')}
  function badNick(nm){
    const s=String(nm||'').trim();
    if(!s)return '請輸入藝名';
    if(s==='冠廷'||s==='特殊')return '此名字不可使用';
    return '';
  }
  function parseRosterText(txt){
    const lines=String(txt||'').split(/\r?\n/).map(function(l){return l.trim()}).filter(Boolean);
    const ms=lines.map(function(l){return l.match(/^(\d{1,3})[\s,，]+(.+)$/)});
    const bad=lines.filter(function(l,i){return !ms[i]||+ms[i][1]<1||+ms[i][1]>100});
    if(bad.length)return {error:'編號需為 1–100，格式「編號 藝名」。有問題的行：\n'+bad.join('\n')};
    const rows=ms.map(function(m){return [String(+m[1]).padStart(2,'0'), String(m[2]||'').trim().replace(/^\d+\s*號?\s*/,'')]});
    if(new Set(rows.map(function(r){return r[0]})).size!==rows.length)return {error:'編號重複'};
    if(!rows.length)return {error:'格式：編號 藝名'};
    for(let i=0;i<rows.length;i++){
      const why=badNick(rows[i][1]);
      if(why)return {error:rows[i][0]+' '+why};
    }
    return {rows:rows};
  }
  function diffRoster(girls, branch, rows){
    const bid=branch||DEFAULT_BRANCH;
    const here=(girls||[]).filter(function(g){return branchIdOf(g)===bid});
    const find=function(id){return here.find(function(g){return String(g.id)===String(id)})};
    const keep=new Set(rows.map(function(r){return r[0]}));
    const add=[], ren=[], gone=[], skip=[];
    rows.forEach(function(row){
      const id=row[0], nm=row[1], g=find(id);
      if(!g||g.gone)add.push([id,nm]);
      else if(gNickOf(g)!==nm)ren.push([id,gNickOf(g),nm]);
    });
    here.forEach(function(g){
      if(!keep.has(String(g.id))&&!g.gone){
        if(g.room||g.visit)skip.push(g); else gone.push(g);
      }
    });
    return {add:add,ren:ren,gone:gone,skip:skip,keep:keep};
  }
  function snapOthers(girls,bid){
    return (girls||[]).filter(function(g){return branchIdOf(g)!==bid}).map(function(g){return JSON.stringify(g)});
  }
  function restoreOthers(state,bid,before){
    const after=snapOthers(state.girls,bid);
    if(after.join('\n')===before.join('\n'))return;
    state.girls=state.girls.filter(function(g){return branchIdOf(g)===bid});
    before.forEach(function(s){state.girls.push(JSON.parse(s))});
  }
  function findHere(state,id){
    const bid=state.branchId||DEFAULT_BRANCH;
    return (state.girls||[]).find(function(g){return String(g.id)===String(id)&&branchIdOf(g)===bid})||null;
  }
  function putName(state,bid,id,nm){
    state.rosterMap=state.rosterMap||{};
    state.rosterMap[bid]=state.rosterMap[bid]||{};
    state.rosterMap[bid][id]=nm;
  }
  function planRename(state,id,neu){
    const g=findHere(state,id);
    if(!g)return {error:'名冊沒有這個號碼'};
    const name=String(neu||'').trim().replace(new RegExp('^'+g.id+'\\s*號?\\s*'),'').trim();
    const old=gNickOf(g);
    const why=badNick(name);
    if(why)return {error:why};
    if(name===old)return {error:'名字沒有變更'};
    return {ok:true,id:g.id,old:old,neu:name};
  }
  function renameIn(state,id,neu,nowMs){
    const plan=planRename(state,id,neu);
    if(plan.error)return plan;
    const bid=state.branchId||DEFAULT_BRANCH;
    const before=snapOthers(state.girls,bid);
    const g=findHere(state,id);
    g.name=g.id+' '+plan.neu;
    g.branchId=bid;
    putName(state,bid,g.id,plan.neu);
    state.renameLog=state.renameLog||[];
    state.renameLog.unshift({t:nowMs||0,id:g.id,old:plan.old,neu:plan.neu,by:'本機示範',role:'幹部',branchId:bid});
    restoreOthers(state,bid,before);
    return plan;
  }
  function leaveIn(state,id,nowMs){
    const bid=state.branchId||DEFAULT_BRANCH;
    const before=snapOthers(state.girls,bid);
    const g=findHere(state,id);
    if(!g)return {error:'名冊沒有這個號碼'};
    if(g.gone)return {error:'已經離職'};
    if(g.room||g.visit)return {error:'在檯中暫不標離職'};
    if(g.on){g.on=false;g.offAt=nowMs||0;g.status='休息室'}
    g.gone=true;g.goneAt=nowMs||0;
    restoreOthers(state,bid,before);
    return {ok:true,id:g.id,name:gNickOf(g)};
  }
  function restoreIn(state,id){
    const bid=state.branchId||DEFAULT_BRANCH;
    const before=snapOthers(state.girls,bid);
    const g=findHere(state,id);
    if(!g)return {error:'名冊沒有這個號碼'};
    if(!g.gone)return {error:'這位不是離職'};
    g.gone=false;
    restoreOthers(state,bid,before);
    return {ok:true,id:g.id};
  }
  function addOneIn(state,idRaw,nmRaw,nowMs){
    const parsed=parseRosterText(String(idRaw||'').trim()+' '+String(nmRaw||'').trim());
    if(parsed.error)return parsed;
    const id=parsed.rows[0][0], nm=parsed.rows[0][1];
    const bid=state.branchId||DEFAULT_BRANCH;
    const before=snapOthers(state.girls,bid);
    let g=findHere(state,id);
    const existed=!!(g&&!g.gone);
    const wasGone=!!(g&&g.gone);
    const old=g?gNickOf(g):'';
    if(!g){
      g={id:id,name:id+' '+nm,leave:false,on:false,status:'休息室',room:null,start:0,until:0,src:'',branchId:bid,gone:false};
      state.girls.push(g);
    }
    g.name=id+' '+nm;
    g.gone=false;
    g.branchId=bid;
    if(!g.status)g.status='休息室';
    putName(state,bid,id,nm);
    if(existed&&old!==nm){
      state.renameLog=state.renameLog||[];
      state.renameLog.unshift({t:nowMs||0,id:id,old:old,neu:nm,by:'本機示範',role:'幹部',branchId:bid});
    }
    restoreOthers(state,bid,before);
    return {ok:true,id:id,nm:nm,existed:existed,wasGone:wasGone,old:old};
  }
  function applyRoster(state, rows, nowMs){
    const bid=state.branchId||DEFAULT_BRANCH;
    state.girls=state.girls||[];
    const before=snapOthers(state.girls,bid);
    const d=diffRoster(state.girls,bid,rows);
    rows.forEach(function(row){
      const id=row[0], nm=row[1];
      let g=state.girls.find(function(x){return String(x.id)===id&&branchIdOf(x)===bid});
      if(!g){
        g={id:id,name:id+' '+nm,leave:false,on:false,status:'休息室',room:null,start:0,until:0,src:'',branchId:bid,gone:false};
        state.girls.push(g);
      }
      g.name=id+' '+nm;
      g.gone=false;
      g.branchId=bid;
      putName(state,bid,id,nm);
    });
    d.ren.forEach(function(row){
      state.renameLog=state.renameLog||[];
      state.renameLog.unshift({t:nowMs||0,id:row[0],old:row[1],neu:row[2],by:'本機示範',role:'幹部',branchId:bid,src:'roster'});
    });
    d.gone.forEach(function(g){
      if(g.room||g.visit)return;
      if(branchIdOf(g)!==bid)return;
      if(g.on){g.on=false;g.offAt=nowMs||0;g.status='休息室'}
      g.gone=true;g.goneAt=nowMs||0;
    });
    restoreOthers(state,bid,before);
    return d;
  }
  function relabelRoom(html){
    if(typeof html!=='string')return html;
    return html
      .replace(/出房(<span class=vi>)Ra phòng(<\/span>)/g,'原包廂$1Phòng gốc$2')
      .replace(/出房/g,'原包廂')
      .replace(/không thể ra phòng/g,'không thể phòng gốc')
      .replace(/Ra phòng/g,'Phòng gốc');
  }
  function demoClock(nowMs){
    const T0=nowMs-40*60000;
    const end=nowMs+80*60000;
    const start=end-140*60000;
    return {T0:T0,start:start,end:end};
  }
  function demoSteps(core, nowMs){
    const c=demoClock(nowMs);
    const room=function(){return {start:c.start,end:c.end,bans:[[]],banStart:[c.start]}};
    const map={'103':room(),'105':room(),'201':room()};
    let steps=[];
    const sm=120;
    steps=core.appendStep(steps,{kind:'in',room:'103',at:c.T0},map,c.T0,sm);
    steps=core.appendStep(steps,{kind:'in',room:'105',at:c.T0+15*60000},map,c.T0+15*60000,sm);
    steps=core.appendStep(steps,{kind:'away',room:'105',at:c.T0+22*60000},map,c.T0+22*60000,sm);
    steps=core.appendStep(steps,{kind:'in',room:'201',at:c.T0+28*60000},map,c.T0+28*60000,sm);
    const stay={room:'201',inAt:c.T0+28*60000,roomAdjMs:0,remindAdjMs:0,beeped:false};
    const view=core.roundView(steps,stay,null,map,nowMs,sm);
    return {clock:c,steps:steps,stay:stay,view:view};
  }

  const api={COPY:COPY,badNick:badNick,parseRosterText:parseRosterText,diffRoster:diffRoster,applyRoster:applyRoster,planRename:planRename,renameIn:renameIn,leaveIn:leaveIn,restoreIn:restoreIn,addOneIn:addOneIn,demoClock:demoClock,demoSteps:demoSteps,branchIdOf:branchIdOf,gNickOf:gNickOf,relabelRoom:relabelRoom};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof document==='undefined')return;

  const FRESH=/[?&]fresh=1(?:&|$)/.test(location.search);
  const esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  const now=function(){return Date.now()};
  const cutM=function(){return 7*60+10};
  const dkey=function(ts){const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const bizDay=function(ts){return dkey((ts||now())-cutM()*60000)};
  const hm=function(ts){const d=new Date(ts);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
  const t=function(ts){return new Date(ts).toLocaleTimeString('zh-TW',{hour12:false})};
  function parseHm(s){const m=String(s||'').trim().match(/^(\d{1,2}):(\d{2})$/);if(!m)return null;const h=+m[1],mi=+m[2];return (h>=0&&h<=23&&mi>=0&&mi<=59)?[h,mi]:null}
  function dayTs(day,h,mi){const p=String(day||'').split('-').map(Number);const dt=new Date(p[0],p[1]-1,p[2],h,mi,0,0);if(h*60+mi<cutM())dt.setDate(dt.getDate()+1);return dt.getTime()}
  function blank(){
    return {cfg:{store:'本機示範',rooms:'101,102,103,105,106,201,202,203',sessionMin:120,tableMin:20,beep:'開',busyRotMin:30,billMin:10},rooms:{},girls:[],rot:null,rosterMap:{},renameLog:[],boardNote:'',branchId:DEFAULT_BRANCH,branches:[{id:'xindian',name:'新店',vi:'Tân Điếm'},{id:'other',name:'另一間店',vi:'Cửa hàng khác'}],openDay:'',log:[],cur:{name:'本機示範',role:'幹部',staffId:'local'}};
  }
  let S=blank();
  function lockActor(){S.cur={name:'本機示範',role:'幹部',staffId:'local'};S.branchId=DEFAULT_BRANCH;S.openDay=bizDay(now())}
  function C(){return S.cfg}
  function lvl(){return 2}
  function staffLv(){return lvl()}
  function DISP(c){return c==='特殊'?'冠廷':(c||'')}
  function needRole(n,what){if(lvl()>=n)return true;const label=relabelRoom(String(what||''));alert('需幹部以上權限'+(label?'（'+label+'）':'')+'\n目前：未登入');return false}
  function branchOf(g){return branchIdOf(g)}
  function currentBranch(){return S.branchId||DEFAULT_BRANCH}
  function girlsHere(bid){bid=bid||currentBranch();return (S.girls||[]).filter(function(g){return branchOf(g)===bid})}
  function G(id,bid){id=String(id||'');const b=bid||currentBranch();return (S.girls||[]).find(function(g){return String(g.id)===id&&branchOf(g)===b})}
  function gNick(g){const n=gNickOf(g);return n==='特殊'?'冠廷':n}
  function rosterDispName(g){return gNick(g)}
  function roomList(){return String((C()&&C().rooms)||'').split(',').map(function(s){return s.trim()}).filter(Boolean)}
  function roomRotates(r){const o=S.rooms[r]&&S.rooms[r].rot;return o==='可轉'}
  function girlBoardRooms(g,except){
    const id=g&&g.id, set=new Set();
    if(!id)return [];
    if(g.room&&String(g.room)!==String(except||''))set.add(String(g.room));
    if(g.priv&&g.priv.room&&String(g.priv.room)!==String(except||''))set.add(String(g.priv.room));
    (g.holds||[]).forEach(function(r){if(r&&String(r)!==String(except||''))set.add(String(r))});
    Object.keys(S.rooms||{}).forEach(function(r){
      if(except&&String(r)===String(except))return;
      const x=S.rooms[r]; if(!x||x.ended)return;
      const bans=x.bans||[]; const i=bans.length-1; const last=bans[i]||[];
      const priv=((x.privBans||[])[i])||[];
      if(last.map(String).indexOf(String(id))>=0||priv.map(String).indexOf(String(id))>=0)set.add(String(r));
    });
    return Array.from(set);
  }
  function log(m){S.log=S.log||[];S.log.unshift(t(now())+' '+m);if(S.log.length>200)S.log.length=200}
  function toast(m,warn){const box=document.getElementById('toasts');if(!box)return;const d=document.createElement('div');d.textContent=m;d.style.cssText='padding:10px 18px;margin:4px;border-radius:8px;font-size:16px;background:'+(warn?'#8f4e4e':'#3d6a5a')+';color:#fff';box.appendChild(d);setTimeout(function(){d.remove()},4000)}
  let audioCtx=null;
  function beep(){if(!C()||C().beep!=='開')return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.25)}catch(e){}}
  function save(){
    try{
      const pack={v:1,girls:S.girls,rooms:S.rooms,rot:S.rot,rosterMap:S.rosterMap,renameLog:S.renameLog,boardNote:S.boardNote,cfg:{rooms:S.cfg.rooms,sessionMin:S.cfg.sessionMin}};
      localStorage.setItem(KEY,JSON.stringify(pack));
    }catch(e){}
  }
  function tally(n){if(n==null)return '待補';return '正'.repeat(Math.floor(n/5))+['','一','丅','下','止'][n%5]}
  function wbCell(r){
    const x=S.rooms[r];
    const lab='<span class=wl>'+esc(r)+'</span>';
    if(!x)return '<div class=wc data-room="'+esc(r)+'">'+lab+'<div class=wbody><div class=wnums></div></div></div>';
    const left=Math.ceil((x.end-now())/60000);
    const b=x.beer||{};
    const cls=left<0?'wc wended':(left<=(C().billMin||10)?'wc wsoon':'wc');
    const beer=(b.百威?'<span class=wb>百'+b.百威+'</span>':'')+(b.金牌?'<span class=wb>金'+b.金牌+'</span>':'')+(b.海尼根?'<span class=wb>海'+b.海尼根+'</span>':'');
    const clock='<div class=wt>&gt;'+hm(x.sesStart||x.start).replace(':','')+'<br>&gt;'+hm(x.end).replace(':','')+'<br><b>'+(left<0?'超 '+(-left):'剩 '+left)+' 分</b></div>';
    return '<div class="'+cls+'" data-room="'+esc(r)+'">'+lab+'<span class=wh>'+tally(x.guests)+'<small>'+(x.guests==null?'待補':x.guests)+'人</small></span>'+beer+'<div class=wbody><div class=wnums></div>'+clock+'</div></div>';
  }
  function wbHTML(){
    const cell=(typeof root.wbCell==='function')?root.wbCell:wbCell;
    return '<div class=wb5>'+roomList().map(function(r){return cell(r)}).join('')+'<div class="wc wmemo"><span class=wl style="opacity:.5">備註</span><div class=wnote>'+esc(S.boardNote||'')+'</div></div></div>';
  }
  function render(){
    const board=document.getElementById('board');
    if(board)board.innerHTML=wbHTML();
    const br=document.getElementById('rotBranch');
    if(br){
      const b=(S.branches||[]).find(function(x){return x.id===currentBranch()})||{name:'新店',vi:'Tân Điếm'};
      br.innerHTML='分店 '+esc(b.name)+(b.vi?'<span class=vi>'+esc(b.vi)+'</span>':'');
    }
  }
  function tick(){render()}

  function seed(){
    const built=demoSteps(root.RotCore, now());
    const c=built.clock;
    function open(id){
      S.rooms[id]={guests:2,drink:'啤酒一手',beer:{百威:1},bans:[[]],privBans:[[]],start:c.start,end:c.end,sesStart:c.start,banStart:[c.start],sessions:1,warned:true,rot:'不轉'};
    }
    open('103');open('105');open('201');
    function g(id,nm,extra){return Object.assign({id:id,name:id+' '+nm,leave:false,on:true,status:'休息室',room:null,start:0,until:0,src:'',branchId:DEFAULT_BRANCH,gone:false},extra||{})}
    S.girls=[
      g('36','小滿',{status:'在檯',room:'201',inRoom:true,start:built.stay.inAt}),
      g('07','LaLa'),
      g('18','晶晶'),
      g('22','小花'),
      g('88','AA'),
      g('15','小雨',{on:false,gone:true,goneAt:c.T0,status:'休息室'}),
      g('36','阿蓮',{branchId:'other',on:false,status:'休息室'}),
      g('07','茉莉',{branchId:'other',on:false,status:'休息室'})
    ];
    S.rosterMap={xindian:{'36':'小滿','07':'LaLa','18':'晶晶','22':'小花','88':'AA','15':'小雨'},other:{'36':'阿蓮','07':'茉莉'}};
    S.rot={day:bizDay(now()),branches:{xindian:{girls:{'36':{accMs:22*60000,accAdjMs:0,manualN:null,checks:{'201':true},stay:built.stay,away:null,log:[],steps:built.steps,boardLeft:['103','105']}},pins:{'201':['36']}},other:{girls:{},pins:{}}}};
    S.boardNote='';
    S.renameLog=[];
  }
  function loadPack(){
    if(FRESH)return false;
    try{
      const raw=localStorage.getItem(KEY);
      if(!raw)return false;
      const p=JSON.parse(raw);
      if(!p||p.v!==1||!Array.isArray(p.girls))return false;
      S.girls=p.girls;S.rooms=p.rooms||{};S.rot=p.rot||null;S.rosterMap=p.rosterMap||{};S.renameLog=p.renameLog||[];S.boardNote=p.boardNote||'';
      if(p.cfg&&p.cfg.rooms)S.cfg.rooms=p.cfg.rooms;
      return true;
    }catch(e){return false}
  }

  function rosterSortMode(){try{return localStorage.getItem(SORT_KEY)==='id'?'id':'name'}catch(e){return 'name'}}
  function sortHere(list){
    const mode=rosterSortMode();
    return (list||[]).slice().sort(function(a,b){
      if(mode==='id')return String(a.id).localeCompare(String(b.id),undefined,{numeric:true});
      const c=rosterDispName(a).localeCompare(rosterDispName(b),'zh-Hant',{numeric:true,sensitivity:'base'});
      return c||String(a.id).localeCompare(String(b.id),undefined,{numeric:true});
    });
  }
  function girlStatus(g){if(g.gone)return '離職';if(g.leave)return '請假';if(g.on)return g.status||'休息室';return '未到'}
  function chipClass(g,st){
    if(g.gone||st==='離職')return 'is-gone';
    if(g.leave||st==='請假')return 'is-leave';
    if(!g.on||st==='未到')return 'is-off';
    if(g.room||st==='在檯')return 'is-room';
    if(st==='休息')return 'is-rest';
    return 'is-lounge';
  }
  function liveRows(){return sortHere(girlsHere().filter(function(g){return !g.gone}))}
  function rosterGridHTML(){
    const qEl=document.getElementById('rotQ');
    const q=(qEl&&qEl.value||'').trim();
    const sel=root.rosterSel||'';
    const list=liveRows().filter(function(g){return !q||String(g.id).indexOf(q)>=0||String(g.name||'').indexOf(q)>=0||rosterDispName(g).indexOf(q)>=0});
    if(sel&&!list.some(function(g){return String(g.id)===String(sel)}))root.rosterSel='';
    if(!list.length)return '<p class="hint roster-empty">沒有符合的小姐<span class=vi>Không có tiếp viên khớp</span></p>';
    return list.map(function(g){
      const s=girlStatus(g);
      const badge=g.room?g.room:s;
      const on=String(g.id)===String(root.rosterSel)?' on':'';
      return '<button type=button class="gchip '+chipClass(g,s)+on+'" onclick="RotPage.select(\''+esc(g.id)+'\')"><span class=gchip-id>'+esc(g.id)+'</span><b class=gchip-name>'+esc(rosterDispName(g))+'</b><span class=gchip-st>'+esc(badge)+'</span></button>';
    }).join('');
  }
  function rosterDetailHTML(){
    const g=root.rosterSel?G(root.rosterSel):null;
    if(!g||g.gone)return '';
    const s=girlStatus(g);
    const leaveBtn=g.room||g.visit
      ?'<p class=hint>在檯中暫不標離職。<span class=vi>Đang trong phòng, chưa ghi nghỉ việc.</span></p>'
      :'<button type=button class=s onclick="RotPage.leave(\''+esc(g.id)+'\')">離職解除<span class=vi>Nghỉ việc</span></button>';
    return '<div class=roster-detail><div class=roster-detail-h><b>'+esc(g.id)+'</b> '+esc(rosterDispName(g))+' <span class="gchip-st '+chipClass(g,s)+'">'+esc(s)+(g.room?' '+esc(g.room):'')+'</span></div><div class=roster-detail-act><button type=button class=s onclick="RotPage.askRename(\''+esc(g.id)+'\')">改名<span class=vi>Đổi tên</span></button> '+leaveBtn+'</div></div>';
  }
  function goneHTML(){
    const rows=girlsHere().filter(function(g){return g.gone});
    if(!rows.length)return '';
    return '<p>已標離職 '+rows.length+' 位（資料還在，沒有刪除）<span class=vi>Đã ghi nghỉ việc, không xóa dữ liệu</span></p><div class=rot-gone>'+rows.map(function(g){
      return '<div><b>'+esc(g.id)+'</b> '+esc(rosterDispName(g))+' <button type=button class=s onclick="RotPage.restore(\''+esc(g.id)+'\')">復職<span class=vi>Đi làm lại</span></button></div>';
    }).join('')+'</div>';
  }
  function paintRoster(){
    const grid=document.getElementById('girls');
    if(grid)grid.innerHTML=rosterGridHTML();
    const det=document.getElementById('girlDetail');
    if(det)det.innerHTML=rosterDetailHTML();
    const gone=document.getElementById('rotGone');
    if(gone)gone.innerHTML=goneHTML();
    document.querySelectorAll('#page .roster-sort').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-sort')===rosterSortMode())});
  }
  function rosterPageHTML(){
    const mode=rosterSortMode();
    const text=girlsHere().filter(function(g){return !g.gone}).sort(function(a,b){return String(a.id).localeCompare(String(b.id),undefined,{numeric:true})}).map(function(g){return g.id+' '+gNick(g)}).join('\n');
    return '<div id=rotRosterMark class=roster-sec>'
      +'<p class=hint>只顯示目前這間分店。可新增、改名、標離職，不會刪除資料，也不會改到別間店。<span class=vi>Chỉ cửa hàng này. Thêm, đổi tên hoặc ghi nghỉ việc. Không xóa, không đụng cửa hàng khác.</span></p>'
      +'<p class=hint>這頁沒有登入，改動只留在這台瀏覽器。店家正式名冊要在主系統由幹部以上登入才改得了，這頁寫不進去。<span class=vi>Chưa đăng nhập. Chỉ lưu trên trình duyệt này.</span></p>'
      +'<div class=roster-tools><span id=rosterSort class=roster-sortbox><span class=roster-sort-lab>排序<span class=vi>Sắp xếp</span></span> '
      +'<button type=button class="s roster-sort'+(mode==='name'?' on':'')+'" data-sort="name" onclick="RotPage.setSort(\'name\')">名字<span class=vi>Tên</span></button> '
      +'<button type=button class="s roster-sort'+(mode==='id'?' on':'')+'" data-sort="id" onclick="RotPage.setSort(\'id\')">編號<span class=vi>Số hiệu</span></button></span>'
      +'<button type=button class=s onclick="RotPage.openLog()">改名紀錄<span class=vi>Nhật ký đổi tên</span></button></div>'
      +'<label>搜尋<span class=vi>Tìm</span><input id=rotQ inputmode=text maxlength=40 oninput="RotPage.paintRoster()" placeholder="編號或名字" autocomplete=off></label>'
      +'<div id=girls class=roster-grid>'+rosterGridHTML()+'</div><div id=girlDetail>'+rosterDetailHTML()+'</div>'
      +'<h2>新增一位</h2><p class=hint>編號 1–100，藝名沿用目前名冊的欄位。<span class=vi>Số 1–100 và nghệ danh, cùng cột với danh sách hiện tại.</span></p>'
      +'<label>編號<span class=vi>Số hiệu</span><input id=rotAddId inputmode=numeric maxlength=3 placeholder="例如 12" autocomplete=off></label>'
      +'<label>藝名<span class=vi>Nghệ danh</span><input id=rotAddName maxlength=40 placeholder="例如 小滿" autocomplete=off></label>'
      +'<p><button type=button onclick="RotPage.addOne()">新增<span class=vi>Thêm</span></button></p>'
      +'<h2>套用名冊</h2><p class=hint>每行一位：編號 藝名。名單上沒有、而且不在檯的，會標成離職，不會刪除。<span class=vi>Mỗi dòng: số và nghệ danh. Người không có tên và không trong phòng được ghi nghỉ việc, không bị xóa.</span></p>'
      +'<textarea id=rotRosT rows=8>'+esc(text)+'</textarea>'
      +'<p><button type=button onclick="RotPage.applyText()">套用名冊<span class=vi>Áp dụng danh sách</span></button></p>'
      +'<div id=rotGone>'+goneHTML()+'</div></div>';
  }
  function openRoster(){
    const refreshing=!!document.getElementById('rotRosterMark');
    pageOpen(rosterPageHTML(),{title:'小姐名冊',vi:'Danh sách tiếp viên',replace:refreshing,reopen:openRoster});
    paintRoster();
  }
  function setSort(m){try{localStorage.setItem(SORT_KEY,m==='id'?'id':'name')}catch(e){}paintRoster()}
  function select(id){root.rosterSel=(root.rosterSel===id)?'':id;paintRoster()}
  function askRename(id){
    if(!needRole(2,'改名'))return;
    const g=G(id); if(!g)return;
    const old=gNick(g);
    const html='<div id=rotRenameMark><p>編號 <b>'+esc(g.id)+'</b>（不變）<span class=vi>Số hiệu không đổi</span></p><p>目前藝名：<b>'+esc(old)+'</b></p><label>新藝名<span class=vi>Nghệ danh mới</span><input id=rnNew value="'+esc(old)+'" maxlength=40 autocomplete=off></label><p class=hint>只改顯示名字。編號不變，也不刪除。<span class=vi>Chỉ đổi tên hiển thị. Không đổi số, không xóa.</span></p><p><button type=button id=rnOk>確認改名<span class=vi>Đổi tên</span></button></p></div>';
    pageOpen(html,{title:'改名',vi:'Đổi tên',print:false,reopen:function(){askRename(id)}});
    const ok=document.getElementById('rnOk');
    if(ok)ok.onclick=function(){
      const plan=planRename(S,id,(document.getElementById('rnNew')||{}).value);
      if(plan.error){alert(plan.error);return}
      if(!confirm('確定將 '+plan.id+' 由「'+plan.old+'」改名為「'+plan.neu+'」？\n編號不變。\nĐổi tên số '+plan.id+'? Số hiệu không đổi.'))return;
      renameIn(S,id,plan.neu,now());
      log('改名 '+plan.id+' '+plan.old+'→'+plan.neu+'（本機示範）');
      save();render();
      if(typeof pageClose==='function')pageClose();
    };
    setTimeout(function(){const i=document.getElementById('rnNew');if(i){i.focus();i.select()}},50);
  }
  function addOne(){
    if(!needRole(2,'新增小姐'))return;
    const id=(document.getElementById('rotAddId')||{}).value;
    const nm=(document.getElementById('rotAddName')||{}).value;
    const plan=addOneIn(blankProbe(),id,nm,now());
    if(plan.error){alert(plan.error);return}
    const msg=plan.existed
      ?('編號 '+plan.id+' 已在本店名冊，藝名將改為「'+plan.nm+'」。不刪除、不改別間店。')
      :(plan.wasGone?('編號 '+plan.id+' 目前是離職，將復職並改名為「'+plan.nm+'」。'):('新增 '+plan.id+' '+plan.nm+' 到目前這間分店？'));
    if(!confirm(msg+'\nChỉ cửa hàng này. Không xóa.'))return;
    const done=addOneIn(S,id,nm,now());
    if(done.error){alert(done.error);return}
    log('名冊新增／更新 '+done.id+' '+done.nm+'（本機示範，未寫入店家）');
    save();render();openRoster();
  }
  function blankProbe(){
    return {branchId:currentBranch(),girls:S.girls.map(function(g){return Object.assign({},g)}),rosterMap:JSON.parse(JSON.stringify(S.rosterMap||{})),renameLog:[]};
  }
  function applyText(){
    if(!needRole(2,'套用名冊'))return;
    const parsed=parseRosterText((document.getElementById('rotRosT')||{}).value||'');
    if(parsed.error){alert(parsed.error);return}
    const d=diffRoster(S.girls,currentBranch(),parsed.rows);
    const msg=['將新增 '+(d.add.length?d.add.map(function(x){return x[0]+' '+x[1]}).join('、'):'無'),'將改名 '+(d.ren.length?d.ren.map(function(x){return x[0]+' '+x[1]+'→'+x[2]}).join('、'):'無'),'將標離職（不刪資料） '+(d.gone.length?d.gone.map(function(g){return g.id+' '+gNick(g)}).join('、'):'無'),d.skip.length?'在檯中暫不標離職：'+d.skip.map(function(g){return g.id+' '+gNick(g)}).join('、'):''].filter(Boolean).join('\n');
    if(!confirm(msg+'\n\n確定套用？只改目前分店。\nChỉ cửa hàng này.'))return;
    applyRoster(S,parsed.rows,now());
    log('名冊更新：新增 '+d.add.length+'，改名 '+d.ren.length+'，離職 '+d.gone.length+'（本機示範，未寫入店家）');
    save();render();openRoster();
  }
  function leave(id){
    if(!needRole(2,'離職解除'))return;
    const g=G(id); if(!g)return;
    if(g.room||g.visit){alert('在檯中暫不標離職');return}
    if(!confirm('確定把 '+g.id+' '+gNick(g)+' 標成離職？\n資料保留，不會刪除。別間店不動。\nGhi nghỉ việc? Không xóa dữ liệu.'))return;
    const done=leaveIn(S,id,now());
    if(done.error){alert(done.error);return}
    root.rosterSel='';
    log(done.id+' '+done.name+' 標為離職（本機示範，資料保留）');
    save();render();openRoster();
  }
  function restore(id){
    if(!needRole(2,'復職'))return;
    const g=G(id); if(!g)return;
    if(!confirm('確定讓 '+g.id+' '+gNick(g)+' 復職？\nCho đi làm lại?'))return;
    const done=restoreIn(S,id);
    if(done.error){alert(done.error);return}
    log(g.id+' '+gNick(g)+' 復職（本機示範）');
    save();render();openRoster();
  }
  function openLog(){
    const bid=currentBranch();
    const rows=(S.renameLog||[]).filter(function(e){return !e||!e.branchId?bid===DEFAULT_BRANCH:e.branchId===bid});
    const body=rows.length?'<div class=tw><table class=sch><tr><th>時間</th><th>編號</th><th>舊名</th><th>新名</th><th>操作人</th></tr>'+rows.map(function(e){return '<tr><td>'+esc(t(e.t))+'</td><td>'+esc(e.id)+'</td><td>'+esc(e.old)+'</td><td>'+esc(e.neu)+'</td><td>'+esc(e.by||'')+'</td></tr>'}).join('')+'</table></div>':'<p>尚無改名紀錄<span class=vi>Chưa có nhật ký đổi tên</span></p>';
    pageOpen('<div id=rotLogMark><p class=hint>只列目前分店。依編號留歷史。<span class=vi>Chỉ cửa hàng này.</span></p>'+body+'</div>',{title:'改名紀錄',vi:'Nhật ký đổi tên',reopen:openLog});
  }
  function resetDemo(){
    if(!confirm('還原成原本的示範資料？\n只清這台瀏覽器裡的示範，不會動到店家資料。\nKhôi phục dữ liệu mẫu trên trình duyệt này?'))return;
    try{localStorage.removeItem(KEY)}catch(e){}
    const u=new URL(location.href);
    u.searchParams.delete('fresh');
    location.replace(u.pathname+(u.search||'')+u.hash);
  }
  function stampCopy(){
    const nodes=[document.getElementById('rotCopy')];
    const p=document.getElementById('page');
    if(p){
      let f=p.querySelector(':scope > .rot-copy');
      if(!f){f=document.createElement('footer');f.className='rot-copy';f.setAttribute('role','contentinfo');p.appendChild(f)}
      nodes.push(f);
    }
    nodes.forEach(function(el){if(el&&el.textContent!==COPY)el.textContent=COPY});
  }

  S=blank();
  if(!loadPack())seed();
  lockActor();
  root.S=S;root.esc=esc;root.now=now;root.hm=hm;root.t=t;root.bizDay=bizDay;root.dayTs=dayTs;root.parseHm=parseHm;root.C=C;root.lvl=lvl;root.lv=lvl;root.staffLv=staffLv;root.DISP=DISP;root.needRole=needRole;root.branchOf=branchOf;root.currentBranch=currentBranch;root.girlsHere=girlsHere;root.G=G;root.gNick=gNick;root.rosterDispName=rosterDispName;root.roomList=roomList;root.roomRotates=roomRotates;root.girlBoardRooms=girlBoardRooms;root.log=log;root.toast=toast;root.beep=beep;root.save=save;root.render=render;root.tick=tick;root.wbCell=wbCell;root.TVMODE=false;
  root.rosterSel='';
  root.RotPage={COPY:COPY,openRoster:openRoster,paintRoster:paintRoster,setSort:setSort,select:select,askRename:askRename,addOne:addOne,applyText:applyText,leave:leave,restore:restore,openLog:openLog,resetDemo:resetDemo};
  const pageEl=document.getElementById('page');
  if(pageEl&&!pageEl._copyObs){pageEl._copyObs=new MutationObserver(function(){stampCopy()});pageEl._copyObs.observe(pageEl,{childList:true});}
  stampCopy();
  if(typeof pageOpen==='function'&&!pageOpen._roomLabel){
    const rawOpen=pageOpen;
    const wrappedOpen=function(html,opt){return rawOpen.call(this,relabelRoom(html),opt)};
    wrappedOpen._roomLabel=1;
    root.pageOpen=wrappedOpen;
  }
  render();
})(typeof window!=='undefined'?window:globalThis);
