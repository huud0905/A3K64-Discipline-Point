/* ═══════════════════════════════════════════════
   A3K64 — Profile Window (vanilla JS)
   ═══════════════════════════════════════════════ */

/* ── Data layer ──
   BUG CŨ: đọc GAS URL từ localStorage['a3k64-config'] — key này không
   tồn tại ở đâu trong hệ thống. Toàn bộ app (login.html, scoreboard-
   window.html) đều lấy URL từ window.A3K64_CONFIG.gasUrl, được inject
   bởi assets/js/config.js. Thiếu cả 2 điều này khiến GAS_API_URL luôn
   rỗng → Profile luôn rơi xuống dữ liệu mock rỗng (toàn số 0). */
const GAS_API_URL = (() => {
  try { return (window.A3K64_CONFIG && window.A3K64_CONFIG.gasUrl) || ''; } catch { return ''; }
})();

const LOCAL_EVENTS_KEY = 'scoreboard-local-events-v1';
const LOCAL_WEEKS_KEY  = 'scoreboard-local-weeks-v1';
const VTABS_KEY        = 'profile-vertical-tabs-v1';

let DATA = { students: [], events: [], weeks: [], baseScore: 50, source: 'loading' };
function normalize(v) {
  return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/\s+/g, ' ').trim().toLowerCase();
}
function formatScore(n) { return n > 0 ? `+${n}` : String(n); }
function givenName(name) { const p = name.trim().split(/\s+/); return p[p.length - 1] || name; }
function pad2(n) { return String(n).padStart(2, '0'); }
function categoryLabel(cat) {
  return cat === 'HOC_TAP' ? 'Học tập' : cat === 'NE_NEP' ? 'Nề nếp' : cat === 'PHONG_TRAO' ? 'Phong trào' : pEsc(cat);
}function getStatus(total) {
  if (total >= 50) return 'Tốt';
  if (total >= 0) return 'Khá';
  if (total >= -50) return 'Đạt';
  return 'Chưa đạt';
}
function isHiddenEvent(ev) { return String(ev.note || '').includes('__SHEET_TOTAL__'); }
/* Escape để chèn an toàn vào innerHTML — dữ liệu tên/tiêu đề sự kiện/
   người nhập đều tới từ GAS/Sheet, không phải literal của app, nên
   cần escape trước khi nội suy vào template (đồng bộ với dutyEscape()
   bên module Trực nhật). */
function pEsc(s) { return window.a3k64EscapeHtml(s); }   // dùng chung — xem shared/esc.js

/* Escape cho thuộc tính HTML (attribute) — escape &, <, >, ", ' */
function escapeAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
/* ── Date parsing (BUG: "Thời gian" hiển thị sai) ──
   GAS/Sheet trả createdAt dạng chuỗi Việt hoá "HH:MM:SS DD/MM/YYYY"
   (giống 2 dòng log trong ảnh: "15:45:00 25/03/2026"). new Date(str)
   mặc định parse theo kiểu Mỹ MM/DD/YYYY, nên với ngày > 12 nó trả về
   Invalid Date, còn với ngày <= 12 nó ÂM THẦM đảo lộn ngày/tháng —
   đó là lý do "thời gian nhập" hiển thị sai mà không báo lỗi gì.
   Hàm dưới đây parse tay các định dạng thực tế trước khi fallback
   sang Date() gốc. */
function parseAnyDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v;
  if (typeof v === 'number') { const d = new Date(v); return isNaN(d) ? null : d; }
  const s = String(v).trim();

  // "HH:MM:SS DD/MM/YYYY" hoặc "DD/MM/YYYY HH:MM:SS" (dấu / hoặc -)
  let m = s.match(/^(\d{1,2}):(\d{2}):(\d{2})\s+(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) { const [, hh, mi, ss, dd, mo, yy] = m; return new Date(+yy, +mo - 1, +dd, +hh, +mi, +ss); }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})[ ,T]+(\d{1,2}):(\d{2}):(\d{2})$/);
  if (m) { const [, dd, mo, yy, hh, mi, ss] = m; return new Date(+yy, +mo - 1, +dd, +hh, +mi, +ss); }
  // "DD/MM/YYYY" không giờ
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) { const [, dd, mo, yy] = m; return new Date(+yy, +mo - 1, +dd); }

  // ISO chuẩn hoặc định dạng Date() nhận được thẳng (RFC2822, epoch string...)
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
function formatDateTime(v) {
  const d = parseAnyDate(v);
  return d ? d.toLocaleString('vi-VN') : '—';
}

function summarize(students, events, week) {
  const list = students.map(s => {
    const wEvs = events.filter(e => e.studentId === s.id && e.week === week);
    const visible = wEvs.filter(e => !isHiddenEvent(e));
    // Tổng kết cộng điểm nền cho mỗi tuần, kể cả tuần không có sự kiện.
    // Sự kiện nền giả chỉ phục vụ tương thích dữ liệu cũ, không cộng hai lần.
    const total = DATA.baseScore + visible.reduce((sum, e) => sum + (Number(e.points) || 0), 0);
    const positive = visible.filter(e => Number(e.points) > 0).reduce((sum, e) => sum + Number(e.points), 0);
    const negative = visible.filter(e => Number(e.points) < 0).reduce((sum, e) => sum + Number(e.points), 0);    return { ...s, total, positive, negative, rank: 0, status: getStatus(total) };
  });
  const rankScore = total => Math.round(total * 1e6);
  const sorted = [...list].sort((a, b) => rankScore(b.total) - rankScore(a.total) || a.name.localeCompare(b.name, 'vi'));
  let rank = 0; let prev = null;
  sorted.forEach((s, i) => {
    const score = rankScore(s.total);
    if (prev === null || score !== prev) { rank = i + 1; prev = score; }    const idx = list.findIndex(x => x.id === s.id);
    if (idx >= 0) list[idx].rank = rank;
  });
  return list;
}

function catTotal(events, cat) {
  return events.filter(e => e.category === cat).reduce((s, e) => s + e.points, 0);
}

function realWeeks() {
  const from = DATA.weeks.filter(w => Number.isFinite(w) && w > 0);
  const fromEvs = DATA.events.map(e => Number(e.week)).filter(w => Number.isFinite(w) && w > 0);
  return [...new Set([...from, ...fromEvs])].sort((a, b) => a - b);
}

/* Tuần mặc định khi mở hồ sơ — cùng quy tắc với pickLatestWeek() ở scoreboard.js:
   tuần lớn nhất đang chấm được, rồi tuần lớn nhất đã bắt đầu, cuối cùng mới tới tuần cuối. */
function latestWeek() {
  const w = realWeeks();
  const settings = new Map((DATA.weekSettings || []).map(s => [Number(s.week), s]));
  const newestFirst = [...w].reverse();
  return newestFirst.find(n => settings.get(n)?.editable)
    || newestFirst.find(n => { const s = settings.get(n); return !s || !s.start || !s.today || s.today >= s.start; })
    || w[w.length - 1] || 1;
}

function alphabetStudents(arr) {
  return [...arr].sort((a, b) => {
    const g = givenName(a.name).localeCompare(givenName(b.name), 'vi', { sensitivity: 'base' });
    return g || a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
  });
}

function studentTitle(id) {
  const sorted = alphabetStudents(DATA.students);
  const s = DATA.students.find(x => x.id === id) || sorted.find(x => x.id === id);
  const idx = Math.max(0, sorted.findIndex(x => x.id === id)) + 1;
  return `${pad2(idx)} – ${s?.name || 'Học sinh'}`;
}

/* ── Perf: cache dữ liệu GAS ngắn hạn ──
   BUG CŨ: mỗi lần loadData() chạy (mở app, refreshData, mở tab học sinh
   đầu tiên...) đều gọi fetch({cache:'no-cache'}) — ép trình duyệt bỏ qua
   cache và luôn round-trip lên GAS, dù dữ liệu vừa tải xong vài giây
   trước. Thêm cache bộ nhớ + sessionStorage với TTL ngắn để các lượt
   load liên tiếp (vd mở nhiều tab liền) dùng lại dữ liệu đã có, chỉ
   thật sự gọi mạng khi cache hết hạn hoặc người dùng bấm "Làm mới". */
const GAS_CACHE_KEY = 'a3k64-profile-gas-cache-v1';
const GAS_CACHE_TTL_MS = 20000;
let gasMemCache = null;
let profileGeneration = 0;

function profileAccountId() {
  const u = getUser();
  const id = u.accountId ?? u.account_id ?? u.id ?? u.email;
  return id == null || String(id).trim() === '' ? '' : String(id).trim();
}
function profileCacheKey() {
  const id = profileAccountId();
  return id ? `${GAS_CACHE_KEY}:${encodeURIComponent(id)}` : '';
}
function sessionFingerprint() {
  const session = window.A3K64Session;
  return JSON.stringify([profileAccountId(), session ? session.currentToken() : '']);
}
function ownStudentId() {
  const u = getUser();
  return u.studentId ?? u.student_id ?? null;
}
function canViewHistory(student) {
  const ownId = ownStudentId();
  return (ownId != null && String(ownId) === String(student.id)) ||
    DATA.canViewSensitiveHistory === true ||
    student.canViewSensitiveHistory === true;
}

/* BUG CŨ #2: cache chỉ ghi sessionStorage. Trong app desktop (Electron),
   mỗi cửa sổ (BrowserWindow) có sessionStorage RIÊNG — không chia sẻ
   giữa cửa sổ login (nơi preload.js chạy) và cửa sổ Profile, và cũng
   mất sạch mỗi khi cửa sổ Profile bị đóng rồi mở lại. Đó là lý do
   preload.js chạy xong ngay sau login nhưng Profile vẫn "load chay"
   ~3s, và bật/tắt cửa sổ Profile là load lại từ đầu mỗi lần — trong
   khi scoreboard.js/seating.js dùng localStorage nên tức thời.
   Fix: đọc/ghi localStorage (persist xuyên cửa sổ + xuyên phiên mở/
   đóng), sessionStorage + biến in-memory chỉ giữ làm lớp cache nhanh
   nhất trong cùng 1 cửa sổ. */
function readGasCache() {
  const key = profileCacheKey();
  if (!key) return null;
  if (gasMemCache && gasMemCache.key === key && Date.now() - gasMemCache.ts < GAS_CACHE_TTL_MS) return gasMemCache.data;
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = JSON.parse(store.getItem(key) || 'null');
      if (raw && Date.now() - raw.ts < GAS_CACHE_TTL_MS) {
        gasMemCache = { ...raw, key };
        return raw.data;
      }
    } catch {}
  }
  return null;
}
function writeGasCache(data) {
  const key = profileCacheKey();
  if (!key) return;
  gasMemCache = { data, ts: Date.now(), key };
  try { sessionStorage.setItem(key, JSON.stringify(gasMemCache)); } catch {}
  try { localStorage.setItem(key, JSON.stringify(gasMemCache)); } catch {}
}

async function loadData(forceFresh) {
  const generation = ++profileGeneration;
  const fingerprint = sessionFingerprint();
  const isCurrent = () => generation === profileGeneration && fingerprint === sessionFingerprint();
  const accept = source => {
    DATA = {
      students: source.students,
      events: Array.isArray(source.events) ? source.events : [],
      weeks: source.weeks?.length ? source.weeks : [1],
      weekSettings: Array.isArray(source.weekSettings) ? source.weekSettings : [],
      baseScore: source.baseScore != null && source.baseScore !== '' && Number.isFinite(Number(source.baseScore))
        ? Number(source.baseScore) : 50,
      canViewSensitiveHistory: source.canViewSensitiveHistory === true,      source: 'gas'
    };
  };

  if (GAS_API_URL && profileAccountId()) {
    const cached = !forceFresh && readGasCache();
    if (cached && Array.isArray(cached.students)) {
      if (isCurrent()) accept(cached);
      return isCurrent();
    }
    try {
      const r = await fetch(`${GAS_API_URL}?action=getScoreboard`, { cache: 'no-cache' });
      if (!r.ok) throw new Error('Không tải được dữ liệu');
      const j = await r.json();
      if (!isCurrent()) return false;
      if (j?.ok === false) throw new Error('Không tải được dữ liệu');
      const data = (j && j.data) || j || {};
      const source = Array.isArray(data.students) ? data : (data.scoreboard || data);
      if (!Array.isArray(source?.students)) throw new Error('Dữ liệu không hợp lệ');
      accept(source);
      writeGasCache(source);
      return true;
    } catch {}
  }
  if (!isCurrent()) return false;
  DATA = { students: [], events: [], weeks: [], source: 'error' };
  return true;
}

/* ── Tab state ── */
let tabs = [];       // { key, kind:'student'|'new', id?, name?, title }
let activeKey = '';
let ctxMenu = null;  // { x, y, key }
let verticalTabs = localStorage.getItem(VTABS_KEY) !== 'off';

// Per-tab state
let tabWeeks = {};      // key → current week
let tabFilters = {};    // key → filter string

function newTabKey() { return `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`; }

function getUser() {
  if (window.A3K64Session && typeof window.A3K64Session.getUser === 'function') {
    const su = window.A3K64Session.getUser();
    if (su && typeof su === 'object' && Object.keys(su).length) return su;
  }
  try { return JSON.parse(sessionStorage.getItem('a3k64-user') || localStorage.getItem('a3k64-user') || 'null') || {}; } catch { return {}; }
}

function currentUserStudent() {
  const u = getUser();
  if (!u || !DATA.students || !DATA.students.length) return null;

  // Bước 1: Khớp theo studentId / student_id
  const sid = u.studentId || u.student_id;
  if (sid) {
    const byId = DATA.students.find(s => String(s.id || s.studentId || '') === String(sid));
    if (byId) return byId;
  }

  // Bước 2: Khớp theo họ tên (fullName / displayName / name)
  const names = [u.fullName, u.displayName, u.name].filter(Boolean);
  for (const n of names) {
    const rawTrim = String(n).trim().replace(/\s+/g, ' ');
    const nfcTrim = rawTrim.normalize('NFC').toLowerCase();
    // 2a. Khớp chính xác (NFC, chữ thường)
    const exact = DATA.students.find(s => {
      const sName = String(s.fullName || s.name || s.hoTen || '').trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
      return sName && sName === nfcTrim;
    });
    if (exact) return exact;

    // 2b. Khớp không dấu
    const normName = normalize(n);
    if (normName) {
      const byNorm = DATA.students.find(s => {
        const sName = normalize(s.fullName || s.name || s.hoTen || '');
        return sName && sName === normName;
      });
      if (byNorm) return byNorm;
    }
  }

  // Bước 3: Khớp theo username / phone / email
  const userKeys = [u.username, u.phone, u.email].filter(Boolean).map(x => String(x).trim().toLowerCase());
  for (const uk of userKeys) {
    const byKey = DATA.students.find(s => {
      const keys = [s.username, s.phone, s.phoneSelf, s.phone_self, s.email].filter(Boolean).map(x => String(x).trim().toLowerCase());
      return keys.includes(uk);
    });
    if (byKey) return byKey;
  }

  return null;
}
/* Ngăn nội dung của 1 tab trong #main (nút tab ở thanh bên cũng mang data-tabkey). */
function paneFor(key) {
  return document.querySelector(`#main [data-tabkey="${escapeAttr(key)}"]`);
}

// Yêu cầu mở hồ sơ đến lúc dữ liệu chưa tải xong (vd vừa mở Profile từ Bảng điểm).
let pendingOpen = null;

function openStudent(id, week) {
  if (DATA.source === 'loading' || !DATA.students.length) { pendingOpen = { id, week }; return; }
  const s = id ? DATA.students.find(x => x.id === id) : currentUserStudent();
  if (!s) return;
  const targetWeek = week || latestWeek();
  // Check if already open
  const existing = tabs.find(t => t.kind === 'student' && normalize(t.name) === normalize(s.name));
  if (existing) {
    activeKey = existing.key;
    if (week && tabWeeks[existing.key] !== targetWeek) {
      updateProfileWeek(existing.key, targetWeek);
    }
    updateSidebarActive();
    syncMainPanes();
    return;
  }
  // Replace active new-tab or push new
  const active = tabs.find(t => t.key === activeKey);
  const tab = {
    key: active?.kind === 'new' ? active.key : `student-${s.id}-${Date.now()}`,
    kind: 'student',
    id: s.id,
    name: s.name,
    title: studentTitle(s.id)
  };
  tabWeeks[tab.key] = targetWeek;
  tabFilters[tab.key] = 'all';

  if (active?.kind === 'new') {
    paneFor(active.key)?.remove();
    tabs = tabs.map(t => t.key === active.key ? tab : t);
  } else {
    tabs.push(tab);
  }
  activeKey = tab.key;
  syncTabs();
}

function openNewTab(afterKey) {
  const tab = { key: newTabKey(), kind: 'new', title: 'Tab mới' };
  if (afterKey) {
    const idx = tabs.findIndex(t => t.key === afterKey);
    tabs.splice(idx >= 0 ? idx + 1 : tabs.length, 0, tab);
  } else {
    tabs.push(tab);
  }
  activeKey = tab.key;
  syncTabs();
}

function closeTab(key) {
  const idx = tabs.findIndex(t => t.key === key);
  if (idx < 0) return;
  tabs = tabs.filter(t => t.key !== key);
  paneFor(key)?.remove();
  delete tabWeeks[key];
  delete tabFilters[key];

  if (activeKey === key) {
    activeKey = tabs[Math.max(0, idx - 1)]?.key || tabs[0]?.key || '';
  }
  syncTabs();
}

function closeCtxMenu() { ctxMenu = null; document.getElementById('ctx-menu').style.display = 'none'; }

/* ── Chart rendering ── */
function buildChart(rows) {
  if (!rows.length) return '<p style="color:var(--muted);font-size:13px">Chưa có dữ liệu</p>';
  const H = 200, pl = 40, pr = 16, pt = 26, pb = 36;
  const minGap = 46;
  const plotW = Math.max(220 - pl - pr, (rows.length - 1) * minGap);
  const W = pl + plotW + pr;
  const vals = rows.flatMap(r => [r.me, r.group, r.cls]);
  const minV = Math.min(0, ...vals) - 8;
  const maxV = Math.max(60, ...vals) + 8;
  const rng = Math.max(1, maxV - minV);
  const x = i => pl + (rows.length < 2 ? plotW / 2 : i * plotW / (rows.length - 1));
  const y = v => H - pb - ((v - minV) * (H - pt - pb)) / rng;
  const pts = key => rows.map((r, i) => `${x(i)},${y(r[key])}`).join(' ');

  return `<div class="chart-scroll" data-scrollwatch>
    <svg class="profile-chart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="min-width:${W}px">
    <line x1="${pl}" y1="${H - pb}" x2="${W - pr}" y2="${H - pb}" class="chart-axis"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" class="chart-axis"/>
    <polyline class="chart-line-cls" points="${pts('cls')}"/>
    <polyline class="chart-line-grp" points="${pts('group')}"/>
    <polyline class="chart-line-me" points="${pts('me')}"/>
    ${rows.map((r, i) => `
      <circle cx="${x(i)}" cy="${y(r.me)}" r="4.5" class="chart-dot"/>
      <text x="${x(i)}" y="${y(r.me) - 9}" text-anchor="middle" class="chart-value">${r.me}</text>
      <text x="${x(i)}" y="${H - 10}" text-anchor="middle" class="chart-label">T${r.week}</text>
    `).join('')}
    <g class="chart-legend">
      <line x1="${pl}" y1="${pt - 10}" x2="${pl + 16}" y2="${pt - 10}" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>
      <text x="${pl + 21}" y="${pt - 6}" fill="#2563eb">Tôi</text>
      <line x1="${pl + 56}" y1="${pt - 10}" x2="${pl + 72}" y2="${pt - 10}" stroke="#9333ea" stroke-width="3" stroke-linecap="round"/>
      <text x="${pl + 77}" y="${pt - 6}" fill="#9333ea">Tổ</text>
      <line x1="${pl + 105}" y1="${pt - 10}" x2="${pl + 121}" y2="${pt - 10}" stroke="#ea580c" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 3"/>
      <text x="${pl + 126}" y="${pt - 6}" fill="#ea580c">Lớp</text>
    </g>
  </svg></div>`;
}

function scoreClass(v) { return v < 0 ? 'color-negative' : 'color-positive'; }

function buildStatGridHtml(student, weekEvents, groupRank, groupMembersCount, groupAvg) {
  return `<article class="stat-card total-rank">
    <div class="tr-left">
      <span>Tổng điểm</span>
      <b class="${scoreClass(student.total)}">${formatScore(student.total)}</b>
    </div>
    <div class="tr-right">
      <span>Hạng lớp</span>
      <b>#${student.rank}</b>
    </div>
  </article>
  ${[
    ['Điểm cộng', formatScore(student.positive), true, false],
    ['Điểm trừ', String(student.negative), student.negative < 0, false],
    [`Hạng tổ`, `#${groupRank}/${groupMembersCount}`, false, false],
    ['Học tập', formatScore(catTotal(weekEvents, 'HOC_TAP')), catTotal(weekEvents, 'HOC_TAP') >= 0, catTotal(weekEvents, 'HOC_TAP') === 0],
    ['Nề nếp', formatScore(catTotal(weekEvents, 'NE_NEP')), catTotal(weekEvents, 'NE_NEP') >= 0, catTotal(weekEvents, 'NE_NEP') === 0],
    ['Phong trào', formatScore(catTotal(weekEvents, 'PHONG_TRAO')), catTotal(weekEvents, 'PHONG_TRAO') >= 0, catTotal(weekEvents, 'PHONG_TRAO') === 0],
    ['TB tổ', String(groupAvg), groupAvg >= 0, false],
  ].map(([label, val, pos, isZero]) => `<article class="stat-card${isZero ? ' is-zero' : ''}"><span>${label}</span><b class="${pos ? 'color-positive' : 'color-negative'}">${val}</b></article>`).join('')}`;
}

/* ── Profile page HTML ── */
function buildProfilePage(tab) {
  const weeks = realWeeks();
  const activeWeek = tabWeeks[tab.key] || latestWeek();
  const filter = tabFilters[tab.key] || 'all';

  const summaries = summarize(DATA.students, DATA.events, activeWeek);
  const student = summaries.find(s => s.id === tab.id);
  if (!student) return `<div class="p-empty">Không tìm thấy học sinh này.<br>Hãy mở tab mới để tìm lại.</div>`;

  const allEvents = DATA.events.filter(e => e.studentId === student.id && !isHiddenEvent(e));
  const weekEvents = allEvents.filter(e => e.week === activeWeek);
  const rankScore = total => Math.round(total * 1e6);
  const groupMembers = summaries.filter(s => s.group === student.group).sort((a, b) => rankScore(b.total) - rankScore(a.total) || a.name.localeCompare(b.name, 'vi'));
  const groupIndex = groupMembers.findIndex(s => s.id === student.id);
  const groupRank = 1 + groupMembers.filter(s => rankScore(s.total) > rankScore(student.total)).length;
  const groupAvg = groupMembers.length ? Math.round(groupMembers.reduce((s, m) => s + m.total, 0) / groupMembers.length) : 0;
  const above = groupMembers[groupIndex - 1];
  const below = groupMembers[groupIndex + 1];
  const weekIdx = weeks.indexOf(activeWeek);
  const prevWeek = weekIdx > 0 ? weeks[weekIdx - 1] : null;
  const nextWeek = weekIdx >= 0 && weekIdx < weeks.length - 1 ? weeks[weekIdx + 1] : null;

  const isMobile = window.innerWidth <= 600;
  const chartWeekCount = isMobile ? 4 : 9;
  // Biểu đồ kết thúc ở tuần hiện tại (hoặc tuần đang xem nếu muộn hơn), không vẽ các tuần tạo sẵn cho tương lai.
  const chartEnd = weeks.indexOf(Math.max(latestWeek(), activeWeek)) + 1 || weeks.length;
  const tableWeeks = weeks.slice(Math.max(0, chartEnd - chartWeekCount), chartEnd);
  const weekRows = tableWeeks.map(w => {
    const sums = summarize(DATA.students, DATA.events, w);
    const cur = sums.find(s => s.id === student.id);
    const grp = sums.filter(s => s.group === student.group);
    const wEvs = allEvents.filter(e => e.week === w);
    return {
      week: w,
      total: cur?.total ?? 0,
      positive: cur?.positive ?? 0,
      negative: cur?.negative ?? 0,
      hocTap: catTotal(wEvs, 'HOC_TAP'),
      neNep: catTotal(wEvs, 'NE_NEP'),
      phongTrao: catTotal(wEvs, 'PHONG_TRAO'),
      rank: cur?.rank ?? 0,
      status: cur?.status ?? '—',
      groupAvg: grp.length ? Math.round(grp.reduce((s, m) => s + m.total, 0) / grp.length) : 0,
    };
  });

  const chartRows = tableWeeks.map(w => {
    const sums = summarize(DATA.students, DATA.events, w);
    const cur = sums.find(s => s.id === student.id);
    const grp = sums.filter(s => s.group === student.group);
    const cls = sums;
    return {
      week: w,
      me: cur?.total ?? 0,
      group: grp.length ? Math.round(grp.reduce((s, m) => s + m.total, 0) / grp.length) : 0,
      cls: cls.length ? Math.round(cls.reduce((s, m) => s + m.total, 0) / cls.length) : 0,
    };
  });

  const history = allEvents
    .filter(e => {
      if (filter === 'all') return true;
      if (filter === 'plus') return e.points > 0;
      if (filter === 'minus') return e.points < 0;
      return e.category === filter;
    })
    .sort((a, b) => b.week - a.week || ((parseAnyDate(b.createdAt)?.getTime() || 0) - (parseAnyDate(a.createdAt)?.getTime() || 0)));

  const notes = [
    student.total >= 50 ? 'Đang ở mức Tốt, hãy duy trì phong độ.' : student.total >= 0 ? 'Kết quả ổn, có thể bứt lên nhóm Tốt.' : 'Điểm đang thấp, cần giảm lỗi trừ điểm.',
    weekEvents.some(e => e.points < 0) ? 'Tuần này có điểm trừ — kiểm tra lịch sử.' : 'Tuần này chưa có lỗi trừ điểm.',
    student.total >= groupAvg ? 'Điểm cao hơn hoặc bằng trung bình tổ.' : 'Điểm thấp hơn trung bình tổ.',
  ];

  return `<div class="profile-page" data-tabkey="${tab.key}">

    <section class="p-hero">
      <div class="p-avatar">${pEsc(student.avatarInitial) || pEsc(student.name[0])}</div>
      <div class="p-hero-info">
        <div class="p-hero-meta">
          <span>Hồ sơ học sinh · Tuần ${activeWeek}</span>
          <div class="week-sw" aria-label="Chọn tuần">
            <button ${!prevWeek ? 'disabled' : ''} data-prevweek="${tab.key}" title="Tuần trước">◀</button>
            <select data-weekselect="${tab.key}">
              ${weeks.map(w => `<option value="${w}" ${w === activeWeek ? 'selected' : ''}>Tuần ${w}</option>`).join('')}
            </select>
            <button ${!nextWeek ? 'disabled' : ''} data-nextweek="${tab.key}" title="Tuần sau">▶</button>
          </div>
        </div>
        <h1>${pEsc(student.name)}</h1>
        <p>Tổ ${student.group} · ${pEsc(student.role) || 'Học sinh'} · ${student.status}</p>
      </div>
      <div class="p-rank-badge">
        <strong>#${student.rank}</strong>
        <small>Hạng lớp</small>
      </div>
    </section>

    <div class="p-stat-grid">
      ${buildStatGridHtml(student, weekEvents, groupRank, groupMembers.length, groupAvg)}
    </div>

    <div class="p-mid-grid">
      <article class="p-card">
        <h2>📈 Biểu đồ so sánh tuần</h2>
        ${buildChart(chartRows)}
      </article>
      <article class="p-card">
        <h2>💬 Nhận xét</h2>
        <ul class="p-notes-list">${notes.map(n => `<li>${n}</li>`).join('')}</ul>
        <h2 style="margin-top:12px">So sánh trong tổ</h2>
        <p class="p-comp-above">Cách người trên: <b>${above ? `${Math.max(0, above.total - student.total)} điểm` : 'Đang dẫn đầu'}</b></p>
        <p class="p-comp-below">Cách người dưới: <b>${below ? `${Math.max(0, student.total - below.total)} điểm` : 'Cuối nhóm'}</b></p>
        <p class="p-comp-avg">So với TB tổ: <b class="${scoreClass(student.total - groupAvg)}">${formatScore(student.total - groupAvg)}</b></p>
      </article>
    </div>

    <article class="p-card">
      <h2>📊 Tổng quan các tuần so sánh</h2>
      <div class="p-table-wrap" data-scrollwatch>
        <table>
          <thead><tr>
            <th>Tuần</th><th>Tổng</th><th>Cộng</th><th>Trừ</th>
            <th>Học tập</th><th>Nề nếp</th><th>Phong trào</th>
            <th>Hạng lớp</th><th>Xếp loại</th>
          </tr></thead>
          <tbody>
            ${weekRows.map(r => `<tr data-rowweek="${escapeAttr(r.week)}" data-tabkey="${escapeAttr(tab.key)}" class="${r.week === activeWeek ? 'active-row' : ''}" style="cursor:pointer">
              <td>T${r.week}</td>
              <td class="${scoreClass(r.total)}">${formatScore(r.total)}</td>
              <td class="color-positive">${formatScore(r.positive)}</td>
              <td class="${r.negative < 0 ? 'color-negative' : ''}">${r.negative}</td>
              <td>${formatScore(r.hocTap)}</td>
              <td>${formatScore(r.neNep)}</td>
              <td>${formatScore(r.phongTrao)}</td>
              <td>${r.rank ? '#' + r.rank : '—'}</td>
              <td>${r.status}</td>
            </tr>`).join('')}          </tbody>
        </table>
      </div>
    </article>

    ${canViewHistory(student) ? `<article class="p-card">
      <h2>📋 Lịch sử điểm</h2>

      <div class="filter-row">
        ${[['all','Tất cả'],['plus','Cộng'],['minus','Trừ'],['HOC_TAP','Học tập'],['NE_NEP','Nề nếp'],['PHONG_TRAO','Phong trào']]
          .map(([v, l]) => `<button class="filter-btn ${filter === v ? 'active' : ''}" data-filter="${escapeAttr(v)}" data-tabkey="${escapeAttr(tab.key)}">${l}</button>`).join('')}
      </div>
      <!-- Bảng: hiển thị trên desktop -->
      <div class="p-table-wrap p-history-table" data-scrollwatch>
        <table>
          <thead><tr><th>Tuần</th><th>Nội dung</th><th>Điểm</th><th>Loại</th><th>Người nhập</th><th>Thời gian</th></tr></thead>
          <tbody>

      ${history.length ? history.map(e => `<tr>
              <td>T${e.week}</td>
              <td>${pEsc(e.title)}</td>
              <td class="${scoreClass(e.points)}">${formatScore(e.points)}</td>
              <td>${categoryLabel(e.category)}</td>
              <td>${pEsc(e.createdBy) || 'Chưa rõ'}</td>
              <td>${formatDateTime(e.createdAt)}</td>
            </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:20px">Chưa có dữ liệu.</td></tr>`}
          </tbody>
        </table>
      </div>

      <!-- Card list: hiển thị trên mobile -->
      <div class="p-event-list">
        ${history.length ? history.map(e => `
          <div class="p-event-card">
            <div class="p-event-dot ${e.points > 0 ? 'positive' : e.points < 0 ? 'negative' : ''}"></div>
            <div>
              <div class="ev-title">${pEsc(e.title)}</div>
              <div class="ev-meta">T${e.week} · ${categoryLabel(e.category)} · ${pEsc(e.createdBy) || 'Chưa rõ'}</div>
            </div>
            <div class="ev-score ${scoreClass(e.points)}">${formatScore(e.points)}</div>
          </div>
        `).join('') : `<div class="p-empty" style="padding:20px">Chưa có dữ liệu.</div>`}
      </div>    </article>` : `<article class="p-card"><h2>📋 Lịch sử điểm</h2><p>Không có quyền xem lịch sử điểm của học sinh này.</p></article>`}
  </div>`;

}

/* ── Cập nhật cục bộ: Filter (chỉ đổi bảng lịch sử & nút bấm, không render lại app) ── */
function updateProfileFilter(tabKey, filter) {
  tabFilters[tabKey] = filter;
  const page = document.querySelector(`.profile-page[data-tabkey="${escapeAttr(tabKey)}"]`);  if (!page) return;

  // Cập nhật active button
  page.querySelectorAll(`[data-filter][data-tabkey="${tabKey}"]`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });

  const tab = tabs.find(t => t.key === tabKey);
  if (!tab) return;
  const student = DATA.students.find(s => s.id === tab.id);
  if (!student || !canViewHistory(student)) return;

  const allEvents = DATA.events.filter(e => e.studentId === student.id && !isHiddenEvent(e));
  const history = allEvents
    .filter(e => {
      if (filter === 'all') return true;
      if (filter === 'plus') return e.points > 0;
      if (filter === 'minus') return e.points < 0;
      return e.category === filter;
    })
    .sort((a, b) => b.week - a.week || ((parseAnyDate(b.createdAt)?.getTime() || 0) - (parseAnyDate(a.createdAt)?.getTime() || 0)));

  // Cập nhật bảng desktop
  const tbody = page.querySelector('.p-history-table tbody');
  if (tbody) {
    tbody.innerHTML = history.length ? history.map(e => `<tr>
      <td>T${e.week}</td>
      <td>${pEsc(e.title)}</td>
      <td class="${scoreClass(e.points)}">${formatScore(e.points)}</td>
      <td>${categoryLabel(e.category)}</td>
      <td>${pEsc(e.createdBy) || 'Chưa rõ'}</td>
      <td>${formatDateTime(e.createdAt)}</td>
    </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:20px">Chưa có dữ liệu.</td></tr>`;
  }
  // Cập nhật danh sách card mobile
  const cardList = page.querySelector('.p-event-list');
  if (cardList) {
    cardList.innerHTML = history.length ? history.map(e => `
      <div class="p-event-card">
        <div class="p-event-dot ${e.points > 0 ? 'positive' : e.points < 0 ? 'negative' : ''}"></div>
        <div>
          <div class="ev-title">${pEsc(e.title)}</div>
          <div class="ev-meta">T${e.week} · ${categoryLabel(e.category)} · ${pEsc(e.createdBy) || 'Chưa rõ'}</div>
        </div>
        <div class="ev-score ${scoreClass(e.points)}">${formatScore(e.points)}</div>
      </div>
    `).join('') : `<div class="p-empty" style="padding:20px">Chưa có dữ liệu.</div>`;
  }}

/* ── Cập nhật cục bộ: Week (đổi điểm, tuần, nhận xét mà KHÔNG hủy DOM trang) ── */
function updateProfileWeek(tabKey, targetWeek) {
  tabWeeks[tabKey] = targetWeek;
  const page = document.querySelector(`.profile-page[data-tabkey="${escapeAttr(tabKey)}"]`);
  if (!page) return;
  const tab = tabs.find(t => t.key === tabKey);
  if (!tab) return;
  const weeks = realWeeks();
  const activeWeek = targetWeek;
  const summaries = summarize(DATA.students, DATA.events, activeWeek);
  const student = summaries.find(s => s.id === tab.id);
  if (!student) return;

  const allEvents = DATA.events.filter(e => e.studentId === student.id && !isHiddenEvent(e));
  const weekEvents = allEvents.filter(e => e.week === activeWeek);
  const groupMembers = summaries.filter(s => s.group === student.group).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'vi'));
  const groupRank = Math.max(1, groupMembers.findIndex(s => s.id === student.id) + 1);
  const groupAvg = groupMembers.length ? Math.round(groupMembers.reduce((s, m) => s + m.total, 0) / groupMembers.length) : 0;
  const above = groupMembers[groupRank - 2];
  const below = groupMembers[groupRank];

  const weekIdx = weeks.indexOf(activeWeek);
  const prevWeek = weekIdx > 0 ? weeks[weekIdx - 1] : null;
  const nextWeek = weekIdx >= 0 && weekIdx < weeks.length - 1 ? weeks[weekIdx + 1] : null;

  // 1. Cập nhật hero
  const heroWeekLabel = page.querySelector('.p-hero-meta > span');
  if (heroWeekLabel) heroWeekLabel.textContent = `Hồ sơ học sinh · Tuần ${activeWeek}`;

  const sel = page.querySelector(`[data-weekselect="${escapeAttr(tabKey)}"]`);
  if (sel) sel.value = String(activeWeek);

  const prevBtn = page.querySelector(`[data-prevweek="${escapeAttr(tabKey)}"]`);
  if (prevBtn) prevBtn.disabled = !prevWeek;

  const nextBtn = page.querySelector(`[data-nextweek="${escapeAttr(tabKey)}"]`);
  if (nextBtn) nextBtn.disabled = !nextWeek;
  const heroSub = page.querySelector('.p-hero-info > p');
  if (heroSub) heroSub.textContent = `Tổ ${student.group} · ${pEsc(student.role) || 'Học sinh'} · ${student.status}`;

  const rankBadge = page.querySelector('.p-rank-badge strong');
  if (rankBadge) rankBadge.textContent = `#${student.rank}`;

  // 2. Cập nhật stat cards
  const statGrid = page.querySelector('.p-stat-grid');
  if (statGrid) {
    statGrid.innerHTML = buildStatGridHtml(student, weekEvents, groupRank, groupMembers.length, groupAvg);
  }

  // 3. Cập nhật nhận xét & so sánh
  const notes = [
    student.total >= 50 ? 'Đang ở mức Tốt, hãy duy trì phong độ.' : student.total >= 0 ? 'Kết quả ổn, có thể bứt lên nhóm Tốt.' : 'Điểm đang thấp, cần giảm lỗi trừ điểm.',
    weekEvents.some(e => e.points < 0) ? 'Tuần này có điểm trừ — kiểm tra lịch sử.' : 'Tuần này chưa có lỗi trừ điểm.',
    student.total >= groupAvg ? 'Điểm cao hơn hoặc bằng trung bình tổ.' : 'Điểm thấp hơn trung bình tổ.',
  ];

  const notesList = page.querySelector('.p-notes-list');
  if (notesList) {
    notesList.innerHTML = notes.map(n => `<li>${n}</li>`).join('');
  }

  const compAbove = page.querySelector('.p-comp-above');
  if (compAbove) compAbove.innerHTML = `Cách người trên: <b>${above ? `${Math.max(0, above.total - student.total)} điểm` : 'Đang dẫn đầu'}</b>`;

  const compBelow = page.querySelector('.p-comp-below');
  if (compBelow) compBelow.innerHTML = `Cách người dưới: <b>${below ? `${Math.max(0, student.total - below.total)} điểm` : 'Cuối nhóm'}</b>`;

  const compAvg = page.querySelector('.p-comp-avg');
  if (compAvg) compAvg.innerHTML = `So với TB tổ: <b class="${scoreClass(student.total - groupAvg)}">${formatScore(student.total - groupAvg)}</b>`;

  // 4. Highlight dòng tuần trong bảng so sánh tổng quan
  page.querySelectorAll(`[data-rowweek][data-tabkey="${escapeAttr(tabKey)}"]`).forEach(r => {
    r.classList.toggle('active-row', Number(r.dataset.rowweek) === activeWeek);
  });}

/* ── New-tab search page ── */
function buildNewTabPage(tab) {
  return `<div class="new-tab-page" data-tabkey="${tab.key}">
    <div class="browser-bar">
      <button class="browser-nav" disabled title="Quay lại">◀</button>
      <button class="browser-nav" disabled title="Tiến">▶</button>
      <button class="browser-nav" data-refresh title="Làm mới" style="font-size:16px">↻</button>
      <div class="address-bar">
        <span style="font-size:14px;opacity:.6">🔍</span>
        <input autofocus placeholder="Tìm học sinh..." id="search-input-${tab.key}" autocomplete="off"/>
      </div>
    </div>
    <div class="search-results-wrap" id="results-wrap-${tab.key}"></div>
  </div>`;
}

function renderSearchResults(tabKey, query) {
  const wrap = document.getElementById(`results-wrap-${tabKey}`);
  if (!wrap) return;
  if (!query.trim()) { wrap.innerHTML = ''; return; }
  const q = normalize(query);
  const results = alphabetStudents(DATA.students)
    .filter(s => normalize(s.name).includes(q) || String(s.group).includes(query.trim()))
    .slice(0, 10);
  if (!results.length) {
    wrap.innerHTML = `<div class="search-results"><div class="no-result">Không tìm thấy học sinh phù hợp.</div></div>`;
    return;
  }
  wrap.innerHTML = `<div class="search-results">${results.map(s => `
    <button class="result-btn" data-openid="${escapeAttr(s.id)}">
      <span>${pEsc(s.name)}</span>
      <small>Tổ ${escapeAttr(s.group)}</small>
    </button>
  `).join('')}</div>`;  wrap.querySelectorAll('[data-openid]').forEach(btn => {
    btn.addEventListener('click', () => {
      openStudent(btn.dataset.openid);
    });
  });
}

function attachProfileEvents(tabKey) {
  const page = document.querySelector(`.profile-page[data-tabkey="${tabKey}"]`);
  if (!page) return;

  // Week switcher
  page.querySelectorAll(`[data-weekselect="${escapeAttr(tabKey)}"]`).forEach(sel => {
    sel.addEventListener('change', e => {
      updateProfileWeek(tabKey, Number(e.target.value));
    });
  });
  page.querySelectorAll(`[data-prevweek="${escapeAttr(tabKey)}"]`).forEach(btn => {
    btn.addEventListener('click', () => {
      const weeks = realWeeks();
      const cur = tabWeeks[tabKey] || latestWeek();
      const idx = weeks.indexOf(cur);
      if (idx > 0) updateProfileWeek(tabKey, weeks[idx - 1]);
    });
  });
  page.querySelectorAll(`[data-nextweek="${escapeAttr(tabKey)}"]`).forEach(btn => {
    btn.addEventListener('click', () => {
      const weeks = realWeeks();
      const cur = tabWeeks[tabKey] || latestWeek();
      const idx = weeks.indexOf(cur);
      if (idx >= 0 && idx < weeks.length - 1) updateProfileWeek(tabKey, weeks[idx + 1]);
    });
  });

  // Filter buttons: chỉ lọc phần lịch sử, KHÔNG render lại app
  page.querySelectorAll(`[data-filter][data-tabkey="${escapeAttr(tabKey)}"]`).forEach(btn => {
    btn.addEventListener('click', () => {
      updateProfileFilter(tabKey, btn.dataset.filter);
    });
  });

  // Table row week navigation: chuyển tuần mà không hủy trang
  page.querySelectorAll(`[data-rowweek][data-tabkey="${escapeAttr(tabKey)}"]`).forEach(row => {
    row.addEventListener('click', () => {
      updateProfileWeek(tabKey, Number(row.dataset.rowweek));
    });
  });
  initScrollWatchers(page);
}

function attachNewTabEvents(tabKey) {
  const pane = document.querySelector(`.new-tab-page[data-tabkey="${escapeAttr(tabKey)}"]`);  if (!pane) return;
  const input = pane.querySelector(`#search-input-${tabKey}`);
  if (input) {
    input.focus();
    input.addEventListener('input', () => renderSearchResults(tabKey, input.value));
  }
  const refreshBtn = pane.querySelector('[data-refresh]');
  if (refreshBtn) refreshBtn.addEventListener('click', () => { refreshData(); });
}

function initScrollWatchers(scope) {
  const root = scope || document;
  root.querySelectorAll('[data-scrollwatch]').forEach(el => {
    const update = () => {
      const overflow = el.scrollWidth - el.clientWidth > 4;
      el.classList.toggle('has-overflow-x', overflow);
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.classList.toggle('at-end', atEnd);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  });
}

/* ── Render engine: Độc lập giữa Sidebar và Tab Panes (Không re-render cả app) ── */
function renderSidebar() {
  const list = document.getElementById('tab-list');
  const shell = document.getElementById('shell');
  if (!list || !shell) return;
  if (verticalTabs) shell.classList.remove('horizontal');
  else shell.classList.add('horizontal');

  list.innerHTML = tabs.map(t => `
    <button class="tab-btn ${t.key === activeKey ? 'active' : ''}"
      data-tabkey="${escapeAttr(t.key)}"
      data-kind="${escapeAttr(t.kind)}"
      oncontextmenu="showCtx(event,'${escapeAttr(t.key)}')">
      <span>${pEsc(t.title)}</span>
      <span class="close-icon" data-closetab="${escapeAttr(t.key)}">×</span>
    </button>
  `).join('');}

function updateSidebarActive() {
  const list = document.getElementById('tab-list');
  if (!list) return;
  list.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tabkey === activeKey);
  });
}

function attachSidebarEvents() {
  document.getElementById('tab-list')?.querySelectorAll('.tab-btn').forEach(btn => {
    const key = btn.dataset.tabkey;
    btn.addEventListener('click', e => {
      if (e.target.closest('[data-closetab]')) return;
      switchTab(key);
    });
    btn.querySelector('[data-closetab]')?.addEventListener('click', e => {
      e.stopPropagation();
      closeTab(key);
    });
  });
}

function syncMainPanes() {
  const main = document.getElementById('main');
  if (!main) return;

  if (DATA.source === 'loading') {
    main.innerHTML = `<div class="p-loading"><div class="spinner"></div>Đang tải dữ liệu…</div>`;
    return;
  }
  const loadingEl = main.querySelector('.p-loading');
  if (loadingEl) loadingEl.remove();

  if (DATA.source === 'error') {
    main.innerHTML = '<div class="p-empty">Không tải được dữ liệu hồ sơ.<br><button type="button" id="profile-retry">Thử lại</button></div>';
    main.querySelector('#profile-retry').addEventListener('click', refreshData);
    return;
  }

  if (!tabs.length) {
    main.innerHTML = `<div class="p-empty">Bấm <b>Tab mới</b> để tìm và mở hồ sơ học sinh.</div>`;
    return;
  }
  const emptyEl = main.querySelector('.p-empty');
  if (emptyEl) emptyEl.remove();

  // Dọn dẹp DOM của các tab đã bị xóa
  const currentTabKeys = new Set(tabs.map(t => t.key));
  main.querySelectorAll('[data-tabkey]').forEach(el => {
    if (!currentTabKeys.has(el.dataset.tabkey)) {
      el.remove();
    }
  });
  const activeTab = tabs.find(t => t.key === activeKey) || tabs[0];
  if (!activeTab) return;
  activeKey = activeTab.key;

  // Hiển thị tab đang active, ẩn các tab khác (giữ nguyên DOM để không render lại)
  tabs.forEach(t => {
    let pane = main.querySelector(`[data-tabkey="${escapeAttr(t.key)}"]`);
    if (t.key === activeKey) {
      if (!pane) {
        const wrapper = document.createElement('div');
        if (t.kind === 'new') {
          wrapper.innerHTML = buildNewTabPage(t);
        } else {
          wrapper.innerHTML = buildProfilePage(t);
        }
        const createdNode = wrapper.firstElementChild;
        main.appendChild(createdNode);
        pane = createdNode;
        if (t.kind === 'new') {
          attachNewTabEvents(t.key);
        } else {
          attachProfileEvents(t.key);
        }
      }
      pane.style.display = '';
    } else {
      if (pane) pane.style.display = 'none';
    }
  });
  updateSidebarActive();
}

function switchTab(key) {
  if (activeKey === key) return;
  activeKey = key;
  syncMainPanes();
}

function syncTabs() {
  renderSidebar();
  attachSidebarEvents();
  syncMainPanes();
}

function render() {
  syncTabs();
}

/* ── Context menu ── */
function showCtx(e, key) {
  e.preventDefault();
  e.stopPropagation();
  switchTab(key);
  ctxMenu = { x: e.clientX, y: e.clientY, key };
  const menu = document.getElementById('ctx-menu');
  const tab = tabs.find(t => t.key === key);
  const idx = tabs.findIndex(t => t.key === key);
  const hasBelow = idx >= 0 && idx < tabs.length - 1;
  menu.innerHTML = `
    <button data-ctx="new-tab">Tab mới <kbd>Ctrl+T</kbd></button>
    <button data-ctx="refresh">Làm mới <kbd>Ctrl+R</kbd></button>
    <button data-ctx="pin">Ghim tab</button>
    <div class="ctx-sep"></div>
    <button data-ctx="close">Đóng tab</button>
    <button data-ctx="close-others" ${tabs.length <= 1 ? 'disabled' : ''}>Đóng các tab khác</button>
    <button data-ctx="close-below" ${!hasBelow ? 'disabled' : ''}>Đóng tab bên dưới</button>
    <div class="ctx-sep"></div>
    <button data-ctx="toggle-layout">${verticalTabs ? 'Tắt tab dọc' : 'Bật tab dọc'}</button>
  `;  menu.style.display = 'grid';
  menu.style.left = Math.min(e.clientX, window.innerWidth - 230) + 'px';
  menu.style.top = Math.min(e.clientY, window.innerHeight - 240) + 'px';
  menu.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => handleCtx(btn.dataset.ctx, key));
  });
}

function handleCtx(action, key) {
  closeCtxMenu();
  if (action === 'new-tab') { openNewTab(key); }
  else if (action === 'refresh') { refreshData(); }
  else if (action === 'pin') {
    const t = tabs.find(x => x.key === key);
    if (t) {
      tabs = [t, ...tabs.filter(x => x.key !== key)];
      activeKey = key;
      syncTabs();
    }
  }
  else if (action === 'close') { closeTab(key); }
  else if (action === 'close-others') {
    tabs = tabs.filter(t => t.key === key);
    activeKey = key;
    const main = document.getElementById('main');
    if (main) main.querySelectorAll('[data-tabkey]').forEach(el => {
      if (el.dataset.tabkey !== key) el.remove();
    });
    syncTabs();
  }
  else if (action === 'close-below') {
    const idx = tabs.findIndex(t => t.key === key);
    const removed = tabs.slice(idx + 1);
    tabs = tabs.slice(0, idx + 1);
    removed.forEach(t => {
      paneFor(t.key)?.remove();
      delete tabWeeks[t.key];
      delete tabFilters[t.key];
    });
    if (!tabs.find(t => t.key === activeKey)) activeKey = key;
    syncTabs();
  }
  else if (action === 'toggle-layout') {
    verticalTabs = !verticalTabs;
    localStorage.setItem(VTABS_KEY, verticalTabs ? 'on' : 'off');
    renderSidebar();
    attachSidebarEvents();
  }
}

/* ── Accent Sync (6 biến CSS) ── */
const ACCENT_KEYS = ['desktop-accent','desktop-accent-color','accent-color','accent','login-accent','a3k64-accent'];
function hexToRgb(hex) {
  const h = hex.replace('#','');
  const full = h.length === 3 ? h.split('').map(c=>c+c).join('') : h;
  const num = parseInt(full, 16);
  return [(num>>16)&255, (num>>8)&255, num&255];
}
function computeAccentVars(hex) {
  const [r,g,b] = hexToRgb(hex);
  const luminance = (0.299*r + 0.587*g + 0.114*b) / 255;
  const contrast = luminance > 0.5 ? '#000000' : '#ffffff';
  const hover = `rgb(${Math.min(255, Math.round(r*0.85 + 255*0.15))}, ${Math.min(255, Math.round(g*0.85 + 255*0.15))}, ${Math.min(255, Math.round(b*0.85 + 255*0.15))})`;
  const soft = `rgba(${r},${g},${b},0.14)`;
  const border = `rgba(${r},${g},${b},0.30)`;
  return {
    '--a3-accent': hex,
    '--a3-accent-rgb': `${r}, ${g}, ${b}`,
    '--a3-accent-hover': hover,
    '--a3-accent-soft': soft,
    '--a3-accent-border': border,
    '--a3-accent-contrast': contrast
  };
}
function applyAccentVars(vars) {
  if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style) return;
  const style = document.documentElement.style;
  for (const k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) style.setProperty(k, vars[k]);
}
function readAccentFromStorage() {
  for (const k of ACCENT_KEYS) {
    const v = localStorage.getItem(k);
    if (v && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim())) return v.trim();
  }
  return '#14b8a6';
}
function initAccentSync() {
  const hex = readAccentFromStorage();
  applyAccentVars(computeAccentVars(hex));
  window.addEventListener('storage', e => {
    if (ACCENT_KEYS.includes(e.key) && e.newValue && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.newValue.trim())) {
      applyAccentVars(computeAccentVars(e.newValue.trim()));
    }
  });
  window.addEventListener('message', e => {
    if (!e.data) return;
    if (e.data.type === 'a3-accent-sync' || e.data.type === 'a3k64-accent-sync') {
      const hex = e.data.accent || e.data.color;
      if (hex && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) applyAccentVars(computeAccentVars(hex));
      if (e.data.theme && typeof applyTheme === 'function') applyTheme(e.data.theme);
    }
  });
}

/* ── Theme / accent sync ── */
function readThemeMode() {
  try {
    const raw = (
      localStorage.getItem('desktop-theme') ||
      localStorage.getItem('login-theme')   ||
      localStorage.getItem('login-theme-mode') ||
      localStorage.getItem('theme-mode')    ||
      localStorage.getItem('theme')         ||
      localStorage.getItem('a3k64-theme')   ||
      'light'
    ).toLowerCase();
    const map = { light: 'light', sang: 'light', 'sáng': 'light', dark: 'dark', toi: 'dark', 'tối': 'dark' };
    if (raw === 'auto' || raw === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    return map[raw] || 'light';
  } catch { return 'light'; }
}

function applyTheme(mode) {
  try {
    const raw = String(mode || readThemeMode()).trim().toLowerCase();
    const resolved = raw === 'auto' || raw === 'system'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : (['dark', 'toi', 'tối'].includes(raw) ? 'dark' : 'light');
    const isLight = resolved === 'light';
    document.documentElement.dataset.theme = resolved;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.toggle('dark', !isLight);
    document.documentElement.classList.toggle('theme-light', isLight);
    document.documentElement.style.colorScheme = resolved;
    if (document.body) {
      document.body.classList.toggle('theme-light', isLight);
      document.body.classList.toggle('dark', !isLight);
    }
  } catch {}
  // accent sync đã được xử lý bởi initAccentSync()
}
/* ── Data refresh ── */
async function refreshData() {
  DATA = { ...DATA, source: 'loading' };
  const main = document.getElementById('main');
  if (main) main.innerHTML = `<div class="p-loading"><div class="spinner"></div>Đang tải dữ liệu…</div>`;
  if (window.A3K64Session) await window.A3K64Session.restore();
  if (!await loadData(true)) return;
  tabs = tabs.map(t => t.kind === 'student' ? { ...t, title: studentTitle(t.id) } : t);
  if (main) main.innerHTML = '';
  syncTabs();
  if (pendingOpen) { const { id, week } = pendingOpen; pendingOpen = null; openStudent(id, week); }
}

/* ── Boot ── */
document.getElementById('btn-new-tab').addEventListener('click', () => openNewTab(activeKey));
document.getElementById('btn-mini-new').addEventListener('click', () => openNewTab(activeKey));

document.addEventListener('click', e => {
  if (ctxMenu && !e.target.closest('.ctx-menu')) closeCtxMenu();
});

window.addEventListener('storage', e => {
  const themeKeys = ['a3k64-theme', 'desktop-theme', 'login-theme', 'theme-mode',
    'login-accent', 'accent-color', 'accent', 'desktop-accent', 'a3k64-accent'];
  if (themeKeys.includes(e.key)) applyTheme();
  if (e.key === 'a3k64-user' || e.key === 'a3k64-session-token') {
    profileGeneration++;
    gasMemCache = null;
    tabs = [];
    activeKey = '';
    tabWeeks = {};
    tabFilters = {};
    refreshData();
  }
});

// Lắng nghe theme broadcast trực tiếp từ desktop.js (postMessage)
window.addEventListener('message', e => {
  if (e.data?.type === 'a3k64-theme-change') applyTheme(e.data.theme);
});

window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') { e.preventDefault(); openNewTab(activeKey); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') { e.preventDefault(); refreshData(); }
  if (e.key === 'Escape') closeCtxMenu();
});

// Lắng nghe deeplink từ desktop.js bridge
window.addEventListener('message', function(e) {
  if (!e.data) return;
  if (e.data.type === 'profile-open' || e.data.type === 'a3k64-open-profile') {
    const sid = e.data.studentId || e.data.id;
    if (sid) openStudent(sid, e.data.week);
  }
});

initAccentSync();
applyTheme();

(async () => {
  openNewTab();
  syncTabs();
  if (window.A3K64Session) await window.A3K64Session.restore();
  if (!await loadData()) return;
  tabs = tabs.map(t => t.kind === 'student' ? { ...t, title: studentTitle(t.id) } : t);

  // Nếu URL có ?studentId= (mở từ scoreboard fallback) → mở thẳng học sinh đó
  const urlStudentId = new URLSearchParams(location.search).get('studentId');
  const curStudent = currentUserStudent();
  const u = getUser();
  const isManager = ['gvcn', 'admin', 'lop_truong', 'to_truong', 'scorer', 'superadmin'].includes(String(u?.role || '').toLowerCase());

  if (pendingOpen) {
    const { id, week } = pendingOpen;
    pendingOpen = null;
    openStudent(id, week);
  } else if (urlStudentId) {
    openStudent(urlStudentId, latestWeek());
  } else if (DATA.source === 'gas' && tabs.length && tabs[0].kind === 'new') {
    if (curStudent) {
      openStudent(curStudent.id, latestWeek());
    } else if (!isManager) {
      tabs = [];
      activeKey = '';
    }
  }

  const main = document.getElementById('main');
  if (main) main.innerHTML = '';
  syncTabs();
  if (DATA.source === 'gas' && !urlStudentId && !curStudent && !isManager && main && !tabs.some(t => t.kind === 'student')) {
    main.innerHTML = '<div class="p-empty">Tài khoản chưa liên kết hồ sơ học sinh</div>';
  }})();
