/* ============================================================
   A3K64 — Desktop shell script
*/

/* ---------- SVG icon helpers ---------- */
const ICONS = {
  gauge:       `<svg viewBox="0 0 24 24"><path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M12 2a10 10 0 0 1 7.38 16.75M4.62 18.75a10 10 0 0 1 2.32-14.1"/><path d="M12 12 8 8"/></svg>`,
  settings:    `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/></svg>`,
  user:        `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`,
  clipboard:   `<svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2h-3"/></svg>`,
  medal:       `<svg viewBox="0 0 24 24"><circle cx="12" cy="15" r="6"/><path d="M8.5 8.5 7 4h10l-1.5 4.5"/></svg>`,
  trophy:      `<svg viewBox="0 0 24 24"><path d="M8 21h8m-4-4v4"/><path d="M6 3H4v5a5 5 0 0 0 5 5h6a5 5 0 0 0 5-5V3h-2"/><path d="M6 3v5M18 3v5"/></svg>`,
  users:       `<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75M21 21v-2a4 4 0 0 0-3-3.85"/></svg>`,
  lock:        `<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  logout:      `<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  minus:       `<svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  maximize:    `<svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`,
  minimize2:   `<svg viewBox="0 0 24 24"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`,
  x:           `<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  menu:        `<svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
  search:      `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  sparkles:    `<svg viewBox="0 0 24 24"><path d="M9.94 2a.5.5 0 0 1 .49.4l.7 3.5 3.5.7a.5.5 0 0 1 0 .98l-3.5.7-.7 3.5a.5.5 0 0 1-.98 0l-.7-3.5-3.5-.7a.5.5 0 0 1 0-.98l3.5-.7.7-3.5A.5.5 0 0 1 9.94 2z"/><path d="M17 13.5a.5.5 0 0 1 .49.4l.44 2.2 2.2.44a.5.5 0 0 1 0 .98l-2.2.44-.44 2.2a.5.5 0 0 1-.98 0l-.44-2.2-2.2-.44a.5.5 0 0 1 0-.98l2.2-.44.44-2.2A.5.5 0 0 1 17 13.5z"/></svg>`,
  list:        `<svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  home:        `<svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  bell:        `<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  calendar:    `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  shield:      `<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  chevron:     `<svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>`,
};

// Logo Windows 11: 4 ô vuông (không dùng icon ≡)
const WIN_LOGO_SVG = '<svg class="win-logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="9.2" height="9.2" rx="1.3"/><rect x="12.3" y="2.5" width="9.2" height="9.2" rx="1.3"/><rect x="2.5" y="12.3" width="9.2" height="9.2" rx="1.3"/><rect x="12.3" y="12.3" width="9.2" height="9.2" rx="1.3"/></svg>';
function icon(name) {
  return ICONS[name] || '';
}

/* ---------- App definitions ---------- */
const ACCENT_COLORS = {
  blue:   '#2563eb', violet: '#7c3aed', pink: '#db2777',
  green:  '#059669', amber:  '#d97706', red:  '#dc2626',
};

const APPS = [
  { key: 'dashboard', title: 'Bảng điểm A3',      subtitle: 'Tổng quan điểm thi đua lớp',              icon: 'gauge',     path: '/desktop/bang-diem-a3'     },
  { key: 'settings',  title: 'Cài đặt',            subtitle: 'Cá nhân hóa, màu sắc và thanh taskbar',    icon: 'settings',  path: '/desktop/cai-dat'           },
  { key: 'profile',   title: 'Profile',             subtitle: 'Hồ sơ học sinh',                           icon: 'user',      path: '/desktop/profile'           },
  { key: 'quickScore',title: 'Nhập điểm nhanh',    subtitle: 'Chấm điểm nề nếp và học tập (Bảng điểm)',  icon: 'clipboard', path: '/desktop/nhap-diem-nhanh'  },
  { key: 'ranking',   title: 'Xếp hạng & Thống kê',subtitle: 'Bảng xếp hạng thi đua tuần & tháng',       icon: 'medal',     path: '/desktop/xep-hang'         },
  { key: 'students',  title: 'Sơ đồ lớp',          subtitle: 'Học sinh, tổ và chức vụ',                  icon: 'users',     path: '/desktop/so-do-lop'        },
  { key: 'duty',      title: 'Trực nhật',          subtitle: 'Lịch trực tuần & quản lý phạt thi đua',    icon: 'calendar',  path: '/desktop/truc-nhat'        },
  { key: 'summary',   title: 'Tổng kết',           subtitle: 'Điểm TB, xếp loại, hạnh kiểm theo tuần',   icon: 'medal',     path: '/desktop/tong-ket'         },
  { key: 'chat',      title: 'Aris',   subtitle: 'Hỏi đáp với AI, gửi ảnh/tệp, lưu lịch sử',  icon: 'sparkles',  path: '/desktop/aris'             },
  { key: 'admin',     title: 'Quản trị',           subtitle: 'GVCN, lớp trưởng, bí thư: nội quy, tuần, tài khoản, học sinh, nhật ký', icon: 'shield', path: '/desktop/quan-tri', roles: ['gvcn','lop_truong','bi_thu'] },
];
const SHORTCUTS = ['dashboard', 'settings', 'profile', 'students', 'duty', 'summary', 'chat', 'admin'];
const desktopSel = new Set();   // icon ngoài desktop đang được chọn (bấm 1 lần / kéo khung)
let desktopDrag = null;        // trạng thái kéo khung chọn

/* Số liệu nhanh trên trang chủ: tính từ bảng điểm thật của tuần hiện tại.
   Chưa có dữ liệu thì hiện "—" chứ không hiện số giả. */
const QUICK_STATS = [
  { label: 'Tổng điểm tuần', value: '—', note: '', icon: 'sparkles' },
  { label: 'Vi phạm',        value: '—', note: '', icon: 'list'     },
  { label: 'Tổ dẫn đầu',    value: '—', note: '', icon: 'trophy'   },
];

function applyQuickStats(data) {
  if (!data || data.publicOnly || !Array.isArray(data.students) || !Array.isArray(data.events)) return;
  // Tuần hiện tại: cùng quy tắc pickLatestWeek() ở scoreboard.js
  const settings = new Map((data.weekSettings || []).map(s => [Number(s.week), s]));
  const weeks = [...new Set((data.weeks || []).map(Number))].filter(w => w > 0).sort((a, b) => b - a);
  const week = weeks.find(w => settings.get(w)?.editable)
    || weeks.find(w => { const s = settings.get(w); return !s || !s.start || !s.today || s.today >= s.start; })
    || weeks[0];
  if (!week) return;

  const isSheetTotal = e => String(e.note || '').includes('__SHEET_TOTAL__');
  const events = data.events.filter(e => Number(e.week) === week);
  const visible = events.filter(e => !isSheetTotal(e));
  const base = Number(data.baseScore) || 50;
  const hasExplicitBase = new Set(events.filter(isSheetTotal).map(e => e.studentId));
  const totals = new Map(data.students.map(s => [s.id, hasExplicitBase.has(s.id) ? 0 : base]));
  events.forEach(e => { if (totals.has(e.studentId)) totals.set(e.studentId, totals.get(e.studentId) + (Number(e.points) || 0)); });

  const groups = new Map();
  data.students.forEach(s => {
    if (s.group == null || s.group === '') return;
    const g = groups.get(s.group) || { sum: 0, count: 0 };
    g.sum += totals.get(s.id); g.count++;
    groups.set(s.group, g);
  });
  const averages = [...groups].map(([group, g]) => [group, Math.sign(g.sum) * Math.round(Math.abs(g.sum) / g.count)]);
  const best = Math.max(...averages.map(x => x[1]));
  const leaders = averages.filter(x => x[1] === best).map(x => x[0]).sort();

  const net = visible.reduce((sum, e) => sum + (Number(e.points) || 0), 0);
  const values = [
    (net > 0 ? '+' : '') + net,
    String(visible.filter(e => Number(e.points) < 0).length),
    leaders.length && leaders.length < averages.length ? 'Tổ ' + leaders.join(', ') : '—',
  ];
  values.forEach((value, i) => {
    QUICK_STATS[i].value = value;
    QUICK_STATS[i].note = 'Tuần ' + week;
    document.querySelectorAll(`[data-quick-stat="${i}"]`).forEach(el => { el.textContent = value; });
  });
}

let _quickStatsAt = 0;
async function refreshQuickStats() {
  const gasUrl = window.A3K64_CONFIG?.gasUrl;
  if (!gasUrl || Date.now() - _quickStatsAt < 30000) return;
  _quickStatsAt = Date.now();
  try {
    const url = new URL(gasUrl);
    url.searchParams.set('action', 'getScoreboard');
    const res = await fetch(url.toString(), { cache: 'no-cache' });
    if (!res.ok) return;
    const json = await res.json();
    if (json?.ok !== false) applyQuickStats(json?.data ?? json);
  } catch (_) {}
}
// preload.js tải bảng điểm ngay sau khi vào app — dùng luôn, khỏi gọi mạng thêm lần nữa.
window.addEventListener('a3k64-scoreboard-data', e => { _quickStatsAt = Date.now(); applyQuickStats(e.detail); });

/* ---------- State ---------- */
let user        = null;   // set by initDesktop()
let windows     = [];     // { key, x, y, z, minimized, maximized }
let focusedKey  = null;
let pinnedApps  = [];
let startOpen   = false;
let searchOpen  = false;
let taskAppMenu = null;   // { x, y, appKey } | null
let zCounter    = 20;
let accent      = '#2563eb';
let resolvedTheme = 'dark';
let taskbarSettings = {
  searchMode: 'box', taskView: true, widgets: false,
  resume: true, alignment: 'center', autoHide: false, badges: true,
};
let clockInterval = null;

/* ══ Notification Center ══ */
let notifPanelOpen = false;
let notifList      = [];

function notifAdd(title, body) {
  const now  = new Date();
  const time = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  notifList = [{ id:'n'+Date.now(), title:String(title||''), body:String(body||''), time, read:false }, ...notifList].slice(0, 50);
  _notifPatchBell();
  _notifPatchPanel();
}
function notifClearAll() { notifList = []; _notifPatchBell(); _notifPatchPanel(); }
function notifMarkAllRead() { notifList.forEach(function(n){n.read=true;}); _notifPatchBell(); }
function toggleNotifPanel() {
  notifPanelOpen = !notifPanelOpen;
  if (notifPanelOpen && typeof calOpen !== 'undefined' && calOpen) _calClose();
  if (notifPanelOpen) notifMarkAllRead();
  _notifPatchBell();
  _notifPatchPanel();
}
function _notifUnread() { return notifList.filter(function(n){return !n.read;}).length; }
function _notifBellSVG() {
  return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
}
function _escH(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function _notifPatchBell() {
  var bell = document.getElementById('notif-bell-btn');
  if (!bell) return;
  var cnt = _notifUnread();
  bell.innerHTML = _notifBellSVG() + (cnt > 0 ? '<span class="notif-badge">' + (cnt > 9 ? '9+' : cnt) + '</span>' : '');
  bell.classList.toggle('has-unread', cnt > 0);
  bell.classList.toggle('panel-open', notifPanelOpen);
}
function _notifPatchPanel() {
  var panel = document.getElementById('notif-panel');
  if (!notifPanelOpen) { if (panel) panel.remove(); return; }
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'notif-panel';
    var root = document.getElementById('desktop-root');
    if (root) root.appendChild(panel);
    setTimeout(function() {
      document.addEventListener('click', function _close(e) {
        var p = document.getElementById('notif-panel');
        var b = document.getElementById('notif-bell-btn');
        if ((!p || !p.contains(e.target)) && (!b || !b.contains(e.target))) {
          notifPanelOpen = false;
          notifMarkAllRead();
          _notifPatchBell();
          if (p) p.remove();
          document.removeEventListener('click', _close);
        }
      });
    }, 0);
  }
  var items = notifList;
  panel.innerHTML =
    '<div class="np-header">' +
      '<span class="np-title">Thông báo</span>' +
      (items.length ? '<button class="np-clear-all" onclick="notifClearAll()">Xoá tất cả</button>' : '') +
    '</div>' +
    '<div class="np-body">' +
      (items.length === 0
        ? '<div class="np-empty"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:.3"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span>Không có thông báo</span></div>'
        : items.map(function(n) {
            return '<div class="np-item' + (n.read ? '' : ' unread') + '">' +
              '<div class="np-item-header">' +
                '<strong class="np-item-app">' + _escH(n.title) + '</strong>' +
                '<span class="np-item-time">' + _escH(n.time) + '</span>' +
              '</div>' +
              '<p class="np-item-body">' + _escH(n.body) + '</p>' +
            '</div>';
          }).join('')) +
    '</div>';
}

/* ══ Lịch (bấm vào ngày giờ trên taskbar) — giống khay lịch Windows 11 ══ */
let calOpen = false;
let calView = null;      // { y, m } tháng đang xem (m: 0–11)
let calSel  = null;      // Date đang chọn
const CAL_DOW = ['T2','T3','T4','T5','T6','T7','CN'];
const CAL_WEEKDAY = ['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
function _calSame(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function toggleCalPanel() {
  calOpen = !calOpen;
  if (calOpen) {
    const now = new Date();
    calView = { y: now.getFullYear(), m: now.getMonth() }; calSel = now;
    notifPanelOpen = false; _notifPatchBell(); _notifPatchPanel();
    startOpen = false; searchOpen = false; if (typeof _patchOverlays === 'function') _patchOverlays();
  }
  _calPatchPanel();
}
function calNav(delta, e) {
  if (e) e.stopPropagation();
  if (!calView) return;
  let m = calView.m + delta, y = calView.y;
  while (m < 0) { m += 12; y--; } while (m > 11) { m -= 12; y++; }
  calView = { y, m };
  _calPatchPanel(delta);
}
function calToday(e) {
  if (e) e.stopPropagation();
  const now = new Date(); calView = { y: now.getFullYear(), m: now.getMonth() }; calSel = now; _calPatchPanel();
}
function calPick(ts, e) {
  if (e) e.stopPropagation();
  calSel = new Date(ts);
  if (calSel.getMonth() !== calView.m) calView = { y: calSel.getFullYear(), m: calSel.getMonth() };
  _calPatchPanel();
}
function _calClose() {
  calOpen = false;
  const p = document.getElementById('cal-panel'); if (p) p.remove();
  const w = document.querySelector('.task-clock-wrap'); if (w) w.classList.remove('panel-open');
}
function _calPatchPanel(dir) {
  let panel = document.getElementById('cal-panel');
  const wrap = document.querySelector('.task-clock-wrap');
  if (wrap) wrap.classList.toggle('panel-open', calOpen);
  if (!calOpen) { if (panel) panel.remove(); return; }
  if (!calView) { const n = new Date(); calView = { y: n.getFullYear(), m: n.getMonth() }; calSel = n; }
  if (!panel) {
    panel = document.createElement('div'); panel.id = 'cal-panel';
    panel.addEventListener('wheel', function(ev) { ev.preventDefault(); calNav(ev.deltaY > 0 ? 1 : -1); }, { passive: false });
    const root = document.getElementById('desktop-root'); if (root) root.appendChild(panel);
    setTimeout(function() {
      document.addEventListener('click', function _close(e) {
        const p = document.getElementById('cal-panel'), w = document.querySelector('.task-clock-wrap');
        if (!calOpen) { document.removeEventListener('click', _close); return; }
        if ((!p || !p.contains(e.target)) && (!w || !w.contains(e.target))) { _calClose(); document.removeEventListener('click', _close); }
      });
    }, 0);
  }
  const today = new Date(), first = new Date(calView.y, calView.m, 1);
  const lead = (first.getDay() + 6) % 7;                 // số ô của tháng trước (tuần bắt đầu từ Thứ Hai)
  const start = new Date(calView.y, calView.m, 1 - lead);
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const cls = ['cal-day', d.getMonth() !== calView.m ? 'out' : '', _calSame(d, today) ? 'today' : '', calSel && _calSame(d, calSel) ? 'sel' : '', (d.getDay() === 0) ? 'sun' : ''].filter(Boolean).join(' ');
    cells += '<button type="button" class="' + cls + '" onclick="calPick(' + d.getTime() + ', event)">' + d.getDate() + '</button>';
  }
  const sel = calSel || today;
  panel.innerHTML =
    '<div class="cal-head">' +
      '<div class="cal-time" id="cal-time">' + today.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</div>' +
      '<div class="cal-date">' + CAL_WEEKDAY[sel.getDay()] + ', ' + sel.getDate() + ' tháng ' + (sel.getMonth() + 1) + ', ' + sel.getFullYear() + '</div>' +
    '</div>' +
    '<div class="cal-bar">' +
      '<strong>Tháng ' + (calView.m + 1) + ', ' + calView.y + '</strong>' +
      '<span class="cal-nav">' +
        '<button type="button" onclick="calToday(event)" class="cal-today-btn" title="Về hôm nay">Hôm nay</button>' +
        '<button type="button" onclick="calNav(-1, event)" aria-label="Tháng trước"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>' +
        '<button type="button" onclick="calNav(1, event)" aria-label="Tháng sau"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>' +
      '</span>' +
    '</div>' +
    '<div class="cal-dow">' + CAL_DOW.map(function(d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
    '<div class="cal-grid' + (dir ? (dir > 0 ? ' slide-up' : ' slide-down') : '') + '">' + cells + '</div>';
}
setInterval(function() { const t = document.getElementById('cal-time'); if (t) t.textContent = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }, 1000);
window.addEventListener('keydown', function(e) { if (e.key === 'Escape' && calOpen) _calClose(); });

/* Notification bridge: nhận postMessage từ iframe (scoreboard, seating...) */
window.addEventListener('message', function(e) {
  if (e.origin !== window.location.origin) return; // chỉ nhận từ iframe cùng-origin
  if (!e.data || e.data.type !== 'a3k64-notif') return;
  notifAdd(e.data.title || 'Thông báo', e.data.body || '');
});


/* ---------- Task View state ---------- */
let taskViewOpen  = false;   // full overlay open
let taskViewPeek  = false;   // mini hover-peek open
let taskViewPeekTimer = null;
let taskViewPeekCloseTimer = null; // grace-period timer before the peek actually closes
let taskViewDesktops = [];   // [{ id, name, thumb }]
let taskViewActiveId = 'desk-1';

function _tvInit() {
  if (taskViewDesktops.length) return;
  taskViewDesktops = [{ id: 'desk-1', name: 'Desktop 1' }];
  taskViewActiveId = 'desk-1';
}

/* ---------- Helpers ---------- */
function getApp(key) { return APPS.find(a => a.key === key) || APPS[0]; }

function getInitials(name) {
  if (!name) return 'A3';
  const parts = name.trim().split(/\s+/).slice(-2);
  return parts.map(p => p[0]?.toUpperCase()).join('') || 'A3';
}

function canOpen(app) {
  if (!app.roles?.length) return true;
  return app.roles.includes(String(user?.role || 'hoc_sinh'));
}

function normalizeColor(val) {
  if (!val) return null;
  const raw = val.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  return ACCENT_COLORS[raw.toLowerCase()] || null;
}

function readAccent() {
  const keys = ['desktop-accent','desktop-accent-color','accent-color','accent','login-accent','a3k64-accent'];
  for (const k of keys) {
    const c = normalizeColor(localStorage.getItem(k));
    if (c) return c;
  }
  return ACCENT_COLORS.blue;
}

function readTheme() {
  // Đọc theo đúng thứ tự ưu tiên mà settings-window.html thực sự ghi vào
  // (desktop-theme là key "mới nhất"/đáng tin nhất). Trước đây hàm này chỉ
  // đọc 'a3k64-theme' rồi mới tới 'login-theme' — nếu 'a3k64-theme' còn
  // giá trị cũ (vd. 'dark' từ trước), nó sẽ CHE mất lựa chọn mới người
  // dùng vừa đổi ở Cài đặt (được ghi vào 'desktop-theme'/'theme-mode'),
  // khiến bấm "Sáng" không có tác dụng trên toàn hệ thống.
  const raw = localStorage.getItem('desktop-theme')
    || localStorage.getItem('login-theme')
    || localStorage.getItem('theme-mode')
    || localStorage.getItem('a3k64-theme')
    || 'dark';
  const map = { light:'light', sang:'light', sáng:'light', dark:'dark', toi:'dark', tối:'dark', auto:'auto' };
  const mode = map[raw.toLowerCase()] || 'dark';
  if (mode === 'auto') return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  return mode;
}

function readTaskbarSettings() {
  try { return { ...taskbarSettings, ...JSON.parse(localStorage.getItem('taskbar-settings') || '{}') }; }
  catch { return taskbarSettings; }
}

function readPinned() {
  try { return JSON.parse(localStorage.getItem('pinned-apps') || '[]').filter(k => k !== 'games'); } catch { return []; }   // bỏ app Games đã xoá khỏi dữ liệu đã ghim
}

function savePinned() { localStorage.setItem('pinned-apps', JSON.stringify(pinnedApps)); }

/* ---------- Render helpers ---------- */
function computeAccentVars(hexColor) {
  let hex = normalizeColor(hexColor) || ACCENT_COLORS.blue;
  if (hex.length === 4) {
    hex = '#' + [...hex.slice(1)].map(ch => ch + ch).join('');
  }
  hex = hex.toLowerCase();

  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const rgb = channels.join(', ');
  const hover = '#' + channels.map(channel =>
    Math.round(channel * 0.88).toString(16).padStart(2, '0')
  ).join('');

  const linear = channels.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];

  // Chọn màu chữ có tỷ lệ tương phản cao hơn theo WCAG.
  const darkLuminance = 0.008568125618069307; // relative luminance của #0f172a
  const darkRatio = (luminance + 0.05) / (darkLuminance + 0.05);
  const whiteRatio = 1.05 / (luminance + 0.05);

  return {
    accent: hex,
    rgb,
    hover,
    soft: `rgba(${rgb}, 0.14)`,
    border: `rgba(${rgb}, 0.45)`,
    contrast: darkRatio >= whiteRatio ? '#0f172a' : '#ffffff',
  };
}

function broadcastAccentSync() {
  const vars = computeAccentVars(accent);
  const payload = { type: 'a3-accent-sync', ...vars, theme: resolvedTheme };
  document.querySelectorAll('iframe.win-embed-frame').forEach(frame => {
    try {
      if (frame && frame.contentWindow && frame.contentWindow !== window) {
        frame.contentWindow.postMessage(payload, '*');
      }
    } catch {}
  });
}

function applyAccentVars() {
  const vars = computeAccentVars(accent);
  const properties = {
    '--desktop-accent': vars.accent,
    '--a3-accent': vars.accent,
    '--a3-accent-rgb': vars.rgb,
    '--a3-accent-hover': vars.hover,
    '--a3-accent-soft': vars.soft,
    '--a3-accent-border': vars.border,
    '--a3-accent-contrast': vars.contrast,
  };
  const root = document.getElementById('desktop-root');
  [document.documentElement, root].filter(Boolean).forEach(element => {
    Object.entries(properties).forEach(([name, value]) => {
      element.style.setProperty(name, value);
    });
  });
  try { window.A3Premium?.apply(); } catch {} // nền cao cấp (gói premium_ui)
  broadcastAccentSync();
}

function applyThemeClass() {
  const root = document.getElementById('desktop-root');
  if (!root) return;
  root.className = root.className.replace(/theme-\w+/g, '').trim();
  root.classList.add(`theme-${resolvedTheme}`);
  // Propagate theme vào tất cả iframe con (scoreboard, settings, seating...)
  // để chúng sync data-theme mà không cần reload
  document.querySelectorAll('iframe.win-embed-frame').forEach(frame => {
    try {
      frame.contentWindow?.postMessage({ type: 'a3k64-theme-change', theme: resolvedTheme }, '*');
    } catch {}
  });
}

let _isApplyingDesktopPrefs = false;
let _lastAppliedDesktopPrefsSig = '';

function applyAllPersonalization(p) {
  if (_isApplyingDesktopPrefs) return;
  const sig = JSON.stringify(p || {}) + '|' + readAccent() + '|' + readTheme();
  if (sig === _lastAppliedDesktopPrefsSig) return;
  _isApplyingDesktopPrefs = true;
  try {
    _lastAppliedDesktopPrefsSig = sig;
    resolvedTheme = readTheme();
    const root = document.getElementById('desktop-root');
    if (root) {
      root.className = root.className.replace(/theme-\w+/g, '').trim();
      root.classList.add(`theme-${resolvedTheme}`);
    }
    if (document.documentElement) {
      document.documentElement.setAttribute('data-theme', resolvedTheme);
    }

    accent = readAccent();
    applyAccentVars();

    const trans = localStorage.getItem('desktop-transparency') || 'on';
    if (root) root.classList.toggle('transparency-off', trans === 'off');
    if (document.documentElement) document.documentElement.setAttribute('data-transparency', trans);

    const atb = localStorage.getItem('accent-taskbar') || 'off';
    if (root) root.classList.toggle('accent-taskbar-on', atb === 'on');
    if (document.documentElement) document.documentElement.setAttribute('data-accent-taskbar', atb);

    const ab = localStorage.getItem('accent-borders') || 'off';
    if (root) root.classList.toggle('accent-borders-on', ab === 'on');
    if (document.documentElement) document.documentElement.setAttribute('data-accent-borders', ab);

    taskbarSettings = readTaskbarSettings();
    if (typeof renderTaskbar === 'function') renderTaskbar();

    applyThemeClass();
  } finally {
    _isApplyingDesktopPrefs = false;
  }
}

window.addEventListener('a3-prefs-synced', (ev) => {
  applyAllPersonalization(ev.detail?.personalization);
});

if (typeof BroadcastChannel !== 'undefined') {
  try {
    const _authChan = new BroadcastChannel('a3k64-auth');
    _authChan.addEventListener('message', (ev) => {
      if (ev.data?.type === 'personalization') {
        applyAllPersonalization(ev.data.personalization);
      }
    });
  } catch (_) {}
}
/* ---------- Clock ---------- */
function startClock() {
  const el = document.getElementById('clock-time');
  const ed = document.getElementById('clock-date');
  function tick() {
    const now = new Date();
    if (el) el.textContent = now.toLocaleTimeString('vi-VN', { hour:'2-digit', minute:'2-digit' });
    if (ed) ed.textContent = now.toLocaleDateString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric' });
  }
  tick();
  clockInterval = setInterval(tick, 1000);
}

/* ---------- Toast ---------- */
function showToast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.getElementById('desktop-root').appendChild(t); }
  t.textContent = msg;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.remove(), 2600);
}

/* ---------- Desktop icons coverage detection ---------- */
function updateIconsCovered() {
  const icons = document.querySelector('.desktop-icons');
  if (!icons) return;
  const iconRect = icons.getBoundingClientRect();
  const openWins = [...document.querySelectorAll('.win-window:not(.minimized):not(.minimizing):not(.closing)')];
  const covered  = openWins.some(win => {
    const r = win.getBoundingClientRect();
    return !(r.right < iconRect.left || r.left > iconRect.right || r.bottom < iconRect.top || r.top > iconRect.bottom);
  });
  icons.classList.toggle('covered', covered);
}

/* ---------- Hiệu ứng cửa sổ kiểu Windows 11 (Fluent Motion) ----------
   Mở: phóng ra từ phía taskbar • Đóng: thu nhẹ + mờ • Thu nhỏ: bay xuống icon trên taskbar
   Mở lại từ taskbar: bay ngược lên • Phóng to / khôi phục / Snap: co giãn mượt.
   Mặc định BẬT cho cả hệ thống. Tự tắt khi hệ điều hành bật "giảm chuyển động";
   muốn tắt tay: localStorage.setItem('a3k64-win-anim','0'). CSS tương ứng nằm cuối khối .win-window trong desktop.css. */
function winMotionOn() {
  try { if (localStorage.getItem('a3k64-win-anim') === '0') return false; } catch {}
  return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
// Véc-tơ (đơn vị nội bộ, đã chia display-scale) từ tâm cửa sổ tới tâm icon của app trên taskbar.
function winTaskbarVec(key, el) {
  const keep = el.style.animation;
  el.style.animation = 'none';                       // đo vị trí thật, không dính hiệu ứng đang chạy
  const r = el.getBoundingClientRect();
  el.style.animation = keep;
  const btn = document.querySelector('.taskbar .task-icon[data-appkey="' + key + '"]');
  const b = btn ? btn.getBoundingClientRect() : null;
  const tx = b ? b.left + b.width / 2 : window.innerWidth / 2;
  const ty = b ? b.top + b.height / 2 : window.innerHeight;
  const ratio = (readDisplayScale() / 100) || 1;
  return { dx: (tx - (r.left + r.width / 2)) / ratio, dy: (ty - (r.top + r.height / 2)) / ratio };
}
// Bật transition left/top/width/height cho đúng lần đổi này (kéo/resize tay thì KHÔNG bật để khỏi trễ theo chuột).
function winAnimate(key) {
  if (!winMotionOn()) return;
  const el = document.getElementById('win-' + key); if (!el) return;
  el.classList.add('win-anim');
  clearTimeout(el._animT);
  el._animT = setTimeout(() => el.classList.remove('win-anim'), 520);
  clearTimeout(el._iconT);
  el._iconT = setTimeout(updateIconsCovered, 420);   // cửa sổ co giãn xong -> hiện/ẩn lại icon desktop cho đúng
}
// Hiệu ứng mở (windowOpen) chỉ được chạy ĐÚNG 1 LẦN. Khi class .restoring/.minimizing gỡ ra, thuộc tính animation
// quay về windowOpen và trình duyệt chạy lại từ đầu -> cửa sổ chớp tắt rồi "mở lại" trông như app bị reload.
// Đánh dấu .opened để CSS tắt hẳn animation nền sau khi đã mở xong.
document.addEventListener('animationend', e => {
  if (e.animationName === 'windowOpen' && e.target.classList && e.target.classList.contains('win-window')) e.target.classList.add('opened');
});
// Thu nhỏ xuống / khôi phục từ taskbar. Gọi từ renderWindows cho mọi đường (nút, taskbar, Task View…).
function applyMinimizeState(el, win) {
  const isMin = el.classList.contains('minimized');
  const animOn = winMotionOn();
  if (win.minimized) {
    if (isMin || el.classList.contains('minimizing')) return;
    if (!animOn) { el.classList.add('minimized'); return; }
    const v = winTaskbarVec(win.key, el);
    el.style.setProperty('--mx', v.dx.toFixed(1) + 'px'); el.style.setProperty('--my', v.dy.toFixed(1) + 'px');
    el.classList.remove('restoring');
    el.classList.add('opened', 'minimizing');
    const tok = el._minTok = {};
    const done = () => {
      if (el._minTok !== tok || !el.classList.contains('minimizing')) return;
      el.classList.remove('minimizing'); el.classList.add('minimized');
      updateIconsCovered();   // thu nhỏ xong -> hiện lại icon desktop
    };
    el.addEventListener('animationend', function h(e) { if (e.target !== el) return; el.removeEventListener('animationend', h); done(); });
    setTimeout(done, 300);
    return;
  }
  el._minTok = null;
  if (el.classList.contains('minimizing')) { el.classList.remove('minimizing'); return; }   // bấm mở lại giữa chừng: dừng thu nhỏ
  if (!isMin) return;
  el.classList.remove('minimized');
  if (!animOn) return;
  const v = winTaskbarVec(win.key, el);
  el.style.setProperty('--mx', v.dx.toFixed(1) + 'px'); el.style.setProperty('--my', v.dy.toFixed(1) + 'px');
  el.classList.add('opened', 'restoring');
  const off = () => el.classList.remove('restoring');
  el.addEventListener('animationend', function h(e) { if (e.target !== el) return; el.removeEventListener('animationend', h); off(); });
  setTimeout(off, 450);
}

/* ---------- Window management ---------- */
function bringToFront(key, restore = true) {
  zCounter++;
  if (restore) {
    try {
      const _f = document.querySelector('#win-' + key + ' iframe');
      if (_f && _f.contentWindow) _f.contentWindow.postMessage({ type: 'win_state', minimized: false }, '*');
    } catch (_) {}
  }
  windows = windows.map(w => w.key === key
    ? { ...w, minimized: restore ? false : w.minimized, z: zCounter }
    : w);
  focusedKey = key;

  // Click để focus 1 cửa sổ ĐÃ mở trước đây phải đóng Start Menu/Search/menu
  // ngữ cảnh còn sót lại, giống hệt hành vi khi mở app mới qua openApp().
  let overlayChanged = false;
  if (startOpen) { startOpen = false; overlayChanged = true; }
  if (searchOpen) { searchOpen = false; overlayChanged = true; }
  if (taskAppMenu) { taskAppMenu = null; overlayChanged = true; }
  if (overlayChanged) {
    document.querySelectorAll('.start-menu, .search-panel, .task-app-menu').forEach(el => el.remove());
  }

  renderWindows();
  updateTaskbarActiveState();
  updateIconsCovered();
}

function openApp(app, e) {
  if (e) e.preventDefault();
  if (app.key === 'quickScore') {
    // Chuyển hướng thông minh tới Bảng điểm
    showToast('Đang mở Bảng điểm để chấm thi đua…');
    return openApp(getApp('dashboard'), e);
  }
  if (app.key === 'ranking') {
    // Chuyển hướng thông minh tới Tổng kết
    showToast('Đang mở Bảng tổng kết & xếp hạng…');
    return openApp(getApp('summary'), e);
  }
  if (!canOpen(app)) { showToast('Mục này chỉ dành cho ' + (app.roles || []).join(', ') + '.'); return; }
  startOpen = false; searchOpen = false; taskAppMenu = null;
  // Dọn sạch overlay ngay trong DOM (không chỉ dựa vào cờ startOpen/searchOpen),
  // để tránh trường hợp Start Menu / Search Panel còn sót lại đè lên cửa sổ vừa mở.
  document.querySelectorAll('.start-menu, .search-panel, .task-app-menu').forEach(el => el.remove());
  zCounter++;
  const exists = windows.find(w => w.key === app.key);
  if (exists) {
    windows = windows.map(w => w.key === app.key ? { ...w, minimized: false, z: zCounter } : w);
  } else {
    const offset = Math.min(windows.length * 28, 110);
    windows.push({ key: app.key, x: offset, y: offset, z: zCounter, minimized: false, maximized: false });
  }
  focusedKey = app.key;
  history.pushState({}, '', '#' + app.key);

  // Targeted updates — no full re-render
  _patchOverlays();          // close start menu / search / context menu
  renderWindows();           // add the new window to DOM
  renderTaskbar();           // thêm icon app mới vào taskbar
  updateIconsCovered();

  // Hide empty-note when first window opens
  const note = document.querySelector('.win-empty-note');
  if (note) note.style.display = 'none';
}

function closeWindow(key) {
  const _el = document.getElementById('win-' + key);
  try {
    const frame = _el ? _el.querySelector('iframe') : null;
    if (frame?.contentWindow?.a3k64SeatingConfirmClose?.() === false) return;
  } catch (_) {}
  // Hiệu ứng đóng: giữ phần tử DOM thêm ~0.16s cho nó thu nhỏ + mờ rồi mới gỡ (renderWindows bỏ qua phần tử đang .closing)
  if (_el && winMotionOn() && !_el.classList.contains('minimized') && !_el.classList.contains('closing')) {
    _el.id = 'win-' + key + '--closing';              // nhả id: mở lại đúng app này ngay lập tức vẫn tạo cửa sổ mới bình thường
    _el.classList.remove('focused', 'minimizing', 'restoring');
    _el.classList.add('closing');
    const kill = () => _el.remove();
    _el.addEventListener('animationend', e => { if (e.target === _el) kill(); });
    setTimeout(kill, 360);
  }
  windows = windows.filter(w => w.key !== key);
  if (focusedKey === key) {
    const next = windows.filter(w => !w.minimized).sort((a,b) => b.z - a.z)[0] || null;
    focusedKey = next?.key || null;
    history.pushState({}, '', next ? '#' + next.key : '#desktop');
  }
  taskAppMenu = null;
  renderWindows();
  renderTaskbar();           // xoá icon app đã đóng khỏi taskbar
  updateIconsCovered();
  // Show empty-note again when all windows closed
  if (windows.length === 0) {
    const note = document.querySelector('.win-empty-note');
    if (note) note.style.display = '';
  }
}

function minimizeWindow(key) {
  try {
    const _f = document.querySelector('#win-' + key + ' iframe');
    if (_f && _f.contentWindow) _f.contentWindow.postMessage({ type: 'win_state', minimized: true }, '*');
  } catch (_) {}
  windows = windows.map(w => w.key === key ? { ...w, minimized: true } : w);
  if (focusedKey === key) {
    const next = windows.filter(w => !w.minimized).sort((a,b) => b.z - a.z)[0] || null;
    focusedKey = next?.key || null;
    history.pushState({}, '', next ? '#' + next.key : '#desktop');
  }
  renderWindows();
  updateTaskbarActiveState();
  updateIconsCovered();
}

function toggleMaximize(key) {
  winAnimate(key);
  windows = windows.map(w => w.key === key ? { ...w, maximized: !w.maximized, snapZone: null } : w);
  bringToFront(key, true);
}

/* ---------- Drag ---------- */
function getDisplayScaleRatio() {
  const n = Number(localStorage.getItem('a3k64-display-scale'));
  return (n > 0 ? n : 100) / 100;
}

// Kích thước nội bộ (trước-scale) của #desktop-root — dùng cho snap zone
// placement thay vì 100vw/100vh (viewport thật, không bị scale).
function getRootInternalSize() {
  const ratio = getDisplayScaleRatio();
  return { w: window.innerWidth / ratio, h: window.innerHeight / ratio };
}

function startDrag(e, win) {
  if (win.maximized || win.snapZone || e.button !== 0) return;
  e.preventDefault();
  bringToFront(win.key, true);
  const startX = e.clientX, startY = e.clientY;
  const startPos = { x: win.x, y: win.y };
  // Khi rê chuột đè lên vùng <iframe> (Bảng điểm/Cài đặt/Sơ đồ lớp...),
  // sự kiện mousemove bị iframe "nuốt" mất — nó thuộc document riêng của
  // iframe chứ không nổi bọt lên document cha, nên listener gắn trên
  // window ở đây ngừng nhận được sự kiện → kéo bị "đơ" cho tới khi chuột
  // ra khỏi vùng iframe. Tắt pointer-events trên mọi iframe trong lúc kéo
  // để toàn bộ chuyển động chuột luôn tới được listener này.
  document.body.classList.add('win-interacting');
  function move(mv) {
    const TASKBAR_H = 64;         // taskbar + gap at bottom
    const TITLEBAR_H = 46;        // min visible strip at top
    const MIN_VISIBLE_X = 80;     // px of window that must stay on-screen horizontally

    const winEl = document.getElementById(`win-${win.key}`);
    const winW  = winEl ? winEl.offsetWidth  : 800;
    const winH  = winEl ? winEl.offsetHeight : 600;

    // #desktop-root có thể đang bị transform:scale(ratio) (Cài đặt → Màn
    // hình → Tỷ lệ và bố cục). Toạ độ x/y của cửa sổ là toạ độ NỘI BỘ
    // (trước-scale) của root, còn e.clientX/clientY luôn là toạ độ MÀN
    // HÌNH THẬT — nếu cộng thẳng delta màn hình vào toạ độ nội bộ, cửa sổ
    // sẽ trôi nhanh/chậm hơn con trỏ chuột. Chia delta cho ratio để quy
    // đổi về đúng không gian toạ độ nội bộ của root.
    const ratio = getDisplayScaleRatio();
    const rawX = startPos.x + (mv.clientX - startX) / ratio;
    const rawY = startPos.y + (mv.clientY - startY) / ratio;

    // Biên giới hạn cũng phải quy đổi: window.innerWidth/innerHeight là
    // kích thước màn hình thật, còn winW/winH (offsetWidth/offsetHeight)
    // đã được trình duyệt tính theo hệ toạ độ nội bộ (trước-scale) —
    // nên chia đôi bên viewport cho ratio để so cùng đơn vị với winW/winH.
    const vw = window.innerWidth  / ratio;
    const vh = window.innerHeight / ratio;
    const clampedX = Math.max(-(winW - MIN_VISIBLE_X), Math.min(rawX, vw - MIN_VISIBLE_X));
    const clampedY = Math.max(-TITLEBAR_H + 8,          Math.min(rawY, vh - TASKBAR_H - TITLEBAR_H));

    windows = windows.map(w => w.key === win.key
      ? { ...w, x: clampedX, y: clampedY }
      : w);
    renderWindows(); // fast update only windows layer
    updateIconsCovered();
  }
  function up() {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    document.body.classList.remove('win-interacting');
  }
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
}

/* ---------- Resize ---------- */
function startResize(e, key, dir) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  // Resizing means leaving Snap placement — switch back to the normal
  // floating width/height system so the drag actually has an effect.
  windows = windows.map(w => w.key === key ? { ...w, snapZone: null } : w);

  bringToFront(key, true);

  const MIN_W = 360, MIN_H = 260;
  const winEl = document.getElementById(`win-${key}`);
  if (!winEl) return;

  const startX = e.clientX, startY = e.clientY;
  const startW = winEl.offsetWidth, startH = winEl.offsetHeight;
  // Tương tự startDrag(): tắt pointer-events trên iframe trong lúc resize
  // để chuột đè lên iframe (vùng chiếm gần hết thân cửa sổ) không làm mất
  // sự kiện mousemove và khiến việc kéo dãn bị đơ giữa chừng.
  document.body.classList.add('win-interacting');

  function move(mv) {
    const ratio = getDisplayScaleRatio();
    const dX = (mv.clientX - startX) / ratio;
    const dY = (mv.clientY - startY) / ratio;
    let newW = startW, newH = startH;
    if (dir === 'e'  || dir === 'se') newW = Math.max(MIN_W, startW + dX);
    if (dir === 's'  || dir === 'se') newH = Math.max(MIN_H, startH + dY);
    winEl.style.width  = newW + 'px';
    winEl.style.height = newH + 'px';
    updateIconsCovered();
  }
  function up() {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    document.body.style.cursor = '';
    document.body.classList.remove('win-interacting');
    // Persist final size into state so renderWindows() keeps it
    const el = document.getElementById(`win-${key}`);
    if (el) {
      windows = windows.map(w => w.key === key
        ? { ...w, w: el.offsetWidth, h: el.offsetHeight }
        : w);
    }
  }
  document.body.style.cursor =
    dir === 's' ? 's-resize' : dir === 'e' ? 'e-resize' : 'se-resize';
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
}

/* ---------- Taskbar items ---------- */
function taskbarItems() {
  return [...new Set([...pinnedApps, ...windows.map(w => w.key)])];
}

/* ---------- Targeted taskbar active-state patch ---------- */
function updateTaskbarActiveState() {
  const taskbar = document.querySelector('.taskbar');
  if (!taskbar) return;
  taskbar.querySelectorAll('.task-icon[data-appkey]').forEach(btn => {
    const key      = btn.dataset.appkey;
    const winState = windows.find(w => w.key === key);
    const isOpen   = !!winState;
    const isFocused = focusedKey === key && !winState?.minimized;
    btn.classList.toggle('active',      isFocused);
    btn.classList.toggle('running-app', isOpen);
    btn.classList.toggle('show-badge',  taskbarSettings.badges && isOpen);
  });
}

function renderTaskbar() {
  const root = document.getElementById('desktop-root');
  if (!root) return;
  let tb = root.querySelector('.taskbar');
  if (!tb) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = buildTaskbar();
  tb.replaceWith(tmp.firstElementChild);
  startClock(); // re-attach clock to new taskbar DOM nodes
}

function togglePin(appKey) {
  if (pinnedApps.includes(appKey)) pinnedApps = pinnedApps.filter(k => k !== appKey);
  else pinnedApps.push(appKey);
  savePinned(); taskAppMenu = null;
  renderTaskbar();
  _patchOverlays(); // close context menu
}

function handleTaskbarClick(appKey) {
  const win = windows.find(w => w.key === appKey);
  if (win) { bringToFront(appKey, true); history.pushState({}, '', '#' + appKey); return; }
  openApp(getApp(appKey));
}

/* ---------- Focus mode ---------- */
let focusMode = false;
function toggleFocusMode() {
  startOpen = false; searchOpen = false; taskAppMenu = null;
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}
document.addEventListener('fullscreenchange', () => {
  focusMode = !!document.fullscreenElement;
  // KHÔNG gọi render() — sẽ rebuild root.innerHTML, phá huỷ toàn bộ
  // iframe đang mở và khiến chúng reload từ đầu mỗi khi bật/tắt fullscreen.
  // Chỉ patch đúng button toggle trên taskbar (text ON/OFF + class .on)
  // và cập nhật --root-w/h cho đúng với kích thước fullscreen mới.
  const btn = document.querySelector('.task-focus-switch');
  if (btn) {
    btn.classList.toggle('on', focusMode);
    const knob = btn.querySelector('.task-focus-text');
    if (knob) knob.textContent = focusMode ? 'ON' : 'OFF';
  }
  // Fullscreen thay đổi innerWidth/innerHeight — cần tính lại scale/root vars
  applyDisplayScale();
});

/* ---------- Build HTML ---------- */
function buildDesktopIcons() {
  return SHORTCUTS.map(key => {
    const app = getApp(key);
    const locked = !canOpen(app);
    return `
      <button class="desktop-shortcut${desktopSel.has(app.key) ? ' is-selected' : ''}" title="${locked ? 'Bạn chưa có quyền xem mục này' : app.title + ' – bấm đúp để mở'}"
        data-app="${app.key}" ondblclick="openApp(getApp('${app.key}'), event)">
        <div class="desktop-shortcut-icon">${locked ? icon('lock') : icon(app.icon)}</div>
        <span>${app.title}</span>
      </button>`;
  }).join('');
}

function buildWindowContent(app) {
  // "Bảng điểm A3" mở app Scoreboard thật (HTML/CSS/JS thuần), nhúng qua iframe
  // cùng-origin để cô lập vòng render riêng của nó khỏi vòng render của desktop.
  if (app.key === 'dashboard') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/scoreboard/scoreboard-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  if (app.key === 'settings') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/settings/settings-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // "Sơ đồ lớp" mở app Seating thật (HTML/CSS/JS thuần), nhúng qua iframe
  // cùng-origin, cùng quy ước với dashboard/settings ở trên.
  if (app.key === 'students') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/seating/seating-window.html?v=20270101-audited" title="${app.title}"></iframe>
      </div>`;
  }

  // "Trực nhật" mở app Duty thật (HTML/CSS/JS thuần), nhúng qua iframe
  // cùng-origin, cùng quy ước với dashboard/settings/students ở trên.
  if (app.key === 'duty') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/duty/duty-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // "Quản trị" (GVCN, lớp trưởng, bí thư) — iframe cùng-origin; server vẫn kiểm role + bảng quyền PERMS ở mọi action admin*.
  if (app.key === 'admin') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/admin/admin-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // "Aris" — trợ lý AI (chat hỏi đáp, streaming), nhúng qua iframe cùng-origin.
  if (app.key === 'chat') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/chat/chat-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // "Tổng kết" mở app Summary (điểm TB / xếp loại / hạnh kiểm tuần a→b), nhúng qua iframe cùng-origin.
  if (app.key === 'summary') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/summary/summary-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // "Profile" mở app Profile thật (HTML/CSS/JS thuần), nhúng qua iframe
  // cùng-origin, cùng quy ước với dashboard/settings/students ở trên.
  if (app.key === 'profile') {
    return `
      <div class="win-embed">
        <iframe class="win-embed-frame" src="../modules/profile/profile-window.html" title="${app.title}"></iframe>
      </div>`;
  }

  // Generic placeholder content (replace with real app content later)
  return `
    <section class="win-content">
      <div class="content-hero">
        <div class="content-hero-top">
          <div>
            <span class="hero-chip">${icon(app.icon)} ${app.title}</span>
            <h1>12A3 – Quản lý thi đua</h1>
            <p>${app.subtitle}. Đường dẫn: <b>${app.path}</b></p>
          </div>
          <button class="hero-action">Tạo mới</button>
        </div>
      </div>
      <div class="stat-grid">
        ${QUICK_STATS.map(s => `
          <article class="stat-card">
            <div class="stat-card-head"><span>${s.label}</span>${icon(s.icon)}</div>
            <strong>${s.value}</strong>
            <span class="stat-note">${s.note}</span>
          </article>`).join('')}
      </div>
      <div class="panel-grid">
        <section class="win-panel">
          <div class="panel-header">
            <div><h2>Hoạt động gần đây</h2><span class="panel-sub">Cập nhật điểm mới nhất</span></div>
            ${icon('chevron')}
          </div>
          <div class="table-like">
            <div class="table-row"><div><strong>Phát biểu xây dựng bài</strong><span class="row-sub">Học tập · vừa xong</span></div><div class="score-pill">+5</div></div>
            <div class="table-row"><div><strong>Không đeo thẻ học sinh</strong><span class="row-sub">Nề nếp · 15 phút trước</span></div><div class="score-pill negative">-5</div></div>
            <div class="table-row"><div><strong>Kiểm tra bài cũ đạt 10</strong><span class="row-sub">Học tập · hôm nay</span></div><div class="score-pill">+10</div></div>
          </div>
        </section>
        <section class="win-panel">
          <div class="panel-header">
            <div><h2>Lịch &amp; thông báo</h2><span class="panel-sub">Nhắc việc trong tuần</span></div>
            ${icon('bell')}
          </div>
          <div class="table-like">
            <div class="table-row"><div><strong>Tổng kết thi đua tuần</strong><span class="row-sub">Thứ 7 · 17:00</span></div>${icon('calendar')}</div>
            <div class="table-row"><div><strong>Kiểm tra danh sách vi phạm</strong><span class="row-sub">Lớp trưởng / Bí thư</span></div>${icon('shield')}</div>
          </div>
        </section>
      </div>
    </section>`;
}

function buildSidebar(activeKey) {
  const avatarContent = user.photoURL
    ? `<img src="${_escH(user.photoURL)}" alt="Avatar">`
    : getInitials(user.displayName);
  return `
    <aside class="win-sidebar">
      <div class="user-card">
        <div class="avatar">${avatarContent}</div>
        <div style="min-width:0">
          <strong>${_escH(user.displayName) || 'Người dùng 12A3'}</strong>
          <span class="user-email">${_escH(user.email) || _escH(user.role) || 'Đang đăng nhập'}</span>
        </div>
      </div>
      <nav class="side-nav">
        ${APPS.map(app => {
          const locked = !canOpen(app);
          return `
            <button class="side-item ${app.key === activeKey ? 'active' : ''} ${locked ? 'locked' : ''}"
              onclick="openApp(getApp('${app.key}'), event)">
              <div class="side-item-icon">${locked ? icon('lock') : icon(app.icon)}</div>
              <div style="min-width:0">
                <strong>${app.title}</strong>
                <span class="side-subtitle">${app.subtitle}</span>
              </div>
            </button>`;
        }).join('')}
      </nav>
      <div class="side-bottom">
        <button class="logout-button" onclick="handleLogout()">
          ${icon('logout')} Đăng xuất
        </button>
      </div>
    </aside>`;
}

function buildWindowHTML(win) {
  const app = getApp(win.key);
  const isFocused = focusedKey === win.key;
  const fullWidth = ['settings','dashboard','profile','students','duty','summary','chat','admin'].includes(win.key);
  // Chỉ gắn width/height tuỳ chỉnh (từ lần resize tay trước đó) khi cửa sổ
  // KHÔNG maximize — nếu không, inline style sẽ đè lên width:100vw/height
  // của class .maximized (inline có độ ưu tiên cao hơn class) và cửa sổ
  // sẽ không bao giờ phóng to hết cỡ được.
  // Snap zone placement dùng px nội bộ (trước-scale) thay vì vw/vh (viewport
  // thật). Khi display scale ≠ 100%, vw/vh không khớp với không gian trong
  // root → window snapped bị sai vị trí và kích thước.
  const _rsz = win.snapZone ? getRootInternalSize() : null;
  const TASKBAR_TOTAL = 58; // taskbar height (48) + bottom gap (8) + border ≈ 58px nội bộ
  const sizeStyle = win.maximized
    ? ''
    : win.snapZone
      ? `;position:absolute;transform:none;min-height:0;` +
        `left:${(_rsz.w * win.snapZone.x / 100).toFixed(2)}px;` +
        `top:${((_rsz.h - TASKBAR_TOTAL) * win.snapZone.y / 100).toFixed(2)}px;` +
        `width:${(_rsz.w * win.snapZone.w / 100).toFixed(2)}px;` +
        `height:${((_rsz.h - TASKBAR_TOTAL) * win.snapZone.h / 100).toFixed(2)}px`
      : `${win.w ? `;width:${win.w}px` : ''}${win.h ? `;height:${win.h}px` : ''}`;
  return `
    <section class="win-window ${win.maximized ? 'maximized' : ''} ${win.snapZone ? 'snapped' : ''} ${win.minimized ? 'minimized' : ''} ${isFocused ? 'focused' : ''}"
      id="win-${win.key}"
      style="--win-x:${win.x}px;--win-y:${win.y}px;z-index:${win.z}${sizeStyle}"
      onmousedown="bringToFront('${win.key}', true)"
      oncontextmenu="return false">
      <header class="win-titlebar"
        onmousedown="handleTitlebarMouseDown(event, '${win.key}')"
        ondblclick="toggleMaximize('${win.key}')">
        <div class="title-left">
          <div class="title-icon">${icon(app.icon)}</div>
          <strong>${app.title}</strong>
        </div>
        <div class="window-actions" onmousedown="event.stopPropagation()">
          <button title="Thu nhỏ"     onclick="minimizeWindow('${win.key}')">${icon('minus')}</button>
          <button class="btn-maximize" title="${win.maximized ? 'Khôi phục' : 'Phóng to'}"
            onclick="toggleMaximize('${win.key}'); openSnapPopoverAt('${win.key}', this)"
            onmouseenter="scheduleSnapOpen('${win.key}', this)"
            onmouseleave="scheduleSnapClose()">${win.maximized ? icon('minimize2') : icon('maximize')}</button>
          <button class="btn-close" title="Đóng" onclick="closeWindow('${win.key}')">${icon('x')}</button>
        </div>
      </header>
      <div class="win-body ${fullWidth ? 'full-width' : ''}">
        ${fullWidth ? '' : buildSidebar(win.key)}
        ${buildWindowContent(app)}
      </div>
      <div class="resize-handle resize-s"  onmousedown="startResize(event,'${win.key}','s')"></div>
      <div class="resize-handle resize-e"  onmousedown="startResize(event,'${win.key}','e')"></div>
      <div class="resize-handle resize-se" onmousedown="startResize(event,'${win.key}','se')"></div>
    </section>`;
}

/* Mở app: cho cửa sổ phóng lên xong rồi mới nạp trang bên trong. Nạp cùng lúc thì máy khựng gần 1 giây,
   hiệu ứng 0,34s trôi qua hết trong lúc màn hình đứng yên. Trong lúc chờ hiện vòng xoay. */
function winDeferFrame(el) {
  const frame = el.querySelector('iframe.win-embed-frame');
  if (!frame || !winMotionOn()) return () => {};
  const src = frame.getAttribute('src');
  const box = frame.parentElement;
  frame.removeAttribute('src');
  box.classList.add('is-loading');
  const done = () => box.classList.remove('is-loading');
  return () => setTimeout(() => {
    frame.addEventListener('load', done, { once: true });
    setTimeout(done, 15000);
    frame.setAttribute('src', src);
  }, 360);
}

/* Hook: after a window is (re)rendered, attach iframe load guard */
function _postRenderWindowHook(winKey) {
  const frame = document.querySelector(`#win-${winKey} iframe.win-embed-frame`);
  if (frame) {
    attachIframeLoadGuard(winKey);
    broadcastAccentSync();
    applyThemeClass();
  }
}
function buildWindows() {
  return windows.map(buildWindowHTML).join('');
}

function buildTaskbar() {
  const items = taskbarItems();
  const searchMode = taskbarSettings.searchMode;
  const alignment  = taskbarSettings.alignment;
  return `
    <nav class="taskbar align-${alignment} ${taskbarSettings.autoHide ? 'auto-hide' : ''}" aria-label="Taskbar">
      <div class="task-left"></div>
      <div class="task-center">
        <button class="task-start" onclick="toggleStartMenu()" title="Start" aria-label="Start">${WIN_LOGO_SVG}</button>
        ${searchMode === 'icon'
          ? `<button class="task-icon" onclick="toggleSearchPanel()" title="Tìm kiếm">${icon('search')}</button>`
          : `<button class="task-search" onclick="toggleSearchPanel()">${icon('search')}<span>Tìm kiếm</span></button>`}
        ${taskbarSettings.taskView ? `<button class="task-icon task-view-btn" id="task-view-btn" title="Chế độ xem tác vụ"
          onmouseenter="scheduleTaskViewPeek(this)"
          onmouseleave="cancelTaskViewPeek()"
          onclick="toggleTaskView()">${icon('list')}</button>` : ''}
        ${taskbarSettings.widgets  ? `<button class="task-icon" title="Tiện ích">${icon('sparkles')}</button>` : ''}
        ${taskbarSettings.resume   ? `<button class="task-icon" title="Tiếp tục">${icon('home')}</button>` : ''}
        <span class="task-sep" aria-hidden="true"></span>
        ${items.map(key => {
          const a   = getApp(key);
          const isOpen    = windows.some(w => w.key === key);
          const winState  = windows.find(w => w.key === key);
          const isFocused = focusedKey === key && !winState?.minimized;
          const isPinned  = pinnedApps.includes(key);
          return `
            <button class="task-icon ${isFocused ? 'active' : ''} ${isOpen ? 'running-app' : ''} ${isPinned ? 'pinned-app' : ''} ${taskbarSettings.badges && isOpen ? 'show-badge' : ''}"
              data-appkey="${key}"
              title="${a.title}"
              onclick="handleTaskbarClick('${key}')"
              oncontextmenu="showTaskAppMenu(event,'${key}')">
              ${icon(a.icon)}
            </button>`;
        }).join('')}
      </div>
      <div class="task-right">
        <button class="task-focus-switch ${focusMode ? 'on' : ''}" onclick="toggleFocusMode()" title="Tập trung toàn màn hình">
          <span class="task-focus-knob"></span>
          <span class="task-focus-text">${focusMode ? 'ON' : 'OFF'}</span>
        </button>
        <div class="task-clock-wrap" onclick="toggleCalPanel()" title="Lịch">
          <span id="clock-time"></span>
          <span id="clock-date"></span>
        </div>
        <button id="notif-bell-btn" class="task-notif-bell" onclick="toggleNotifPanel()" title="Thông báo">
          ${_notifBellSVG()}${_notifUnread()>0?`<span class="notif-badge">${_notifUnread()>9?'9+':_notifUnread()}</span>`:''}
        </button>
      </div>
    </nav>`;
}

function buildStartMenu() {
  if (!startOpen) return '';
  const alignment = taskbarSettings.alignment;
  const avatarContent = user.photoURL
    ? `<img src="${_escH(user.photoURL)}" alt="Avatar">`
    : getInitials(user.displayName);
  return `
    <section class="start-menu align-${alignment}">
      <div class="start-header"><h2>Đã ghim</h2></div>
      <div class="start-app-grid">
        ${APPS.map(app => `
          <button class="start-app" onclick="openApp(getApp('${app.key}'), event)">
            <div class="start-app-icon">${canOpen(app) ? icon(app.icon) : icon('lock')}</div>
            <span>${app.title}</span>
          </button>`).join('')}
      </div>
      <div class="start-footer">
        <div class="user-card" style="padding:0;background:transparent">
          <div class="avatar" style="width:34px;height:34px;border-radius:12px">${avatarContent}</div>
          <strong>${_escH(user.displayName) || '12A3'}</strong>
        </div>
        <button class="logout-button" style="width:118px" onclick="handleLogout()">${icon('logout')} Thoát</button>
      </div>
    </section>`;
}

function buildSearchPanel() {
  if (!searchOpen) return '';
  const alignment = taskbarSettings.alignment;
  return `
    <section class="search-panel align-${alignment}">
      <div class="search-header"><h2>Tìm kiếm</h2></div>
      <div class="table-like">
        ${APPS.map(app => `
          <button class="side-item" onclick="openApp(getApp('${app.key}'), event)">
            <div class="side-item-icon">${icon(app.icon)}</div>
            <div>
              <strong>${app.title}</strong>
              <span class="side-subtitle">${app.subtitle}</span>
            </div>
          </button>`).join('')}
      </div>
    </section>`;
}

function buildTaskAppMenu() {
  if (!taskAppMenu) return '';
  const app = getApp(taskAppMenu.appKey);
  const isPinned = pinnedApps.includes(taskAppMenu.appKey);
  const isOpen   = windows.some(w => w.key === taskAppMenu.appKey);
  return `
    <div class="task-app-menu" style="left:${taskAppMenu.x}px;top:${taskAppMenu.y}px"
      onclick="event.stopPropagation()">
      <button onclick="togglePin('${app.key}')">
        <span>📌</span>${isPinned ? 'Bỏ ghim khỏi taskbar' : 'Ghim vào taskbar'}
      </button>
      ${isOpen ? `<button onclick="closeWindow('${app.key}');taskAppMenu=null;_patchOverlays()"><span>×</span>Đóng cửa sổ</button>` : ''}
    </div>`;
}

/* Lời chào + ngày, dùng cho màn hình chính của cả máy tính lẫn điện thoại */
function a3Greeting(now = new Date()) {
  const h = now.getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 13 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}
function a3TodayText(now = new Date()) {
  const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const two = n => String(n).padStart(2, '0');
  return `${days[now.getDay()]}, ${two(now.getDate())}/${two(now.getMonth() + 1)}/${now.getFullYear()}`;
}

function buildEmptyNote() {
  if (windows.length > 0) return '';
  setTimeout(refreshQuickStats, 0);   // số liệu tuần này (hàm tự giãn cách 30 giây)
  const quick = ['dashboard', 'students', 'duty', 'summary', 'chat'].map(getApp).filter(canOpen);
  return `
    <div class="win-empty-note home-hero">
      <div class="hh-date">${a3TodayText()}</div>
      <h1>${a3Greeting()}${user?.displayName ? ', ' + _escH(user.displayName) : ''}</h1>
      <div class="hh-stats">
        ${QUICK_STATS.map((s, i) => `<div class="hh-stat"><b data-quick-stat="${i}">${s.value}</b><span>${s.label}</span></div>`).join('')}
      </div>
      <div class="hh-apps">
        ${quick.map(a => `<button type="button" onclick="openApp(getApp('${a.key}'), event)">${icon(a.icon)}<span>${a.title}</span></button>`).join('')}
      </div>
      <p>Bấm đúp vào icon bên trái, hoặc mở ứng dụng từ Start menu.</p>
    </div>`;
}

/* ---------- Targeted overlay patch (avoids full re-render) ---------- */
function _patchOverlays() {
  const root = document.getElementById('desktop-root');
  if (!root) return;

  // Start menu
  let sm = root.querySelector('.start-menu');
  if (startOpen) {
    const html = buildStartMenu();
    if (!sm) {
      const div = document.createElement('div');
      div.innerHTML = html;
      root.appendChild(div.firstElementChild);
    }
    // else already present — content didn't change; skip
  } else {
    if (sm) sm.remove();
  }

  // Search panel
  let sp = root.querySelector('.search-panel');
  if (searchOpen) {
    if (!sp) {
      const div = document.createElement('div');
      div.innerHTML = buildSearchPanel();
      root.appendChild(div.firstElementChild);
    }
  } else {
    if (sp) sp.remove();
  }

  // Task-app context menu
  let tm = root.querySelector('.task-app-menu');
  if (taskAppMenu) {
    const html = buildTaskAppMenu();
    if (!tm) {
      const div = document.createElement('div');
      div.innerHTML = html;
      root.appendChild(div.firstElementChild);
    } else {
      // position may have changed
      tm.style.left = taskAppMenu.x + 'px';
      tm.style.top  = taskAppMenu.y + 'px';
    }
  } else {
    if (tm) tm.remove();
  }
}

/* ---------- Render ---------- */
function renderWindows() {
  const zone = document.getElementById('windows-zone');
  if (!zone) return;

  const wantedKeys = new Set(windows.map(w => w.key));

  // Remove DOM nodes for windows that were closed.
  Array.from(zone.children).forEach(el => {
    const key = el.id.replace(/^win-/, '');
    if (el.classList.contains('closing')) return;     // đang chạy hiệu ứng đóng, tự gỡ khi xong
    if (!wantedKeys.has(key)) el.remove();
  });

  // Create-once / patch-in-place for the rest — this is what keeps an
  // embedded iframe (ex: Scoreboard) alive across drag/focus/minimize
  // instead of getting torn down and reloaded on every update.
  windows.forEach(win => {
    let el = document.getElementById(`win-${win.key}`);
    if (!el) {
      const wrap = document.createElement('div');
      wrap.innerHTML = buildWindowHTML(win);
      el = wrap.firstElementChild;
      const loadFrame = winDeferFrame(el);
      zone.appendChild(el);
      loadFrame();
      // New window element created — attach iframe load guard
      _postRenderWindowHook(win.key);
      return; // freshly built from current state already, nothing else to patch
    }
    el.classList.toggle('maximized', !!win.maximized);
    applyMinimizeState(el, win);
    el.classList.toggle('focused', focusedKey === win.key);
    el.style.setProperty('--win-x', win.x + 'px');
    el.style.setProperty('--win-y', win.y + 'px');
    el.style.zIndex = win.z;
    // Inline width/height (từ lần resize tay trước đó) có độ ưu tiên CSS
    // CAO HƠN class .maximized (width:100vw;height:calc(100vh - 58px)).
    // Nếu cứ set inline width/height mỗi lần patch, cửa sổ đã từng bị
    // resize tay sẽ KHÔNG BAO GIỜ phóng to hết cỡ được nữa — đây chính là
    // lỗi "phóng to lên không to hết cỡ". Khi maximized, phải xoá hẳn
    // inline width/height để CSS .maximized toàn quyền kiểm soát kích
    // thước; kích thước resize tay (win.w/win.h) chỉ áp dụng lại khi
    // khôi phục (không maximized).
    el.classList.toggle('snapped', !!win.snapZone);
    if (win.maximized) {
      el.style.removeProperty('width');
      el.style.removeProperty('height');
      el.style.removeProperty('left');
      el.style.removeProperty('top');
      el.style.removeProperty('position');
      el.style.removeProperty('transform');
      el.style.removeProperty('min-height');
    } else if (win.snapZone) {
      // Snap Layouts docking — must be applied here too, not just in
      // buildWindowHTML, because this patch-in-place path is what actually
      // runs for a window that already exists in the DOM (which is always
      // the case right after clicking a zone on its own Maximize button).
      // Dùng px nội bộ thay vì vw/vh (xem comment tại sizeStyle phía trên).
      const z = win.snapZone;
      const rs = getRootInternalSize();
      const TB = 58;
      el.style.position   = 'absolute';
      el.style.transform  = 'none';
      el.style.minHeight  = '0';
      el.style.left       = (rs.w * z.x / 100).toFixed(2) + 'px';
      el.style.top        = ((rs.h - TB) * z.y / 100).toFixed(2) + 'px';
      el.style.width      = (rs.w * z.w / 100).toFixed(2) + 'px';
      el.style.height     = ((rs.h - TB) * z.h / 100).toFixed(2) + 'px';
    } else {
      el.style.removeProperty('position');
      el.style.removeProperty('transform');
      el.style.removeProperty('min-height');
      el.style.removeProperty('left');
      el.style.removeProperty('top');
      if (win.w) el.style.width = win.w + 'px'; else el.style.removeProperty('width');
      if (win.h) el.style.height = win.h + 'px'; else el.style.removeProperty('height');
    }
    const maxBtn = el.querySelector('.btn-maximize');
    if (maxBtn) {
      maxBtn.title = win.maximized ? 'Khôi phục' : 'Phóng to';
      maxBtn.innerHTML = win.maximized ? icon('minimize2') : icon('maximize');
    }
  });
}
/* ============================================================
   TASK VIEW — peek (hover) + full overlay (click)
*/

// ---- Peek (0.5s hover → mini tooltip above taskbar button) ----
// The peek panel is rendered a few pixels ABOVE the button (there's a gap
// between them), so moving the mouse from the button up into the panel
// briefly leaves the button's bounding box. If we closed the peek the
// instant the mouse left the button, it would vanish before the mouse
// ever reached it. To fix that, "leaving" only *schedules* a close after
// a short grace period — entering either the button or the peek panel
// within that window cancels the pending close.
function scheduleTaskViewPeek(btn) {
  clearTimeout(taskViewPeekTimer);
  clearTimeout(taskViewPeekCloseTimer);
  if (taskViewPeek) return; // already showing — just cancel any pending close
  taskViewPeekTimer = setTimeout(() => {
    _tvInit();
    taskViewPeek = true;
    _renderTaskViewPeek(btn);
  }, 500);
}

function cancelTaskViewPeek() {
  clearTimeout(taskViewPeekTimer);
  taskViewPeekTimer = null;
  clearTimeout(taskViewPeekCloseTimer);
  taskViewPeekCloseTimer = setTimeout(() => {
    if (!taskViewOpen) _removeTaskViewPeek();
  }, 150);
}

function _removeTaskViewPeek() {
  clearTimeout(taskViewPeekCloseTimer);
  taskViewPeekCloseTimer = null;
  const el = document.getElementById('tv-peek');
  if (el) el.remove();
  taskViewPeek = false;
}

function _renderTaskViewPeek(anchorBtn) {
  _removeTaskViewPeek();
  const root = document.getElementById('desktop-root');
  if (!root || taskViewOpen) return;
  const rect = anchorBtn.getBoundingClientRect();
  const peek = document.createElement('div');
  peek.id = 'tv-peek';
  peek.className = 'tv-peek';
  // Position: horizontally centered on button, above taskbar.
  // getBoundingClientRect() trả toạ độ màn hình thật → chia ratio để về
  // không gian nội bộ của #desktop-root (position:absolute).
  const ratio = getDisplayScaleRatio();
  const rLeft  = rect.left  / ratio;
  const rTop   = rect.top   / ratio;
  const rWidth = rect.width / ratio;
  const rW     = window.innerWidth  / ratio;
  const rH     = window.innerHeight / ratio;
  const thumbW = 160, gap = 10;
  const totalW = taskViewDesktops.length * (thumbW + gap) - gap;
  let left = rLeft + rWidth / 2 - totalW / 2;
  left = Math.max(8, Math.min(left, rW - totalW - 8));  peek.style.cssText = `left:${left}px;bottom:${rH - rTop + 8}px`;
  peek.innerHTML = taskViewDesktops.map(d => `
    <div class="tv-peek-desk ${d.id === taskViewActiveId ? 'active' : ''}" data-id="${d.id}">
      <div class="tv-peek-thumb">
        <div class="tv-peek-thumb-label">${d.name}</div>
      </div>
    </div>`).join('') +
    `<div class="tv-peek-desk tv-peek-new">
      <div class="tv-peek-thumb tv-peek-plus">+</div>
    </div>`;
  peek.addEventListener('mouseleave', () => { if (!taskViewOpen) cancelTaskViewPeek(); });
  peek.addEventListener('mouseenter', () => {
    clearTimeout(taskViewPeekTimer);
    clearTimeout(taskViewPeekCloseTimer);
  });
  root.appendChild(peek);
}

// ---- Full overlay (click on task-view button) ----
function toggleTaskView() {
  _tvInit();
  taskViewOpen = !taskViewOpen;
  taskViewPeek = false;
  _removeTaskViewPeek();
  if (taskViewOpen) {
    startOpen = false; searchOpen = false; taskAppMenu = null;
    _patchOverlays();
    _renderTaskViewOverlay();
  } else {
    _removeTaskViewOverlay();
  }
}

function _removeTaskViewOverlay() {
  const el = document.getElementById('tv-overlay');
  if (el) el.remove();
  taskViewOpen = false;
}

function _renderTaskViewOverlay() {
  _removeTaskViewOverlay();
  const root = document.getElementById('desktop-root');
  if (!root) return;

  const overlay = document.createElement('div');
  overlay.id = 'tv-overlay';
  overlay.className = 'tv-overlay';
  overlay.innerHTML = _buildTaskViewOverlayHTML();

  // Click outside desktop-strip → close
  overlay.addEventListener('mousedown', e => {
    if (e.target === overlay) { _removeTaskViewOverlay(); }
  });

  root.appendChild(overlay);
  // Focus the rename input if currently editing
}

// Thumbnails of currently-open app windows, shown ABOVE the desktop strip
// (same layout as native Windows 11 Task View: open windows on top,
// desktop switcher pinned to the bottom).
function _buildTaskViewWindowsHTML() {
  if (!windows.length) {
    return `<div class="tv-windows tv-windows-empty">
      <div class="tv-windows-empty-msg">Không có cửa sổ nào đang mở</div>
    </div>`;
  }
  const cards = windows.slice().sort((a, b) => b.z - a.z).map(w => {
    const app = getApp(w.key);
    return `
      <div class="tv-win-thumb ${w.key === focusedKey ? 'active' : ''} ${w.minimized ? 'minimized' : ''}"
           data-winkey="${w.key}"
           onclick="tvFocusWindow('${w.key}')" title="${app.title}">
        <div class="tv-win-titlebar">
          <span class="tv-win-icon">${icon(app.icon)}</span>
          <span class="tv-win-title">${app.title}</span>
          <button class="tv-win-close" onclick="event.stopPropagation(); tvCloseWindow('${w.key}')" title="Đóng cửa sổ">✕</button>
        </div>
        <div class="tv-win-body">
          <span class="tv-win-body-icon">${icon(app.icon)}</span>
        </div>
      </div>`;
  }).join('');
  return `<div class="tv-windows">${cards}</div>`;
}

function _buildTaskViewOverlayHTML() {
  const desksHTML = taskViewDesktops.map((d, idx) => `
    <div class="tv-desk-thumb ${d.id === taskViewActiveId ? 'active' : ''}"
         data-id="${d.id}"
         onclick="tvSwitchDesktop('${d.id}')">
      <div class="tv-desk-preview">
        <span class="tv-desk-preview-label">${d.name}</span>
      </div>
      <div class="tv-desk-label">
        <span class="tv-desk-name" ondblclick="tvStartRename('${d.id}', event)">${d.name}</span>
        ${taskViewDesktops.length > 1
          ? `<button class="tv-desk-close" onclick="tvRemoveDesktop('${d.id}', event)" title="Xóa desktop">✕</button>`
          : ''}
      </div>
    </div>`).join('');

  return `
    ${_buildTaskViewWindowsHTML()}
    <div class="tv-strip">
      <div class="tv-desks">
        ${desksHTML}
        <div class="tv-new-desk" onclick="tvAddDesktop()">
          <div class="tv-new-icon">+</div>
          <span>Desktop mới</span>
        </div>
      </div>
    </div>`;
}

// Click a window thumbnail → bring that window to front and leave Task View,
// same as clicking a window's live thumbnail in real Windows 11.
function tvFocusWindow(key) {
  bringToFront(key, true);
  renderTaskbar();
  _removeTaskViewOverlay();
}

// Close a window straight from its Task View thumbnail without leaving
// Task View — re-render just the windows row so the strip below stays put.
function tvCloseWindow(key) {
  closeWindow(key);
  const overlay = document.getElementById('tv-overlay');
  if (!overlay) return;
  const oldWindowsEl = overlay.querySelector('.tv-windows');
  if (oldWindowsEl) oldWindowsEl.outerHTML = _buildTaskViewWindowsHTML();
}

function tvSwitchDesktop(id) {
  taskViewActiveId = id;
  _removeTaskViewOverlay();
}

function tvAddDesktop() {
  const num = taskViewDesktops.length + 1;
  const id  = 'desk-' + Date.now();
  taskViewDesktops.push({ id, name: 'Desktop ' + num });
  taskViewActiveId = id;
  // Re-render the overlay in place
  const overlay = document.getElementById('tv-overlay');
  if (!overlay) return;
  overlay.innerHTML = _buildTaskViewOverlayHTML();
  // Re-attach events
  overlay.addEventListener('mousedown', e => {
    if (e.target === overlay) _removeTaskViewOverlay();
  });
}

function tvRemoveDesktop(id, e) {
  e.stopPropagation();
  if (taskViewDesktops.length <= 1) return;
  const idx = taskViewDesktops.findIndex(d => d.id === id);
  taskViewDesktops = taskViewDesktops.filter(d => d.id !== id);
  if (taskViewActiveId === id) {
    taskViewActiveId = taskViewDesktops[Math.max(0, idx - 1)].id;
  }
  const overlay = document.getElementById('tv-overlay');
  if (overlay) overlay.innerHTML = _buildTaskViewOverlayHTML();
}

function tvStartRename(id, e) {
  e.stopPropagation();
  const desk = taskViewDesktops.find(d => d.id === id);
  if (!desk) return;
  const span = e.target;
  const parent = span.closest('.tv-desk-label');
  span.style.display = 'none';
  const input = document.createElement('input');
  input.className = 'tv-rename-input';
  input.value = desk.name;
  parent.insertBefore(input, span);
  input.focus(); input.select();
  function commit() {
    const val = input.value.trim();
    if (val) desk.name = val;
    input.remove();
    span.textContent = desk.name;
    span.style.display = '';
    // refresh peek/overlay labels too
    const overlay = document.getElementById('tv-overlay');
    if (overlay) overlay.innerHTML = _buildTaskViewOverlayHTML();
  }
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') commit();
    if (ev.key === 'Escape') { input.remove(); span.style.display = ''; }
  });
}

/* ---- Close task-view on Escape ---- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && taskViewOpen) _removeTaskViewOverlay();
});

function render() {
  const root = document.getElementById('desktop-root');
  if (!root) return;

  root.innerHTML = `
    <section class="win-desktop login-push-enter" id="win-desktop">
      <div class="desktop-icons" id="desktop-icons">
        ${buildDesktopIcons()}
      </div>
      ${buildEmptyNote()}
      <div id="windows-zone">${buildWindows()}</div>
    </section>
    ${buildTaskbar()}
    ${buildStartMenu()}
    ${buildSearchPanel()}
    ${buildTaskAppMenu()}
  `;

  // Remove entry animation after first render
  const desktop = document.getElementById('win-desktop');
  if (desktop) {
    desktop.addEventListener('animationend', () => desktop.classList.remove('login-push-enter'), { once: true });
  }

  windows.forEach(win => _postRenderWindowHook(win.key));
  startClock();
  updateIconsCovered();
  if (calOpen) _calPatchPanel();
}

/* ---------- Event handlers (called from HTML) ---------- */
function handleTitlebarMouseDown(e, key) {
  const win = windows.find(w => w.key === key);
  if (win) startDrag(e, win);
}

function toggleStartMenu() {
  startOpen  = !startOpen;
  if (startOpen) { searchOpen = false; taskAppMenu = null; }
  _patchOverlays();
}

function toggleSearchPanel() {
  searchOpen = !searchOpen;
  if (searchOpen) { startOpen = false; taskAppMenu = null; }
  _patchOverlays();
}

function showTaskAppMenu(e, appKey) {
  e.preventDefault(); e.stopPropagation();
  // clientX/clientY ở toạ độ màn hình thật; chia ratio để về không gian
  // nội bộ của #desktop-root (sau khi applyDisplayScale scale root).
  const ratio = getDisplayScaleRatio();
  taskAppMenu = { x: e.clientX / ratio, y: e.clientY / ratio, appKey };
  startOpen = false; searchOpen = false;
  _patchOverlays();
}

function handleLogout() {
  clearInterval(clockInterval);
  window.dispatchEvent(new CustomEvent('a3k64-logout'));
}

/* ---------- Chọn icon desktop (kiểu Windows) ----------
   Bấm 1 lần = chọn (nền + viền) • Ctrl/Shift = chọn thêm • bấm nền = bỏ chọn
   Kéo chuột trên nền = khung chọn • Enter = mở icon đang chọn • Esc = bỏ chọn.
   Bấm đúp để mở vẫn do ondblclick trong buildDesktopIcons xử lý. */
function paintDesktopSel() {
  document.querySelectorAll('.desktop-shortcut').forEach(el =>
    el.classList.toggle('is-selected', desktopSel.has(el.dataset.app)));
}
function setDesktopSel(keys) { desktopSel.clear(); keys.forEach(k => desktopSel.add(k)); paintDesktopSel(); }
function clearDesktopSel() { if (desktopSel.size) { desktopSel.clear(); paintDesktopSel(); } }

// Nền desktop trống: nơi bấm sẽ bỏ chọn / bắt đầu khung chọn
function isEmptyDesktopTarget(t) {
  if (!t || !t.closest || !t.closest('#win-desktop')) return false;
  return !t.closest('.win-window, .desktop-shortcut, button, a, input, textarea, select');
}

document.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  const multi = e.ctrlKey || e.metaKey || e.shiftKey;

  // 1) Bấm vào icon
  const sc = e.target.closest && e.target.closest('.desktop-shortcut');
  if (sc) {
    const key = sc.dataset.app;
    if (multi) { desktopSel.has(key) ? desktopSel.delete(key) : desktopSel.add(key); paintDesktopSel(); }
    else if (!desktopSel.has(key) || desktopSel.size > 1) setDesktopSel([key]);
    return;
  }

  // 2) Bấm nền desktop → bỏ chọn cũ (trừ khi giữ Ctrl) và chuẩn bị kéo khung chọn
  if (isEmptyDesktopTarget(e.target)) {
    e.preventDefault();                       // không bôi đen chữ khi kéo
    if (!multi) clearDesktopSel();
    const r = document.getElementById('win-desktop').getBoundingClientRect();
    desktopDrag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, base: multi ? new Set(desktopSel) : new Set(), box: null };
    return;
  }

  // 3) Bấm chỗ khác (cửa sổ, taskbar, Start...) → bỏ chọn như Windows
  if (!multi) clearDesktopSel();
}, true);

document.addEventListener('mousemove', e => {
  const d = desktopDrag;
  if (!d) return;
  if (!d.box) {
    if (Math.abs(e.clientX - d.sx) < 4 && Math.abs(e.clientY - d.sy) < 4) return;   // chưa tính là kéo
    d.box = document.createElement('div');
    d.box.className = 'desktop-marquee';
    document.getElementById('win-desktop').appendChild(d.box);
  }
  // #desktop-root có thể bị scale() → đổi toạ độ chuột (màn hình thật) về toạ độ nội bộ
  const k = getDisplayScaleRatio();
  const x1 = Math.min(d.sx, e.clientX), x2 = Math.max(d.sx, e.clientX);
  const y1 = Math.min(d.sy, e.clientY), y2 = Math.max(d.sy, e.clientY);
  const st = d.box.style;
  st.left = (x1 - d.ox) / k + 'px';   st.top = (y1 - d.oy) / k + 'px';
  st.width = (x2 - x1) / k + 'px';    st.height = (y2 - y1) / k + 'px';

  // Icon nào giao với khung thì được chọn
  const hit = new Set(d.base);
  document.querySelectorAll('.desktop-shortcut').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.right >= x1 && r.left <= x2 && r.bottom >= y1 && r.top <= y2) hit.add(el.dataset.app);
  });
  setDesktopSel(hit);
});

function endDesktopDrag() {
  if (!desktopDrag) return;
  if (desktopDrag.box) desktopDrag.box.remove();
  desktopDrag = null;
}
document.addEventListener('mouseup', endDesktopDrag);
window.addEventListener('blur', endDesktopDrag);

document.addEventListener('keydown', e => {
  const t = e.target;
  if ((t && t.matches && t.matches('input, textarea, select, [contenteditable="true"]')) || !desktopSel.size) return;
  if (e.key === 'Escape') { clearDesktopSel(); return; }
  if (e.key === 'Enter') {
    e.preventDefault();
    [...desktopSel].forEach(k => { const a = getApp(k); if (a) openApp(a); });
  }
});

/* ---------- Global click-away ---------- */
document.addEventListener('click', e => {
  let changed = false;
  if (!e.target.closest('.start-menu') && !e.target.closest('.task-start') && startOpen) {
    startOpen = false; changed = true;
  }
  if (!e.target.closest('.search-panel') && !e.target.closest('.task-search') && !e.target.closest('.task-icon[title="Tìm kiếm"]') && searchOpen) {
    searchOpen = false; changed = true;
  }
  if (!e.target.closest('.task-app-menu') && taskAppMenu) {
    taskAppMenu = null; changed = true;
  }
  if (changed) _patchOverlays();
});

// Click bên TRONG một iframe app (Bảng điểm A3, Trực nhật, Sơ đồ lớp...) không
// bubble ra tới document của trang cha, nên listener 'click' phía trên sẽ
// không bao giờ chạy khi thao tác trong app lúc Start Menu/Search đang mở.
// Khi focus chuyển vào iframe, window cha luôn nhận sự kiện 'blur' — dùng nó
// làm tín hiệu thay thế để đóng các overlay còn sót lại.
window.addEventListener('blur', () => {
  setTimeout(() => {
    if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
      let changed = false;
      if (startOpen) { startOpen = false; changed = true; }
      if (searchOpen) { searchOpen = false; changed = true; }
      if (taskAppMenu) { taskAppMenu = null; changed = true; }
      if (changed) _patchOverlays();
    }
  }, 0);
});

window.addEventListener('resize', function() {
  updateIconsCovered();
  if (typeof mobRender === 'function' || /\/mobile\//i.test(location.pathname)) return;

  // Kiểm tra nếu thiết bị chuyển sang mobile thực thụ (không có chuột)
  const hasFinePointer = window.matchMedia && window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const width = Math.min(window.innerWidth || 9999, window.screen?.width || 9999);
  if (!hasFinePointer && width < 768) {
    window.location.replace('../mobile/mobile.html');
  }
});
/* ---------- Sync accent / theme from localStorage changes ---------- */
// QUAN TRỌNG: trước đây handler này gọi render() — hàm desktop-level làm
// root.innerHTML = ... rebuild TOÀN BỘ desktop, kể cả #windows-zone, tức
// là xoá và tạo lại <iframe src="../modules/scoreboard/scoreboard-window.html"> / iframe khác
// từ đầu mỗi lần sự kiện 'storage' nổ ra. Sự kiện này fire ở document cha
// (desktop.html) MỖI KHI bất kỳ document cùng-origin nào ghi localStorage
// — kể cả chính scoreboard-window.html (iframe con) tự ghi (đổi vị trí
// tổ, ghim nội quy...). Kết quả: mỗi thao tác trong Scoreboard làm cả app
// bị reload lại từ đầu, đúng hiện tượng "render lại toàn bộ / load dữ
// liệu lại từ đầu" — dù bản thân scoreboard.js không hề gọi render() thừa.
//
// Sửa: chỉ cập nhật accent/theme (CSS vars + class, không đụng DOM cây
// windows-zone) và patch riêng phần taskbar (renderTaskbar() chỉ thay
// node .taskbar, không đụng windows-zone/iframe) — không gọi render()
// full nữa. Đồng thời lọc theo key để bỏ qua các key không liên quan
// (GROUP_ORDER_KEY, PINNED_RULES_KEY... do app con tự ghi).
window.addEventListener('storage', (e) => {
  const RELEVANT_KEYS = ['login-accent','accent-color','accent','desktop-accent','desktop-accent-color','a3k64-accent','a3k64-theme','login-theme','login-theme-mode','desktop-theme','theme-mode','theme','taskbar-settings','a3k64-display-scale','a3k64-premium-wallpaper'];
  if (e.key && !RELEVANT_KEYS.includes(e.key)) return;

  accent = readAccent();
  resolvedTheme = readTheme();
  applyAccentVars();
  applyThemeClass();
  taskbarSettings = readTaskbarSettings();
  applyDisplayScale();
  renderTaskbar(); // KHÔNG gọi render() — tránh phá huỷ/tạo lại windows-zone + iframe
});

/* ---------- Public init ---------- */
function readDisplayScale() {
  const n = Number(localStorage.getItem('a3k64-display-scale'));
  return n > 0 ? n : 100;
}
function applyDisplayScale() {
  const root = document.getElementById('desktop-root');
  if (!root) return;
  const ratio = readDisplayScale() / 100;
  document.documentElement.style.setProperty('--a3-display-scale', ratio);
  if (ratio === 1) {
    root.style.transform = '';
    root.style.transformOrigin = '';
    root.style.width = '';
    root.style.height = '';
    root.style.minHeight = '';
    // Khi không scale, --root-w/h = kích thước viewport thật
    root.style.setProperty('--root-w', window.innerWidth  + 'px');
    root.style.setProperty('--root-h', window.innerHeight + 'px');
  } else {
    // Kích thước nội bộ (trước-scale) của root — lớn hơn viewport để sau khi
    // scale(ratio) vừa khít màn hình. Dùng làm --root-w/h thay cho 100vw/100vh
    // trong CSS của taskbar, maximized window và snap zones, vì 100vw/100vh
    // luôn bám vào viewport thật (không bị ảnh hưởng bởi transform:scale).
    const w = window.innerWidth  / ratio;
    const h = window.innerHeight / ratio;
    root.style.transformOrigin = 'top left';
    root.style.transform = `scale(${ratio})`;
    root.style.width  = `${w}px`;
    root.style.height = `${h}px`;
    root.style.minHeight = `${h}px`;
    root.style.setProperty('--root-w', w + 'px');
    root.style.setProperty('--root-h', h + 'px');
  }
}
// px ở trên tính từ kích thước viewport tại thời điểm áp — phải tính lại
// mỗi khi cửa sổ trình duyệt đổi kích thước.
window.addEventListener('resize', applyDisplayScale);

/* ---------- Hash routing (P2-26) ---------- */
function handleHashRoute() {
  if (window.A3_MOBILE_SHELL) return; // khung điện thoại tự xử lý bằng popstate
  const hash = location.hash.slice(1); // bỏ '#'
  if (!hash) return;
  const app = APPS.find(a => a.key === hash);
  if (app) {
    openApp(app);
    return;
  }
  // Hash không khớp app nào -> reset về desktop, không reload trang
  history.replaceState({}, '', '#desktop');
}
window.addEventListener('hashchange', handleHashRoute);

function initDesktop(desktopUser) {  user = desktopUser;
  accent = readAccent();
  resolvedTheme = readTheme();
  taskbarSettings = readTaskbarSettings();
  pinnedApps = readPinned();

  const root = document.getElementById('desktop-root');
  if (!root) return;
  applyAllPersonalization();
  applyDisplayScale();

  render();

  /* ── Preload dữ liệu nền (scoreboard, seating, rules) ── */
  _initPreload(desktopUser);

  /* ── Load notify.js rồi khởi động broadcast poll ── */
  _initNotify();

  /* ── Đồng bộ giao diện (accent/theme/taskbar) từ backend NGAY sau khi
     đăng nhập, không cần mở Cài đặt trước — trước đây chỉ settings-window.html
     mới gọi Sync.load(), nên máy/trình duyệt mới phải mở Cài đặt 1 lần thì
     giao diện đã lưu mới hiện ra. ── */
  _syncPersonalizationOnLogin(desktopUser);
}

/* Bản rút gọn của Sync.load() (settings-sync.js) — không phụ thuộc
   settings-core.js để tránh trùng tên biến/hàm với desktop.js. Chạy nền,
   không chặn UI; nếu lỗi/không có mạng thì im lặng dùng localStorage. */
async function _syncPersonalizationOnLogin(desktopUser) {
  const gasUrl = window.A3K64_CONFIG?.gasUrl || null;
  if (!gasUrl || !desktopUser) return;

  try {
    const username = desktopUser.email || desktopUser.username || desktopUser.uid || '';
    const url = `${gasUrl}?action=getPersonalization&payload=${encodeURIComponent(JSON.stringify({
      username, email: desktopUser.email || '', uid: desktopUser.uid || '',
    }))}`;
    const token = window.A3K64Session?.currentToken?.() || '';
    const res  = await fetch(url, token ? { headers: { Authorization: 'Bearer ' + token } } : undefined);    const json = await res.json();
    const p = json?.data?.personalization || json?.personalization || null;
    if (!p) return; // chưa có gì lưu trên backend -> giữ nguyên localStorage

    const localUpdated     = Number(localStorage.getItem('settings-local-updated-at') || 0);
    const remoteUpdatedRaw = json?.data?.updatedAt ?? json?.updatedAt ?? null;
    const remoteUpdated    = remoteUpdatedRaw ? Date.parse(remoteUpdatedRaw) : 0;
    if (!(remoteUpdated > localUpdated)) return; // local đang mới hơn/bằng -> khỏi ghi đè

    if (p.theme && ['dark','light','auto'].includes(p.theme)) {
      ['desktop-theme','login-theme','login-theme-mode','theme-mode','theme','a3k64-theme']
        .forEach(k => localStorage.setItem(k, p.theme));
    }
    const ac = normalizeColor(p.accentColor || p.customAccent);
    if (ac) {
      ['desktop-accent','desktop-accent-color','desktop-custom-accent','login-accent','login-accent-color',
       'login-custom-accent','custom-accent','customAccent','accent-color']
        .forEach(k => localStorage.setItem(k, ac));
    }
    if (p.taskbarSettings && typeof p.taskbarSettings === 'object') {
      localStorage.setItem('taskbar-settings', JSON.stringify({ ...taskbarSettings, ...p.taskbarSettings }));
    }
    if (Array.isArray(p.recentAccents) && p.recentAccents.length) {
      localStorage.setItem('recent-accents', JSON.stringify(p.recentAccents));
    }
    if (p.desktopTransparency) localStorage.setItem('desktop-transparency', p.desktopTransparency);
    if (p.accentTaskbar)       localStorage.setItem('accent-taskbar', p.accentTaskbar);
    if (p.accentBorders)       localStorage.setItem('accent-borders', p.accentBorders);
    if (remoteUpdated) localStorage.setItem('settings-local-updated-at', remoteUpdated);

    // Áp ngay vào desktop hiện tại (storage event không tự bắn ở cùng 1 tab)
    applyAllPersonalization(p);
    applyDisplayScale();
  } catch (err) {
    console.warn('[Desktop] Đồng bộ cá nhân hoá sau đăng nhập thất bại:', err);
  }
}

function _initPreload(desktopUser) {
  const gasUrl = window.A3K64_CONFIG?.gasUrl || null;
  if (!gasUrl) return;

  function _runPreload() {
    if (window.A3K64Preload) {
      A3K64Preload.run(gasUrl, desktopUser);
      return;
    }
    /* preload.js chưa có — inject rồi chạy */
    const s = document.createElement('script');
    s.src = '../assets/js/preload.js?v=20270101-audited';
    s.onload = function () {
      if (window.A3K64Preload) A3K64Preload.run(gasUrl, desktopUser);
    };
    s.onerror = function () {
      console.warn('[Desktop] Không tải được preload.js.');
    };
    document.head.appendChild(s);
  }

  /* Chờ render xong một frame rồi mới fetch, tránh block UI */
  requestAnimationFrame(function () { setTimeout(_runPreload, 0); });
}

function _initNotify() {
  const gasUrl = window.A3K64_CONFIG?.gasUrl || null;

  function _startWithNotify() {
    if (!window.A3Notify) return;
    /* Cho A3Notify biết gasUrl để broadcast() có thể push lên GAS */
    A3Notify.gasUrl = gasUrl;
    /* Bắt đầu poll GAS nhận broadcast từ user/device khác */
    if (gasUrl) A3Notify.startBroadcastPoll(gasUrl, 12000);
  }

  if (window.A3Notify) {
    _startWithNotify();
    return;
  }

  /* notify.js chưa load — inject script rồi callback */
  const s = document.createElement('script');
  /* Đường dẫn tương đối từ desktop/ lên assets/js/ */
  s.src = '../assets/js/notify.js';
  s.onload = _startWithNotify;
  s.onerror = function() {
    console.warn('[Desktop] Không tải được notify.js — broadcast sẽ không hoạt động.');
  };
  document.head.appendChild(s);
}

/* ============================================================
   SNAP LAYOUTS — Windows 11 style zone-click window snapping
*/

ICONS['layout-grid'] = `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`;

let snapOpen = false;

const SNAP_LAYOUTS = [
  { id: 'split-2',    label: '50 / 50',     previewCols: '1fr 1fr',     previewRows: '1fr',
    zones: [ { x:0,     y:0, w:50,    h:100 }, { x:50,    y:0, w:50,    h:100 } ] },
  { id: 'main-side',  label: '70 / 30',     previewCols: '7fr 3fr',     previewRows: '1fr',
    zones: [ { x:0,     y:0, w:70,    h:100 }, { x:70,    y:0, w:30,    h:100 } ] },
  { id: 'side-main',  label: '30 / 70',     previewCols: '3fr 7fr',     previewRows: '1fr',
    zones: [ { x:0,     y:0, w:30,    h:100 }, { x:30,    y:0, w:70,    h:100 } ] },
  { id: 'split-3',    label: '3 cột',       previewCols: '1fr 1fr 1fr', previewRows: '1fr',
    zones: [ { x:0,     y:0, w:33.34, h:100 }, { x:33.34, y:0, w:33.33, h:100 }, { x:66.67, y:0, w:33.33, h:100 } ] },
  { id: 'rows',       label: '2 hàng',      previewCols: '1fr',         previewRows: '1fr 1fr',
    zones: [ { x:0, y:0,  w:100, h:50 }, { x:0, y:50, w:100, h:50 } ] },
  { id: 'grid-4',     label: 'Lưới 2x2',   previewCols: '1fr 1fr',     previewRows: '1fr 1fr',
    zones: [ { x:0,  y:0,  w:50, h:50 }, { x:50, y:0,  w:50, h:50 },
             { x:0,  y:50, w:50, h:50 }, { x:50, y:50, w:50, h:50 } ] },
];

/* ---------- Snap Popover toggle (taskbar button — bottom-center anchor) ---------- */
function toggleSnapPopover() {
  snapOpen         = !snapOpen;
  snapAnchorEl     = null; // taskbar mode uses the default bottom-center CSS anchor
  snapTargetWinKey = focusedKey || null; // no specific window context → target the focused one
  startOpen  = false; searchOpen = false; taskAppMenu = null;
  if (snapOpen) _patchOverlays();
  renderSnapPopover();
}

/* ---------- Snap Popover anchored to a window's Maximize button ---------- */
let snapAnchorEl        = null;  // DOM element (.btn-maximize) the popover is pinned under
let snapTargetWinKey    = null;  // which window a zone-click will actually snap
let snapHoverTimer      = null;
let snapCloseTimer      = null;
let snapPopoverHovered  = false;

// Hover over Maximize (~200ms) opens the popover pinned under that button
function scheduleSnapOpen(winKey, btnEl) {
  clearTimeout(snapCloseTimer);
  clearTimeout(snapHoverTimer);
  snapHoverTimer = setTimeout(() => openSnapPopoverAt(winKey, btnEl), 200);
}

// Leaving Maximize (or the popover) closes it after a short grace delay,
// unless the cursor has moved onto the popover itself.
function scheduleSnapClose() {
  clearTimeout(snapHoverTimer);
  clearTimeout(snapCloseTimer);
  snapCloseTimer = setTimeout(() => {
    if (!snapPopoverHovered) closeSnapPopover();
  }, 150);
}

function openSnapPopoverAt(winKey, btnEl) {
  clearTimeout(snapHoverTimer);
  clearTimeout(snapCloseTimer);
  snapAnchorEl     = btnEl;
  snapTargetWinKey = winKey; // this popover instance snaps THIS window
  snapOpen         = true;
  startOpen = false; searchOpen = false; taskAppMenu = null;
  _patchOverlays();
  renderSnapPopover();
}

function closeSnapPopover() {
  if (!snapOpen) return;
  snapOpen = false;
  renderSnapPopover();
}

/* ---------- Real window snapping (Windows 11 zone-click behavior) ---------- */
// Clicking one zone of a preset snaps the target window straight into that
// region of the desktop — no whole-preset "apply" step.
function handleSnapZoneClick(layoutId, zoneIdx) {
  const layout = SNAP_LAYOUTS.find(l => l.id === layoutId);
  if (!layout) return;
  const zone   = layout.zones[zoneIdx];
  const winKey = snapTargetWinKey || focusedKey;
  if (!winKey) { showToast('Không có cửa sổ nào đang mở để ghép Snap.'); return; }

  applyWindowSnap(winKey, zone);
  closeSnapPopover();

  // Snap Assist: offer the other open windows to fill whatever zones are left
  const remainingIdxs = layout.zones.map((_, i) => i).filter(i => i !== zoneIdx);
  const others = windows.filter(w => w.key !== winKey && !w.minimized);
  if (remainingIdxs.length && others.length) {
    startSnapAssist(layoutId, remainingIdxs, [winKey]);
  }
}

// Resizes/repositions the actual window element to fill the given zone
// (percentages of the desktop working area, i.e. excluding the taskbar).
function applyWindowSnap(winKey, zone) {
  winAnimate(winKey);
  windows = windows.map(w => w.key === winKey
    ? { ...w, maximized: false, snapZone: { ...zone } }
    : w);
  bringToFront(winKey, true);
}

function restoreSnapTarget() {
  const key = snapTargetWinKey || focusedKey;
  if (key) {
    winAnimate(key);
    windows = windows.map(w => w.key === key ? { ...w, snapZone: null, maximized: false } : w);
    renderWindows();
    showToast('Đã bỏ Snap — cửa sổ trở về chế độ tự do.');
  }
  closeSnapPopover();
}

/* ---------- Snap Assist ---------- */
// After one window snaps into a zone, show the remaining empty zone(s) as
// pickable drop targets listing the other open windows, so the person can
// fill the rest of the layout with one more click — same as Windows 11.
// The layer only ever covers the exact leftover zone rectangle(s); it never
// blocks clicks anywhere else on the desktop/taskbar/other windows.
let snapAssist = null; // { layoutId, remainingZoneIdxs:[...], excludeKeys:Set }

function startSnapAssist(layoutId, remainingZoneIdxs, excludeKeys) {
  snapAssist = { layoutId, remainingZoneIdxs: [...remainingZoneIdxs], excludeKeys: new Set(excludeKeys) };
  renderSnapAssist();
}

function pickSnapAssistWindow(winKey, zoneIdx, btnEl) {
  if (!snapAssist) return;
  const layout = SNAP_LAYOUTS.find(l => l.id === snapAssist.layoutId);
  if (!layout) { dismissSnapAssist(); return; }

  // This window may be listed on more than one remaining zone panel —
  // disable every copy of its card immediately, then play the pick
  // animation (zoom + fade) on the one actually clicked before the real
  // window slides into place and the picker updates.
  document.querySelectorAll(`.snap-assist-thumb[data-winkey="${winKey}"]`).forEach(b => {
    b.style.pointerEvents = 'none';
  });
  if (btnEl) btnEl.classList.add('picked');

  setTimeout(() => {
    const el = document.getElementById(`win-${winKey}`);
    if (el) el.classList.remove('snap-assist-hiding');
    applyWindowSnap(winKey, layout.zones[zoneIdx]);

    if (!snapAssist) return; // dismissed mid-animation (e.g. Escape)
    snapAssist.excludeKeys.add(winKey);
    snapAssist.remainingZoneIdxs = snapAssist.remainingZoneIdxs.filter(i => i !== zoneIdx);
    if (!snapAssist.remainingZoneIdxs.length) {
      dismissSnapAssist();
    } else {
      renderSnapAssist();
    }
  }, 200);
}

function dismissSnapAssist() {
  // Any candidate window that was hidden for the picker but never actually
  // got chosen needs to reappear exactly where it already was.
  if (snapAssist) {
    windows.forEach(w => {
      if (!snapAssist.excludeKeys.has(w.key)) {
        const el = document.getElementById(`win-${w.key}`);
        if (el) el.classList.remove('snap-assist-hiding');
      }
    });
  }
  snapAssist = null;
  const el = document.getElementById('snap-assist-layer');
  if (el) el.remove();
  document.removeEventListener('mousedown', _snapAssistOutsideClick, true);
}

function renderSnapAssist() {
  const root = document.getElementById('desktop-root');
  if (!root) return;
  const existing = document.getElementById('snap-assist-layer');
  if (existing) existing.remove();
  if (!snapAssist) return;

  const layout = SNAP_LAYOUTS.find(l => l.id === snapAssist.layoutId);
  if (!layout) { snapAssist = null; return; }

  const others = windows.filter(w => !snapAssist.excludeKeys.has(w.key) && !w.minimized);
  if (!others.length) { dismissSnapAssist(); return; }

  // Hide every candidate window in place — it shouldn't float in the
  // middle of the screen while the picker is up. It reappears docked (if
  // picked) or exactly where it already was (if the picker gets dismissed
  // unused).
  others.forEach(w => {
    const el = document.getElementById(`win-${w.key}`);
    if (el) el.classList.add('snap-assist-hiding');
  });

  const _rs = getRootInternalSize();
  const _TB = 58;
  const zonesHTML = snapAssist.remainingZoneIdxs.map(idx => {
    const z = layout.zones[idx];
    const thumbs = others.map(w => {
      const app = getApp(w.key);
      return `<button class="snap-assist-thumb" data-winkey="${w.key}"
        onclick="event.stopPropagation(); pickSnapAssistWindow('${w.key}', ${idx}, this)" title="${app.title}">
        <span class="snap-assist-thumb-icon">${icon(app.icon)}</span>
        <span class="snap-assist-thumb-title">${app.title}</span>
      </button>`;
    }).join('');
    return `
      <div class="snap-assist-zone" style="
        left:${(_rs.w * z.x / 100).toFixed(2)}px;
        top:${((_rs.h - _TB) * z.y / 100).toFixed(2)}px;
        width:${(_rs.w * z.w / 100).toFixed(2)}px;
        height:${((_rs.h - _TB) * z.h / 100).toFixed(2)}px;
      ">
        <div class="snap-assist-title">Chọn cửa sổ để ghép vào vùng này</div>
        <div class="snap-assist-thumbs">${thumbs}</div>
      </div>`;
  }).join('');

  const div = document.createElement('div');
  div.id = 'snap-assist-layer';
  div.className = 'snap-assist-layer';
  div.innerHTML = zonesHTML;
  root.appendChild(div);

  // Dismiss on any click outside the zone panel(s) — the layer itself has
  // pointer-events:none (see CSS) so this only ever fires from a listener
  // on document, never by swallowing clicks meant for the desktop.
  document.addEventListener('mousedown', _snapAssistOutsideClick, true);
}

function _snapAssistOutsideClick(e) {
  if (!snapAssist) {
    document.removeEventListener('mousedown', _snapAssistOutsideClick, true);
    return;
  }
  if (!e.target.closest('.snap-assist-zone')) dismissSnapAssist();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && snapAssist) dismissSnapAssist();
});

/* ---------- Build Snap Popover HTML ---------- */
// Each preset is rendered as an independent clickable grid of zones — no
// single "apply layout" button. Hovering a zone highlights only that zone;
// clicking it snaps the target window (snapTargetWinKey / focusedKey)
// straight into that region of the desktop.
function buildSnapPresetIcon(layout) {
  const zonesHTML = layout.zones.map((z, i) => `
    <div class="snap-zone"
      title="${layout.label} · Vùng ${i + 1}"
      onclick="event.stopPropagation(); handleSnapZoneClick('${layout.id}', ${i})"
    ></div>`).join('');
  return `<div class="snap-preset-icon" style="grid-template-columns:${layout.previewCols};grid-template-rows:${layout.previewRows}">${zonesHTML}</div>`;
}

function buildSnapPopoverHTML() {
  return `
    <div class="snap-popover" id="snap-popover" onclick="event.stopPropagation()">
      <div class="snap-popover-header">
        <h3><span class="snap-header-icon">${icon('layout-grid')}</span>Snap Layouts</h3>
        <button class="snap-reset-btn" onclick="restoreSnapTarget()">↺ Bỏ Snap</button>
      </div>
      <div class="snap-presets">
        ${SNAP_LAYOUTS.map(l => `
          <div class="snap-preset">
            ${buildSnapPresetIcon(l)}
            <span>${l.label}</span>
          </div>`).join('')}
      </div>
    </div>`;
}

function renderSnapPopover() {
  const root = document.getElementById('desktop-root');
  if (!root) return;
  let el = root.querySelector('.snap-popover');
  if (snapOpen) {
    if (!el) {
      const div = document.createElement('div');
      div.innerHTML = buildSnapPopoverHTML();
      el = div.firstElementChild;
      if (snapAnchorEl) {
        el.classList.add('anchor-window');
        el.addEventListener('mouseenter', () => {
          snapPopoverHovered = true;
          clearTimeout(snapCloseTimer);
        });
        el.addEventListener('mouseleave', () => {
          snapPopoverHovered = false;
          scheduleSnapClose();
        });
      }
      root.appendChild(el);
    } else {
      el.classList.toggle('anchor-window', !!snapAnchorEl);
    }
    if (snapAnchorEl) positionSnapPopover(el, snapAnchorEl);
  } else {
    if (el) el.remove();
    snapAnchorEl = null;
  }
  // Update taskbar button active class (only relevant in taskbar-anchor mode)
  const btn = document.querySelector('.task-snap-layout');
  if (btn) btn.classList.toggle('active', snapOpen && !snapAnchorEl);
}

// Pins the popover directly under a given Maximize button (Windows 11 style),
// clamping to the viewport so it never runs off-screen, and points the
// pseudo-element arrow at the button's horizontal center.
function positionSnapPopover(el, anchorEl) {
  const rect   = anchorEl.getBoundingClientRect();
  const popW   = el.offsetWidth || 340;
  const margin = 8;
  // getBoundingClientRect() trả toạ độ màn hình thật → chia ratio để về
  // không gian nội bộ của #desktop-root (snap-popover dùng position:absolute).
  const ratio  = getDisplayScaleRatio();
  const rLeft   = rect.left   / ratio;
  const rBottom = rect.bottom / ratio;
  const rWidth  = rect.width  / ratio;
  const rVW     = window.innerWidth / ratio;

  let left = rLeft + rWidth / 2 - popW / 2;
  left = Math.max(margin, Math.min(left, rVW - popW - margin));

  el.style.position  = 'absolute';
  el.style.top        = (rBottom + 8) + 'px';
  el.style.left       = left + 'px';
  el.style.right      = 'auto';
  el.style.bottom     = 'auto';
  el.style.transform  = 'none';

  // Arrow follows the button center even after the popover gets clamped sideways
  const arrowLeft = rLeft + rWidth / 2 - left;
  el.style.setProperty('--snap-arrow-left', arrowLeft + 'px');
}

/* ---------- Iframe load timeout + error UI (P2-33) ---------- */
const IFRAME_LOAD_TIMEOUT = 15000; // 15s

function attachIframeLoadGuard(winKey) {
  const frame = document.querySelector(`#win-${winKey} iframe.win-embed-frame`);
  if (!frame) return;
  // Clear any existing timer
  if (frame._loadTimer) clearTimeout(frame._loadTimer);
  frame._loadTimer = setTimeout(() => {
    if (frame._loaded) return;
    showIframeError(winKey, 'Tải ứng dụng quá lâu. Vui lòng thử lại.');
  }, IFRAME_LOAD_TIMEOUT);

  frame.onload = () => {
    frame._loaded = true;
    broadcastAccentSync();
    applyThemeClass();
    if (frame._loadTimer) clearTimeout(frame._loadTimer);    // Remove error overlay if present
    const err = document.getElementById(`iframe-err-${winKey}`);
    if (err) err.remove();
  };
  frame.onerror = () => {
    if (frame._loadTimer) clearTimeout(frame._loadTimer);
    showIframeError(winKey, 'Không thể tải ứng dụng. Kiểm tra kết nối và thử lại.');
  };
}

function showIframeError(winKey, message) {
  const winEl = document.getElementById(`win-${winKey}`);
  if (!winEl) return;
  let err = document.getElementById(`iframe-err-${winKey}`);
  if (!err) {
    err = document.createElement('div');
    err.id = `iframe-err-${winKey}`;
    err.className = 'iframe-error-overlay';
    winEl.querySelector('.win-body')?.appendChild(err);
  }
  err.innerHTML = `
    <div class="iframe-error-box">
      <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      <p>${message}</p>
      <button class="iframe-retry-btn" onclick="retryIframeLoad('${winKey}')">Thử lại</button>
    </div>`;
}

function retryIframeLoad(winKey) {
  const frame = document.querySelector(`#win-${winKey} iframe.win-embed-frame`);
  if (!frame) return;
  const err = document.getElementById(`iframe-err-${winKey}`);
  if (err) err.remove();
  frame._loaded = false;
  // Force reload by toggling src
  const src = frame.src;
  frame.src = 'about:blank';
  frame.src = src;
  attachIframeLoadGuard(winKey);
}
/* ---------- Click-away for the snap popover ---------- */
document.addEventListener('click', e => {
  if (snapOpen
    && !e.target.closest('.snap-popover')
    && !e.target.closest('.task-snap-layout')
    && !e.target.closest('.btn-maximize')) {
    snapOpen = false;
    renderSnapPopover();
  }
});


/* ══════════════════════════════════════════════════════
   PROFILE BRIDGE — scoreboard bấm tên học sinh →
   mở cửa sổ Profile bên trong desktop, forward studentId
   vào iframe Profile qua postMessage.
══════════════════════════════════════════════════════ */
window.addEventListener('message', function(e) {
  if (window.A3_MOBILE_SHELL) return; // mobile.js tự mở Profile
  if (e.origin !== window.location.origin) return;
  if (!e.data || e.data.type !== 'a3k64-open-profile') return;  const studentId = e.data.studentId;
  const week = e.data.week;
  if (!studentId) return;

  // 1. Mở (hoặc focus) cửa sổ Profile
  const profileApp = APPS.find(function(a) { return a.key === 'profile'; });
  if (profileApp) openApp(profileApp);

  // 2. Forward studentId vào iframe Profile
  //    Thử ngay, nếu iframe chưa load xong thì chờ onload rồi gửi lại.
  function sendToProfileFrame() {
    const frame = document.querySelector('#win-profile iframe.win-embed-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ type: 'profile-open', studentId: studentId, week: week }, window.location.origin);
    }
  }

  // Iframe có thể vừa được tạo → cần đợi load
  const frame = document.querySelector('#win-profile iframe.win-embed-frame');
  if (frame) {
    if (frame.contentDocument && frame.contentDocument.readyState === 'complete' && frame.contentWindow.location.href !== 'about:blank') {
      // Đã load xong — gửi ngay + thêm 1 lần backup sau 300ms (phòng race condition)
      sendToProfileFrame();
      setTimeout(sendToProfileFrame, 300);
    } else {
      // Chưa load xong — đợi onload
      frame.addEventListener('load', function onLoad() {
        frame.removeEventListener('load', onLoad);
        setTimeout(sendToProfileFrame, 80);
      });
    }
  } else {
    // Frame chưa xuất hiện trong DOM (openApp vừa chạy, renderWindows chưa xong)
    setTimeout(sendToProfileFrame, 350);
  }
});