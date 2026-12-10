// node v12/tally.test.js
const T=require('./tally.js');
let n=0,bad=0;
function eq(a,b,msg){
  n++;
  if(a!==b){bad++;console.error('FAIL',msg,'\n  got ',a,'\n  want',b)}
}
function strokes(html){
  return [...html.matchAll(/data-strokes="(\d)"/g)].map(m=>+m[1]);
}
eq(strokes(T.tallyMark(8)).join(','),'5,3','8人＝完整正＋三筆');
eq(T.tallyMark(8).includes('下'),false,'第二個記號不再是下');
eq(strokes(T.tallyMark(5)).join(','),'5','第一個完整正仍是五筆');
eq(strokes(T.tallyMark(2)).join(','),'2','2人只有兩筆，不是第二個正');
eq(T.tallyMark(2).includes('下'),false,'2人的記號不是下');
eq(strokes(T.tallyMark(10)).join(','),'5,5','10人是兩個完整正');
eq(T.tallyMark(null),'待補','空');
if(bad){console.error(bad+' failed / '+n);process.exit(1)}
console.log('ok '+n+' checks');
