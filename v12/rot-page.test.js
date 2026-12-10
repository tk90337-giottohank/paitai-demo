// node v12/rot-page.test.js
const fs=require('fs');
const path=require('path');
const P=require('./rot-page.js');
const C=require('./rot-core.js');
let n=0,bad=0;
function eq(a,b,msg){
  n++;
  const ja=typeof a==='string'?a:JSON.stringify(a);
  const jb=typeof b==='string'?b:JSON.stringify(b);
  if(ja!==jb){bad++;console.error('FAIL',msg,'\n  got ',ja,'\n  want',jb)}
}
const COPY='© GIOTTOHANK 陳冠廷 所有僅供授權者使用\u3000一旦查證未經授權將依法求償';
eq(P.COPY,COPY,'copyright constant');
eq(P.COPY.indexOf('一旦')>0,true,'一旦');
eq(P.COPY.indexOf('一但'),-1,'不要一但');
eq(P.COPY.indexOf('未經授權')>0,true,'未經授權');
eq(P.COPY.indexOf('僅供授權者使用')>0,true,'授權者使用');
const html=fs.readFileSync(path.join(__dirname,'rot.html'),'utf8');
eq(html.indexOf(COPY)>=0,true,'rot.html has the same copyright');
eq(html.indexOf('firebase')>=0,false,'standalone page does not load firebase');
eq(html.indexOf('cloud.js')>=0,false,'standalone page does not load cloud.js');
const index=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
eq(index.indexOf('GIOTTOHANK 陳冠廷')>=0,false,'main page has no this copyright');
const rules=fs.readFileSync(path.join(__dirname,'firestore.rules'),'utf8');
eq(rules.indexOf('GIOTTOHANK')>=0,false,'rules have no copyright');

eq(P.badNick(''),'請輸入藝名','empty name');
eq(P.badNick('小滿'),'','ok name');
eq(P.badNick('冠廷'),'此名字不可使用','blocked display name');
eq(P.badNick('特殊'),'此名字不可使用','blocked word');
eq(P.parseRosterText('7 小花\n08 安安').rows,[['07','小花'],['08','安安']],'pad and parse');
eq(!!P.parseRosterText('0 沒有').error,true,'id 0 rejected');
eq(!!P.parseRosterText('101 太多').error,true,'id 101 rejected');
eq(!!P.parseRosterText('07 小花\n7 另一個').error,true,'duplicate id');

function state(){
  return {branchId:'xindian',rosterMap:{xindian:{},other:{'36':'阿蓮'}},renameLog:[],girls:[
    {id:'36',name:'36 小滿',branchId:'xindian',on:true,status:'在檯',room:'201',gone:false},
    {id:'07',name:'07 LaLa',branchId:'xindian',on:true,status:'休息室',room:null,gone:false},
    {id:'15',name:'15 小雨',branchId:'xindian',on:false,status:'休息室',room:null,gone:true},
    {id:'36',name:'36 阿蓮',branchId:'other',on:false,status:'休息室',room:null,gone:false},
    {id:'07',name:'07 茉莉',branchId:'other',on:false,status:'休息室',room:'9',gone:false}
  ]};
}
let s=state();
const added=P.addOneIn(s,'12','新新',1000);
eq(added.ok,true,'add ok');
eq(s.girls.filter(g=>g.id==='12'&&g.branchId==='xindian').length,1,'added on this branch');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='36').name,'36 阿蓮','other 36 untouched by add');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='07').room,'9','other room untouched');

s=state();
const renamed=P.renameIn(s,'07','花花',2000);
eq(renamed.neu,'花花','rename current');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='07').name,'07 花花','current name');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='07').name,'07 茉莉','other same number not renamed');
eq(s.renameLog[0].branchId,'xindian','rename log stays on this branch');
eq(P.renameIn(s,'36','冠廷',2000).error,'此名字不可使用','cannot rename to blocked name');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='36').name,'36 小滿','blocked rename did not apply');

s=state();
eq(P.leaveIn(s,'36',3000).error,'在檯中暫不標離職','in room is not marked left');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='36').gone,false,'still active');
const left=P.leaveIn(s,'07',3000);
eq(left.ok,true,'leave lounge girl');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='07').gone,true,'marked gone not deleted');
eq(s.girls.some(g=>g.branchId==='xindian'&&g.id==='07'),true,'record remains');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='07').gone,false,'other branch not marked left');
eq(P.restoreIn(s,'07').ok,true,'restore');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='07').gone,false,'restored');

s=state();
const rows=[['36','小滿'],['12','新新']];
const d=P.applyRoster(s,rows,4000);
eq(d.add.map(x=>x[0]),['12'],'apply adds 12');
eq(d.gone.map(g=>g.id),['07'],'apply marks missing lounge girl left');
eq(d.skip.map(g=>g.id),[],'36 is in the list so not skipped');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='07').gone,true,'07 gone');
eq(s.girls.find(g=>g.branchId==='xindian'&&g.id==='36').room,'201','in-room girl kept');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='36').name,'36 阿蓮','apply did not edit other branch');
eq(s.girls.find(g=>g.branchId==='other'&&g.id==='07').name,'07 茉莉','apply did not drop other people');
eq(s.girls.filter(g=>g.branchId==='other').length,2,'other branch count');

const built=P.demoSteps(C,1000000000000);
eq(built.view.open,true,'round open');
eq(built.view.count,2,'transferred twice');
eq(built.view.chain,'103 → 105 → 201','chain');
eq(built.view.rows.map(function(r){return r.kind+':'+r.room+':'+r.ms}),['in:103:'+(15*60000),'in:105:'+(7*60000),'away:105:'+(6*60000),'in:201:'+(12*60000)],'durations');
const outBtn='<p><button type=button class=rot-out-btn onclick="Rot.out(\'201\',\'36\')">出房<span class=vi>Ra phòng</span></button></p>';
const rel=P.relabelRoom(outBtn);
eq(rel.indexOf('出房'),-1,'button no longer says 出房');
eq(rel.indexOf('Ra phòng'),-1,'button Vietnamese no longer says Ra phòng');
eq(rel.indexOf('原包廂<span class=vi>Phòng gốc</span>')>0,true,'button label is 原包廂');
eq(rel.indexOf('Rot.out(\'201\',\'36\')')>0,true,'button still calls leave');
const note=P.relabelRoom('目前不在這間計時，不能出房。<span class=vi>Hiện không tính ở phòng này, không thể ra phòng.</span>');
eq(note.indexOf('出房'),-1,'note has no 出房');
eq(note.indexOf('ra phòng'),-1,'note Vietnamese has no ra phòng');
eq(note.indexOf('不能原包廂')>0,true,'note uses 原包廂');
eq(note.indexOf('không thể phòng gốc')>0,true,'note Vietnamese uses phòng gốc');
eq(C.roomElapsed(built.stay,1000000000000),12*60000,'current room 12:00');
const auto=index.slice(index.indexOf('function autoFill'), index.indexOf('function undoFill'));
eq(auto.indexOf("seat("),-1,'報班後的保檯補位不再派檯');
eq(auto.indexOf('不會自動排進這一番')>0,true,'autoFill only suggests');
const girlApp=fs.readFileSync(path.join(__dirname,'girl/app.js'),'utf8');
eq(girlApp.indexOf('不會自動排進第一番')>0,true,'報班提示改為等勾選');
eq(girlApp.indexOf('系統會自動把你加入今天的排檯')>=0,false,'舊的自動排台提示已拿掉');
const rotSrc=fs.readFileSync(path.join(__dirname,'rot.js'),'utf8');
const moveFn=rotSrc.slice(rotSrc.indexOf('function move('), rotSrc.indexOf('function sessionMin'));
eq(moveFn.indexOf('dropCheck'),-1,'轉台不再清掉原包廂的勾');
eq(moveFn.indexOf('rememberLeft'),-1,'轉台不再把原包廂號碼藏起來');
eq(moveFn.indexOf('rec.checks[from]=true')>0,true,'轉台留下原包廂號碼');
eq(C.remainMs(built.stay,1000000000000,25),13*60000,'13 min left on 1 table');

if(bad){console.error(bad+' failed / '+n);process.exit(1)}
console.log('ok '+n+' checks');
