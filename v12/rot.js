// v12.38 小姐轉台時間提醒（手動）。只提醒，不自動轉走、不改台數、不改已存帳單。
(function(){
  const Core=window.RotCore;
  if(!Core)return;
  const aq=s=>String(s==null?'':s).replace(/[^0-9A-Za-z_-]/g,'');
  const bi=(zh,vi)=>esc(zh)+'<span class=vi>'+esc(vi)+'</span>';
  const canEdit=()=>!(typeof TVMODE!=='undefined'&&TVMODE)&&(typeof lvl==='function'?lvl():0)>=2;
  const canCfg=()=>(typeof lvl==='function'?lvl():0)>=4;
  function guard(what){return typeof needRole==='function'?needRole(2,what):canEdit()}
  function guardCfg(){
    if(canCfg())return true;
    alert('需店長以上才能改轉台提醒分鐘\nCần quản lý cửa hàng trở lên mới sửa được phút nhắc.');
    return false;
  }
  function who(){
    const c=S.cur;
    if(!c)return S.op||'未填';
    const name=c.name||'';
    const role=(typeof DISP==='function')?DISP(c.role):(c.role||'');
    if(!name||name===c.role)return role||'未填';
    return name;
  }
  function byId(){return (S.cur&&(S.cur.staffId||S.cur.uid))||''}
  function dayId(){return (S.openDay)||(typeof bizDay==='function'?bizDay(now()):'')}
  function root(){
    const day=dayId();
    if(!S.rot||typeof S.rot!=='object'||!S.rot.branches)S.rot={day:day,branches:{}};
    if(S.rot.day&&day&&S.rot.day!==day)S.rot={day:day,branches:{}};
    if(!S.rot.day)S.rot.day=day;
    S.rot.branches=S.rot.branches||{};
    return S.rot;
  }
  function bagFor(bid,create){
    const r=root();
    if(!r.branches[bid]){if(!create)return null;r.branches[bid]={girls:{},pins:{}}}
    const b=r.branches[bid];
    b.girls=b.girls||{};b.pins=b.pins||{};
    return b;
  }
  function sameBranch(g){return !!(g&&branchOf(g)===currentBranch())}
  function girlRec(g,create){
    if(!g)return null;
    const bag=bagFor(branchOf(g),!!create);
    if(!bag)return null;
    const id=String(g.id);
    if(!bag.girls[id]&&create)bag.girls[id]={accMs:0,accAdjMs:0,manualN:null,checks:{},stay:null,log:[]};
    return bag.girls[id]||null;
  }
  function cfg(){return Core.normCfg(S.rotRemind)}
  function isPriv(g,room){
    if(!g)return false;
    if(g.priv&&String(g.priv.room)===String(room))return true;
    const x=S.rooms&&S.rooms[room]; if(!x)return false;
    const i=Math.max(0,(x.bans||[]).length-1);
    const pb=((x.privBans||[])[i])||[];
    return pb.map(String).includes(String(g.id));
  }
  function remindOn(g,room){
    if(g&&g.priv&&g.priv.visiting&&String(g.priv.room)===String(room))return false;
    if(!isPriv(g,room))return true;
    return typeof roomRotates==='function'&&roomRotates(room);
  }
  function pinRooms(g){
    if(!g)return [];
    const bag=bagFor(branchOf(g),false); if(!bag)return [];
    const id=String(g.id),out=[];
    Object.entries(bag.pins||{}).forEach(function(ent){
      if((ent[1]||[]).map(String).includes(id))out.push(ent[0]);
    });
    return out;
  }
  function autoList(g){
    if(!g)return [];
    const sys=(typeof girlBoardRooms==='function'?girlBoardRooms(g):[])||[];
    const rec=girlRec(g,false);
    const stay=rec&&rec.stay&&rec.stay.room;
    return Core.autoRooms(sys,pinRooms(g),stay);
  }
  function countOf(g){
    const rec=girlRec(g,false);
    return Core.effectiveCount(autoList(g).length, rec?rec.manualN:null);
  }
  function viewOf(g,room,at){
    if(!g)return {tone:'idle',zh:'',vi:''};
    const rec=girlRec(g,false);
    const stay=rec&&rec.stay&&String(rec.stay.room)===String(room)?rec.stay:null;
    const cnt=countOf(g);
    const accMin=Math.floor(Core.totalAccMs(rec||{},at)/60000);
    const hand=cnt.manual?'（手改）':'';
    const handVi=cnt.manual?' (sửa tay)':'';
    const pack=(tone,rows,extra)=>{
      return Object.assign({tone:tone,rows:rows,zh:rows.map(function(r){return r.zh}).join('・'),vi:rows.map(function(r){return r.vi}).join(' · ')},extra||{});
    };
    const away=rec&&rec.away&&String(rec.away.room)===String(room)&&!(rec.stay)?rec.away:null;
    if(away&&away.outAt){
      const gone=Math.max(0,at-away.outAt);
      const ring=ringState(gone,AWAY_LAP_MS,true);
      const ck=clockOf(gone);
      const lapZh=ring.lap>1?' 第'+ring.lap+'圈':'';
      const lapVi=ring.lap>1?' · vòng '+ring.lap:'';
      return pack('away',[
        {watch:true,away:true,lab:'離房',time:ck,zh:'離房 '+ck+lapZh,vi:'Rời '+ck+lapVi,lap:ring.lap,p:ring.p}
      ],{away:true,lap:ring.lap,p:ring.p,watch:ck});
    }
    if(!stay){
      const rows=[{zh:'未進房',vi:'Chưa vào phòng'}];
      if(rec&&(rec.accMs||rec.accAdjMs))rows.push({zh:'累積 '+accMin+' 分・同時 '+cnt.n+' 台'+hand,vi:'Tổng '+accMin+' phút · cùng '+cnt.n+' bàn'+handVi});
      return pack('idle',rows);
    }
    const on=remindOn(g,room);
    const lim=Core.limitMin(cfg(),cnt.n);
    const left=Core.remainMs(stay,at,lim);
    const tone=Core.tone(left,on);
    const elapsed=Core.roomElapsed(stay,at);
    const watch=clockOf(elapsed);
    let tail,tailVi;
    if(!on){tail='不提醒';tailVi='Không nhắc'}
    else if(tone==='due'){tail='請轉台';tailVi='Mời chuyển bàn'}
    else {const m=Math.ceil(left/60000);tail='剩 '+m+' 分';tailVi='còn '+m+' phút'}
    const ring=ringState(elapsed,lim*60000,false);
    return pack(tone,[
      {watch:true,lab:'本間',time:watch,zh:'本間 '+watch,vi:'Phòng '+watch,p:ring.p},
      {zh:'累積 '+accMin+' 分・同時 '+cnt.n+' 台'+hand+'・'+tail,vi:'Tổng '+accMin+' phút · cùng '+cnt.n+' bàn'+handVi+' · '+tailVi}
    ],{left:left,lim:lim,watch:watch,p:ring.p});
  }
  function clockOf(ms){
    const sec=Math.max(0,Math.floor((Number(ms)||0)/1000));
    const m=Math.floor(sec/60), s=sec%60;
    return (m<10?'0'+m:String(m))+':'+String(s).padStart(2,'0');
  }
  const AWAY_LAP_MS=10*60000;
  const RING_C=2*Math.PI*15;
  function ringState(elapsed,lapMs,multi){
    const ms=Math.max(0,Number(elapsed)||0);
    const lapLen=Math.max(1000,Number(lapMs)||AWAY_LAP_MS);
    if(!multi){
      const p=Math.max(0,Math.min(1,ms/lapLen));
      return {lap:1,p:p,full:p>=1};
    }
    const lap=Math.floor(ms/lapLen)+1;
    const p=(ms%lapLen)/lapLen;
    return {lap:lap,p:p,full:false};
  }
  function ringHTML(num,priv,st,kind){
    const p=Math.max(0,Math.min(1,st&&st.p||0));
    const off=(RING_C*(1-p)).toFixed(2);
    const k=kind==='away2'?'rot-ring-away2':kind==='away'?'rot-ring-away':'rot-ring-in';
    return '<span class="rot-ring '+k+'" style="--ring:'+off+'"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="rr-bg" cx="18" cy="18" r="15"></circle><circle class="rr-fg" cx="18" cy="18" r="15" stroke-dasharray="'+RING_C.toFixed(2)+'" stroke-dashoffset="'+off+'"></circle></svg><span class="rot-id'+(priv?' wpv':'')+'">'+esc(num)+'</span></span>';
  }
  function pushLog(rec,room,kind,deltaMin,reason,note){
    rec.log=rec.log||[];
    rec.log.unshift({t:now(),by:who(),byId:byId(),room:room||'',kind:kind,deltaMin:deltaMin==null?'':deltaMin,reason:String(reason||'').slice(0,80),note:String(note||'').slice(0,140)});
    if(rec.log.length>40)rec.log.length=40;
  }
  function finish(msg){
    if(msg&&typeof log==='function')log(msg);
    if(typeof save==='function')save();
    if(typeof render==='function')render();
  }
  function ensureHere(id){
    const g=G(id);
    if(!g){alert('名冊沒有這個號碼');return null}
    if(!sameBranch(g)){alert('這位小姐不在目前分店');return null}
    return g;
  }
  function start(g,room,inAt,why){
    const rec=girlRec(g,true);
    const prevStay=rec.stay?String(rec.stay.room):'';
    const prevAway=(!rec.stay&&rec.away&&rec.away.room)?String(rec.away.room):'';
    const prev=prevStay||prevAway;
    if(rec.stay)Core.stopStay(rec,inAt);
    Core.startStay(rec,room,inAt);
    rec.away=null;
    const bag=bagFor(branchOf(g),true);
    const note=prev&&prev!==String(room)?('從 '+prev+' 進 '+room+'，已從 '+prev+' 白板拿掉號碼。'+(why||'')):(why||'');
    if(prev&&prev!==String(room)){
      Core.relocatePin(bag.pins,prev,room,g.id);
      Core.dropCheck(rec,prev);
      rememberLeft(rec,prev);
    }else Core.relocatePin(bag.pins,'',room,g.id);
    pushLog(rec,room,'start',null,'',note);
    pushStep(rec,{kind:'in',room:room,at:inAt});
    finish(g.id+'號 進房計時 '+room+'（'+hm(inAt)+'，'+who()+'）只開始提醒，不改台數');
  }
  function stop(g,room,kind){
    const rec=girlRec(g,true);
    if(!rec.stay||String(rec.stay.room)!==String(room))return false;
    const seg=Core.stopStay(rec,now());
    rec.away={room:String(room),outAt:now()};
    const min=Math.floor(seg/60000);
    pushLog(rec,room,kind||'out',min,'','本段 '+min+' 分記入累積');
    pushStep(rec,{kind:'away',room:room,at:now()});
    finish(g.id+'號 出房 '+room+'，本段 '+min+' 分已記入累積（'+who()+'）。未改台數、未改帳單');
    return true;
  }
  function tap(room,id){
    if(!guard('轉台計時'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,true);
    if(rec.stay&&String(rec.stay.room)===room){stop(g,room,'out');return}
    if(rec.stay&&String(rec.stay.room)!==room){
      if(!confirm(id+'號 正在 '+rec.stay.room+' 計時。轉到 '+room+'？\nSố '+id+' đang tính ở '+rec.stay.room+'. Chuyển sang '+room+'?'))return;
      move(rec.stay.room,id,room);return;
    }
    start(g,room,now(),'放上磁鐵並打勾');
  }
  function out(room,id){
    if(!guard('出房'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    if(!stop(g,room,'out'))alert('這間目前沒有在計時\nPhòng này hiện không tính giờ');
    else if(document.getElementById('rotRoundMark'))openRound(room,id);
    else if(document.getElementById('rotAdjMark'))openAdj(room,id);
  }
  function move(from,id,to){
    if(!guard('轉到'))return;
    from=aq(from);to=aq(to);id=aq(id);
    if(!to||to===from)return;
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,true);
    let segMin=0;
    if(rec.stay)segMin=Math.floor(Core.stopStay(rec,now())/60000);
    rec.away=null;
    Core.startStay(rec,to,now());
    const bag=bagFor(branchOf(g),true);
    Core.relocatePin(bag.pins,from,to,id);
    Core.dropCheck(rec,from);
    rememberLeft(rec,from);
    pushStep(rec,{kind:'in',room:to,at:now()});
    pushLog(rec,to,'move',null,'',(from||'')+'→'+to+'，上一段 '+segMin+' 分記入累積，已從 '+(from||'')+' 白板拿掉號碼');
    if(typeof pageClose==='function'&&document.getElementById('rotMoveMark'))pageClose();
    finish(id+'號 轉到 '+to+'，這間從現在重新計時（'+who()+'）。未改台數、未改帳單');
  }
  function sessionMin(){return (typeof C==='function'&&C().sessionMin)||0}
  function roomMap(){
    const o={};
    Object.keys(S.rooms||{}).forEach(function(r){
      const x=S.rooms[r];
      if(x)o[r]={start:x.start,end:x.end,bans:x.bans,banStart:x.banStart};
    });
    return o;
  }
  function pushStep(rec,step){
    rec.steps=Core.appendStep(rec.steps||[],step,roomMap(),step.at,sessionMin());
  }
  function whyVi(why){
    if(why==='時間到')return 'hết giờ';
    if(why==='買單')return 'tính tiền';
    if(why==='續番')return 'nối bàn';
    return '';
  }
  function openRound(room,id){
    if(!guard('轉台計時'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,false)||{};
    const at=now();
    const view=Core.roundView(rec.steps||[],rec.stay,rec.away,roomMap(),at,sessionMin());
    const nm=(typeof gNick==='function'?gNick(g):'');
    const head=view.open
      ?'<p class=rot-round-count>這一番轉了 <b>'+view.count+'</b> 次<span class=vi>Bàn này đã chuyển '+view.count+' lượt</span></p>'
        +(view.chain?'<p class=rot-round-chain>'+esc(view.chain)+'</p><p class=vi>Thứ tự phòng</p>':'')
      :(view.cleared
        ?'<p class=rot-round-count>這一番已結束（'+esc(view.why)+'），轉台順序已清掉。<span class=vi>Bàn này đã kết thúc ('+esc(whyVi(view.why))+'), thứ tự chuyển đã xóa.</span></p><p>下一番重新算。<span class=vi>Bàn sau tính lại từ đầu.</span></p>'
        :'<p class=rot-round-count>這一番還沒有轉台紀錄。<span class=vi>Bàn này chưa có lượt chuyển.</span></p>');
    const rows=(view.rows||[]).map(function(row){
      const clock=clockOf(row.ms);
      if(row.kind==='away')return '<div class=rot-round-row><b>離房 '+esc(clock)+(row.live?'（進行中）':'')+'</b><span class=vi>Rời phòng '+esc(clock)+(row.live?' (đang tính)':'')+'</span></div>';
      return '<div class=rot-round-row><b>'+esc(row.room)+' 待了 '+esc(clock)+(row.live?'（進行中）':'')+'</b><span class=vi>Phòng '+esc(row.room)+' ở '+esc(clock)+(row.live?' (đang tính)':'')+'</span></div>';
    }).join('');
    const canOut=Core.leaveOk(rec.stay,room);
    const outBtn=canOut
      ?'<p><button type=button class=rot-out-btn onclick="Rot.out(\''+room+'\',\''+id+'\')">出房<span class=vi>Ra phòng</span></button></p>'
      :'<p class=rot-round-note>目前不在這間計時，不能出房。<span class=vi>Hiện không tính ở phòng này, không thể ra phòng.</span></p>';
    const html='<div id=rotRoundMark class=rot-round><p class=rot-round-who>'+esc(id)+' '+esc(nm)+'</p>'+head+rows+outBtn+'</div>';
    const refreshing=!!document.getElementById('rotRoundMark');
    pageOpen(html,{title:id+' 轉台順序',vi:'Thứ tự chuyển bàn',replace:refreshing,reopen:function(){openRound(room,id)}});
  }
  function rememberLeft(rec,room){
    if(!rec||!room)return;
    rec.boardLeft=rec.boardLeft||[];
    const k=String(room);
    if(!rec.boardLeft.map(String).includes(k))rec.boardLeft.push(k);
    if(rec.boardLeft.length>20)rec.boardLeft.splice(0,rec.boardLeft.length-20);
  }
  function pin(room,id){
    if(!guard('加上號碼'))return;
    room=aq(room);id=aq(id);
    const typed=(document.getElementById('rotNew')||{}).value;
    if(!id&&typed)id=aq(typed);
    const g=ensureHere(id); if(!g)return;
    const bag=bagFor(branchOf(g),true);
    bag.pins[room]=bag.pins[room]||[];
    if(!bag.pins[room].map(String).includes(id))bag.pins[room].push(id);
    girlRec(g,true);
    if(typeof pageClose==='function')pageClose();
    finish(room+' 白板寫上 '+id+'號（尚未進房，不計台）');
  }
  function erase(room,id){
    if(!guard('從這格拿掉'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,true);
    if(rec.stay&&String(rec.stay.room)===room)Core.stopStay(rec,now());
    if(rec.checks)delete rec.checks[room];
    const bag=bagFor(branchOf(g),true);
    bag.pins[room]=(bag.pins[room]||[]).filter(x=>String(x)!==id);
    pushLog(rec,room,'erase',null,'','清掉這格的勾與磁鐵');
    finish(room+' 拿掉 '+id+'號的勾與磁鐵（'+who()+'）。人若仍在系統這間，號碼會留著；未改台數、未改帳單');
    openAdj(room,id);
  }
  function reason(){const el=document.getElementById('rotWhy');return el?String(el.value||'').trim().slice(0,80):''}
  function needStay(g,room){
    const rec=girlRec(g,false);
    if(!rec||!rec.stay||String(rec.stay.room)!==String(room)){alert('請先在這間放上磁鐵，開始計時');return null}
    return rec;
  }
  function applyDelta(room,id,target,min){
    if(!guard('更動轉台時間'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,true);
    const m=Math.round(Number(min)||0);
    if(!m){alert('請填分鐘，負數代表減少');return}
    const why=reason();
    if(target==='acc'){
      const d=Core.addAccAdj(rec,m*60000);
      pushLog(rec,room,'acc',Math.round(d/60000),why,'只改累積顯示');
      finish(id+'號 累積 '+(d>0?'+':'')+Math.round(d/60000)+' 分'+(why?'（'+why+'）':'')+'（'+who()+'）。不影響轉台提醒，未改帳單');
    }else if(target==='remind'){
      const st=needStay(g,room); if(!st)return;
      Core.addRemindAdj(st.stay,m*60000);
      pushLog(st,room,'remind',m,why,'只改這一位的提醒長度');
      finish(id+'號 提醒時間 '+(m>0?'延長 ':'縮短 ')+Math.abs(m)+' 分'+(why?'（'+why+'）':'')+'（'+who()+'）。仍從原本進房時間算，未改台數');
    }else{
      const st=needStay(g,room); if(!st)return;
      const d=Core.addRoomAdj(st.stay,m*60000,now());
      if(d)st.stay.beeped=false;
      pushLog(st,room,'room',Math.round(d/60000),why,'只改本間計時');
      finish(id+'號 本間 '+(d>0?'+':'')+Math.round(d/60000)+' 分'+(why?'（'+why+'）':'')+'（'+who()+'）。未改台數、未改帳單');
    }
    openAdj(room,id);
  }
  function setEntry(room,id){
    if(!guard('改進房時間'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=needStay(g,room); if(!rec)return;
    const v=(document.getElementById('rotIn')||{}).value||'';
    const p=(typeof parseHm==='function')?parseHm(v):null;
    if(!p){alert('請填進房時間，例如 21:30');return}
    const day=dayId();
    const ts=(typeof dayTs==='function')?dayTs(day,p[0],p[1]):now();
    if(ts>now()+60000){alert('進房時間不能晚於現在');return}
    const prev=rec.stay.inAt;
    rec.stay.inAt=ts;
    if(rec.steps){
      for(let i=rec.steps.length-1;i>=0;i--){
        if(rec.steps[i].kind==='in'&&String(rec.steps[i].room)===String(room)){rec.steps[i].at=ts;break}
      }
    }
    rec.stay.roomAdjMs=0;
    rec.stay.beeped=false;
    pushLog(rec,room,'inAt',null,reason(),hm(prev)+'→'+hm(ts));
    finish(id+'號 '+room+' 進房時間改為 '+hm(ts)+'（'+who()+'）。提醒仍從這個時間算，未改台數、未改帳單');
    openAdj(room,id);
  }
  function setTables(room,id,n){
    if(!guard('同時台數'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,true);
    if(n==null||n==='auto'){rec.manualN=null;pushLog(rec,room,'tables',null,reason(),'改回自動');finish(id+'號 同時台數改回自動（'+who()+'）')}
    else {
      const v=Math.round(Number(n));
      if(!(v>=1&&v<=12)){alert('請填 1 到 12');return}
      rec.manualN=v;
      if(rec.stay)rec.stay.beeped=false;
      pushLog(rec,room,'tables',v,reason(),'手改同時台數，不改實際點檯');
      finish(id+'號 同時台數手改為 '+v+'（'+who()+'）。不改系統點檯、不改台數與帳單');
    }
    openAdj(room,id);
  }
  function setTablesInput(room,id){
    const v=(document.getElementById('rotN')||{}).value;
    setTables(room,id,v);
  }
  const KIND={start:'進房',out:'出房',move:'轉到',inAt:'改進房時間',room:'本間分鐘',acc:'累積分鐘',remind:'提醒分鐘',tables:'同時台數',erase:'清掉勾與磁鐵'};
  function histHtml(rec){
    const rows=(rec&&rec.log)||[];
    if(!rows.length)return '';
    return '<h3>更動紀錄<span class=vi>Nhật ký sửa</span></h3><ul class=rot-log>'+rows.map(function(a){
      const d=a.deltaMin===''||a.deltaMin==null?'':((a.deltaMin>0?'+':'')+a.deltaMin+' 分');
      return '<li>'+esc(hm(a.t))+' '+esc(KIND[a.kind]||a.kind)+' '+esc(d)+' '+esc(a.note||'')+(a.reason?'（'+esc(a.reason)+'）':'')+'・'+esc(a.by||'')+'</li>';
    }).join('')+'</ul>';
  }
  function openAdj(room,id){
    if(!guard('更動轉台時間'))return;
    room=aq(room);id=aq(id);
    const g=ensureHere(id); if(!g)return;
    const rec=girlRec(g,false)||{accMs:0,accAdjMs:0,manualN:null,checks:{},stay:null,log:[]};
    const at=now();
    const v=viewOf(g,room,at);
    const stay=rec.stay&&String(rec.stay.room)===room?rec.stay:null;
    const cnt=countOf(g);
    const priv=isPriv(g,room);
    const rot=priv?(remindOn(g,room)?'可轉':'不轉'):'';
    const nm=(typeof gNick==='function'?gNick(g):'');
    const refreshing=!!document.getElementById('rotAdjMark');
    const sum=(v.rows||[{zh:v.zh,vi:v.vi}]).map(function(row){
      return '<div style="margin-top:4px;font-size:17px;font-weight:800;line-height:1.25">'+esc(row.zh)+'<span style="display:block;font-size:12px;font-weight:500;opacity:1;line-height:1.2">'+esc(row.vi)+'</span></div>';
    }).join('');
    const html='<div id=rotAdjMark class=rot-form>'
      +'<div class="rot-now rot-'+v.tone+'"><b style="font-size:18px">'+esc(id)+' '+esc(nm)+' · '+esc(room)+(rot?' · '+esc(rot):'')+'</b>'+sum+'</div>'
      +'<p class=hint>只改提醒計時。不改台數，也不改已存帳單。<span class=vi>Chỉ sửa giờ nhắc. Không đổi số bàn, không đổi hóa đơn đã lưu.</span></p>'
      +(stay?'<p><label>進房時間（24 小時制，例如 17:31）<span class=vi>Giờ vào phòng (24 giờ, ví dụ 17:31)</span><br><input id=rotIn type=text inputmode=numeric value="'+esc(hm(stay.inAt))+'" placeholder="17:31" autocomplete=off style="min-height:48px;font-size:22px;width:7em"></label> <button type=button onclick="Rot.setEntry(\''+room+'\',\''+id+'\')">'+bi('改為這個時間','Đổi sang giờ này')+'</button></p>':'<p>還沒在這間計時。請先按號碼放上磁鐵。<span class=vi>Chưa tính giờ ở phòng này. Hãy bấm số để đặt nam châm.</span></p>')
      +'<p><label>原因（選填）<span class=vi>Lý do (không bắt buộc)</span><br><input id=rotWhy maxlength=80 style="width:100%;min-height:44px;font-size:16px"></label></p>'
      +'<p><b>本間分鐘</b><span class=vi>Phút phòng này</span><br>'
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'room\',5)">+5</button> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'room\',-5)">−5</button></p>'
      +'<p><b>累積分鐘（只顯示，不影響提醒）</b><span class=vi>Phút tổng (chỉ hiện, không đổi nhắc)</span><br>'
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'acc\',5)">+5</button> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'acc\',-5)">−5</button></p>'
      +'<p><label>自填分鐘（負數＝減少）<span class=vi>Tự điền phút (số âm = bớt)</span><br><input id=rotMin type=number inputmode=numeric value="5" style="width:6em;min-height:48px;font-size:20px"></label> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'room\',rotMin.value)">'+bi('改本間','Sửa phòng này')+'</button> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'acc\',rotMin.value)">'+bi('改累積','Sửa tổng')+'</button></p>'
      +'<p><b>這一位的提醒時間</b><span class=vi>Giờ nhắc của cô này</span><br>'
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'remind\',5)">'+bi('延長 5 分','Thêm 5 phút')+'</button> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'remind\',-5)">'+bi('縮短 5 分','Bớt 5 phút')+'</button> '
      +'<button type=button onclick="Rot.applyDelta(\''+room+'\',\''+id+'\',\'remind\',rotMin.value)">'+bi('用自填分鐘','Dùng số tự điền')+'</button></p>'
      +'<p><b>同時台數</b> 現在 '+(cnt.manual?'手改 ':'自動 ')+cnt.n+'<span class=vi>Số bàn cùng lúc. Đang '+(cnt.manual?'sửa tay ':'tự tính ')+cnt.n+'</span><br>'
      +'<button type=button onclick="Rot.setTables(\''+room+'\',\''+id+'\',\'auto\')">'+bi('自動','Tự tính')+'</button> '
      +[1,2,3,4,5].map(function(n){return '<button type=button onclick="Rot.setTables(\''+room+'\',\''+id+'\','+n+')">'+n+'</button>'}).join(' ')
      +' <input id=rotN type=number min=1 max=12 value="'+(cnt.manual?cnt.n:'')+'" style="width:4em;min-height:48px;font-size:20px"> '
      +'<button type=button onclick="Rot.setTablesInput(\''+room+'\',\''+id+'\')">'+bi('手改','Sửa tay')+'</button></p>'
      +'<p><button type=button onclick="Rot.openRound(\''+room+'\',\''+id+'\')">'+bi('原包廂','Phòng gốc')+'</button> '
      +'<button type=button onclick="Rot.openMove(\''+room+'\',\''+id+'\')">'+bi('轉台','Chuyển bàn')+'</button> '
      +'<button type=button class=s onclick="Rot.erase(\''+room+'\',\''+id+'\')">'+bi('清掉勾與磁鐵','Xóa dấu và nam châm')+'</button></p>'
      +(window.Xfer?'<p><button type=button class=s onclick="Xfer.adj(\''+room+'\')">'+bi('包廂節時間（原本的時間調整）','Giờ tiết phòng (chỉnh giờ cũ)')+'</button></p>':'')
      +histHtml(rec)
      +'</div>';
    pageOpen(html,{title:room+'・'+id+' 更動時間',vi:'Sửa giờ chuyển bàn',replace:refreshing,reopen:function(){openAdj(room,id)}});
  }
  function openMove(room,id){
    if(!guard('轉到'))return;
    room=aq(room);id=aq(id);
    const rooms=(typeof roomList==='function'?roomList():[]).filter(function(r){return aq(r)!==room});
    const html='<div id=rotMoveMark><p>'+esc(id)+'號 轉到哪一間？新的一間從現在重新計時。<span class=vi>Chuyển sang phòng nào? Phòng mới tính lại từ bây giờ.</span></p>'
      +'<p class=hint>不會自動派檯，也不改台數與帳單。<span class=vi>Không tự xếp bàn, không đổi số bàn hay hóa đơn.</span></p>'
      +'<div class=rot-rooms>'+rooms.map(function(r){return '<button type=button onclick="Rot.move(\''+room+'\',\''+id+'\',\''+aq(r)+'\')">'+esc(r)+'</button>'}).join('')+'</div></div>';
    pageOpen(html,{title:'轉到包廂',vi:'Chuyển sang phòng'});
  }
  function openAdd(room){
    if(!guard('加上號碼'))return;
    room=aq(room);
    const here=(typeof girlsHere==='function'?girlsHere():[]).filter(function(g){return g&&g.on&&!g.gone});
    const html='<p>點號碼等於寫上這格。還沒進房，也不會計台。<span class=vi>Bấm số là ghi lên ô. Chưa vào phòng, không tính bàn.</span></p>'
      +'<p><input id=rotNew inputmode=numeric maxlength=3 placeholder="編號" style="font-size:28px;width:5em;min-height:48px"> <button type=button onclick="Rot.pin(\''+room+'\',\'\')">'+bi('加入','Thêm')+'</button></p>'
      +'<div class=rot-picks>'+here.map(function(g){return '<button type=button onclick="Rot.pin(\''+room+'\',\''+aq(g.id)+'\')">'+esc(g.id)+'<span class=vi>'+esc(typeof gNick==='function'?gNick(g):'')+'</span></button>'}).join('')+'</div>';
    pageOpen(html,{title:room+' 加上號碼',vi:'Thêm số'});
  }
  function openRoom(room){
    if(!guard('轉台計時'))return;
    room=aq(room);
    const ids=cellIds(room);
    const html='<p>點一位小姐更動她在這間的計時。<span class=vi>Bấm một cô để sửa giờ ở phòng này.</span></p>'
      +'<div class=rot-rooms>'+ids.map(function(id){const g=G(id);const nm=g&&typeof gNick==='function'?gNick(g):'';return '<button type=button onclick="Rot.openAdj(\''+room+'\',\''+aq(id)+'\')">'+esc(id)+'<span class=vi>'+esc(nm)+'</span></button>'}).join('')+'</div>'
      +(ids.length?'':'<p>這格還沒有號碼。<span class=vi>Ô này chưa có số.</span></p>')
      +'<p><button type=button onclick="Rot.openAdd(\''+room+'\')">'+bi('＋號碼','Thêm số')+'</button></p>';
    pageOpen(html,{title:room+' 轉台計時',vi:'Giờ chuyển bàn'});
  }
  function cellIds(r){
    const bid=currentBranch();
    const ids=[];
    const add=function(id){
      id=String(id||'');
      if(!id||ids.includes(id))return;
      const g=G(id,bid);
      if(!g)return;
      ids.push(String(g.id));
    };
    (S.girls||[]).forEach(function(g){
      if(branchOf(g)!==bid||String(g.room)!==String(r))return;
      const rec=girlRec(g,false);
      const stayRoom=rec&&rec.stay&&String(rec.stay.room);
      const left=rec&&rec.boardLeft&&rec.boardLeft.map(String).includes(String(r));
      if(stayRoom&&stayRoom!==String(r)&&left)return;
      add(g.id);
    });
    const bag=bagFor(bid,false);
    if(bag){
      (bag.pins[r]||[]).forEach(add);
      Object.entries(bag.girls||{}).forEach(function(ent){
        const rec=ent[1]||{};
        if(rec.stay&&String(rec.stay.room)===String(r))add(ent[0]);
        if(rec.checks&&rec.checks[r])add(ent[0]);
      });
    }
    return ids;
  }
  function numsHTML(r){
    const at=now();
    const edit=canEdit();
    const ids=cellIds(r);
    if(!ids.length)return '<div class=rot-empty>尚未寫號碼<span class=vi>Chưa ghi số</span></div>';
    return ids.map(function(id){
      const g=G(id); if(!g)return '';
      const rec=girlRec(g,false)||{};
      const stay=rec.stay&&String(rec.stay.room)===String(r);
      const checked=!!(stay||(rec.checks&&rec.checks[r]));
      const v=viewOf(g,r,at);
      const priv=isPriv(g,r);
      const canRot=priv&&remindOn(g,r);
      const flag=priv?(canRot?'<span class="rot-flag rot-can">可轉</span>':'<span class="rot-flag rot-no">不轉</span>'):'';
      const kind=v.away?(v.lap>1?'away2':'away'):'in';
      const num=v.away||stay?ringHTML(id,priv,{p:v.p||0},kind):'<span class="rot-id'+(priv?' wpv':'')+'">'+esc(id)+'</span>';
      const idHtml=(checked?'<span class=rot-tick>✓</span>':'')+num+(stay?'<i class=dot></i>':'')+flag;
      const hit=edit?'<button type=button class=rot-hit onclick="Rot.tap(\''+aq(r)+'\',\''+aq(id)+'\')">'+idHtml+'</button>':'<div class=rot-hit>'+idHtml+'</div>';
      const sub=(v.rows||[{zh:v.zh,vi:v.vi}]).map(function(row){
        if(row.watch)return '<div class=rot-watch><span class=rot-watch-lab>'+esc(row.lab)+'</span><b class=rot-watch-time>'+esc(row.time)+'</b>'+(row.lap>1?'<span class=rot-laps>第'+row.lap+'圈</span>':'')+'<span class=vi>'+esc(row.vi)+'</span></div>';
        return '<div class=rot-row><span class=rot-zh>'+esc(row.zh)+'</span><span class=vi>'+esc(row.vi)+'</span></div>';
      }).join('');
      const acts=edit&&stay?'<div class=rot-acts><button type=button onclick="Rot.openRound(\''+aq(r)+'\',\''+aq(id)+'\')">原包廂<span class=vi>Phòng gốc</span></button><button type=button onclick="Rot.openMove(\''+aq(r)+'\',\''+aq(id)+'\')">轉台<span class=vi>Chuyển bàn</span></button><button type=button class=rot-gear aria-label="更動時間" onclick="Rot.openAdj(\''+aq(r)+'\',\''+aq(id)+'\')"><span aria-hidden="true">⚙️</span></button></div>':'';
      return '<div class="wn rot-item rot-'+v.tone+'">'+hit+sub+acts+'</div>';
    }).join('');
  }
  function footHTML(r){
    if(!canEdit())return '';
    return '<div class=rot-foot><button type=button class=rot-add onclick="Rot.openAdd(\''+aq(r)+'\')">＋號碼<span class=vi>Thêm số</span></button></div>';
  }
  function replaceBalanced(html,openTag){
    const at=html.indexOf(openTag);
    if(at<0)return null;
    let i=at+openTag.length, depth=1;
    const re=/<div\b|<\/div>/g;
    re.lastIndex=i;
    let m;
    while((m=re.exec(html))){
      if(m[0]==='</div>')depth--; else depth++;
      if(depth===0)return {start:at, end:m.index+m[0].length};
    }
    return null;
  }
  function decorate(h,r){
    const inner=numsHTML(r);
    const hit=replaceBalanced(h,'<div class=wnums>');
    if(hit)h=h.slice(0,hit.start)+'<div class=wnums>'+inner+'</div>'+h.slice(hit.end);
    else h=h.replace(/<\/div>\s*$/,'<div class=wbody><div class=wnums>'+inner+'</div></div></div>');
    h=h.replace(/<\/div>\s*$/,footHTML(r)+'</div>');
    if(h.indexOf('data-room=')<0){
      h=h.replace(/<div class=wc/,'<div data-room="'+esc(aq(r))+'" class=wc');
      h=h.replace(/<div class="wc/,'<div data-room="'+esc(aq(r))+'" class="wc');
    }
    return h;
  }
  const wb0=window.wbCell;
  if(typeof wb0==='function'&&!wb0._rot){
    const wrapped=function(r){return decorate(wb0(r),r)};
    wrapped._rot=1;
    window.wbCell=wrapped;
  }
  function rotGirlBits(g,r,n){
    if(!g)return null;
    const v=viewOf(g,r,n);
    const edit=canEdit();
    let html='<div class="rot-mini rot-'+v.tone+'">'+esc(v.zh)+'<span class=vi>'+esc(v.vi)+'</span></div>';
    if(edit){
      const stay=girlRec(g,false)&&girlRec(g,false).stay&&String(girlRec(g,false).stay.room)===String(r);
      html+=stay?'<button type=button class=s onclick="event.stopPropagation();Rot.openAdj(\''+aq(r)+'\',\''+aq(g.id)+'\')">更動時間<span class=vi>Sửa giờ</span></button>'
        :'<button type=button class=s onclick="event.stopPropagation();Rot.tap(\''+aq(r)+'\',\''+aq(g.id)+'\')">進房計時<span class=vi>Bắt đầu tính</span></button>';
    }
    const cls=v.tone==='soon'?'rot-soon':v.tone==='due'?'rot-due':'';
    return {cls:cls,text:html};
  }
  window.rotGirlBits=rotGirlBits;
  const heard=new Set();
  function rotScan(){
    const bag=bagFor(currentBranch(),false);
    if(!bag)return;
    const at=now();
    let dirty=false;
    Object.entries(bag.girls||{}).forEach(function(ent){
      const rec=ent[1]; if(!rec||!rec.stay)return;
      const g=G(ent[0]); if(!g)return;
      const room=rec.stay.room;
      if(!remindOn(g,room))return;
      const cnt=countOf(g);
      const left=Core.remainMs(rec.stay,at,Core.limitMin(cfg(),cnt.n));
      const key=ent[0]+'|'+room+'|'+rec.stay.inAt;
      if(left<=0){
        if(!rec.stay.beeped&&!heard.has(key)){
          heard.add(key);
          if(typeof toast==='function')toast(ent[0]+'號 '+room+' 請轉台',true);
          if(typeof beep==='function')beep();
          if(canEdit()){
            rec.stay.beeped=true;
            if(typeof log==='function')log('轉台提醒：'+ent[0]+'號 在 '+room+' 請轉台（同時 '+cnt.n+' 台，只提醒不轉走）');
            dirty=true;
          }
        }
      }else if(rec.stay.beeped||heard.has(key)){
        heard.delete(key);
        if(rec.stay.beeped){rec.stay.beeped=false;if(canEdit())dirty=true}
      }
    });
    if(dirty&&typeof save==='function')save();
  }
  if(typeof tick==='function'&&!tick._rot){
    const t0=tick;
    const tw=function(){try{rotScan()}catch(e){console.warn(e)}return t0.apply(this,arguments)};
    tw._rot=1;window.tick=tw;
  }
  // 既有 setInterval 握住的是舊的 tick，不會走到上面的包裝，所以提醒掃描自己每秒跑。
  setInterval(function(){try{rotScan()}catch(e){console.warn(e)}},1000);
  if(typeof privTick==='function'&&!privTick._rot){
    const p0=privTick;
    const pw=function(n){
      try{
        (S.girls||[]).forEach(function(g){
          const p=g.priv; if(!p||p.visiting)return;
          const rec=girlRec(g,false);
          if(!rec||!rec.stay||String(rec.stay.room)!==String(p.room))return;
          if(!isPriv(g,p.room)||typeof roomRotates!=='function'||!roomRotates(p.room))return;
          const gap=((typeof C==='function'&&C().busyRotMin)||30)*60000;
          if(p.nextRot<=n+1000)p.nextRot=n+gap;
        });
      }catch(e){}
      return p0.apply(this,arguments);
    };
    pw._rot=1;window.privTick=pw;
  }
  function cfgBox(){
    const c=cfg();
    const can=canCfg();
    const card=function(n,lab,vi){
      return '<div style="background:#12315f;border-radius:10px;padding:10px 8px">'
        +'<div style="font-size:32px;font-weight:800;color:#ffe566;line-height:1.05">'+n+' <span style="font-size:16px;font-weight:800;color:#ffffff">分鐘</span></div>'
        +'<div style="margin-top:4px;font-size:16px;font-weight:800;color:#ffffff">'+lab+'</div>'
        +'<div style="margin-top:1px;font-size:12px;font-weight:600;color:#d6e8ff">'+vi+'</div>'
        +'</div>';
    };
    return '<div id=rotCfgBox style="background:#0d2244;color:#ffffff;border:2px solid #8eb6ff;border-radius:12px;padding:12px;margin:0 0 12px">'
      +'<div style="font-size:18px;font-weight:800;color:#ffffff">轉台提醒</div>'
      +'<div style="font-size:12px;color:#d6e8ff;margin-bottom:6px">Phút nhắc chuyển bàn</div>'
      +'<p style="color:#ffffff;font-size:15px;line-height:1.4;margin:6px 0">每個數字是提醒的分鐘。到點只顯示「請轉台」，不會把人轉走。</p>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
      +card(c.m1,'同時 1 台','1 bàn · phút')
      +card(c.m2,'同時 2 台','2 bàn · phút')
      +card(c.m3,'同時 3 台','3 bàn · phút')
      +card(c.m4,'4 台以上','Từ 4 bàn · phút')
      +'</div>'
      +(can?'<p style="margin:10px 0 0"><button type=button onclick="Rot.openCfg()" style="background:#2f6fed;color:#ffffff;min-height:44px;padding:8px 14px">修改提醒分鐘<span class=vi style="color:#d6e8ff">Sửa phút nhắc</span></button></p>':'<p style="color:#ffffff;margin:8px 0 0">店長以上可改。<span style="display:block;color:#d6e8ff;font-size:12px">Từ quản lý cửa hàng trở lên mới sửa được.</span></p>')
      +'</div>';
  }
  function injectCfg(){
    const f=document.getElementById('dform');
    if(!f||f.querySelector('#rotCfgBox'))return;
    const d=document.createElement('div');
    d.innerHTML=cfgBox();
    f.insertBefore(d.firstChild,f.firstChild);
  }
  if(typeof openSettings==='function'&&!openSettings._rot){
    const os=openSettings;
    const ow=function(){const ret=os.apply(this,arguments);try{injectCfg()}catch(e){}return ret};
    ow._rot=1;window.openSettings=ow;
  }
  function openCfg(){
    const c=cfg();
    const can=canCfg();
    if(!can){guardCfg();return}
    const field=function(id,lab,vi,val){
      return '<label>'+lab+'<span class=vi>'+vi+'</span><br><input id='+id+' type=number min=1 max=180 inputmode=numeric value="'+val+'" '+(can?'':'disabled')+' style="min-height:48px;font-size:22px;width:6em"></label>';
    };
    const html='<div class=rot-form><p>到點只提醒，不會自動轉台或派檯。每檯時間（原本的設定）仍留著，給其他功能用。<span class=vi>Đến giờ chỉ nhắc, không tự chuyển bàn. Mục phút mỗi bàn cũ vẫn giữ cho việc khác.</span></p>'
      +field('rr1','同時 1 台（分）','1 bàn (phút)',c.m1)
      +field('rr2','同時 2 台（分）','2 bàn (phút)',c.m2)
      +field('rr3','同時 3 台（分）','3 bàn (phút)',c.m3)
      +field('rr4','4 台以上（分）','Từ 4 bàn (phút)',c.m4)
      +(can?'<p><button type=button onclick="Rot.saveCfg()">儲存<span class=vi>Lưu</span></button></p>':'')
      +'</div>';
    pageOpen(html,{title:'轉台提醒分鐘',vi:'Phút nhắc chuyển bàn',reopen:openCfg});
  }
  function saveCfg(){
    if(!guardCfg())return;
    const pick=function(id,fb){const v=Math.round(Number((document.getElementById(id)||{}).value));return (v>=1&&v<=180)?v:fb};
    const prev=cfg();
    const next={m1:pick('rr1',prev.m1),m2:pick('rr2',prev.m2),m3:pick('rr3',prev.m3),m4:pick('rr4',prev.m4)};
    S.rotRemind=next;
    if(typeof log==='function')log('轉台提醒分鐘：1台 '+next.m1+'、2台 '+next.m2+'、3台 '+next.m3+'、4台以上 '+next.m4+'（'+who()+'）');
    if(typeof save==='function')save();
    const box=document.getElementById('rotCfgBox');
    if(box)box.outerHTML=cfgBox();
    if(typeof pageClose==='function')pageClose();
    if(typeof render==='function')render();
  }
  function hookXfer(){
    if(!window.Xfer||!Xfer.adj||Xfer.adj._rot)return;
    const orig=Xfer.adj;
    const wrapped=function(r){
      const ret=orig.apply(this,arguments);
      const f=document.getElementById('dform');
      if(f&&!document.getElementById('rotFromAdj')){
        const p=document.createElement('p');
        p.id='rotFromAdj';
        p.innerHTML='<button type=button onclick="Rot.openRoom(\''+aq(r)+'\')">轉台計時（本間／累積）<span class=vi>Giờ chuyển bàn (phòng này / tổng)</span></button><span class=hint style="display:block;color:#aaa;font-size:13px">上面仍是原本的節時間。轉台提醒不改台數，也不改已存帳單。</span>';
        f.insertBefore(p,f.firstChild);
      }
      return ret;
    };
    wrapped._rot=1;Xfer.adj=wrapped;
  }
  hookXfer();
  const css=document.createElement('style');
  css.textContent=`
.wb5{max-width:100%;min-width:0}
.wb5 .wc{max-width:100%;min-width:0;overflow:visible;box-sizing:border-box}
.wb5 .wbody{align-items:flex-start;flex-wrap:wrap !important;min-width:0;max-width:100%}
.wb5 .wnums{display:flex !important;flex-direction:column !important;grid-template-columns:none !important;gap:6px;min-width:0;flex:1 1 100% !important;width:100% !important;max-width:100%}
.wb5 .wt{flex:1 1 auto;text-align:right}
.wb5 .rot-id.wpv{text-decoration:underline !important;text-decoration-thickness:3px !important;text-underline-offset:4px !important}
.wb5 .wn.rot-item{display:flex !important;flex-direction:column !important;align-items:stretch !important;justify-content:flex-start !important;gap:2px;width:100% !important;max-width:100% !important;min-width:0 !important;font-size:16px;line-height:1.2;text-align:left;border-radius:8px;padding:4px 6px;box-sizing:border-box;writing-mode:horizontal-tb !important}
.wb5 button.rot-hit,#board .wb5 button.rot-hit,.wb5 .rot-hit{display:flex !important;flex-direction:row !important;flex-wrap:nowrap !important;align-items:center !important;justify-content:flex-start !important;gap:6px;width:100% !important;max-width:100% !important;min-width:0 !important;min-height:32px !important;height:auto !important;padding:0 !important;background:transparent;color:#14327a;border:0;box-shadow:none;text-align:left !important;writing-mode:horizontal-tb !important;white-space:nowrap !important}
.wb5 .rot-row{display:block;width:100%;min-width:0;line-height:1.15}
.wb5 .rot-watch{display:flex !important;flex-direction:row !important;flex-wrap:wrap;align-items:baseline;gap:6px;width:100%;min-width:0}
.wb5 .rot-watch-lab{font-size:15px;font-weight:800;line-height:1}
.wb5 .rot-watch-time{font-size:28px;font-weight:900;letter-spacing:.5px;line-height:1;font-variant-numeric:tabular-nums}
.wb5 .rot-watch .vi{flex-basis:100%;margin:0 !important;font-size:12px !important;line-height:1.1 !important;opacity:1 !important}
.wb5 .rot-laps{font-size:12px;font-weight:800;color:#e07a12;white-space:nowrap}
.wb5 .rot-zh{display:block;width:100%;font-size:16px;font-weight:800;line-height:1.25;white-space:normal;word-break:normal;writing-mode:horizontal-tb}
.wb5 .rot-row .vi{display:block !important;width:100%;margin:0 !important;font-size:12px !important;line-height:1.15 !important;font-weight:500;opacity:1 !important;white-space:normal;word-break:normal}
.wb5 .rot-id{font-size:22px;font-weight:900;letter-spacing:.5px;line-height:1}
.wb5 .rot-ring{position:relative;width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
.wb5 .rot-ring svg{position:absolute;inset:0;width:44px;height:44px;transform:rotate(-90deg)}
.wb5 .rr-bg{fill:none;stroke:#d5dbe3;stroke-width:3}
.wb5 .rr-fg{fill:none;stroke:#1d4ed8;stroke-width:3.5;stroke-linecap:round}
.wb5 .rot-ring-away .rr-fg{stroke:#0e8f78}
.wb5 .rot-ring-away2 .rr-fg{stroke:#e07a12}
.wb5 .rot-ring .rot-id{position:relative;font-size:15px}
.wb5 .rot-away{background:#f3fbf8;color:#0b3d34}
.wb5 .rot-away .rot-zh,.wb5 .rot-away .rot-watch-lab,.wb5 .rot-away .rot-watch-time,.wb5 .rot-away .vi{color:#0b3d34 !important}
.wb5 .rot-tick{font-size:22px;font-weight:900}
.wb5 .rot-flag{display:inline-flex !important;flex-direction:column !important;align-items:center !important;flex:0 0 auto;margin-left:4px;font-size:13px;font-weight:800;border-radius:6px;padding:2px 6px;line-height:1.2;white-space:nowrap}
.wb5 .rot-can{color:#14327a;border:2px solid #14327a;background:#e7f0ff}
.wb5 .rot-no{color:#333;border:2px solid #888;background:#f3f3f3}
.wb5 .rot-soon{background:#ffe56a;color:#3d2e00}
.wb5 .rot-soon .rot-hit,.wb5 .rot-soon .rot-id,.wb5 .rot-soon .rot-tick,.wb5 .rot-soon .rot-zh,.wb5 .rot-soon .rot-row .vi,.wb5 .rot-soon .rot-watch-lab,.wb5 .rot-soon .rot-watch-time,.wb5 .rot-soon .rot-watch .vi{color:#3d2e00 !important;background:transparent}
.wb5 .rot-due{background:#c62828;color:#fff}
.wb5 .rot-due .rot-hit,.wb5 .rot-due .rot-id,.wb5 .rot-due .rot-tick,.wb5 .rot-due .rot-zh,.wb5 .rot-due .rot-row .vi,.wb5 .rot-due .rot-watch-lab,.wb5 .rot-due .rot-watch-time,.wb5 .rot-due .rot-watch .vi{color:#fff !important;background:transparent}
.wb5 .rot-due .rot-can{background:#fff;color:#14327a}
.wb5 .rot-due .rr-fg{stroke:#ffe566}
.wb5 .rot-due .rr-bg{stroke:rgba(255,255,255,.35)}
.wb5 .rot-soon .rr-fg{stroke:#b45309}
.wb5 .rot-soon .rr-bg{stroke:rgba(61,46,0,.25)}
.wb5 .rot-acts{display:flex !important;flex-direction:row !important;flex-wrap:nowrap !important;align-items:stretch !important;gap:6px;width:100% !important;margin-top:4px}
.wb5 .rot-acts button,#board .wb5 .rot-acts button{flex:1 1 0 !important;min-width:0 !important;width:auto !important;min-height:40px !important;height:auto !important;padding:4px 2px !important;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;background:#14327a;color:#fff !important;font-size:16px !important;line-height:1.05 !important;white-space:nowrap !important;writing-mode:horizontal-tb !important;overflow:hidden}
.wb5 .rot-acts button .vi{display:block !important;margin:0 !important;font-size:11px !important;line-height:1.1 !important;font-weight:500;color:#dce8ff !important;opacity:1 !important;white-space:normal !important;text-align:center;overflow-wrap:normal}
.wb5 .rot-acts button.rot-gear{font-size:22px !important;line-height:1 !important}
.wb5 .rot-foot{margin-top:8px}
.wb5 .rot-add,#board .wb5 .rot-add{min-height:44px;min-width:96px;background:#fff;color:#14327a;border:2px solid #14327a}
.rot-round{color:#142033}
.rot-round-who{font-size:22px;font-weight:900;margin:8px 0;color:#142033}
.rot-round-count{font-size:20px;font-weight:800;line-height:1.35;color:#142033}
.rot-round-count b{color:#8a4b08;font-size:32px}
.rot-round-count .vi,.rot-round-note .vi,.rot-round>.vi{display:block;color:#1d4e89;font-size:14px;font-weight:600;margin-top:2px}
.rot-round-chain{font-size:28px;font-weight:900;color:#14327a;line-height:1.3;margin:8px 0 0}
.rot-round-row{margin:10px 0;padding:8px 10px;background:#0d2244;border-radius:8px}
.rot-round-row b{display:block;font-size:20px;color:#fff}
.rot-round-row .vi{display:block;color:#d6e8ff;font-size:14px;font-weight:600;margin-top:2px}
.rot-round-note{font-size:16px;color:#142033}
.rot-out-btn{min-height:52px;min-width:120px;font-size:20px;background:#14327a;color:#fff}
.rot-out-btn .vi{display:block;font-size:13px;font-weight:600;color:#fff;background:transparent}
@media (max-width:640px){
  .wb5,#board .wb5{grid-template-columns:minmax(0,1fr) !important}
  #board .wc{min-height:0}
}
.g.rot-soon{background:#f0c84a;color:#2b2100}
.g.rot-due{background:#b42323;color:#fff}
.rot-mini{font-size:13px;font-weight:700;line-height:1.35;margin-top:2px}
.rot-cfg{background:#1a2744;border:1px solid #8eb0e8;border-radius:12px;padding:12px;margin:0 0 12px;color:#f5f8ff !important}
.rot-cfg p,.rot-cfg b,.rot-cfg span,.rot-cfg .vi,.rot-cfg .hint{color:#f5f8ff !important}
.rot-mins{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}
.rot-mins div{background:#2c4578;border-radius:10px;padding:8px;color:#fff !important}
.rot-mins b{display:block;font-size:32px;color:#fff !important;font-weight:800}
.rot-mins span,.rot-mins .vi{color:#eef3ff !important}
.rot-form button{min-height:48px;margin:4px 4px 4px 0}
.rot-rooms,.rot-picks{display:flex;flex-wrap:wrap;gap:8px}
.rot-rooms button,.rot-picks button{min-width:76px;min-height:52px;font-size:18px}
.rot-log{padding-left:1.2em;font-size:14px}
.rot-now{padding:12px;border-radius:10px;background:#1a2744;color:#f5f8ff !important}
.rot-now,.rot-now b,.rot-now span,.rot-now .vi{color:#f5f8ff !important}
.rot-now.rot-soon,.rot-now.rot-soon b,.rot-now.rot-soon span,.rot-now.rot-soon .vi{background:#ffe56a;color:#3d2e00 !important}
.rot-now.rot-due,.rot-now.rot-due b,.rot-now.rot-due span,.rot-now.rot-due .vi{background:#c62828;color:#fff !important}
.rot-form .hint{color:#245;font-size:13px}
.rot-cfg .hint{color:#d5e4ff !important;font-size:13px}
`;
  document.head.appendChild(css);
  window.Rot={tap:tap,out:out,move:move,pin:pin,erase:erase,openAdj:openAdj,openMove:openMove,openAdd:openAdd,openRoom:openRoom,openRound:openRound,openCfg:openCfg,saveCfg:saveCfg,applyDelta:applyDelta,setEntry:setEntry,setTables:setTables,setTablesInput:setTablesInput,view:viewOf,count:countOf};
  if(typeof render==='function')render();
})();
