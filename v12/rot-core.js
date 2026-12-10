// v12.38 轉台提醒純計算（無畫面、不碰帳單與台數）
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(typeof root!=='undefined')root.RotCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const DEF={m1:25,m2:20,m3:15,m4:15};
  function normCfg(cfg){
    const o={};
    ['m1','m2','m3','m4'].forEach(function(k){
      let v=Math.round(Number(cfg&&cfg[k]));
      if(!Number.isFinite(v)||v<1||v>180)v=DEF[k];
      o[k]=v;
    });
    return o;
  }
  function limitMin(cfg,n){
    const c=normCfg(cfg);
    const k=Math.max(1,Math.round(Number(n))||1);
    if(k<=1)return c.m1;
    if(k===2)return c.m2;
    if(k===3)return c.m3;
    return c.m4;
  }
  function hasIn(stay){return !!(stay&&stay.inAt!=null&&stay.inAt!=='')}
  function roomElapsed(stay,now){
    if(!hasIn(stay))return 0;
    return Math.max(0,(Number(now)||0)-Number(stay.inAt)+(stay.roomAdjMs||0));
  }
  function dueAt(stay,limit){
    if(!hasIn(stay))return 0;
    return Number(stay.inAt)-(stay.roomAdjMs||0)+(Number(limit)||0)*60000+(stay.remindAdjMs||0);
  }
  function remainMs(stay,now,limit){
    return dueAt(stay,limit)-(Number(now)||0);
  }
  // off＝不發轉台提醒；soon＝剩 3 分鐘內；due＝時間到
  function tone(remain,enabled){
    if(!enabled)return 'off';
    if(remain<=0)return 'due';
    if(remain<=3*60000)return 'soon';
    return 'ok';
  }
  function totalAccMs(rec,now){
    if(!rec)return 0;
    const closed=Math.max(0,(rec.accMs||0)+(rec.accAdjMs||0));
    const open=rec.stay?roomElapsed(rec.stay,now):0;
    return closed+open;
  }
  function addRoomAdj(stay,deltaMs,now){
    if(!stay)return 0;
    const cur=roomElapsed(stay,now);
    let d=Math.round(Number(deltaMs)||0);
    if(cur+d<0)d=-cur;
    stay.roomAdjMs=(stay.roomAdjMs||0)+d;
    return d;
  }
  function addAccAdj(rec,deltaMs){
    if(!rec)return 0;
    const closed=(rec.accMs||0)+(rec.accAdjMs||0);
    let d=Math.round(Number(deltaMs)||0);
    if(closed+d<0)d=-closed;
    rec.accAdjMs=(rec.accAdjMs||0)+d;
    return d;
  }
  function addRemindAdj(stay,deltaMs){
    if(!stay)return 0;
    const d=Math.round(Number(deltaMs)||0);
    stay.remindAdjMs=(stay.remindAdjMs||0)+d;
    if(d)stay.beeped=false;
    return d;
  }
  function stopStay(rec,now){
    if(!rec||!rec.stay)return 0;
    const seg=roomElapsed(rec.stay,now);
    rec.accMs=(rec.accMs||0)+seg;
    rec.stay=null;
    return seg;
  }
  function startStay(rec,room,inAt){
    rec.stay={room:String(room),inAt:Number(inAt)||0,roomAdjMs:0,remindAdjMs:0,beeped:false};
    rec.checks=rec.checks||{};
    rec.checks[String(room)]=true;
    return rec.stay;
  }
  // 同時台數：系統目前點到的包廂 ∪ 本分店白板仍寫著號碼的包廂 ∪ 磁鐵所在。不含已出房只留勾的歷史。
  function autoRooms(systemRooms,pinRooms,stayRoom){
    const set=new Set();
    (systemRooms||[]).forEach(function(r){if(r)set.add(String(r))});
    (pinRooms||[]).forEach(function(r){if(r)set.add(String(r))});
    if(stayRoom)set.add(String(stayRoom));
    return [...set];
  }
  function effectiveCount(autoN,manualN){
    if(manualN!=null&&manualN!==''&&Math.round(Number(manualN))>=1)return {n:Math.round(Number(manualN)),manual:true};
    return {n:Math.max(1,Math.round(Number(autoN))||1),manual:false};
  }
  // 轉台：只從上一間拿掉這個號碼，寫進新的一間。其他包廂的號碼不動。
  function relocatePin(pins,fromRoom,toRoom,id){
    const bag=pins||{};
    const gid=String(id);
    if(fromRoom){
      const k=String(fromRoom);
      bag[k]=(bag[k]||[]).map(String).filter(function(x){return x!==gid});
    }
    if(toRoom){
      const k=String(toRoom);
      bag[k]=(bag[k]||[]).map(String);
      if(!bag[k].includes(gid))bag[k].push(gid);
    }
    return bag;
  }
  function dropCheck(rec,room){
    if(rec&&rec.checks&&room)delete rec.checks[String(room)];
    return rec;
  }
  function pinRoomsOf(pins,id){
    const gid=String(id),out=[];
    Object.keys(pins||{}).forEach(function(r){
      if((pins[r]||[]).map(String).includes(gid))out.push(String(r));
    });
    return out;
  }
  return {DEF,normCfg,limitMin,roomElapsed,dueAt,remainMs,tone,totalAccMs,addRoomAdj,addAccAdj,addRemindAdj,stopStay,startStay,autoRooms,effectiveCount,relocatePin,dropCheck,pinRoomsOf};
});
