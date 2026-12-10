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

const pins={A:['18','7'],D:['18'],B:['3']};
C.relocatePin(pins,'A','B','18');
eq(pins.A,['7'],'轉走後上一間不再留她，同格其他人還在');
eq(pins.D,['18'],'其他包廂原本的號碼不動');
eq(pins.B,['3','18'],'新的一間寫上她');
C.relocatePin(pins,'B','C','18');
eq(C.pinRoomsOf(pins,'18').sort(),['C','D'],'A到B再到C，只留最後一間與原本就有的D');
eq(C.autoRooms(['201'],C.pinRoomsOf(pins,'18'),'C').sort(),['201','C','D'],'同時台數不含轉過的A、B，訂番房仍算');
eq(C.autoRooms([],['C'],'C'),['C'],'只有轉台這一間時台數不增加');

const hop={};
C.relocatePin(hop,'','A','36');
C.relocatePin(hop,'A','B','36');
C.relocatePin(hop,'B','C','36');
eq(C.pinRoomsOf(hop,'36'),['C'],'連續轉台 pins 只剩 C');
eq(C.effectiveCount(C.autoRooms([],C.pinRoomsOf(hop,'36'),'C').length,null),{n:1,manual:false},'A到B再到C後同時台數仍是1');

const rec2={accMs:0,accAdjMs:0};
C.startStay(rec2,'A',0);
eq(rec2.checks.A,true,'A有勾');
C.stopStay(rec2,1000);
C.dropCheck(rec2,'A');
C.startStay(rec2,'B',1000);
C.stopStay(rec2,2000);
C.dropCheck(rec2,'B');
C.startStay(rec2,'C',2000);
eq(rec2.checks,{C:true},'連續轉台後勾只在C');
eq(rec2.stay.room,'C','人在C計時');
eq(rec2.accMs>0,true,'上一段仍留在累積，沒有刪紀錄');

function roomAt(start,end,banStart){return {start:start,end:end,bans:(banStart||[start]).map(function(){return []}),banStart:banStart||[start]}}
const openRooms={'103':roomAt(0,100*60000,[0]),'105':roomAt(0,100*60000,[0]),'201':roomAt(0,100*60000,[0])};
let steps=[];
steps=C.appendStep(steps,{kind:'in',room:'103',at:10*60000},openRooms,10*60000,0);
steps=C.appendStep(steps,{kind:'in',room:'105',at:22*60000},openRooms,22*60000,0);
steps=C.appendStep(steps,{kind:'away',room:'105',at:30*60000},openRooms,30*60000,0);
steps=C.appendStep(steps,{kind:'in',room:'201',at:35*60000},openRooms,35*60000,0);
let view=C.roundView(steps,{room:'201',inAt:35*60000},null,openRooms,45*60000,0);
eq(view.open,true,'這一番還開著');
eq(view.count,2,'轉了2次');
eq(view.chain,'103 → 105 → 201','順序');
eq(view.rows.map(function(r){return r.kind+':'+r.room+':'+r.ms}),['in:103:'+(12*60000),'in:105:'+(8*60000),'away:105:'+(5*60000),'in:201:'+(10*60000)],'每段時長含離房');
const endedRooms={'103':roomAt(0,40*60000,[0]),'105':roomAt(0,40*60000,[0]),'201':roomAt(0,40*60000,[0])};
view=C.roundView(steps,{room:'201',inAt:35*60000},null,endedRooms,50*60000,0);
eq(view.open,false,'時間到後這一番不顯示');
eq(view.why,'時間到','結束原因是時間到');
eq(view.rows.length,0,'時間到後順序清掉');
eq(steps.length,4,'時間到沒有刪掉步驟');
view=C.roundView(steps,null,null,{},50*60000,0);
eq(view.why,'買單','包廂不在了就是買單');
eq(view.rows.length,0,'買單後順序清掉');
eq(steps.length,4,'買單沒有刪掉步驟');
const renewed={'103':roomAt(0,200*60000,[0,100*60000]),'201':roomAt(0,200*60000,[0,100*60000])};
view=C.roundView(steps,{room:'201',inAt:35*60000},null,renewed,120*60000,0);
eq(view.open,true,'續番後下一番重新算');
eq(view.chain,'201','續番不帶上一番的順序');
eq(view.count,0,'新的一番還沒轉');
steps=C.appendStep(steps,{kind:'in',room:'201',at:110*60000},renewed,110*60000,0);
eq(steps.length,5,'續番後新步驟另記，舊的還在');
view=C.roundView(steps,{room:'201',inAt:110*60000},null,renewed,120*60000,0);
eq(view.chain,'201','新的一番只有現在這間');
eq(view.rows[0].ms,10*60000,'新的一番從新番開始算');
eq(C.leaveOk({room:'201'},'201'),true,'在這間可以出房');
eq(C.leaveOk({room:'201'},'103'),false,'不在這間不能出房');
eq(C.leaveOk(null,'201'),false,'沒有計時不能出房');

const kept={checks:{A:true},stay:null};
const pinsKeep={A:['36']};
C.relocatePin(pinsKeep,'A','B','36');
eq(pinsKeep.A,[],'進行中的磁鐵跟到新房間');
eq(pinsKeep.B,['36'],'新房間有磁鐵');
eq(kept.checks.A,true,'上一間的勾留著，白板號碼還看得到');
eq(C.pinRoomsOf(pinsKeep,'36'),['B'],'同時台數用的磁鐵只算新房間');

if(bad){console.error(bad+' failed / '+n);process.exit(1)}
console.log('ok '+n+' checks');
