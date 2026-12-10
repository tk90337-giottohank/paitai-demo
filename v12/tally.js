// 人數正字。完整一正是五筆，跟白板原來的「正」同一種畫法。
// 不滿五筆畫同一隻正的前幾筆，不再用「下」這個字充當第三筆。
(function(root){
  const STROKES=[
    'M2 4 H34',
    'M8 4 V33',
    'M8 16 H30',
    'M8 32 H32',
    'M3 32 H8'
  ];
  function zheng(n){
    let p='';
    for(let i=0;i<n&&i<STROKES.length;i++) p+='<path d="'+STROKES[i]+'"></path>';
    return '<svg class=zheng data-strokes="'+n+'" viewBox="0 0 36 36" aria-hidden="true">'+p+'</svg>';
  }
  function tallyMark(n){
    if(n==null||n==='') return '待補';
    n=Math.round(Number(n));
    if(!Number.isFinite(n)||n<=0) return '';
    const full=Math.floor(n/5), rem=n%5;
    let h='';
    for(let i=0;i<full;i++) h+=zheng(5);
    if(rem) h+=zheng(rem);
    return h;
  }
  root.tallyMark=tallyMark;
  if(typeof module==='object'&&module.exports) module.exports={tallyMark:tallyMark,zheng:zheng};
})(typeof globalThis!=='undefined'?globalThis:this);
