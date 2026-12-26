/* ============================================================
   A3K64 — Sơ đồ chỗ ngồi — Vanilla JS (port 1:1 từ React/TSX)
   Không cần React, không cần Babel, không cần bước build.
*/

/* Đồng bộ accent với desktop và các tab cùng origin. */
(function initSeatingAccent() {
  const keys = ['desktop-accent', 'desktop-accent-color', 'accent-color', 'accent', 'login-accent', 'a3k64-accent'];
  const colors = { blue:'#2563eb', violet:'#7c3aed', pink:'#db2777', green:'#059669', amber:'#d97706', red:'#dc2626' };
  const fallback = '#14b8a6';

  function normalize(value) {
    if (typeof value !== 'string') return null;
    let color = value.trim().toLowerCase();
    color = colors[color] || color;
    if (/^#[0-9a-f]{3}$/.test(color)) {
      color = '#' + [...color.slice(1)].map(c => c + c).join('');
    }
    return /^#[0-9a-f]{6}$/.test(color) ? color : null;
  }

  function read() {
    try {
      for (const key of keys) {
        const color = normalize(localStorage.getItem(key));
        if (color) return color;
      }
    } catch (_) {}
    return fallback;
  }

  function apply(value) {
    const color = normalize(value);
    if (!color) return;
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style) return;
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    const hover = '#' + rgb.map(c => Math.round(c * .91).toString(16).padStart(2, '0')).join('');
    const linear = rgb.map(c => {
      c /= 255;
      return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
    });
    const luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    const style = document.documentElement.style;
    style.setProperty('--a3-accent', color);
    style.setProperty('--a3-accent-rgb', rgb.join(', '));
    style.setProperty('--a3-accent-hover', hover);
    style.setProperty('--a3-accent-soft', `rgba(${rgb.join(', ')}, .14)`);
    style.setProperty('--a3-accent-border', `rgba(${rgb.join(', ')}, .4)`);
    style.setProperty('--a3-accent-contrast', luminance > .179 ? '#000000' : '#ffffff');
  }

  function applyModuleTheme(rawTheme) {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const raw = String(rawTheme || localStorage.getItem('desktop-theme') || localStorage.getItem('login-theme') || localStorage.getItem('theme-mode') || localStorage.getItem('a3k64-theme') || 'light').trim().toLowerCase();
    const resolved = (raw === 'auto' || raw === 'system')
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : (['dark', 'toi', 'tối'].includes(raw) ? 'dark' : 'light');
    document.documentElement.dataset.theme = resolved;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.documentElement.classList.toggle('theme-light', resolved === 'light');
    document.documentElement.style.colorScheme = resolved;
  }

  apply(read());
  window.addEventListener('message', event => {
    if (event.origin && event.origin !== 'null' && typeof location !== 'undefined' && location.origin && location.origin !== 'null' && event.origin !== location.origin) return;
    const data = event.data;
    if (!data) return;
    if (['a3-accent-sync', 'a3k64-accent-sync'].includes(data.type)) {
      if (data.accent || data.color) apply(data.accent || data.color);
      if (data.theme) applyModuleTheme(data.theme);
    } else if (data.type === 'a3k64-theme-change' || data.type === 'theme_change') {
      if (data.theme) applyModuleTheme(data.theme);
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === null || keys.includes(event.key)) apply(read());
    if (event.key === null || ['desktop-theme', 'login-theme', 'login-theme-mode', 'theme-mode', 'theme', 'a3k64-theme'].includes(event.key)) applyModuleTheme();
  });
})();

/* ---------- Storage keys ---------- */
const SEAT_DB_KEY          = 'a3k64-seating-sheet-local-db-v1';
const SEAT_CURRENT_KEY     = 'a3k64-seating-sheet-current-id-v1';
const SEAT_PUBLISH_PREFIX  = 'a3k64-seating-publish-lite-v1:';
const SEAT_LOCKED_KEY      = 'a3k64-seating-locked-students-v1';

/* ---------- Dữ liệu mặc định — lưới trống (chờ tải từ backend) ---------- */
const SEAT_DEFAULT = {
  left:  Array.from({ length: 7 }, () => ['', '', '', '']),
  right: Array.from({ length: 7 }, () => ['', '', '', '']),
};

/* ---------- Cấu hình phòng (cửa sổ / cửa / nhãn hàng trước) ----------
 * Khác lớp khác phòng thì vị trí cửa sổ, cửa, hoặc tên nhãn (BÀN GV/BẢNG/
 * CỬA RA VÀO) có thể khác nhau — nên để dữ liệu-hoá thay vì hardcode.
 * Lưu kèm trong layout.room của mỗi sơ đồ (đã có cột room_json ở backend). */
const SEAT_DEFAULT_ROOM = {
  windows: {
    left:  [{ top: 14, height: 90 }, { top: 61, height: 90 }],
    right: [{ top: 9,  height: 90 }, { top: 37, height: 90 }],
  },
  door: { side: 'right', top: 74, height: 108 },
  front: [
    { key: 'teacher',    icon: 'desk',       label: 'BÀN GV' },
    { key: 'board-label',icon: 'blackboard', label: 'BẢNG' },
    { key: 'door',       icon: 'doorOpen',   label: 'CỬA RA VÀO' },
  ],
};
function cloneRoom(r) { return JSON.parse(JSON.stringify(r)); }
function clampNum(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
function normalizeWindowList(list, fallback) {
  const src = Array.isArray(list) ? list : fallback;
  return src.slice(0, 4).map((w, i) => ({
    top:    clampNum(w && w.top,    2, 96, fallback[i]?.top || (10 + i * 25)),
    height: clampNum(w && w.height, 30, 260, fallback[i]?.height || 90),
  }));
}
function normalizeRoom(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const windows = r.windows && typeof r.windows === 'object' ? r.windows : {};
  const door = r.door && typeof r.door === 'object' ? r.door : {};
  const front = Array.isArray(r.front) && r.front.length ? r.front : null;
  return {
    windows: {
      left:  normalizeWindowList(windows.left,  SEAT_DEFAULT_ROOM.windows.left),
      right: normalizeWindowList(windows.right, SEAT_DEFAULT_ROOM.windows.right),
    },
    door: {
      side:   door.side === 'left' ? 'left' : 'right',
      top:    clampNum(door.top,    2, 96,  SEAT_DEFAULT_ROOM.door.top),
      height: clampNum(door.height, 30, 260, SEAT_DEFAULT_ROOM.door.height),
    },
    front: (front || SEAT_DEFAULT_ROOM.front).slice(0, 3).map((f, i) => ({
      key:   String(f?.key || SEAT_DEFAULT_ROOM.front[i]?.key || `slot${i}`),
      icon:  String(f?.icon || SEAT_DEFAULT_ROOM.front[i]?.icon || 'desk'),
      label: String(f?.label || SEAT_DEFAULT_ROOM.front[i]?.label || ''),
    })),
  };
}

/* ---------- Danh sách lớp: lấy từ database, KHÔNG ghi cứng tên trong mã ---------- *
 * Sơ đồ lưu TÊN NGẮN (vd "X Tên"). Họ tên đầy đủ tải từ action getStudents
 * (phải đăng nhập) rồi tự khớp với tên ngắn đang có trong sơ đồ.             */
const SEAT_ROSTER_KEY = 'a3k64-seating-roster-v1';
const SEAT_FULL_NAME = {};        // tên ngắn → họ tên đầy đủ
const SEAT_STUDENTS = [];         // mỗi học sinh đúng 1 tên ngắn, sắp theo tiếng Việt
let seatRoster = [];              // họ tên đầy đủ của cả lớp
const seatSeenNames = new Set();  // mọi tên ngắn từng thấy trong các sơ đồ
let seatRosterSig = '';
try {
  const saved = JSON.parse(localStorage.getItem(SEAT_ROSTER_KEY) || 'null');
  if (Array.isArray(saved?.roster)) seatRoster = saved.roster;
  (Array.isArray(saved?.seen) ? saved.seen : []).forEach(n => seatSeenNames.add(n));
} catch (_) {}
function writeSeatRoster() {
  try { localStorage.setItem(SEAT_ROSTER_KEY, JSON.stringify({ roster: seatRoster, seen: [...seatSeenNames] })); } catch (_) {}
}

/** Trả họ tên đầy đủ từ tên ngắn. Fallback về chính tên ngắn nếu không tìm thấy. */
function seatFullName(shortName) {
  const s = String(shortName || '').trim();
  return SEAT_FULL_NAME[s] || s;
}

function seatFold(v) { return String(v || '').normalize('NFC').toLowerCase().trim(); }
function seatTokens(v, fold = seatFold) { return fold(v).split(/\s+/).filter(Boolean); }

/* Những họ tên có thể ứng với một tên ngắn. So có dấu trước (để phân biệt 2 tên
 * chỉ khác dấu), không thấy ai mới bỏ dấu. */
function seatNameCandidates(shortName, roster) {
  for (const fold of [seatFold, seatNorm]) {
    const want = seatTokens(shortName, fold);
    if (!want.length) return [];
    const hits = roster.filter(full => {
      const t = seatTokens(full, fold);
      if (t.join(' ') === want.join(' ')) return true;
      if (t[t.length - 1] !== want[want.length - 1]) return false;
      if (want.length === 1) return true;
      if (want.length === 2) {   // "A Tên" (chữ cái đầu) hoặc "Đệm Tên"
        const hint = want[0], rest = t.slice(0, -1);
        return hint.length === 1 ? rest.some(w => w[0] === hint) : rest.includes(hint);
      }
      return t.slice(-want.length).join(' ') === want.join(' ');
    });
    if (hits.length) return hits;
  }
  return [];
}

/* Gán tên ngắn cho học sinh: tên ít khả năng nhất gán trước; còn trùng thì chọn
 * người có họ tên ngắn hơn (người kia thường đã có tên gọi riêng). */
function seatMatchNames(names, byFull) {
  let pending = names.map(n => ({ n, all: seatNameCandidates(n, seatRoster) }));
  for (;;) {
    pending.forEach(x => { x.free = x.all.filter(f => !byFull.has(f)); });
    pending = pending.filter(x => x.free.length);
    if (!pending.length) return;
    pending.sort((a, b) => a.free.length - b.free.length
      || seatTokens(b.n).length - seatTokens(a.n).length
      || a.n.localeCompare(b.n, 'vi'));
    const next = pending.shift();
    byFull.set([...next.free].sort((a, b) => seatTokens(a).length - seatTokens(b).length)[0], next.n);
  }
}

/* Dựng lại SEAT_FULL_NAME / SEAT_STUDENTS theo sơ đồ đang hiển thị. */
function syncSeatRoster(state) {
  const placed = [...new Set([...state.left.flat(), ...state.right.flat()]
    .map(n => String(n || '').trim()).filter(Boolean))];
  const seenBefore = seatSeenNames.size;
  placed.forEach(n => seatSeenNames.add(n));
  if (seatSeenNames.size !== seenBefore) writeSeatRoster();

  const sig = JSON.stringify([placed, seatSeenNames.size, seatRoster]);
  if (sig === seatRosterSig) return;
  seatRosterSig = sig;

  const byFull = new Map();
  seatMatchNames(placed, byFull);
  seatMatchNames([...seatSeenNames].filter(n => !placed.includes(n)), byFull);
  // Học sinh chưa có tên gọi: dùng dạng ngắn nhất mà vẫn chỉ đúng một người.
  seatRoster.forEach(full => {
    if (byFull.has(full)) return;
    const t = full.split(/\s+/);
    const given = t[t.length - 1], mid = t[t.length - 2];
    const used = new Set(byFull.values());
    const options = [given, mid && `${mid[0]} ${given}`, mid && `${mid} ${given}`];
    byFull.set(full, options.find(o => o && !used.has(o) && seatNameCandidates(o, seatRoster).length === 1) || full);
  });

  Object.keys(SEAT_FULL_NAME).forEach(k => delete SEAT_FULL_NAME[k]);
  byFull.forEach((short, full) => { SEAT_FULL_NAME[short] = full; });
  // Chưa tải được danh sách lớp thì vẫn giữ các tên đã biết, để bỏ xếp chỗ không bị mất tên.
  const names = seatRoster.length ? [...byFull.values()] : [...seatSeenNames];
  SEAT_STUDENTS.splice(0, SEAT_STUDENTS.length, ...names.sort((a, b) => a.localeCompare(b, 'vi')));
}

async function loadSeatRoster() {
  const json = await fetchFromGas({ action: 'getStudents' });
  const count = new Map();
  const names = (Array.isArray(json?.data) ? json.data : [])
    .map(s => String(s.full_name || s.name || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map(n => { const k = (count.get(n) || 0) + 1; count.set(n, k); return k > 1 ? `${n} ${k}` : n; });
  if (!names.length) return;
  seatRoster = names;
  writeSeatRoster();
}

/* ---------- Pure helpers ---------- */
function seatNorm(v) {
  return String(v || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').trim();
}
function cloneState(s) {
  return { left: s.left.map(r => r.slice()), right: s.right.map(r => r.slice()) };
}
function normalizeRows(rows) {
  const norm = (Array.isArray(rows) ? rows : []).map(row => {
    const next = Array.isArray(row) ? row.slice(0, 4).map(x => String(x || '').trim()) : [];
    while (next.length < 4) next.push('');
    return next;
  });
  while (norm.length < 7) norm.push(['', '', '', '']);
  return norm.slice(0, 7);
}
function loadSeatState() {
  // Stale-while-revalidate: hiện ngay dữ liệu đã cache từ lần trước (DB local),
  // boot() sẽ fetch GAS ngầm và cập nhật nếu có thay đổi.
  // Chỉ dùng lưới trống khi chưa từng có sơ đồ nào được lưu.
  try {
    const savedId = localStorage.getItem(SEAT_CURRENT_KEY);
    const items = readDb();
    const cached = savedId
      ? items.find(i => i.id === savedId) || items.find(i => i.isActive ?? i.active) || items[0]
      : items.find(i => i.isActive ?? i.active) || items[0];
    if (cached?.layout?.seats) {
      const seats = cached.layout.seats;
      if (seats.left && seats.right) {
        return { left: normalizeRows(seats.left), right: normalizeRows(seats.right) };
      }
    }
  } catch (e) { /* ignore */ }
  return cloneState(SEAT_DEFAULT);
}
function findSeat(state, name) {
  const want = seatNorm(name);
  for (const side of ['left', 'right']) {
    for (let row = 0; row < state[side].length; row++) {
      for (let seat = 0; seat < state[side][row].length; seat++) {
        if (seatNorm(state[side][row][seat]) === want) return { side, row, seat };
      }
    }
  }
  return null;
}
function seatAt(state, pos) { return state[pos.side][pos.row]?.[pos.seat] || ''; }
function withSeatSet(state, pos, value) {
  const next = cloneState(state);
  next[pos.side][pos.row][pos.seat] = value;
  return next;
}
function withSeatMove(state, payload, target) {
  let next = cloneState(state);
  const targetName = seatAt(next, target);
  if (payload.type === 'seat') {
    if (payload.pos.side === target.side && payload.pos.row === target.row && payload.pos.seat === target.seat) return next;
    next = withSeatSet(next, payload.pos, targetName);
    next = withSeatSet(next, target, payload.name);
    return next;
  }
  // type === 'student'
  const current = findSeat(next, payload.name);
  if (current) next = withSeatSet(next, current, targetName);
  next = withSeatSet(next, target, payload.name);
  return next;
}
function seatAllAssigned(state) {
  return SEAT_STUDENTS.every(name => findSeat(state, name));
}

/* ---------- Multi-sheet local DB ---------- */
function readDb() {
  try {
    const db = JSON.parse(localStorage.getItem(SEAT_DB_KEY) || '{}');
    return Array.isArray(db.items) ? db.items : [];
  } catch { return []; }
}
function writeDb(items) { localStorage.setItem(SEAT_DB_KEY, JSON.stringify({ items })); }
/** Ghi layout (seats+room) đầy đủ của 1 sơ đồ vào DB nhiều-sơ-đồ (SEAT_DB_KEY).
 *
 * Trong chế độ gas (dataSource==='gas'), SEAT_DB_KEY trước giờ chỉ được ghi
 * bởi ensureDb() (seed mặc định lúc chưa có sơ đồ nào) và bởi preload.js
 * (chỉ có metadata từ listSeatingCharts — KHÔNG có layout.seats). Nghĩa là
 * layout thật chưa từng được lưu vào DB nhiều-sơ-đồ này — mỗi lần
 * preload.js chạy lại (login/reload), nó merge dựa trên layout cũ trong
 * DB, nhưng DB chưa bao giờ có layout để mà giữ lại → sơ đồ luôn phải chờ
 * gasGetChart() xong mới có gì để hiện.
 *
 * Gọi hàm này mỗi khi vừa fetch được layout thật từ gasGetChart() (boot(),
 * applySheet(), checkAccessNow()) để lần preload/reload sau, DB đã có sẵn
 * layout mà preload.js có thể giữ lại khi merge. */
function persistLayoutToDb(id, seats, room, metaHint) {
  if (!id || !seats) return;
  const items = readDb();
  let item = items.find(i => i.id === id);
  const now = new Date().toISOString();
  if (!item) {
    item = Object.assign({ id, title: metaHint?.title || '', isActive: true, active: true, createdAt: now, updatedAt: now }, metaHint || {});
    items.push(item);
  } else if (metaHint) {
    if (metaHint.title != null) item.title = metaHint.title;
    if (metaHint.version != null) item.version = metaHint.version;
    if (metaHint.active != null || metaHint.isActive != null) {
      const act = Boolean(metaHint.isActive ?? metaHint.active);
      item.isActive = act;
      item.active = act;
    }
  }
  item.layout = { seats, room: room || item.layout?.room || cloneRoom(SEAT_DEFAULT_ROOM), exportedAt: now };
  item.updatedAt = now;
  writeDb(items);
}
function ensureDb(seats) {
  let items = readDb();
  if (items.length) return items;
  const now = new Date().toISOString();
  const item = { id: `seat_${Date.now()}`, title: 'Sơ đồ 1', active: true, createdAt: now, updatedAt: now, layout: { seats, room: cloneRoom(SEAT_DEFAULT_ROOM), exportedAt: now } };
  items = [item];
  writeDb(items);
  localStorage.setItem(SEAT_CURRENT_KEY, item.id);
  return items;
}
function currentSheetId(sheets) {
  return localStorage.getItem(SEAT_CURRENT_KEY) || sheets.find(i => i.isActive ?? i.active)?.id || sheets[0]?.id || '';
}

function saveSheet(sheets, id, title, seats, room) {
  const items = sheets.length ? sheets.slice() : ensureDb(seats);
  const now = new Date().toISOString();
  let item = id ? items.find(i => i.id === id) : undefined;
  const roomToSave = room || item?.layout?.room || cloneRoom(SEAT_DEFAULT_ROOM);
  if (item) {
    item.title = title; item.layout = { seats, room: roomToSave, exportedAt: now }; item.updatedAt = now;
    item.isActive = true;
    item.active = true;
  } else {
    item = { id: `seat_${Date.now()}`, title, isActive: true, active: true, createdAt: now, updatedAt: now, layout: { seats, room: roomToSave, exportedAt: now } };
    items.push(item);
  }
  items.forEach(i => {
    const activeVal = i.id === item.id;
    i.isActive = activeVal;
    i.active = activeVal;
  });
  writeDb(items);
  localStorage.setItem(SEAT_CURRENT_KEY, item.id);
  return { items, item };
}
/* ---------- Khoá chỗ ngồi từng học sinh (phạm vi theo từng sơ đồ) ----------
 * Học sinh đã "ok chỗ" thì khoá lại — nút Random sẽ bỏ qua, kéo-thả cũng
 * chặn luôn (không tự dưng bị đẩy đi khi người khác chỉnh sửa). Lưu local
 * theo từng sheetId để Reset / xoá sơ đồ chỉ tác động đúng sơ đồ đó. */
function readAllLockedMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEAT_LOCKED_KEY) || 'null');
    if (Array.isArray(raw)) return { __legacy: raw.filter(Boolean) };
    if (raw && typeof raw === 'object') return raw;
  } catch { /* ignore */ }
  return {};
}
function loadLockedStudents(sheetId) {
  const key = sheetId || '__default';
  const map = readAllLockedMap();
  if (Array.isArray(map[key])) return new Set(map[key].filter(Boolean));
  if (Array.isArray(map.__legacy)) return new Set(map.__legacy.filter(Boolean));
  return new Set();
}
function saveLockedStudents(sheetId, set) {
  try {
    const key = sheetId || '__default';
    const map = readAllLockedMap();
    delete map.__legacy;
    map[key] = Array.from(set || []);
    localStorage.setItem(SEAT_LOCKED_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}
function deleteLockedStudents(sheetId) {
  if (!sheetId) return;
  try {
    const map = readAllLockedMap();
    if (Object.prototype.hasOwnProperty.call(map, sheetId)) {
      delete map[sheetId];
      localStorage.setItem(SEAT_LOCKED_KEY, JSON.stringify(map));
    }
  } catch { /* ignore */ }
}
function publishKey(id) { return `${SEAT_PUBLISH_PREFIX}${id}`; }
function readPublish(id) {
  try { return JSON.parse(localStorage.getItem(publishKey(id)) || 'null') || { status: 'private' }; }
  catch { return { status: 'private' }; }
}
function writePublish(id, config) { localStorage.setItem(publishKey(id), JSON.stringify(config)); }

/* ============================================================
   GAS API — sơ đồ chỗ ngồi thật sự lưu lên Google Sheets tại đây.
   Trước đây file này CHỈ đọc/ghi localStorage nên "sửa" trông như
   thành công nhưng không hề lên Sheet — người khác mở lại/đồng bộ
   lại thì mất. dataSource='gas' khi có gasUrl và load lần đầu OK,
   ngược lại rơi về 'local' (localStorage) như hành vi cũ.
*/
let gasUrl     = null;
let dataSource = 'local'; // 'local' | 'gas'
let userRole   = null;    // role của người đang đăng nhập (từ desktop session)

// Chỉ GVCN, lớp trưởng và admin được sửa sơ đồ / xem sơ đồ khi đang riêng tư.
// Khớp với quyền phía backend (seatingCanEdit trong worker.js) —
// seatRoleNorm bỏ dấu/gạch dưới nên 'lop_truong' và 'loptruong' đều thành 'loptruong'.
const SEAT_EDIT_ROLES = ['gvcn', 'loptruong', 'admin'];
function seatRoleNorm(v) {
  return String(v || '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '');
}
function canEditSeating() { return SEAT_EDIT_ROLES.includes(seatRoleNorm(userRole)); }

// Kiểm tra người dùng hiện tại có trong danh sách xem trước không.
// previewStudents là chuỗi tên phân cách bằng dấu phẩy (lưu ở backend).
// Backend lưu tên NGẮN (seat_name) nhưng userName trong session là tên ĐẦY ĐỦ
// → so khớp theo cả hai chiều:
//   (1) seatNorm(entry) === seatNorm(userName)           — entry là tên đầy đủ
//   (2) seatNorm(seatFullName(entry)) === seatNorm(userName) — entry là tên ngắn → tra mapping lấy full
//   (3) seatNorm(entry) khớp với seatNorm của tên ngắn nào có full-name = userName — ngược lại
function isInPreviewList(previewStudents) {
  if (!userName) return false;
  const wantNorm = seatNorm(userName);
  // Tập các norm của tên ngắn mà full-name khớp với userName (tra ngược SEAT_FULL_NAME)
  const shortNormsForUser = Object.entries(SEAT_FULL_NAME)
    .filter(([, full]) => seatNorm(full) === wantNorm)
    .map(([short]) => seatNorm(short));

  return String(previewStudents || '').split(',')
    .map(n => n.trim()).filter(Boolean)
    .some(n => {
      const nNorm = seatNorm(n);
      // (1) entry khớp trực tiếp với userName (tên đầy đủ)
      if (nNorm === wantNorm) return true;
      // (2) entry là tên ngắn → tra mapping lấy full rồi so
      if (seatNorm(seatFullName(n)) === wantNorm) return true;
      // (3) entry là tên ngắn khớp với bất kỳ short-name nào của user
      if (shortNormsForUser.includes(nNorm)) return true;
      return false;
    });
}

// Người dùng hiện tại có thể xem sơ đồ không (kể cả preview)?
// - Luôn true với GVCN/lớp trưởng.
// - status='published'/'public'   → tất cả xem được.
// - status='preview'/'restricted' → chỉ những ai trong previewStudents.
// - status='private'              → chỉ GVCN/lớp trưởng (đã bắt ở trên).
//
// Worker (Cloudflare) dùng: 'private' | 'restricted' | 'public'
// UI frontend dùng:         'private' | 'preview'    | 'published'
// Hai helper dưới đây dịch qua lại — mọi chỗ so sánh dùng CANONICAL_STATUS
// (giá trị UI) nhờ seatStatusFromApi(); mọi chỗ gửi lên backend dùng
// seatStatusToApi() để worker không fallback về 'private'.

/** UI-label → API-value (gửi lên worker) */
function seatStatusToApi(uiStatus) {
  if (uiStatus === 'published') return 'public';
  if (uiStatus === 'preview')   return 'restricted';
  return 'private'; // 'private' giữ nguyên
}

/** API-value → UI-label (nhận từ worker) */
function seatStatusFromApi(apiStatus) {
  if (apiStatus === 'public')      return 'published';
  if (apiStatus === 'restricted')  return 'preview';
  return 'private'; // 'private' hoặc giá trị lạ
}

function canViewSeating(status, previewStudents, access) {
  if (canEditSeating()) return true;
  if (access && access.allowed === true) return true;
  if (access && access.allowed === false) return false;
  if (status === 'published') return true;
  if (status === 'preview') return isInPreviewList(previewStudents);
  return false;
}

// Polling: chỉ áp dụng cho người KHÔNG phải gvcn/lop_truong — họ luôn xem/sửa
// được nên không cần tự mở/tự khoá. Với người xem thường: cứ 10 giây kiểm
// tra lại trạng thái công bố — nếu đang bị chặn mà giờ đã công bố thì tự mở
// ra; nếu đang xem bình thường mà bị chuyển về riêng tư (GVCN khoá lại) thì
// khoá ngay, không cần đợi người dùng thao tác hay tải lại trang.
const SEAT_ACCESS_POLL_SECONDS = 10;
let seatAccessCountdown = SEAT_ACCESS_POLL_SECONDS;
let seatAccessPollTimer = null;

function readSeatingToken() {
  try {
    const session = sessionStorage.getItem('a3k64-session-token');
    if (session) return session;
    const saved = JSON.parse(localStorage.getItem('a3k64-session-token') || 'null');
    return saved && saved.token && !(saved.expiresAt && Date.now() > saved.expiresAt) ? saved.token : '';
  } catch { return ''; }
}
async function fetchFromGas(params = {}) {
  if (!gasUrl) throw new Error('Thiếu địa chỉ kết nối máy chủ.');
  const url = new URL(gasUrl);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  url.searchParams.set('t', String(Date.now()));
  const token = readSeatingToken();
  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json();
  if (!json || typeof json !== 'object') {
    throw new Error('Phản hồi máy chủ không hợp lệ.');
  }
  if (json.ok === false && !json.restricted && !json.conflict) {
    const err = new Error(json.error || 'Yêu cầu thất bại.');
    err.code = json.code || 'API_ERROR';
    err.payload = json;
    throw err;
  }
  return json;
}
async function postToGas(action, payload = {}) {
  if (!gasUrl) throw new Error('Thiếu địa chỉ kết nối máy chủ.');
  const body = JSON.stringify({ action, ...payload });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);
  let res;
  try {
    const token = readSeatingToken();
    res = await fetch(gasUrl, {
      method: 'POST',
      body,
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json();
  if (!json || typeof json !== 'object') {
    throw new Error('Phản hồi máy chủ không hợp lệ.');
  }
  if (json.ok === false && !json.restricted && !json.conflict) {
    const err = new Error(json.error || 'Thao tác thất bại.');
    err.code = json.code || 'API_ERROR';
    err.payload = json;
    throw err;
  }
  return json;
}
function gasData(json) { return json?.data || json || {}; }

async function gasListCharts() {
  const data = gasData(await fetchFromGas({ action: 'listSeatingCharts', role: userRole || '' }));
  return Array.isArray(data.charts) ? data.charts : [];
}
// Trả cả cờ restricted + status: khi sơ đồ đang riêng tư và người xem không
// đủ quyền, backend từ chối trả layout thật (chặn ngay ở API, không chỉ ẩn
// UI) — chart sẽ là null nhưng restricted=true để boot()/applySheet() biết
// lý do và không hiểu lầm là lỗi mạng.
async function gasGetChart(id) {
  const json = await fetchFromGas({ action: 'getSeatingChart', id: id || '', role: userRole || '' });
  const data = gasData(json);
  const rawStatus = json?.status || data.status || '';
  return { chart: data.chart || null, restricted: !!(json?.restricted || data.restricted), status: seatStatusFromApi(rawStatus) };
}
async function gasSaveChart(id, title, seats, room, opts = {}) {
  const body = {
    id: id || '',
    title,
    layout: { seats, room: room || cloneRoom(SEAT_DEFAULT_ROOM) },
    makeActive: opts.makeActive !== false,
    role: userRole || '',
    actor: { name: userName, role: userRole },
  };
  if (id && Number(opts.expectedVersion) > 0) {
    body.expectedVersion = Number(opts.expectedVersion);
  }
  try {
    const json = await postToGas('saveSeatingChart', body);
    const data = gasData(json);
    if (json?.conflict || data?.conflict) {
      return {
        chart: null,
        conflict: true,
        serverVersion: json?.serverVersion ?? data?.serverVersion ?? null,
        error: json?.error || data?.error || 'Sơ đồ đã được người khác cập nhật.',
      };
    }
    return { chart: data.chart || null, conflict: false, error: json?.ok === false ? (json.error || '') : (data.error || '') };
  } catch (err) {
    return { chart: null, conflict: false, error: err?.message || 'Lỗi kết nối máy chủ.' };
  }
}
async function gasGetAccess(chartId, chartTitle) {
  const data = gasData(await fetchFromGas({ action: 'getSeatingAccess', chartId: chartId || '', chartTitle: chartTitle || '', role: userRole || '' }));
  const acc = data.access || { status: 'private' };
  return { ...acc, status: seatStatusFromApi(acc.status || 'private') };
}
// Gộp getSeatingChart + getSeatingAccess thành 1 request duy nhất.
// Backend trả { chart, access, restricted?, status? } — giảm từ 2 GAS call
// (~6-8s) xuống còn 1 call (~3-4s). Fallback về 2 call riêng nếu backend
// chưa hỗ trợ action này (data.chart === undefined && data.access === undefined).
async function gasGetChartWithAccess(id, chartTitle) {
  let json;
  try {
    json = await fetchFromGas({ action: 'getSeatingChartWithAccess', id: id || '', chartTitle: chartTitle || '', role: userRole || '' });
  } catch (err) {
    if (err && err.code === 'API_ERROR' && /unknown|action|not found/i.test(String(err.message || ''))) return null;
    throw err;
  }
  const data = gasData(json);
  // Nếu backend chưa hỗ trợ action mới → trả null để caller fallback
  if (data.chart === undefined && data.access === undefined && !data.restricted) return null;
  const rawAccess = data.access || { status: 'private' };
  const rawStatus = json?.status || data.status || '';
  return {
    chart: data.chart || null,
    access: { ...rawAccess, status: seatStatusFromApi(rawAccess.status || 'private') },
    restricted: !!(json?.restricted || data.restricted),
    status: seatStatusFromApi(rawStatus),
  };
}
async function gasSaveAccess(chartId, chartTitle, status, previewStudents) {
  try {
    const json = await postToGas('saveSeatingAccess', {
      chartId: chartId || '', chartTitle: chartTitle || '', status: seatStatusToApi(status),
      previewStudents: previewStudents || '',
      role: userRole || '', actor: { name: userName, role: userRole },
    });
    const data = gasData(json);
    const rawAcc = data.access || null;
    const normAcc = rawAcc ? { ...rawAcc, status: seatStatusFromApi(rawAcc.status || 'private') } : null;
    return { access: normAcc, error: json?.error || data.error || null };
  } catch (err) {
    return { access: null, error: err?.message || 'Lỗi kết nối máy chủ.' };
  }
}

/* ---------- App state ---------- */
let seatState      = loadSeatState();
let sheets         = ensureDb(seatState);       // fallback cục bộ, ghi đè bằng dữ liệu GAS trong boot() nếu có
let currentId      = currentSheetId(sheets);
let currentVersion = Number(sheets.find(i => i.id === currentId)?.version || 0);
let publishConfig  = readPublish(currentId);
let roomConfig     = normalizeRoom(sheets.find(i => i.id === currentId)?.layout?.room);
let query          = '';
let editMode       = false;
let selectOpen     = false;
let modal          = null;   // null | 'create' | 'publish' | 'manage' | 'sheets'
let modalOpening   = false;  // true trong lượt render() đầu tiên sau openModal() — kích hoạt fade-in
let modalCloseTimer = null;  // timer fade-out của closeModal()
let dragPayload    = null;   // { type, name, pos? }
let dragFrontIndex = null;   // index đang kéo trong hàng BÀN GV/BẢNG/CỬA
let selectedPayload = null;  // { type, name, pos? } — chạm để chọn trên màn hình cảm ứng
let selectedFrontIndex = null;
let roomDrag        = null;  // di chuyển tự do cửa sổ/cửa bằng pointer
let roomResize       = null; // đổi kích thước cửa sổ/cửa bằng pointer
let sidebarCollapsed = false; // true khi người dùng ẩn sidebar
// Mobile: gộp toàn bộ .seat-tools (chọn sơ đồ, tìm kiếm, bật sửa, icon
// phụ, hành động chính) vào 1 drawer thu gọn sau nút "Công cụ" để board
// có nhiều chỗ hơn trên màn hẹp — xem @media(max-width:600px) seating.css
let mobileToolsOpen = false;
let lockedStudents  = loadLockedStudents(currentId); // Set<string> — tên học sinh đã khoá chỗ trong sơ đồ hiện tại

/* ---------- Tự động lưu ----------
 * Mọi thay đổi (kéo-thả, random, reset, đổi cửa/cửa sổ...) không cần bấm
 * "Lưu sơ đồ" nữa — tự lưu ngầm sau một nhịp ngắn (debounce) để gộp nhiều
 * thao tác liên tiếp lại thành 1 lần lưu, tránh spam request lên Sheet. */
const SEAT_AUTOSAVE_DELAY_MS = 900;
let isDirty             = false;  // có thay đổi chưa được lưu (kể cả đang trong lúc debounce)
let isSavingNow         = false;
let autosaveTimer       = null;
let dirtyGeneration     = 0;      // tăng mỗi markDirty() để lần lưu cũ không xoá nhầm cờ dirty của sửa mới
let pendingSaveRequested = false;
let pendingSaveLoud      = false;
let conflictPromptOpen   = false;

/* User from desktop session */
function readDesktopUser() {
  try {
    return JSON.parse(sessionStorage.getItem('a3k64-user') || localStorage.getItem('a3k64-user') || 'null');
  } catch { return null; }
}
function readDesktopUserName(u) {
  const user = u || readDesktopUser();
  return user?.displayName || user?.fullName || user?.name || user?.username || null;
}
let desktopUser = readDesktopUser();
let userName    = readDesktopUserName(desktopUser);


/* ---------- Thông báo (sidebar) ---------- */
/* showToast → A3Notify (notify.js). Giữ tên hàm để không đổi các call site */
/* Đánh dấu vừa có thay đổi, hẹn giờ tự lưu (debounce). Gọi sau mọi thao tác
 * sửa sơ đồ (kéo-thả ghế, random, reset, đổi cửa/cửa sổ/hàng đầu lớp...). */
function markDirty() {
  dirtyGeneration += 1;
  isDirty = true;
  updateSaveStatus();
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(runAutosave, SEAT_AUTOSAVE_DELAY_MS);
}
async function runAutosave() {
  if (!canEditSeating() || !isDirty) return;
  await handleSaveSheet(true); // silent — không hiện toast, chỉ đổi trạng thái nút Lưu
}
function saveStatusLabel() {
  if (isSavingNow) return 'Đang lưu...';
  if (isDirty)     return 'Chưa lưu xong...';
  return 'Đã lưu';
}
/* Cập nhật riêng nút Lưu (không render() lại toàn bộ) để không mất focus
 * ô tìm kiếm hay làm gián đoạn thao tác đang dở của người dùng. */
function updateSaveStatus() {
  const btn = document.getElementById('btn-save');
  if (btn) btn.innerHTML = `${seatIcon('save', 18)} ${saveStatusLabel()}`;
}

/* Cảnh báo khi đóng/tải lại trang mà vẫn còn thay đổi chưa lưu xong (ví dụ
 * vừa sửa xong, tự lưu chưa kịp chạy hết debounce hoặc mạng đang chậm).
 * Với các cửa sổ desktop tự chế (không phải tab trình duyệt thật) do shell
 * bên ngoài quản lý nút "X", hãy gọi window.a3k64SeatingConfirmClose()
 * trước khi đóng để hỏi người dùng có muốn chờ lưu xong hay đóng luôn. */
window.addEventListener('beforeunload', (e) => {
  if (isDirty) { e.preventDefault(); e.returnValue = ''; }
});
window.a3k64SeatingConfirmClose = function () {
  if (!isDirty) return true; // đã lưu xong — đóng thoải mái
  const wantClose = window.confirm(
    'Sơ đồ vừa sửa đang được tự lưu — chưa xong. Bấm OK để đóng luôn (có thể mất vài thay đổi mới nhất), Huỷ để ở lại chờ lưu xong.'
  );
  if (!wantClose) { handleSaveSheet(true); return false; } // ở lại, đẩy lưu ngay cho nhanh xong
  return true; // đồng ý đóng dù chưa chắc lưu kịp
};

function showToast(msg, type) {
  if (window.A3Notify) {
    window.A3Notify.show(msg, { type: type || 'info' });
  } else {
    console.info('[A3K64]', msg);
  }
}

/* ============================================================
   RENDER — one big re-render, patching only what changed
*/
function render() {
  const root = document.getElementById('seating-root');
  if (!root) return;

  syncSeatRoster(seatState);
  const editable = canEditSeating();
  const status = publishConfig.status || 'private';
  const previewStudents = publishConfig.previewStudents || publishConfig.preview_students || '';

  // Không đủ quyền xem → màn hình chặn.
  if (!canViewSeating(status, previewStudents, publishConfig)) {
    if (modal) modal = null;
    root.innerHTML = renderSeatBlocked(status);
    bindBlockedEvents();
    return;
  }
  // Người xem thường (không sửa được) không có lý do gì để mở modal quản lý.
  if (!editable && modal) modal = null;

  const currentTitle = sheets.find(i => i.id === currentId)?.title || 'Sơ đồ 1';
  const q = seatNorm(query);
  const unassignedStudents = SEAT_STUDENTS.filter(name => !findSeat(seatState, name));
  const filteredStudents = unassignedStudents.filter(name => !q || seatNorm(name).includes(q));

  root.innerHTML = `
<div class="seat-app">
  <!-- ── Toolbar ── -->
  <div class="seat-toolbar${mobileToolsOpen ? ' mobile-tools-open' : ''}">
    <div class="seat-heading">
      <div>
        <h1>SƠ ĐỒ CHỖ NGỒI LỚP 12A3</h1>
        <p>${editable ? '' : 'Đang xem ở chế độ chỉ đọc.'}</p>
      </div>
      <!-- Chỉ hiện trên mobile (CSS) — gộp toàn bộ .seat-tools vào 1 drawer -->
      <button id="btn-mobile-tools-toggle" class="seat-mobile-tools-toggle" title="Công cụ & cài đặt" aria-expanded="${mobileToolsOpen}">
        ${seatIcon('settings', 18)}
        <span>Công cụ</span>
        ${seatIcon('chevronDown', 14)}
      </button>
    </div>
    <div class="seat-tools">
      <!-- (a) Cụm chọn sơ đồ & quản lý -->
      <div class="seat-group seat-group-left">
        <div class="seat-select${selectOpen ? ' open' : ''}" id="sheet-select">
          <button class="seat-select-trigger" id="btn-sheet-trigger">
            ${seatIcon('layoutGrid', 18)}
            <span>${escH(currentTitle)}</span>
            ${seatIcon('chevronDown', 18)}
          </button>
          <div class="seat-select-menu">
            ${sheets.map(item => `
              <button class="seat-select-option${item.id === currentId ? ' active' : ''}" data-sheet-id="${escH(item.id)}">${escH(item.title || 'Sơ đồ')}</button>
            `).join('')}
          </div>
        </div>
        ${editable ? `<button id="btn-manage-sheets" class="seat-icon-btn" title="Quản lý sơ đồ (đổi tên / sao chép / xoá)">${seatIcon('layers', 18)}</button>` : ''}
        ${editable ? `<button id="btn-manage" class="seat-icon-btn" title="Quản lý công bố">${seatIcon('settings', 18)}</button>` : ''}
      </div>

      <!-- (b) Cụm công cụ thao tác -->
      <div class="seat-group seat-group-mid">
        <div class="seat-search-wrap">
          ${seatIcon('search', 18)}
          <input id="seat-search" value="${escH(query)}" placeholder="Tìm học sinh..." />
        </div>
        ${editable ? `<button id="btn-edit" class="seat-btn-edit${editMode ? ' active' : ''}">
          ${editMode ? seatIcon('unlock', 18) + ' Đang sửa' : seatIcon('pencil', 18) + ' Bật sửa'}
        </button>` : ''}
      </div>

      <!-- (c) Cụm tiện ích phụ — icon-only, có tooltip qua title -->
      <div class="seat-group seat-icon-group">
        ${editable ? `<button id="btn-ai-seat" class="seat-icon-btn seat-btn-ai" title="AI xếp chỗ ngồi theo yêu cầu"${editMode ? '' : ' disabled'}>${seatIcon('sparkles', 18)}</button>` : ''}
        ${editable ? `<button id="btn-random" class="seat-icon-btn" title="Sắp xếp ngẫu nhiên"${editMode ? '' : ' disabled'}>${seatIcon('shuffle', 18)}</button>` : ''}
        ${editable ? `<button id="btn-swap-side" class="seat-icon-btn" title="Đổi bên toàn bộ (trái ↔ phải, giữ nguyên khoảng cách tới lối đi)"${editMode ? '' : ' disabled'}>${seatIcon('arrowLeftRight', 18)}</button>` : ''}
        ${editable ? `<button id="btn-reset" class="seat-icon-btn" title="Khôi phục vị trí ban đầu"${editMode ? '' : ' disabled'}>${seatIcon('rotateCcw', 18)}</button>` : ''}
        <button id="btn-print" class="seat-icon-btn" title="Xuất file hoặc in A4">${seatIcon('printer', 18)}</button>
      </div>

      <!-- (d) Cụm hành động chính -->
      <div class="seat-group seat-group-actions">
        ${editable ? `<button id="btn-create" class="seat-btn-ghost">${seatIcon('plus', 18)} Tạo mới</button>` : ''}
        ${editable ? `<button id="btn-publish" class="seat-btn-badge${publishConfig.status === 'published' ? ' is-on' : publishConfig.status === 'preview' ? ' is-preview' : ''}">${seatIcon('globe', 18)} Công bố${publishConfig.status === 'published' ? ' ✓' : publishConfig.status === 'preview' ? ' 👁' : ''}</button>` : ''}
        ${editable ? `<button id="btn-save" class="seat-btn-save" title="Sơ đồ tự lưu sau mỗi thay đổi — bấm để lưu ngay">${seatIcon('save', 18)} ${saveStatusLabel()}</button>` : ''}
      </div>
    </div>
  </div>

  <!-- ── Main ── -->
  <div class="seat-main${sidebarCollapsed ? ' sidebar-collapsed' : ''}">
    <!-- Sidebar -->
    <div class="seat-side-col">
      <!-- Nút thu gọn / mở rộng sidebar — luôn hiện, kể cả khi đã collapsed -->
      <button id="btn-sidebar-toggle" class="seat-sidebar-toggle" title="${sidebarCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}">
        ${seatIcon(sidebarCollapsed ? 'sidebarExpand' : 'sidebarCollapse', 16)}
        <span>${sidebarCollapsed ? '' : 'Thu gọn'}</span>
      </button>
      ${sidebarCollapsed ? '' : `
      <aside class="seat-students">
        <div class="seat-students-head">
          <div>
            <strong>Danh sách học sinh</strong>
            <span>${unassignedStudents.length === 0 ? 'Tất cả đã có chỗ ngồi' : 'Kéo vào ô ghế để xếp chỗ'}</span>
          </div>
          <span class="seat-badge">${unassignedStudents.length}</span>
        </div>
        <div class="seat-student-list">
          ${filteredStudents.length === 0
            ? (unassignedStudents.length === 0
                ? `<div class="seat-students-note">✓ Tất cả học sinh đã có chỗ ngồi.</div>`
                : `<div class="seat-notif-empty">Không tìm thấy học sinh.</div>`)
            : filteredStudents.map(name => {
                const hit = Boolean(q && seatNorm(name).includes(q));
                const isSel = Boolean(editable && editMode && selectedPayload?.type === 'student' && selectedPayload.name === name);
                const fullN = seatFullName(name);
                return `<div class="seat-student-card${hit ? ' highlight' : ''}${isSel ? ' is-selected' : ''}" draggable="${editable && editMode}" data-student="${escH(name)}" title="${escH(fullN)}">
                  <span>${escH(name)}</span><small>${escH(fullN !== name ? fullN : 'Chưa xếp')}</small>
                </div>`;
              }).join('')
          }
        </div>
      </aside>`}
    </div>

    <!-- Cột phải: hint + board, stack dọc khi portrait -->
    <div class="seat-board-col">
    <!-- Gợi ý xoay ngang — chỉ hiện khi mobile portrait (CSS @media),
         hiện dạng dải nhỏ phía trên board chứ không thay thế board nữa -->
    <div class="seat-rotate-hint">
      ${seatIcon('rotateCcw', 16)}
      <p><strong>Gợi ý:</strong> Xoay ngang để xem rõ hơn — hoặc cuộn ngang bên dưới.</p>
    </div>

    <!-- Board — fit-to-screen bằng CSS scale, overflow:hidden -->
    <div class="seat-board-wrap">
      <div class="seat-board">
        ${renderBoardInner(editable, q, currentTitle, publishConfig)}
      </div>
    </div>
    </div><!-- /seat-board-col -->
  </div>
  ${renderModal(currentTitle, publishConfig)}
</div>
`;

  bindEvents();
  scheduleFitBoard();
}

/* Nội dung bên trong .seat-board (cửa sổ/cửa/layout ghế/front) — tách
 * riêng để có thể patch lại một mình khi chỉ đổi editMode/seatState/roomConfig,
 * KHÔNG cần render() lại toàn bộ app (mất scroll, focus, animation...). */
function renderBoardInner(editable, q, _currentTitle, _pubConfig) {
  return `
        ${roomConfig.windows.left.map((w, i) => `<div class="seat-room-window left${editable && editMode ? ' room-draggable' : ''}"
          style="top:${w.top}%;height:${w.height}px${editable && editMode ? ';touch-action:none' : ''}" data-room-type="window" data-room-side="left" data-room-index="${i}">
          ${editable && editMode ? `<span class="seat-room-resize" data-room-resize="1" style="touch-action:none"></span>` : ''}
        </div>`).join('')}
        ${roomConfig.windows.right.map((w, i) => `<div class="seat-room-window right${editable && editMode ? ' room-draggable' : ''}"
          style="top:${w.top}%;height:${w.height}px${editable && editMode ? ';touch-action:none' : ''}" data-room-type="window" data-room-side="right" data-room-index="${i}">
          ${editable && editMode ? `<span class="seat-room-resize" data-room-resize="1" style="touch-action:none"></span>` : ''}
        </div>`).join('')}
        <div class="seat-room-door ${roomConfig.door.side}${editable && editMode ? ' room-draggable' : ''}"
          style="top:${roomConfig.door.top}%;height:${roomConfig.door.height}px${editable && editMode ? ';touch-action:none' : ''}" data-room-type="door">
          ${editable && editMode ? `<span class="seat-room-resize" data-room-resize="1" style="touch-action:none"></span>` : ''}
        </div>
        <div class="seat-back-label">CUỐI LỚP</div>
        <div class="seat-layout">
          ${renderSide('left', q)}
          <div class="seat-aisle">LỐI ĐI</div>
          ${renderSide('right', q)}
        </div>
        <div class="seat-front">
          ${roomConfig.front.map((f, i) => `<span class="${(String(f.key).replace(/[^a-zA-Z0-9_-]/g, '') || 'front-slot')}${editable && editMode && selectedFrontIndex === i ? ' is-selected' : ''}"
            draggable="${editable && editMode}" data-front-index="${i}">
            <span class="seat-front-icon">${seatIcon(f.icon, 15)}</span>
            ${escH(f.label)}
          </span>`).join('')}
        </div>
        <div class="seat-approve">GVCN: Võ Thị Ngọc Tân – Đã Duyệt</div>
  `;
}

/* Patch riêng .seat-board + danh sách học sinh chưa xếp, KHÔNG đụng tới
 * toolbar/sidebar wrapper/modal state — dùng cho mọi thao tác chỉ đổi
 * seatState/roomConfig/editMode (kéo thả, random, đổi bên, khoá chỗ, bật/tắt
 * sửa, kéo cửa sổ/cửa...). Nếu có modal đang mở thì fallback render() toàn bộ
 * để không phá vỡ hiệu ứng fade của modal. */
function renderBoard() {
  if (modal) { render(); return; }
  const boardEl = document.querySelector('.seat-board');
  if (!boardEl) { render(); return; }

  const editable = canEditSeating();
  const q = seatNorm(query);
  const currentTitle = sheets.find(i => i.id === currentId)?.title || 'Sơ đồ 1';

  const wrap = document.querySelector('.seat-board-wrap');
  const scrollLeft = wrap ? wrap.scrollLeft : 0;
  const scrollTop  = wrap ? wrap.scrollTop  : 0;

  boardEl.innerHTML = renderBoardInner(editable, q, currentTitle, publishConfig);

  if (wrap) { wrap.scrollLeft = scrollLeft; wrap.scrollTop = scrollTop; }

  refreshSidebarList();
  refreshEditToolbarUI();
  bindBoardEvents();
  scheduleFitBoard();
}

/* Cập nhật nút "Bật sửa"/"Đang sửa" + trạng thái disabled của random/đổi
 * bên/khôi phục — không render() lại. */
function refreshEditToolbarUI() {
  const btnEdit = document.getElementById('btn-edit');
  if (btnEdit) {
    btnEdit.classList.toggle('active', editMode);
    btnEdit.innerHTML = editMode
      ? `${seatIcon('unlock', 18)} Đang sửa`
      : `${seatIcon('pencil', 18)} Bật sửa`;
  }
  ['btn-ai-seat', 'btn-random', 'btn-swap-side', 'btn-reset'].forEach(id => {
    const b = document.getElementById(id);
    if (b) b.toggleAttribute('disabled', !editMode);
  });
}

/* Bật/tắt chế độ sửa mà không reload cả app — chỉ patch board + toolbar. */
function toggleEditMode() {
  editMode = !editMode;
  if (!editMode) {
    selectedPayload = null;
    selectedFrontIndex = null;
  }
  if (modal) { render(); return; }
  refreshEditToolbarUI();
  renderBoard();
}

/* Cập nhật lại danh sách "học sinh chưa xếp chỗ" trong sidebar (không render()
 * lại toàn bộ sidebar/toolbar) — dùng chung cho search-input, và sau mỗi thao
 * tác đổi chỗ ngồi (renderBoard). */
function refreshSidebarList() {
  const listEl = document.querySelector('.seat-student-list');
  if (!listEl) return;
  syncSeatRoster(seatState);
  const q2 = seatNorm(query);
  const editable2 = canEditSeating();
  const unassigned = SEAT_STUDENTS.filter(n => !findSeat(seatState, n));
  const filtered   = unassigned.filter(n => !q2 || seatNorm(n).includes(q2));

  const badgeEl = document.querySelector('.seat-badge');
  if (badgeEl) badgeEl.textContent = String(unassigned.length);
  const noteEl = document.querySelector('.seat-students-head small, .seat-students-head span:not(.seat-badge)');
  if (noteEl) noteEl.textContent = unassigned.length === 0 ? 'Tất cả đã có chỗ ngồi' : 'Kéo vào ô ghế để xếp chỗ';

  if (filtered.length === 0) {
    listEl.innerHTML = unassigned.length === 0
      ? `<div class="seat-students-note">✓ Tất cả học sinh đã có chỗ ngồi.</div>`
      : `<div class="seat-notif-empty">Không tìm thấy học sinh.</div>`;
  } else {
    listEl.innerHTML = filtered.map(name => {
      const hit   = Boolean(q2 && seatNorm(name).includes(q2));
      const isSel = Boolean(editable2 && editMode && selectedPayload?.type === 'student' && selectedPayload.name === name);
      const fullN = seatFullName(name);
      return `<div class="seat-student-card${hit ? ' highlight' : ''}${isSel ? ' is-selected' : ''}" draggable="${editable2 && editMode}" data-student="${escH(name)}" title="${escH(fullN)}">
        <span>${escH(name)}</span><small>${escH(fullN !== name ? fullN : 'Chưa xếp')}</small>
      </div>`;
    }).join('');
  }
}

function escH(s) { return window.a3k64EscapeHtml(s); }   // dùng chung — xem shared/esc.js

/* ---------- Icon set (SVG inline, quy chuẩn kiểu Lucide) ---------- */
const SEAT_ICON_PATHS = {
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
  layoutGrid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  desk: '<rect x="2" y="7" width="20" height="3" rx="1"/><path d="M6 10v7M18 10v7"/><path d="M4 17h16"/>',
  blackboard: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  doorOpen: '<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4l-6 2v14l6 2V4z"/>',
  sidebarCollapse: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
  sidebarExpand: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  unlock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  lockClosed: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
  arrowLeftRight: '<path d="m16 3 4 4-4 4"/><path d="M4 7h16"/><path d="m8 21-4-4 4-4"/><path d="M20 17H4"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  trash2: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
};
function seatIcon(name, size = 18) {
  const body = SEAT_ICON_PATHS[name] || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

// Man hinh chan xem - hien cho nguoi khong phai GVCN/lop truong khi so do
// dang o trang thai rieng tu (chua cong bo).
function renderSeatBlocked(_status) {
  const switcher = sheets.length > 1 ? `
        <div class="seat-blocked-switcher" style="margin-top:12px;">
          <label style="display:grid;gap:6px;font-size:12.5px;font-weight:700;text-align:left;">Chuyển sang sơ đồ khác
            <select id="blocked-sheet-select" style="height:38px;border-radius:10px;padding:0 10px;border:1px solid var(--seat-line);background:var(--seat-card);color:var(--seat-text);font-family:inherit;font-weight:600;">
              ${sheets.map(item => `<option value="${escH(item.id)}"${item.id === currentId ? ' selected' : ''}>${escH(item.title || 'Sơ đồ')}</option>`).join('')}
            </select>
          </label>
        </div>` : '';
  return `<div class="seat-app">
    <div class="seat-blocked">
      <div class="seat-blocked-card">
        <div class="seat-blocked-icon">🔒</div>
        <h2>Sơ đồ lớp chưa được công bố</h2>
        <p>Sơ đồ chỗ ngồi đang ở chế độ riêng tư. Chỉ GVCN mới xem/sửa được lúc này — vui lòng quay lại sau khi sơ đồ được công bố.</p>
        <p class="seat-blocked-countdown">Tự động kiểm tra lại sau <b id="seat-blocked-countdown-num">${seatAccessCountdown}</b>s…</p>
        ${switcher}
      </div>
    </div>
  </div>`;
}
function bindBlockedEvents() {
  const sel = document.getElementById('blocked-sheet-select');
  if (sel) {
    sel.addEventListener('change', () => {
      const item = sheets.find(i => i.id === sel.value);
      if (item) applySheet(item);
    });
  }
}


/* Markup của MỘT ô ghế — tách riêng để render toàn bộ lưới (renderSide) và
 * patch lại một ô duy nhất (patchCells) dùng chung đúng 1 chỗ, tránh lệch. */
function renderCellHTML(side, rowIdx, seatIdx, q) {
  const name = seatState[side][rowIdx]?.[seatIdx] || '';
  const hit = Boolean(q && name && seatNorm(name).includes(q));
  // So khớp cả tên ngắn lẫn full-name với userName (tên đầy đủ trong session)
  const isSelf = Boolean(userName && name && (
    seatNorm(name) === seatNorm(userName) ||
    seatNorm(seatFullName(name)) === seatNorm(userName)
  ));
  const isLocked = Boolean(name && lockedStudents.has(name));
  const editableHere = canEditSeating() && editMode;
  const isSelected = Boolean(
    editableHere && selectedPayload?.type === 'seat' &&
    selectedPayload.pos.side === side && selectedPayload.pos.row === rowIdx && selectedPayload.pos.seat === seatIdx
  );
  const cls = [
    'seat-cell',
    name ? '' : 'empty',
    hit ? 'highlight' : '',
    isSelf ? 'self-seat' : '',
    isLocked ? 'locked' : '',
    isSelected ? 'is-selected' : '',
  ].filter(Boolean).join(' ');
  const fullName = name ? seatFullName(name) : '';
  return `<div class="${cls}"
    draggable="${editableHere && Boolean(name) && !isLocked}"
    data-side="${side}" data-row="${rowIdx}" data-seat="${seatIdx}">
    ${isSelf ? '<span class="seat-you-badge">Bạn</span>' : ''}
    ${editableHere && name ? `<button type="button" class="seat-lock-btn${isLocked ? ' is-locked' : ''}"
      data-lock-toggle="${escH(name)}" draggable="false"
      title="${isLocked ? 'Bỏ khoá chỗ ngồi' : 'Khoá chỗ ngồi (giữ nguyên khi random)'}">
      ${seatIcon(isLocked ? 'lockClosed' : 'unlock', 12)}
    </button>` : ''}
    <span class="seat-short-name">${escH(name || 'Trống')}</span>
    ${fullName && fullName !== name ? `<span class="seat-full-name">${escH(fullName)}</span>` : ''}
  </div>`;
}

function renderSide(side, q) {
  return `<div class="seat-side" data-side="${side}">
    ${seatState[side].map((row, rowIdx) => `
      <div class="seat-row">
        ${row.map((_name, seatIdx) => renderCellHTML(side, rowIdx, seatIdx, q)).join('')}
      </div>`).join('')}
  </div>`;
}

function renderModal(currentTitle, publishConfig) {
  if (!modal) return '';
  const isPublished = publishConfig.status === 'published';

  if (modal === 'ai-seat') {
    const busy = Boolean(aiSeatState.busy);
    const preview = aiSeatState.preview;
    const statusHtml = aiSeatState.error
      ? `<div class="seat-ai-status is-error">${escH(aiSeatState.error)}</div>`
      : (busy ? `<div class="seat-ai-status is-busy">Đang nhờ AI phân tích yêu cầu và giải sơ đồ tối ưu...</div>` : '');
    const previewHtml = preview ? `
      <div class="seat-ai-preview">
        <div class="seat-ai-summary"><strong>AI đã hiểu:</strong> ${escH(preview.summary || 'Đã phân tích xong các ràng buộc chỗ ngồi.')}</div>
        <div class="seat-ai-stats">${escH(preview.statsText || '')}</div>
      </div>` : '';
    return `<div class="seat-modal-backdrop" id="modal-backdrop">
      <div class="seat-modal seat-ai-modal">
        <div>
          <h3>AI xếp chỗ ngồi</h3>
          <p>Nhập yêu cầu bằng tiếng Việt tự nhiên (tách nhóm nói chuyện, cặp ngồi cạnh nhau, cố định bàn đầu, đổi vị trí...). Dùng chung lượt AI với Bảng chấm.</p>
        </div>
        <label>Yêu cầu xếp chỗ
          <textarea id="ai-seat-prompt" class="seat-ai-textarea" rows="4" placeholder="Ví dụ: Tách mấy bạn hay nói chuyện, Đan và Tài không ngồi gần nhau, Ngọc Hiếu và Yến Nhi ngồi cạnh nhau, Võ Trường và Đức Anh ngồi bàn đầu, Phan Đạt ngồi chỗ Giang hiện tại...">${escH(aiSeatState.prompt || '')}</textarea>
        </label>
        ${statusHtml}
        ${previewHtml}
        <div class="seat-modal-actions">
          ${aiSeatState.prevSeatState ? `<button type="button" id="ai-seat-undo">Hoàn tác AI</button>` : ''}
          <button type="button" id="modal-cancel">Đóng</button>
          <button type="button" id="ai-seat-run" class="${preview ? '' : 'primary'}" ${busy ? 'disabled' : ''}>${busy ? 'Đang xử lý...' : 'Phân tích & Xếp thử'}</button>
          ${preview ? `<button type="button" class="primary" id="ai-seat-apply">Áp dụng lên sơ đồ</button>` : ''}
        </div>
      </div>
    </div>`;
  }

  if (modal === 'create') {
    const suggested = `Sơ đồ ${sheets.length + 1}`;
    return `<div class="seat-modal-backdrop" id="modal-backdrop">
      <div class="seat-modal">
        <div>
          <h3>Tạo sơ đồ mới</h3>
          <p>Sơ đồ mới sẽ mặc định ở chế độ Riêng tư cho đến khi bạn công bố.</p>
        </div>
        <label>Tên sơ đồ mới
          <input id="modal-title-input" value="${escH(suggested)}" maxlength="60" />
        </label>
        <div class="seat-modal-actions">
          <button id="modal-cancel">Huỷ</button>
          <button class="primary" id="modal-confirm">Tạo sơ đồ</button>
        </div>
      </div>
    </div>`;
  }

  if (modal === 'publish') {
    const curStatus = publishConfig.status || 'private';
    const previewStudents = publishConfig.previewStudents || publishConfig.preview_students || '';
    // Render danh sách checkbox học sinh để chọn xem trước
    const previewList = previewStudents.split(',').map(n => seatNorm(n.trim())).filter(Boolean);
    const studentChecks = SEAT_STUDENTS.map(name => {
      const checked = previewList.includes(seatNorm(name)) || previewList.includes(seatNorm(seatFullName(name)));      const fullN = seatFullName(name);
      return `<label class="seat-preview-check-label" title="${escH(fullN)}">
        <input type="checkbox" class="seat-preview-student-cb" value="${escH(name)}"${checked ? ' checked' : ''}>
        <span>${escH(name)}</span>${fullN !== name ? `<small class="seat-preview-full">${escH(fullN)}</small>` : ''}
      </label>`;
    }).join('');

    return `<div class="seat-modal-backdrop" id="modal-backdrop">
      <div class="seat-modal seat-modal-publish">
        <div>
          <h3>Cài đặt công bố sơ đồ</h3>
          <p>${escH(currentTitle)}</p>
        </div>
        <label>Trạng thái
          <select id="modal-publish-select">
            <option value="private"${curStatus === 'private' ? ' selected' : ''}>🔒 Riêng tư</option>
            <option value="preview"${curStatus === 'preview' ? ' selected' : ''}>👁 Xem trước (học sinh được chọn)</option>
            <option value="published"${curStatus === 'published' ? ' selected' : ''}>🌐 Công bố cho cả lớp</option>
          </select>
        </label>
        <div id="modal-preview-section" class="${curStatus !== 'preview' ? 'seat-hidden' : ''}">
          <div class="seat-preview-section-head">
            <span>Học sinh được xem trước</span>
            <div class="seat-preview-section-actions">
              <button type="button" id="btn-preview-all">Chọn tất cả</button>
              <button type="button" id="btn-preview-none">Bỏ chọn</button>
            </div>
          </div>
          <div class="seat-preview-student-grid" id="modal-preview-grid">
            ${studentChecks}
          </div>
        </div>
        <div class="seat-modal-actions">
          <button id="modal-cancel">Huỷ</button>
          <button class="primary" id="modal-confirm">Lưu cài đặt</button>
        </div>
      </div>
    </div>`;
  }

  if (modal === 'manage') {
    const curStatus = publishConfig.status || 'private';
    const previewStudents = publishConfig.previewStudents || publishConfig.preview_students || '';
    const previewCount = previewStudents.split(',').map(n => n.trim()).filter(Boolean).length;
    const statusLabel = curStatus === 'published' ? 'Đã công bố' : curStatus === 'preview' ? 'Xem trước' : 'Riêng tư';
    const statusDesc  = curStatus === 'published' ? 'Cả lớp có thể xem sơ đồ này'
      : curStatus === 'preview' ? `${previewCount} học sinh đang được xem trước`
      : 'Chỉ GVCN/cán bộ lớp xem được';
    const pillClass   = curStatus === 'published' ? 'published' : curStatus === 'preview' ? 'preview' : 'private';
    return `<div class="seat-modal-backdrop" id="modal-backdrop">
      <div class="seat-modal">
        <div>
          <h3>Quản lý công bố</h3>
          <p>${escH(currentTitle)}</p>
        </div>
        <div class="seat-status-row">
          <div>
            <strong>Trạng thái hiện tại</strong>
            <span>${statusDesc}</span>
          </div>
          <span class="seat-status-pill ${pillClass}">${statusLabel}</span>
        </div>
        <div class="seat-modal-manage-actions">
          <button class="seat-mini-btn" id="modal-edit-settings">Sửa cài đặt</button>
          <button class="seat-mini-btn primary" id="modal-toggle">${curStatus === 'published' ? 'Đưa về riêng tư' : 'Công bố ngay'}</button>
        </div>
        <div class="seat-room-form">
          <strong>Đổi nhãn BÀN GV / BẢNG / CỬA RA VÀO</strong>
          <p class="seat-room-hint">Muốn đổi <b>vị trí/kích thước</b>? Đóng cửa sổ này, bấm "Bật sửa" rồi kéo-thả hoặc kéo giãn cửa sổ/cửa ngay trên sơ đồ.</p>
          ${roomConfig.front.map((f, i) => `<label>Nhãn ô ${i === 0 ? 'bàn GV' : i === 1 ? 'bảng' : 'cửa'}
            <input type="text" id="room-front-${i}" value="${escH(f.label)}" maxlength="24" />
          </label>`).join('')}
          <button class="seat-mini-btn" id="modal-room-save">Lưu nhãn</button>
        </div>
        <div class="seat-modal-actions">
          <button id="modal-cancel">Đóng</button>
        </div>
      </div>
    </div>`;
  }

  if (modal === 'sheets') {
    return `<div class="seat-modal-backdrop" id="modal-backdrop">
      <div class="seat-modal seat-modal-sheets">
        <div>
          <h3>Quản lý sơ đồ</h3>
          <p>Đổi tên, sao chép hoặc xoá các sơ đồ đã tạo cho lớp.</p>
        </div>
        <div class="seat-sheets-list">
          ${sheets.map(item => `
            <div class="seat-sheets-row" data-sheet-row="${escH(item.id)}">
              <div class="seat-sheets-row-info">
                <input type="text" class="seat-sheets-rename-input" data-rename-id="${escH(item.id)}"
                  value="${escH(item.title || '')}" maxlength="60" />
                ${item.id === currentId ? '<span class="seat-badge-current">Đang mở</span>' : ''}
              </div>
              <div class="seat-sheets-row-actions">
                <button type="button" class="seat-mini-btn" data-open-id="${escH(item.id)}" title="Mở sơ đồ này"${item.id === currentId ? ' disabled' : ''}>${seatIcon('layoutGrid', 15)}</button>
                <button type="button" class="seat-mini-btn" data-dup-id="${escH(item.id)}" title="Sao chép">${seatIcon('copy', 15)}</button>
                <button type="button" class="seat-mini-btn danger" data-del-id="${escH(item.id)}" title="Xoá"${sheets.length <= 1 ? ' disabled' : ''}>${seatIcon('trash2', 15)}</button>
              </div>
            </div>`).join('')}
        </div>
        <div class="seat-modal-actions">
          <button id="modal-sheets-add">${seatIcon('plus', 16)} Tạo sơ đồ mới</button>
          <button id="modal-cancel">Đóng</button>
        </div>
      </div>
    </div>`;
  }

  return '';
}


/* ============================================================
   PRINT / XUẤT A4 — port từ seatingPrintExportA4.ts
*/
const PRINT_MODAL_ID = 'a3k64-seat-print-modal';

function printTodayText() {
  const now = new Date();
  return `${String(now.getDate()).padStart(2,'0')}/${String(now.getMonth()+1).padStart(2,'0')}/${now.getFullYear()}`;
}

function printCurrentSeats() {
  // Đọc từ seatState (luôn có, không cần DOM fallback)
  const norm = (rows) => Array.from({length:7},(_,ri)=>{
    const row = Array.isArray(rows?.[ri]) ? rows[ri] : [];
    return Array.from({length:4},(_,si)=>String(row[si]||'').trim());
  });
  return { left: norm(seatState.left), right: norm(seatState.right) };
}

function printCell(name) {
  const clean = String(name||'').trim();
  const display = clean || 'Ø';
  const len = clean.length;
  const cls = len >= 12 ? 'tiny' : len >= 9 ? 'small' : '';
  return `<td class="${cls}"><span>${escH(display)}</span></td>`;
}

function printSide(rows) {
  return `<div class="side">${rows.map(row=>`<table class="desk"><tr>${row.map(printCell).join('')}</tr></table>`).join('')}</div>`;
}

function printBuildHtml(seats, changeNo, dateText) {
  const no   = escH(changeNo   || '...');
  const date = escH(dateText   || '.../.../...');
  // Lấy nhãn BÀN GV / BẢNG / CỬA RA VÀO từ roomConfig hiện tại
  const frontLabels = roomConfig.front.map(f => escH(f.label));
  while (frontLabels.length < 3) frontLabels.push('');

  // ── Vị trí cửa sổ / cửa: LẤY TỪ roomConfig HIỆN TẠI (đồng bộ với sơ đồ
  // trên màn hình — kể cả khi người dùng đã "Bật sửa" rồi kéo/đổi bên).
  // Quy đổi px→mm theo đúng tỉ lệ mặc định (26mm/90px cho cửa sổ,
  // 34mm/108px cho cửa) để giữ nguyên tỉ lệ hình ảnh cũ khi dùng giá trị mặc định.
  const WIN_MM_PER_PX  = 26 / 90;
  const DOOR_MM_PER_PX = 34 / 108;

  function windowDivs(side) {
    const list = (roomConfig.windows && roomConfig.windows[side]) || [];
    return list.map(w => {
      const top    = clampNum(w.top, 2, 96, 10);
      const height = clampNum(w.height, 30, 260, 90);
      const heightMm = (height * WIN_MM_PER_PX).toFixed(2);
      return `<div class="window ${side}" style="top:${top}%;height:${heightMm}mm;"></div>`;
    }).join('');
  }

  const doorCfg    = roomConfig.door || SEAT_DEFAULT_ROOM.door;
  const doorSide   = doorCfg.side === 'left' ? 'left' : 'right';
  const doorTop    = clampNum(doorCfg.top, 2, 96, 74);
  const doorHeight = clampNum(doorCfg.height, 30, 260, 108);
  const doorHeightMm = (doorHeight * DOOR_MM_PER_PX).toFixed(2);
  const doorDiv = `<div class="door ${doorSide}" style="top:${doorTop}%;height:${doorHeightMm}mm;"></div>`;

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8"/>
<title>Sơ đồ chỗ ngồi lớp 12A3</title>
<style>
  @page{size:A4 landscape;margin:7mm 9mm;}
  *{box-sizing:border-box;}
  html,body{margin:0;padding:0;background:#fff;color:#000;font-family:"Times New Roman","Noto Serif",Arial,serif;}
  body{width:279mm;min-height:192mm;}
  .page{width:100%;min-height:192mm;position:relative;padding:6mm 7mm 7mm;}
  .title{text-align:center;color:red;font-size:19pt;font-weight:700;margin:0 0 3.5mm;text-transform:uppercase;}
  .subtitle{text-align:center;color:red;font-size:15.5pt;font-weight:700;margin:0 0 2mm;}
  .room{position:relative;border:1.8px solid #0f3554;min-height:148mm;padding:12mm 10mm 9mm;}
  .back{position:absolute;top:4mm;left:50%;transform:translateX(-50%);font-size:14pt;font-weight:700;}
  .layout{display:grid;grid-template-columns:minmax(0,1fr) 23mm minmax(0,1fr);gap:12mm;align-items:stretch;margin-top:1mm;}
  .side{display:grid;grid-template-rows:repeat(7,1fr);gap:8.8mm;align-content:stretch;min-width:0;}
  .desk{width:100%;height:8.8mm;border-collapse:collapse;table-layout:fixed;font-size:12.4pt;}
  .desk td{border:1px solid #000;text-align:center;vertical-align:middle;height:8.8mm;width:25%;padding:0 1.1mm;white-space:nowrap;line-height:1.05;overflow:hidden;}
  .desk td span{display:block;width:100%;overflow:hidden;text-overflow:clip;white-space:nowrap;}
  .desk td.small{font-size:11.4pt;letter-spacing:-.02em;}
  .desk td.tiny{font-size:10.3pt;letter-spacing:-.04em;}
  .aisle{display:flex;align-items:flex-end;justify-content:center;font-size:13pt;font-weight:700;padding-bottom:1mm;}
  .front{display:grid;grid-template-columns:minmax(0,1fr) 23mm minmax(0,1fr);gap:12mm;margin-top:2mm;font-size:14pt;font-weight:700;}
  .front span{text-align:center;}
  .gv{position:absolute;right:8mm;bottom:2mm;font-size:13.2pt;}
  .window{position:absolute;width:5mm;background:#176a8b;border:1.3px solid #08384d;}
  .window.left{left:-2.7mm;}
  .window.right{right:-2.7mm;}
  .door{position:absolute;width:5mm;background:#050505;border:1.3px solid #050505;}
  .door.left{left:-2.7mm;}
  .door.right{right:-2.7mm;}
  @media print{.page{break-inside:avoid;}body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}}
</style>
</head>
<body>
  <main class="page">
    <h1 class="title">SƠ ĐỒ CHỖ NGỒI LỚP 12A3</h1>
    <h2 class="subtitle">Thay đổi lần ${no} – Áp dụng từ ngày ${date}</h2>
    <section class="room">
      ${windowDivs('left')}
      ${windowDivs('right')}
      ${doorDiv}
      <div class="back">CUỐI LỚP</div>
      <div class="layout">
        ${printSide(seats.left)}
        <div class="aisle"></div>
        ${printSide(seats.right)}
      </div>
      <div class="front">
        <span>${frontLabels[0]||'BÀN GV'}</span>
        <span>${frontLabels[1]||'BẢNG'}</span>
        <span>${frontLabels[2]||'CỬA RA VÀO'}</span>
      </div>
      <div class="gv">GVCN: Võ Thị Ngọc Tân – Đã duyệt</div>
    </section>
  </main>
  <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),120));<\/script>
</body>
</html>`;
}

function printOpenWindow(changeNo, dateText) {
  const seats = printCurrentSeats();
  const html  = printBuildHtml(seats, changeNo, dateText);
  const win   = window.open('', '_blank', 'width=1200,height=820');
  if (!win) {
    // Popup bị chặn → fallback tải file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'so-do-cho-ngoi-12A3.html'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function showPrintModal() {
  // Xoá modal cũ nếu còn
  document.getElementById(PRINT_MODAL_ID)?.remove();

  // Inject style modal một lần
  if (!document.getElementById('a3k64-print-modal-style')) {
    const s = document.createElement('style');
    s.id = 'a3k64-print-modal-style';
    s.textContent = `
      #${PRINT_MODAL_ID}{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.45);display:grid;place-items:center;padding:20px;font-family:var(--seat-font,system-ui,sans-serif);}
      #${PRINT_MODAL_ID} .pm-card{width:min(480px,calc(100vw - 32px));background:var(--seat-card-bg,#111827);border:1px solid var(--seat-border,#263244);border-radius:20px;box-shadow:0 32px 80px rgba(0,0,0,.5);padding:24px;color:var(--seat-text,#f8fafc);}
      #${PRINT_MODAL_ID} h3{margin:0 0 5px;font-size:18px;font-weight:800;letter-spacing:-.02em;}
      #${PRINT_MODAL_ID} p{margin:0 0 18px;color:var(--seat-text-muted,#94a3b8);font-size:12.5px;}
      #${PRINT_MODAL_ID} .pm-grid{display:grid;grid-template-columns:.6fr 1fr;gap:11px;margin-bottom:18px;}
      #${PRINT_MODAL_ID} label{display:grid;gap:5px;font-size:11px;font-weight:700;color:var(--seat-text-muted,#94a3b8);text-transform:uppercase;letter-spacing:.06em;}
      #${PRINT_MODAL_ID} input{height:40px;border:1px solid var(--seat-border,#263244);border-radius:11px;padding:0 12px;font-size:14px;font-weight:700;color:var(--seat-text,#f8fafc);background:var(--seat-input-bg,#0f172a);outline:none;width:100%;}
      #${PRINT_MODAL_ID} input:focus{border-color:var(--seat-accent,#2563eb);box-shadow:0 0 0 3px color-mix(in srgb,var(--seat-accent,#2563eb) 20%,transparent);}
      #${PRINT_MODAL_ID} .pm-actions{display:flex;justify-content:flex-end;gap:8px;}
      #${PRINT_MODAL_ID} .pm-btn{height:40px;border:1px solid var(--seat-border,#263244);border-radius:11px;padding:0 16px;background:var(--seat-card-bg,#111827);color:var(--seat-text,#f8fafc);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit;}
      #${PRINT_MODAL_ID} .pm-btn.primary{background:var(--seat-accent,#2563eb);border-color:transparent;color:var(--a3-accent-contrast,#fff);}
      @media (hover: hover) { #${PRINT_MODAL_ID} .pm-btn:hover {opacity:.88;} }
      @media(max-width:480px){#${PRINT_MODAL_ID} .pm-grid{grid-template-columns:1fr;}}
    `;
    document.head.appendChild(s);
  }

  const wrap = document.createElement('div');
  wrap.id = PRINT_MODAL_ID;
  wrap.innerHTML = `
    <div class="pm-card" role="dialog" aria-modal="true" aria-label="In sơ đồ chỗ ngồi">
      <h3>In / Xuất sơ đồ A4</h3>
      <p>Khổ A4 ngang · Lớp 12A3 · Times New Roman</p>
      <div class="pm-grid">
        <label>Thay đổi lần
          <input id="pm-change-no" type="text" inputmode="numeric" value="1" placeholder="1" />
        </label>
        <label>Áp dụng từ ngày
          <input id="pm-change-date" type="text" value="${printTodayText()}" placeholder="dd/mm/yyyy" />
        </label>
      </div>
      <div class="pm-actions">
        <button class="pm-btn" id="pm-cancel">Huỷ</button>
        <button class="pm-btn primary" id="pm-print">🖨 In A4 ngang</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  // Bind events
  document.getElementById('pm-cancel').onclick = () => wrap.remove();
  wrap.addEventListener('click', e => { if (e.target === wrap) wrap.remove(); });
  document.getElementById('pm-print').onclick = () => {
    const changeNo  = (document.getElementById('pm-change-no').value  || '').trim();
    const dateText  = (document.getElementById('pm-change-date').value || '').trim();
    wrap.remove();
    printOpenWindow(changeNo, dateText);
  };

  // Focus ô số lần thay đổi
  setTimeout(() => document.getElementById('pm-change-no')?.select(), 60);
}

/* Patch lại MỘT (hoặc vài) ô ghế cụ thể mà không đụng tới phần còn lại của
 * sơ đồ — dùng cho mọi thao tác chỉ đổi 1-vài chỗ (kéo-thả, khoá/mở khoá).
 * Không gọi scheduleFitBoard() vì kích thước board không đổi → tránh hiện
 * tượng "nháy" do fitBoard() xoá rồi tính lại transform scale. */
function patchCells(positions) {
  if (!positions || !positions.length) return;
  const q = seatNorm(query);
  const isTouchDevice = window.matchMedia('(hover:none)').matches || navigator.maxTouchPoints > 0;
  positions.forEach(pos => {
    const old = document.querySelector(`.seat-cell[data-side="${pos.side}"][data-row="${pos.row}"][data-seat="${pos.seat}"]`);
    if (!old) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = renderCellHTML(pos.side, pos.row, pos.seat, q);
    const fresh = tmp.firstElementChild;
    old.replaceWith(fresh);
    bindSeatCellEvents(fresh, isTouchDevice);
  });
}

function clearTapSelection() {
  selectedPayload = null;
  document.querySelectorAll('.seat-cell.is-selected, .seat-student-card.is-selected').forEach(el => {
    el.classList.remove('is-selected');
  });
}

function handleSeatTap(pos, cell) {
  if (!canEditSeating() || !editMode) return;
  const targetName = seatAt(seatState, pos);
  if (!selectedPayload) {
    if (!targetName) return;
    if (lockedStudents.has(targetName)) {
      showToast(`"${targetName}" đang khoá chỗ — bỏ khoá trước khi di chuyển.`, 'warn');
      return;
    }
    clearTapSelection();
    selectedPayload = { type: 'seat', pos, name: targetName };
    cell.classList.add('is-selected');
    return;
  }
  if (selectedPayload.type === 'seat' &&
      selectedPayload.pos.side === pos.side &&
      selectedPayload.pos.row === pos.row &&
      selectedPayload.pos.seat === pos.seat) {
    clearTapSelection();
    return;
  }
  if (targetName && lockedStudents.has(targetName)) {
    showToast(`"${targetName}" đang khoá chỗ — bỏ khoá trước khi đổi.`, 'warn');
    clearTapSelection();
    return;
  }
  if (selectedPayload.type === 'seat' && lockedStudents.has(selectedPayload.name)) {
    showToast(`"${selectedPayload.name}" đang khoá chỗ — bỏ khoá trước khi đổi.`, 'warn');
    clearTapSelection();
    return;
  }
  const payload = selectedPayload;
  clearTapSelection();
  commitSeatState(withSeatMove(seatState, payload, pos));
}

function handleTapUnassign() {
  if (!canEditSeating() || !editMode || !selectedPayload || selectedPayload.type !== 'seat') return;
  if (lockedStudents.has(selectedPayload.name)) {
    showToast(`"${selectedPayload.name}" đang khoá chỗ — bỏ khoá trước khi bỏ ra khỏi ghế.`, 'warn');
    clearTapSelection();
    return;
  }
  const pos = selectedPayload.pos;
  clearTapSelection();
  commitSeatState(withSeatSet(seatState, pos, ''));
}

/* Gắn sự kiện cho MỘT ô ghế (lock-toggle, kéo-thả, chạm để chọn/đặt, touch long-press) —
 * dùng chung cho cả lượt gắn toàn bộ (bindBoardEvents) lẫn patch từng ô (patchCells)
 * để không lệch logic giữa hai đường. */
function bindSeatCellEvents(cell, isTouchDevice) {
  const pos = { side: cell.dataset.side, row: +cell.dataset.row, seat: +cell.dataset.seat };
  cell.style.touchAction = 'pan-x pan-y';

  const lockBtn = cell.querySelector('[data-lock-toggle]');
  if (lockBtn) {
    lockBtn.addEventListener('mousedown', e => e.stopPropagation());
    lockBtn.addEventListener('pointerdown', e => e.stopPropagation());
    lockBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      handleToggleLock(lockBtn.dataset.lockToggle);
    });
  }

  let suppressNextClick = false;
  if (isTouchDevice) {
    let pressTimer = null;
    let moved = false;
    let startX = 0, startY = 0;

    cell.addEventListener('touchstart', e => {
      moved = false;
      suppressNextClick = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pressTimer = setTimeout(() => {
        if (!moved) {
          suppressNextClick = true;
          cell.classList.add('show-full');
          setTimeout(() => cell.classList.remove('show-full'), 1500);
        }
      }, 400);
    }, { passive: true });

    cell.addEventListener('touchmove', e => {
      const dx = Math.abs(e.touches[0].clientX - startX);
      const dy = Math.abs(e.touches[0].clientY - startY);
      if (dx > 6 || dy > 6) {
        moved = true;
        clearTimeout(pressTimer);
      }
    }, { passive: true });

    cell.addEventListener('touchend', () => {
      clearTimeout(pressTimer);
    }, { passive: true });
  }

  if (!editMode) {
    // Chế độ không sửa: bỏ draggable hoàn toàn để touch scroll hoạt động
    cell.removeAttribute('draggable');
  } else {
    cell.addEventListener('dragstart', e => {
      const name = seatAt(seatState, pos);
      if (!name || lockedStudents.has(name)) { e.preventDefault(); return; }
      dragPayload = { type: 'seat', pos, name };
    });
    cell.addEventListener('dragend', () => {
      dragPayload = null;
      document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });
    cell.addEventListener('dragover', e => { e.preventDefault(); cell.classList.add('drag-over'); });
    cell.addEventListener('dragleave', () => cell.classList.remove('drag-over'));
    cell.addEventListener('drop', e => {
      e.preventDefault();
      cell.classList.remove('drag-over');
      handleDrop(pos);
    });
    cell.addEventListener('click', e => {
      if (e.target.closest('[data-lock-toggle]')) return;
      if (suppressNextClick) { suppressNextClick = false; return; }
      handleSeatTap(pos, cell);
    });
  }
}

/* Gắn lại mọi sự kiện BÊN TRONG .seat-board —
 * tách riêng để renderBoard() (patch, không reload cả app) có thể gọi lại mà
 * không đụng tới các listener của toolbar/sidebar/sheet-dropdown/modal. */
function bindBoardEvents() {
  /* drag-and-drop — các thẻ học sinh NGOÀI sidebar (nếu có); sidebar dùng delegation trong bindEvents() */
  if (editMode) {
    document.querySelectorAll('[data-student]:not(.seat-student-card)').forEach(card => {
      card.addEventListener('dragstart', () => {
        dragPayload = { type: 'student', name: card.dataset.student };
      });
      card.addEventListener('dragend', () => {
        dragPayload = null;
        document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      });
    });
  }

  /* ── Mobile touch: cuộn + long-press xem tên đầy đủ + tap-select (xem bindSeatCellEvents) ── */
  const isTouchDevice = window.matchMedia('(hover:none)').matches || navigator.maxTouchPoints > 0;
  document.querySelectorAll('[data-side][data-row]').forEach(cell => bindSeatCellEvents(cell, isTouchDevice));

  /* drag-and-drop + chạm đổi chỗ — hàng BÀN GV / BẢNG / CỬA RA VÀO */
  if (editMode) {
    document.querySelectorAll('[data-front-index]').forEach(el => {
      const idx = +el.dataset.frontIndex;
      el.addEventListener('dragstart', () => { dragFrontIndex = idx; });
      el.addEventListener('dragend', () => {
        dragFrontIndex = null;
        document.querySelectorAll('.drag-over').forEach(node => node.classList.remove('drag-over'));
      });
      el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', e => {
        e.preventDefault();
        el.classList.remove('drag-over');
        handleFrontDrop(idx);
      });
      el.addEventListener('click', () => {
        if (selectedFrontIndex === null) {
          selectedFrontIndex = idx;
          el.classList.add('is-selected');
        } else if (selectedFrontIndex === idx) {
          selectedFrontIndex = null;
          el.classList.remove('is-selected');
        } else {
          dragFrontIndex = selectedFrontIndex;
          selectedFrontIndex = null;
          handleFrontDrop(idx);
        }
      });
    });

    /* kéo tự do cửa sổ/cửa bằng Pointer Events (hỗ trợ cả chuột lẫn cảm ứng) */
    document.querySelectorAll('[data-room-type]').forEach(el => {
      el.addEventListener('pointerdown', e => {
        if (e.target.closest('[data-room-resize]')) return;
        startRoomMove(e, el);
      });
    });
    document.querySelectorAll('[data-room-resize]').forEach(handle => {
      handle.addEventListener('pointerdown', e => { e.stopPropagation(); startRoomResize(e, handle); });
    });
  } // end if (editMode)
}

/* ---------- Bind events after each render ---------- */
function bindEvents() {
  /* sidebar toggle */
  on('btn-sidebar-toggle', () => { sidebarCollapsed = !sidebarCollapsed; render(); });
  on('btn-mobile-tools-toggle', () => { mobileToolsOpen = !mobileToolsOpen; render(); });

  /* toolbar */
  on('btn-publish',  () => openModal('publish'));
  on('btn-manage',   () => openModal('manage'));
  on('btn-manage-sheets', () => openModal('sheets'));
  on('btn-save',     () => handleSaveSheet(false));
  on('btn-create',   () => openModal('create'));
  on('btn-edit',     toggleEditMode);
  on('btn-reset',    handleReset);
  on('btn-ai-seat', () => openModal('ai-seat'));
  on('btn-random',    handleRandom);
  on('btn-swap-side', handleSwapSide);
  on('btn-print',    () => showPrintModal());

  /* search — patch-only để tránh mất focus sau mỗi ký tự */
  const searchEl = document.getElementById('seat-search');
  if (searchEl) searchEl.addEventListener('input', e => {
    query = e.target.value;
    const q2 = seatNorm(query);

    // 1. Cập nhật danh sách học sinh chưa xếp trong sidebar
    refreshSidebarList();

    // 2. Cập nhật highlight trên sơ đồ (thêm/bỏ class, không tạo lại DOM)
    document.querySelectorAll('[data-side][data-row][data-seat]').forEach(cell => {
      const pos  = { side: cell.dataset.side, row: +cell.dataset.row, seat: +cell.dataset.seat };
      const name = seatAt(seatState, pos);
      const hit  = Boolean(q2 && name && seatNorm(name).includes(q2));
      cell.classList.toggle('highlight', hit);
    });
  });

  /* sheet dropdown — chỉ toggle class CSS, menu đã có sẵn trong DOM nên
     không cần render() lại cả app chỉ để mở/đóng 1 dropdown. */
  on('btn-sheet-trigger', toggleSheetSelect);
  document.querySelectorAll('[data-sheet-id]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      closeSelect();
      const id = btn.dataset.sheetId;
      const item = sheets.find(i => i.id === id);
      if (item) applySheet(item);
    });
  });

  /* sidebar delegation: student cards (drag + tap-to-select) & unassign drop-zone */
  const studentListEl = document.querySelector('.seat-student-list');
  if (studentListEl && !studentListEl.dataset.delegated) {
    studentListEl.dataset.delegated = '1';
    studentListEl.addEventListener('dragstart', e => {
      if (!canEditSeating() || !editMode) return;
      const card = e.target.closest('[data-student]');
      if (!card) return;
      dragPayload = { type: 'student', name: card.dataset.student };
    });
    studentListEl.addEventListener('dragend', () => {
      dragPayload = null;
      document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });
    studentListEl.addEventListener('click', e => {
      if (!canEditSeating() || !editMode) return;
      const card = e.target.closest('[data-student]');
      if (card) {
        e.stopPropagation();
        const name = card.dataset.student;
        if (selectedPayload?.type === 'student' && selectedPayload.name === name) {
          clearTapSelection();
        } else {
          clearTapSelection();
          selectedPayload = { type: 'student', name };
          card.classList.add('is-selected');
        }
        return;
      }
      if (selectedPayload?.type === 'seat') {
        handleTapUnassign();
      }
    });
  }

  [document.querySelector('.seat-student-list'), document.querySelector('.seat-students')]
    .filter(Boolean)
    .forEach(zone => {
      if (zone.dataset.unassignBound) return;
      zone.dataset.unassignBound = '1';
      zone.addEventListener('dragover', e => {
        if (!canEditSeating() || !editMode || !dragPayload || dragPayload.type !== 'seat') return;
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
      zone.addEventListener('drop', e => {
        if (!canEditSeating() || !editMode) return;
        e.preventDefault();
        zone.classList.remove('drag-over');
        handleUnassignDrop();
      });
      if (zone.classList.contains('seat-students')) {
        zone.addEventListener('click', e => {
          if (!canEditSeating() || !editMode) return;
          if (e.target.closest('[data-student]')) return;
          if (selectedPayload?.type === 'seat') handleTapUnassign();
        });
      }
    });

  bindBoardEvents();

  /* modals */
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', e => { if (e.target === backdrop) closeModal(); });
    // Mới mở (openModal vừa gọi render()) → đợi 2 khung hình để trình duyệt
    // "chốt" trạng thái opacity:0 ban đầu rồi mới thêm is-open, để transition
    // opacity thật sự chạy (fade mượt) thay vì nhảy thẳng luôn opacity:1.
    // Re-render trong lúc modal đang mở sẵn (vd đổi trạng thái công bố) →
    // giữ nguyên trạng thái đang mở, không phát lại hiệu ứng fade.
    if (modalOpening) {
      modalOpening = false;
      requestAnimationFrame(() => requestAnimationFrame(() => backdrop.classList.add('is-open')));
    } else {
      backdrop.classList.add('is-open');
    }
  }

  on('ai-seat-run', handleAiSeatRun);
  on('ai-seat-apply', handleAiSeatApply);
  on('ai-seat-undo', handleAiSeatUndo);
  on('modal-cancel', closeModal);

  if (modal === 'ai-seat') {
    const ta = document.getElementById('ai-seat-prompt');
    if (ta) {
      ta.addEventListener('input', () => { aiSeatState.prompt = ta.value; });
    }
  }

  if (modal === 'create') {
    const inp = document.getElementById('modal-title-input');
    if (inp) { inp.focus(); inp.select(); }
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') doCreateSheet(); });
    on('modal-confirm', doCreateSheet);
  }

  if (modal === 'publish') {
    // Ẩn/hiện danh sách học sinh khi chọn trạng thái
    const publishSel = document.getElementById('modal-publish-select');
    const previewSection = document.getElementById('modal-preview-section');
    if (publishSel && previewSection) {
      publishSel.addEventListener('change', () => {
        previewSection.classList.toggle('seat-hidden', publishSel.value !== 'preview');
      });
    }
    // Chọn / bỏ chọn tất cả
    on('btn-preview-all', () => {
      document.querySelectorAll('.seat-preview-student-cb').forEach(cb => { cb.checked = true; });
    });
    on('btn-preview-none', () => {
      document.querySelectorAll('.seat-preview-student-cb').forEach(cb => { cb.checked = false; });
    });

    on('modal-confirm', async () => {
      const sel = document.getElementById('modal-publish-select');
      if (!sel) return;
      const status = sel.value;
      let previewStudents = '';
      if (status === 'preview') {
        const checked = [...document.querySelectorAll('.seat-preview-student-cb:checked')];
        previewStudents = checked.map(cb => seatFullName(cb.value)).join(',');        if (!previewStudents) {
          showToast('Chọn ít nhất một học sinh để dùng chế độ Xem trước.', 'warn');
          return;
        }
      }
      await setPublishStatus(status, previewStudents);
      closeModal();
    });
  }

  if (modal === 'manage') {
    on('modal-edit-settings', () => openModal('publish'));
    on('modal-toggle', async () => {
      const next = publishConfig.status === 'published' ? 'private' : 'published';
      await setPublishStatus(next);
      closeModal();
    });
    on('modal-room-save', async () => {
      if (!canEditSeating()) { showToast('Bạn không có quyền sửa nhãn.', 'error'); return; }
      const next = cloneRoom(roomConfig);
      roomConfig.front.forEach((f, i) => {
        const inp = document.getElementById(`room-front-${i}`);
        next.front[i].label = (inp?.value || '').trim() || f.label;
      });
      roomConfig = normalizeRoom(next);
      await handleSaveRoomConfig();
      closeModal();
    });
  }

  if (modal === 'sheets') {
    // Đổi tên — lưu khi rời khỏi ô nhập (blur) hoặc bấm Enter, không cần nút riêng.
    document.querySelectorAll('.seat-sheets-rename-input').forEach(inp => {
      const commit = () => doRenameSheet(inp.dataset.renameId, inp.value);
      inp.addEventListener('blur', commit);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    });
    document.querySelectorAll('[data-open-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = sheets.find(i => i.id === btn.dataset.openId);
        if (item) { closeModal(); applySheet(item); }
      });
    });
    document.querySelectorAll('[data-dup-id]').forEach(btn => {
      btn.addEventListener('click', () => doDuplicateSheet(btn.dataset.dupId));
    });
    document.querySelectorAll('[data-del-id]').forEach(btn => {
      btn.addEventListener('click', () => doDeleteSheet(btn.dataset.delId));
    });
    on('modal-sheets-add', () => openModal('create'));
  }
}

async function setPublishStatus(status, previewStudents) {
  if (!canEditSeating()) { showToast('Bạn không có quyền công bố sơ đồ.', 'error'); return; }
  const title = sheets.find(i => i.id === currentId)?.title || 'Sơ đồ 1';

  if (dataSource === 'gas') {
    showToast('Đang cập nhật trạng thái công bố...', 'info');
    let res = await gasSaveChart(currentId, title, seatState, roomConfig, {
      makeActive: true,
      expectedVersion: currentId && currentVersion > 0 ? currentVersion : undefined,
    });
    if (res.conflict) {
      const overwrite = window.confirm(
        `${res.error || 'Sơ đồ đã được người khác cập nhật.'}\n\nBấm OK để GHI ĐÈ bản trên máy chủ trước khi công bố, hoặc Huỷ để huỷ thao tác.`
      );
      if (!overwrite) return;
      res = await gasSaveChart(currentId, title, seatState, roomConfig, { makeActive: true });
    }
    if (!res.chart) {
      showToast(res.error || 'Không lưu được sơ đồ lên Google Sheets — kiểm tra kết nối rồi thử lại.', 'error');
      return;
    }
    currentId = res.chart.id;
    currentVersion = Number(res.chart.version || currentVersion || 1);
    localStorage.setItem(SEAT_CURRENT_KEY, res.chart.id);
    persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion, active: true });
    try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }

    const { access, error } = await gasSaveAccess(currentId, title, status, previewStudents || '');
    if (!access) {
      showToast(error || 'Không lưu được trạng thái công bố — kiểm tra kết nối rồi thử lại.', 'error');
      return;
    }
    publishConfig = access;
  } else {
    writePublish(currentId, { status, previewStudents: previewStudents || '' });
    publishConfig = { status, previewStudents: previewStudents || '' };
  }
  render();
  showToast(
    status === 'published' ? 'Đã công bố sơ đồ cho cả lớp.' :
    status === 'preview'   ? `Đã bật Xem trước — ${(previewStudents||'').split(',').filter(Boolean).length} học sinh được xem.` :
    'Đã chuyển về riêng tư.',
    status === 'private' ? 'warn' : 'success'
  );
}

function on(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', fn);
}
function openModal(kind) {
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  modal = kind;
  modalOpening = true;
  render();
}
function closeModal() {
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop) { modal = null; render(); return; }
  // Gỡ is-open trước để backdrop fade mờ dần (transition opacity .3s ease đã
  // khai báo ở CSS), CHỈ THỰC SỰ gỡ khỏi DOM (modal=null + render()) sau khi
  // hiệu ứng chạy xong — không cắt ngang giữa chừng.
  backdrop.classList.remove('is-open');
  modalCloseTimer = setTimeout(() => {
    modalCloseTimer = null;
    modal = null;
    render();
  }, 300);
}
/* Mở/đóng dropdown chọn sơ đồ — chỉ toggle class, không render() lại app.
   Menu (<div class="seat-select-menu">) đã luôn có sẵn trong DOM, ẩn/hiện
   hoàn toàn bằng CSS qua class .open trên #sheet-select. */
function toggleSheetSelect(e) {
  if (e) e.stopPropagation();
  if (selectOpen) { closeSelect(); return; }
  selectOpen = true;
  document.getElementById('sheet-select')?.classList.add('open');
  // Đăng ký riêng mỗi lần mở — vì không còn render() lại nên không thể dựa
  // vào bindEvents() (chỉ chạy sau full render) để gắn lại listener này.
  document.addEventListener('click', closeSelect, { once: true });
}
function closeSelect() {
  if (!selectOpen) return;
  selectOpen = false;
  document.getElementById('sheet-select')?.classList.remove('open');
}

/* ---------- Handlers ---------- */
/* So sánh 2 trạng thái ghế, trả về danh sách các ô thực sự đổi tên học sinh. */
function diffSeatPositions(oldState, newState) {
  const changed = [];
  for (const side of ['left', 'right']) {
    oldState[side].forEach((row, rowIdx) => {
      row.forEach((name, seatIdx) => {
        if (name !== (newState[side][rowIdx]?.[seatIdx] || '')) {
          changed.push({ side, row: rowIdx, seat: seatIdx });
        }
      });
    });
  }
  return changed;
}

function commitSeatState(next) {
  const changed = diffSeatPositions(seatState, next);
  seatState = next;
  markDirty();
  if (modal) { render(); return; }
  // Patch đúng những ô vừa đổi — không rebuild lại toàn bộ sơ đồ/toolbar,
  // không gọi scheduleFitBoard() (kích thước board không đổi) nên không
  // có hiện tượng nháy/co giãn.
  patchCells(changed);
  refreshSidebarList();
}

async function applySheet(item, opts = {}) {
  if (!item) return;
  closeSelect();
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  if (modal) modal = null;
  clearTapSelection();
  selectedFrontIndex = null;

  if (!opts.skipFlush && isDirty && canEditSeating() && currentId && item.id !== currentId) {
    await handleSaveSheet(true);
  }
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  isDirty = false;
  pendingSaveRequested = false;
  pendingSaveLoud = false;

  let layoutSeats = item.layout?.seats || null;
  let layoutRoom  = item.layout?.room || null;
  let fetchedVersion = Number(item.version || 0);

  if (dataSource === 'gas') {
    showToast('Đang mở sơ đồ...', 'info');
    try {
      const res = await gasGetChart(item.id);
      if (res.restricted) {
        seatState = cloneState(SEAT_DEFAULT);
        currentId = item.id;
        currentVersion = 0;
        lockedStudents = loadLockedStudents(currentId);
        localStorage.setItem(SEAT_CURRENT_KEY, item.id);
        publishConfig = { status: res.status || 'private', allowed: false };
        render();
        showToast('Sơ đồ này đang ở chế độ riêng tư.', 'warn');
        return;
      }
      if (res.chart?.layout?.seats) {
        layoutSeats = res.chart.layout.seats;
        layoutRoom  = res.chart.layout.room || layoutRoom;
        fetchedVersion = Number(res.chart.version || fetchedVersion || 0);
      }
    } catch {
      if (layoutSeats) {
        showToast('Không tải được bản mới nhất từ máy chủ — đang hiển thị bản lưu cục bộ.', 'warn');
      }
    }
  }
  if (!layoutSeats) { showToast('Không đọc được sơ đồ này.', 'error'); return; }

  seatState = { left: normalizeRows(layoutSeats.left), right: normalizeRows(layoutSeats.right) };
  roomConfig = normalizeRoom(layoutRoom);
  currentId = item.id;
  currentVersion = fetchedVersion;
  lockedStudents = loadLockedStudents(currentId);
  localStorage.setItem(SEAT_CURRENT_KEY, item.id);

  if (dataSource === 'gas') {
    persistLayoutToDb(item.id, seatState, roomConfig, { title: item.title, version: currentVersion });
    try {
      publishConfig = await gasGetAccess(currentId, item.title);
    } catch {
      publishConfig = { status: 'private' };
    }
  } else {
    publishConfig = readPublish(currentId);
  }
  render();
  showToast(`Đã mở "${item.title || 'sơ đồ'}".`, 'success');
}

async function handleSaveRoomConfig() {
  const title = sheets.find(i => i.id === currentId)?.title || 'Sơ đồ hiện tại';
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  if (dataSource === 'gas') {
    showToast('Đang lưu cấu hình phòng...', 'info');
    let res = await gasSaveChart(currentId, title, seatState, roomConfig, {
      makeActive: true,
      expectedVersion: currentId && currentVersion > 0 ? currentVersion : undefined,
    });
    if (res.conflict) {
      const overwrite = window.confirm(
        `${res.error || 'Sơ đồ đã được người khác cập nhật.'}\n\nBấm OK để GHI ĐÈ bản trên máy chủ, hoặc Huỷ để TẢI LẠI bản mới nhất.`
      );
      if (!overwrite) {
        isDirty = false;
        await applySheet({ id: currentId, title }, { skipFlush: true });
        return;
      }
      res = await gasSaveChart(currentId, title, seatState, roomConfig, { makeActive: true });
    }
    if (!res.chart) { showToast(res.error || 'Lưu thất bại — kiểm tra kết nối rồi thử lại.', 'error'); return; }
    currentId = res.chart.id;
    currentVersion = Number(res.chart.version || currentVersion || 1);
    isDirty = false;
    persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion, active: true });
    try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }
    render();
    showToast('Đã lưu cấu hình phòng.', 'success');
    return;
  }
  const { items, item } = saveSheet(sheets, currentId, title, seatState, roomConfig);
  sheets = items; currentId = item.id; isDirty = false;
  render();
  showToast('Đã lưu cấu hình phòng (cục bộ — chưa kết nối Google Sheets).', 'success');
}

/** Lưu sơ đồ. silent=true dùng cho tự động lưu ngầm (không hiện toast, không
 * render() lại toàn bộ để tránh mất focus/giật màn hình giữa lúc đang thao tác);
 * silent=false (mặc định, khi bấm nút "Lưu" thủ công) hiện đầy đủ thông báo. */
async function handleSaveSheet(silent) {
  if (!canEditSeating()) { if (!silent) showToast('Bạn không có quyền sửa sơ đồ.', 'error'); return; }
  if (isSavingNow) {
    pendingSaveRequested = true;
    if (!silent) pendingSaveLoud = true;
    return;
  }
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  const saveGen = dirtyGeneration;
  const title = sheets.find(i => i.id === currentId)?.title || 'Sơ đồ hiện tại';
  isSavingNow = true;
  updateSaveStatus();

  if (dataSource === 'gas') {
    if (!silent) showToast('Đang lưu lên Google Sheets...', 'info');
    let res = await gasSaveChart(currentId, title, seatState, roomConfig, {
      makeActive: true,
      expectedVersion: currentId && currentVersion > 0 ? currentVersion : undefined,
    });
    if (res.conflict) {
      isSavingNow = false;
      isDirty = true;
      updateSaveStatus();
      if (!conflictPromptOpen) {
        conflictPromptOpen = true;
        const overwrite = window.confirm(
          `${res.error || 'Sơ đồ đã được người khác cập nhật.'}\n\nBấm OK để GHI ĐÈ bản trên máy chủ bằng sơ đồ của bạn, hoặc Huỷ để TẢI LẠI bản mới nhất từ máy chủ.`
        );
        conflictPromptOpen = false;
        if (overwrite) {
          isSavingNow = true;
          updateSaveStatus();
          res = await gasSaveChart(currentId, title, seatState, roomConfig, { makeActive: true });
          if (!res.chart) {
            isSavingNow = false; isDirty = true; updateSaveStatus();
            showToast(res.error || 'Ghi đè thất bại — kiểm tra kết nối rồi thử lại.', 'error');
            return;
          }
          currentId = res.chart.id;
          currentVersion = Number(res.chart.version || currentVersion || 1);
          localStorage.setItem(SEAT_CURRENT_KEY, res.chart.id);
          persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion, active: true });
          try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }
          isSavingNow = false;
          isDirty = dirtyGeneration !== saveGen;
          if (silent) updateSaveStatus(); else render();
          showToast('Đã ghi đè sơ đồ lên Google Sheets.', 'success');
        } else {
          isDirty = false;
          pendingSaveRequested = false;
          await applySheet({ id: currentId, title }, { skipFlush: true });
        }
      }
      return;
    }
    if (!res.chart) {
      isSavingNow = false;
      isDirty = true;
      pendingSaveRequested = false;
      pendingSaveLoud = false;
      updateSaveStatus();
      showToast(res.error || (silent ? 'Tự động lưu thất bại — kiểm tra kết nối.' : 'Lưu thất bại — kiểm tra kết nối rồi thử lại.'), 'error');
      return;
    }
    currentId = res.chart.id;
    currentVersion = Number(res.chart.version || currentVersion || 1);
    localStorage.setItem(SEAT_CURRENT_KEY, res.chart.id);
    persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion, active: true });
    try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }
    isSavingNow = false;
    const stillDirty = dirtyGeneration !== saveGen;
    isDirty = stillDirty;
    if (silent && !stillDirty) updateSaveStatus(); else if (!silent) render(); else updateSaveStatus();
    if (!silent) showToast('Đã lưu sơ đồ lên Google Sheets.', 'success');
    if (pendingSaveRequested || stillDirty) {
      const nextLoud = pendingSaveLoud;
      pendingSaveRequested = false;
      pendingSaveLoud = false;
      void handleSaveSheet(!nextLoud);
    }
    return;
  }

  const { items, item } = saveSheet(sheets, currentId, title, seatState, roomConfig);
  sheets = items; currentId = item.id;
  isSavingNow = false;
  isDirty = dirtyGeneration !== saveGen;
  if (silent) updateSaveStatus(); else render();
  if (!silent) showToast('Đã lưu sơ đồ (cục bộ — chưa kết nối Google Sheets).', 'success');
  if (pendingSaveRequested || isDirty) {
    const nextLoud = pendingSaveLoud;
    pendingSaveRequested = false;
    pendingSaveLoud = false;
    void handleSaveSheet(!nextLoud);
  }
}

async function doCreateSheet() {
  if (!canEditSeating()) { showToast('Bạn không có quyền tạo sơ đồ mới.', 'error'); modal = null; render(); return; }
  const inp = document.getElementById('modal-title-input');
  const title = (inp?.value || '').trim();
  if (!title) { inp?.focus(); return; }
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  modal = null;
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  isDirty = false;
  pendingSaveRequested = false;
  pendingSaveLoud = false;

  if (dataSource === 'gas') {
    showToast('Đang tạo sơ đồ mới...', 'info');
    const { chart, error: saveErr } = await gasSaveChart('', title, seatState, roomConfig, { makeActive: true });
    if (!chart) { showToast(saveErr || 'Tạo sơ đồ thất bại — kiểm tra kết nối rồi thử lại.', 'error'); render(); return; }
    persistLayoutToDb(chart.id, seatState, roomConfig, { title, version: chart.version || 1, active: true });
    try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }
    await applySheet(chart, { skipFlush: true });
    showToast('Đã tạo sơ đồ mới.', 'success');
    return;
  }

  const { items, item } = saveSheet(sheets, null, title, seatState, roomConfig);
  writePublish(item.id, { status: 'private' });
  sheets = items;
  await applySheet(item, { skipFlush: true });
  showToast('Đã tạo sơ đồ mới.', 'success');
}

/* ---------- Quản lý sơ đồ: đổi tên / sao chép / xoá ---------- */

/** Lấy seats+room đầy đủ của 1 sheet trong danh sách — nếu chưa có sẵn
 * (chế độ gas, sheet đó chưa từng được mở) thì gọi API lấy về. */
async function ensureSheetLayout(item) {
  let seats = item.layout?.seats, room = item.layout?.room;
  if (!seats && dataSource === 'gas') {
    try {
      const res = await gasGetChart(item.id);
      seats = res.chart?.layout?.seats || null;
      room  = res.chart?.layout?.room  || null;
    } catch {
      return null;
    }
  }
  if (!seats) return null;
  return { seats: { left: normalizeRows(seats.left), right: normalizeRows(seats.right) }, room: normalizeRoom(room) };
}

async function doRenameSheet(id, rawTitle) {
  if (!canEditSeating()) return;
  const item = sheets.find(i => i.id === id);
  if (!item) return;
  const title = (rawTitle || '').trim();
  if (!title || title === item.title) { render(); return; } // trống hoặc không đổi gì — khôi phục hiển thị cũ

  if (dataSource === 'gas') {
    const layout = await ensureSheetLayout(item);
    if (!layout) { showToast('Không đọc được sơ đồ để đổi tên.', 'error'); render(); return; }
    showToast('Đang đổi tên...', 'info');
    const { chart, error } = await gasSaveChart(id, title, layout.seats, layout.room, {
      makeActive: id === currentId,
    });
    if (!chart) { showToast(error || 'Đổi tên thất bại.', 'error'); render(); return; }
    if (id === currentId) currentVersion = Number(chart.version || currentVersion);
    persistLayoutToDb(id, layout.seats, layout.room, { title, version: chart.version });
    try { sheets = await gasListCharts(); } catch { item.title = title; }
    render();
    showToast('Đã đổi tên sơ đồ.', 'success');
    return;
  }

  item.title = title;
  item.updatedAt = new Date().toISOString();
  writeDb(sheets);
  render();
  showToast('Đã đổi tên sơ đồ.', 'success');
}

async function doDuplicateSheet(id) {
  if (!canEditSeating()) return;
  const item = sheets.find(i => i.id === id);
  if (!item) return;
  const newTitle = `${item.title || 'Sơ đồ'} (Copy)`;
  const layout = await ensureSheetLayout(item);
  if (!layout) { showToast('Không đọc được sơ đồ để sao chép.', 'error'); return; }

  if (dataSource === 'gas') {
    showToast('Đang sao chép sơ đồ...', 'info');
    const { chart, error } = await gasSaveChart('', newTitle, layout.seats, layout.room, { makeActive: false });
    if (!chart) { showToast(error || 'Sao chép thất bại.', 'error'); return; }
    persistLayoutToDb(chart.id, layout.seats, layout.room, { title: newTitle, version: chart.version || 1, active: false });
    try { sheets = await gasListCharts(); } catch { /* giữ danh sách hiện tại */ }
    render();
    showToast('Đã sao chép sơ đồ.', 'success');
    return;
  }

  // saveSheet() tự đánh dấu sheet mới là "active" — không muốn tự chuyển
  // sang sơ đồ vừa sao chép, chỉ thêm vào danh sách rồi giữ nguyên sheet
  // đang mở.
  const { items } = saveSheet(sheets, null, newTitle, layout.seats, layout.room);
  items.forEach(i => {
    const act = i.id === currentId;
    i.isActive = act;
    i.active = act;
  });
  writeDb(items);
  localStorage.setItem(SEAT_CURRENT_KEY, currentId);
  sheets = items;
  render();
  showToast('Đã sao chép sơ đồ.', 'success');
}

async function doDeleteSheet(id) {
  if (!canEditSeating()) return;
  if (sheets.length <= 1) { showToast('Phải còn ít nhất 1 sơ đồ.', 'warn'); return; }
  const item = sheets.find(i => i.id === id);
  if (!item) return;
  if (!window.confirm(`Xoá sơ đồ "${item.title || 'Sơ đồ'}"? Không thể hoàn tác.`)) return;

  if (id === currentId) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    isDirty = false;
    pendingSaveRequested = false;
    pendingSaveLoud = false;
  }

  if (dataSource === 'gas') {
    showToast('Đang xoá sơ đồ...', 'info');
    let json = null;
    let errMsg = '';
    try {
      json = await postToGas('deleteSeatingChart', { id, role: userRole || '', actor: { name: userName, role: userRole } });
    } catch (err) {
      errMsg = err?.message || '';
    }
    const data = gasData(json);
    const ok = json && json.ok !== false && !data.error;
    if (!ok) {
      showToast(errMsg || (data && data.error) || 'Xoá thất bại — có thể backend chưa hỗ trợ xoá sơ đồ.', 'error');
      return;
    }
    deleteLockedStudents(id);
    try { sheets = await gasListCharts(); } catch { sheets = sheets.filter(i => i.id !== id); }
    if (id === currentId) {
      const next = sheets.find(i => i.isActive ?? i.active) || sheets[0];
      if (next) await applySheet(next, { skipFlush: true });
    }
    render();
    showToast('Đã xoá sơ đồ.', 'success');
    return;
  }

  deleteLockedStudents(id);
  const items = sheets.filter(i => i.id !== id);
  if (id === currentId) {
    const next = items.find(i => i.isActive ?? i.active) || items[0];
    if (next) {
      items.forEach(i => {
        const act = i.id === next.id;
        i.isActive = act;
        i.active = act;
      });
      currentId = next.id;
      currentVersion = Number(next.version || 0);
      lockedStudents = loadLockedStudents(currentId);
      localStorage.setItem(SEAT_CURRENT_KEY, next.id);
      seatState = { left: normalizeRows(next.layout?.seats?.left), right: normalizeRows(next.layout?.seats?.right) };
      roomConfig = normalizeRoom(next.layout?.room);
      publishConfig = readPublish(currentId);
    }
  }
  writeDb(items);
  sheets = items;
  render();
  showToast('Đã xoá sơ đồ.', 'success');
}

/* ---------- Kéo tự do cửa sổ/cửa bằng Pointer Events (chuột + cảm ứng) ---------- */
function startRoomMove(e, el) {
  if (!canEditSeating() || !editMode) return;
  if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  const board = document.querySelector('.seat-board');
  if (!board) return;
  const type = el.dataset.roomType;
  const side = el.dataset.roomSide || roomConfig.door.side;
  const index = el.dataset.roomIndex != null ? +el.dataset.roomIndex : null;
  const startTop = type === 'window' ? roomConfig.windows[side][index].top : roomConfig.door.top;
  roomDrag = { type, origSide: side, index, el, board, lastSide: side, lastTopPct: startTop, pointerId: e.pointerId ?? null };
  try { if (e.pointerId != null) el.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
  document.body.classList.add('seat-room-dragging');
  el.classList.add('is-dragging-room');
  document.addEventListener('pointermove', onRoomMoveMove);
  document.addEventListener('pointerup', onRoomMoveEnd);
  document.addEventListener('pointercancel', onRoomMoveCancel);
}
function onRoomMoveMove(e) {
  if (!roomDrag) return;
  if (roomDrag.pointerId != null && e.pointerId != null && e.pointerId !== roomDrag.pointerId) return;
  const boardRect = roomDrag.board.getBoundingClientRect();
  if (!boardRect.height) return;
  const relY = Math.min(Math.max(e.clientY - boardRect.top, 0), boardRect.height);
  const topPct = Math.min(96, Math.max(2, (relY / boardRect.height) * 100));
  const midX = boardRect.left + boardRect.width / 2;
  const newSide = e.clientX < midX ? 'left' : 'right';
  if (newSide !== roomDrag.lastSide) {
    roomDrag.el.classList.remove(roomDrag.lastSide);
    roomDrag.el.classList.add(newSide);
    roomDrag.lastSide = newSide;
  }
  roomDrag.el.style.top = `${topPct}%`;
  roomDrag.lastTopPct = topPct;
}
function cleanupRoomMoveListeners() {
  document.removeEventListener('pointermove', onRoomMoveMove);
  document.removeEventListener('pointerup', onRoomMoveEnd);
  document.removeEventListener('pointercancel', onRoomMoveCancel);
  document.body.classList.remove('seat-room-dragging');
}
function onRoomMoveCancel(e) {
  if (!roomDrag) return;
  if (roomDrag.pointerId != null && e.pointerId != null && e.pointerId !== roomDrag.pointerId) return;
  cleanupRoomMoveListeners();
  roomDrag = null;
  renderBoard();
}
function onRoomMoveEnd(e) {
  if (!roomDrag) return;
  if (roomDrag.pointerId != null && e.pointerId != null && e.pointerId !== roomDrag.pointerId) return;
  cleanupRoomMoveListeners();
  const { type, origSide, index, lastSide, lastTopPct } = roomDrag;
  const next = cloneRoom(roomConfig);
  if (type === 'window') {
    if (origSide !== lastSide && next.windows[lastSide].length >= 4) {
      roomDrag = null;
      renderBoard();
      showToast('Mỗi bên tối đa 4 cửa sổ.', 'warn');
      return;
    }
    const item = next.windows[origSide][index];
    next.windows[origSide].splice(index, 1);
    next.windows[lastSide].push({ top: lastTopPct, height: item.height });
  } else {
    next.door.side = lastSide;
    next.door.top = lastTopPct;
  }
  roomConfig = normalizeRoom(next);
  roomDrag = null;
  markDirty();
  renderBoard();
  showToast('Đã đổi vị trí — đang tự lưu.', 'info');
}

function startRoomResize(e, handle) {
  if (!canEditSeating() || !editMode) return;
  if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  const el = handle.closest('[data-room-type]');
  const board = document.querySelector('.seat-board');
  if (!el || !board) return;
  const boardRect = board.getBoundingClientRect();
  const scale = boardRect.height / (board.clientHeight || 1);
  roomResize = {
    type: el.dataset.roomType,
    side: el.dataset.roomSide || roomConfig.door.side,
    index: el.dataset.roomIndex != null ? +el.dataset.roomIndex : null,
    el, startY: e.clientY, startHeight: el.offsetHeight, scale,
    lastHeight: null,
    pointerId: e.pointerId ?? null,
  };
  try { if (e.pointerId != null) handle.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
  document.body.classList.add('seat-room-dragging');
  document.addEventListener('pointermove', onRoomResizeMove);
  document.addEventListener('pointerup', onRoomResizeEnd);
  document.addEventListener('pointercancel', onRoomResizeCancel);
}
function onRoomResizeMove(e) {
  if (!roomResize) return;
  if (roomResize.pointerId != null && e.pointerId != null && e.pointerId !== roomResize.pointerId) return;
  const deltaPx = (e.clientY - roomResize.startY) / (roomResize.scale || 1);
  const newHeight = Math.min(260, Math.max(30, Math.round(roomResize.startHeight + deltaPx)));
  roomResize.el.style.height = `${newHeight}px`;
  roomResize.lastHeight = newHeight;
}
function cleanupRoomResizeListeners() {
  document.removeEventListener('pointermove', onRoomResizeMove);
  document.removeEventListener('pointerup', onRoomResizeEnd);
  document.removeEventListener('pointercancel', onRoomResizeCancel);
  document.body.classList.remove('seat-room-dragging');
}
function onRoomResizeCancel(e) {
  if (!roomResize) return;
  if (roomResize.pointerId != null && e.pointerId != null && e.pointerId !== roomResize.pointerId) return;
  cleanupRoomResizeListeners();
  roomResize = null;
  renderBoard();
}
function onRoomResizeEnd(e) {
  if (!roomResize) return;
  if (roomResize.pointerId != null && e.pointerId != null && e.pointerId !== roomResize.pointerId) return;
  cleanupRoomResizeListeners();
  const { type, side, index, lastHeight } = roomResize;
  if (lastHeight) {
    const next = cloneRoom(roomConfig);
    if (type === 'window') next.windows[side][index].height = lastHeight;
    else next.door.height = lastHeight;
    roomConfig = normalizeRoom(next);
  }
  roomResize = null;
  markDirty();
  renderBoard();
  showToast('Đã đổi kích thước — đang tự lưu.', 'info');
}

function handleFrontDrop(targetIdx) {
  if (!canEditSeating() || !editMode) return;
  if (dragFrontIndex === null || dragFrontIndex === targetIdx) { dragFrontIndex = null; return; }
  const next = cloneRoom(roomConfig);
  const tmp = next.front[targetIdx];
  next.front[targetIdx] = next.front[dragFrontIndex];
  next.front[dragFrontIndex] = tmp;
  // Cửa vật lý ở tường trái/phải tự đồng bộ theo vị trí mới của ô "CỬA RA VÀO"
  const doorIdx = next.front.findIndex(f => f.key === 'door');
  if (doorIdx === 0) next.door.side = 'left';
  else if (doorIdx === 2) next.door.side = 'right';
  roomConfig = normalizeRoom(next);
  dragFrontIndex = null;
  markDirty();
  renderBoard();
  showToast('Đã đổi vị trí — đang tự lưu.', 'info');
}

function handleReset() {
  if (!canEditSeating()) return;
  if (!editMode) { showToast('Bấm "Bật sửa" trước khi khôi phục sơ đồ.', 'warn'); return; }
  if (!window.confirm('Xoá toàn bộ chỗ ngồi, trả về lưới trống?')) return;
  clearTapSelection();
  lockedStudents.clear();
  saveLockedStudents(currentId, lockedStudents);
  commitSeatState(cloneState(SEAT_DEFAULT));
}

/* Random = xếp lại TOÀN BỘ học sinh của lớp vào chỗ ngồi một cách ngẫu
 * nhiên — kể cả những em đang chưa có chỗ (ghế trống) — chứ không chỉ xáo
 * vị trí của những ai hiện đã ngồi sẵn. Ghế đã khoá thì giữ nguyên người
 * đang ngồi, không đụng tới. */
function handleRandom() {
  if (!canEditSeating()) return;
  if (!editMode) { showToast('Bấm "Bật sửa" trước khi random chỗ ngồi.', 'warn'); return; }

  // Toàn bộ vị trí ghế trên sơ đồ (kể cả đang trống).
  const allPositions = [];
  for (const side of ['left', 'right']) {
    seatState[side].forEach((row, rowIdx) => {
      row.forEach((_name, seatIdx) => allPositions.push({ side, row: rowIdx, seat: seatIdx }));
    });
  }

  // Tách ghế đã khoá (giữ nguyên) khỏi ghế có thể xếp lại (trống hoặc chưa khoá).
  const lockedNames = new Set();
  const freePositions = [];
  allPositions.forEach(pos => {
    const name = seatAt(seatState, pos);
    if (name && lockedStudents.has(name)) lockedNames.add(name);
    else freePositions.push(pos);
  });

  // Toàn bộ học sinh của lớp CHƯA bị khoá chỗ — bao gồm cả những em hiện
  // đang chưa có chỗ ngồi — sẽ được xáo và xếp lại vào các ghế trên.
  const namesToPlace = SEAT_STUDENTS.filter(name => !lockedNames.has(name));

  if (freePositions.length === 0) {
    showToast('Tất cả chỗ đã khoá — không có chỗ nào để random.', 'warn');
    return;
  }
  if (namesToPlace.length === 0) {
    showToast('Không có học sinh nào để random (tất cả đã khoá chỗ).', 'warn');
    return;
  }

  const shuffled = namesToPlace.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  let next = cloneState(seatState);
  freePositions.forEach((pos, i) => { next = withSeatSet(next, pos, shuffled[i] || ''); });
  commitSeatState(next);

  const overflow = Math.max(0, shuffled.length - freePositions.length);
  showToast(
    overflow > 0
      ? `Đã random ${freePositions.length} chỗ — còn thiếu ${overflow} chỗ ngồi so với số học sinh.`
      : (lockedNames.size > 0
          ? `Đã random toàn bộ chỗ ngồi (giữ nguyên ${lockedNames.size} chỗ đã khoá). Đang tự lưu.`
          : 'Đã random toàn bộ chỗ ngồi. Đang tự lưu.'),
    overflow > 0 ? 'warn' : 'success',
  );
}

/* Đổi bên toàn bộ chỗ ngồi — lấy "lối đi" làm trục đối xứng.
 * Với mỗi hàng, ghế ở khoảng cách d tính từ lối đi bên trái (cột 3-d, vì
 * cột 3 là cột sát lối đi nhất) được hoán đổi với ghế cùng khoảng cách d
 * bên phải (cột d, vì cột 0 bên phải sát lối đi nhất) — nên sau khi đổi,
 * khoảng cách từ chỗ mới đến lối đi luôn bằng khoảng cách từ chỗ cũ đến
 * lối đi. Cặp nào có 1 trong 2 chỗ đã khoá thì giữ nguyên cả cặp, không đổi. */
function handleSwapSide() {
  if (!canEditSeating()) return;
  if (!editMode) { showToast('Bấm "Bật sửa" trước khi đổi bên.', 'warn'); return; }
  if (!window.confirm('Đổi bên toàn bộ chỗ ngồi (trái ↔ phải)? Khoảng cách từ mỗi chỗ đến lối đi sẽ được giữ nguyên. Các chỗ đã khoá sẽ không bị đổi.')) return;

  let next = cloneState(seatState);
  let swappedPairs = 0, skippedLocked = 0;

  for (let row = 0; row < seatState.left.length; row++) {
    for (let d = 0; d < 4; d++) {
      const leftPos  = { side: 'left',  row, seat: 3 - d };
      const rightPos = { side: 'right', row, seat: d };
      const leftName  = seatAt(seatState, leftPos);
      const rightName = seatAt(seatState, rightPos);
      if ((leftName && lockedStudents.has(leftName)) || (rightName && lockedStudents.has(rightName))) {
        if (leftName || rightName) skippedLocked++;
        continue; // có chỗ đã khoá trong cặp — giữ nguyên, không đổi
      }
      if (leftName === rightName) continue; // cả hai cùng trống (hoặc trùng) — không cần đổi
      next = withSeatSet(next, leftPos, rightName);
      next = withSeatSet(next, rightPos, leftName);
      swappedPairs++;
    }
  }

  if (swappedPairs === 0) {
    showToast(
      skippedLocked > 0
        ? 'Các cặp chỗ đối xứng còn lại đều có chỗ đã khoá — không có gì để đổi bên.'
        : 'Không có chỗ ngồi nào cần đổi bên.',
      'warn',
    );
    return;
  }

  commitSeatState(next);
  showToast(
    skippedLocked > 0
      ? `Đã đổi bên ${swappedPairs} cặp chỗ (giữ nguyên ${skippedLocked} cặp có chỗ đã khoá). Đang tự lưu.`
      : `Đã đổi bên ${swappedPairs} cặp chỗ. Đang tự lưu.`,
    'success',
  );
}

function handleToggleLock(name) {
  if (!canEditSeating() || !editMode || !name) return;
  if (lockedStudents.has(name)) lockedStudents.delete(name);
  else lockedStudents.add(name);
  saveLockedStudents(currentId, lockedStudents);
  const pos = findSeat(seatState, name);
  if (pos) patchCells([pos]); else renderBoard();
}

/* Kéo học sinh từ 1 ghế ra khu "Danh sách học sinh" → trả về chưa xếp chỗ. */
function handleUnassignDrop() {
  if (!canEditSeating() || !dragPayload) { dragPayload = null; return; }
  if (dragPayload.type !== 'seat') { dragPayload = null; return; } // đã ở sidebar rồi thì thôi
  if (lockedStudents.has(dragPayload.name)) {
    showToast(`"${dragPayload.name}" đang khoá chỗ — bỏ khoá trước khi bỏ ra khỏi ghế.`, 'warn');
    dragPayload = null;
    return;
  }
  commitSeatState(withSeatSet(seatState, dragPayload.pos, ''));
  dragPayload = null;
}

function handleDrop(target) {
  if (!canEditSeating() || !dragPayload || !dragPayload.name) return;
  // Chặn đổi chỗ nếu học sinh đang kéo, hoặc học sinh đang ngồi ở ô đích,
  // đã được khoá — phải bỏ khoá trước mới di chuyển được.
  const targetName = seatAt(seatState, target);
  if (targetName && lockedStudents.has(targetName)) {
    showToast(`"${targetName}" đang khoá chỗ — bỏ khoá trước khi đổi.`, 'warn');
    dragPayload = null;
    return;
  }
  if (dragPayload.type === 'seat' && lockedStudents.has(dragPayload.name)) {
    showToast(`"${dragPayload.name}" đang khoá chỗ — bỏ khoá trước khi đổi.`, 'warn');
    dragPayload = null;
    return;
  }
  commitSeatState(withSeatMove(seatState, dragPayload, target));
  dragPayload = null;
}

function updateSeatCountdownText() {
  const el = document.getElementById('seat-blocked-countdown-num');
  if (el) el.textContent = String(seatAccessCountdown);
}

function stopAccessPolling() {
  if (seatAccessPollTimer) {
    clearInterval(seatAccessPollTimer);
    seatAccessPollTimer = null;
  }
}

function startAccessPolling() {
  // Dọn dẹp timer cũ trước khi khởi tạo (chống Memory Leak - BUG-03)
  stopAccessPolling();
  // GVCN/lớp trưởng luôn xem/sửa được — không cần tự mở/tự khoá theo trạng
  // thái công bố. Không có gasUrl thì cũng không có gì để hỏi lại.
  if (!gasUrl || canEditSeating()) return;
  seatAccessCountdown = SEAT_ACCESS_POLL_SECONDS;
  seatAccessPollTimer = setInterval(() => {
    seatAccessCountdown -= 1;
    if (seatAccessCountdown > 0) { updateSeatCountdownText(); return; }
    seatAccessCountdown = SEAT_ACCESS_POLL_SECONDS;
    checkAccessNow();
  }, 1000);
}

// Dọn dẹp polling khi tab ẩn hoặc khi trang đóng
window.addEventListener('beforeunload', stopAccessPolling);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopAccessPolling();
  } else {
    startAccessPolling();
  }
});

// Hỏi lại trạng thái công bố mỗi 10 giây (đồng hồ đếm ngược ở trên).
// Dùng action nhẹ "watchSeatingChart" (chỉ trả id + version + accessStatus)
// thay vì gọi "getSeatingAccess" đầy đủ — giảm tải đáng kể khi nhiều học
// sinh cùng mở sơ đồ và poll đồng thời.
// Logic xử lý:
// - Không thay đổi gì (version + accessStatus giữ nguyên) → chỉ tick đồng hồ.
// - accessStatus đổi → gọi thêm getSeatingChartWithAccess để lấy layout thật
//   + access đầy đủ (1 roundtrip), rồi áp vào UI.
let _lastWatchVersion    = 0;
let _lastWatchAccStatus  = '';

async function gasWatchChart(id) {
  const json = await fetchFromGas({ action: 'watchSeatingChart', id: id || '' });
  const data = gasData(json);
  if (json?.restricted || data.restricted) {
    return {
      id:           data.id || id || null,
      version:      0,
      updatedAt:    '',
      accessStatus: 'private',
      restricted:   true,
    };
  }
  if (!data.id) return null;
  return {
    id:           data.id,
    version:      Number(data.version || 0),
    updatedAt:    data.updatedAt || '',
    // Worker trả accessStatus theo giá trị API ('public'/'restricted'/'private');
    // dịch sang UI-label ngay tại đây để các so sánh bên dưới nhất quán.
    accessStatus: seatStatusFromApi(data.accessStatus || 'private'),
    restricted:   false,
  };
}

async function checkAccessNow() {
  if (!gasUrl || canEditSeating()) return;

  const wasBlocked = !canViewSeating(
    publishConfig.status || 'private',
    publishConfig.previewStudents || publishConfig.preview_students || '',
    publishConfig,
  );

  // ── Bước 1: poll nhẹ — chỉ metadata ──────────────────────────────────────
  let watch;
  try {
    watch = await gasWatchChart(currentId);
  } catch {
    updateSeatCountdownText();
    return;
  }
  if (!watch) { updateSeatCountdownText(); return; } // lỗi mạng tạm thời

  if (watch.restricted) {
    _lastWatchVersion   = 0;
    _lastWatchAccStatus = 'private';
    seatState = cloneState(SEAT_DEFAULT);
    currentVersion = 0;
    publishConfig = { status: 'private', allowed: false };
    if (!wasBlocked) {
      showToast('Sơ đồ đã được chuyển về chế độ riêng tư.', 'warn');
      render();
    } else {
      updateSeatCountdownText();
    }
    return;
  }

  if (!currentId && watch.id) {
    currentId = watch.id;
    lockedStudents = loadLockedStudents(currentId);
    localStorage.setItem(SEAT_CURRENT_KEY, currentId);
    try { sheets = await gasListCharts(); } catch { /* ignore */ }
  }

  const versionUnchanged   = watch.version    === _lastWatchVersion;
  const accStatusUnchanged = watch.accessStatus === _lastWatchAccStatus;

  if (versionUnchanged && accStatusUnchanged && _lastWatchVersion !== 0) {
    // Không có gì thay đổi — chỉ tick đếm ngược, không fetch thêm.
    updateSeatCountdownText();
    return;
  }

  // ── Bước 2: có thay đổi → lấy đầy đủ (chart + access) ───────────────────
  _lastWatchVersion   = watch.version;
  _lastWatchAccStatus = watch.accessStatus;

  const title = sheets.find(i => i.id === currentId)?.title || '';
  let combined = null;
  let access = null;
  try {
    combined = await gasGetChartWithAccess(currentId, title);
    if (combined !== null) {
      // Backend hỗ trợ action gộp — 1 roundtrip
      if (combined.restricted) {
        seatState = cloneState(SEAT_DEFAULT);
        currentVersion = 0;
      } else if (combined.chart?.layout?.seats) {
        seatState = {
          left:  normalizeRows(combined.chart.layout.seats.left),
          right: normalizeRows(combined.chart.layout.seats.right),
        };
        currentVersion = Number(combined.chart.version || watch.version || currentVersion);
        if (dataSource === 'gas') {
          roomConfig = normalizeRoom(combined.chart.layout.room || roomConfig);
          persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion });
        }
      }
      access = combined.access;
    } else {
      // Fallback: 2 request song song (backend cũ không có action gộp)
      const [res, acc] = await Promise.all([
        gasGetChart(currentId),
        gasGetAccess(currentId, title),
      ]);
      if (res.restricted) {
        seatState = cloneState(SEAT_DEFAULT);
        currentVersion = 0;
      } else if (res.chart?.layout?.seats) {
        seatState = {
          left:  normalizeRows(res.chart.layout.seats.left),
          right: normalizeRows(res.chart.layout.seats.right),
        };
        currentVersion = Number(res.chart.version || watch.version || currentVersion);
        if (dataSource === 'gas') {
          roomConfig = normalizeRoom(res.chart.layout.room || roomConfig);
          persistLayoutToDb(currentId, seatState, roomConfig, { title, version: currentVersion });
        }
      }
      access = acc;
    }
  } catch {
    updateSeatCountdownText();
    return;
  }

  if (!access) { updateSeatCountdownText(); return; }
  publishConfig = access;

  const isBlockedNow = !canViewSeating(
    publishConfig.status || 'private',
    publishConfig.previewStudents || publishConfig.preview_students || '',
    publishConfig,
  );
  const newStatus = publishConfig.status || 'private';

  if (wasBlocked && !isBlockedNow) {
    showToast(
      newStatus === 'preview'
        ? 'Bạn vừa được thêm vào danh sách xem trước.'
        : 'Sơ đồ vừa được công bố.',
      'success',
    );
    render();
  } else if (!wasBlocked && isBlockedNow) {
    showToast('Sơ đồ đã được chuyển về chế độ riêng tư.', 'warn');
    render();
  } else if (isBlockedNow) {
    updateSeatCountdownText();
  } else {
    // Sơ đồ cập nhật nội dung nhưng trạng thái công bố không đổi — chỉ patch board
    // để không làm mất focus ô #seat-search hay đóng dropdown đang mở.
    renderBoard();
  }
}

/* ---------- Boot ---------- */
async function boot() {
  // ── Bước 1: Hiện ngay cache từ lần trước (stale-while-revalidate) ──────────
  // loadSeatState() đã đọc DB local ở trên — render() hiện luôn không trắng màn
  // hình. Người dùng thấy sơ đồ gần như tức thì; GAS fetch chạy ngầm phía sau.
  render();

  if (!gasUrl) { dataSource = 'local'; return; }

  // Tải danh sách lớp song song, không chặn việc hiện sơ đồ.
  loadSeatRoster().then(() => render()).catch(() => {});

  try {
    // ── Bước 2: Fetch danh sách sơ đồ (nhẹ, chỉ metadata) ──────────────────
    const charts = await gasListCharts();
    dataSource = 'gas';

    if (charts.length) {
      sheets = charts;
      const active = charts.find(c => c.isActive ?? c.active) || charts[0];
      currentId = active.id;
      lockedStudents = loadLockedStudents(currentId);
      localStorage.setItem(SEAT_CURRENT_KEY, currentId);

      // ── Bước 3: Gộp getChart + getAccess → 1 request song song ─────────────
      // Thử action mới (getSeatingChartWithAccess) trước; nếu backend chưa hỗ
      // trợ thì fallback về 2 request song song để vẫn nhanh hơn tuần tự.
      let res, access;
      const combined = await gasGetChartWithAccess(currentId, active.title);
      if (combined !== null) {
        // Backend hỗ trợ action gộp — 1 roundtrip duy nhất
        res    = { chart: combined.chart, restricted: combined.restricted, status: combined.status };
        access = combined.access;
      } else {
        // Fallback: 2 request chạy SONG SONG (Promise.all) thay vì tuần tự
        [res, access] = await Promise.all([
          gasGetChart(currentId),
          gasGetAccess(currentId, active.title),
        ]);
      }

      if (res.restricted) {
        seatState = cloneState(SEAT_DEFAULT);
        currentVersion = 0;
        roomConfig = normalizeRoom(null);
      } else if (res.chart?.layout?.seats) {
        seatState = { left: normalizeRows(res.chart.layout.seats.left), right: normalizeRows(res.chart.layout.seats.right) };
        currentVersion = Number(res.chart.version ?? active.version ?? 0);
        roomConfig = normalizeRoom(res.chart.layout?.room);
        // Ghi lại vào DB nhiều-sơ-đồ để lần preload/reload sau còn giữ được
        // (xem comment ở persistLayoutToDb).
        persistLayoutToDb(currentId, seatState, roomConfig, { title: active.title, version: currentVersion, active: true });
      } else {
        currentVersion = Number(active.version ?? 0);
        roomConfig = normalizeRoom(res.chart?.layout?.room);
      }
      publishConfig = access || { status: 'private' };
      // Ghi baseline cho watchSeatingChart: poll đầu tiên sau boot() sẽ bỏ
      // qua fetch đầy đủ nếu version + accessStatus chưa thay đổi.
      _lastWatchVersion   = currentVersion;
      _lastWatchAccStatus = publishConfig.status || 'private';
    } else {
      // Sheet SEATING CHART chưa có sơ đồ nào — vẫn hiện lưới trống cục bộ;
      // bấm "Lưu sơ đồ" sẽ tạo dòng đầu tiên thật trên Sheet.
      sheets = [];
      currentId = '';
      currentVersion = 0;
      lockedStudents = loadLockedStudents('');
      seatState = cloneState(SEAT_DEFAULT);
      roomConfig = normalizeRoom(null);
      publishConfig = { status: 'private' };
      _lastWatchVersion   = 0;
      _lastWatchAccStatus = 'private';
    }
    render();
  } catch (e) {
    dataSource = 'local';
    showToast('Không kết nối được Google Sheets — đang dùng dữ liệu cục bộ.', 'warn');
  }

  startAccessPolling();
}

/* ---------- Fit-to-screen: scale .seat-board để vừa .seat-board-wrap ----------
   Chạy sau mỗi render() và khi cửa sổ thay đổi kích thước. CSS overflow:hidden
   loại scrollbar; transform:scale() thu nhỏ nội dung thay vì cắt bỏ.          */
function fitBoard() {
  const wrap  = document.querySelector('.seat-board-wrap');
  const board = document.querySelector('.seat-board');
  if (!wrap || !board) return;

  // Mobile (≤900px): board giữ kích thước tự nhiên, wrap cuộn ngang+dọc.
  // Không scale — xoá transform cũ nếu có rồi thoát.
  if (window.matchMedia('(max-width:900px)').matches) {
    board.style.transform = '';
    board.style.transformOrigin = '';
    board.style.width  = '';
    board.style.height = '';
    return;
  }

  // Desktop: scale board để vừa wrap (fit-to-screen), không cuộn.
  // Reset về tự nhiên trước khi đo để không bị ảnh hưởng bởi scale cũ.
  board.style.transform = '';
  board.style.transformOrigin = '';
  board.style.width  = '';
  board.style.height = '';

  const wW = wrap.clientWidth;
  const wH = wrap.clientHeight;
  const bW = board.scrollWidth;
  const bH = board.scrollHeight;

  // Guard: iframe/WebView chưa layout xong → 0, tránh NaN/Infinity.
  if (!wW || !bW || !wH || !bH) return;

  const scale = Math.min(wW / bW, wH / bH, 1); // chỉ thu nhỏ, không phóng to

  if (scale < 1) {
    board.style.transformOrigin = 'top left';
    board.style.transform = `scale(${scale})`;
    // Set kích thước box = nội dung tự nhiên để overflow:hidden không
    // cắt trước khi scale áp dụng.
    board.style.width  = `${bW}px`;
    board.style.height = `${bH}px`;
  }
}

let _fitBoardTimer = null;
function scheduleFitBoard() {
  clearTimeout(_fitBoardTimer);
  _fitBoardTimer = setTimeout(fitBoard, 40);
}

function initSeating(opts = {}) {
  gasUrl   = opts.gasUrl   || null;
  userRole = opts.userRole || null;
  desktopUser = readDesktopUser();
  userName = opts.userName || readDesktopUserName(desktopUser);
  // Reset watch-state khi khởi tạo mới để poll đầu tiên luôn fetch đầy đủ.
  _lastWatchVersion   = 0;
  _lastWatchAccStatus = '';
  window.addEventListener('resize', scheduleFitBoard);
  void boot();
}

/* Auto-init khi dùng độc lập (không qua seating-window.html gọi initSeating) */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('seating-root') && !window.__seating_manual_init) initSeating();
  });
} else if (document.getElementById('seating-root') && !window.__seating_manual_init) {
  initSeating();
}


/* ============================================================
   AI XẾP CHỖ NGỒI — Dùng chung token/endpoint aiCall với Bảng chấm (không dùng Aris)
   ============================================================ */
const aiSeatState = {
  busy: false,
  prompt: '',
  error: '',
  preview: null,
  prevSeatState: null,
};

function safeCloneSeatState(st) {
  return {
    left: normalizeRows(st?.left),
    right: normalizeRows(st?.right),
  };
}

function resolveSeatingStudentName(raw) {
  const q = seatNorm(raw).replace(/\s+/g, ' ');
  if (!q) return null;
  for (const s of SEAT_STUDENTS) {
    if (seatNorm(s) === q) return s;
  }
  for (const s of SEAT_STUDENTS) {
    const full = seatNorm(SEAT_FULL_NAME[s] || '').replace(/\s+/g, ' ');
    if (full && full === q) return s;
  }
  const suffixMatches = [];
  for (const s of SEAT_STUDENTS) {
    const sn = seatNorm(s);
    const fn = seatNorm(SEAT_FULL_NAME[s] || '').replace(/\s+/g, ' ');
    if (sn.endsWith(' ' + q) || fn.endsWith(' ' + q)) suffixMatches.push(s);
  }
  if (suffixMatches.length === 1) return suffixMatches[0];

  const qTokens = q.split(' ').filter(Boolean);
  if (qTokens.length >= 2) {
    const seqMatches = [];
    for (const s of SEAT_STUDENTS) {
      const fTokens = seatNorm(SEAT_FULL_NAME[s] || '').split(/\s+/).filter(Boolean);
      let idx = 0;
      for (const ft of fTokens) {
        if (ft === qTokens[idx]) idx++;
        if (idx === qTokens.length) break;
      }
      if (idx === qTokens.length) {
        const lastMatches = fTokens[fTokens.length - 1] === qTokens[qTokens.length - 1];
        seqMatches.push({ s, lastMatches });
      }
    }
    const exactLast = seqMatches.filter(m => m.lastMatches);
    if (exactLast.length === 1) return exactLast[0].s;
    if (seqMatches.length >= 1) return seqMatches[0].s;
  }

  if (suffixMatches.length > 0) return suffixMatches[0];
  for (const s of SEAT_STUDENTS) {
    const fn = seatNorm(SEAT_FULL_NAME[s] || '');
    if (fn && fn.includes(q)) return s;
  }
  return null;
}

function solveSeatingConstraints(currentSeats, constraints, lockedSet) {
  const base2D = safeCloneSeatState(currentSeats);
  const toFlat = st2D => ({
    left: st2D.left.flat().slice(0, 28).map(x => String(x || '').trim()),
    right: st2D.right.flat().slice(0, 28).map(x => String(x || '').trim()),
  });
  const fromFlat = fl => ({
    left: Array.from({ length: 7 }, (_, r) => fl.left.slice(r * 4, r * 4 + 4).map(x => String(x || '').trim())),
    right: Array.from({ length: 7 }, (_, r) => fl.right.slice(r * 4, r * 4 + 4).map(x => String(x || '').trim())),
  });

  const baseFlat = toFlat(base2D);
  const next = { left: baseFlat.left.slice(), right: baseFlat.right.slice() };
  while (next.left.length < 28) next.left.push('');
  while (next.right.length < 28) next.right.push('');

  const locked = lockedSet instanceof Set ? lockedSet : new Set();
  const pinnedIndices = new Set();
  const slotKey = (side, idx) => `${side}:${idx}`;
  const validSet = new Set(SEAT_STUDENTS);

  const findInFlat = (fl, name) => {
    for (const side of ['left', 'right']) {
      const idx = fl[side].indexOf(name);
      if (idx !== -1) return { side, idx };
    }
    return null;
  };

  for (const side of ['left', 'right']) {
    for (let i = 0; i < 28; i++) {
      if (next[side][i] && locked.has(next[side][i])) pinnedIndices.add(slotKey(side, i));
    }
  }

  // Ghi nhận các cặp ngồi cạnh nhau ở sơ đồ cũ (để tách nhóm cũ khi user yêu cầu)
  const oldNeighborPairs = new Set();
  const pairKey = (a, b) => (a < b ? `${a}||${b}` : `${b}||${a}`);
  for (const side of ['left', 'right']) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 3; c++) {
        const a = baseFlat[side][r * 4 + c];
        const b = baseFlat[side][r * 4 + c + 1];
        if (a && b) oldNeighborPairs.add(pairKey(a, b));
      }
    }
  }

  // 1) placeAt: đặt học sinh vào đúng chỗ hiện tại của học sinh khác (hoặc toạ độ chỉ định)
  const placeAtList = Array.isArray(constraints?.placeAt) ? constraints.placeAt : [];
  let appliedPlaceAt = 0;
  for (const p of placeAtList) {
    const stu = resolveSeatingStudentName(p?.student);
    if (!stu || locked.has(stu)) continue;
    let targetPos = null;
    const targetStu = resolveSeatingStudentName(p?.atStudent || p?.atStudentCurrentSeat);
    if (targetStu) {
      targetPos = findInFlat(baseFlat, targetStu);
    } else if ((p?.side === 'left' || p?.side === 'right') && Number.isInteger(p?.row) && Number.isInteger(p?.col)) {
      if (p.row >= 0 && p.row < 7 && p.col >= 0 && p.col < 4) {
        targetPos = { side: p.side, idx: p.row * 4 + p.col };
      }
    }
    if (!targetPos || pinnedIndices.has(slotKey(targetPos.side, targetPos.idx))) continue;
    const curPos = findInFlat(next, stu);
    const displaced = next[targetPos.side][targetPos.idx];
    if (curPos) next[curPos.side][curPos.idx] = displaced;
    next[targetPos.side][targetPos.idx] = stu;
    pinnedIndices.add(slotKey(targetPos.side, targetPos.idx));
    appliedPlaceAt += 1;
  }

  // Đảm bảo đủ đúng 54 học sinh, không trùng, ghế trống là ''
  const seen = new Set();
  for (const side of ['left', 'right']) {
    for (let i = 0; i < 28; i++) {
      const name = next[side][i];
      if (!name || !validSet.has(name) || seen.has(name)) next[side][i] = '';
      else seen.add(name);
    }
  }
  const missing = SEAT_STUDENTS.filter(s => !seen.has(s));
  for (const side of ['left', 'right']) {
    for (let i = 0; i < 28 && missing.length; i++) {
      if (!next[side][i] && !pinnedIndices.has(slotKey(side, i))) {
        next[side][i] = missing.shift();
      }
    }
  }

  const frontRow = [...new Set(
    (Array.isArray(constraints?.frontRow) ? constraints.frontRow : [])
      .map(resolveSeatingStudentName).filter(Boolean)
  )];
  const sitTogether = (Array.isArray(constraints?.sitTogether) ? constraints.sitTogether : [])
    .map(pair => Array.isArray(pair) ? [...new Set(pair.map(resolveSeatingStudentName).filter(Boolean))] : [])
    .filter(pair => pair.length >= 2);
  const keepApart = (Array.isArray(constraints?.keepApart) ? constraints.keepApart : [])
    .map(pair => Array.isArray(pair) ? [...new Set(pair.map(resolveSeatingStudentName).filter(Boolean))] : [])
    .filter(pair => pair.length >= 2);
  const spreadGroups = (Array.isArray(constraints?.spreadGroups) ? constraints.spreadGroups : [])
    .map(g => Array.isArray(g) ? [...new Set(g.map(resolveSeatingStudentName).filter(Boolean))] : [])
    .filter(g => g.length >= 2);
  const separateOld = Boolean(constraints?.separateCurrentNeighbors);

  const requestedTogetherPairs = new Set();
  for (const pair of sitTogether) {
    for (let i = 0; i < pair.length - 1; i++) {
      requestedTogetherPairs.add(pairKey(pair[i], pair[i + 1]));
    }
  }

  const swapSlots = (fl, a, b) => {
    const tmp = fl[a.side][a.idx];
    fl[a.side][a.idx] = fl[b.side][b.idx];
    fl[b.side][b.idx] = tmp;
  };

  // Bước xếp trực tiếp trước: kéo học sinh bàn đầu xuống row 6 & kéo cặp sitTogether về cạnh nhau
  for (const s of frontRow) {
    const pos = findInFlat(next, s);
    if (!pos || Math.floor(pos.idx / 4) === 6 || pinnedIndices.has(slotKey(pos.side, pos.idx))) continue;
    const frontCandidates = [];
    for (const side of ['left', 'right']) {
      for (let c = 0; c < 4; c++) {
        const idx = 6 * 4 + c;
        const occ = next[side][idx];
        if (!pinnedIndices.has(slotKey(side, idx)) && !frontRow.includes(occ)) {
          frontCandidates.push({ side, idx });
        }
      }
    }
    if (frontCandidates.length) swapSlots(next, pos, frontCandidates[0]);
  }

  for (const pair of sitTogether) {
    for (let i = 0; i < pair.length - 1; i++) {
      const a = pair[i], b = pair[i + 1];
      const pa = findInFlat(next, a), pb = findInFlat(next, b);
      if (!pa || !pb) continue;
      if (pa.side === pb.side && Math.floor(pa.idx / 4) === Math.floor(pb.idx / 4) && Math.abs((pa.idx % 4) - (pb.idx % 4)) === 1) continue;
      const tryPlaceNextTo = (anchor, mover) => {
        if (pinnedIndices.has(slotKey(mover.side, mover.idx))) return false;
        const r = Math.floor(anchor.idx / 4), c = anchor.idx % 4;
        const adjCols = [c + 1, c - 1].filter(x => x >= 0 && x < 4);
        for (const ac of adjCols) {
          const targetIdx = r * 4 + ac;
          const occ = next[anchor.side][targetIdx];
          if (!pinnedIndices.has(slotKey(anchor.side, targetIdx)) && !frontRow.includes(occ)) {
            swapSlots(next, mover, { side: anchor.side, idx: targetIdx });
            return true;
          }
        }
        return false;
      };
      if (!tryPlaceNextTo(pa, pb)) tryPlaceNextTo(pb, pa);
    }
  }

  const posMap = fl => {
    const m = new Map();
    for (const side of ['left', 'right']) {
      for (let i = 0; i < 28; i++) {
        if (fl[side][i]) m.set(fl[side][i], { side, row: Math.floor(i / 4), col: i % 4 });
      }
    }
    return m;
  };

  const scoreState = fl => {
    const pm = posMap(fl);
    let penalty = 0;
    for (const s of frontRow) {
      const p = pm.get(s);
      if (p && p.row !== 6) penalty += 260 + (6 - p.row) * 25;
    }
    for (const pair of sitTogether) {
      for (let i = 0; i < pair.length - 1; i++) {
        const a = pm.get(pair[i]), b = pm.get(pair[i + 1]);
        if (!a || !b) continue;
        const isAdj = a.side === b.side && a.row === b.row && Math.abs(a.col - b.col) === 1;
        if (!isAdj) {
          penalty += 260 + (a.side !== b.side ? 35 : 0) + Math.abs(a.row - b.row) * 10 + Math.abs(a.col - b.col) * 5;
        }
      }
    }
    for (const pair of keepApart) {
      for (let i = 0; i < pair.length; i++) {
        for (let j = i + 1; j < pair.length; j++) {
          const a = pm.get(pair[i]), b = pm.get(pair[j]);
          if (!a || !b) continue;
          if (a.side === b.side) {
            const dist = Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
            if (dist <= 1) penalty += 280;
            else if (dist === 2) penalty += 110;
          } else if (a.row === b.row && ((a.side === 'left' && a.col === 3 && b.col === 0) || (b.side === 'left' && b.col === 3 && a.col === 0))) {
            penalty += 90;
          }
        }
      }
    }
    for (const grp of spreadGroups) {
      for (let i = 0; i < grp.length; i++) {
        for (let j = i + 1; j < grp.length; j++) {
          const a = pm.get(grp[i]), b = pm.get(grp[j]);
          if (!a || !b || a.side !== b.side) continue;
          const dist = Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
          if (dist <= 1) penalty += 45;
          else if (dist === 2) penalty += 15;
        }
      }
    }
    // Ưu tiên giữ 2 ghế trống ở hàng cuối (r0)
    for (const side of ['left', 'right']) {
      for (let i = 0; i < 28; i++) {
        if (!fl[side][i]) {
          const row = Math.floor(i / 4);
          if (row > 0) penalty += row * 6;
        }
      }
    }
    // Khi user yêu cầu tách nhóm hay nói chuyện cũ, giảm các cặp hàng xóm cũ lặp lại
    if (separateOld) {
      for (const side of ['left', 'right']) {
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < 3; c++) {
            const a = fl[side][r * 4 + c];
            const b = fl[side][r * 4 + c + 1];
            if (!a || !b) continue;
            const pk = pairKey(a, b);
            if (oldNeighborPairs.has(pk) && !requestedTogetherPairs.has(pk)) {
              penalty += 14;
            }
          }
        }
      }
    }
    return penalty;
  };

  const movable = [];
  for (const side of ['left', 'right']) {
    for (let i = 0; i < 28; i++) {
      if (!pinnedIndices.has(slotKey(side, i))) movable.push({ side, idx: i });
    }
  }

  let bestScore = scoreState(next);
  for (let step = 0; step < 3600 && bestScore > 0 && movable.length >= 2; step++) {
    const a = movable[Math.floor(Math.random() * movable.length)];
    const b = movable[Math.floor(Math.random() * movable.length)];
    if (a === b) continue;
    swapSlots(next, a, b);
    const sc = scoreState(next);
    if (sc <= bestScore) bestScore = sc;
    else swapSlots(next, a, b);
  }

  const finalMap = posMap(next);
  const satTogether = sitTogether.filter(p => {
    for (let i = 0; i < p.length - 1; i++) {
      const a = finalMap.get(p[i]), b = finalMap.get(p[i + 1]);
      if (!a || !b || a.side !== b.side || a.row !== b.row || Math.abs(a.col - b.col) !== 1) return false;
    }
    return true;
  }).length;
  const satApart = keepApart.filter(p => {
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const a = finalMap.get(p[i]), b = finalMap.get(p[j]);
        if (!a || !b) return false;
        if (a.side === b.side && Math.abs(a.row - b.row) + Math.abs(a.col - b.col) <= 2) return false;
      }
    }
    return true;
  }).length;
  const satFront = frontRow.filter(s => finalMap.get(s)?.row === 6).length;

  return {
    seats: fromFlat(next),
    statsText: `Đủ ${SEAT_STUDENTS.length} HS · Ngồi cạnh: ${satTogether}/${sitTogether.length} cặp · Tách xa: ${satApart}/${keepApart.length} cặp · Bàn đầu: ${satFront}/${frontRow.length} HS · Đổi vị trí: ${appliedPlaceAt}`,
  };
}

async function aiParseSeatingConstraints(promptText) {
  const roster = SEAT_STUDENTS.map(s => `${s} (${SEAT_FULL_NAME[s] || s})`).join(', ');
  const serializeSide = (rows, tag) => {
    const out = [];
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c]) out.push(`${tag}[r${r}c${c}]=${rows[r][c]}`);
      }
    }
    return out.join(', ');
  };
  const normState = safeCloneSeatState(seatState);
  const curLeft = serializeSide(normState.left, 'L');
  const curRight = serializeSide(normState.right, 'R');
  const sys = 'Bạn là bộ phân tích yêu cầu xếp chỗ ngồi lớp học. Chỉ trả về đúng 1 JSON object hợp lệ (không markdown) theo schema: {"summary":string,"frontRow":string[],"placeAt":[{"student":string,"atStudent":string}],"sitTogether":string[][],"keepApart":string[][],"spreadGroups":string[][],"separateCurrentNeighbors":boolean}. Luôn dùng đúng tên ngắn trong danh sách lớp: mỗi mục có dạng "tên ngắn (họ tên đầy đủ)", người dùng có thể gọi bằng một phần họ tên. Đặt separateCurrentNeighbors=true nếu yêu cầu muốn tách mấy bạn hay nói chuyện/tách nhóm đang ngồi gần nhau hiện tại. Lưu ý: r6 là bàn đầu gần Bảng/Bàn GV, r0 là cuối lớp.';
  const usr = `DANH SÁCH LỚP (${SEAT_STUDENTS.length} HS): ${roster}\nSƠ ĐỒ HIỆN TẠI: ${curLeft}; ${curRight}\nYÊU CẦU: ${promptText}`;

  const res = await postToGas('aiCall', {
    model: 'auto',
    geminiBody: {
      system_instruction: { parts: [{ text: sys }] },
      contents: [{ role: 'user', parts: [{ text: usr }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 2048, responseMimeType: 'application/json' },
    },
  });
  const inner = res?.data || res;
  if (inner?.ok === false) throw new Error(inner.error || 'AI không phản hồi.');
  const rawText = (inner?.candidates?.[0]?.content?.parts || []).filter(p => p && !p.thought).map(p => p.text || '').join('').trim();
  const jsonStr = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const m = jsonStr.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI không trả về JSON hợp lệ.');
  return JSON.parse(m[0]);
}

async function handleAiSeatRun() {
  const el = document.getElementById('ai-seat-prompt');
  const promptText = String(el ? el.value : aiSeatState.prompt).trim();
  aiSeatState.prompt = promptText;
  if (!promptText) {
    aiSeatState.error = 'Vui lòng nhập yêu cầu xếp chỗ ngồi.';
    render();
    return;
  }
  aiSeatState.busy = true;
  aiSeatState.error = '';
  aiSeatState.preview = null;
  render();
  try {
    const constraints = await aiParseSeatingConstraints(promptText);
    const solved = solveSeatingConstraints(seatState, constraints, lockedStudents);
    aiSeatState.preview = {
      summary: constraints.summary || 'Đã phân tích xong yêu cầu xếp chỗ.',
      statsText: solved.statsText,
      seats: solved.seats,
    };
  } catch (err) {
    aiSeatState.error = err?.message || 'Không thể gọi AI xếp chỗ. Vui lòng thử lại.';
  } finally {
    aiSeatState.busy = false;
    render();
  }
}

function handleAiSeatApply() {
  if (!aiSeatState.preview?.seats) return;
  aiSeatState.prevSeatState = safeCloneSeatState(seatState);
  seatState = safeCloneSeatState(aiSeatState.preview.seats);
  aiSeatState.preview = null;
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  modal = null;
  markDirty();
  render();
  showToast('Đã áp dụng sơ đồ chỗ ngồi do AI xếp.', 'success');
}

function handleAiSeatUndo() {
  if (!aiSeatState.prevSeatState) return;
  seatState = safeCloneSeatState(aiSeatState.prevSeatState);
  aiSeatState.prevSeatState = null;
  clearTimeout(modalCloseTimer);
  modalCloseTimer = null;
  modal = null;
  markDirty();
  render();
  showToast('Đã hoàn tác về sơ đồ trước khi AI xếp.', 'info');
}
