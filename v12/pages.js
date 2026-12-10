// v12.34 全螢幕單頁：去掉頁中頁／巢狀捲動；標題列含返回與列印；支援 history 返回
(function(global){
  const TITLE_VI={
    '綁定手機報班':'Gắn điện thoại điểm danh',
    '綁定 QR':'Mã QR gắn máy',
    '小姐台數對帳':'Đối chiếu số bàn',
    '當日發薪':'Phát lương trong ngày',
    '領錢簽收':'Xác nhận đã nhận tiền',
    '領錢明細':'Chi tiết nhận tiền',
    '排檯表照片紀錄':'Ảnh bảng xếp bàn',
    '小姐報班位置':'Vị trí điểm danh',
    '幹部薪資':'Lương cán bộ',
    '人員帳號管理':'Quản lý tài khoản',
    '登入紀錄':'Nhật ký đăng nhập',
    '店家設定':'Cài đặt cửa hàng',
    '我的帳號':'Tài khoản của tôi',
    '今日營收':'Doanh thu hôm nay',
    '月出勤報表':'Bảng chấm công tháng',
    '上下班打卡':'Chấm công',
    '請假':'Xin nghỉ',
    '本週排班':'Lịch tuần này',
    '昨日未完成事項':'Việc chưa xong hôm qua',
    '包廂重設紀錄':'Nhật ký reset phòng',
    '手動匯入':'Nhập bảng thủ công',
    '匯入校對':'Đối chiếu nhập liệu',
    '手動匯入紀錄':'Nhật ký nhập liệu',
    '歷史紀錄':'Lịch sử',
    '改名':'Đổi tên',
    '改名紀錄':'Nhật ký đổi tên',
    '傳統排班表':'Bảng xếp bàn truyền thống',
    '今日排檯表':'Bảng xếp bàn hôm nay',
    '登入教學':'Hướng dẫn đăng nhập',
    '分店管理':'Quản lý chi nhánh',
    '仲介介紹費設定':'Cài đặt phí môi giới',
    '仲介介紹費報表':'Báo cáo phí môi giới',
    '櫃檯寄放／店家補貼':'Gửi quầy / hỗ trợ',
    '櫃檯寄放／補貼':'Gửi quầy / hỗ trợ',
    '新增寄放／補貼':'Thêm gửi quầy / hỗ trợ',
    '提早下班':'Về sớm',
    '小姐報班統計':'Thống kê điểm danh',
    '更動時間':'Sửa giờ chuyển bàn',
    '轉到包廂':'Chuyển sang phòng',
    '加上號碼':'Thêm số',
    '轉台計時':'Giờ chuyển bàn',
    '轉台提醒分鐘':'Phút nhắc chuyển bàn',
    '轉台順序':'Thứ tự chuyển bàn'
  };

  const stack=[];
  let savedY=0;
  let popping=false;
  let dlgBound=false;

  function $(id){return document.getElementById(id)}
  function pageEl(){return $('page')}

  function viFor(title){
    const t=String(title||'').trim();
    if(!t)return '';
    for(const k of Object.keys(TITLE_VI)){
      if(t===k||t.startsWith(k)||t.indexOf(k)===0)return TITLE_VI[k];
    }
    return '';
  }

  function textOf(el){
    if(!el)return '';
    const clone=el.cloneNode(true);
    clone.querySelectorAll('.vi,small,button,input,select,textarea').forEach(n=>n.remove());
    return (clone.textContent||'').replace(/\s+/g,' ').trim();
  }

  function titleFromNode(root){
    if(!root)return {zh:'',vi:'',el:null,keep:true};
    const h=root.querySelector('h2,h3,h1');
    if(!h)return {zh:'',vi:'',el:null,keep:true};
    const viEl=h.querySelector('.vi');
    const vi=viEl?(viEl.textContent||'').trim():'';
    const keep=!!h.querySelector('input,button,select,textarea,a');
    return {zh:textOf(h),vi,el:h,keep};
  }

  function lockShell(){
    const b=document.body;
    if(!b.classList.contains('view-open')){
      savedY=window.scrollY||document.documentElement.scrollTop||0;
    }
    document.documentElement.classList.add('view-open');
    b.classList.add('view-open');
  }

  function unlockShell(){
    document.documentElement.classList.remove('view-open');
    document.body.classList.remove('view-open');
    try{window.scrollTo(0,savedY||0)}catch(e){}
  }

  function parkForm(f){
    const dlg=$('dlg');
    if(f&&dlg&&f.parentNode!==dlg){
      try{dlg.appendChild(f)}catch(e){}
    }
  }

  function finalizeDialog(rec){
    if(!rec||!rec.isDialog)return;
    const dlg=$('dlg');
    const f=$('dform')||rec.node;
    parkForm(f);
    if(!dlg)return;
    const val=rec.dialogDone?(rec.dialogValue||''):'';
    try{dlg.returnValue=val}catch(e){}
    try{dlg.dispatchEvent(new Event('close'))}catch(e){}
  }

  function hidePage(){
    const p=pageEl();
    if(p){
      const f=p.querySelector('#dform');
      if(f)parkForm(f);
      p.classList.remove('on');
      p.style.display='none';
      const body=p.querySelector('.page-body');
      if(body)body.innerHTML='';
    }
    unlockShell();
  }

  function closeNavQuiet(){
    try{if(typeof closeNavMenu==='function')closeNavMenu()}catch(e){}
  }

  function renderHead(rec){
    const opt=rec.opt||{};
    let title=opt.title||'';
    let vi=opt.vi||'';
    if(!title&&rec.node){
      const t=titleFromNode(rec.node);
      title=t.zh; if(!vi)vi=t.vi;
    }
    if(!title&&rec.html){
      const tmp=document.createElement('div');
      tmp.innerHTML=rec.html;
      const t=titleFromNode(tmp);
      title=t.zh; if(!vi)vi=t.vi;
    }
    if(!vi)vi=viFor(title);
    const showPrint=opt.print!==false;
    const back='<button type=button class="s page-back" onclick="pageClose()">返回<span class=vi>Quay lại</span></button>';
    const print=showPrint?'<button type=button class="s page-print" onclick="window.print()">列印<span class=vi>In</span></button>':'';
    const mid=`<div class="page-title">${esc(title)||'　'}${vi?`<span class=vi>${esc(vi)}</span>`:''}</div>`;
    return `<div class="page-head ph">${back}${mid}${print}</div>`;
  }

  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

  function markDupTitle(body,rec){
    const opt=rec.opt||{};
    if(opt.keepTitle)return;
    const h=body.querySelector('h2,h3');
    if(!h)return;
    if(h.querySelector('input,button,select,textarea,a'))return;
    h.classList.add('page-title-dup');
  }

  function showPage(rec){
    const p=pageEl(); if(!p)return;
    closeNavQuiet();
    lockShell();
    p.style.display='block';
    p.classList.add('on');
    const head=renderHead(rec);
    let body=p.querySelector('.page-body');
    if(!p.querySelector('.page-head')||!body){
      p.innerHTML=head+'<div class="page-body"></div>';
      body=p.querySelector('.page-body');
    }else{
      p.querySelector('.page-head').outerHTML=head;
    }
    // keep dform if it's currently in the body and we're not reusing it
    const liveForm=document.getElementById('dform');
    if(rec.node){
      if(liveForm&&liveForm!==rec.node&&liveForm.closest('#page'))parkForm(liveForm);
      body.innerHTML='';
      body.appendChild(rec.node);
    }else{
      if(liveForm&&liveForm.closest('#page')&&!(rec.isDialog))parkForm(liveForm);
      body.innerHTML=rec.html||'';
    }
    markDupTitle(body,rec);
    try{window.scrollTo(0,0)}catch(e){}
  }

  function pageOpen(html,opt){
    opt=opt||{};
    const rec={
      html:opt.node?'':(html||''),
      node:opt.node||null,
      opt:opt,
      reopen:opt.reopen||null,
      isDialog:!!opt.isDialog,
      dialogDone:false,
      dialogValue:''
    };
    const top=stack[stack.length-1];
    if(top&&top._reopening){
      rec.reopen=opt.reopen||top.reopen;
      rec.isDialog=opt.isDialog||false;
      stack[stack.length-1]=rec;
      showPage(rec);
      return;
    }
    const same=stack.length&&opt.reopen&&top&&top.reopen===opt.reopen&&!opt.node&&!top.isDialog;
    if(same||opt.replace){
      if(top&&top.isDialog&&top!==rec)finalizeDialog(top);
      stack[stack.length-1]=rec;
      showPage(rec);
      return;
    }
    stack.push(rec);
    if(!opt._restore){
      try{history.pushState({paitaiView:stack.length},'')}catch(e){}
    }
    showPage(rec);
  }

  function popView(){
    if(!stack.length){hidePage();return}
    const leaving=stack.pop();
    finalizeDialog(leaving);
    if(!stack.length){hidePage();return}
    const rec=stack[stack.length-1];
    if(typeof rec.reopen==='function'){
      rec._reopening=true;
      try{rec.reopen()}catch(e){showPage(rec)}
      rec._reopening=false;
    }else{
      showPage(rec);
    }
  }

  function pageClose(){
    if(!stack.length){hidePage();return}
    if(popping)return;
    if(history.state&&history.state.paitaiView){
      popping=true;
      try{history.back()}catch(e){popping=false;popView()}
      return;
    }
    popView();
  }

  function onPopState(){
    if(!stack.length){popping=false;return}
    popping=false;
    popView();
  }

  function closeDialogPage(v){
    const rec=stack[stack.length-1];
    if(rec&&rec.isDialog){rec.dialogDone=true;rec.dialogValue=v==null?'':v}
    pageClose();
  }

  function bindDialogForm(f){
    if(!f||f._pageBound)return;
    f._pageBound=true;
    f.addEventListener('submit',ev=>{
      ev.preventDefault();
      const sub=ev.submitter;
      const v=sub&&sub.hasAttribute('value')?sub.value:'ok';
      closeDialogPage(v);
    });
    f.addEventListener('click',ev=>{
      const b=ev.target.closest('button,input[type=submit],input[type=button]');
      if(!b)return;
      if(b.type==='button'&&!b.hasAttribute('value'))return;
      if(b.hasAttribute('value')&&b.type!=='button'){
        ev.preventDefault();
        closeDialogPage(b.value);
      }
    });
  }

  function patchDialog(){
    const dlg=$('dlg');
    if(!dlg||dlg._pagePatch)return;
    dlg._pagePatch=true;
    const rawClose=HTMLDialogElement.prototype.close.bind(dlg);
    dlg.showModal=function(){
      try{if(dlg.open)rawClose()}catch(e){}
      const f=$('dform');
      if(!f){try{HTMLDialogElement.prototype.showModal.call(dlg)}catch(e){}return}
      const t=titleFromNode(f);
      pageOpen('',{title:t.zh,vi:t.vi,print:true,node:f,isDialog:true});
      bindDialogForm(f);
    };
    dlg.close=function(v){
      if(arguments.length)try{dlg.returnValue=v}catch(e){}
      const rec=stack[stack.length-1];
      if(rec&&rec.isDialog){
        closeDialogPage(arguments.length?v:(dlg.returnValue||''));
        return;
      }
      try{if(dlg.open)rawClose(v)}catch(e){}
    };
  }

  function wrapFn(name,enterCls,leaveCls){
    const orig=global[name];
    if(typeof orig!=='function'||orig._pageWrap)return;
    const w=function(){
      if(enterCls){
        document.documentElement.classList.add(enterCls);
        document.body.classList.add(enterCls);
      }
      if(leaveCls){
        document.documentElement.classList.remove(leaveCls);
        document.body.classList.remove(leaveCls);
      }
      return orig.apply(this,arguments);
    };
    w._pageWrap=true;
    global[name]=w;
  }

  function installFns(){
    wrapFn('openBoard','view-board');
    wrapFn('closeBoard',null,'view-board');
    wrapFn('openCallTV','view-tv');
    wrapFn('closeTV',null,'view-tv');
    wrapFn('openGuestScreen','view-guest');
    wrapFn('closeGuest','view-guest');
  }

  global.pageOpen=pageOpen;
  global.pageClose=pageClose;
  global.pageStackDepth=function(){return stack.length};
  global.pageBackOr=function(fn){if(stack.length>1)pageClose();else if(typeof fn==='function')fn();else pageClose()};

  function boot(){
    patchDialog();
    installFns();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
  else boot();
  window.addEventListener('popstate',onPopState);
})(window);
