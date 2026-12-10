// v12.38 版本號。轉台倒數不在小姐手機頁顯示。
// v12.37 報班／提早下班／正常下班；v12.35–v12.36 當日領錢簽收（明細含介紹費與櫃檯加減）（中／越／泰三行）；歷史仍僅顯示自己近日簽收
// v12.32 裝置綁定、當日坐台數；歷史／對帳僅幹部以上；離職解除
// v12.27.1 主畫面 App 也先走 Google 彈窗；失敗顯示錯誤與版本
// v12.31 小姐報班位置（分店開關／GPS 範圍；幹部代報班不受限）
// v12.27 修正 iPhone Google 登入（具名 app redirect／persistence）；v12.26 報班頁獨立登入（具名 Firebase app girl）；v12.25 登出可達、店長職級；v12.24 報班頁跟主題色
// v12.23 Google 登入（popup＋redirect、內建瀏覽器提示）
// v12.22 換日補跑時新日看板清空（未關帳房只留在歸檔／待辦）
// v12.21.4 報班頁開啟時也補跑錯過的換日（交易鎖，只跑一次）
// v12.21.3 報班頁絕不跳轉；房間平板等非小姐／非幹部帳號留在登入畫面並可切換
// v12.19 報班頁改中＋越並列（不再切換語言）
// v12.15 小姐報班（Google＋編號密碼；已取消 Apple）
import {firebaseConfig} from '../firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {bootNamedApp,clearLegacyDefaultSession,authReady} from '../auth-scope.js?v=12.38';
import {getAuth,connectAuthEmulator,signInWithEmailAndPassword,signOut,onAuthStateChanged,signInAnonymously,
  GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult,updateProfile} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,connectFirestoreEmulator,doc,getDoc,getDocs,setDoc,updateDoc,addDoc,collection,onSnapshot,query,where,runTransaction} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const EMU=/[?&]emu=1/.test(location.search);
const {app,auth}=bootNamedApp('girl');
const db=initializeFirestore(app,{localCache:persistentLocalCache()});
if(EMU){try{connectFirestoreEmulator(db,'127.0.0.1',8080)}catch(e){}}
const authGate=authReady(auth);
let authGateDone=false;
authGate.finally(()=>{authGateDone=true;clearLegacyDefaultSession(['room'])});
const mail=id=>String(id).trim().toLowerCase()+'@paitai-system.local';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const isiOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches;
const APP_VER='v12.38';
const useRedirect=()=>false; // 主畫面 App 也先 popup
let loginHold='';
const KT_UID='PJGFBvQAUxSQQTdWgMLBsGwx7VN2';
const KT_GOOGLE_EMAILS=['tk90337@gmail.com'];
function googleEmailsOf(u){const out=[];if(!u)return out;if(u.email)out.push(String(u.email).toLowerCase());(u.providerData||[]).forEach(p=>{if(p&&p.email)out.push(String(p.email).toLowerCase())});return out}
function isKtGoogle(u){return googleEmailsOf(u).some(e=>KT_GOOGLE_EMAILS.includes(e))}
function isInAppBrowser(){const ua=navigator.userAgent||'';return /Line\//i.test(ua)||/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)||/Instagram/i.test(ua)||/MicroMessenger/i.test(ua)||(/Android/i.test(ua)&&/;\s*wv\)/i.test(ua))||(/Android/i.test(ua)&&/Version\/\d/i.test(ua)&&/Safari/i.test(ua)&&!/Chrome\//i.test(ua)&&!/Firefox/i.test(ua))}
function googleHint(){return isInAppBrowser()?(T('inapp')):''}

const I18N={
 zh:{brand:'小姐報班',login:'登入報班',id:'員工編號或小姐編號',pw:'密碼',go:'登入',google:'使用 Google 登入',apple:'使用 Apple 登入',or:'或用編號與密碼',
  wait:'帳號已建立，等候幹部以上核准後即可報班。尚無使用權，直到被指定職級。'
  ,inapp:'Google 無法在 LINE 或其他 App 內建瀏覽器完成登入。請用系統的 Chrome 或 Safari 開啟本頁，再按「使用 Google 登入」。',editName:'修改顯示名稱',namePh:'顯示名稱',saveName:'儲存名稱',saved:'已更新名字',
  out:'登出',hello:'你好，',today:'今日營業日',clock:'現在',on:'我要報班',off:'取消報班',
  onOk:'已報班。請等客人或店家勾選後才進包廂，不會自動排進第一番。',
  offOk:'已取消報班。',
  offHold:'你今天已有上台紀錄，無法自行取消。已通知幹部處理。',
  noLink:'此帳號尚未綁定小姐編號，請等主管核准／綁定後再報班。',
  pending:'等候核准',disabled:'此帳號已停用，請找幹部。',
  notGirl:'這不是小姐報班帳號。職員請走排檯系統。',
  staffMode:'幹部代為報班',
  staffHint:'這是小姐報班頁。你是職員帳號，不會被帶到主系統。可在這裡幫小姐報班或取消報班，或開啟排檯系統。',
  pickGirl:'選擇小姐',
  pickFirst:'請先選擇小姐',
  forHer:'代為',
  openMain:'開啟排檯系統',
  todayList:'今日報班名單',
  testSelf:'以測試小姐身分報班',
  testSelfHint:'這是測試身分，報班紀錄會標記為測試，不會匯入正式排檯或台數。',
  needLogin:'請先登入',statOn:'今日已報班',statOff:'尚未報班',
  myTai:'我的台數',noTai:'今天還沒有台數（上台後會顯示）。',hist:'歷史台數',
  tai:'台數',priv:'私檯',order:'訂番',when:'時間',empty:'沒有紀錄',
  closed:'報班未開放',locating:'正在取得目前位置…',tooFar:'目前不在報班位置範圍內，無法報班。',
  unverified:'未設定報班位置，此次報班標記為未驗證位置。',geoNeed:'請允許定位後再報班。',
  distLabel:'距離報班位置',allowR:'允許範圍',unverifiedTag:'未驗證位置',inRange:'已在報班範圍內',
  fail:'失敗：',net:'網路連不上，請稍後再試',bad:'編號或密碼錯誤',
  lang:'語言',bindWait:'正在綁定這支手機…',bindOk:'這支手機已綁定，之後打開本頁會直接進你的報班。',bindExpired:'這個綁定連結已過期，請請幹部重新產生。',bindUsed:'這個綁定連結已經用過，請請幹部重新產生。',bindMissing:'找不到這個綁定連結。',bindRevoked:'這個綁定已取消（可能已離職或換機）。請請幹部重新產生。',bindAnon:'裝置綁定尚未開啟，請改用 Google 或編號密碼，或請幹部處理。',bindNeedOut:'請先登出目前帳號，再用這支手機掃描綁定。',left:'此編號已離職／不做，無法報班。請找幹部辦理復職後再重新綁定手機。',boundTag:'本機已綁定',payTitle:'今日領錢',payHint:'請確認幹部已把今天的錢交給你。',payNone:'今天還沒有發放紀錄。幹部標記已發放後，這裡會出現金額。',payOk:'確認已領到',payBad:'金額有問題',payNote:'若金額有問題，請簡短說明',payConfirmed:'你已確認收到',payDisputed:'已送出異議，請等候幹部或店長處理。',payNeedNote:'金額有問題時請填簡短說明。',payRecent:'最近簽收',payNet:'實領',payTai:'台費金額',payIntro:'介紹費',payHold:'寄放櫃檯',payTipHold:'小費寄放',paySubsidy:'店家補貼',payOrderBonus:'訂番獎金',payOldAdj:'預支／扣款／獎金',payManual:'手填差額',checkinBtn:'報班',earlyOff:'提早下班',normalOff:'正常下班',earlyOk:'已登記提早下班。',normalOk:'已登記正常下班。',earlyReason:'原因（選填）',statEarly:'今日已提早下班',statNormal:'今日已正常下班',cancelOff:'取消報班'},
 vi:{brand:'Điểm danh',login:'Đăng nhập điểm danh',id:'Mã nhân viên',pw:'Mật khẩu',go:'Đăng nhập',google:'Đăng nhập bằng Google',apple:'Đăng nhập bằng Apple',or:'Hoặc dùng mã và mật khẩu',
  wait:'Tài khoản đã tạo, vui lòng chờ quản lý duyệt.',editName:'Đổi tên hiển thị',namePh:'Tên hiển thị',saveName:'Lưu tên',saved:'Đã cập nhật tên',
  out:'Đăng xuất',hello:'Xin chào, ',today:'Ngày làm việc',clock:'Bây giờ',on:'Điểm danh',off:'Hủy điểm danh',
  onOk:'Đã điểm danh. Chờ khách hoặc cửa hàng chọn, không tự xếp vào bàn đầu.',
  offOk:'Đã hủy điểm danh.',
  offHold:'Bạn đã có ca hôm nay, không tự hủy được. Đã báo quản lý.',
  noLink:'Tài khoản chưa gắn số tiếp viên. Vui lòng chờ quản lý.',
  pending:'Đang chờ duyệt',disabled:'Tài khoản đã khóa.',
  notGirl:'Đây không phải tài khoản tiếp viên.',
  staffMode:'Quản lý điểm danh hộ',
  staffHint:'Đây là trang điểm danh. Tài khoản nhân viên không bị chuyển sang hệ thống chính. Bạn có thể điểm danh hộ, hoặc mở hệ thống chính.',
  pickGirl:'Chọn tiếp viên',
  pickFirst:'Hãy chọn tiếp viên',
  forHer:'Điểm danh hộ',
  openMain:'Mở hệ thống chính',
  todayList:'Danh sách hôm nay',
  testSelf:'Điểm danh với tư cách tiếp viên thử',
  testSelfHint:'Bản ghi thử, không vào danh sách chính.',
  needLogin:'Vui lòng đăng nhập',statOn:'Đã điểm danh hôm nay',statOff:'Chưa điểm danh',
  myTai:'Số bàn của tôi',noTai:'Hôm nay chưa có bàn.',hist:'Lịch sử',
  tai:'Bàn',priv:'Bàn riêng',order:'Đặt',when:'Thời gian',empty:'Không có dữ liệu',
  closed:'Điểm danh chưa mở',locating:'Đang lấy vị trí…',tooFar:'Bạn không trong phạm vi điểm danh, không thể điểm danh.',
  unverified:'Chưa đặt vị trí điểm danh; lần này được đánh dấu chưa xác minh vị trí.',geoNeed:'Hãy cho phép định vị rồi điểm danh.',
  distLabel:'Cách điểm điểm danh',allowR:'Phạm vi cho phép',unverifiedTag:'Chưa xác minh vị trí',inRange:'Trong phạm vi điểm danh',
  fail:'Lỗi: ',net:'Mất mạng, thử lại sau',bad:'Sai mã hoặc mật khẩu',
  lang:'Ngôn ngữ',bindWait:'Đang gắn điện thoại này…',bindOk:'Đã gắn máy. Lần sau mở trang này sẽ vào điểm danh của bạn.',bindExpired:'Liên kết đã hết hạn, nhờ cán bộ tạo mã mới.',bindUsed:'Liên kết đã dùng rồi, nhờ cán bộ tạo mã mới.',bindMissing:'Không tìm thấy liên kết gắn máy.',bindRevoked:'Liên kết đã bị hủy (có thể đã nghỉ việc hoặc đổi máy). Nhờ cán bộ tạo mã mới.',bindAnon:'Chưa bật gắn máy, hãy dùng Google hoặc mã số.',bindNeedOut:'Hãy đăng xuất rồi quét lại bằng điện thoại này.',left:'Số này đã nghỉ việc, không điểm danh được. Nhờ cán bộ cho đi làm lại rồi gắn máy mới.',boundTag:'Máy này đã gắn',payTitle:'Lĩnh tiền hôm nay',payHint:'Hãy xác nhận quản lý đã đưa tiền hôm nay cho bạn.',payNone:'Hôm nay chưa có bản ghi phát tiền. Khi cán bộ đánh dấu đã phát, số tiền sẽ hiện ở đây.',payOk:'Xác nhận đã nhận tiền',payBad:'Số tiền không đúng',payNote:'Ghi chú nếu số tiền không đúng',payConfirmed:'Bạn đã xác nhận đã nhận',payDisputed:'Đã gửi khiếu nại, vui lòng chờ xử lý.',payNeedNote:'Nếu số tiền không đúng, hãy ghi chú ngắn.',payRecent:'Xác nhận gần đây',payNet:'Thực nhận',payTai:'Tiền bàn',payIntro:'Phí môi giới',payHold:'Tiền gửi quầy',payTipHold:'Tip gửi quầy',paySubsidy:'Cửa hàng hỗ trợ',payOrderBonus:'Thưởng đặt bàn',payOldAdj:'Tạm ứng / khấu trừ / thưởng',payManual:'Chênh lệch điền tay',checkinBtn:'Báo ca',earlyOff:'Về sớm',normalOff:'Tan ca',earlyOk:'Đã ghi về sớm.',normalOk:'Đã ghi tan ca.',earlyReason:'Lý do (không bắt buộc)',statEarly:'Hôm nay đã về sớm',statNormal:'Hôm nay đã tan ca',cancelOff:'Hủy điểm danh'},
 en:{brand:'Hostess check-in',login:'Sign in to check in',id:'Staff or hostess number',pw:'Password',go:'Sign in',google:'Continue with Google',apple:'Continue with Apple',or:'Or use ID and password',
  wait:'Your account is waiting for a manager to approve.',editName:'Edit display name',namePh:'Display name',saveName:'Save name',saved:'Name updated',
  out:'Sign out',hello:'Hi, ',today:'Business day',clock:'Now',on:'Check in',off:'Cancel check-in',
  onOk:'You’re checked in. A guest or the store must select you. You are not placed into the first session.',
  offOk:'Check-in cancelled.',
  offHold:'You already have sessions today, so you can’t cancel by yourself. A supervisor has been notified.',
  noLink:'This account is not linked to a hostess number yet.',
  pending:'Pending approval',disabled:'This account is disabled.',
  notGirl:'This is not a hostess account. Staff should use the main system.',
  staffMode:'Check in for a hostess',
  staffHint:'This is the hostess check-in page. Staff accounts stay here (no auto-redirect). You can check a hostess in or out, or open the main system.',
  pickGirl:'Choose hostess',
  pickFirst:'Please choose a hostess first',
  forHer:'For her: ',
  openMain:'Open main system',
  todayList:'Checked in today',
  testSelf:'Check in as test hostess',
  testSelfHint:'Marked as a test record and not added to the live floor list or 台數.',
  needLogin:'Please sign in',statOn:'Checked in today',statOff:'Not checked in yet',
  myTai:'My tables',noTai:'No tables yet today.',hist:'History',
  tai:'Tables',priv:'Private',order:'Booked',when:'Time',empty:'No records',
  closed:'Check-in is closed',locating:'Getting your location…',tooFar:'You are outside the check-in area.',
  unverified:'No check-in location is set; this check-in is marked unverified.',geoNeed:'Please allow location access and try again.',
  distLabel:'Distance',allowR:'Allowed radius',unverifiedTag:'Location unverified',inRange:'Inside check-in area',
  fail:'Failed: ',net:'Network error, please try again',bad:'Wrong ID or password',
  lang:'Language',bindWait:'Binding this phone…',bindOk:'This phone is bound. Opening this page will take you straight to check-in.',bindExpired:'This bind link has expired. Ask a supervisor for a new one.',bindUsed:'This bind link was already used. Ask a supervisor for a new one.',bindMissing:'Bind link not found.',bindRevoked:'This bind was cancelled. Ask a supervisor for a new one.',bindAnon:'Device binding is not enabled. Use Google or your ID and password.',bindNeedOut:'Please sign out first, then scan on this phone.',left:'This number has left and cannot check in. Ask a supervisor to restore, then bind a new phone.',boundTag:'This device is bound',payTitle:'Today’s payout',payHint:'Please confirm you received today’s cash.',payNone:'No payout record yet today.',payOk:'Confirm received',payBad:'Amount is wrong',payNote:'Add a short note if the amount is wrong',payConfirmed:'You confirmed receipt of',payDisputed:'A dispute was sent. Please wait.',payNeedNote:'Please add a short note if the amount is wrong.',payRecent:'Recent confirmations',payNet:'Net pay',payTai:'Table pay',payIntro:'Agency fee',payHold:'Counter deposit returned',payTipHold:'Tips held at counter',paySubsidy:'Shop top-up',payOrderBonus:'Booking bonus',payOldAdj:'Advance / deduction / bonus',payManual:'Manual difference',checkinBtn:'Check in',earlyOff:'Leave early',normalOff:'Clock out',earlyOk:'Early leave recorded.',normalOk:'Clock-out recorded.',earlyReason:'Reason (optional)',statEarly:'Left early today',statNormal:'Clocked out today',cancelOff:'Cancel check-in'},
 th:{brand:'เช็กอินพนักงาน',login:'เข้าสู่ระบบเพื่อเช็กอิน',id:'รหัสพนักงาน',pw:'รหัสผ่าน',go:'เข้าสู่ระบบ',google:'เข้าสู่ระบบด้วย Google',apple:'เข้าสู่ระบบด้วย Apple',or:'หรือใช้รหัสและรหัสผ่าน',
  wait:'บัญชีถูกสร้างแล้ว รอผู้จัดการอนุมัติ',editName:'แก้ชื่อที่แสดง',namePh:'ชื่อที่แสดง',saveName:'บันทึกชื่อ',saved:'อัปเดตชื่อแล้ว',
  out:'ออกจากระบบ',hello:'สวัสดี ',today:'วันทำการ',clock:'ตอนนี้',on:'เช็กอิน',off:'ยกเลิกเช็กอิน',
  onOk:'เช็กอินแล้ว รอลูกค้าหรือร้านเลือกก่อน จะไม่ถูกจัดเข้าโต๊ะแรกอัตโนมัติ',
  offOk:'ยกเลิกเช็กอินแล้ว',
  offHold:'วันนี้มีรอบงานแล้ว ยกเลิกเองไม่ได้ ได้แจ้งหัวหน้าแล้ว',
  noLink:'บัญชียังไม่ได้ผูกหมายเลขพนักงาน',
  pending:'รออนุมัติ',disabled:'บัญชีถูกปิด',
  notGirl:'นี่ไม่ใช่บัญชีพนักงานต้อนรับ',
  staffMode:'เช็กอินให้พนักงาน',
  staffHint:'นี่คือหน้าเช็กอิน จะไม่พาบัญชีพนักงานไประบบหลัก คุณเช็กอินให้ได้ หรือเปิดระบบหลัก',
  pickGirl:'เลือกพนักงาน',
  pickFirst:'กรุณาเลือกพนักงานก่อน',
  forHer:'ทำแทน ',
  openMain:'เปิดระบบหลัก',
  todayList:'รายชื่อวันนี้',
  testSelf:'เช็กอินด้วย身分ทดสอบ',
  testSelfHint:'บันทึกทดสอบ จะไม่เข้าสู่รายการจริง',
  needLogin:'กรุณาเข้าสู่ระบบ',statOn:'เช็กอินวันนี้แล้ว',statOff:'ยังไม่ได้เช็กอิน',
  myTai:'จำนวนโต๊ะของฉัน',noTai:'วันนี้ยังไม่มีโต๊ะ',hist:'ประวัติ',
  tai:'โต๊ะ',priv:'ส่วนตัว',order:'จอง',when:'เวลา',empty:'ไม่มีข้อมูล',
  closed:'ยังไม่เปิดเช็กอิน',locating:'กำลังขอตำแหน่ง…',tooFar:'คุณอยู่นอกระยะเช็กอิน',
  unverified:'ยังไม่ได้ตั้งตำแหน่งเช็กอิน รายการนี้จะถูกทำเครื่องหมายว่ายังไม่ตรวจตำแหน่ง',geoNeed:'กรุณาอนุญาตการระบุตำแหน่งแล้วลองใหม่',
  distLabel:'ระยะ',allowR:'รัศมีที่อนุญาต',unverifiedTag:'ยังไม่ตรวจตำแหน่ง',inRange:'อยู่ในระยะเช็กอิน',
  fail:'ล้มเหลว: ',net:'เน็ตมีปัญหา ลองใหม่',bad:'รหัสหรือรหัสผ่านผิด',
  lang:'ภาษา',bindWait:'กำลังผูกโทรศัพท์นี้…',bindOk:'ผูกเครื่องแล้ว ครั้งหน้าเปิดหน้านี้จะเข้าเช็กอินทันที',bindExpired:'ลิงก์หมดอายุแล้ว ให้หัวหน้าสร้างใหม่',bindUsed:'ลิงก์นี้ใช้ไปแล้ว ให้หัวหน้าสร้างใหม่',bindMissing:'ไม่พบลิงก์ผูกเครื่อง',bindRevoked:'การผูกถูกยกเลิก ให้หัวหน้าสร้างใหม่',bindAnon:'ยังไม่เปิดการผูกเครื่อง ใช้ Google หรือรหัส',bindNeedOut:'ให้ออกจากระบบก่อน แล้วสแกนด้วยโทรศัพท์นี้',left:'หมายเลขนี้ลาออกแล้ว เช็กอินไม่ได้ ให้หัวหน้าคืนสถานะแล้วผูกเครื่องใหม่',boundTag:'เครื่องนี้ผูกแล้ว',payTitle:'รับเงินวันนี้',payHint:'กรุณายืนยันว่าหัวหน้าได้มอบเงินของวันนี้ให้คุณแล้ว',payNone:'วันนี้ยังไม่มีรายการจ่ายเงิน เมื่อหัวหน้าทำเครื่องหมายว่าจ่ายแล้ว จะแสดงจำนวนเงินที่นี่',payOk:'ยืนยันว่าได้รับเงินแล้ว',payBad:'จำนวนเงินไม่ถูกต้อง',payNote:'หมายเหตุ หากจำนวนเงินไม่ถูกต้อง',payConfirmed:'คุณยืนยันแล้วว่าได้รับ',payDisputed:'ส่งข้อโต้แย้งแล้ว กรุณารอการดำเนินการ',payNeedNote:'หากจำนวนเงินไม่ถูกต้อง กรุณากรอกหมายเหตุสั้นๆ',payRecent:'การยืนยันล่าสุด',payNet:'รับสุทธิ',payTai:'ค่าโต๊ะ',payIntro:'ค่าแนะนำ',payHold:'เงินฝากเคาน์เตอร์',payTipHold:'ทิปฝากเคาน์เตอร์',paySubsidy:'ร้านสนับสนุนเพิ่ม',payOrderBonus:'โบนัสจอง',payOldAdj:'เบิก / หัก / โบนัส',payManual:'ส่วนต่างกรอกมือ',checkinBtn:'เช็กอิน',earlyOff:'เลิกงานก่อน',normalOff:'เลิกงานตามเวลา',earlyOk:'บันทึกว่าเลิกงานก่อนแล้ว',normalOk:'บันทึกว่าเลิกงานแล้ว',earlyReason:'เหตุผล (ไม่บังคับ)',statEarly:'วันนี้เลิกงานก่อนแล้ว',statNormal:'วันนี้เลิกงานแล้ว',cancelOff:'ยกเลิกเช็กอิน'}
};
const LANGS=[['zh','中文'],['vi','Tiếng Việt'],['en','English'],['th','ไทย']];
function detectLang(){return 'zh'}
let lang='zh';
const T=k=>(I18N[lang]&&I18N[lang][k])||I18N.zh[k]||k;

const G={user:null,prof:null,cfg:{},checkin:null,hist:[],day:'',unsub:[],msg:''};
const dkey=d=>{d=new Date(d);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const cutM=()=>{const m=String((G.cfg.dayCut||'07:10')).match(/^(\d{1,2})(?::(\d{2}))?$/);return m?+m[1]*60+(+(m[2]||0)):430};
const bizDay=ts=>dkey((ts??Date.now())-cutM()*60000);
const hm=ts=>new Date(ts).toLocaleTimeString('zh-TW',{hour12:false,hour:'2-digit',minute:'2-digit'});

function girlIdOf(p){return String((p&&(p.girlId||(/^\d{1,3}$/.test(String(p.staffId||''))?p.staffId:'')))||'').trim()}
function bindParam(){try{return (new URLSearchParams(location.search).get('bind')||'').trim()}catch(e){return ''}}
function clearBindParam(){try{history.replaceState({},'',location.pathname+(location.hash||''))}catch(e){}}
function bindErr(e){
  const m=String((e&&e.message)||e||'');
  const c=String((e&&e.code)||'');
  if(m==='bind-expired'||m.indexOf('expired')>=0)return T('bindExpired');
  if(m==='bind-used')return T('bindUsed');
  if(m==='bind-missing')return T('bindMissing');
  if(m==='bind-revoked'||m==='bind-left')return T('bindRevoked');
  if(c==='auth/operation-not-allowed')return T('bindAnon');
  if(m==='bind-none')return T('bindRevoked');
  return T('fail')+(c||m);
}
function taipeiStamp(){return new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})}
function tri(k){
  const zh=T(k);
  const vi=(I18N.vi&&I18N.vi[k])||'';
  const th=(I18N.th&&I18N.th[k])||'';
  return `<div>${esc(zh)}</div>${vi?`<div class=vi>${esc(vi)}</div>`:''}${th?`<div style="font-size:12px;color:#9a8;margin-top:2px">${esc(th)}</div>`:''}`;
}
function yen(v){const n=Math.round(+v||0),s=n<0?'-':'';return s+Math.abs(n).toLocaleString('zh-Hant')}
function payoutTotal(rec){
  const adj=(rec&&rec.adjustments)||[];
  return Math.round(+(rec&&rec.amount||0)+adj.reduce((a,x)=>a+(+x.amt||0),0));
}
function payoutIdOf(day,id,bid){return String(day)+'_girl_'+String(id)+'_'+(bid||'xindian')}
function shiftDay(day,n){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
async function claimBind(u,token){
  const ref=doc(db,'girlBindTokens',token);
  const snap=await getDoc(ref);
  if(!snap.exists())throw new Error('bind-missing');
  const t0=snap.data()||{};
  if(t0.revoked)throw new Error('bind-revoked');
  if(t0.used)throw new Error('bind-used');
  if(+t0.expiresAtMs<Date.now())throw new Error('bind-expired');
  const girlId=String(t0.girlId||'');
  const branchId=String(t0.branchId||'xindian');
  const name=String(t0.name||girlId);
  await runTransaction(db,async tr=>{
    const fresh=await tr.get(ref);
    if(!fresh.exists())throw new Error('bind-missing');
    const d=fresh.data()||{};
    if(d.revoked)throw new Error('bind-revoked');
    if(d.used)throw new Error('bind-used');
    if(+d.expiresAtMs<Date.now())throw new Error('bind-expired');
    tr.update(ref,{used:true,usedAt:Date.now(),usedBy:u.uid});
    tr.set(doc(db,'girlBinds',u.uid),{
      uid:u.uid,girlId,branchId,name,token,boundAt:Date.now(),atTaipei:taipeiStamp(),
      ua:(navigator.userAgent||'').slice(0,400),
      platform:/iPhone|iPad/.test(navigator.userAgent)?'ios':(/Android/.test(navigator.userAgent)?'android':'other'),
      disabled:false
    });
    tr.set(doc(db,'users',u.uid),{
      staffId:girlId,girlId,branchId,name,role:'小姐',rank:1,disabled:false,gone:false,
      bind:true,boundAt:Date.now(),createdAt:Date.now(),provider:'anonymous',email:''
    });
  });
  try{
    await addDoc(collection(db,'girlBindLog'),{
      at:Date.now(),atTaipei:taipeiStamp(),action:'bind',girlId,branchId,name,tokenId:token,uid:u.uid,
      ua:(navigator.userAgent||'').slice(0,200)
    });
  }catch(e){}
  clearBindParam();
}
function isStaff(p){const r=p&&p.role;return r==='少爺'||r==='幹部'||r==='經理'||r==='店長'||r==='老闆'||r==='特殊'}
function isCadre(p){const r=p&&p.role;return r==='幹部'||r==='經理'||r==='店長'||r==='老闆'||r==='特殊'}
function canUseGirlPage(p){return !!(p&&(p.role==='小姐'||p.role==='pending'||isStaff(p)))}
function wrongRoleCopy(p){const r=(p&&p.role)||'';const room=String((p&&p.room)||String((p&&p.staffId)||'').replace(/^room-?/i,'')||'');if(r==='room')return{zh:'此裝置目前以「'+(room||'?')+' 包廂平板」登入。小姐報班請先登出，再改用小姐帳號。',vi:'Thiết bị này đang đăng nhập tài khoản máy tính bảng phòng '+(room||'?')+'. Để điểm danh, hãy đăng xuất rồi dùng tài khoản tiếp viên.'};const who=esc((p&&(p.name||p.staffId))||r||'');return{zh:'此裝置目前登入的不是小姐或幹部帳號（'+who+'）。小姐報班請先登出，再改用小姐帳號。',vi:'Thiết bị này đang đăng nhập tài khoản không phải tiếp viên hoặc cán bộ. Hãy đăng xuất rồi dùng tài khoản tiếp viên.'}}

function langsBar(){
  const el=$('langs'); if(!el)return;
  el.innerHTML='<span class="bi">中文 / Tiếng Việt</span>';
  el.onclick=null;
}

function loginUI(msg, wrongProf){
  if(msg)loginHold=msg;
  $('ov').style.display='flex';
  $('who').textContent='';
  $('brand').textContent=T('brand');
  const w=wrongProf?wrongRoleCopy(wrongProf):null;
  const shown=msg||(!wrongProf&&loginHold)||googleHint()||'';
  $('ov').innerHTML=`<div class=box><h2>${T('login')}<span class=vi>Đăng nhập điểm danh</span></h2>
    ${w?`<div class=warn id=wrongRole data-no-i18n><b>${esc(w.zh)}</b><span class=vi>${esc(w.vi)}</span></div>
      ${wrongProf&&wrongProf.role==='room'?`<p><a href="../guest.html">開啟包廂客人頁<span class=vi>Mở trang khách phòng</span></a></p>`:`<p><a href="../index.html">開啟排檯主程式<span class=vi>Mở hệ thống xếp bàn chính</span></a></p>`}
      <button class="btn s" id=gSwitch type=button data-no-i18n>登出／切換帳號<span class=vi>Đăng xuất / Đổi tài khoản</span></button>`:''}
    ${shown?`<p class=err>${esc(shown)}</p>`:''}
    <button class="btn g" id=gGo type=button>${T('google')}</button>
    <p style="text-align:center;color:#887;font-size:13px;margin:10px 0">${T('or')}</p>
    <input id=sId placeholder="${T('id')}" autocapitalize=none autocomplete=username>
    <input id=sPw type=password placeholder="${T('pw')}" autocomplete=current-password>
    <button class=btn id=sGo type=button>${T('go')}</button>
    ${isStandalone()?`<p style="color:#9ab;font-size:13px;margin:14px 0 0">你現在用的是主畫面 App。請直接點 Google 登入（會開彈窗）。若沒有顯示 ${APP_VER}，請刪掉圖示，用 Safari 打開再重新加入。</p>`:''}
    <p style="text-align:center;color:#667;font-size:12px;margin:14px 0 0">${APP_VER}${isStandalone()?' · 主畫面 App':''}</p>
  </div>`;
  const go=async()=>{try{$('sGo').disabled=true;if(auth.currentUser){G._switch=true;try{await signOut(auth)}finally{G._switch=false}}await signInWithEmailAndPassword(auth,mail($('sId').value),$('sPw').value)}catch(e){G._switch=false;loginUI(e.code=='auth/network-request-failed'?T('net'):T('bad'),wrongProf)}};
  $('sGo').onclick=go;$('sPw').onkeydown=e=>{if(e.key==='Enter')go()};
  $('gGo').onclick=async()=>{try{if(auth.currentUser){G._switch=true;try{await signOut(auth)}finally{G._switch=false}}}catch(_){G._switch=false}social('google')};
  const sw=$('gSwitch');if(sw)sw.onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}

function socialErr(e){
  const c=(e&&e.code)||'';
  const m=(e&&e.message)||'';
  if(c==='auth/operation-not-allowed')return 'Google 登入尚未在 Firebase 開啟（'+c+'）。請用編號密碼。';
  if(c==='auth/unauthorized-domain')return '這個網址尚未列入授權網域（'+c+'）。請用編號密碼。';
  if(c==='auth/network-request-failed')return '網路連不上 Google 登入（'+c+'）。請稍後再試，或用編號密碼。';
  if(c==='auth/popup-blocked')return '瀏覽器擋住了 Google 彈窗（'+c+'）。請允許後再試，或用編號密碼。';
  if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return '已取消 Google 登入（'+c+'）。請再試一次，或用編號密碼。';
  return 'Google 登入失敗：'+(c||m||'未知錯誤')+'。請再試一次，或用編號密碼。';
}
async function logLoginFail(code,err){
  try{
    await addDoc(collection(db,'loginFails'),{
      atMs:Date.now(),atTaipei:new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}),
      type:'google-fail',code:String(code||(err&&err.code)||'').slice(0,80),
      message:String((err&&(err.message||err))||code||'').slice(0,300),
      userAgent:(navigator.userAgent||'').slice(0,400),
      device:'girl'+(isStandalone()?' standalone':''),
      standalone:isStandalone(),ver:APP_VER,page:'girl'
    });
  }catch(e){}
}
async function social(kind){
  if(kind==='apple')return loginUI('目前僅提供 Google 與編號密碼登入。');
  const hint=googleHint();
  if(hint)return loginUI(hint);
  const p=new GoogleAuthProvider();
  try{
    try{await signInWithPopup(auth,p);return}
    catch(e){
      const c=e.code||'';
      if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request'){loginUI(socialErr(e));logLoginFail(c,e);return}
      if(!(c==='auth/popup-blocked'||c==='auth/operation-not-supported-in-this-environment'||c==='auth/web-storage-unsupported')){loginUI(socialErr(e));logLoginFail(c,e);return}
    }
    try{sessionStorage.setItem('paitai-google-redirect','1')}catch(e){}
    loginUI('彈窗無法使用，改為跳轉到 Google。完成後會回到本頁…');
    await signInWithRedirect(auth,p);
  }catch(e){
    const c=e.code||'';
    loginUI(socialErr(e));
    logLoginFail(c,e);
  }
}

async function ensurePending(u){
  if(isKtGoogle(u)&&u.uid!==KT_UID)throw new Error('kt-google-must-link');
  if(u.isAnonymous){
    const s=await getDoc(doc(db,'users',u.uid));
    if(s.exists()){
      const p=s.data()||{};
      if(p.disabled||p.gone)throw new Error(p.gone||p.bind?'bind-left':'bind-revoked');
      return p;
    }
    const b=await getDoc(doc(db,'girlBinds',u.uid));
    if(b.exists()&&b.data().disabled!=true)return {staffId:b.data().girlId,girlId:b.data().girlId,branchId:b.data().branchId,name:b.data().name||b.data().girlId,role:'小姐',rank:1,bind:true};
    throw new Error('bind-none');
  }
  const s=await getDoc(doc(db,'users',u.uid));
  if(s.exists())return s.data();
  const name=(u.displayName||(u.email||'').split('@')[0]||'新朋友').slice(0,40);
  const staffId=('g-'+u.uid.slice(0,10)).toLowerCase();
  const rec={staffId,name,role:'pending',rank:0,disabled:false,createdAt:Date.now(),provider:u.providerData.map(p=>p.providerId).join(','),email:u.email||''};
  await setDoc(doc(db,'users',u.uid),rec);
  return rec;
}

function stop(){G.unsub.forEach(f=>f());G.unsub=[]}

onAuthStateChanged(auth,async u=>{
  if(G._switch)return;
  stop();G.user=u;G.prof=null;G.checkin=null;G.hist=[];G.staffMode=false;
  if(!u){
    if(!authGateDone){
      loginUI('正在確認登入狀態…');
      await authGate;
      if(G._switch)return;
      if(auth.currentUser)return;
      if(loginHold==='正在確認登入狀態…'||loginHold.indexOf('改為跳轉到 Google')>=0||loginHold==='正在前往 Google，完成後會自動回到本頁…')loginHold='';
    }
    try{
      if(sessionStorage.getItem('paitai-google-redirect')==='1'){
        sessionStorage.removeItem('paitai-google-redirect');
        if(!auth.currentUser){
          loginHold='Google 登入沒有完成（redirect-lost）。請再點 Google 登入（會開彈窗），或用 Safari 打開，或用編號密碼。';
          logLoginFail('redirect-lost','redirect returned no user');
        }
      }
    }catch(e){}
    const tok=bindParam();
    if(tok){
      loginUI(T('bindWait'));
      try{await signInAnonymously(auth)}catch(e){loginUI(bindErr(e))}
      return;
    }
    loginUI();draw();return
  }
  loginHold='';
  if(isKtGoogle(u)&&u.uid!==KT_UID){loginHold='這個 Google 帳號應與 kt（冠廷）合併。請先用 kt 編號密碼登入主系統，再按「綁定 Google」。';await signOut(auth);loginUI(loginHold);return}
  const tok=bindParam();
  if(tok){
    if(!u.isAnonymous){
      loginUI(T('bindNeedOut'));
      return;
    }
    try{
      loginUI(T('bindWait'));
      await claimBind(u,tok);
    }catch(e){
      loginUI(bindErr(e));
      try{await signOut(auth)}catch(_){}
      return;
    }
  }
  let p=null;
  try{p=await ensurePending(u)}catch(e){
    const kt=String(e&&e.message||'').includes('kt-google-must-link');
    loginHold=kt?'這個 Google 帳號應與 kt（冠廷）合併。請先用 kt 編號密碼登入主系統，再按「綁定 Google」。':bindErr(e);
    await signOut(auth);loginUI(loginHold);return
  }
  if(!p){await signOut(auth);loginUI(T('needLogin'));return}
  if(p.disabled||p.gone){G.prof=p;drawDisabled(p.gone||p.bind);return}
  // 絕不離開報班頁（即使本機已登入房間平板或帶著 ?t= 客人 QR 參數）
  if(!canUseGirlPage(p)){loginUI('',p);draw();return}
  G.prof=p;G.staffMode=isCadre(p);
  $('ov').style.display=p.role==='pending'?'flex':'none';
  subs();draw();
});

function subs(){
  const f=e=>console.warn(e);
  G.unsub.push(onSnapshot(doc(db,'config','settings'),s=>{
    try{G.cfg=s.exists()?JSON.parse(s.data().cfg||'{}'):{}}catch(_){G.cfg={}}
    try{const raw=s.exists()?s.data().girlCheckinPlaces:null;G.places=typeof raw==='string'?JSON.parse(raw):(raw&&typeof raw==='object'?raw:{})}catch(_){G.places=G.places||{}}
    G.day=bizDay(Date.now());try{girlCatchUpRoll()}catch(e){}
    subMine();draw();
  },f));
  G.unsub.push(onSnapshot(doc(db,'config','roster'),s=>{
    try{let n=s.exists()?s.data().names:null;if(typeof n==='string')n=JSON.parse(n);const bid=(G.prof&&G.prof.branchId)||'xindian';const nested=n&&typeof n==='object'&&!Array.isArray(n)&&n[bid]&&typeof n[bid]==='object';G.rosterNames=nested?n[bid]:(n&&typeof n==='object'?n:{})}catch(_){G.rosterNames=G.rosterNames||{}}
    draw(true);
  },f));
  if(G.staffMode){
    const day=()=>G.day||bizDay(Date.now());
    G.unsub.push(onSnapshot(doc(db,'days',day()),s=>{
      try{let raw=s.exists()?s.data().girls:null;if(typeof raw==='string')raw=JSON.parse(raw);if(typeof raw==='string')raw=JSON.parse(raw);G.roster=Array.isArray(raw)?raw:[]}catch(_){G.roster=G.roster||[]}
      if(!Array.isArray(G.roster))G.roster=[];
      draw(true);
    },f));
    G.unsub.push(onSnapshot(query(collection(db,'girlCheckin'),where('day','==',day())),qs=>{
      const L=[];qs.forEach(d=>L.push({id:d.id,...d.data()}));
      L.sort((a,b)=>(b.at||0)-(a.at||0));G.todayList=L;draw(true);
    },f));
  }
}
let mineUnsub=[];
function subMine(){
  mineUnsub.forEach(f=>f());mineUnsub=[];
  const id=girlIdOf(G.prof),day=G.day||bizDay(Date.now());
  if(!id||!G.prof||G.prof.role==='pending')return;
  const f=e=>console.warn(e);
  mineUnsub.push(onSnapshot(doc(db,'girlCheckin',day+'_'+id),s=>{G.checkin=s.exists()?s.data():null;draw(true)},f));
  // 小姐只能看自己當日台數（規則也擋歷史文件；不可用 girlId 查整段歷史）
  mineUnsub.push(onSnapshot(doc(db,'girlHist',day+'_'+id),s=>{
    const rec=s.exists()?s.data():null;
    G.hist=rec?[{id:s.id,...rec}]:[];
    draw(true);
  },f));
  const bid=(G.prof&&G.prof.branchId)||'xindian';
  mineUnsub.push(onSnapshot(doc(db,'payouts',payoutIdOf(day,id,bid)),s=>{
    G.payout=s.exists()?Object.assign({id:s.id},s.data()):null;
    if(G.payout){
      getDocs(collection(db,'payouts',s.id,'adjustments')).then(qs=>{
        G.payout.adjustments=qs.docs.map(d=>Object.assign({id:d.id},d.data()));
        draw(true);
      }).catch(()=>draw(true));
    }else draw(true);
  },f));
  loadPastPayouts(id,day,bid);
  try{
    if(G.user&&G.user.isAnonymous){
      updateDoc(doc(db,'girlBinds',G.user.uid),{
        lastSeen:Date.now(),lastAtTaipei:new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}),
        lastUa:(navigator.userAgent||'').slice(0,200)
      }).catch(()=>{});
    }
  }catch(e){}
}
async function loadPastPayouts(id,day,bid){
  const out=[];
  for(let i=1;i<=6;i++){
    const d=shiftDay(day,-i);
    try{
      const s=await getDoc(doc(db,'payouts',payoutIdOf(d,id,bid)));
      if(s.exists()){
        const rec=Object.assign({id:s.id},s.data());
        try{
          const adj=await getDocs(collection(db,'payouts',s.id,'adjustments'));
          rec.adjustments=adj.docs.map(x=>Object.assign({id:x.id},x.data()));
        }catch(e){rec.adjustments=[]}
        out.push(rec);
      }
    }catch(e){}
  }
  G.payoutPast=out;
  draw(true);
}
async function confirmMyPayout(dispute){
  const rec=G.payout;
  if(!rec||rec.status!=='paid')return;
  const note=String(($('payNote')&&$('payNote').value)||'').trim();
  if(dispute&&!note){G.msg=T('payNeedNote');G.msgVi=(I18N.vi&&I18N.vi.payNeedNote)||'';draw();return}
  if(!dispute&&!confirm(T('payOk')+' '+yen(payoutTotal(rec))+'？'))return;
  try{
    const now=Date.now();
    await updateDoc(doc(db,'payouts',rec.id),{
      status:dispute?'disputed':'confirmed',
      confirmedAt:now,confirmedAtTaipei:taipeiStamp(),
      confirmUid:G.user?G.user.uid:'',
      confirmMethod:'self',
      confirmNote:note.slice(0,80),
      confirmUa:(navigator.userAgent||'').slice(0,200),
      updatedAt:now
    });
    try{
      await addDoc(collection(db,'payoutLog'),{
        at:now,atTaipei:taipeiStamp(),action:dispute?'dispute':'confirm',
        payoutId:rec.id,day:rec.day,kind:'girl',personId:rec.personId,
        amount:rec.amount,branchId:rec.branchId||'',method:'self',note:note.slice(0,80),
        by:G.user?G.user.uid:'',byName:(G.prof&&(G.prof.name||G.prof.girlId))||'',uid:G.user?G.user.uid:''
      });
    }catch(e){}
    G.msg=dispute?T('payDisputed'):(T('payConfirmed')+' '+yen(payoutTotal(rec))+' 元');
    G.msgVi=dispute?((I18N.vi&&I18N.vi.payDisputed)||''):((I18N.vi&&I18N.vi.payConfirmed)||'');
  }catch(e){G.msg=T('fail')+(e.code||e.message);G.msgVi=''}
  draw();
}

async function setName(){
  const n=prompt(T('namePh'),G.prof&&G.prof.name||'');
  if(n==null)return;
  const name=n.trim().slice(0,40);
  if(!name)return;
  try{
    await updateDoc(doc(db,'users',G.user.uid),{name});
    if(auth.currentUser)updateProfile(auth.currentUser,{displayName:name}).catch(()=>{});
    G.prof={...G.prof,name};G.msg=T('saved');draw();
  }catch(e){G.msg=T('fail')+(e.code||e.message);draw()}
}


function placesOfBranch(bid){
  bid=bid||((G.prof&&G.prof.branchId)||'xindian');
  const all=G.places&&typeof G.places==='object'?G.places:{};
  const src=all[bid]&&typeof all[bid]==='object'?all[bid]:{};
  const locs=Array.isArray(src.locations)?src.locations.filter(x=>x&&isFinite(+x.lat)&&isFinite(+x.lng)):[];
  return {open:src.open===false?false:true,locations:locs};
}
function distanceM(a,b,c,d){
  if([a,b,c,d].some(v=>typeof v!=='number'||!isFinite(v)))return null;
  const R=6371008.8,r=x=>x*Math.PI/180,dLat=r(c-a),dLng=r(d-b);
  const x=Math.sin(dLat/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(x)));
}
function nearestPlace(lat,lng,locs){
  let best=null;
  (locs||[]).forEach(loc=>{
    const d=distanceM(lat,lng,+loc.lat,+loc.lng);
    if(d==null)return;
    const r=isFinite(+loc.radiusM)&&+loc.radiusM>0?+loc.radiusM:100;
    if(!best||d<best.distM)best={loc,distM:d,radiusM:r,inRange:d<=r};
  });
  return best;
}
function getPosition(){
  return new Promise(resolve=>{
    if(!navigator.geolocation)return resolve({error:T('geoNeed')});
    navigator.geolocation.getCurrentPosition(
      p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:Math.round(p.coords.accuracy||0),posTs:Math.round(p.timestamp||0)}),
      e=>resolve({error:T('geoNeed')}),
      {enableHighAccuracy:true,timeout:20000,maximumAge:0});
  });
}

async function punch(action,forId){
  const staff=isCadre(G.prof);
  const g=staff?(G.roster||[]).find(x=>String(x.id)===String(forId||G.pickId)) : G.prof;
  const id=staff?String(forId||G.pickId||'').trim():girlIdOf(G.prof);
  if(!id){G.msg=staff?T('pickFirst'):T('noLink');G.msgVi='';draw();return}
  if(!staff&&G.prof&&(G.prof.gone||G.prof.disabled)){G.msg=T('left');G.msgVi=(I18N.vi&&I18N.vi.left)||'';draw();return}
  const isIn=action===true||action==='in'||action==='on';
  const isCancel=action===false||action==='cancel'||action==='off';
  const isEarly=action==='early';
  const isNormal=action==='normal';
  const isClockOut=isEarly||isNormal;
  const day=bizDay(Date.now());
  G.day=day;
  const bid=(G.prof&&G.prof.branchId)||'xindian';
  const plc=placesOfBranch(bid);
  const rec={
    uid:G.user.uid,girlId:id,name:staff?((g&&(g.name||g.nm))||id):(G.prof.name||id),day,on:!!isIn,at:Date.now(),
    src:staff?'staff':'self',by:staff?(G.prof.name||G.prof.staffId||''):'',tz:'Asia/Taipei',
    branchId:bid
  };
  if(rec.name==='特殊')rec.name='冠廷';
  if(staff&&(G.prof.girlId||G.prof.test)&&String(id)===String(G.prof.girlId||'T57')){rec.test=true;rec.src='test'}
  if(staff){rec.geoStatus='staff'}

  async function attachGeo(prefix,required){
    if(staff)return true;
    if(plc.open===false&&isIn){G.msg=T('closed');G.msgVi=(I18N.vi&&I18N.vi.closed)||'';draw();return false}
    const needGeo=!!(plc.locations&&plc.locations.length);
    if(isIn){G.msg=T('locating');G.msgVi=(I18N.vi&&I18N.vi.locating)||'';draw()}
    const pos=await getPosition();
    if(required&&needGeo&&pos.error){G.msg=pos.error||T('geoNeed');G.msgVi=(I18N.vi&&I18N.vi.geoNeed)||'';draw();return false}
    if(!pos.error&&isFinite(pos.lat)&&isFinite(pos.lng)){
      rec[prefix+'lat']=+pos.lat.toFixed(7);rec[prefix+'lng']=+pos.lng.toFixed(7);rec[prefix+'accuracy']=pos.accuracy||0;rec[prefix+'posTs']=pos.posTs||Date.now();
      if(needGeo){
        const near=nearestPlace(pos.lat,pos.lng,plc.locations);
        const dist=near?Math.round(near.distM):null;
        rec[prefix+'distM']=dist;rec[prefix+'inRange']=!!(near&&near.inRange);
        rec[prefix+'locId']=near&&near.loc&&near.loc.id||'';rec[prefix+'locName']=near&&near.loc&&near.loc.name||'';
        rec[prefix+'radiusM']=near?near.radiusM:100;
        if(prefix===''){
          rec.lat=rec[prefix+'lat'];rec.lng=rec[prefix+'lng'];rec.accuracy=rec[prefix+'accuracy'];rec.posTs=rec[prefix+'posTs'];
          rec.distM=dist;rec.inRange=rec.inRange;rec.locId=rec.locId;rec.locName=rec.locName;rec.radiusM=rec.radiusM;
        }
        if(required&&(!near||!near.inRange)){
          rec.flags=['超出範圍'];rec.geoStatus='outside';
          const d=dist!=null?dist:'—',r=near?near.radiusM:100;
          G.msg=T('tooFar')+'（'+T('distLabel')+' '+d+' 公尺，'+T('allowR')+' '+r+' 公尺）';
          G.msgVi=((I18N.vi&&I18N.vi.tooFar)||'')+' ('+d+' m / '+r+' m)';
          G.geoErr={dist:d,radius:r};draw();return false;
        }
        rec[prefix+'geoStatus']=(near&&near.inRange)?'ok':'outside';
        if(prefix===''){rec.flags=[];rec.geoStatus='ok'}
      }else if(prefix===''){
        rec.flags=['未驗證位置'];rec.geoStatus='unverified';rec.inRange=null;rec.distM=null;
      }else{
        rec[prefix+'geoStatus']='unverified';
      }
    }else if(prefix===''){
      rec.flags=['未驗證位置'];rec.geoStatus='unverified';
    }
    return true;
  }

  if(isIn&&!staff){
    if(!(await attachGeo('',true)))return;
  }
  if(isClockOut&&!staff){
    await attachGeo('off',false);
    rec.offLat=rec.offlat;rec.offLng=rec.offlng;rec.offAccuracy=rec.offaccuracy;rec.offDistM=rec.offdistM;rec.offInRange=rec.offinRange;rec.offLocName=rec.offlocName;rec.offGeoStatus=rec.offgeoStatus;
  }

  if(isCancel){rec.on=false;rec.cancelAt=Date.now();rec.cancelReq=true;rec.offKind=null}
  if(isClockOut){
    rec.on=false;rec.cancelReq=false;rec.offKind=isEarly?'early':'normal';rec.offAt=Date.now();
    rec.offSrc=rec.src;rec.offBy=rec.by||((G.prof&&(G.prof.name||G.prof.staffId))||'');
    if(rec.offBy==='特殊')rec.offBy='冠廷';
    const reasonEl=document.getElementById('offReason');
    rec.offReason=reasonEl?String(reasonEl.value||'').trim().slice(0,200):(G.offReason||'');
  }
  try{
    await setDoc(doc(db,'girlCheckin',day+'_'+id),rec,{merge:true});
    if(isIn){
      G.msg=rec.geoStatus==='unverified'?T('onOk')+'（'+T('unverifiedTag')+'）':T('onOk');
      G.msgVi=rec.geoStatus==='unverified'?((I18N.vi&&I18N.vi.onOk)||'')+' ('+((I18N.vi&&I18N.vi.unverifiedTag)||'')+')':((I18N.vi&&I18N.vi.onOk)||'');
    }else if(isClockOut){
      G.msg=isEarly?T('earlyOk'):T('normalOk');
      G.msgVi=isEarly?((I18N.vi&&I18N.vi.earlyOk)||''):((I18N.vi&&I18N.vi.normalOk)||'');
    }else{
      G.msg=T('offOk');
      G.msgVi=(I18N.vi&&I18N.vi.offOk)||'';
    }
    G.geoErr=null;
  }catch(e){G.msg=T('fail')+(e.code||e.message);G.msgVi=''}
  draw();
}

function triBtn(labelKey){
  const zh=T(labelKey);
  const vi=(I18N.vi&&I18N.vi[labelKey])||'';
  const th=(I18N.th&&I18N.th[labelKey])||'';
  return esc(zh)+(vi?`<span class=vi>${esc(vi)}</span>`:'')+(th?`<span class=th>${esc(th)}</span>`:'');
}

function payItemText(it){
  const map={tai:'payTai',intro:'payIntro',hold:'payHold',tipHold:'payTipHold',subsidy:'paySubsidy',order:'payOrderBonus',adj:'payOldAdj',manual:'payManual'};
  const key=map[it&&it.key];
  if(!key)return esc((it&&it.label)||'');
  const zh=T(key);
  const vi=(I18N.vi&&I18N.vi[key])||it.labelVi||'';
  const th=(I18N.th&&I18N.th[key])||it.labelTh||'';
  return esc(zh)+(vi?`<span class=vi>${esc(vi)}</span>`:'')+(th?`<div style="font-size:12px;color:#9a8;margin-top:2px">${esc(th)}</div>`:'');
}
function payCardHtml(day){
  const rec=G.payout;
  const past=G.payoutPast||[];
  const items=rec&&Array.isArray(rec.breakdown)?rec.breakdown:[];
  const adj=rec&&Array.isArray(rec.adjustments)?rec.adjustments:[];
  let body='';
  if(!rec){
    body=`<p class=hint>${tri('payNone')}</p>`;
  }else{
    const st=rec.status||'unpaid';
    const stZh=st==='confirmed'?T('payConfirmed'):st==='disputed'?T('payDisputed'):st==='paid'?T('payHint'):T('payNone');
    body=`<div style="font-size:13px;color:#9ab;margin-top:4px">${tri('payNet')}</div><div style="font-size:28px;margin:8px 0"><b>${yen(payoutTotal(rec))} 元</b></div>
      ${items.map(it=>`<div class=row><span>${payItemText(it)}</span><b>${yen(it.amt)}</b></div>`).join('')}
      ${adj.map(a=>`<div class=hint>調整 ${yen(a.amt)}　${esc(a.reason||'')}</div>`).join('')}
      ${st==='paid'?`<p class=hint>${tri('payHint')}</p>
        <label style="display:block;margin:10px 0 6px">${tri('payNote')}</label>
        <input id=payNote maxlength=80 style="width:100%;min-height:44px">
        <button class="big b-on" type=button id=payOk style="margin-top:8px">${tri('payOk')}</button>
        <button class="big b-off" type=button id=payBad>${tri('payBad')}</button>`
        :st==='confirmed'?`<p class=ok>${tri('payConfirmed')} ${yen(payoutTotal(rec))} 元${rec.confirmedAt?' · '+hm(rec.confirmedAt):''}</p>`
        :st==='disputed'?`<p class=warn>${tri('payDisputed')}${rec.confirmNote?'（'+esc(rec.confirmNote)+'）':''}</p>`
        :`<p class=hint>${tri('payNone')}</p>`}`;
  }
  const hist=past.map(r=>`<div class=row><span>${esc(r.day)}</span><span>${yen(payoutTotal(r))}</span></div>`).join('');
  return `<div class=card>
    <h2>${tri('payTitle')}（${esc(day)}）</h2>
    ${body}
    ${hist?`<h3 style="margin-top:12px">${tri('payRecent')}</h3>${hist}`:''}
  </div>`;
}

function drawDisabled(left){
  langsBar();
  $('brand').textContent=T('brand');
  $('who').textContent=(G.prof&&G.prof.name)||'';
  $('ov').style.display='flex';
  $('main').innerHTML='';
  const title=left?T('left'):T('disabled');
  const hint=left?('<p class=hint>'+T('left')+'<span class=vi>'+esc((I18N.vi&&I18N.vi.left)||'')+'</span></p>'):'<p class=hint>請找幹部或老闆處理。你仍可登出後改用其他帳號。<span class=vi>Hãy nhờ cán bộ hoặc chủ quán. Bạn vẫn có thể đăng xuất rồi dùng tài khoản khác.</span></p>';
  $('ov').innerHTML=`<div class=box><h2>${esc(title)}</h2>${hint}
    <button class="btn s" id=nOut type=button>${T('out')}</button></div>`;
  $('nOut').onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}
function draw(){
  langsBar();
  $('brand').textContent=T('brand');
  const p=G.prof;
  if(!p){$('main').innerHTML='';$('who').textContent='';return}
  $('who').textContent=(p.name||'')+(p.role==='pending'?' · '+T('pending'):(girlIdOf(p)?' · '+girlIdOf(p):''))+(p.bind?' · '+T('boundTag'):'');
  if(p.role==='pending'){
    $('ov').style.display='flex';
    $('ov').innerHTML=`<div class=box><h2>${T('pending')}</h2><p class=hint>${T('wait')}</p>
      <input id=nNm value="${esc(p.name||'')}" placeholder="${T('namePh')}">
      <button class=btn id=nSv type=button>${T('saveName')}</button>
      <button class="btn s" id=nOut type=button>${T('out')}</button></div>`;
    $('nSv').onclick=async()=>{const name=$('nNm').value.trim().slice(0,40);if(!name)return;try{await updateDoc(doc(db,'users',G.user.uid),{name});G.prof={...G.prof,name};G.msg=T('saved');draw()}catch(e){alert(T('fail')+(e.code||''))}};
    $('nOut').onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
    return;
  }
  $('ov').style.display='none';
  if(isCadre(G.prof)){drawStaff();return}
  if(isStaff(G.prof)&&!girlIdOf(p)){loginUI('',p);return}
  const day=G.day||bizDay(Date.now());
  const on=!!(G.checkin&&G.checkin.on);
  const hold=!!(G.checkin&&G.checkin.review==='需幹部處理'&&G.checkin.cancelReq&&!G.checkin.on===false?false:G.checkin&&G.checkin.review==='需幹部處理');
  // hold if review flag set after cancel attempt
  const blocked=!!(G.checkin&&G.checkin.review==='需幹部處理');
  const todayH=(G.hist||[]).find(h=>h.day===day)||((G.hist||[])[0]&&(G.hist[0].day===day||!G.hist[0].day)?G.hist[0]:null);
  const plc=placesOfBranch((p.branchId)||'xindian');
  const closed=plc.open===false;
  const geoNote=G.checkin&&G.checkin.geoStatus==='unverified'?T('unverifiedTag'):(G.checkin&&G.checkin.geoStatus==='ok'&&G.checkin.distM!=null?T('inRange')+' · '+Math.round(G.checkin.distM)+' m':'');
  const msgWarn=G.msg&&(G.msg===T('closed')||G.msg===T('tooFar')||G.msg.startsWith(T('tooFar'))||G.msg===T('geoNeed')||G.msg===T('offHold')||G.msg.startsWith(T('fail'))||G.geoErr);
  $('main').innerHTML=`
    <div class=clock>${T('today')} <b>${esc(day)}</b> · ${T('clock')} ${hm(Date.now())}（07:10 ${lang==='zh'?'營業日分界':'cut'}）</div>
    <div class=card>
      <h2>${T('hello')}${esc(p.name||'')}</h2>
      <div class="${on?'ok':'hint'}">${on?T('statOn'):(G.checkin&&G.checkin.offKind==='early'?T('statEarly'):G.checkin&&G.checkin.offKind==='normal'?T('statNormal'):T('statOff'))}${G.checkin&&(on?G.checkin.at:G.checkin.offAt||G.checkin.at)?' · '+hm(on?G.checkin.at:(G.checkin.offAt||G.checkin.at)):''}${geoNote?' · '+esc(geoNote):''}</div>
      ${closed?`<div class=warn>${T('closed')}<span class=vi>${esc((I18N.vi&&I18N.vi.closed)||'')}</span></div>`:''}
      ${blocked?`<div class=warn>${T('offHold')}</div>`:''}
      ${G.msg?`<div class="${msgWarn?'warn':'ok'}">${esc(G.msg)}${G.msgVi?`<span class=vi>${esc(G.msgVi)}</span>`:''}</div>`:''}
      ${girlIdOf(p)?'':`<div class=warn>${T('noLink')}</div>`}
      ${!on?`<button class="big b-on" type=button id=bGo ${girlIdOf(p)&&!closed?'':'disabled'}>${triBtn('checkinBtn')}</button>`
        :`<button class="big b-early" type=button id=bEarly ${girlIdOf(p)?'':'disabled'}>${triBtn('earlyOff')}</button>
          <button class="big b-normal" type=button id=bNormal ${girlIdOf(p)?'':'disabled'}>${triBtn('normalOff')}</button>
          <label class=hint style="display:block;margin-top:8px">${T('earlyReason')}
            <input id=offReason type=text maxlength=200 placeholder="${esc(T('earlyReason'))}" style="width:100%;min-height:44px;margin-top:6px;box-sizing:border-box;font-size:16px;border-radius:10px;border:0;padding:8px">
          </label>
          <button class="btn s" type=button id=bCancel style="margin-top:8px;width:100%">${triBtn('cancelOff')}</button>`}
    </div>
    <div class=card>
      <h2>${T('myTai')}（${esc(day)}）</h2>
      ${todayH?`<div class=row><span>${T('tai')}</span><b>${+todayH.tai||0}</b></div>`:`<p class=hint>${T('noTai')}</p>`}
    </div>
    ${payCardHtml(day)}
    <div class=bar>
      <button type=button id=bName>${T('editName')}</button>
      <button type=button id=bOut>${T('out')}</button>
    </div>`;
  const bGo=$('bGo');if(bGo)bGo.onclick=()=>punch('in');
  const bEarly=$('bEarly');if(bEarly)bEarly.onclick=()=>punch('early');
  const bNormal=$('bNormal');if(bNormal)bNormal.onclick=()=>punch('normal');
  const bCancel=$('bCancel');if(bCancel)bCancel.onclick=()=>punch('cancel');
  const pOk=$('payOk');if(pOk)pOk.onclick=()=>confirmMyPayout(false);
  const pBad=$('payBad');if(pBad)pBad.onclick=()=>confirmMyPayout(true);
  $('bName').onclick=setName;
  $('bOut').onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}

function drawStaff(){
  const day=G.day||bizDay(Date.now());
  const bid=(G.prof&&G.prof.branchId)||'xindian';const roster=(G.roster||[]).filter(g=>g&&g.id&&!g.off&&!g.gone&&((g.branchId||'xindian')===bid));
  const list=G.todayList||[];
  const onIds=new Set(list.filter(x=>x.on).map(x=>String(x.girlId)));
  const pick=G.pickId||'';
  const picked=roster.find(g=>String(g.id)===String(pick));
  const nm=g=>{const id=String((g&&g.id)||'');const off=(G.rosterNames||{})[id]||(G.rosterNames||{})[id.padStart(2,'0')];return String(off||(g&&(g.name||g.nm))||'').replace(/^\s*\d+\s*號?\s*/,'')};
  $('who').textContent=(G.prof.name||'')+' · '+(G.prof.role==='特殊'?'冠廷':G.prof.role);
  $('main').innerHTML=`
    <div class=clock>${T('today')} <b>${esc(day)}</b> · ${T('clock')} ${hm(Date.now())}（07:10）</div>
    <div class=card>
      <h2>${T('staffMode')}</h2>
      <p class=hint>${T('staffHint')}</p>
      <p><a class="btn" href="../" style="display:inline-block;text-align:center;text-decoration:none;background:#3a8fe0">${T('openMain')}</a></p>
      <label style="display:block;margin:12px 0 6px">${T('pickGirl')}</label>
      <select id=gPick style="width:100%;min-height:48px;font-size:18px;border-radius:12px;border:0;padding:8px">
        <option value="">—</option>
        ${roster.map(g=>`<option value="${esc(g.id)}" ${String(g.id)===String(pick)?'selected':''}>${esc(g.id)} ${esc(nm(g))}${onIds.has(String(g.id))?' · '+T('statOn'):''}</option>`).join('')}
      </select>
      ${G.msg?`<div class=ok style="margin-top:8px">${esc(G.msg)}</div>`:''}
      <button class="big b-on" type=button id=bOn ${pick?'':'disabled'}>${T('forHer')}${triBtn('checkinBtn')}</button>
      <button class="big b-early" type=button id=bEarly ${pick?'':'disabled'}>${T('forHer')}${triBtn('earlyOff')}</button>
      <button class="big b-normal" type=button id=bNormal ${pick?'':'disabled'}>${T('forHer')}${triBtn('normalOff')}</button>
      <label class=hint style="display:block;margin-top:8px">${T('earlyReason')}
        <input id=offReason type=text maxlength=200 placeholder="${esc(T('earlyReason'))}" style="width:100%;min-height:44px;margin-top:6px;box-sizing:border-box;font-size:16px;border-radius:10px;border:0;padding:8px">
      </label>
      <button class="btn s" type=button id=bOff ${pick?'':'disabled'} style="width:100%;margin-top:8px">${T('forHer')}${triBtn('cancelOff')}</button>
    </div>
    ${G.prof.girlId||G.prof.test?`<div class=card><h2>${T('testSelf')}（${esc(G.prof.girlId||'T57')}）</h2>
      <p class=hint>${T('testSelfHint')}</p>
      <button class="big b-on" type=button id=tOn>${T('on')}</button>
      <button class="big b-off" type=button id=tOff>${T('off')}</button>
    </div>`:''}
    <div class=card>
      <h2>${T('todayList')}</h2>
      ${list.filter(x=>x.on).length?list.filter(x=>x.on).map(x=>`<div class=row><span>${esc(x.girlId)} ${esc(x.name||'')}</span><span>${x.at?hm(x.at):''}${x.src==='staff'?' · '+esc(x.by||''):''}${x.geoStatus==='unverified'?' · '+T('unverifiedTag'):''}${x.distM!=null?' · '+Math.round(x.distM)+' m':''}</span></div>`).join(''):`<p class=hint>${T('empty')}</p>`}
    </div>
    <div class=bar>
      <button type=button id=bName>${T('editName')}</button>
      <button type=button id=bOut>${T('out')}</button>
    </div>`;
  $('gPick').onchange=e=>{G.pickId=e.target.value;draw()};
  const bOn=$('bOn');if(bOn)bOn.onclick=()=>punch('in',G.pickId);
  const bEarlyS=$('bEarly');if(bEarlyS)bEarlyS.onclick=()=>punch('early',G.pickId);
  const bNormalS=$('bNormal');if(bNormalS)bNormalS.onclick=()=>punch('normal',G.pickId);
  const bOff=$('bOff');if(bOff)bOff.onclick=()=>punch('cancel',G.pickId);
  const tOn=$('tOn'),tOff=$('tOff');
  if(tOn)tOn.onclick=()=>punch('in',G.prof.girlId||'T57');
  if(tOff)tOff.onclick=()=>punch('cancel',G.prof.girlId||'T57');
  $('bName').onclick=setName;
  $('bOut').onclick=()=>{if(confirm('確定登出？'))signOut(auth)};
}

langsBar();$('brand').textContent=T('brand');
setInterval(()=>{if(G.prof&&(G.prof.role==='小姐'||isStaff(G.prof))){const d=bizDay(Date.now());if(d!==G.day){G.day=d;if(G.staffMode){stop();subs()}else subMine();draw()}}},30000);
setInterval(()=>{if(G.prof)girlCatchUpRoll()},30000);

function nextBizDay(d){const dt=new Date(d+'T12:00:00');dt.setDate(dt.getDate()+1);return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0')}
function prevBizDay(d){const dt=new Date(d+'T12:00:00');dt.setDate(dt.getDate()-1);return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0')}
function parseRoll(v){if(!v)return null;if(typeof v==='object'&&v.status)return v;try{return typeof v==='string'?JSON.parse(v):v}catch(e){return null}}
function parseOpenDay(v){if(v==null||v==='')return'';if(typeof v==='object')return v.day||v.id||'';try{const x=typeof v==='string'?JSON.parse(v):v;return typeof x==='string'?x:(x&&(x.day||x.id)||'')}catch(e){return String(v)}}
function parseJsonField(v,fb){if(v==null)return fb;if(typeof v!=='string')return v;try{return JSON.parse(v)}catch(e){return fb}}
let _rollBusy=false;
async function girlCatchUpRoll(){
  if(_rollBusy||!auth.currentUser)return;
  const today=bizDay(Date.now());
  _rollBusy=true;
  try{
    let open=null, cursor=today;
    for(let i=0;i<14;i++){
      const snap=await getDoc(doc(db,'days',cursor));
      if(snap.exists()){open=parseOpenDay(snap.data().openDay)||cursor;break}
      cursor=prevBizDay(cursor);
    }
    if(!open||open>=today){G.day=today;return}
    let from=open;
    while(from<today){
      const to=nextBizDay(from);
      const toRef=doc(db,'days',to);
      const won=await runTransaction(db,async tx=>{
        const snap=await tx.get(toRef);
        const data=snap.exists()?snap.data():{};
        const cur=parseRoll(data.dayRoll);
        const age=cur&&cur.at?Date.now()-cur.at:9e99;
        if(cur&&cur.status==='done'&&((cur.from===from&&cur.to===to)||(cur.to===to&&parseOpenDay(data.openDay)===to)))return 'done';
        if(cur&&cur.status==='pending'&&age<120000&&cur.uid!==auth.currentUser.uid)return 'busy';
        tx.set(toRef,{dayRoll:JSON.stringify({status:'pending',from,to,at:Date.now(),by:(G.prof&&(G.prof.name||G.prof.role))||'報班頁',uid:auth.currentUser.uid})},{merge:true});
        return 'won';
      });
      if(won==='done'){from=to;continue}
      if(won==='busy'){await new Promise(r=>setTimeout(r,500));continue}
      if(won!=='won')break;
      const fromSnap=await getDoc(doc(db,'days',from));
      const histRef=doc(db,'hist',from);
      const histSnap=await getDoc(histRef);
      const raw=fromSnap.exists()?(fromSnap.data()||{}):{};
      const rooms=parseJsonField(raw.rooms,{})||{};
      const revAll=parseJsonField(raw.revenue,[])||[];
      const revDay=Array.isArray(revAll)?revAll.filter(v=>v&&(v.day===from||(!v.day&&v.t&&bizDay(v.t)===from))):[];
      const live={};
      Object.entries(rooms).forEach(([rid,x])=>{if(!x)return;live[rid]={guests:x.guests,start:x.start,end:x.end,sessions:x.sessions,wine:x.wine,orders:x.orders,carryDay:x.carryDay||from,paperSeq:x.paperSeq||null,imp:!!x.imp,bans:x.bans,privBans:x.privBans||[],drink:x.drink||'',billCall:!!x.billCall}});
      if(fromSnap.exists()&&!histSnap.exists()){
        const rec={day:from,closedAt:Date.now(),closedBy:'系統（07:10 自動／報班頁補跑）',rows:[],checkin:(parseJsonField(raw.checkin,{})||{})[from]||[],att:(parseJsonField(raw.att,{})||{})[from]||{},clockOut:(parseJsonField(raw.clockOut,{})||{})[from]||{},revenue:revDay,orderBonus:(parseJsonField(raw.orderBonus,[])||[]).filter(v=>v&&(v.day===from||(v.t&&bizDay(v.t)===from))),girls:{},staff:[],staffPay:(parseJsonField(raw.staffPay,{})||{})[from]||null,live,finds:[],visits:[],audit:[],log:[],cbLog:[],dayExt:null,ledger:[]};
        await setDoc(histRef,{json:JSON.stringify(rec),by:auth.currentUser.uid,at:Date.now()});
      }
      // 開新日：帶過未關帳包廂與待辦，不改 revenue／voidedRevenue／staffPay 內容
      const carry=parseJsonField(raw.carryTodos,{version:1,items:[]})||{version:1,items:[]};
      carry.items=Array.isArray(carry.items)?carry.items.slice():[];
      const have=new Set(carry.items.map(x=>x&&x.id));
      Object.entries(rooms).forEach(([rid,x])=>{
        if(!x)return;
        const id='open-room:'+(x.carryDay||from)+':'+rid;
        if(have.has(id))return;
        have.add(id);
        const ban=x.paperSeq?('紙本番 '+x.paperSeq):'';
        carry.items.push({id,type:'open-room',day:x.carryDay||from,title:rid+' 番尚未結束／未買單',detail:(x.imp?'（匯入未結束）':'')+(ban?'・'+ban:''),link:'payFlow:'+rid,done:false,doneAt:null,doneBy:null,room:rid});
      });
      carry.updatedAt=Date.now();carry.from=from;
      const payload=Object.assign({},raw,{
        openDay:JSON.stringify(to),
        rooms:JSON.stringify({}),
        carryTodos:JSON.stringify(carry),
        dayRoll:JSON.stringify({status:'done',from,to,at:Date.now(),by:(G.prof&&(G.prof.name||G.prof.role))||'報班頁',uid:auth.currentUser.uid})
      });
      await setDoc(toRef,payload,{merge:true});
      from=to;
    }
    G.day=today;
  }catch(e){console.warn('girlCatchUpRoll',e)}
  finally{_rollBusy=false}
}


try{window.draw=draw;window.loginUI=loginUI}catch(e){}
