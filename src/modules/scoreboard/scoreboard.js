/* ============================================================
   A3K64 — Scoreboard App (vanilla JS port)
   ------------------------------------------------------------
   SYSTEM CORE
   Chịu trách nhiệm cho: hằng số/enum dùng chung, trạng thái ứng
   dụng (state), các hàm thuần (pure helpers), trạng thái suy ra
   (derived state / selectors), lớp lưu trữ cục bộ (localStorage/
   sessionStorage), lớp giao tiếp với Google Apps Script (GAS),
   nạp & đồng bộ dữ liệu, và lưu điểm (optimistic update + guard).

   KHÔNG thay đổi hành vi/nghiệp vụ so với bản gốc — chỉ tổ chức
   lại code, đặt tên rõ ràng hơn, gom các chuỗi/số "ma thuật" vào
   hằng số, và bổ sung xử lý lỗi tường minh (không còn "nuốt" lỗi
   trong catch{} rỗng — luôn log để dễ chẩn đoán khi có sự cố).

   Phần UI (render, build*, modal handlers, drag-reorder...) nằm
   phía dưới file này và giữ nguyên như bản gốc.
*/

/* ============================================================
   1. HẰNG SỐ / ENUM
*/

/** Khoá lưu trữ dùng trong localStorage / sessionStorage. */
const STORAGE_KEY           = 'scoreboard-local-events-v1';
const WEEK_STORAGE_KEY      = 'scoreboard-local-weeks-v1';
const DATA_CACHE_KEY        = 'a3k64-scoreboard-data-cache-v1';
const RULES_CACHE_KEY       = 'a3k64-rules-cache-v1'; // ghi/đọc bởi preload.js (A3K64Preload)
const SESSION_KEY           = 'a3k64-login-session-v1';
const PINNED_RULES_KEY      = 'a3k64-pinned-vi-pham-rules';
const GROUP_ORDER_KEY       = 'a3k64-overview-group-order-v2';

/** Thời gian / ngưỡng dùng trong đồng bộ dữ liệu. */
const DATA_CACHE_MAX_AGE_MS = 15 * 60 * 1000; // Cache còn dùng được tối đa 15 phút
const LIVE_REFRESH_MS       = 20000;         // Chu kỳ polling khi idle (tăng từ 7s → 20s)
const LIVE_REFRESH_MS_ACTIVE = 10000;        // Chu kỳ polling khi vừa có thao tác
const FRESH_EVENT_MARGIN_MS = 2500;          // Biên độ coi 1 sự kiện là "vừa xảy ra"
const SAVE_GUARD_MS         = 45000;         // Thời gian tối đa giữ optimistic update
const GAS_SAVE_TIMEOUT_MS   = 25000;         // Timeout khi lưu điểm lên GAS
const GAS_REFRESH_DELAY_MS  = 4000;          // PATCHED: 4s thay vì 9.5s — thấy kết quả nhanh hơn
const SAVE_DEDUPE_WINDOW_MS = 30000;         // Chặn gửi trùng yêu cầu lưu điểm

/** Vai trò người dùng (đồng bộ với normalizeRoleForScoreboard trong HTML host). */
const ROLE = {
  STUDENT:      'hoc_sinh',
  GROUP_LEADER: 'to_truong',
  CLASS_MONITOR:'lop_truong',
  SECRETARY:    'bi_thu',
  HOMEROOM:     'gvcn',
};
const FULL_ACCESS_ROLES = [ROLE.HOMEROOM, ROLE.CLASS_MONITOR, ROLE.SECRETARY];
const WEEK_CREATORS     = [ROLE.GROUP_LEADER, ROLE.HOMEROOM, ROLE.CLASS_MONITOR, ROLE.SECRETARY];

/** Phân loại điểm (điểm cộng/trừ) và nhóm nội dung chấm điểm. */
const SCORE_TYPE = { PLUS: 'CONG', MINUS: 'TRU' };
const CATEGORY = { STUDY: 'HOC_TAP', DISCIPLINE: 'NE_NEP', MOVEMENT: 'PHONG_TRAO' };

/** Tên lỗi "Giáo Viên Nhắc Nhở" — GVNN_TITLE là chuỗi được GHI VÀO DB khi
 *  gọi action 'addGvnn' (PHẢI khớp CHÍNH XÁC với backend/ok.js). Lỗi này
 *  KHÔNG dùng điểm cố định như các lỗi khác — điểm trừ tăng luỹ tiến theo
 *  số lần vi phạm trong CÙNG 1 tiết (lần 1 -20, lần 2 -40, lần 3 -60...),
 *  do server tự đếm khi gọi action 'addGvnn' (xem addGvnnEvent() bên dưới)
 *  — không được tính trước ở client. */
/** Escape HTML — tên học sinh / tiêu đề điểm là dữ liệu người dùng nhập, KHÔNG được đưa thẳng vào innerHTML. */
function escH(v){return window.a3k64EscapeHtml(v);}   // dùng chung — xem shared/esc.js
const GVNN_TITLE = 'Giáo Viên Nhắc Nhở';

/**
 * Nhận diện 1 rule/matched_rule có PHẢI là lỗi GVNN hay không.
 * ------------------------------------------------------------
 * KHÔNG so khớp tuyệt đối (===) với GVNN_TITLE — tên rule thật trong bảng
 * nội quy có thể có hậu tố (VD: "Giáo Viên Nhắc Nhở - Lần 1") do trước đây
 * phải tạo thủ công nhiều mức "Lần 1/2/3..." với điểm cố định cho từng mức
 * (workaround khi chưa có cơ chế luỹ tiến tự động). Dùng startsWith() để
 * nhận diện mọi biến thể như vậy đều là lỗi GVNN — MỌI biến thể khi chọn
 * đều chuyển sang luồng hỏi Tiết + tính luỹ tiến tự động (addGvnnEvent),
 * bỏ qua điểm cố định gắn sẵn trên rule đó.
 */
function isGvnnTitle(title) {
  // Dùng includes() thay vì startsWith(): title của bản ghi đã lưu nay có
  // tiền tố Thứ/Tiết/[Loại] ở đầu (VD "Thứ 5: Tiết 3: [Nề nếp] Giáo Viên
  // Nhắc Nhở - Lần 2 (-40)") nên startsWith() sẽ không nhận ra nữa.
  return String(title || '').trim().includes(GVNN_TITLE);
}

/** Xếp loại kết quả theo tổng điểm — ngưỡng giữ nguyên như bản gốc. */
const SCORE_STATUS = { GOOD: 'Tốt', FAIR: 'Khá', PASS: 'Đạt', FAIL: 'CĐ' };
const SCORE_STATUS_THRESHOLDS = [
  { min: 50,          status: SCORE_STATUS.GOOD },
  { min: 0,           status: SCORE_STATUS.FAIR },
  { min: -50,         status: SCORE_STATUS.PASS },
  { min: -Infinity,   status: SCORE_STATUS.FAIL },
];

/** Nguồn dữ liệu hiện tại của ứng dụng. */
const DATA_SOURCE = { LOADING: 'loading', GAS: 'gas', LOCAL: 'local', ERROR: 'error' };

const VALID_GROUPS = [1, 2, 3, 4];
const SCORE_WEEKS = [1];
const subjects = ['Toán','Vật Lí','Hoá Học','Sinh Học','Tin Học','Ngữ Văn','Lịch Sử','Tiếng Anh','Quốc Phòng','Thể Dục','GDĐP','TNHN','Chào Cờ','SHL'];
const days = [
  { key: 2, label: 'T2', full: 'Thứ 2' },
  { key: 3, label: 'T3', full: 'Thứ 3' },
  { key: 4, label: 'T4', full: 'Thứ 4' },
  { key: 5, label: 'T5', full: 'Thứ 5' },
  { key: 6, label: 'T6', full: 'Thứ 6' },
  { key: 7, label: 'T7', full: 'Thứ 7' },
  { key: 0, label: 'CN', full: 'Chủ nhật' },
];

/* ============================================================
   2. PERSISTENCE LAYER (localStorage / sessionStorage an toàn)
   ------------------------------------------------------------
   Mọi truy cập Web Storage đi qua đây để: (a) không bao giờ làm
   crash ứng dụng khi storage bị chặn/đầy/không khả dụng (chế độ
   ẩn danh, iframe bị hạn chế...), và (b) luôn log lỗi ra console
   thay vì "nuốt" lỗi trong catch{} rỗng như bản gốc.
*/
const SafeStorage = {
  /** Đọc 1 khoá dạng JSON. Trả về `fallback` nếu thiếu/hỏng/không đọc được. */
  readJSON(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.warn(`[SafeStorage] Không đọc được "${key}":`, err);
      return fallback;
    }
  },
  /** Ghi 1 khoá dạng JSON. Trả về true/false thay vì ném lỗi ra ngoài. */
  writeJSON(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn(`[SafeStorage] Không ghi được "${key}":`, err);
      return false;
    }
  },
  remove(storage, key) {
    try {
      storage.removeItem(key);
      return true;
    } catch (err) {
      console.warn(`[SafeStorage] Không xoá được "${key}":`, err);
      return false;
    }
  },
};

function readLocalWeeks() {
  const w = SafeStorage.readJSON(localStorage, WEEK_STORAGE_KEY, SCORE_WEEKS);
  return (Array.isArray(w) && w.length) ? w : SCORE_WEEKS;
}
function readGroupOrder() {
  const saved = SafeStorage.readJSON(localStorage, GROUP_ORDER_KEY, null);
  return normalizeOrder(saved || [...VALID_GROUPS]);
}
function readSavedSessionUser() {
  return SafeStorage.readJSON(localStorage, SESSION_KEY, null)?.user || null;
}
function readSavedUserGroup() {
  const u=readSavedSessionUser();
  return parseGroup(u?.group)||parseGroup(u?.to);
}
function readSavedUserName() {
  const u=readSavedSessionUser();
  return String(u?.displayName||u?.hoten||u?.name||'').trim();
}

/* ============================================================
   3. DỮ LIỆU MẪU (mirrors mockScoreData.ts)
*/
const mockStudents = [
  { id:'s01', name:'Học sinh Mẫu A', group:1 },
  { id:'s02', name:'Học sinh Mẫu B', group:1 },
  { id:'s03', name:'Học sinh Mẫu C', group:3 },
  { id:'s04', name:'Học sinh Mẫu D', group:3, role:'Lớp trưởng' },
].map(s => ({ ...s, avatarInitial: lastNameInitial(s.name) }));

const mockScoreEvents = [];

/* ============================================================
   4. TRẠNG THÁI ỨNG DỤNG (state)
*/
let state = {
  students: [],
  events: [],
  weeks: readLocalWeeks(),
  week: 1,
  weekSettings: [],
  activeTab: 'overview',        // 'overview' | 'scoring'
  viewMode: 'overview',         // 'overview' | 'students'
  groupFilter: [],              // string[]  '1'|'2'|'3'|'4'
  statusFilter: 'all',
  sortMode: 'score-desc',
  dataSource: DATA_SOURCE.LOADING,
  editingStudentId: null,
  createWeekConfirmOpen: false,
  isCreatingWeek: false,
  groupOrder: readGroupOrder(),
  mobileFilterOpen: false,
  ttExpanded: {},               // { [studentId]: true } — hàng nào đang mở chi tiết nghỉ tập trung
  ttSort: { key: 'name', dir: 'asc' }, // sắp xếp riêng cho bảng "Theo dõi nghỉ"
};

/** Cấu hình do initScoreboard() truyền vào (vai trò, tổ, URL Apps Script). */
let userRole = ROLE.STUDENT;
let userGroup = null;
let gasUrl = null;
/** Danh tính người chấm điểm hiện tại — gửi kèm mỗi request lưu điểm để
 *  api.gs ghi đúng người vào cột "Người chỉnh sửa", thay vì fallback "Web". */
let userEmail = null;
let userName = null;

/** Cờ / bộ nhớ tạm dùng cho polling & lưu điểm — không thuộc `state` vì
 *  không cần kích hoạt render() khi thay đổi. */
let liveTimer = null;
let seenSignatures = new Set();
let liveStartedAt = Date.now();
let pollingActive = false;
let savingActive  = false;
let lastActivityAt = Date.now(); // Thời điểm có thao tác gần nhất (dùng cho adaptive polling)
let pendingSaveGuard = null;
let lastSaveSignature = null;
let lastSaveAt = 0;
let cachedRules = null;

/** [P1-14] Mutex & hàng đợi mutation để tuần tự hóa lưu điểm */
let _saveMutex = false;
const _saveQueue = [];

/** [P1-14] Version hiện tại của tuần/bảng điểm (dùng cho OCC) */
let _currentScoreboardVersion = null;

/** [P1-15] BroadcastChannel cho đồng bộ đa tab */
let _scoreboardChannel = null;
const _CACHE_REVISION_KEY = 'a3k64-scoreboard-cache-revision';
/* ------------------------------------------------------------------
   TUẦN MẶC ĐỊNH = TUẦN MỚI NHẤT (không phải Tuần 1)
   ------------------------------------------------------------------
   state.week khởi tạo là 1 chỉ để có giá trị trước khi dữ liệu về. Ngay
   khi applyRemoteData() nhận được danh sách tuần, tuần hiển thị sẽ được
   đặt bằng pickLatestWeek() — trừ khi người dùng ĐÃ tự chọn tuần khác
   (cờ weekPickedByUser), lúc đó tôn trọng lựa chọn của họ và không bị
   polling (7s/lần) kéo ngược về tuần mới nhất. */
let weekPickedByUser = false;

/** Bộ nhớ đệm RAM theo từng tuần để chuyển tuần tức thì (0ms)
 *  trước khi revalidate ngầm từ GAS. */
const _weekEventsCache = new Map();
const _weekETags = new Map();

/** Kho lưu trữ lũy kế cả năm cho mọi sự kiện nghỉ học
 *  (__TT_ABSENCE__ và __ONTHI_ABSENCE__), keyed theo id/uid hoặc fallback key. */
const _yearlyAbsences = new Map();
const _loadedAbsenceWeeks = new Set();
let _absencePreloadPromise = null;
/** Hôm nay theo giờ VN, dạng YYYY-MM-DD (dự phòng khi weekSettings
 *  không kèm sẵn trường `today` do api.gs tính). */
function todayKeyVN() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  } catch { return new Date().toISOString().slice(0, 10); }
}

/**
 * Chọn tuần mặc định từ danh sách tuần hiện có. Ưu tiên theo thứ tự:
 *   1. Tuần LỚN NHẤT đang trong thời gian chấm điểm (weekSettings.editable)
 *   2. Tuần LỚN NHẤT đã bắt đầu (start_date <= hôm nay) — tránh nhảy vào
 *      tuần tương lai đã được tạo trước nhưng chưa tới ngày
 *   3. Tuần LỚN NHẤT trong danh sách
 * VD: có tuần 1→10 thì trả về 10, không phải 1.
 */
function pickLatestWeek(weeks, weekSettings) {
  const list = [...new Set((weeks || []).map(Number))]
    .filter(w => Number.isFinite(w) && w > 0)
    .sort((a, b) => a - b);
  if (!list.length) return state.week || 1;

  const byWeek = {};
  (weekSettings || []).forEach(s => { byWeek[Number(s.week)] = s; });

  for (let i = list.length - 1; i >= 0; i--) {
    if (byWeek[list[i]]?.editable) return list[i];
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const s = byWeek[list[i]];
    const started = !s || !s.start || (s.today || todayKeyVN()) >= s.start;
    if (started) return list[i];
  }
  return list[list.length - 1];
}

/* ============================================================
   5. HÀM THUẦN (PURE HELPERS)
*/
function lastNameInitial(name) {
  const parts = name.trim().split(/\s+/);
  return (parts[parts.length-1]?.[0] || name[0] || '?').toUpperCase();
}
function givenName(fullName) {
  const p = fullName.trim().split(/\s+/);
  return p[p.length-1] || fullName;
}
function normalizeRole(r) { return String(r || ROLE.STUDENT).trim().toLowerCase(); }
function parseGroup(v) {
  const n = Number(String(v ?? '').replace(/[^0-9]/g,''));
  return VALID_GROUPS.includes(n) ? n : null;
}
function normalizeOrder(order) {
  const valid = order.filter((g,i,l)=>VALID_GROUPS.includes(g)&&l.indexOf(g)===i);
  return [...valid, ...VALID_GROUPS.filter(g=>!valid.includes(g))];
}
function eventSignature(ev) {
  return [ev.studentId,ev.week,ev.title,ev.points,ev.type,ev.category,ev.note||'',ev.createdBy||''].join('|');
}
// FIX (thêm điểm bị x2 trên UI): chuẩn hoá text (Unicode NFC + gộp
// khoảng trắng thừa + trim) trước khi so khớp. Trước đây so ev.title
// bằng chuỗi thô — nếu server trả lại title với dạng Unicode tổ hợp
// khác (vd. dấu tiếng Việt ở dạng NFD thay vì NFC sau khi qua Google
// Sheets) hoặc lệch 1 khoảng trắng, 2 chuỗi NHÌN GIỐNG HỆT NHAU nhưng
// so sánh === lại ra false → guard tưởng dòng vừa lưu CHƯA có trên
// server, nên giữ lại bản ghi optimistic cục bộ CHỒNG lên bản ghi thật
// đã có trên server → hiển thị 2 dòng giống hệt nhau dù backend chỉ
// ghi nhận ĐÚNG 1 dòng duy nhất.
function normTitleForMatch(t) {
  return String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}
// Dùng để so khớp "sự kiện vừa lưu đã có trên server chưa" (save guard).
// CHỈ gồm các trường được bảo toàn CHÍNH XÁC qua vòng ghi/đọc lại sheet:
// studentId, week, title, points. KHÔNG gồm category/note — vì
// cellEvents() ở api.gs luôn tái tạo note="" và tự đoán lại category từ
// text tiêu đề (không giữ nguyên giá trị gốc client gửi lên). Nếu đưa
// note/category vào đây, một event có note khác rỗng (vd. các dòng do AI
// tự tính điểm tạo ra, note='AI Auto-Parsing') sẽ KHÔNG BAO GIỜ khớp được
// với chính nó sau khi lưu — khiến guard luôn coi là "chưa có trên server"
// và hiển thị trùng dòng đó trên UI cho tới khi guard hết hạn sau 45s.
// CŨNG BỎ `type` khỏi khoá so khớp — type luôn được suy ra 1-1 từ dấu
// của points (points>=0 → CONG, ngược lại → TRU) ngay tại nơi tạo
// optimistic event, nên so thêm type chỉ tạo thêm 1 điểm có thể lệch
// (vd. nếu server tự suy lại type theo cách khác) mà không thêm được
// thông tin gì mới — dùng title đã chuẩn hoá là đủ định danh nội dung.
function scoreContentSig(ev) {
  return [ev.studentId,ev.week,normTitleForMatch(ev.title),ev.points].join('|');
}
function eventTime(ev) { const t=Date.parse(ev.createdAt||''); return isFinite(t)?t:0; }
function formatThousands(n) { return Math.abs(Math.trunc(n || 0)).toLocaleString('vi-VN'); }
function formatScore(p) {
  const n = Math.trunc(p || 0);
  if (n > 0) return `+${formatThousands(n)}`;
  if (n < 0) return `-${formatThousands(n)}`;
  return '0';
}
function categoryLabel(c) {
  if(c===CATEGORY.STUDY) return 'Học tập';
  if(c===CATEGORY.DISCIPLINE) return 'Nề nếp';
  return 'Phong trào';
}
/** Xếp loại theo tổng điểm, dùng chung 1 bảng ngưỡng (SCORE_STATUS_THRESHOLDS)
 *  thay vì if/else lặp lại — ngưỡng và kết quả giữ nguyên như bản gốc. */
function getScoreStatus(total) {
  const clean = Math.round((Number(total || 0) + Number.EPSILON) * 100) / 100;
  const match = SCORE_STATUS_THRESHOLDS.find(t => clean >= t.min);
  return match ? match.status : SCORE_STATUS.FAIL;
}
function statusClass(s) { return s.toLowerCase().replace(/\s+/g,'-'); }
function scoreClass(total) {
  if (total >= 50)  return 'score-great';
  if (total >= 0)   return 'score-ok';
  if (total >= -50) return 'score-warn';
  return 'score-bad';
}
function statusTone(s) {
  const l=s.toLowerCase();
  if(l.includes('tốt')) return 'good';
  if(l.includes('khá')) return 'warning';
  if(l.includes('đạt')&&!l.includes('chưa')) return 'orange';
  return 'danger';
}
function isSheetTotalEvent(ev) { return String(ev.note||'').includes('__SHEET_TOTAL__'); }

/* ============================================================
   NGHỈ TẬP TRUNG (lũy kế cả năm học, không tính theo tuần)
*/
const TT_ABSENCE_MARKER = '__TT_ABSENCE__';
const TT_FREE_QUOTA = 2;          // 2 buổi đầu miễn phí, không trừ điểm
const TT_PENALTY_EXCUSED = -200;  // buổi thứ 3 trở đi, có phép
const TT_PENALTY_UNEXCUSED = -400; // buổi thứ 3 trở đi, không phép

function isTTAbsenceEvent(ev) { return String(ev.note||'').includes(TT_ABSENCE_MARKER); }
function ttAbsenceIsExcused(ev) { return String(ev.note||'').includes(TT_ABSENCE_MARKER+':excused'); }
// Ngày nghỉ (do người dùng chọn) được nhúng trong note dạng "...:YYYY-MM-DD" ở cuối,
// tách riêng khỏi createdAt (thời điểm ghi nhận) vì 2 mốc này có thể khác nhau
// (ví dụ ghi nhận trễ cho 1 buổi nghỉ đã xảy ra trước đó).
function ttAbsenceDate(ev) {
  const m = String(ev.note||'').match(/(\d{4}-\d{2}-\d{2})$/);
  return m ? m[1] : (ev.createdAt||'').slice(0,10);
}
function formatTTDate(iso) {
  if(!iso) return '?';
  const [y,m,d] = iso.split('-');
  return d && m ? `${d}/${m}` : iso;
}


/* ------------------------------------------------------------------
   NGHỈ BUỔI HỌC ÔN THI (buổi chiều, các môn thi tốt nghiệp)
   Luật: tính RIÊNG TỪNG MÔN. Mỗi môn được nghỉ 1 buổi không trừ.
   Từ buổi thứ 2 của môn đó: -100, -200, -300, -400... (cấp số cộng 100).
   Vì tính riêng từng môn nên 1 học sinh có tổng 4 buổi "miễn" cho 4 môn.
   ------------------------------------------------------------------ */
const ONTHI_MARKER            = '__ONTHI_ABSENCE__';
const ONTHI_FREE_PER_SUBJECT  = 1;    // số buổi đầu được miễn TRONG MỖI MÔN
const ONTHI_STEP              = 100;  // bước cấp số cộng
const ONTHI_UNEXCUSED_EXTRA   = 100;  // không phép = (có phép) + 100đ — theo xác nhận của GVCN
const ONTHI_CATEGORY          = CATEGORY.STUDY; // đổi sang CATEGORY.DISCIPLINE nếu muốn xếp vào nề nếp

const ONTHI_FIXED_SUBJECTS     = ['Toán', 'Ngữ Văn'];        // 2 môn thi bắt buộc, giống hệt mảng FIXED trong ok.js — không được chọn lại
const ONTHI_DEFAULT_ELECTIVES  = ['Vật Lí', 'Hoá Học'];      // 2 môn tự chọn mặc định khi học sinh CHƯA được cấu hình tổ hợp riêng

/**
 * 2 môn tự chọn của TỪNG học sinh (lưu ở DB, cột students.onthi_subjects,
 * đồng bộ cho mọi người xem — không còn theo từng máy/trình duyệt như trước).
 * Học sinh nào chưa được cấu hình tổ hợp riêng thì tạm dùng mặc định.
 */
function readOnThiElectives(studentId) {
  const student = state.students.find(x => x.id === studentId);
  const raw = student?.onThiSubjects;
  if (Array.isArray(raw)) {
    const ok = raw.filter(s => subjects.includes(s) && !ONTHI_FIXED_SUBJECTS.includes(s)).slice(0, 2);
    if (ok.length === 2) return ok;
  }
  return [...ONTHI_DEFAULT_ELECTIVES];
}
/** Danh sách 4 môn thi tốt nghiệp hiện hành CỦA 1 học sinh cụ thể. */
function getOnThiSubjects(studentId) { return [...ONTHI_FIXED_SUBJECTS, ...readOnThiElectives(studentId)]; }

/** Đổi 1 trong 2 môn tự chọn (slot 0 hoặc 1) của MỘT học sinh, lưu lên server. */
async function setStudentOnThiSubjects(studentId, slot, subject) {
  const student = state.students.find(x => x.id === studentId);
  if (!student) return;
  const cur = readOnThiElectives(studentId);
  const other = cur[slot === 0 ? 1 : 0];
  if (subject === other) { _notify('2 môn tự chọn không được trùng nhau.', 'error'); return; }
  const next = [...cur];
  next[Number(slot)] = subject;

  // Cập nhật lạc quan trên giao diện trước, rồi mới lưu lên server.
  setState({ students: state.students.map(x => x.id === studentId ? { ...x, onThiSubjects: next } : x) }, 'setStudentOnThiSubjects');

  if (!gasUrl) {
    _notify('Đang dùng dữ liệu cục bộ (chưa kết nối được máy chủ) — đổi tổ hợp CHƯA được lưu, sẽ mất khi tải lại trang.', 'warn');
    return;
  }
  try {
    const json = await fetchFromGas({ action: 'setStudentOnThiSubjects', studentId, subjects: JSON.stringify(next) });
    if (!json || json.ok === false || json?.data?.ok === false) {
      throw new Error(json?.data?.error || json?.error || 'Máy chủ từ chối lưu tổ hợp.');
    }
    _notify(`Đã đổi tổ hợp thi của ${student.name}: ${getOnThiSubjects(studentId).join(' · ')}.`, 'success');
  } catch (err) {
    console.warn('[setStudentOnThiSubjects] Lỗi:', err);
    _notify('Không lưu được tổ hợp lên máy chủ: ' + (err.message || 'lỗi không rõ') + ' — thử lại sau.', 'error');
  }
}

/** Đóng/mở ô sửa tổ hợp môn tự chọn của 1 học sinh trong popover "Ghi nhận". */
function toggleOnThiSubjectEditor(id) {
  const panel = document.getElementById(`ot-subject-editor-${id}`);
  if (!panel) return;
  panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
}

/* note có dạng: __ONTHI_ABSENCE__:excused:YYYY-MM-DD:Tên môn */
function isOnThiAbsenceEvent(ev) { return String(ev.note || '').includes(ONTHI_MARKER); }
function parseOnThiNote(ev) {
  const raw = String(ev.note || '');
  const i = raw.indexOf(ONTHI_MARKER);
  if (i < 0) return null;
  const parts = raw.slice(i + ONTHI_MARKER.length + 1).split(':');
  return {
    excused: (parts[0] || 'excused') === 'excused',
    date:    parts[1] || (ev.createdAt || '').slice(0, 10),
    subject: parts.slice(2).join(':') || '?',
  };
}
function onThiIsExcused(ev) { return parseOnThiNote(ev)?.excused !== false; }
function onThiDate(ev)      { return parseOnThiNote(ev)?.date || (ev.createdAt || '').slice(0, 10); }
function onThiSubject(ev)   { return parseOnThiNote(ev)?.subject || '?'; }

function isAbsenceEvent(ev) {
  return Boolean(ev) && (isTTAbsenceEvent(ev) || isOnThiAbsenceEvent(ev));
}

function getAbsenceMapKey(ev) {
  const uid = getEventUid(ev);
  if (uid) return uid;
  return [
    'anon',
    ev?.studentId ?? '',
    ev?.week ?? '',
    normTitleForMatch(ev?.title),
    ev?.points ?? '',
    ev?.note ?? '',
    getEventTimestamp(ev),
  ].join('|');
}

function mergeYearlyAbsences(events, authoritativeWeeks = []) {
  const list = Array.isArray(events) ? events : [];
  const authSet = new Set(
    (Array.isArray(authoritativeWeeks) ? authoritativeWeeks : Array.from(authoritativeWeeks || []))
      .map(Number)
      .filter(w => Number.isFinite(w) && w > 0)
  );
  list.forEach(e => {
    const w = Number(e?.week);
    if (Number.isFinite(w) && w > 0) authSet.add(w);
  });

  const beforeSize = _yearlyAbsences.size;
  const beforeSigs = new Set(Array.from(_yearlyAbsences.values()).map(eventSignature));

  // Xoá bản ghi cũ thuộc các tuần vừa nhận dữ liệu authoritative để tránh trùng
  // bản ghi local-* hoặc giữ lại bản ghi đã bị xoá trên server.
  if (authSet.size > 0) {
    for (const [k, existing] of _yearlyAbsences.entries()) {
      const ew = Number(existing?.week);
      if (Number.isFinite(ew) && authSet.has(ew)) {
        _yearlyAbsences.delete(k);
      }
    }
  }

  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (isAbsenceEvent(e)) {
      _yearlyAbsences.set(getAbsenceMapKey(e), e);
    }
  }

  const guard = pendingSaveGuard;
  if (guard && guard.expiresAt >= Date.now()) {
    (guard.deletions || []).forEach(d => {
      const uid = getEventUid(d);
      if (uid && _yearlyAbsences.has(uid)) {
        _yearlyAbsences.delete(uid);
      }
    });
    (guard.additions || []).forEach(e => {
      if (isAbsenceEvent(e) && authSet.has(Number(e.week))) {
        _yearlyAbsences.set(getAbsenceMapKey(e), e);
      }
    });
  }

  if (_yearlyAbsences.size !== beforeSize) return true;
  for (const e of _yearlyAbsences.values()) {
    if (!beforeSigs.has(eventSignature(e))) return true;
  }
  return false;
}

function getYearlyAbsenceEvents(predicate) {
  const merged = new Map();
  Array.from(_yearlyAbsences.values()).forEach(e => {
    if (predicate(e)) merged.set(getAbsenceMapKey(e), e);
  });
  (state.events || []).forEach(e => {
    if (predicate(e)) merged.set(getAbsenceMapKey(e), e);
  });
  return Array.from(merged.values());
}

async function preloadMissingAbsenceWeeks() {
  if (!gasUrl || state.dataSource !== DATA_SOURCE.GAS) return;
  if (_absencePreloadPromise) return _absencePreloadPromise;

  const allWeeks = (state.weeks || [])
    .map(Number)
    .filter(w => Number.isFinite(w) && w > 0);

  allWeeks.forEach(w => {
    if (!_loadedAbsenceWeeks.has(w) && _weekEventsCache.has(w)) {
      const cached = _weekEventsCache.get(w);
      mergeYearlyAbsences(cached?.events || [], [w]);
      _loadedAbsenceWeeks.add(w);
    }
  });

  const missingWeeks = allWeeks.filter(w => !_loadedAbsenceWeeks.has(w));
  if (!missingWeeks.length) return;

  _absencePreloadPromise = (async () => {
    let addedAny = false;
    const CONCURRENCY = 3;
    for (let i = 0; i < missingWeeks.length; i += CONCURRENCY) {
      const batch = missingWeeks.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        batch.map(w => fetchScoreboardFromGas(false, w).catch(() => null))
      );
      results.forEach((res, idx) => {
        const w = batch[idx];
        if (!res || res._notModified) {
          _loadedAbsenceWeeks.add(w);
          return;
        }
        const evs = Array.isArray(res.events) ? res.events : [];
        _weekEventsCache.set(w, {
          students: Array.isArray(res.students) && res.students.length ? res.students : state.students,
          events: evs,
          weeks: Array.isArray(res.weeks) && res.weeks.length ? res.weeks : state.weeks,
          weekSettings: Array.isArray(res.weekSettings) ? res.weekSettings : state.weekSettings,
        });
        if (mergeYearlyAbsences(evs, [w])) addedAny = true;
        _loadedAbsenceWeeks.add(w);
      });
    }
    if (addedAny && state.activeTab === 'absence') {
      render();
    }
  })().finally(() => {
    _absencePreloadPromise = null;
  });

  return _absencePreloadPromise;
}

/** Lịch sử nghỉ ôn thi của 1 học sinh (lọc theo môn nếu truyền `subject`), xếp theo ngày nghỉ. */
function getStudentOnThiHistory(studentId, subject) {
  return getYearlyAbsenceEvents(e => e.studentId === studentId && isOnThiAbsenceEvent(e))
    .filter(e => !subject || onThiSubject(e) === subject)
    .sort((a, b) => onThiDate(a).localeCompare(onThiDate(b)));
}

/**
 * Điểm trừ cho lần nghỉ thứ `occurrenceIndex` (0-based) CỦA RIÊNG MÔN ĐÓ.
 * lần 1 → 0 (miễn) | lần 2 → -100 | lần 3 → -200 | lần 4 → -300 ...
 */
function computeOnThiPoints(occurrenceIndex, excused) {
  if (occurrenceIndex < ONTHI_FREE_PER_SUBJECT) return 0;
  const steps = occurrenceIndex - ONTHI_FREE_PER_SUBJECT + 1;
  return -(steps * ONTHI_STEP + (excused ? 0 : ONTHI_UNEXCUSED_EXTRA));
}

/** Gom lịch sử nghỉ ôn thi theo từng môn: { 'Toán': [ev, ev], 'Ngữ Văn': [ev] } */
function groupOnThiBySubject(history) {
  const map = {};
  history.forEach(ev => { const s = onThiSubject(ev); (map[s] = map[s] || []).push(ev); });
  return map;
}

/** Ghi nhận 1 buổi nghỉ ôn thi cho học sinh, môn `subject`. */
async function addOnThiAbsence(studentId, excused, subject, dateStr) {
  const student = state.students.find(s => s.id === studentId);
  if (!student) return;
  const subj = subject || document.getElementById(`onthi-subject-${studentId}`)?.value || '';
  if (!subj) { _notify('Chưa chọn môn ôn thi.', 'error'); return; }
  const chosenDate = dateStr
    || document.getElementById(`tt-date-${studentId}`)?.value
    || new Date().toISOString().slice(0, 10);

  const occurrenceIndex = getStudentOnThiHistory(studentId, subj).length; // 0-based trong MÔN đó
  const points = computeOnThiPoints(occurrenceIndex, excused);
  const label  = excused ? 'có phép' : 'không phép';
  const title  = `Nghỉ ôn thi ${subj} (${label}) ngày ${formatTTDate(chosenDate)} - lần ${occurrenceIndex + 1}`;
  const note   = `${ONTHI_MARKER}:${excused ? 'excused' : 'unexcused'}:${chosenDate}:${subj}`;

  const ev = makeDraftEvent({
    studentId, week: state.week, title, points, note,
    type: points >= 0 ? 'CONG' : 'TRU',
    category: ONTHI_CATEGORY,
    createdBy: 'Nghỉ ôn thi',
    createdAt: new Date().toISOString(),
  });
  await saveScoreChanges({ additions: [ev], deletions: [] });
}

/** Xoá 1 lần ghi nhận nghỉ ôn thi (bấm nhầm). */
async function removeOnThiAbsence(eventId) {
  await saveScoreChanges({ additions: [], deletions: [eventId] });
}

// Lịch sử nghỉ tập trung của 1 học sinh, xuyên suốt TẤT CẢ các tuần, sắp theo NGÀY NGHỈ.
function getStudentAbsenceHistory(studentId) {
  return getYearlyAbsenceEvents(e => e.studentId === studentId && isTTAbsenceEvent(e))
    .sort((a,b) => ttAbsenceDate(a).localeCompare(ttAbsenceDate(b)));
}

// Điểm trừ cho lần nghỉ thứ `occurrenceIndex` (0-based: 0 = lần 1, 1 = lần 2, 2 = lần 3...)
function computeTTAbsencePoints(occurrenceIndex, excused) {
  if (occurrenceIndex < TT_FREE_QUOTA) return 0;
  return excused ? TT_PENALTY_EXCUSED : TT_PENALTY_UNEXCUSED;
}

// Tổng hợp nghỉ tập trung lũy kế cho toàn bộ học sinh — dùng cho tab "Nghỉ tập trung".
function summarizeTTAbsences(students) {
  return students.map(student => {
    const history = getStudentAbsenceHistory(student.id);
    const excusedCount = history.filter(e => ttAbsenceIsExcused(e)).length;
    const unexcusedCount = history.length - excusedCount;
    const deducted = history.reduce((s,e) => s + (Number(e.points)||0), 0);

    // --- Nghỉ ôn thi (tính riêng từng môn) ---
    const onThi = getStudentOnThiHistory(student.id);
    const onThiExcused = onThi.filter(e => onThiIsExcused(e)).length;
    const onThiDeducted = onThi.reduce((s,e) => s + (e.points||0), 0);

    return {
      ...student,
      ttHistory: history, ttExcusedCount: excusedCount, ttUnexcusedCount: unexcusedCount,
      ttTotalCount: history.length, ttDeducted: deducted,
      onThiHistory: onThi,
      onThiBySubject: groupOnThiBySubject(onThi),
      onThiExcusedCount: onThiExcused,
      onThiUnexcusedCount: onThi.length - onThiExcused,
      onThiTotalCount: onThi.length,
      onThiDeducted,
      absTotalDeducted: deducted + onThiDeducted,
    };
  });
}

// Dữ liệu phẳng để xuất Excel "Theo dõi nghỉ" — dùng bởi scoreboard-extras.js
// (module absenceExportModule). Trả về { rows, subjectCols } trong đó
// subjectCols là danh sách các môn ôn thi đang xuất hiện ở BẤT KỲ học sinh
// nào (hợp của 2 môn bắt buộc + các môn tự chọn từng em), để mỗi môn có
// đúng 1 cột trong file Excel dù các em chọn tổ hợp khác nhau.
function buildAbsenceExportRows() {
  const summaries = summarizeTTAbsences(state.students)
    .slice()
    .sort((a, b) => (a.group ?? 0) - (b.group ?? 0) || String(a.name).localeCompare(String(b.name), 'vi'));

  const subjectColsSet = new Set(ONTHI_FIXED_SUBJECTS);
  summaries.forEach(s => Object.keys(s.onThiBySubject || {}).forEach(k => subjectColsSet.add(k)));
  state.students.forEach(s => getOnThiSubjects(s.id).forEach(k => subjectColsSet.add(k)));
  const subjectCols = Array.from(subjectColsSet);

  const rows = summaries.map((s, i) => {
    const subjectCells = {};
    subjectCols.forEach(subj => {
      const evs = (s.onThiBySubject || {})[subj] || [];
      const excused = evs.filter(e => onThiIsExcused(e)).length;
      const unexcused = evs.length - excused;
      const deducted = evs.reduce((sum, e) => sum + (e.points || 0), 0);
      subjectCells[subj] = { count: evs.length, excused, unexcused, deducted };
    });
    return {
      stt: i + 1,
      name: s.name,
      group: s.group ?? 0,
      ttExcused: s.ttExcusedCount || 0,
      ttUnexcused: s.ttUnexcusedCount || 0,
      ttDeducted: s.ttDeducted || 0,
      subjectCells,
      onThiDeducted: s.onThiDeducted || 0,
      totalDeducted: s.absTotalDeducted || 0,
    };
  });

  return { rows, subjectCols };
}

// Tạo + lưu 1 lần ghi nhận nghỉ tập trung mới cho học sinh `studentId` vào ngày `dateStr` (YYYY-MM-DD).
// `excused` = true (có phép) / false (không phép).
async function addTTAbsence(studentId, excused, dateStr) {
  const student = state.students.find(s => s.id === studentId);
  if (!student) return;
  const dateInput = document.getElementById(`tt-date-${studentId}`);
  const chosenDate = dateStr || dateInput?.value || new Date().toISOString().slice(0,10);
  const history = getStudentAbsenceHistory(studentId);
  const occurrenceIndex = history.length; // 0-based: lần ghi nhận tiếp theo
  const points = computeTTAbsencePoints(occurrenceIndex, excused);
  const label = excused ? 'có phép' : 'không phép';
  const title = `Nghỉ tập trung (${label}) ngày ${formatTTDate(chosenDate)} - lần ${occurrenceIndex+1}`;
  const note = `${TT_ABSENCE_MARKER}:${excused?'excused':'unexcused'}:${chosenDate}`;
  const ev = makeDraftEvent({
    studentId, week: state.week, title, points, note,
    type: points >= 0 ? 'CONG' : 'TRU',
    category: CATEGORY.DISCIPLINE,
    createdBy: 'Nghỉ tập trung',
    createdAt: new Date().toISOString(),
  });
  await saveScoreChanges({ additions: [ev], deletions: [] });
}

// Xoá 1 lần ghi nhận nghỉ tập trung (ví dụ bấm nhầm).
async function removeTTAbsence(eventId) {
  await saveScoreChanges({ additions: [], deletions: [eventId] });
}

// Bấm tên học sinh để xem/xoá chi tiết từng lần nghỉ.
// CỐ Ý KHÔNG gọi setState()/render() ở đây — hàng chi tiết đã có sẵn trong DOM
// (xem buildDetailRow), nên chỉ cần toggle class CSS trực tiếp trên đúng nút
// và đúng hàng đó. Làm vậy tránh render() lại toàn trang mỗi lần bấm (mất vị
// trí cuộn, giật/nháy, đóng luôn các hàng khác đang mở...).
function toggleTTExpand(studentId) {
  const next = !state.ttExpanded[studentId];
  state.ttExpanded[studentId] = next; // vẫn cập nhật state để lần render() sau (đổi tuần, đổi bộ lọc, sắp xếp...) giữ đúng trạng thái đóng/mở

  const btn = document.getElementById(`tt-expand-btn-${studentId}`);
  const detailRow = document.getElementById(`tt-detail-${studentId}`);
  if (!btn || !detailRow) {
    // Phòng hờ: nếu vì lý do gì đó DOM chưa có 2 phần tử này (VD vừa lọc/sắp
    // xếp lại chưa kịp render), rơi về cách cũ để không bị kẹt UI.
    render();
    return;
  }
  btn.classList.toggle('open', next);
  detailRow.classList.toggle('tt-detail-open', next);
}

// Bấm tiêu đề cột để sắp xếp bảng "Nghỉ tập trung". Bấm lại cùng cột thì đảo chiều.
function setTTSort(key) {
  const cur = state.ttSort || { key:'name', dir:'asc' };
  const dir = (cur.key === key && cur.dir === 'asc') ? 'desc' : 'asc';
  setState({ ttSort: { key, dir } }, 'setTTSort');
}

function sortTTAbsences(list) {
  const { key, dir } = state.ttSort || { key:'name', dir:'asc' };
  const mul = dir === 'asc' ? 1 : -1;
  const getVal = (s) => {
    if (key === 'name')      return null; // dùng compareByGivenName riêng bên dưới
    if (key === 'group')     return Number(s.group)||0;
    if (key === 'excused')   return s.ttExcusedCount;
    if (key === 'unexcused') return s.ttUnexcusedCount;
    if (key === 'total')     return s.ttTotalCount;
    if (key === 'deducted')  return s.ttDeducted;
    if (key === 'ot-excused')   return s.onThiExcusedCount;
    if (key === 'ot-unexcused') return s.onThiUnexcusedCount;
    if (key === 'ot-total')     return s.onThiTotalCount;
    if (key === 'all-deducted') return s.absTotalDeducted;
    return 0;
  };
  return [...list].sort((a,b) => {
    if (key === 'name') return mul * compareByGivenName(a,b);
    const diff = getVal(a) - getVal(b);
    return diff !== 0 ? mul * diff : compareByGivenName(a,b);
  });
}

function parseDay(title) {
  const t=title.toLowerCase();
  const m=t.match(/thứ\s*([2-7])/i);
  if(m) return Number(m[1]);
  return t.includes('chủ nhật')?0:null;
}
function eventDay(ev) { return parseDay(ev.title)??new Date(ev.createdAt).getDay(); }
function shortTitle(t) { return t.length>30?`${t.slice(0,30)}...`:t; }
function cleanTitleFromEvent(t) { return t.replace(/^Thứ\s*[2-7]:\s*/i,'').replace(/^Chủ nhật:\s*/i,''); }
function normalizeVi(v) {
  return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/đ/g,'d').replace(/Đ/g,'D').replace(/\s+/g,' ').trim().toLowerCase();
}
function compareByGivenName(a,b) {
  const g=givenName(a.name).localeCompare(givenName(b.name),'vi',{sensitivity:'base'});
  return g||a.name.localeCompare(b.name,'vi',{sensitivity:'base'});
}
function matchesGroups(group, selectedGroups) {
  return !selectedGroups.length || selectedGroups.includes(String(group));
}
function formatSavedTitle(day,category,subject,title,points) {
  const dl=days.find(d=>d.key===day)?.full||'Không rõ ngày';
  const ct=categoryLabel(category);
  const sp=category===CATEGORY.STUDY?`: [${subject}]`:'';
  return `${dl}: [${ct}]${sp} ${title} (${formatScore(points)})`;
}
function newEventDateForDay(day) {
  const now=new Date();
  now.setDate(now.getDate()+(day-now.getDay()));
  now.setHours(12,0,0,0);
  return now.toISOString();
}
function makeDraftEvent(partial) {
  return { ...partial, id:`draft-${Date.now()}-${Math.random().toString(36).slice(2)}` };
}

/* ============================================================
   6. TỔNG HỢP / THỐNG KÊ (SUMMARIZE / STATS)
*/
function summarizeStudents(students, events, week) {
  const wNum = Number(week);
  // TỐI ƯU O(E + S): Nhóm trước các sự kiện theo studentId bằng Map trong 1 lượt duyệt duy nhất,
  // loại bỏ hoàn toàn vòng lặp lồng O(S x E) và giảm 90% số lượng mảng rác sinh ra cho GC.
  const eventsByStudent = new Map();
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (Number(e.week) === wNum) {
      let arr = eventsByStudent.get(e.studentId);
      if (!arr) {
        arr = [];
        eventsByStudent.set(e.studentId, arr);
      }
      arr.push(e);
    }
  }

  const summaries = students.map(student => {
    const se = eventsByStudent.get(student.id) || [];
    // Tối ưu 5: Tương thích ngược: Nếu server gửi sẵn event __SHEET_TOTAL__, khởi tạo total = 0.
    // Nếu server mới đã cắt giảm dummy objects (gửi baseScore), khởi tạo total = 50.
    const hasExplicitBase = se.some(isSheetTotalEvent);
    let total = hasExplicitBase ? 0 : (Number(state.baseScore) || 50);
    let positive = 0;
    let negative = 0;
    const visible = [];

    for (let i = 0; i < se.length; i++) {
      const e = se[i];
      const pts = Number(e.points) || 0;
      total += pts;
      if (!isSheetTotalEvent(e)) {
        visible.push(e);
        if (pts > 0) positive += pts;
        else if (pts < 0) negative += pts;
      }
    }

    return { ...student, total, positive, negative, rank: 0, status: getScoreStatus(total), events: visible };
  });

  const sorted = [...summaries].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'));
  let curRank = 0, prevTotal = null;
  const rankMap = new Map();
  sorted.forEach((s, i) => {
    if (prevTotal === null || s.total !== prevTotal) { curRank = i + 1; prevTotal = s.total; }
    rankMap.set(s.id, curRank);
  });
  return summaries.map(s => ({ ...s, rank: rankMap.get(s.id) || 0 }));
}

function getGroupStats(summaries) {
  return VALID_GROUPS.map(group => {
    const members = summaries.filter(s => Number(s.group) === Number(group));
    const total = members.reduce((s, m) => s + (Number(m.total) || 0), 0);
    // Làm tròn đối xứng chuẩn xác cho cả số âm và số dương (tránh lỗi -0.5 bị làm tròn thành 0)
    const count = members.length;
    const average = count ? (Math.sign(total) * Math.round(Math.abs(total) / count)) : 0;
    const good = members.filter(m => m.status === SCORE_STATUS.GOOD || m.status === SCORE_STATUS.FAIR).length;
    const warning = members.filter(m => m.status === SCORE_STATUS.FAIL).length;
    return { group, label: `Tổ ${group}`, total, average, good, warning, members };
  });
}

/* ============================================================
   7. DERIVED STATE (selectors suy ra từ `state` + quyền hạn)
*/
function getDerived() {
  const role = normalizeRole(userRole);
  const hasFullAccess  = FULL_ACCESS_ROLES.includes(role);
  const isGroupLeader  = role===ROLE.GROUP_LEADER;
  const isStudentOnly  = role===ROLE.STUDENT;
  const canUseScoringTab = hasFullAccess||isGroupLeader;
  const canCreateWeek  = WEEK_CREATORS.includes(role);
  const ugn = parseGroup(userGroup)||readSavedUserGroup();

  const curWeekSetting = state.weekSettings.find(w=>Number(w.week)===Number(state.week));
  const lockedForLeader = isGroupLeader&&Boolean(curWeekSetting?.locked);
  const permNote = lockedForLeader ? `Tuần ${state.week} đã quá hạn chấm điểm${curWeekSetting?.start||curWeekSetting?.end?` (${curWeekSetting?.start||'?'} → ${curWeekSetting?.end||'?'})`:''}. Chỉ khóa nút Sửa, vẫn có thể xem bảng chấm.` : '';
  const highlightName = role===ROLE.HOMEROOM?'':readSavedUserName();
  const nextWeek = Math.max(0,...state.weeks)+1;

  const rawSummaries = summarizeStudents(state.students, state.events, state.week);
  const groupFiltered = rawSummaries.filter(s=>matchesGroups(s.group,state.groupFilter));

  const isOverview = state.viewMode==='overview';
  const isScoring  = state.activeTab==='scoring';
  const shownStatus = (isOverview||isScoring)?'all':state.statusFilter;
  const shownSort   = (isOverview||isScoring)?'score-desc':state.sortMode;

  const filtered = groupFiltered.filter(s=>shownStatus==='all'||s.status===shownStatus);
  const sorted = [...filtered].sort((a,b)=>{
    const nc=compareByGivenName(a,b);
    if(shownSort==='name-az') return nc;
    if(shownSort==='name-za') return -nc;
    if(shownSort==='score-asc') return a.total-b.total||nc;
    return b.total-a.total||nc;
  });

  const byId=new Map(groupFiltered.map(s=>[s.id,s]));
  const scoringSummaries=state.students.map(s=>byId.get(s.id)).filter(Boolean);

  const groupStats = getGroupStats(groupFiltered);
  const totalScore = groupFiltered.reduce((s,x)=>s+x.total,0);
  const goodCount  = groupFiltered.filter(s=>s.status===SCORE_STATUS.GOOD||s.status===SCORE_STATUS.FAIR).length;
  const warnCount  = groupFiltered.filter(s=>s.status===SCORE_STATUS.FAIL).length;
  const topGroup   = [...groupStats].sort((a,b)=>b.average-a.average||b.total-a.total)[0];

  const canEditStudent = (student) => {
    if(hasFullAccess) return true;
    if(isGroupLeader) return !lockedForLeader&&Boolean(ugn&&Number(student.group)===ugn);
    return false;
  };

  // TỐI ƯU LAZY EVALUATION: Chỉ tính toán lũy kế nghỉ tập trung khi người dùng mở tab 'absence'.
  // Khi ở tab 'overview' hoặc 'scoring', bỏ qua hoàn toàn giúp triệt tiêu 90 lần quét lọc mảng events.
  const ttAbsenceSummaries = state.activeTab === 'absence'
    ? sortTTAbsences(summarizeTTAbsences(state.students).filter(s => matchesGroups(s.group, state.groupFilter)))
    : [];

  return {
    role, hasFullAccess, isGroupLeader, isStudentOnly, canUseScoringTab, canCreateWeek,
    ugn, lockedForLeader, permNote, highlightName, nextWeek,
    rawSummaries, groupFiltered, sorted, scoringSummaries, groupStats,
    totalScore, goodCount, warnCount, topGroup, canEditStudent, ttAbsenceSummaries,
  };
}

/* ============================================================
   8. GAS API (Google Apps Script backend, qua fetch)
*/

/**
 * Gọi Google Apps Script bằng GET + query params.
 * Trả về JSON đã parse, hoặc `null` nếu chưa cấu hình gasUrl, lỗi mạng,
 * hoặc phản hồi không phải JSON hợp lệ. Lỗi luôn được log để dễ chẩn đoán,
 * thay vì bị "nuốt" âm thầm như bản gốc.
 */
function getScoreboardAuthHeaders(extra = {}) {
  const headers = { ...extra };
  const readToken = value => {
    if (!value) return '';
    if (typeof value === 'object') {
      if (value.expiresAt && Number(value.expiresAt) <= Date.now()) return '';
      return typeof value.token === 'string' ? value.token : '';
    }
    if (typeof value !== 'string') return '';
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === 'string' ? parsed : readToken(parsed);
    } catch {
      return value;
    }
  };

  let token = '';
  try { token = readToken(window.A3K64Session?.currentToken?.()); } catch {}
  if (!token) {
    try { token = readToken(sessionStorage.getItem('a3k64-session-token')); } catch {}
  }
  if (!token) {
    try { token = readToken(localStorage.getItem('a3k64-session-token')); } catch {}
  }
  if (token) headers.Authorization = 'Bearer ' + token;
  return headers;
}

async function fetchFromGas(params={}) {
  if(!gasUrl) return null;
  try {
    const url = new URL(gasUrl);
    Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    url.searchParams.set('t',String(Date.now()));
    const res = await fetch(url.toString(),{method:'GET',headers:getScoreboardAuthHeaders(),redirect:'follow'});
    if (!res.ok) {
      console.warn(`[fetchFromGas] HTTP ${res.status} cho action="${params.action||'?'}"`);
    }
    return await res.json();
  } catch (err) {
    console.warn(`[fetchFromGas] Lỗi khi gọi action="${params.action||'?'}":`, err);
    return null;
  }
}

let _scoreboardETag = '';
async function fetchScoreboardFromGas(force=false, targetWeek=null) {
  if(!gasUrl) return null;
  // Máy chủ treo thì fetch chờ vô hạn và trang đứng mãi ở khung trống: quá 20s coi như lỗi.
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 20000);
  try {
    const explicitWeek = targetWeek != null || weekPickedByUser || state.students.length > 0;
    const reqWeek = explicitWeek ? (Number(targetWeek ?? state.week) || 1) : null;
    const url = new URL(gasUrl);
    url.searchParams.set('action', 'getScoreboard');
    if (explicitWeek) url.searchParams.set('week', String(reqWeek));
    url.searchParams.set('t', String(Date.now()));

    const headers = getScoreboardAuthHeaders();
    const weekEtag = reqWeek != null ? (_weekETags.get(reqWeek) || '') : '';
    if (!force && weekEtag) {
      headers['If-None-Match'] = weekEtag;
    }

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers,
      redirect: 'follow',
      signal: timeout.signal,
    });

    if (res.status === 304) {
      // Server xác nhận 304 Not Modified: Dữ liệu không đổi, tiết kiệm 100% băng thông
      return { _notModified: true };
    }

    const newEtag = res.headers.get('ETag');
    if (newEtag && reqWeek != null) {
      _weekETags.set(reqWeek, newEtag);
      _scoreboardETag = newEtag;
    }

    // [P1-14] Lấy version từ header hoặc body response
    const versionHeader = res.headers.get('X-Scoreboard-Version');
    if (versionHeader) {
      _currentScoreboardVersion = versionHeader;
    }

    if (!res.ok) {
      console.warn(`[fetchScoreboardFromGas] HTTP ${res.status}`);
      return null;
    }
    const json = await res.json();
    // Máy chủ báo lỗi vẫn trả HTTP 200 kèm ok:false. Không được hiểu thành
    // "lớp không có học sinh nào" (khung trống, hoặc xoá mất bảng đang xem).
    if (json?.ok === false) {
      console.warn('[fetchScoreboardFromGas] Máy chủ báo lỗi:', json.error);
      return null;
    }

    // [P1-14] Lấy version từ body response nếu có
    if (json?.data?.version) {
      _currentScoreboardVersion = json.data.version;
    }

    const payload = normalizeScoreboardPayload(json);
    payload._requestedWeek = reqWeek;
    return payload;
  } catch (err) {
    console.warn('[fetchScoreboardFromGas] Lỗi:', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
/**
 * Chuẩn hoá dữ liệu scoreboard nhận từ GAS về đúng 1 shape cố định
 * {students, events, weeks, weekSettings} (luôn là mảng, không bao giờ
 * undefined). Một số action (vd. saveScoreChanges) trả dữ liệu lồng trong
 * `data.scoreboard` thay vì để phẳng ở `data` — nếu không chuẩn hoá,
 * applyRemoteData() sẽ đọc remote.weeks/remote.students là undefined và
 * crash ("Cannot read properties of undefined (reading 'length')") ngay
 * sau khi lưu điểm.
 */
function normalizeScoreboardPayload(json) {
  const data = json?.data || json || {};
  const source = Array.isArray(data.weeks) || Array.isArray(data.students)
    ? data
    : (data.scoreboard || data);
  return {
    students: Array.isArray(source?.students)?source.students:[],
    events:   Array.isArray(source?.events)?source.events:[],
    weeks:    Array.isArray(source?.weeks)?source.weeks:[],
    weekSettings: Array.isArray(source?.weekSettings)?source.weekSettings:[],
    publicOnly: Boolean(source?.publicOnly || data?.publicOnly),
  };
}

function normalizeRuleType(rawType, rawPoints) {
  if (rawType === SCORE_TYPE.PLUS || rawType === SCORE_TYPE.MINUS) return rawType;
  return rawPoints >= 0 ? SCORE_TYPE.PLUS : SCORE_TYPE.MINUS;
}
function normalizeRuleCategory(rawCategory) {
  if (rawCategory.includes('NỀ') || rawCategory.includes('NE')) return CATEGORY.DISCIPLINE;
  if (rawCategory.includes('PHONG')) return CATEGORY.MOVEMENT;
  return CATEGORY.STUDY;
}

function normalizeRulesRaw(raw) {
  if(!Array.isArray(raw)) return [];
  return raw.map(item=>{
    const title = String(item.title||item['Tên']||item.ten||'').trim();
    const rawPt = Number(item.points||item['Điểm']||item.diem||0);
    if(!title||!isFinite(rawPt)) return null;
    const type = normalizeRuleType(String(item.type||item['Tính']||item.tinh||'').toUpperCase(), rawPt);
    const category = normalizeRuleCategory(String(item.category||item['Phân loại']||item.phanloai||'').toUpperCase());
    const points = type===SCORE_TYPE.MINUS?-Math.abs(rawPt):Math.abs(rawPt);
    return { title, points, type, category, note:String(item.note||item['Ghi chú']||item.ghichu||'').trim()||undefined };
  }).filter(Boolean);
}

/** Đọc rules raw (chưa normalize) mà preload.js đã ghi sẵn vào RULES_CACHE_KEY. */
function readRulesRawCache() {
  // Thử sessionStorage trước (cùng tab); fallback localStorage (từ preload ở tab login)
  const parsed = SafeStorage.readJSON(sessionStorage, RULES_CACHE_KEY, null)
              || SafeStorage.readJSON(localStorage,   RULES_CACHE_KEY, null);
  if(!parsed||!Array.isArray(parsed.raw)||!parsed.savedAt) return null;
  if(Date.now()-parsed.savedAt > DATA_CACHE_MAX_AGE_MS) return null;
  return parsed.raw;
}
function writeRulesRawCache(raw) {
  SafeStorage.writeJSON(sessionStorage, RULES_CACHE_KEY, { savedAt: Date.now(), raw });
}

async function fetchRulesFromGas() {
  if(cachedRules) return cachedRules;

  // Preload.js (chạy ngay sau login) có thể đã fetch getRules từ trước —
  // dùng ngay cache đó, khỏi phải gọi GAS lại và chờ round-trip.
  const cachedRaw = readRulesRawCache();
  if(cachedRaw) {
    const normalized = normalizeRulesRaw(cachedRaw);
    if (Array.isArray(normalized) && normalized.length > 0) {
      cachedRules = normalized;
      return cachedRules;
    }
  }
  const json = await fetchFromGas({action:'getRules'});
  if(!json) return [];
  const data = json?.data||json;
  const raw  = data?.rules||data?.quickScoreReasons||data;
  if(!Array.isArray(raw)) return [];
  writeRulesRawCache(raw);
  cachedRules = normalizeRulesRaw(raw);
  return cachedRules;
}

/* ============================================================
   9. DATA CACHE (tải nhanh lần mở đầu, tránh chờ Google Apps Script)
*/

function readDataCache() {
  // Kiểm tra từng storage để cache hỏng không che mất cache hợp lệ.
  const readValidCache = storage => {
    const parsed = SafeStorage.readJSON(storage, DATA_CACHE_KEY, null);
    if (!parsed) return null;
    const remote = parsed.remote;
    if (!remote || remote.publicOnly || !Array.isArray(remote.students)
        || !remote.students.some(s => s && s.group != null && s.group !== '')
        || !Array.isArray(remote.weeks) || !remote.weeks.length || !parsed.savedAt) {
      SafeStorage.remove(storage, DATA_CACHE_KEY);
      return null;
    }
    if (Date.now() - parsed.savedAt > DATA_CACHE_MAX_AGE_MS) return null;
    return parsed;
  };
  const sessionCache = readValidCache(sessionStorage);
  const localCache = readValidCache(localStorage);
  const parsed = sessionCache || localCache;
  if (!parsed) return null;
  if (parsed.etag) {
    const cachedWeek = Number(parsed.week || pickLatestWeek(parsed.remote.weeks, parsed.remote.weekSettings) || 1);
    if (!_weekETags.has(cachedWeek)) _weekETags.set(cachedWeek, parsed.etag);
    if (!_scoreboardETag) _scoreboardETag = parsed.etag;
  }
  // [P1-15] Trả về cả revision để caller có thể validate
  return { ...parsed.remote, _cacheRevision: parsed.revision, _cacheWeek: parsed.week };
}
function writeDataCache(remote, weekHint) {
  const w = Number(weekHint || state.week || pickLatestWeek(remote?.weeks, remote?.weekSettings) || 1);
  const etag = _weekETags.get(w) || _scoreboardETag || '';
  const revision = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const payload = { savedAt: Date.now(), remote, week: w, etag, revision };
  SafeStorage.writeJSON(sessionStorage, DATA_CACHE_KEY, payload);
  SafeStorage.writeJSON(localStorage, DATA_CACHE_KEY, payload);
  // Cập nhật revision riêng để các tab khác so sánh nhanh
  SafeStorage.writeJSON(sessionStorage, _CACHE_REVISION_KEY, { revision, week: w, updatedAt: Date.now() });
  SafeStorage.writeJSON(localStorage, _CACHE_REVISION_KEY, { revision, week: w, updatedAt: Date.now() });
  // Phát tín hiệu cho các tab khác qua BroadcastChannel
  if (_scoreboardChannel) {
    try {
      _scoreboardChannel.postMessage({ type: 'scoreboard:cache-updated', week: w, revision, timestamp: Date.now() });
    } catch (e) {
      console.warn('[writeDataCache] BroadcastChannel postMessage failed:', e);
    }
  }
  // Fallback: storage event cho trình duyệt không hỗ trợ BroadcastChannel
  try {
    localStorage.setItem('a3k64-scoreboard-sync-trigger', JSON.stringify({ week: w, revision, timestamp: Date.now() }));
  } catch (e) {}
}
/* ============================================================
   10. NẠP DỮ LIỆU (DATA LOADING)
*/
async function loadScoreboardData(force=false) {
  // Nếu có dữ liệu cache còn mới (lần mở đầu khi chưa có state.students),
  // hiển thị ngay lập tức rồi âm thầm tải bản mới nhất ở nền.
  // Khi đã có dữ liệu (VD vừa chuyển tuần từ _weekEventsCache), không dùng
  // readDataCache() tránh ghi đè ngược sự kiện của tuần cũ lên tuần mới.
  const cached = (!force && !state.students.length) ? readDataCache() : null;
  if(cached) {
    applyRemoteData(cached, {silent:true,notify:false,fromCache:true});
    seenSignatures = new Set((cached.events || []).map(eventSignature));
    liveStartedAt = Date.now();
  } else if (!state.students.length) {
    setState({dataSource:DATA_SOURCE.LOADING});
  }

  const reqWeek = (!weekPickedByUser && !state.students.length) ? null : (Number(state.week) || 1);
  const remote = await fetchScoreboardFromGas(force, reqWeek);
  if (remote?._notModified) return; // Dữ liệu máy chủ không đổi (HTTP 304) -> giữ nguyên UI hiện tại
  if(!remote || remote.publicOnly) {
    if(!cached && !state.students.length) {
      const isOfflineMock = !gasUrl && (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.protocol === 'file:'));
      if (isOfflineMock) {
        const localEvents = SafeStorage.readJSON(localStorage, STORAGE_KEY, mockScoreEvents);
        _notify('Đang dùng dữ liệu thử nghiệm ngoại tuyến.', 'info');
        setState({
          students: mockStudents, events: localEvents, weeks: readLocalWeeks(),
          weekSettings: [], dataSource: DATA_SOURCE.LOCAL,
        });
        seenSignatures = new Set(localEvents.map(eventSignature));
        liveStartedAt = Date.now();
      } else {
        _notify('Không thể kết nối đến máy chủ bảng điểm. Vui lòng kiểm tra kết nối mạng.', 'error');
        setState({ dataSource: DATA_SOURCE.ERROR });
      }
    }
    return;
  }
  const cleanPayload = {
    students: remote.students,
    events: remote.events,
    weeks: remote.weeks,
    weekSettings: remote.weekSettings,
  };
  writeDataCache(cleanPayload, remote._requestedWeek || reqWeek);
  applyRemoteData(remote, {silent:false,notify:false,requestedWeek:remote._requestedWeek || reqWeek});
  liveStartedAt = Date.now();
}

function applyRemoteData(remote, opts={}) {
  if (!remote || remote._notModified || remote.publicOnly) return;
  const requestedWeek = opts.requestedWeek != null ? Number(opts.requestedWeek) : null;
  remote = {
    students: Array.isArray(remote?.students)?remote.students:[],
    events:   Array.isArray(remote?.events)?remote.events:[],
    weeks:    Array.isArray(remote?.weeks)?remote.weeks:[],
    weekSettings: Array.isArray(remote?.weekSettings)?remote.weekSettings:[],
  };
  let nextEvents = remote.events;
  const guard = pendingSaveGuard;
  if(guard) {
    if(guard.expiresAt<Date.now()) pendingSaveGuard=null;
    else if(remoteContainsSavedChanges(nextEvents,guard)) pendingSaveGuard=null;
    else nextEvents=mergeGuardedEvents(nextEvents,guard);
  }
  const nextWeeks = (remote.weeks.length?remote.weeks:[state.week||1]).map(Number).filter(w=>Number.isFinite(w)&&w>0);
  const hasPayloadData = remote.students.length > 0 || nextEvents.length > 0;

  // Nếu người dùng đã chuyển sang tuần khác trong lúc request cũ đang chạy,
  // chỉ lưu response cũ vào _weekEventsCache mà không ghi đè tuần hiện tại.
  if (weekPickedByUser && requestedWeek !== null && requestedWeek !== Number(state.week)) {
    _weekEventsCache.set(requestedWeek, {
      students: remote.students,
      events: nextEvents,
      weeks: nextWeeks,
      weekSettings: remote.weekSettings || [],
    });
    if (hasPayloadData) {
      const absChanged = mergeYearlyAbsences(nextEvents, [requestedWeek]);
      if (!opts.fromCache) _loadedAbsenceWeeks.add(requestedWeek);
      if (absChanged && state.activeTab === 'absence') render();
    }
    return;
  }

  // Đã BỎ live-toast (thông báo xanh chi tiết khi polling phát hiện dữ liệu
  // mới) theo yêu cầu — chỉ dùng thông báo ngắn gọn từ notifyScoreEdit() lúc
  // lưu điểm (xem saveScoreChanges). Việc dò "sự kiện mới nhất" qua polling
  // từng gây hiện nhầm thông báo của học sinh khác không liên quan tới lượt
  // sửa vừa broadcast.
  seenSignatures = new Set(nextEvents.map(eventSignature));
  // Bảo vệ tuần người dùng đã chọn: nếu weekPickedByUser === true, giữ nguyên
  // state.week (chỉ nhảy về latestWeek khi tuần đó thực sự không tồn tại
  // trong danh sách tuần của lớp).
  const latestWeek = pickLatestWeek(nextWeeks, remote.weekSettings);
  const currentWeekNum = Number(state.week);
  const hasPickedWeek = nextWeeks.some(w => Number(w) === currentWeekNum);
  const nw = weekPickedByUser
    ? (hasPickedWeek ? currentWeekNum : latestWeek)
    : latestWeek;

  const resolvedWeek = Number(nw);
  const cachedWeekPayload = {
    students: remote.students,
    events: nextEvents,
    weeks: nextWeeks,
    weekSettings: remote.weekSettings || [],
  };
  _weekEventsCache.set(resolvedWeek, cachedWeekPayload);

  if (!remote.students.length && !opts.silent) {
    _notify('Không đọc được học sinh trong sheet TUẦN hiện tại.', 'warn');
  }

  const authWeek = requestedWeek !== null ? requestedWeek : resolvedWeek;
  const absChanged = hasPayloadData ? mergeYearlyAbsences(nextEvents, [authWeek]) : false;
  if (hasPayloadData && !opts.fromCache) {
    _loadedAbsenceWeeks.add(authWeek);
  }

  // Polling (LIVE_REFRESH_MS) gọi applyRemoteData() liên tục dù dữ liệu
  // không hề đổi — trước đây setState() vẫn chạy mỗi lần, khiến toàn bộ
  // app bị render lại (phá huỷ + tạo lại toàn bộ bảng) mỗi 7 giây dù
  // chẳng có gì thay đổi. Giờ chỉ setState() khi dữ liệu THỰC SỰ khác.
  const unchanged = state.dataSource===DATA_SOURCE.GAS
    && resolvedWeek===Number(state.week)
    && sameEventSet(state.events, nextEvents)
    && sameStudentSet(state.students, remote.students)
    && sameWeekList(state.weeks, nextWeeks)
    && JSON.stringify(state.weekSettings||[])===JSON.stringify(remote.weekSettings||[]);
  if(unchanged) {
    if (absChanged && state.activeTab === 'absence') render();
    return;
  }

  // [P1-14] Cập nhật version từ remote nếu có
  if (remote.version) {
    _currentScoreboardVersion = remote.version;
  }

  // Cập nhật cache ngay sau khi áp dữ liệu mới — kể cả khi gọi từ
  // saveScoreChanges (sau xoá/thêm). Trước đây chỉ writeDataCache() trong
  // loadScoreboardData() nên cache giữ nguyên bản cũ sau mỗi lần lưu,
  // khiến reload trang / mở lại window vẫn hiện dữ liệu chưa xoá.
  writeDataCache(cachedWeekPayload, resolvedWeek);

  setState({
    students: remote.students, events: nextEvents, weeks: nextWeeks,
    weekSettings: remote.weekSettings||[], week: resolvedWeek,
    dataSource: DATA_SOURCE.GAS,
  }, `applyRemoteData(silent=${!!opts.silent})`);
}
function sameEventSet(a,b) {
  if(a===b) return true;
  if(!a||!b||a.length!==b.length) return false;
  const setA=new Set(a.map(eventSignature));
  return b.every(e=>setA.has(eventSignature(e)));
}
function sameStudentSet(a,b) {
  if(a===b) return true;
  if(!a||!b||a.length!==b.length) return false;
  return a.every((s,i)=>{
    const t=b[i];
    return t&&s.id===t.id&&s.name===t.name&&s.group===t.group&&s.role===t.role;
  });
}
function sameWeekList(a,b) {
  if(a===b) return true;
  if(!a||!b||a.length!==b.length) return false;
  return a.every((w,i)=>w===b[i]);
}

function scoreContentCounts(evs) {
  const m=new Map();
  evs.forEach(e=>{ const k=scoreContentSig(e); m.set(k,(m.get(k)||0)+1); });
  return m;
}
function getEventUid(ev) {
  const uid = ev?.id ?? ev?.eventId;
  return uid != null && String(uid).trim() !== '' ? String(uid).trim() : '';
}
function getEventTimestamp(ev) {
  const ts = ev?.timestamp ?? ev?.createdAt ?? ev?.ts;
  return ts != null && String(ts).trim() !== '' ? String(ts).trim() : '';
}
function isPositionalEventId(id) {
  return /^w\d+r\d+[pm]_\d+$/i.test(String(id || ''));
}
function isStableUniqueId(id) {
  return Boolean(id) && !isPositionalEventId(id) && !/^(local|draft)-/i.test(String(id));
}

// Khoá theo NỘI DUNG thuần (không gồm type/category/note) — dùng làm fallback
// khi bản ghi chỉ có ID theo vị trí dòng trong ô (`w{tuần}r{dòng}{p|m}_{chỉ số}`)
// và không có timestamp. Với bản ghi có `id`/`eventId` duy nhất hoặc `timestamp`,
// luôn ưu tiên định danh chính xác để tránh xoá nhầm các lỗi trùng nội dung.
function delContentKey(d) { return [d.studentId, d.week, normTitleForMatch(d.title), d.points].join('|'); }
function delTsKey(d) {
  const ts = getEventTimestamp(d);
  return ts ? `${delContentKey(d)}|ts:${ts}` : '';
}
function countByDelKey(evs) {
  const m=new Map();
  evs.forEach(e=>{ const k=delContentKey(e); m.set(k,(m.get(k)||0)+1); });
  return m;
}
function countByDelTsKey(evs) {
  const m=new Map();
  evs.forEach(e=>{ const k=delTsKey(e); if(k) m.set(k,(m.get(k)||0)+1); });
  return m;
}
function remoteContainsSavedChanges(remoteEvs,guard) {
  const counts=scoreContentCounts(remoteEvs);
  const addOk=guard.additions.every(e=>{ const k=scoreContentSig(e); const l=counts.get(k)||0; if(l<=0) return false; counts.set(k,l-1); return true; });

  const remoteUids = new Set(remoteEvs.map(getEventUid).filter(Boolean));
  const remoteCounts = countByDelKey(remoteEvs);
  const remoteTsCounts = countByDelTsKey(remoteEvs);
  const wantGoneContent = new Map();
  const wantGoneTs = new Map();
  let delOk = true;

  (guard.deletions||[]).forEach(d=>{
    const uid = getEventUid(d);
    if(isStableUniqueId(uid)) {
      if(remoteUids.has(uid)) delOk = false;
      return;
    }
    if(!d.title||!isFinite(d.points)) return;
    const ck = delContentKey(d);
    const tk = delTsKey(d);
    const remoteHasTsForContent = tk && remoteEvs.some(e=>delContentKey(e)===ck && Boolean(getEventTimestamp(e)));
    if(remoteHasTsForContent && (guard.beforeTsCounts?.get(tk)||0)>0) {
      wantGoneTs.set(tk,(wantGoneTs.get(tk)||0)+1);
    } else {
      wantGoneContent.set(ck,(wantGoneContent.get(ck)||0)+1);
    }
  });

  wantGoneTs.forEach((wantCount,tk)=>{
    const before = guard.beforeTsCounts?.get(tk)||0;
    const after  = remoteTsCounts.get(tk)||0;
    if(before-after < wantCount) delOk = false;
  });
  wantGoneContent.forEach((wantCount,k)=>{
    const before = guard.beforeDelCounts?.get(k)||0;
    const after  = remoteCounts.get(k)||0;
    if(before-after < wantCount) delOk = false;
  });
  return addOk && delOk;
}
function mergeGuardedEvents(remoteEvs,guard) {
  const counts=scoreContentCounts(remoteEvs);
  const droppedIdx = new Set();

  // Ưu tiên 1: khớp chính xác theo id / eventId duy nhất
  // Ưu tiên 2: khớp theo id vị trí kèm đúng nội dung (tránh ẩn nhầm dòng bị đánh số lại)
  // Ưu tiên 3: khớp theo nội dung + timestamp
  // Ưu tiên 4 (fallback): khớp theo delContentKey khi không có định danh duy nhất
  (guard.deletions||[]).forEach(d=>{
    const uid = getEventUid(d);
    if(isStableUniqueId(uid)) {
      const idx = remoteEvs.findIndex((e,i)=>!droppedIdx.has(i) && getEventUid(e)===uid);
      if(idx!==-1) droppedIdx.add(idx);
      return;
    }
    if(!d.title||!isFinite(d.points)) return;
    const ck = delContentKey(d);
    if(uid) {
      const idxPos = remoteEvs.findIndex((e,i)=>!droppedIdx.has(i) && getEventUid(e)===uid && delContentKey(e)===ck);
      if(idxPos!==-1) { droppedIdx.add(idxPos); return; }
    }
    const ts = getEventTimestamp(d);
    if(ts) {
      const idxTs = remoteEvs.findIndex((e,i)=>!droppedIdx.has(i) && delContentKey(e)===ck && getEventTimestamp(e)===ts);
      if(idxTs!==-1) { droppedIdx.add(idxTs); return; }
    }
    const idxFallback = remoteEvs.findIndex((e,i)=>!droppedIdx.has(i) && delContentKey(e)===ck);
    if(idxFallback!==-1) droppedIdx.add(idxFallback);
  });

  const guarded = remoteEvs.filter((_,i)=>!droppedIdx.has(i));
  const missing=[];
  guard.additions.forEach(e=>{ const k=scoreContentSig(e); const l=counts.get(k)||0; if(l>0) counts.set(k,l-1); else missing.push(e); });
  return [...missing,...guarded];
}

/* ============================================================
   11. LƯU ĐIỂM (SAVE SCORE) — optimistic update + save guard
*/

/** Xây dựng chữ ký (signature) duy nhất cho 1 lượt lưu, dùng để chặn gửi
 *  trùng nếu người dùng bấm Lưu nhiều lần liên tiếp cho cùng nội dung. */
function buildSaveRequestSignature(allowedAdditions, deletionDescriptors) {
  return JSON.stringify({
    a: allowedAdditions.map(e=>[e.studentId,e.week,e.title,e.points]).sort(),
    d: deletionDescriptors.map(d=>[
      getEventUid(d),
      d.studentId??'',
      d.week??'',
      d.title??'',
      d.points??'',
      getEventTimestamp(d),
    ]).sort(),
  });
}

/** [P1-14] Thực thi lưu điểm với mutex & hàng đợi */
async function _executeSaveScoreChanges(changes, idempotencyKey, version) {
  const { additions, deletions } = changes;
  const eventByUid = new Map();
  _yearlyAbsences.forEach(e => {
    const uid = getEventUid(e);
    if (uid) eventByUid.set(uid, e);
  });
  state.events.forEach(e => {
    const uid = getEventUid(e);
    if (uid) eventByUid.set(uid, e);
  });
  const deletionDescriptors = (deletions || []).map(raw => {
    const d = typeof raw === 'string' ? { id: raw } : { ...(raw || {}) };
    const uid = getEventUid(d);
    const matched = uid ? eventByUid.get(uid) : null;
    if (matched) {
      if (!d.id && matched.id) d.id = matched.id;
      if (!d.eventId && matched.eventId) d.eventId = matched.eventId;
      if (!d.studentId) d.studentId = matched.studentId;
      if (d.week == null) d.week = matched.week;
      if (!d.title) d.title = matched.title;
      if (!isFinite(d.points)) d.points = matched.points;
      if (!d.createdAt && matched.createdAt) d.createdAt = matched.createdAt;
      if (!d.timestamp && (matched.timestamp || matched.createdAt)) {
        d.timestamp = matched.timestamp || matched.createdAt;
      }
    } else if (uid && !d.id) {
      d.id = uid;
    }
    return d;
  });

  const { rawSummaries, canEditStudent } = getDerived();
  const allowed = additions.filter(e => {
    const st = rawSummaries.find(s => s.id === e.studentId);
    return st && canEditStudent(st);
  });
  const optimistic = allowed.map((e, i) => ({
    ...e,
    id: `local-${Date.now()}-${i}-${Math.random().toString(36).slice(2)}`,
    createdAt: e.createdAt || new Date().toISOString(),
  }));
  if (!optimistic.length && !deletionDescriptors.length) {
    if ((additions || []).length) {
      _notify('Không lưu được: bạn không có quyền chấm cho học sinh này, hoặc tuần đang chọn đã quá hạn chấm điểm.', 'error');
    }
    return { success: false, reason: 'no-permission' };
  }

  const prevEvents = state.events;
  const prevYearlyAbsences = new Map(_yearlyAbsences);
  const delUidSet = new Set(deletionDescriptors.map(getEventUid).filter(Boolean));
  const fallbackDropTsBudget = new Map();
  const fallbackDropContentBudget = new Map();
  deletionDescriptors.forEach(d => {
    const uid = getEventUid(d);
    if (uid && eventByUid.has(uid)) return;
    if (!d.title || !isFinite(d.points)) return;
    const tk = delTsKey(d);
    if (tk) {
      fallbackDropTsBudget.set(tk, (fallbackDropTsBudget.get(tk) || 0) + 1);
    } else {
      const ck = delContentKey(d);
      fallbackDropContentBudget.set(ck, (fallbackDropContentBudget.get(ck) || 0) + 1);
    }
  });
  const remainingEvents = prevEvents.filter(e => {
    const uid = getEventUid(e);
    if (uid && delUidSet.has(uid)) return false;
    const tk = delTsKey(e);
    if (tk) {
      const leftTs = fallbackDropTsBudget.get(tk) || 0;
      if (leftTs > 0) {
        fallbackDropTsBudget.set(tk, leftTs - 1);
        return false;
      }
    }
    const ck = delContentKey(e);
    const leftCk = fallbackDropContentBudget.get(ck) || 0;
    if (leftCk > 0) {
      fallbackDropContentBudget.set(ck, leftCk - 1);
      return false;
    }
    return true;
  });
  const nextEvents = [...optimistic, ...remainingEvents];
  const beforeDelCounts = countByDelKey(prevEvents);
  const beforeTsCounts = countByDelTsKey(prevEvents);
  pendingSaveGuard = {
    additions: optimistic,
    deletions: deletionDescriptors,
    beforeDelCounts,
    beforeTsCounts,
    expiresAt: Date.now() + SAVE_GUARD_MS
  };
  const curWeekNum = Number(state.week) || 1;

  // Đồng bộ ngay thao tác thêm/xoá vào kho lũy kế _yearlyAbsences và cache tuần tương ứng
  delUidSet.forEach(uid => {
    if (_yearlyAbsences.has(uid)) _yearlyAbsences.delete(uid);
  });
  deletionDescriptors.forEach(d => {
    const uid = getEventUid(d);
    const dw = Number(d.week);
    if (Number.isFinite(dw) && dw !== curWeekNum && _weekEventsCache.has(dw)) {
      const cw = _weekEventsCache.get(dw);
      if (cw && Array.isArray(cw.events)) {
        cw.events = cw.events.filter(e => !(uid && getEventUid(e) === uid));
      }
    }
    if (!uid && d.title && isFinite(d.points)) {
      const tk = delTsKey(d);
      const ck = delContentKey(d);
      for (const [k, e] of _yearlyAbsences.entries()) {
        if ((tk && delTsKey(e) === tk) || (!tk && delContentKey(e) === ck)) {
          _yearlyAbsences.delete(k);
          break;
        }
      }
    }
  });
  optimistic.forEach(e => {
    if (isAbsenceEvent(e)) {
      _yearlyAbsences.set(getAbsenceMapKey(e), e);
    }
  });

  _weekEventsCache.set(curWeekNum, {
    students: state.students,
    events: nextEvents,
    weeks: state.weeks,
    weekSettings: state.weekSettings || [],
  });
  setState({ events: nextEvents });
  if (state.dataSource !== DATA_SOURCE.GAS) {
    _notify('Đang dùng dữ liệu cục bộ (chưa kết nối được máy chủ) — thay đổi CHƯA được lưu, sẽ mất khi tải lại trang.', 'warn');
    return { success: false, reason: 'offline' };
  }

  savingActive = true;
  markActivity();
  try {
    const body = JSON.stringify({
      action: 'saveScoreChanges',
      additions: optimistic,
      deletions: deletionDescriptors,
      actorEmail: userEmail || undefined,
      actorName: userName || undefined,
      // [P1-14] Idempotency-Key & version cho OCC
      idempotencyKey,
      version,
    });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GAS_SAVE_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(gasUrl, { method: 'POST', body, signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
    }
    const json = await res.json();

    // [P1-14] Xử lý 409 Conflict - Optimistic Concurrency Control
    if (res.status === 409 || (json?.data && json.data.conflict === true)) {
      throw new Error('CONFLICT:' + (json?.data?.error || json?.error || 'Dữ liệu đã bị thay đổi ở phiên khác'));
    }

    if (json?.ok === false) {
      throw new Error(json.error || 'Máy chủ từ chối lưu điểm (không rõ lý do).');
    }
    if (json?.data && json.data.ok === false) {
      throw new Error(json.data.error || 'Máy chủ từ chối lưu điểm (không rõ lý do).');
    }
    if (!json?.data) {
      throw new Error('Không nhận được xác nhận đã lưu từ máy chủ — có thể chưa ghi được vào Google Sheets.');
    }

    // Xoá guard TRƯỚC khi áp data từ response
    pendingSaveGuard = null;

    // Cập nhật version từ response nếu có
    if (json?.data?.version) {
      _currentScoreboardVersion = json.data.version;
    }

    // Áp data từ response ngay lập tức
    applyRemoteData(normalizeScoreboardPayload(json), { silent: true, notify: false });

    // Broadcast cho người dùng khác
    if (optimistic.length) {
      const actor = userName || 'Ai đó';
      const uniqueStudentIds = [...new Set(optimistic.map(ev => ev.studentId))];
      uniqueStudentIds.forEach(sid => {
        const sn = state.students.find(s => s.id === sid)?.name || 'học sinh';
        notifyScoreEdit(actor, sn);
      });
    }

    // Báo lỗi xóa không khớp
    const unmatched = json?.data?.unmatchedDeletions;
    if (Array.isArray(unmatched) && unmatched.length) {
      pendingSaveGuard = null;
      const names = unmatched
        .map(u => `${u.title} (${u.points > 0 ? '+' : ''}${u.points})`)
        .join(', ');
      _notify(
        `Không xoá được: ${names}. Dữ liệu trên Sheet đã thay đổi — vui lòng tải lại và xoá lại.`,
        'error'
      );
    }

    // PATCHED: nếu response đã có đủ data → pull nhẹ (cache=true) sau 4s
    //          nếu response thiếu data (hiếm) → pull force sau 4s
    const freshFromResponse = normalizeScoreboardPayload(json);
    const responseHasData = Array.isArray(freshFromResponse.students)
      && freshFromResponse.students.length > 0;
    const savedWeek = Number(state.week) || 1;

    setTimeout(async () => {
      const fresh = await fetchScoreboardFromGas(!responseHasData, savedWeek);
      if (fresh && !fresh._notModified) {
        applyRemoteData(fresh, { silent: true, notify: false, requestedWeek: fresh._requestedWeek || savedWeek });
      }
    }, GAS_REFRESH_DELAY_MS);

    return { success: true };

  } catch (err) {
    console.error('[saveScoreChanges] Lưu điểm thất bại, đã hoàn tác:', err);
    pendingSaveGuard = null;
    const timedOut = err?.name === 'AbortError';
    const isConflict = String(err?.message || '').startsWith('CONFLICT:');
    
    if (isConflict) {
      const msg = err.message.replace('CONFLICT:', '');
      _notify(`Xung đột dữ liệu: ${msg}. Đang tải lại dữ liệu mới nhất...`, 'error');
      // Tải lại dữ liệu mới nhất từ server
      try {
        const reqWeek = Number(state.week) || 1;
        const fresh = await fetchScoreboardFromGas(true, reqWeek);
        if (fresh && !fresh._notModified) {
          applyRemoteData(fresh, { silent: false, notify: true, requestedWeek: fresh._requestedWeek || reqWeek });
        }
      } catch (e) {
        console.error('[saveScoreChanges] Failed to reload after conflict:', e);
      }
    } else {
      _notify(
        timedOut
          ? `Google Sheets phản hồi quá lâu (>${GAS_SAVE_TIMEOUT_MS / 1000}s). Đã hoàn tác, vui lòng thử lưu lại.`
          : String(err?.message || 'Không lưu được lên Google Sheets. Đã hoàn tác.'),
        'error'
      );
    }
    
    _yearlyAbsences.clear();
    prevYearlyAbsences.forEach((v, k) => _yearlyAbsences.set(k, v));
    _weekEventsCache.set(Number(state.week) || 1, {
      students: state.students,
      events: prevEvents,
      weeks: state.weeks,
      weekSettings: state.weekSettings || [],
    });
    setState({ events: prevEvents });
    return { success: false, reason: isConflict ? 'conflict' : (timedOut ? 'timeout' : 'error') };
  } finally {
    savingActive = false;
    // [P1-14] Xử lý hàng đợi mutation tiếp theo
    _processSaveQueue();
  }
}

/** [P1-14] Xử lý hàng đợi mutation lưu điểm */
function _processSaveQueue() {
  _saveMutex = false;
  if (_saveQueue.length > 0) {
    const next = _saveQueue.shift();
    _saveMutex = true;
    _executeSaveScoreChanges(next.changes, next.idempotencyKey, next.version);
  }
}

/** [P1-14] Entry point lưu điểm công khai - tuần tự hóa qua mutex & queue */
async function saveScoreChanges(changes) {
  // Sinh Idempotency-Key duy nhất cho batch mutation này
  const idempotencyKey = 'save-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  const version = _currentScoreboardVersion;

  const saveTask = { changes, idempotencyKey, version };

  if (_saveMutex) {
    // Đang có lưu điểm khác đang chạy -> xếp vào hàng đợi
    _saveQueue.push(saveTask);
    _notify('Đang xử lý yêu cầu lưu trước đó, thay đổi của bạn sẽ được lưu tiếp theo...', 'info');
    return;
  }

  // Không có lưu điểm nào đang chạy -> thực thi ngay
  _saveMutex = true;
  await _executeSaveScoreChanges(changes, idempotencyKey, version);
}
/**
 * addGvnnEvent({studentId, week, dayLabel, tiet})
 * ------------------------------------------------------------
 * Ghi 1 lần vi phạm "Giáo Viên Nhắc Nhở" (GVNN) theo action 'addGvnn' ở
 * backend — KHÁC với saveScoreChanges(): điểm trừ ở đây KHÔNG được tính
 * trước ở client, mà server tự đếm số lần đã ghi trong CÙNG (studentId,
 * week, dayLabel, tiet) rồi tính luỹ tiến (lần 1 -20, lần 2 -40, lần 3
 * -60...) ngay tại thời điểm INSERT.
 *
 * QUAN TRỌNG — thứ tự gọi: nếu cần ghi NHIỀU lần GVNN cùng lúc cho cùng
 * 1 học sinh/tiết (VD: AI parse ra 3 dòng GVNN cùng tiết, hoặc chấm tay
 * bấm nút GVNN 3 lần liên tiếp), PHẢI gọi hàm này TUẦN TỰ — await xong
 * lần gọi trước rồi mới gọi lần sau. Gọi song song (Promise.all/gộp mảng)
 * sẽ khiến tất cả các lần đều đọc thấy occurrence=1 (vì bản ghi trước
 * chưa kịp lưu vào DB) và đều bị trừ sai (-20 thay vì -20/-40/-60).
 *
 * Không throw khi lỗi nghiệp vụ (thiếu quyền, thiếu trường, server từ
 * chối) — trả về { ok:false, error } để nơi gọi (scoreboard-ai.js,
 * scoreboard-modal.js) tự xử lý riêng cho từng dòng GVNN, không làm
 * rollback các dòng GVNN khác đã lưu thành công trước đó trong cùng 1
 * lượt áp dụng hàng loạt.
 *
 * Trả về khi thành công: { ok:true, event, occurrence, periodTotal }.
 */
let eventQueue = Promise.resolve();

function addGvnnEvent(params) {
  const queued = eventQueue.then(() => _executeAddGvnnEvent(params));
  // Đảm bảo một lượt lỗi không làm tắc nghẽn các lượt kế tiếp trong hàng đợi
  eventQueue = queued.catch(() => {});
  return queued;
}

async function _executeAddGvnnEvent({ studentId, week, dayLabel, tiet } = {}) {
  const { rawSummaries, canEditStudent } = getDerived();
  const st = rawSummaries.find(s => s.id === studentId);
  if (!st || !canEditStudent(st)) {
    return { ok: false, error: 'Không có quyền chấm điểm học sinh này.' };
  }
  if (!week || !tiet) {
    return { ok: false, error: 'Thiếu Tuần hoặc Tiết.' };
  }
  if (state.dataSource !== DATA_SOURCE.GAS || !gasUrl) {
    return { ok: false, error: 'Chưa kết nối máy chủ (không ở chế độ GAS).' };
  }

  savingActive = true;
  markActivity();
  try {
    const body = JSON.stringify({
      action: 'addGvnn',
      studentId, week, dayLabel, tiet,
      createdBy: userEmail || undefined,
      createdByName: userName || undefined,
    });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GAS_SAVE_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(gasUrl, { method: 'POST', body, signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
    }
    const json = await res.json();

    if (json?.ok === false) {
      return { ok: false, error: json.error || 'Máy chủ từ chối ghi GVNN.' };
    }
    if (json?.data && json.data.ok === false) {
      return { ok: false, error: json.data.error || 'Máy chủ từ chối ghi GVNN.' };
    }
    const resultData = json?.data || {};

    // Áp dữ liệu bảng điểm mới nhất (đã bao gồm bản ghi GVNN vừa tạo) —
    // dùng normalizeScoreboardPayload() như saveScoreChanges() vì response
    // của addGvnnAction cũng lồng scoreboard trong data.scoreboard.
    if (resultData.scoreboard) {
      applyRemoteData(normalizeScoreboardPayload(json), { silent: true, notify: false });
    }
    if (resultData.event) {
      const actor = userName || 'Ai đó';
      const sn = state.students.find(s => s.id === studentId)?.name || st.name || 'học sinh';
      notifyScoreEdit(actor, sn);
    }

    return { ok: true, event: resultData.event, occurrence: resultData.occurrence, periodTotal: resultData.periodTotal };
  } catch (err) {
    console.error('[addGvnnEvent] Lỗi khi ghi GVNN:', err);
    const timedOut = err?.name === 'AbortError';
    return {
      ok: false,
      error: timedOut
        ? `Google Sheets phản hồi quá lâu (>${GAS_SAVE_TIMEOUT_MS / 1000}s).`
        : String(err?.message || 'Không ghi được GVNN lên máy chủ.'),
    };
  } finally {
    savingActive = false;
  }
}

/* ============================================================
   12. TOAST — helper thống nhất cho toàn bộ scoreboard
*/

/**
 * _notify(message, type?)
 * Hiển thị toast nổi qua A3Notify (pill trong iframe) VÀ
 * bridge lên desktop notification center qua postMessage.
 * type: 'success' | 'error' | 'warn' | 'info'  (mặc định 'info')
 */
function _notify(message, type) {
  type = type || 'info';
  const msg = String(message || '');
  if (!msg) return;
  if (window.A3Notify) window.A3Notify.show(msg, { type });
  try {
    window.parent.postMessage({ type: 'a3k64-notif', title: 'Bảng điểm', body: msg }, '*');
  } catch(e) {}
}

/* ── Toast khi có điểm mới từ polling live ──
   GHI CHÚ: không còn được gọi ở đâu (đã tắt live-toast trong applyRemoteData
   theo yêu cầu — chỉ dùng thông báo ngắn gọn từ notifyScoreEdit()). Giữ lại
   hàm này phòng khi cần bật lại, không xoá để tránh vỡ chỗ khác lỡ còn gọi. */
function showLiveToast(toast) {
  const type = toast.points !== undefined ? (toast.points >= 0 ? 'success' : 'error') : 'info';
  _notify(toast.message || '', type);
}

/* ── Broadcast khi lưu điểm ──
   TRƯỚC ĐÂY: gọi _notify() — hàm này CHỈ hiện pill cục bộ (A3Notify.show)
   và postMessage lên window.parent (chỉ trong cùng 1 trình duyệt). Nó
   KHÔNG bao giờ gửi gì lên GAS, nên các thiết bị/người dùng khác không
   bao giờ nhận được thông báo "vừa sửa điểm" dù backend (api.gs, action
   pushBroadcast/getBroadcasts) đã hỗ trợ đầy đủ.
   SỬA: gọi thẳng A3Notify.broadcast() kèm `gasUrl` của chính scoreboard
   này — không dựa vào A3Notify.gasUrl toàn cục, vì iframe scoreboard có
   instance `window.A3Notify` RIÊNG với context của desktop.js, nên
   _initNotify() bên desktop set gasUrl không hề lan được vào trong đây. */
function notifyScoreEdit(actorName, studentName) {
  const message = `${actorName || 'Ai đó'} vừa sửa điểm của ${studentName || 'học sinh'}`;
  // SỬA: KHÔNG gọi _notify() ở đây nữa — A3Notify.broadcast() bên dưới đã tự
  // hiện pill cục bộ cho tab hiện tại (bước 1 trong notify.js). Gọi cả hai
  // là nguyên nhân khiến người sửa thấy pill hiện 2 lần cho cùng 1 lần lưu
  // (kết hợp với việc client tự poll lại broadcast của chính mình → thành 3 lần).
  if (!gasUrl) {
    // Không có gasUrl (không cross-device được) → vẫn cần hiện pill cục bộ.
    _notify(message, 'info');
    return;
  }
  if (window.A3Notify && typeof window.A3Notify.broadcast === 'function') {
    window.A3Notify.broadcast(message, { type: 'info', gasUrl: gasUrl, frameSource: 'scoreboard' });
  } else {
    // Fallback: A3Notify không có broadcast() → tự hiện pill cục bộ + gọi thẳng GAS
    _notify(message, 'info');
    try {
      fetch(gasUrl + '?action=pushBroadcast&message=' +
        encodeURIComponent(message) + '&notifType=info&ts=' + Date.now(),
        { method: 'GET', redirect: 'follow' }
      ).catch(function(){});
    } catch(e) {}
  }
}


/* ============================================================
   13. STATE & RENDER WIRING
*/
// ── DEBUG TẠM: đặt true để in ra console AI đang gọi setState()/render()
//    và TẠI SAO. Đã xác định xong nguyên nhân chính (desktop.js recreate
//    iframe qua sự kiện 'storage') nên tắt mặc định — bật lại khi cần.
window.__A3_DEBUG_RENDER__ = false;

function setState(partial, __debugTag) {
  Object.assign(state, partial);
  if (window.__A3_DEBUG_RENDER__) {
    console.groupCollapsed(
      `%c🔥 setState()${__debugTag ? ' ['+__debugTag+']' : ''}`,
      'color:#f97316;font-weight:700'
    );
    console.log('partial:', partial);
    console.trace('call stack');
    console.groupEnd();
  }
  render();
}

/* ============================================================
   SVG ICONS (inline — no external dep)
*/
const Icons = {
  crown:     `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M3 21h18M5 21V9l7-6 7 6v12M9 21V13h6v8"/></svg>`,
  medal:     `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><circle cx="12" cy="15" r="6"/><path d="M8.5 8.5 7 4h10l-1.5 4.5"/></svg>`,
  trophy:    `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M8 21h8m-4-4v4"/><path d="M6 3H4v5a5 5 0 0 0 5 5h6a5 5 0 0 0 5-5V3h-2"/><path d="M6 3v5M18 3v5"/></svg>`,
  pencil:    `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>`,
  download:  `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  camera:    `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
  sparkles:  `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M9.94 2a.5.5 0 0 1 .49.4l.7 3.5 3.5.7a.5.5 0 0 1 0 .98l-3.5.7-.7 3.5a.5.5 0 0 1-.98 0l-.7-3.5-3.5-.7a.5.5 0 0 1 0-.98l3.5-.7.7-3.5A.5.5 0 0 1 9.94 2z"/></svg>`,
  refresh:   `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4"/></svg>`,
  chevdown:  `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`,
  check:     `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`,
  x:         `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  calendar:  `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  filter:    `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`,
  plus:      `<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
};

/* ============================================================
   BUILD CHART
*/
function niceStep(raw) {
  const exp=Math.floor(Math.log10(Math.max(raw,1)));
  const base=Math.pow(10,exp);
  const f=raw/base;
  if(f<=1) return base; if(f<=2) return 2*base; if(f<=5) return 5*base; return 10*base;
}
function buildScale(values) {
  const rawMax=Math.max(0,...values), rawMin=Math.min(0,...values);
  const rawRange=rawMax-rawMin;
  const targetRange=Math.max(50,rawRange||Math.max(Math.abs(rawMax),Math.abs(rawMin),50));
  const step=niceStep(targetRange/5);
  const maxY=rawMax>0?Math.ceil(rawMax/step)*step:0;
  const minY=rawMin<0?Math.floor(rawMin/step)*step:0;
  const ticks=[];
  for(let v=maxY;v>=minY;v-=step) ticks.push(Number(v.toFixed(10)));
  if(!ticks.includes(0)) ticks.push(0);
  return { minY, maxY:maxY===minY?maxY+step:maxY, ticks:ticks.sort((a,b)=>b-a) };
}
function pos(value,minY,maxY) {
  const r=maxY-minY||1; return Math.max(0,Math.min(100,((maxY-value)/r)*100));
}

function buildGroupChart(summaries) {
  const stats = getGroupStats(summaries);
  const values = stats.map(s=>s.average);
  const {minY,maxY,ticks}=buildScale(values);
  const zeroTop=pos(0,minY,maxY);
  return `
    <section class="score-panel chart-panel group-stats-v2-panel">
      <div class="section-heading"><span>📈</span><strong>Thống kê tổ</strong></div>
      <div class="group-stats-v2-chart">
        <div class="group-stats-v2-axis">
          ${ticks.map(t=>`<span style="top:${pos(t,minY,maxY)}%">${t}</span>`).join('')}
        </div>
        <div class="group-stats-v2-plot">
          <div class="group-stats-v2-grid">
            ${ticks.map(t=>`<i class="${t===0?'zero':''}" style="top:${pos(t,minY,maxY)}%"></i>`).join('')}
          </div>
          <div class="group-stats-v2-columns">
            ${stats.map(item=>{
              const vt=pos(item.average,minY,maxY);
              const neg=item.average<0;
              const h=Math.max(4,Math.abs(zeroTop-vt));
              const top=neg?zeroTop:vt;
              return `
                <div class="group-stats-v2-column">
                  <div class="group-stats-v2-track">
                    <div class="group-stats-v2-bar group-${item.group} ${neg?'negative':'positive'}" style="top:${top}%;height:${h}%">
                      <span>${Number(item.average).toFixed(1)}</span>
                    </div>
                  </div>
                  <strong>${item.label}</strong>
                  <small>TB ${Number(item.average).toFixed(1)} · Tổng ${item.total} · ${item.members.length} HS</small>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    </section>`;
}

/* ============================================================
   BUILD PODIUM
*/
function buildPodium(summaries, canEditStudent, highlightName) {
  const top=[...summaries].sort((a,b)=>b.total-a.total||compareByGivenName(a,b)).slice(0,3);
  const order=[top[1],top[0],top[2]].filter(Boolean);
  if(!top.length) return `<section class="score-panel ranking-panel"><div class="section-heading"><span>🏆</span><strong>Bảng vinh danh</strong></div><div style="padding:24px;text-align:center;color:var(--score-muted);font-size:13px">Chưa có dữ liệu điểm.</div></section>`;
  return `
    <section class="score-panel ranking-panel">
      <div class="section-heading"><span>🏆</span><strong>Bảng vinh danh</strong></div>
      <div class="podium-grid">
        ${order.map(student=>{
          const rank=top.findIndex(s=>s.id===student.id)+1;
          const ic=rank===1?Icons.crown:rank===2?Icons.medal:Icons.trophy;
          const canOpen=canEditStudent?canEditStudent(student):false;
          const isCur=highlightName&&normalizeVi(student.name)===normalizeVi(highlightName);
          return `
            <button type="button" class="podium-card rank-${rank}${isCur?' podium-current-user':''}" ${canOpen?`onclick="openStudent('${student.id}')"`:'disabled'} title="${escH(student.name)}">
              <div class="podium-rank">${ic}<span>#${rank}</span></div>
              <div class="podium-avatar" style="${isCur?'box-shadow:0 0 0 3px var(--accent),0 0 24px color-mix(in srgb,var(--accent) 50%,transparent);':''}"><span>${student.avatarInitial||lastNameInitial(student.name)}</span></div>
              <strong style="${isCur?'color:var(--accent);text-shadow:0 0 16px color-mix(in srgb,var(--accent) 60%,transparent);font-weight:900;':''}">${escH(student.name)}</strong>
              <span class="${scoreClass(student.total)}">${formatScore(student.total)}</span>
            </button>`;
        }).join('')}
      </div>
    </section>`;
}

/* ============================================================
   BUILD STUDENT TABLE
*/
function buildCompactTable(students, startIndex, canEditStudent, highlightName) {
  return `
    <div class="score-table-wrap compact-table-wrap">
      <table class="score-table compact-score-table">
        <thead><tr><th>STT</th><th>Học sinh</th><th>Điểm</th><th>Thứ</th><th>XL</th></tr></thead>
        <tbody>
          ${students.map((s,i)=>{
            const editable=canEditStudent?canEditStudent(s):false;
            const isCur=highlightName&&normalizeVi(s.name)===normalizeVi(highlightName);
            return `
              <tr class="${!editable?'readonly-student-row':''} ${isCur?'current-user-row':''}">
                <td>${startIndex+i+1}</td>
                <td>
                  <button type="button" class="student-name-button" onclick="openProfile('${s.id}')">${escH(s.name)}</button>
                  ${s.role?`<span class="student-role">${escH(s.role)}</span>`:''}
                </td>
                <td class="${scoreClass(s.total)}">${formatScore(s.total)}</td>
                <td class="rank-text">#${s.rank}</td>
                <td><span class="status-pill status-${statusClass(s.status)}">${s.status}</span></td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function buildStudentTable(students, opts={}) {
  const { title, compact, canEditStudent, highlightName, onEdit } = opts;

  if(compact) {
    const shouldSplit = title==='Danh sách cá nhân'&&students.length>12;
    if(shouldSplit) {
      const mid=Math.ceil(students.length/2);
      return `
        <section class="score-panel student-table-panel compact-split-panel">
          ${title?`<div class="table-title">${title}</div>`:''}
          <div class="compact-split-grid">
            ${buildCompactTable(students.slice(0,mid),0,canEditStudent,highlightName)}
            ${buildCompactTable(students.slice(mid),mid,canEditStudent,highlightName)}
          </div>
        </section>`;
    }
    return `
      <section class="score-panel student-table-panel">
        ${title?`<div class="table-title">${title}</div>`:''}
        ${buildCompactTable(students,0,canEditStudent,highlightName)}
      </section>`;
  }

  // Full scoring table — PC: bảng ngang như cũ; Mobile: card layout dọc
  const tableRows = students.map((s,idx)=>{
    const editable=canEditStudent?canEditStudent(s):false;
    const vis = s.events || [];
    const plus = [];
    const minus = [];
    for (let i = 0; i < vis.length; i++) {
      const e = vis[i];
      if (e.points > 0) plus.push(e);
      else if (e.points < 0) minus.push(e);
    }
    const vpos = s.positive !== undefined ? s.positive : plus.reduce((a,e)=>a+e.points,0);
    const vneg = s.negative !== undefined ? s.negative : minus.reduce((a,e)=>a+e.points,0);
    const isCur=highlightName&&normalizeVi(s.name)===normalizeVi(highlightName);
    return { s, idx, editable, plus, minus, vpos, vneg, isCur };
  });

  return `
    <section class="score-panel student-table-panel">
      ${title?`<div class="table-title">${title}</div>`:''}

      <!-- PC: bảng ngang — ẩn trên mobile -->
      <div class="score-table-wrap score-detail-desktop-only">
        <table class="score-table score-detail-table">
          <thead><tr>
            <th>STT</th><th>Học sinh</th><th>Cộng (+)</th><th>Điểm +</th>
            <th>Trừ (-)</th><th>Điểm -</th><th>Tổng</th><th>Xếp loại</th><th>Sửa</th>
          </tr></thead>
          <tbody>
            ${tableRows.map(({s,idx,editable,plus,minus,vpos,vneg,isCur})=>`
              <tr class="${!editable?'readonly-student-row':''} ${isCur?'current-user-row':''}">
                <td class="table-index">${idx+1}</td>
                <td class="student-cell">
                  <button type="button" class="student-name-button detail-name"
                    ${editable?`onclick="openStudent('${s.id}')"`:''}
                    ${!editable?'disabled':''}>
                    ${escH(s.name)}
                  </button>
                  <span class="student-role">Tổ ${s.group}${s.role?` · ${escH(s.role)}`:''}</span>
                </td>
                <td><div class="event-stack">${plus.length?plus.map(e=>`<span class="event-line event-plus">${escH(e.title)}</span>`).join(''):'<span class="muted-dash">-</span>'}</div></td>
                <td class="point-cell score-positive">${vpos>0?formatScore(vpos):'0'}</td>
                <td><div class="event-stack">${minus.length?minus.map(e=>`<span class="event-line event-minus">${escH(e.title)}</span>`).join(''):'<span class="muted-dash">-</span>'}</div></td>
                <td class="point-cell score-negative">${vneg<0?vneg:'0'}</td>
                <td class="total-cell ${scoreClass(s.total)}">${formatScore(s.total)}</td>
                <td><span class="status-pill status-${statusClass(s.status)}">${s.status}</span></td>
                <td>
                  <button class="edit-score-button" type="button"
                    ${editable?`onclick="openStudent('${s.id}')"`:''}
                    ${!editable||!onEdit?'disabled':''}
                    title="${editable?'Sửa điểm':'Bạn không có quyền'}">
                    ${Icons.pencil}
                  </button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>

      <!-- Mobile: card layout dọc — ẩn trên PC -->
      <div class="score-card-list score-detail-mobile-only">
        ${tableRows.map(({s,idx,editable,plus,minus,vpos,vneg,isCur})=>`
          <div class="score-student-card ${!editable?'readonly-student-row':''} ${isCur?'current-user-row':''}">
            <div class="ssc-top">
              <div class="ssc-left">
                <span class="ssc-stt">${idx+1}</span>
                <div class="ssc-nameblock">
                  <button type="button" class="student-name-button ssc-name"
                    ${editable?`onclick="openStudent('${s.id}')"`:''}
                    ${!editable?'disabled':''}>
                    ${escH(s.name)}
                  </button>
                  <span class="student-role">Tổ ${s.group}${s.role?` · ${escH(s.role)}`:''}</span>
                </div>
              </div>
              <button class="edit-score-button ssc-edit" type="button"
                ${editable?`onclick="openStudent('${s.id}')"`:''}
                ${!editable||!onEdit?'disabled':''}
                title="${editable?'Sửa điểm':'Bạn không có quyền'}">
                ${Icons.pencil}
              </button>
            </div>
            <div class="ssc-scores">
              <div class="ssc-score-item">
                <span class="ssc-score-label">Cộng</span>
                <span class="ssc-score-val score-positive">${vpos>0?formatScore(vpos):'0'}</span>
              </div>
              <div class="ssc-score-divider"></div>
              <div class="ssc-score-item">
                <span class="ssc-score-label">Trừ</span>
                <span class="ssc-score-val score-negative">${vneg<0?formatScore(vneg):'0'}</span>
              </div>
              <div class="ssc-score-divider"></div>
              <div class="ssc-score-item">
                <span class="ssc-score-label">Tổng</span>
                <span class="ssc-score-val ${scoreClass(s.total)}">${formatScore(s.total)}</span>
              </div>
              <span class="status-pill status-${statusClass(s.status)} ssc-badge">${s.status}</span>
            </div>
            ${(plus.length||minus.length)?`
              <div class="ssc-tags">
                ${plus.map(e=>`<span class="event-line event-plus">${escH(e.title)}</span>`).join('')}
                ${minus.map(e=>`<span class="event-line event-minus">${escH(e.title)}</span>`).join('')}
              </div>`:`<div class="ssc-tags"><span class="muted-dash" style="font-size:12px">Chưa có điểm</span></div>`
            }
          </div>`).join('')}
      </div>
    </section>`;
}

/* ============================================================
   BUILD OVERVIEW PAGE
*/







function renderMainContent(d) {
  if (state.dataSource === DATA_SOURCE.LOADING || (!state.students.length && state.dataSource !== DATA_SOURCE.ERROR)) {
    return buildSkeletonLoading();
  }
  if (state.dataSource === DATA_SOURCE.ERROR && !state.students.length) {
    return `
      <div style="padding:48px 24px;text-align:center;color:var(--score-muted);">
        <p style="margin-bottom:16px;font-size:14px;">Không thể tải dữ liệu bảng điểm từ máy chủ.</p>
        <button type="button" class="toolbar-button" onclick="loadScoreboardData(true)" style="margin:0 auto;display:inline-flex;align-items:center;width:auto;padding:8px 16px;cursor:pointer;">
          ${Icons.refresh}<span style="margin-left:6px;white-space:nowrap;">Thử lại</span>
        </button>
      </div>`;
  }
  if (state.activeTab === 'overview') return buildOverviewPage(d);
  if (state.activeTab === 'absence')  return buildAbsencePage(d);
  if (d.canUseScoringTab)             return buildScoringPage(d);
  return '';
}

function buildSkeletonLoading() {
  return `
    <div class="score-page scoreboard-skeleton">
      <section class="overview-feature-grid">
        <div class="score-panel skeleton-card" style="padding:20px;display:flex;flex-direction:column;gap:16px;">
          <div class="skeleton-shimmer" style="height:18px;width:35%;border-radius:6px;"></div>
          <div style="display:flex;gap:12px;justify-content:center;align-items:flex-end;height:130px;padding-top:12px;">
            <div class="skeleton-shimmer" style="width:28%;height:75px;border-radius:8px;"></div>
            <div class="skeleton-shimmer" style="width:28%;height:115px;border-radius:8px;"></div>
            <div class="skeleton-shimmer" style="width:28%;height:60px;border-radius:8px;"></div>
          </div>
        </div>
        <div class="score-panel skeleton-card" style="padding:20px;display:flex;flex-direction:column;gap:16px;">
          <div class="skeleton-shimmer" style="height:18px;width:30%;border-radius:6px;"></div>
          <div style="display:flex;gap:16px;align-items:flex-end;height:130px;padding:0 8px;">
            <div class="skeleton-shimmer" style="flex:1;height:80%;border-radius:6px;"></div>
            <div class="skeleton-shimmer" style="flex:1;height:95%;border-radius:6px;"></div>
            <div class="skeleton-shimmer" style="flex:1;height:65%;border-radius:6px;"></div>
            <div class="skeleton-shimmer" style="flex:1;height:88%;border-radius:6px;"></div>
          </div>
        </div>
      </section>
      <section class="score-panel skeleton-card" style="padding:20px;">
        <div class="skeleton-shimmer" style="height:18px;width:25%;margin-bottom:20px;border-radius:6px;"></div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${Array.from({ length: 8 }).map(() => `
            <div style="display:flex;gap:16px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.04);">
              <div class="skeleton-shimmer" style="width:24px;height:16px;border-radius:4px;"></div>
              <div class="skeleton-shimmer" style="flex:2;height:16px;border-radius:4px;"></div>
              <div class="skeleton-shimmer" style="flex:1;height:16px;border-radius:4px;"></div>
              <div class="skeleton-shimmer" style="width:48px;height:16px;border-radius:4px;"></div>
              <div class="skeleton-shimmer" style="width:64px;height:22px;border-radius:12px;"></div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>`;
}

function buildSkeletonLoading() {
  return `
    <style>
      @keyframes a3SkeletonPulse {
        0%, 100% { opacity: 0.35; }
        50% { opacity: 0.75; }
      }
      .scoreboard-skeleton .sk-pulse {
        background: var(--score-panel-bg, rgba(255,255,255,0.06));
        border-radius: 6px;
        animation: a3SkeletonPulse 1.6s ease-in-out infinite;
      }
    </style>
    <div class="score-page scoreboard-skeleton">
      <section class="overview-feature-grid">
        <div class="score-panel" style="padding:20px;display:flex;flex-direction:column;gap:16px;">
          <div class="sk-pulse" style="height:18px;width:35%;"></div>
          <div style="display:flex;gap:12px;justify-content:center;align-items:flex-end;height:130px;padding-top:12px;">
            <div class="sk-pulse" style="width:28%;height:75px;border-radius:8px;"></div>
            <div class="sk-pulse" style="width:28%;height:115px;border-radius:8px;"></div>
            <div class="sk-pulse" style="width:28%;height:60px;border-radius:8px;"></div>
          </div>
        </div>
        <div class="score-panel" style="padding:20px;display:flex;flex-direction:column;gap:16px;">
          <div class="sk-pulse" style="height:18px;width:30%;"></div>
          <div style="display:flex;gap:16px;align-items:flex-end;height:130px;padding:0 8px;">
            <div class="sk-pulse" style="flex:1;height:80%;"></div>
            <div class="sk-pulse" style="flex:1;height:95%;"></div>
            <div class="sk-pulse" style="flex:1;height:65%;"></div>
            <div class="sk-pulse" style="flex:1;height:88%;"></div>
          </div>
        </div>
      </section>
      <section class="score-panel" style="padding:20px;">
        <div class="sk-pulse" style="height:18px;width:25%;margin-bottom:20px;"></div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${Array.from({ length: 7 }).map(() => `
            <div style="display:flex;gap:16px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.04);">
              <div class="sk-pulse" style="width:24px;height:16px;"></div>
              <div class="sk-pulse" style="flex:2;height:16px;"></div>
              <div class="sk-pulse" style="flex:1;height:16px;"></div>
              <div class="sk-pulse" style="width:48px;height:16px;"></div>
              <div class="sk-pulse" style="width:64px;height:22px;border-radius:12px;"></div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>`;
}

function renderMainContent(d) {
  if (state.dataSource === DATA_SOURCE.LOADING || (!state.students.length && state.dataSource !== DATA_SOURCE.ERROR)) {
    return buildSkeletonLoading();
  }
  if (state.dataSource === DATA_SOURCE.ERROR && !state.students.length) {
    return `
      <div style="padding:48px 24px;text-align:center;color:var(--score-muted);">
        <p style="margin-bottom:16px;font-size:14px;">Không thể tải dữ liệu bảng điểm từ máy chủ.</p>
        <button type="button" class="toolbar-button" onclick="loadScoreboardData(true)" style="margin:0 auto;display:inline-flex;align-items:center;width:auto;padding:8px 16px;cursor:pointer;">
          ${Icons.refresh}<span style="margin-left:6px;white-space:nowrap;">Thử lại</span>
        </button>
      </div>`;
  }
  if (state.activeTab === 'overview') return buildOverviewPage(d);
  if (state.activeTab === 'absence')  return buildAbsencePage(d);
  if (d.canUseScoringTab)             return buildScoringPage(d);
  return '';
}

function buildOverviewPage(d) {  // TỐI ƯU: Tận dụng trực tiếp d.groupStats đã được tính sẵn trong getDerived(),
  // tránh gọi lại getGroupStats(d.groupFiltered) 4 lần trong vòng lặp map.
  const groupStatsMap = new Map((d.groupStats || []).map(s => [s.group, s]));
  const orderedGroups = normalizeOrder(state.groupOrder)
    .map(g => groupStatsMap.get(g))
    .filter(Boolean);

  if(state.viewMode==='students') {
    return `<div class="score-page overview-compact-page">
      ${buildStudentTable(d.sorted,{title:'Danh sách cá nhân',compact:true,canEditStudent:d.canUseScoringTab?d.canEditStudent:undefined,highlightName:d.highlightName})}
    </div>`;
  }

  return `<div class="score-page overview-compact-page">
    <section class="overview-feature-grid">
      ${buildPodium(d.rawSummaries,d.canUseScoringTab?d.canEditStudent:undefined,d.highlightName)}
      ${buildGroupChart(d.groupFiltered)}
    </section>
    <section class="group-overview-grid ordered-groups" id="group-overview-grid">
      ${orderedGroups.map((group,idx)=>`
        <div class="score-panel group-overview-card ordered-group-card" data-group="${group.group}">
          <div class="group-overview-title draggable-group-title clean-draggable-title"
            onmousedown="startGroupDrag(event,${group.group})"
            title="Giữ chuột và kéo ngang để đổi vị trí tổ">
            Tổ ${group.group}
          </div>
          ${buildCompactTable(group.members,0,d.canEditStudent,d.highlightName)}
        </div>`).join('')}
    </section>
  </div>`;
}

/* ============================================================
   BUILD SCORING PAGE
*/
function buildScoringPage(d) {
  return `<div class="score-page">
    <section class="score-panel">
      <div class="table-toolbar">
        <div class="section-heading-inner">
          <strong>Bảng chấm tuần ${state.week}</strong>
          ${d.permNote?`<span class="score-permission-note">${d.permNote}</span>`:''}
        </div>
      </div>
      ${buildStudentTable(d.scoringSummaries,{canEditStudent:d.canEditStudent,onEdit:true})}
    </section>
  </div>`;
}

/* ============================================================
   BUILD ABSENCE PAGE (Nghỉ tập trung — lũy kế cả năm)
*/
function buildAbsencePage(d) {
  const canEdit   = d.hasFullAccess || d.isGroupLeader;
  const todayStr  = new Date().toISOString().slice(0,10);
  const sortInfo  = state.ttSort || { key:'name', dir:'asc' };
  const colCount   = canEdit ? 9 : 8;

  function sortArrow(key) {
    if (sortInfo.key !== key) return '';
    return sortInfo.dir === 'asc' ? ' ▲' : ' ▼';
  }
  function sortTh(key, label, extraClass='', rowspan=1) {
    return `<th ${rowspan>1?`rowspan="${rowspan}"`:''} class="tt-sortable-th ${extraClass} ${sortInfo.key===key?'tt-th-active':''}" onclick="setTTSort('${key}')">${label}${sortArrow(key)}</th>`;
  }

  function checkGroup(count, kind) {
    // dấu tích lặp lại theo số lần, thay vì hiện số
    if (!count) return '<span class="tt-empty-dash">—</span>';
    const cls = kind === 'excused' ? 'tt-check-excused' : 'tt-check-unexcused';
    return `<span class="tt-check-group">${Array.from({length:count}).map(()=>`<span class="tt-check-icon ${cls}">${Icons.check}</span>`).join('')}</span>`;
  }

  // Ô "theo môn": mỗi môn 1 badge kèm số buổi đã nghỉ của riêng môn đó.
  function subjectBadges(s) {
    const otSubjects = getOnThiSubjects(s.id);
    const map = s.onThiBySubject || {};
    const keys = [...new Set([...otSubjects, ...Object.keys(map)])].filter(k => (map[k]||[]).length);
    if (!keys.length) return '<span class="tt-empty-dash">—</span>';
    return `<span class="ot-subject-list">${keys.map(k => {
      const n = map[k].length;
      const over = n > ONTHI_FREE_PER_SUBJECT;
      return `<span class="ot-subject-badge ${over?'ot-subject-over':''}" title="${k}: ${n} buổi (miễn ${ONTHI_FREE_PER_SUBJECT} buổi đầu)">${k} <b>×${n}</b></span>`;
    }).join('')}</span>`;
  }

  // Hàng chi tiết LUÔN được render trong DOM (kể cả khi đang đóng) — trạng thái
  // đóng/mở chỉ là CSS (.tt-detail-open), để toggleTTExpand() toggle class trực tiếp
  // trên đúng dòng, không cần render() lại toàn trang mỗi lần bấm tên.
  function buildDetailRow(s, isOpen) {
    const ttChips = s.ttHistory.length
      ? s.ttHistory.map(ev => `
        <span class="tt-chip ${ttAbsenceIsExcused(ev)?'tt-chip-excused':'tt-chip-unexcused'}">
          <span class="tt-chip-date">${formatTTDate(ttAbsenceDate(ev))}</span>
          <span class="tt-chip-label">${ttAbsenceIsExcused(ev)?'Có phép':'Không phép'}</span>
          ${ev.points ? `<span class="tt-chip-pts">${formatScore(ev.points)}</span>` : ''}
          ${canEdit?`<button type="button" class="tt-chip-del" onclick="removeTTAbsence('${ev.id}')" title="Xoá lần ghi nhận này (bấm nhầm)">${Icons.x||'&times;'}</button>`:''}
        </span>`).join('')
      : `<span class="tt-empty-dash">Chưa có buổi nghỉ tập trung nào</span>`;

    const map = s.onThiBySubject || {};
    const otSubjects = getOnThiSubjects(s.id);
    const subjKeys = Object.keys(map).sort((a,b)=>otSubjects.indexOf(a)-otSubjects.indexOf(b));
    const otBlocks = subjKeys.length
      ? subjKeys.map(subj => `
        <div class="ot-detail-subject">
          <span class="ot-detail-subject-name">${subj}</span>
          ${map[subj].map((ev, idx) => `
            <span class="tt-chip ${onThiIsExcused(ev)?'tt-chip-excused':'tt-chip-unexcused'}">
              <span class="tt-chip-date">${formatTTDate(onThiDate(ev))}</span>
              <span class="tt-chip-label">lần ${idx+1} · ${onThiIsExcused(ev)?'CP':'KP'}</span>
              <span class="tt-chip-pts">${ev.points ? formatScore(ev.points) : 'miễn'}</span>
              ${canEdit?`<button type="button" class="tt-chip-del" onclick="removeOnThiAbsence('${ev.id}')" title="Xoá lần ghi nhận này (bấm nhầm)">${Icons.x||'&times;'}</button>`:''}
            </span>`).join('')}
        </div>`).join('')
      : `<span class="tt-empty-dash">Chưa có buổi nghỉ ôn thi nào</span>`;

    return `<tr class="tt-detail-row${isOpen?' tt-detail-open':''}" id="tt-detail-${s.id}">
      <td colspan="${colCount}">
        <div class="abs-detail-wrap">
          <div class="abs-detail-block">
            <span class="abs-detail-title">Nghỉ tập trung</span>
            <div class="tt-chip-list">${ttChips}</div>
          </div>
          <div class="abs-detail-block">
            <span class="abs-detail-title">Nghỉ ôn thi (theo từng môn)</span>
            <div class="tt-chip-list ot-chip-list">${otBlocks}</div>
          </div>
        </div>
      </td></tr>`;
  }

  const electiveOptions = (studentId, slot) => subjects
    .filter(sub => !ONTHI_FIXED_SUBJECTS.includes(sub))
    .map(sub => `<option value="${sub}" ${readOnThiElectives(studentId)[slot]===sub?'selected':''}>${sub}</option>`).join('');

  const rows = d.ttAbsenceSummaries.map(s => {
    const otOver = Object.values(s.onThiBySubject||{}).some(list => list.length > ONTHI_FREE_PER_SUBJECT);
    const over   = s.ttTotalCount > TT_FREE_QUOTA || otOver;
    const isOpen = !!state.ttExpanded[s.id];
    const totalDeducted = s.absTotalDeducted ?? (s.ttDeducted + (s.onThiDeducted||0));
    return `
    <tr class="${over?'tt-row-over':''}">
      <td>
        <button type="button" id="tt-expand-btn-${s.id}" class="tt-name-expand-btn ${isOpen?'open':''}" onclick="toggleTTExpand('${s.id}')" title="Bấm để xem/xoá chi tiết từng lần nghỉ">
          <span class="tt-expand-chevron">${Icons.chevdown}</span>
          <span class="tt-expand-name">${escH(s.name)}</span>
        </button>
      </td>
      <td>Tổ ${s.group}</td>
      <td class="tt-count-cell abs-grp-tt">${checkGroup(s.ttExcusedCount,'excused')}</td>
      <td class="tt-count-cell abs-grp-tt">${checkGroup(s.ttUnexcusedCount,'unexcused')}</td>
      <td class="tt-count-cell abs-grp-ot">${checkGroup(s.onThiExcusedCount,'excused')}</td>
      <td class="tt-count-cell abs-grp-ot">${checkGroup(s.onThiUnexcusedCount,'unexcused')}</td>
      <td class="tt-count-cell abs-grp-ot ot-subject-cell">${subjectBadges(s)}</td>
      <td class="${totalDeducted<0?'score-negative':''}">${totalDeducted<0?formatScore(totalDeducted):'—'}</td>
      ${canEdit?`<td class="tt-actions-cell abs-actions-cell">
        <button type="button" class="tt-record-btn" id="tt-record-btn-${s.id}" onclick="toggleTTRecordPanel('${s.id}')" title="Ghi nhận buổi nghỉ mới">
          ${Icons.plus}<span>Ghi nhận</span>
        </button>
        <div class="tt-record-panel" id="tt-record-panel-${s.id}" style="display:none">
          <label class="tt-record-field">
            <span>Ngày nghỉ</span>
            <input type="date" class="tt-date-input" id="tt-date-${s.id}" value="${todayStr}" max="${todayStr}" title="Ngày nghỉ (dùng chung cho cả 2 loại)">
          </label>
          <div class="abs-action-row">
            <span class="abs-action-tag">Tập trung</span>
            <button type="button" class="tt-add-btn tt-add-excused" onclick="addTTAbsence('${s.id}',true)" title="Ghi nhận 1 buổi nghỉ tập trung có phép">+ CP</button>
            <button type="button" class="tt-add-btn tt-add-unexcused" onclick="addTTAbsence('${s.id}',false)" title="Ghi nhận 1 buổi nghỉ tập trung không phép">+ KP</button>
          </div>
          <div class="abs-action-row">
            <span class="abs-action-tag">Ôn thi</span>
            <select class="ot-subject-select" id="onthi-subject-${s.id}" title="Chọn môn ôn thi">
              ${getOnThiSubjects(s.id).map(sub => `<option value="${sub}">${sub}</option>`).join('')}
            </select>
            <button type="button" class="tt-add-btn tt-add-excused" onclick="addOnThiAbsence('${s.id}',true)" title="Ghi nhận 1 buổi nghỉ ôn thi có phép">+ CP</button>
            <button type="button" class="tt-add-btn tt-add-unexcused" onclick="addOnThiAbsence('${s.id}',false)" title="Ghi nhận 1 buổi nghỉ ôn thi không phép">+ KP</button>
          </div>
          <div class="ot-subject-config">
            <span class="ot-subject-config-label">Tổ hợp tự chọn: <b>${readOnThiElectives(s.id).join(' · ')}</b></span>
            <button type="button" class="ot-subject-config-edit" onclick="toggleOnThiSubjectEditor('${s.id}')" title="Đổi tổ hợp môn tự chọn của ${escH(s.name)}">${Icons.pencil}</button>
          </div>
          <div class="ot-subject-editor" id="ot-subject-editor-${s.id}" style="display:none">
            <select class="ot-subject-select" onchange="setStudentOnThiSubjects('${s.id}',0,this.value)" title="Môn tự chọn 1">${electiveOptions(s.id,0)}</select>
            <select class="ot-subject-select" onchange="setStudentOnThiSubjects('${s.id}',1,this.value)" title="Môn tự chọn 2">${electiveOptions(s.id,1)}</select>
          </div>
        </div>
      </td>`:''}
    </tr>${buildDetailRow(s, isOpen)}`;
  }).join('');


  return `<div class="score-page">
    <section class="score-panel">
      <div class="table-toolbar">
        <div class="section-heading-inner">
          <div class="tt-heading-row">
            <strong>Theo dõi nghỉ học (lũy kế cả năm học)</strong>
          </div>          <span class="score-permission-note">
            <b>Nghỉ tập trung:</b> 2 buổi đầu miễn, từ buổi 3 trừ 200 (có phép) / 400 (không phép).
            <b>Nghỉ ôn thi:</b> tính riêng từng môn — mỗi môn được nghỉ 1 buổi không trừ, từ buổi thứ 2 của môn đó trừ 100, 200, 300, 400... (cấp số cộng 100).
            Mỗi học sinh có tổ hợp 2 môn tự chọn riêng — bấm ✎ trong ô "Ghi nhận" của từng bạn để đổi.
            Bấm tên học sinh để xem/xoá từng lần. Bấm tiêu đề cột để sắp xếp.
          </span>
        </div>
      </div>
      <div class="score-table-wrap">
        <table class="score-table tt-absence-table abs-merged-table">
          <thead>
            <tr class="abs-group-head">
              ${sortTh('name','Học sinh','abs-th-lead',2)}
              ${sortTh('group','Tổ','',2)}
              <th colspan="2" class="abs-group-th abs-grp-tt">Nghỉ tập trung</th>
              <th colspan="3" class="abs-group-th abs-grp-ot">Nghỉ ôn thi (theo môn)</th>
              ${sortTh('all-deducted','Điểm đã trừ','',2)}
              ${canEdit?'<th rowspan="2" class="abs-th-plain">Ghi nhận (chọn ngày nghỉ)</th>':''}
            </tr>
            <tr>
              ${sortTh('excused','Có phép','abs-grp-tt')}${sortTh('unexcused','Không phép','abs-grp-tt')}
              ${sortTh('ot-excused','Có phép','abs-grp-ot')}${sortTh('ot-unexcused','Không phép','abs-grp-ot')}
              ${sortTh('ot-total','Chi tiết môn','abs-grp-ot')}
            </tr>
          </thead>
          <tbody>${rows || `<tr><td colspan="${colCount}" style="text-align:center;color:var(--score-muted)">Không có học sinh phù hợp bộ lọc</td></tr>`}</tbody>
        </table>
      </div>
    </section>
  </div>`;
}

/* ============================================================
   BUILD LEFT SIDEBAR
*/
function buildFilterSelect(id,value,options,disabled,title='') {
  const cur=options.find(o=>String(o.value)===String(value))||options[0];
  return `
    <div class="filter-select" id="fs-${id}">
      <button type="button" class="filter-select-button" ${disabled?'disabled':''} title="${title}"
        onclick="toggleFilterSelect('${id}',event)">
        <span>${cur?.label||'Chọn'}</span>${Icons.chevdown}
      </button>
      <div class="filter-select-menu" id="fsm-${id}" style="display:none">
        ${options.map(o=>`
          <button type="button" class="filter-select-option ${String(o.value)===String(value)?'active':''}"
            data-value="${o.value}"
            onmousedown="event.stopPropagation()"
            onclick="selectFilterOption('${id}','${o.value}',event)">
            ${o.label}
          </button>`).join('')}
      </div>
    </div>`;
}

function buildGroupMultiSelect(value) {
  const groups=['1','2','3','4'];
  const allSel=!value.length;
  const label=allSel?'Tất cả tổ':groups.filter(g=>value.includes(g)).map(g=>`Tổ ${g}`).join(' + ');
  return `
    <div class="filter-select group-multi-select" id="fs-group">
      <button type="button" class="filter-select-button" onclick="toggleFilterSelect('group',event)">
        <span>${label}</span>${Icons.chevdown}
      </button>
      <div class="filter-select-menu group-multi-menu" id="fsm-group" style="display:none">
        <button type="button" class="filter-select-option group-multi-option ${allSel?'active':''}" data-group="all" onmousedown="event.stopPropagation()" onclick="selectGroupAll(event)">
          <span class="group-check-box">${allSel?Icons.check:''}</span><span>Tất cả tổ</span>
        </button>
        ${groups.map(g=>{
          const checked=!allSel&&value.includes(g);
          return `<button type="button" class="filter-select-option group-multi-option ${checked?'active':''}" data-group="${g}" onmousedown="event.stopPropagation()" onclick="toggleGroup('${g}',event)">
            <span class="group-check-box">${checked?Icons.check:''}</span><span>Tổ ${g}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
}

function buildSidebar(d) {
  const isOverview=state.viewMode==='overview';
  const isScoring=state.activeTab==='scoring';
  const mobOpen=!!state.mobileFilterOpen;
  return `
    <aside class="scoreboard-left-tools${mobOpen?' sidebar-mobile-open':''}">
      <div class="left-tools-title">
        <div class="left-tools-title-row">
          <div>
            <span>A3K64</span><strong>Bộ lọc</strong><small>Điều khiển bảng điểm</small>
          </div>
          <button type="button" class="sidebar-toggle-btn sidebar-toggle-mobile" onclick="closeMobileFilter()"
            title="Đóng bộ lọc">
            <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" width="16" height="16">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="score-filter-bar">
        <div class="score-filter">
          <span>${Icons.calendar} Tuần</span>
          <div class="week-select-row">
            ${buildFilterSelect('week',state.week,state.weeks.map(w=>({value:w,label:`Tuần ${w}`})),false)}
            <button type="button" class="create-week-button" onclick="requestCreateWeek()"
              ${!d.canCreateWeek||state.isCreatingWeek?'disabled':''}
              title="${d.canCreateWeek?'Tạo tuần mới':'Chỉ tổ trưởng, lớp trưởng, bí thư hoặc GVCN được tạo tuần mới'}">
              ${Icons.plus}
            </button>
          </div>
        </div>
        ${d.permNote?`<div class="score-sync-warning">${d.permNote}</div>`:''}
        <div class="score-filter">
          <span>${Icons.filter} Chế độ xem</span>
          ${buildFilterSelect('viewMode',state.viewMode,[{value:'overview',label:'Tổng quan'},{value:'students',label:'Cá nhân'}],isScoring,isScoring?'Bảng chấm không dùng chế độ xem':'')}
        </div>
        <div class="score-filter">
          <span>Tổ</span>
          ${buildGroupMultiSelect(state.groupFilter)}
        </div>
        <div class="score-filter">
          <span>Xếp loại</span>
          ${buildFilterSelect('statusFilter',state.statusFilter,[
            {value:'all',label:'Tất cả xếp loại'},{value:SCORE_STATUS.GOOD,label:'Tốt'},
            {value:SCORE_STATUS.FAIR,label:'Khá'},{value:SCORE_STATUS.PASS,label:'Đạt'},{value:SCORE_STATUS.FAIL,label:'CĐ'}],
            isOverview||isScoring,isOverview?'Chỉ mở khi xem Cá nhân':isScoring?'Bảng chấm không dùng lọc xếp loại':'')}
        </div>
        <div class="score-filter">
          <span>Sắp xếp</span>
          ${buildFilterSelect('sortMode',state.sortMode,[
            {value:'score-desc',label:'Điểm cao đến thấp'},{value:'score-asc',label:'Điểm thấp đến cao'},
            {value:'name-az',label:'Theo tên A-Z'},{value:'name-za',label:'Theo tên Z-A'}],
            isOverview||isScoring)}
        </div>
      </div>
      <div class="left-mini-section">
        <div class="left-mini-title">Tóm tắt tuần</div>
        <div class="mini-stat"><span>Tổng điểm</span><strong class="${scoreClass(d.totalScore)}">${d.totalScore>0?`+${d.totalScore}`:d.totalScore}</strong></div>
        <div class="mini-stat"><span>Ổn định</span><strong>${d.goodCount}/${d.groupFiltered.length}</strong></div>
        <div class="mini-stat"><span>Cần chú ý</span><strong>${d.warnCount}</strong></div>
        <div class="mini-stat"><span>Tổ dẫn đầu</span><strong>${d.topGroup?.label||'Chưa có'}</strong></div>
      </div>
    </aside>`;
}

function toggleMobileFilter() {
  setState({ mobileFilterOpen: !state.mobileFilterOpen }, 'toggleMobileFilter');
}

function closeMobileFilter() {
  if (state.mobileFilterOpen) setState({ mobileFilterOpen: false }, 'closeMobileFilter');
}

/* ============================================================
   MAIN RENDER
*/
// Các cờ này chỉ đổi giá trị đúng 1 lần khi shell/modal thật sự
// "mở mới" — dùng để chỉ cho animation chạy lúc đó, không chạy lại
// mỗi khi setState() làm render() dựng lại toàn bộ innerHTML (gõ phím,
// tick checkbox, đổi tab...).
let __a3AppMounted = false;
let __a3PrevCreateWeekOpen = false;

// Giữ focus + vị trí con trỏ của input/textarea đang gõ dở qua một lần
// render(), vì render() thay toàn bộ innerHTML nên input cũ bị huỷ và
// tạo input mới → mất focus, con trỏ nhảy về cuối, cảm giác như "nháy".
function __a3CaptureFocus(root) {
  const el = document.activeElement;
  if (!el || !root || !root.contains(el)) return null;
  if (!el.id) return null;
  const info = { id: el.id };
  if (typeof el.selectionStart === 'number') {
    info.selectionStart = el.selectionStart;
    info.selectionEnd = el.selectionEnd;
  }
  return info;
}
function __a3RestoreFocus(root, info) {
  if (!info) return;
  const el = root.querySelector('#' + CSS.escape(info.id));
  if (!el) return;
  el.focus({ preventScroll: true });
  if (typeof info.selectionStart === 'number' && typeof el.setSelectionRange === 'function') {
    try { el.setSelectionRange(info.selectionStart, info.selectionEnd); } catch {}
  }
}

// Những vùng UI nào thực sự cần dựng lại "shell" (sidebar/header/app-wrapper)?
// Đổi tab, mở/đóng modal tạo tuần, đổi vai trò, mở/đóng filter mobile — có.
// Còn lại (thêm/xoá điểm, thêm/xoá buổi nghỉ, gõ ô tìm kiếm...) chỉ cần thay
// nội dung `.scoreboard-content` (và sidebar nếu số liệu đổi) — KHÔNG cần
// huỷ + dựng lại toàn bộ `.scoreboard-app`, nên không còn cảm giác "reload
// lại hết trang" mỗi lần ghi nhận 1 buổi nghỉ.
let __a3PrevShellKey = null;
function __a3ShellKey(d) {
  // Không đưa state.week vào shell key để thao tác chuyển tuần luôn chạy
  // Soft Render (0ms), nhưng vẫn đưa danh sách weeks & isCreatingWeek để
  // tự dựng lại shell khi tạo tuần mới hoặc nhận danh sách tuần mới.
  return JSON.stringify([
    d.role, d.isStudentOnly, d.canUseScoringTab,
    state.activeTab, state.mobileFilterOpen, state.createWeekConfirmOpen,
    state.dataSource, state.isCreatingWeek, (state.weeks || []).join(','),
  ]);
}

function syncFilterSelectDOM(rootEl, id, value, options, disabled, title = '') {
  const fs = rootEl.querySelector(`#fs-${id}`);
  if (!fs) return;
  const valStr = String(value);
  const cur = options.find(o => String(o.value) === valStr) || options[0];
  const btn = fs.querySelector('.filter-select-button');
  if (btn) {
    const span = btn.querySelector('span');
    if (span) {
      span.textContent = cur ? cur.label : (id === 'week' ? `Tuần ${valStr}` : 'Chọn');
    }
    btn.disabled = !!disabled;
    btn.title = title;
  }
  const menu = fs.querySelector(`#fsm-${id}`);
  if (menu) {
    menu.querySelectorAll('.filter-select-option').forEach(opt => {
      const optVal = opt.dataset.value !== undefined
        ? opt.dataset.value
        : (opt.getAttribute('onclick')?.match(/selectFilterOption\([^,]+,'([^']*)'/)?.[1] ?? '');
      opt.classList.toggle('active', String(optVal) === valStr);
    });
  }
}

function syncSidebarSoft(sidebarEl, d) {
  if (!sidebarEl) return;
  const isOverview = state.viewMode === 'overview';
  const isScoring  = state.activeTab === 'scoring';

  // Đồng bộ chọn Tuần (#fs-week / #fsm-week)
  syncFilterSelectDOM(
    sidebarEl,
    'week',
    state.week,
    state.weeks.map(w => ({ value: w, label: `Tuần ${w}` })),
    false
  );
  const weekBtnSpan = sidebarEl.querySelector('#fs-week .filter-select-button span');
  if (weekBtnSpan) weekBtnSpan.textContent = `Tuần ${state.week}`;

  // Đồng bộ Chế độ xem, Xếp loại, Sắp xếp
  syncFilterSelectDOM(
    sidebarEl,
    'viewMode',
    state.viewMode,
    [{ value: 'overview', label: 'Tổng quan' }, { value: 'students', label: 'Cá nhân' }],
    isScoring,
    isScoring ? 'Bảng chấm không dùng chế độ xem' : ''
  );

  syncFilterSelectDOM(
    sidebarEl,
    'statusFilter',
    state.statusFilter,
    [
      { value: 'all', label: 'Tất cả xếp loại' },
      { value: SCORE_STATUS.GOOD, label: 'Tốt' },
      { value: SCORE_STATUS.FAIR, label: 'Khá' },
      { value: SCORE_STATUS.PASS, label: 'Đạt' },
      { value: SCORE_STATUS.FAIL, label: 'CĐ' },
    ],
    isOverview || isScoring,
    isOverview ? 'Chỉ mở khi xem Cá nhân' : (isScoring ? 'Bảng chấm không dùng lọc xếp loại' : '')
  );

  syncFilterSelectDOM(
    sidebarEl,
    'sortMode',
    state.sortMode,
    [
      { value: 'score-desc', label: 'Điểm cao đến thấp' },
      { value: 'score-asc', label: 'Điểm thấp đến cao' },
      { value: 'name-az', label: 'Theo tên A-Z' },
      { value: 'name-za', label: 'Theo tên Z-A' },
    ],
    isOverview || isScoring
  );

  // Đồng bộ filter Tổ (#fs-group)
  const fsGroup = sidebarEl.querySelector('#fs-group');
  if (fsGroup) {
    const groups = ['1', '2', '3', '4'];
    const allSel = !state.groupFilter.length;
    const groupLabel = allSel
      ? 'Tất cả tổ'
      : groups.filter(g => state.groupFilter.includes(g)).map(g => `Tổ ${g}`).join(' + ');
    const gSpan = fsGroup.querySelector('.filter-select-button span');
    if (gSpan) gSpan.textContent = groupLabel;
    fsGroup.querySelectorAll('.group-multi-option').forEach(opt => {
      const gKey = opt.dataset.group;
      const checked = gKey === 'all' ? allSel : (!allSel && state.groupFilter.includes(gKey));
      opt.classList.toggle('active', checked);
      const box = opt.querySelector('.group-check-box');
      if (box) box.innerHTML = checked ? Icons.check : '';
    });
  }

  // Đồng bộ cảnh báo khóa tuần & nút tạo tuần
  const createBtn = sidebarEl.querySelector('.create-week-button');
  if (createBtn) {
    createBtn.disabled = !d.canCreateWeek || state.isCreatingWeek;
    createBtn.title = d.canCreateWeek
      ? 'Tạo tuần mới'
      : 'Chỉ tổ trưởng, lớp trưởng, bí thư hoặc GVCN được tạo tuần mới';
  }
  const filterBar = sidebarEl.querySelector('.score-filter-bar');
  if (filterBar) {
    let warnEl = filterBar.querySelector('.score-sync-warning');
    if (d.permNote) {
      if (!warnEl) {
        warnEl = document.createElement('div');
        warnEl.className = 'score-sync-warning';
        const firstFilter = filterBar.querySelector('.score-filter');
        if (firstFilter && firstFilter.nextSibling) {
          filterBar.insertBefore(warnEl, firstFilter.nextSibling);
        } else {
          filterBar.appendChild(warnEl);
        }
      }
      warnEl.textContent = d.permNote;
    } else if (warnEl) {
      warnEl.remove();
    }
  }

  // Đồng bộ khối "Tóm tắt tuần" trên sidebar
  const miniEl = sidebarEl.querySelector('.left-mini-section');
  if (miniEl) {
    miniEl.innerHTML = `
      <div class="left-mini-title">Tóm tắt tuần</div>
      <div class="mini-stat"><span>Tổng điểm</span><strong class="${scoreClass(d.totalScore)}">${d.totalScore > 0 ? `+${d.totalScore}` : d.totalScore}</strong></div>
      <div class="mini-stat"><span>Ổn định</span><strong>${d.goodCount}/${d.groupFiltered.length}</strong></div>
      <div class="mini-stat"><span>Cần chú ý</span><strong>${d.warnCount}</strong></div>
      <div class="mini-stat"><span>Tổ dẫn đầu</span><strong>${d.topGroup?.label || 'Chưa có'}</strong></div>`;
  }
}

let _renderRafId = null;
function render(immediate = false) {
  if (immediate) {
    if (_renderRafId) { cancelAnimationFrame(_renderRafId); _renderRafId = null; }
    _doRender();
    return;
  }
  if (_renderRafId) return;
  _renderRafId = requestAnimationFrame(() => {
    _renderRafId = null;
    _doRender();
  });
}

function _doRender() {
  if (window.__A3_DEBUG_RENDER__) {
    console.log(`%c🔥 SCOREBOARD RENDER @ ${new Date().toISOString().slice(11,23)}`, 'color:#ef4444;font-weight:800');
  }
  const d = getDerived();
  const root = document.getElementById('scoreboard-root');
  if(!root) return;

  // "Mở mới" hay chỉ là re-render trong lúc vẫn đang mở?
  const shellFirstPaint = !__a3AppMounted;
  const createWeekOpenNow = !!state.createWeekConfirmOpen;
  const createWeekJustOpened = createWeekOpenNow && !__a3PrevCreateWeekOpen;

  const shellKey = __a3ShellKey(d);
  const needFullShell = shellFirstPaint || shellKey !== __a3PrevShellKey || !root.querySelector('.scoreboard-app');
  __a3PrevShellKey = shellKey;

  const focusInfo = __a3CaptureFocus(root);
  const prevScrollEl = root.querySelector('.scoreboard-content');
  const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;


    if (!needFullShell) {
    // ── SOFT RENDER: chỉ thay phần nội dung và đồng bộ sidebar, giữ nguyên shell ──
    const contentEl = root.querySelector('.scoreboard-content');
    const sidebarEl = root.querySelector('.scoreboard-left-tools');
    if (contentEl) {
      contentEl.innerHTML = renderMainContent(d);
    }
    if (sidebarEl) {
      sidebarEl.classList.toggle('sidebar-mobile-open', !!state.mobileFilterOpen);
      syncSidebarSoft(sidebarEl, d);
    }
    const backdrop = root.querySelector('.sidebar-mobile-backdrop');
    if (backdrop) {
      backdrop.classList.toggle('show', !!state.mobileFilterOpen);
    }
    root.querySelectorAll('.scoreboard-tabs button').forEach(btn => {
      const tabKey = btn.getAttribute('onclick')?.match(/setTab\('([^']+)'\)/)?.[1];
      if (tabKey) btn.classList.toggle('active', tabKey === state.activeTab);
    });
    syncToolbarExcelButton(state.activeTab);
    __a3RestoreFocus(root, focusInfo);    const newScrollEl2 = root.querySelector('.scoreboard-content');
    if (newScrollEl2 && prevScrollTop) newScrollEl2.scrollTop = prevScrollTop;
    return;
  }

  root.innerHTML = `
    <div class="scoreboard-app ${shellFirstPaint?'a3-enter':''} role-${d.role} ${d.isStudentOnly?'student-readonly-mode':''}">
      ${buildSidebar(d)}
      <div class="sidebar-mobile-backdrop${state.mobileFilterOpen?' show':''}" onclick="closeMobileFilter()"></div>
      <section class="scoreboard-main">
        <!-- Header -->
        <header class="scoreboard-header">
          <div class="header-title-row">
            <button type="button" class="mobile-filter-trigger" onclick="toggleMobileFilter()" title="Bộ lọc">${Icons.filter}</button>
            <div>
              <span class="app-eyebrow">Bảng chấm điểm</span>
              <h1>System <b>A3K64</b></h1>
              <p>Quản lý điểm thi đua, xếp hạng học tập và nề nếp theo tuần.</p>
            </div>
          </div>
          <nav class="scoreboard-tabs three-tabs">
            <button type="button" class="${state.activeTab==='overview'?'active':''}" onclick="setTab('overview')">Tổng quan</button>
            <button type="button" class="${state.activeTab==='scoring'?'active':''}"
              onclick="${d.canUseScoringTab?`setTab('scoring')`:'null'}"
              ${!d.canUseScoringTab?'disabled':''}>Bảng chấm</button>
            <button type="button" class="${state.activeTab==='absence'?'active':''}" onclick="setTab('absence')">Theo dõi nghỉ</button>
          </nav>
        </header>
        <!-- Toolbar -->
        ${!d.isStudentOnly?`

          <div class="scoreboard-actionbar">
            <div class="sb-toolbar-actions">
              <button type="button" id="sb-btn-excel" class="sb-tb-btn sb-tb-excel" aria-label="${getToolbarExcelLabel(state.activeTab)}" data-tip="${getToolbarExcelLabel(state.activeTab)}" title="${getToolbarExcelLabel(state.activeTab)}" onclick="return window.handleToolbarExcelExport && window.handleToolbarExcelExport(event);">
                ${Icons.download}
                <span class="sb-sr">${getToolbarExcelLabel(state.activeTab)}</span>
              </button>              <button type="button" id="sb-btn-capture" class="sb-tb-btn sb-tb-capture" aria-label="Chụp ảnh" data-tip="Chụp ảnh" title="Chụp ảnh">
                ${Icons.camera}
                <span class="sb-sr">Chụp ảnh</span>
              </button>
              <button type="button" id="sb-ai-trigger" class="sb-tb-btn sb-tb-ai" onclick="return window.__openSbAiMenu && window.__openSbAiMenu(event, this);" aria-haspopup="menu" aria-expanded="false" aria-label="Công cụ AI" data-tip="Công cụ AI" title="Công cụ AI">
                <span aria-hidden="true">✨</span>
                <svg class="sb-tb-caret" viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                <span class="sb-sr">Công cụ AI</span>
              </button>
              <button type="button" id="sb-btn-refresh" class="sb-tb-btn sb-tb-refresh" onclick="resetData()" aria-label="Làm mới dữ liệu" data-tip="Làm mới dữ liệu" title="Làm mới dữ liệu">
                ${Icons.refresh}
                <span class="sb-sr">Làm mới dữ liệu</span>
              </button>
            </div>
          </div>`:''}        <!-- Content -->
        <main class="scoreboard-content">
          ${renderMainContent(d)}
        </main>
      </section>
    </div>

    <!-- Create week modal -->
    ${state.createWeekConfirmOpen?`
      <div class="create-week-modal-backdrop ${createWeekJustOpened?'a3-enter':''}" onclick="if(event.target===this)setState({createWeekConfirmOpen:false})">
        <div class="create-week-modal-card ${createWeekJustOpened?'a3-enter':''}">
          <button type="button" class="create-week-modal-close" onclick="setState({createWeekConfirmOpen:false})" ${state.isCreatingWeek?'disabled':''}>${Icons.x}</button>
          <div class="create-week-modal-icon">+</div>
          <h2>Tạo tuần ${d.nextWeek}?</h2>
          <p>Hệ thống sẽ nhân bản sheet <b>TUẦN 0</b> và đổi tiêu đề thành <b>LỚP 12A3 - TUẦN ${d.nextWeek}</b>.</p>
          <div class="create-week-modal-actions">
            <button type="button" class="create-week-cancel" onclick="setState({createWeekConfirmOpen:false})" ${state.isCreatingWeek?'disabled':''}>Huỷ</button>
            <button type="button" class="create-week-confirm" onclick="createNewWeek()" ${state.isCreatingWeek?'disabled':''}>${state.isCreatingWeek?'Đang tạo...':'Tạo tuần'}</button>
          </div>
        </div>
      </div>`:''}

    <!-- Live toasts -->
  `;

  __a3AppMounted = true;
  __a3PrevCreateWeekOpen = createWeekOpenNow;
  __a3RestoreFocus(root, focusInfo);
  const newScrollEl = root.querySelector('.scoreboard-content');
  if (newScrollEl && prevScrollTop) newScrollEl.scrollTop = prevScrollTop;
  syncToolbarExcelButton(state.activeTab);
  if (typeof initAiToolbarMenu === 'function') initAiToolbarMenu();}

/* ============================================================
   EVENT HANDLERS (called from HTML)
*/
function getToolbarExcelLabel(tab = state.activeTab) {
  return tab === 'absence' ? 'Xuất Excel theo dõi nghỉ' : 'Xuất Excel bảng điểm';
}

function syncToolbarExcelButton(tab = state.activeTab) {
  const btn = document.getElementById('sb-btn-excel');
  if (!btn) return;
  const label = getToolbarExcelLabel(tab);
  btn.setAttribute('data-tip', label);
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
  const sr = btn.querySelector('.sb-sr');
  if (sr) sr.textContent = label;
}

function handleToolbarExcelExport(event) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
  if (state.activeTab === 'absence') {
    window.exportAttendanceExcel?.();
  } else {
    window.exportScoreboardExcel?.();
  }
}

window.handleToolbarExcelExport = handleToolbarExcelExport;
window.syncToolbarExcelButton = syncToolbarExcelButton;
window.getActiveScoreboardTab = () => state.activeTab;

function setTab(tab) {
  const d=getDerived();
  if(tab==='scoring'&&!d.canUseScoringTab) return;
  if(tab!=='overview'&&tab!=='scoring'&&tab!=='absence') return;
  setState({activeTab:tab}, 'setTab');
  syncToolbarExcelButton(tab);
  if (tab === 'absence') {
    preloadMissingAbsenceWeeks();
  }
}
window.setTab = setTab;
function toggleFilterSelect(id, ev) {
  if (ev) ev.stopPropagation();
  const menu = document.getElementById(`fsm-${id}`);
  if(!menu) return;
  // close all others
  document.querySelectorAll('.filter-select-menu').forEach(m=>{ if(m.id!==`fsm-${id}`) m.style.display='none'; });
  menu.style.display = menu.style.display==='none'?'block':'none';
}

// Popover "Ghi nhận" ở bảng Theo dõi nghỉ — gọn 1 nút, bấm mới mở ra ngày +
// các nút CP/KP, thay vì hiện sẵn choán hết chiều cao dòng.
function toggleTTRecordPanel(id) {
  const panel = document.getElementById(`tt-record-panel-${id}`);
  if (!panel) return;
  const willOpen = panel.style.display === 'none';
  document.querySelectorAll('.tt-record-panel').forEach(p => { p.style.display = 'none'; });
  if (willOpen) panel.style.display = 'flex';
}

function selectFilterOption(id,value,ev) {
  if (ev) {
    ev.stopPropagation();
    ev.preventDefault();
  }
  const menu = document.getElementById(`fsm-${id}`);
  if (menu) menu.style.display = 'none';
  // Đánh dấu "người dùng tự chọn" để polling không kéo về tuần mới nhất nữa
  if(id==='week') {
    const newWeek = Number(value);
    if (!Number.isFinite(newWeek) || newWeek <= 0) return;
    weekPickedByUser = true;
    markActivity();

    const cachedWeek = _weekEventsCache.get(newWeek);
    if (cachedWeek) {
      state.week = newWeek;
      state.events = Array.isArray(cachedWeek.events) ? cachedWeek.events : [];
      if (Array.isArray(cachedWeek.students) && cachedWeek.students.length) {
        state.students = cachedWeek.students;
      }
      if (Array.isArray(cachedWeek.weeks) && cachedWeek.weeks.length) {
        state.weeks = cachedWeek.weeks;
      }
      if (Array.isArray(cachedWeek.weekSettings)) {
        state.weekSettings = cachedWeek.weekSettings;
      }
      render(true);
    } else {
      state.week = newWeek;
      render(true);
    }

    if (state.dataSource === DATA_SOURCE.GAS || gasUrl) {
      loadScoreboardData(false);
    }
    return;
  }
  else if(id==='viewMode') setState({viewMode:value});
  else if(id==='statusFilter') setState({statusFilter:value});
  else if(id==='sortMode') setState({sortMode:value});
}

function selectGroupAll(ev) {
  if (ev) {
    ev.stopPropagation();
    ev.preventDefault();
  }
  document.getElementById('fsm-group')?.style && (document.getElementById('fsm-group').style.display='none');
  setState({groupFilter:[]});
}
function toggleGroup(g,ev) {
  if (ev) {
    ev.stopPropagation();
    ev.preventDefault();
  }
  document.getElementById('fsm-group')?.style && (document.getElementById('fsm-group').style.display='none');
  const cur=state.groupFilter;
  const allSel=!cur.length;
  let next;
  if(allSel) next=[g];
  else if(cur.includes(g)) next=cur.filter(x=>x!==g);
  else next=[...cur,g];
  if(next.length===4) next=[];
  setState({groupFilter:next});
}

// Close dropdowns on outside click
document.addEventListener('click',e=>{  if(!e.target.closest('.filter-select')) {
    document.querySelectorAll('.filter-select-menu').forEach(m=>m.style.display='none');
  }
  if(!e.target.closest('.abs-actions-cell')) {
    document.querySelectorAll('.tt-record-panel').forEach(p=>p.style.display='none');
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    if (document.getElementById('v2-gvnn-dialog-backdrop')) return;
    document.querySelectorAll('.filter-select-menu').forEach(m=>m.style.display='none');
    document.querySelectorAll('.tt-record-panel').forEach(p=>p.style.display='none');
    if(state.editingStudentId) closeModal();
    if(state.mobileFilterOpen) closeMobileFilter();
  }
});

function openProfile(id) {
  // Nhờ khung ngoài (máy tính hoặc điện thoại) mở app Profile; nếu trang này được mở riêng thì hiện bảng điểm cá nhân.
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'a3k64-open-profile', studentId: id, week: state.week }, window.location.origin);
  } else {
    openStudent(id);
  }
}

function openStudent(studentId) {
  if (!cachedRules) {
    fetchRulesFromGas().catch(() => {});
  }
  if (typeof window.openModal === 'function') {
    window.openModal(studentId);
  }
}
window.openStudent = openStudent;

function requestCreateWeek() {  const {canCreateWeek}=getDerived();
  if(!canCreateWeek||state.isCreatingWeek) return;
  setState({createWeekConfirmOpen:true});
}

async function createNewWeek() {
  const {nextWeek,canCreateWeek}=getDerived();
  if(!canCreateWeek||state.isCreatingWeek) return;
  setState({createWeekConfirmOpen:false,isCreatingWeek:true});
  try {
    if(state.dataSource===DATA_SOURCE.GAS) {
      await fetchFromGas({action:'createWeek',week:String(nextWeek)});
      await loadScoreboardData(true);
    } else {
      setState({weeks:[...new Set([...state.weeks,nextWeek])].sort((a,b)=>a-b)});
    }
    weekPickedByUser = true;   // vừa tạo tuần mới → chủ động vào đúng tuần đó
    setState({week:nextWeek,activeTab:'scoring'});
  } catch (err) {
    console.error('[createNewWeek] Không tạo được tuần mới:', err);
    _notify(`Không tạo được tuần ${nextWeek} trên Google Sheets.`, 'error');
  }
  finally { setState({isCreatingWeek:false}); }
}

function resetData() {
  pendingSaveGuard=null;
  weekPickedByUser=false;
  _weekEventsCache.clear();
  _weekETags.clear();
  _yearlyAbsences.clear();
  _loadedAbsenceWeeks.clear();
  _absencePreloadPromise=null;
  _scoreboardETag='';
  SafeStorage.remove(localStorage, STORAGE_KEY);
  SafeStorage.remove(localStorage, WEEK_STORAGE_KEY);
  if(state.dataSource===DATA_SOURCE.GAS) { loadScoreboardData(true); return; }
  setState({ students:mockStudents, events:mockScoreEvents, weeks:SCORE_WEEKS,
             week:pickLatestWeek(SCORE_WEEKS, []), weekSettings:[] });
  seenSignatures=new Set(mockScoreEvents.map(eventSignature));
  liveStartedAt=Date.now();
}

/* ============================================================
   GROUP DRAG-REORDER
*/
let groupDrag = null;

function startGroupDrag(e,groupNumber) {
  if(e.button!==0) return;
  e.preventDefault();
  groupDrag = { group:groupNumber, startX:e.clientX, currentX:e.clientX };
  document.addEventListener('mousemove',onGroupDragMove);
  document.addEventListener('mouseup',onGroupDragEnd);
}
function onGroupDragMove(e) {
  if(!groupDrag) return;
  groupDrag.currentX=e.clientX;
  const card=document.querySelector(`.ordered-group-card[data-group="${groupDrag.group}"]`);
  if(card) card.style.transform=`translate3d(${e.clientX-groupDrag.startX}px,-14px,0) scale(1.025)`;
}
function onGroupDragEnd(e) {
  if(!groupDrag) return;
  document.removeEventListener('mousemove',onGroupDragMove);
  document.removeEventListener('mouseup',onGroupDragEnd);
  const delta=e.clientX-groupDrag.startX;
  const cards=Array.from(document.querySelectorAll('.ordered-group-card'));
  const firstCard=cards[0], secondCard=cards[1];
  const cardW=firstCard?.getBoundingClientRect().width||280;
  const gap=firstCard&&secondCard?Math.max(0,secondCard.getBoundingClientRect().left-firstCard.getBoundingClientRect().right):14;
  const colSize=Math.max(1,cardW+gap);
  const offset=Math.round(delta/colSize);
  const draggedGroup=groupDrag.group;
  const next=normalizeOrder(state.groupOrder);
  const from=next.indexOf(draggedGroup);
  const to=Math.max(0,Math.min(next.length-1,from+offset));
  if(from!==to) { const [r]=next.splice(from,1); next.splice(to,0,r); }
  localStorage.setItem(GROUP_ORDER_KEY,JSON.stringify(next));
  groupDrag=null;

  // Chỉ ĐỔI VỊ TRÍ các node .ordered-group-card đã tồn tại sẵn trong DOM
  // (không gọi setState()/render() ở đây) — tránh phá huỷ + tạo lại toàn
  // bộ bảng của cả 4 tổ chỉ vì đổi thứ tự, vốn là nguyên nhân gây "nháy
  // như bấm render lại" khi kéo-thả đổi vị trí tổ.
  //
  // LƯU Ý: `next` là thứ tự ĐẦY ĐỦ 4 tổ (kể cả tổ đang bị `state.groupFilter`
  // ẩn khỏi lưới). Trước đây điều kiện đòi hỏi CẢ 4 tổ trong `next` phải có
  // card trong DOM — nên hễ đang lọc chỉ xem 1-2 tổ là rơi vào nhánh
  // fallback setState() → render() lại toàn bộ, đúng hiện tượng bị báo.
  // Sửa: chỉ cần các tổ ĐANG HIỂN THỊ trong lưới khớp đủ là dùng DOM-move,
  // không quan tâm tổ nào đang bị ẩn.
  const grid=document.getElementById('group-overview-grid');
  const visibleCards = grid ? Array.from(grid.querySelectorAll('.ordered-group-card[data-group]')) : [];
  const visibleGroups = new Set(visibleCards.map(c=>c.getAttribute('data-group')));
  const visibleOrder = next.filter(g=>visibleGroups.has(String(g)));
  const canDomMove = grid && visibleOrder.length===visibleGroups.size && visibleOrder.length>0;

  if(canDomMove) {
    state.groupOrder = next;
    visibleOrder.forEach(g=>{
      const card=grid.querySelector(`.ordered-group-card[data-group="${g}"]`);
      if(card) grid.appendChild(card); // di chuyển node có sẵn, không tạo mới
    });
    const draggedCard=grid.querySelector(`.ordered-group-card[data-group="${draggedGroup}"]`);
    if(draggedCard) draggedCard.style.transform='';
  } else {
    // Fallback: chỉ còn xảy ra khi lưới chưa tồn tại trong DOM hoàn toàn
    // (ví dụ đổi tab đúng lúc đang kéo). Không có cách nào tránh render()
    // ở đây vì không có gì để di chuyển — nhưng trường hợp này giờ không
    // còn xảy ra trong thao tác kéo-thả bình thường nữa.
    setState({groupOrder:next}, 'onGroupDragEnd:FALLBACK(canDomMove=false)');
  }
}

/* ============================================================
   LIVE POLLING
*/
function startLivePolling() {
  if(liveTimer) clearInterval(liveTimer);
  // Adaptive polling: tick mỗi 2s nhưng chỉ thực sự gọi GAS khi đến chu kỳ.
  // - Trong 60s sau lần hoạt động cuối: poll mỗi LIVE_REFRESH_MS_ACTIVE (10s)
  // - Khi idle quá 60s: poll mỗi LIVE_REFRESH_MS (20s)
  let lastPollAt = 0;
  liveTimer=setInterval(async()=>{
    // TỐI ƯU PAGE VISIBILITY: Nếu tab đang bị ẩn (người dùng chuyển tab/thu nhỏ), tạm dừng polling
    // để tiết kiệm pin thiết bị di động, băng thông mạng và hạn mức subrequests của Cloudflare.
    if (typeof document !== 'undefined' && document.hidden) return;
    if(pollingActive||savingActive||state.editingStudentId||state.dataSource!==DATA_SOURCE.GAS) return;
    const idleMs = Date.now() - lastActivityAt;
    const interval = idleMs < 60000 ? LIVE_REFRESH_MS_ACTIVE : LIVE_REFRESH_MS;
    if(Date.now() - lastPollAt < interval) return;
    lastPollAt = Date.now();
    pollingActive=true;
    try {
      // SỬA BUG: force = false để cho phép gửi kèm header If-None-Match nhận HTTP 304!
      const reqWeek = Number(state.week) || 1;
      const remote=await fetchScoreboardFromGas(false, reqWeek);
      if(remote && !remote._notModified) applyRemoteData(remote,{silent:true,notify:true,requestedWeek:remote._requestedWeek || reqWeek});
    } catch (err) {
      console.warn('[startLivePolling] Bỏ qua 1 lượt polling do lỗi:', err);
    } finally {
      pollingActive=false;
    }
  }, 2000);
}

// Lắng nghe sự kiện người dùng quay lại tab (Page Visibility API): kiểm tra cập nhật mới ngay lập tức
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.dataSource === DATA_SOURCE.GAS && !pollingActive && !savingActive) {
      const reqWeek = Number(state.week) || 1;
      fetchScoreboardFromGas(false, reqWeek).then(remote => {
        if (remote && !remote._notModified) applyRemoteData(remote, { silent: true, notify: false, requestedWeek: remote._requestedWeek || reqWeek });
      }).catch(() => {});
    }
  });
}

/** Gọi khi có thao tác của người dùng (chấm điểm, mở modal...)
 *  để chuyển sang chế độ polling nhanh (10s) trong 60 giợy tiếp theo. */
function markActivity() {
  lastActivityAt = Date.now();
}

/* ============================================================
   PUBLIC INIT
*/
function initScoreboard(opts={}) {
  userRole  = opts.userRole  || ROLE.STUDENT;
  userGroup = opts.userGroup || null;
  gasUrl    = opts.gasUrl    || null;
  userEmail = opts.actorEmail || null;
  userName  = opts.actorName  || null;

  // Đọc cache hợp lệ ngay lập tức và áp dụng trước khi render (0ms)
  const cached = readDataCache();
  if (cached) {
    applyRemoteData(cached, { silent: true, notify: false, fromCache: true });
    seenSignatures = new Set((cached.events || []).map(eventSignature));
    liveStartedAt = Date.now();
  }

  // Khởi động A3Notify broadcast poll — dùng retry loop đề phòng
  // notify.js load xong nhưng A3Notify chưa gán vào window kịp.
  if (gasUrl) {
    (function _startNotifyPoll(attempts) {
      if (window.A3Notify) {
        window.A3Notify.gasUrl = gasUrl;
        if (typeof window.A3Notify.startBroadcastPoll === 'function') {
          window.A3Notify.startBroadcastPoll(gasUrl, 12000);
        }
      } else if (attempts > 0) {
        setTimeout(function() { _startNotifyPoll(attempts - 1); }, 300);
      }
    })(20); // thử tối đa 20 lần × 300ms = 6 giây
  }

  applyDesktopAccent({ useFallback:true });
  fetchRulesFromGas().catch(() => {});
  render();
  if (typeof initAiToolbarMenu === 'function') initAiToolbarMenu();
  loadScoreboardData().then(()=>startLivePolling());
  window.addEventListener('storage', () => applyDesktopAccent({ useFallback:false }));

// Expose internals cho các module phụ (scoreboard-ai.js, scoreboard-modal.js, ...)
// Dùng getter để luôn trả về giá trị mới nhất (state, gasUrl thay đổi theo thời gian)
window.__scoreboard = window.__scoreboard || {};
Object.defineProperties(window.__scoreboard, {
  state:                { get: () => state,                configurable: true },
  getDerived:           { get: () => getDerived,           configurable: true },
  gasUrl:               { get: () => gasUrl,               configurable: true },
  fetchRulesFromGas:    { get: () => fetchRulesFromGas,    configurable: true },
  formatScore:          { get: () => formatScore,          configurable: true },
  normalizeVi:          { get: () => normalizeVi,          configurable: true },
  normalizeRuleCategory:{ get: () => normalizeRuleCategory,configurable: true },
  CATEGORY:             { get: () => CATEGORY,             configurable: true },
  SafeStorage:          { get: () => SafeStorage,          configurable: true },
  makeDraftEvent:       { get: () => makeDraftEvent,       configurable: true },
  saveScoreChanges:     { get: () => saveScoreChanges,     configurable: true },
  addGvnnEvent:         { get: () => addGvnnEvent,         configurable: true },
  GVNN_TITLE:           { get: () => GVNN_TITLE,           configurable: true },
  isGvnnTitle:          { get: () => isGvnnTitle,          configurable: true },
  formatSavedTitle:     { get: () => formatSavedTitle,     configurable: true },
  newEventDateForDay:   { get: () => newEventDateForDay,   configurable: true },
  // [P1-14] Expose version cho module khác nếu cần
  getCurrentVersion:    { get: () => _currentScoreboardVersion, configurable: true },
});
}

/** Áp màu chủ đạo (accent) do ứng dụng desktop host thiết lập qua biến
 *  CSS `--desktop-accent`. Tách riêng để dùng cả lúc khởi tạo (có màu mặc
 *  định dự phòng) và mỗi khi desktop phát sự kiện 'storage' báo đổi theme
 *  (không dùng mặc định, chỉ cập nhật khi có giá trị mới thật sự). */
function computeAccentVars(hexColor) {
  let hex = String(hexColor || '#2563eb').trim().toLowerCase();
  if (hex.startsWith('#')) hex = hex.slice(1);
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/.test(hex)) hex = '2563eb';
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const accent = `#${hex}`;
  const rgb = `${r}, ${g}, ${b}`;
  const hoverR = Math.max(0, Math.min(255, Math.round(r * 0.88)));
  const hoverG = Math.max(0, Math.min(255, Math.round(g * 0.88)));
  const hoverB = Math.max(0, Math.min(255, Math.round(b * 0.88)));
  const hover = `#${hoverR.toString(16).padStart(2, '0')}${hoverG.toString(16).padStart(2, '0')}${hoverB.toString(16).padStart(2, '0')}`;
  const soft = `rgba(${rgb}, 0.14)`;
  const border = `rgba(${rgb}, 0.45)`;
  const sR = r / 255, sG = g / 255, sB = b / 255;
  const lumR = sR <= 0.03928 ? sR / 12.92 : Math.pow((sR + 0.055) / 1.055, 2.4);
  const lumG = sG <= 0.03928 ? sG / 12.92 : Math.pow((sG + 0.055) / 1.055, 2.4);
  const lumB = sB <= 0.03928 ? sB / 12.92 : Math.pow((sB + 0.055) / 1.055, 2.4);
  const lum = 0.2126 * lumR + 0.7152 * lumG + 0.0722 * lumB;
  const contrast = lum > 0.45 ? '#0f172a' : '#ffffff';
  return { accent, rgb, hover, soft, border, contrast };
}

function applyDesktopAccent({ useFallback, forcedColor } = {}) {
  try {
    const keys = ['desktop-accent','desktop-accent-color','accent-color','accent','login-accent','a3k64-accent'];
    let color = forcedColor;
    if (!color) {
      for (const k of keys) {
        try {
          const v = localStorage.getItem(k);
          if (v && /^#?[0-9a-f]{3,6}$/i.test(v.trim())) {
            color = v.trim().startsWith('#') ? v.trim() : '#' + v.trim();
            break;
          }
        } catch {}
      }
    }
    if (!color) {
      color = getComputedStyle(document.documentElement).getPropertyValue('--desktop-accent').trim();
    }
    if (!color && useFallback) {
      color = '#2563eb';
    }
    if (color) {
      const v = computeAccentVars(color);
      const root = document.documentElement;
      root.style.setProperty('--accent', v.accent);
      root.style.setProperty('--a3-accent', v.accent);
      root.style.setProperty('--a3-accent-rgb', v.rgb);
      root.style.setProperty('--a3-accent-hover', v.hover);
      root.style.setProperty('--a3-accent-soft', v.soft);
      root.style.setProperty('--a3-accent-border', v.border);
      root.style.setProperty('--a3-accent-contrast', v.contrast);
    }
  } catch (err) {
    console.warn('[applyDesktopAccent] Không đọc được màu chủ đạo:', err);
  }
}

function applyScoreboardTheme(rawTheme) {
  if (!rawTheme || typeof document === 'undefined' || !document.documentElement) return;
  const raw = String(rawTheme).trim().toLowerCase();
  const resolved = (raw === 'auto' || raw === 'system')
    ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : (['dark', 'toi', 'tối'].includes(raw) ? 'dark' : 'light');
  document.documentElement.dataset.theme = resolved;
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.classList.toggle('theme-light', resolved === 'light');
  document.documentElement.style.colorScheme = resolved;
}

window.addEventListener('message', (e) => {
  const d = e && e.data;
  if (!d) return;
  if (d.type === 'a3-accent-sync' || d.type === 'a3k64-accent-sync') {
    if (d.accent || d.color) applyDesktopAccent({ forcedColor: d.accent || d.color });
    if (d.theme) applyScoreboardTheme(d.theme);
  } else if (d.type === 'a3k64-theme-change' || d.type === 'theme_change') {
    if (d.theme) applyScoreboardTheme(d.theme);
  }
});

/* Auto-init when used standalone */
if(document.readyState==='loading') {
  document.addEventListener('DOMContentLoaded',()=>{
    if(document.getElementById('scoreboard-root')&&!window.__scoreboard_manual_init) {
      initScoreboard();
    }
  });
} else if(document.getElementById('scoreboard-root')&&!window.__scoreboard_manual_init) {
  initScoreboard();
}

function positionSbAiPopover(trigger, popover) {
  const r = trigger.getBoundingClientRect();
  const popW = popover.offsetWidth || 284;
  const popH = popover.offsetHeight || 240;
  const left = Math.max(12, Math.min(Math.round(r.right - popW), window.innerWidth - popW - 12));
  let top = Math.round(r.bottom + 8);
  if (top + popH > window.innerHeight - 12 && r.top - popH - 8 >= 12) {
    top = Math.round(r.top - popH - 8);
  }
  popover.style.top = top + 'px';
  popover.style.left = left + 'px';
}

function closeSbAiPopover() {
  const popover = document.getElementById('sb-ai-popover');
  const trigger = document.getElementById('sb-ai-trigger');
  if (popover) {
    popover.dataset.open = '0';
    popover.classList.remove('is-open');
    popover.style.setProperty('display', 'none', 'important');
  }
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.remove('is-open');
  }
}

window.__openSbAiMenu = function (e, btnEl) {
  if (e) {
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    if (e.__sbAiHandled) return false;
    e.__sbAiHandled = true;
  }

  const trigger = btnEl || e?.currentTarget?.closest?.('#sb-ai-trigger') || e?.target?.closest?.('#sb-ai-trigger') || document.getElementById('sb-ai-trigger');
  const popover = document.getElementById('sb-ai-popover');
  if (!trigger || !popover) return false;

  const willOpen = popover.dataset.open !== '1';
  if (willOpen) {
    popover.removeAttribute('hidden');
    popover.dataset.open = '1';
    popover.classList.add('is-open');
    popover.style.setProperty('display', 'flex', 'important');
    popover.style.setProperty('visibility', 'visible', 'important');
    popover.style.setProperty('opacity', '1', 'important');
    popover.style.setProperty('z-index', '999999', 'important');
    trigger.setAttribute('aria-expanded', 'true');
    trigger.classList.add('is-open');
    positionSbAiPopover(trigger, popover);
  } else {
    closeSbAiPopover();
  }
  return false;
};

function initAiToolbarMenu() {
  if (!window.__sbAiDocBound) {
    window.__sbAiDocBound = true;

    document.addEventListener('click', function (e) {
      const t = e.target?.closest?.('#sb-ai-trigger');
      if (t) {
        if (!e.__sbAiHandled) window.__openSbAiMenu(e, t);
        return;
      }
      const trigger = document.getElementById('sb-ai-trigger');
      const popover = document.getElementById('sb-ai-popover');
      if ((trigger && trigger.contains(e.target)) || (popover && popover.contains(e.target))) return;
      if (popover && popover.dataset.open === '1') closeSbAiPopover();
    });

    document.addEventListener('click', function (e) {
      const item = e.target?.closest?.('#sb-ai-popover .sb-ai-item');
      if (item && !item.disabled && !item.classList.contains('disabled')) closeSbAiPopover();
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const popover = document.getElementById('sb-ai-popover');
        if (popover && popover.dataset.open === '1') {
          closeSbAiPopover();
          document.getElementById('sb-ai-trigger')?.focus();
        }
      }
    });

    window.addEventListener('scroll', closeSbAiPopover, { passive: true });
    window.addEventListener('resize', function () {
      const popover = document.getElementById('sb-ai-popover');
      const trigger = document.getElementById('sb-ai-trigger');
      if (popover && popover.dataset.open === '1' && trigger) {
        positionSbAiPopover(trigger, popover);
      }
    });
  }


  window.toggleSbAiMenu = window.__openSbAiMenu;
  window.closeAiMenu = closeSbAiPopover;
  window.initAiToolbarMenu = initAiToolbarMenu;
}

let sbAssistantHistory = [];
const sbAssistantState = {
  busy: false,
  history: sbAssistantHistory,
  progressTimer: null,
};
function formatClassAssistantHtml(rawText) {
  const escaped = escH(String(rawText || ''));
  const inlineFmt = (str) => str
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');

  const lines = escaped.split(/\r?\n/);
  const parts = [];
  let listItems = [];

  const flushList = () => {
    if (!listItems.length) return;
    parts.push('<ul>' + listItems.map((item) => '<li>' + item + '</li>').join('') + '</ul>');
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const bulletMatch = line.match(/^\s*(?:[-*]|•)\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(inlineFmt(bulletMatch[1]));
    } else {
      flushList();
      parts.push(inlineFmt(line));
    }
  }
  flushList();

  let html = '';
  for (let i = 0; i < parts.length; i++) {
    const cur = parts[i];
    const prev = i > 0 ? parts[i - 1] : '';
    const isUl = cur.startsWith('<ul>');
    const prevIsUl = prev.startsWith('<ul>');
    if (i > 0 && !isUl && !prevIsUl) {
      html += '<br>';
    }
    html += cur;
  }
  return html;
}

function openClassAssistantModal() {
  const modal = document.getElementById('sb-class-assistant-modal');
  if (!modal) return;
  modal.hidden = false;
  modal.style.display = 'flex';
  modal.classList.add('is-open');
  const input = document.getElementById('sb-assistant-input');
  if (input) {
    setTimeout(() => {
      try { input.focus(); } catch (_) {}
    }, 30);
  }
}

function closeClassAssistantModal() {
  const modal = document.getElementById('sb-class-assistant-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.hidden = true;
  modal.style.display = 'none';
}

function appendClassAssistantBubble(role, textOrHtml, metaText, isHtml) {
  const list = document.getElementById('sb-assistant-messages');
  if (!list) return null;
  const empty = document.getElementById('sb-assistant-empty');
  if (empty) empty.hidden = true;

  const isError = role === 'error';
  const normalizedRole = isError ? 'assistant' : (role === 'user' ? 'user' : 'assistant');

  const row = document.createElement('div');
  row.className = 'sb-assistant-msg is-' + normalizedRole + (isError ? ' is-error' : '');

  const bubble = document.createElement('div');
  bubble.className = 'sb-assistant-bubble';
  if (isHtml) {
    bubble.innerHTML = String(textOrHtml || '');
  } else {
    bubble.textContent = String(textOrHtml || '');
  }
  row.appendChild(bubble);

  if (metaText) {
    const meta = document.createElement('div');
    meta.className = 'sb-assistant-meta';
    meta.textContent = String(metaText);
    row.appendChild(meta);
  }

  list.appendChild(row);
  list.scrollTop = list.scrollHeight;
  return row;
}

function setClassAssistantProgress(active, weekCountHint) {
  const bar = document.getElementById('sb-assistant-progress');
  const textEl = document.getElementById('sb-assistant-progress-text');
  const sendBtn = document.getElementById('sb-assistant-send-btn');

  if (sbAssistantState.progressTimer) {
    clearInterval(sbAssistantState.progressTimer);
    sbAssistantState.progressTimer = null;
  }

  if (sendBtn) sendBtn.disabled = !!active;
  if (!bar) return;

  if (!active) {
    bar.hidden = true;
    bar.style.display = 'none';
    return;
  }

  const weekSuffix = weekCountHint ? (' (' + weekCountHint + ' tuần)') : '';
  const stages = [
    'Đang huy động 4 Agent đọc song song dữ liệu các tuần' + weekSuffix + '...',
    '4 Worker Agent đang đối chiếu điểm, lịch sử +/- và nghỉ học...',
    'Agent tổng hợp đang kết hợp số liệu chính xác từ 4 luồng...',
  ];
  let idx = 0;
  if (textEl) textEl.textContent = stages[0];
  bar.hidden = false;
  bar.style.display = 'flex';

  sbAssistantState.progressTimer = setInterval(() => {
    idx = (idx + 1) % stages.length;
    if (textEl) textEl.textContent = stages[idx];
  }, 2200);
}

async function sendClassAssistantQuestion(rawText) {
  const q = String(rawText || '').trim();
  if (!q || sbAssistantState.busy) return;

  appendClassAssistantBubble('user', q, '', false);

  const input = document.getElementById('sb-assistant-input');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  const base = String(
    (typeof gasUrl === 'string' && gasUrl) ||
    (window.A3K64_CONFIG && window.A3K64_CONFIG.gasUrl) ||
    ''
  ).replace(/\/+$/, '');

  if (!base) {
    appendClassAssistantBubble(
      'error',
      'Chưa cấu hình địa chỉ máy chủ API (gasUrl), nên không thể gửi câu hỏi tới Trợ lí A3K64.',
      '',
      false
    );
    return;
  }

  sbAssistantState.busy = true;
  setClassAssistantProgress(true);

  try {
    const headers = (typeof getScoreboardAuthHeaders === 'function')
      ? getScoreboardAuthHeaders({ 'Content-Type': 'application/json' })
      : { 'Content-Type': 'application/json' };

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 45000) : null;

    const res = await fetch(base + '/api/ai/class-assistant', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'class-assistant',
        question: q,
        history: sbAssistantHistory.slice(-8),
      }),
      signal: controller?.signal,
    });

    if (timeoutId) clearTimeout(timeoutId);
    let json = null;
    try {
      json = await res.json();
    } catch (_) {
      json = null;
    }

    const data = (json && json.data && typeof json.data === 'object') ? json.data : json;
    const answerText = (data && (data.answer || data.reply || data.result))
      || (json && (json.answer || json.reply || json.result))
      || '';

    if (!res.ok || (json && json.ok === false) || (data && data.ok === false) || !answerText) {
      const errMsg = (data && data.error) || (json && json.error) || ('Lỗi HTTP ' + res.status);
      appendClassAssistantBubble('error', 'Không thể xử lý câu hỏi: ' + errMsg, '', false);
      return;
    }

    const agentsUsed = Number((data && data.agentsUsed) ?? (json && json.agentsUsed) ?? 5);
    const chunksCount = Number((data && data.chunksCount) ?? (json && json.chunksCount) ?? 4);
    const totalWeeksScanned = Number((data && data.totalWeeksScanned) ?? (json && json.totalWeeksScanned) ?? 0);
    const sec = (Number((data && data.durationMs) ?? (json && json.durationMs) ?? 0) / 1000).toFixed(1);
    const metaText = '🤖 ' + agentsUsed + ' Agent (' + chunksCount + ' luồng song song) · ' + totalWeeksScanned + ' tuần · ' + sec + 's';

    appendClassAssistantBubble('assistant', formatClassAssistantHtml(answerText), metaText, true);

    sbAssistantHistory.push({ role: 'user', content: q });
    sbAssistantHistory.push({ role: 'assistant', content: String(answerText) });
    if (sbAssistantHistory.length > 16) {
      sbAssistantHistory = sbAssistantHistory.slice(-16);
    }
    sbAssistantState.history = sbAssistantHistory;  } catch (err) {
    const msg = (err && err.name === 'AbortError')
      ? 'Yêu cầu quá thời gian chờ (45s) do mạng hoặc AI đang quá tải. Vui lòng thử lại.'
      : ((err && err.message) ? err.message : 'Lỗi kết nối mạng.');
    appendClassAssistantBubble('error', 'Lỗi khi kết nối Trợ lí A3K64: ' + msg, '', false);
  } finally {
    sbAssistantState.busy = false;
    setClassAssistantProgress(false);
  }
}

function initClassAssistantModal() {
  if (window.__sbAssistantBound) return;
  window.__sbAssistantBound = true;

  document.addEventListener('click', (e) => {
    const triggerBtn = e.target && e.target.closest ? e.target.closest('#btn-sb-class-assistant') : null;
    if (triggerBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof closeSbAiPopover === 'function') closeSbAiPopover();
      openClassAssistantModal();
      return;
    }

    const closeBtn = e.target && e.target.closest ? e.target.closest('#sb-assistant-close-btn') : null;
    if (closeBtn) {
      e.preventDefault();
      closeClassAssistantModal();
      return;
    }

    const clearBtn = e.target && e.target.closest ? e.target.closest('#sb-assistant-clear-btn') : null;
    if (clearBtn) {
      e.preventDefault();
      if (sbAssistantState.busy) return;
      sbAssistantHistory = [];
      sbAssistantState.history = sbAssistantHistory;
      const list = document.getElementById('sb-assistant-messages');
      const empty = document.getElementById('sb-assistant-empty');
      if (list) {
        Array.from(list.querySelectorAll('.sb-assistant-msg')).forEach((el) => el.remove());
      }
      if (empty) empty.hidden = false;
      return;
    }
    const chip = e.target && e.target.closest ? e.target.closest('.sb-assistant-chip') : null;
    if (chip) {
      e.preventDefault();
      const q = chip.getAttribute('data-question') || chip.textContent || '';
      if (q.trim()) sendClassAssistantQuestion(q);
      return;
    }

    const modal = document.getElementById('sb-class-assistant-modal');
    if (modal && !modal.hidden && e.target === modal) {
      closeClassAssistantModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('sb-class-assistant-modal');
      if (modal && !modal.hidden && modal.style.display !== 'none') {
        closeClassAssistantModal();
      }
    }
  });

  const form = document.getElementById('sb-assistant-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('sb-assistant-input');
      if (input) sendClassAssistantQuestion(input.value);
    });
  }

  const input = document.getElementById('sb-assistant-input');
  if (input) {
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendClassAssistantQuestion(input.value);
      }
    });
  }

  window.openClassAssistantModal = openClassAssistantModal;
  window.closeClassAssistantModal = closeClassAssistantModal;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initAiToolbarMenu();
    initClassAssistantModal();
  });
} else {
  initAiToolbarMenu();
  initClassAssistantModal();
}
