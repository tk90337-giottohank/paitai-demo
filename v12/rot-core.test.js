// node v12/rot-core.test.js
const C=require('./rot-core.js');
let n=0,bad=0;
function eq(a,b,msg){
  n++;
  const ja=JSON.stringify(a),jb=JSON.stringify(b);
  if(ja!==jb){bad++;console.error('FAIL',msg,'\n  got ',ja,'\n  want',jb)}
}
eq(C.normCfg(null),{m1:25,m2:20,m3:15,m4:15},'defaults');
eq(C.normCfg({m1:0,m2:20,m3:999,m4:10}),{m1:25,m2:20,m3:15,m4:10},'clamp');
eq(C.limitMin(null,1),25,'1台');
eq(C.limitMin(null,2),20,'2台');
eq(C.limitMin(null,3),15,'3台');
eq(C.limitMin(null,4),15,'4台');
eq(C.limitMin(null,9),15,'9台');
eq(C.limitMin({m4:12},6),12,'4台以上單獨設定');

const stay={inAt:0,roomAdjMs:0,remindAdjMs:0,beeped:false};
eq(C.remainMs(stay,10*60000,25),15*60000,'1台剩15');
eq(C.remainMs(stay,10*60000,15),5*60000,'改成3台後仍從進房時間算，剩5');
eq(C.tone(4*60000,true),'ok','超過3分');
eq(C.tone(3*60000,true),'soon','剛好3分黃');
eq(C.tone(60*1000,true),'soon','1分黃');
eq(C.tone(0,true),'due','到點紅');
eq(C.tone(-1,true),'due','超過紅');
eq(C.tone(-1,false),'off','不轉不提醒');

eq(C.addRoomAdj(stay,5*60000,10*60000),5*60000,'本間+5');
eq(C.roomElapsed(stay,10*60000),15*60000,'本間變15');
eq(C.remainMs(stay,10*60000,25),10*60000,'本間+5後剩餘變少');
eq(stay.inAt,0,'加減本間不改進房時間戳');

const rec={accMs:30*60000,accAdjMs:0,stay:stay};
eq(C.totalAccMs(rec,10*60000),45*60000,'累積含本間');
eq(C.addAccAdj(rec,-100*60000),-30*60000,'累積最多減到0');
eq(C.totalAccMs(rec,10*60000),15*60000,'累積調整不影響本間');
eq(C.remainMs(stay,10*60000,25),10*60000,'累積調整不影響剩餘');

eq(C.addRemindAdj(stay,8*60000),8*60000,'提醒+8');
eq(C.remainMs(stay,10*60000,25),18*60000,'提醒延長不改本間');
eq(C.roomElapsed(stay,10*60000),15*60000,'本間仍15');

const seg=C.stopStay(rec,10*60000);
eq(seg,15*60000,'出房本段');
eq(rec.stay,null,'磁鐵拿掉');
eq(rec.accMs,45*60000,'本段記入累積（原本已減掉的調整另計）');
eq(C.totalAccMs(rec,10*60000),15*60000,'總累積＝已入帳減調整');

C.startStay(rec,'105',20*60000);
eq(rec.stay.room,'105','轉到新房間');
eq(rec.stay.inAt,20*60000,'新房間從當時重算');
eq(rec.checks['105'],true,'打勾');
eq(C.roomElapsed(rec.stay,20*60000),0,'新房間本間從0');

eq(C.autoRooms(['103','105'],['103','201'],'103').sort(),['103','105','201'],'併集');
eq(C.autoRooms(['103'],[],null),['103'],'系統點到');
eq(C.effectiveCount(2,null),{n:2,manual:false},'自動');
eq(C.effectiveCount(3,1),{n:1,manual:true},'手改');
eq(C.effectiveCount(0,null),{n:1,manual:false},'至少1');

if(bad){console.error(bad+' failed / '+n);process.exit(1)}
console.log('ok '+n+' checks');
