/* Thẻ, nút nổi lên và toả sáng trong lúc đang chạm (máy không có chuột).
   Hiệu ứng rê chuột nằm trong @media (hover: hover) để điện thoại không phải chạm 2 lần.
   Ở đây chép lại phần "nhìn" của chúng (nhấc lên, đổ bóng, đổi màu) cho chỗ đang chạm, nhả tay là hết.
   Không chép display/visibility nên cú chạm đầu vẫn bấm được ngay. */
(function () {
  'use strict';
  if (window.__a3TouchHover || !window.matchMedia('(hover: none)').matches) return;
  window.__a3TouchHover = true;

  var LOOKS = /^(transform|translate|scale|rotate|box-shadow|text-shadow|background|border|outline|color|filter|fill|stroke|text-decoration|-webkit-text-fill-color)/;
  var copied = new WeakSet(), held = [], target = null, timer = 0, x = 0, y = 0;

  // Tách cssText theo dấu ";" ngoài ngoặc và ngoài chuỗi (giữ nguyên dạng viết gộp có var())
  function declarations(text) {
    var out = [], depth = 0, quote = '', cur = '';
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quote) { if (c === quote && text[i - 1] !== '\\') quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '(') depth++;
      else if (c === ')') depth--;
      else if (c === ';' && !depth) { out.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function mirror(rule) {
    var selector = rule.selectorText;
    if (!selector || selector.indexOf(':hover') < 0) return '';
    var glow = /::(before|after)/.test(selector);
    var keep = declarations(rule.style.cssText).filter(function (d) {
      var name = d.split(':')[0].trim();
      return LOOKS.test(name) || (glow && name === 'opacity');
    });
    return keep.length ? selector.replace(/:hover/g, '[data-a3-hov]') + '{' + keep.join(';') + '}' : '';
  }

  function walk(owner) {
    var rules;
    try { rules = owner.cssRules; } catch (e) { return; }   // style khác nguồn (Google Fonts)
    if (!rules) return;
    for (var i = rules.length - 1; i >= 0; i--) {
      var rule = rules[i];
      if (rule instanceof CSSMediaRule && /\(hover:\s*hover\)/.test(rule.conditionText)) {
        if (copied.has(rule)) continue;
        copied.add(rule);
        // Chèn ngay sau khối gốc để giữ nguyên thứ tự ưu tiên
        for (var j = rule.cssRules.length - 1; j >= 0; j--) {
          var text = mirror(rule.cssRules[j]);
          if (text) { try { owner.insertRule(text, i + 1); } catch (e) {} }
        }
      } else if (rule.cssRules && !rule.selectorText) {
        walk(rule);
      }
    }
  }

  function release() {
    held.forEach(function (el) { el.removeAttribute('data-a3-hov'); });
    held = [];
  }
  function press() {
    var el = target;
    target = null;
    if (!el) return;
    release();
    // Quét mỗi lần chạm: có màn chèn thêm style sau khi mở
    for (var i = 0; i < document.styleSheets.length; i++) walk(document.styleSheets[i]);
    // Dùng thuộc tính chứ không dùng class, để không đánh động các bộ theo dõi class của trang
    for (; el && el.nodeType === 1 && el !== document.body; el = el.parentElement) {
      el.setAttribute('data-a3-hov', '');
      held.push(el);
    }
  }
  function cancel() {
    clearTimeout(timer);
    target = null;
    release();
  }

  var opts = { capture: true, passive: true };
  document.addEventListener('touchstart', function (e) {
    cancel();
    if (e.touches.length !== 1) return;
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
    target = e.target;
    timer = setTimeout(press, 70);   // vuốt để cuộn thì không nổi
  }, opts);
  document.addEventListener('touchmove', function (e) {
    var t = e.touches[0];
    if (t && Math.hypot(t.clientX - x, t.clientY - y) > 10) cancel();
  }, opts);
  document.addEventListener('touchend', function () {
    clearTimeout(timer);
    press();                          // chạm nhanh vẫn thấy một nhịp
    timer = setTimeout(release, 240);
  }, opts);
  document.addEventListener('touchcancel', cancel, opts);
})();

/* Hiệu ứng dùng chung: gợn sóng khi bấm/chạm và quầng sáng theo con trỏ chuột.
   Chỉ vẽ lớp phủ (không bắt chuột) lên trên phần tử, không đổi bố cục hay style của trang.
   Máy bật "giảm chuyển động" thì tắt hết. */
(function () {
  'use strict';
  if (window.__a3Polish || !window.PointerEvent) return;
  window.__a3Polish = true;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var CARDS = '.mob-app-tile, .mob-stat, .mob-home-user, .desktop-shortcut, .podium-card, .stat-card, ' +
              '.result-btn, .cx-sug, .group-card, .sm-chcard, .ad-item, .ad-stat, .dt-wizard-area-card, ' +
              '.hh-stat, .hh-apps button';
  var TAPPABLE = 'button, [role="button"], [role="tab"], [role="menuitem"], summary, .seat-student-card, ' + CARDS;

  function find(target, selector) {
    var el = target && target.closest ? target.closest(selector) : null;
    return el && !el.disabled ? el : null;
  }

  function overlay(className, el, rect) {
    var style = window.getComputedStyle(el);
    var color = (style.getPropertyValue('--desktop-accent') || style.getPropertyValue('--accent') || '').trim();
    var box = document.createElement('div');
    box.className = className;
    box.setAttribute('aria-hidden', 'true');
    box.style.left = rect.left + 'px';
    box.style.top = rect.top + 'px';
    box.style.width = rect.width + 'px';
    box.style.height = rect.height + 'px';
    box.style.borderRadius = style.borderRadius;
    if (color) box.style.setProperty('--a3-fx', color);
    return box;
  }

  /* ---------- Gợn sóng ---------- */
  var pending = null;

  function ripple(el, x, y) {
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var size = 2 * Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y));
    var box = overlay('a3-ripple-box', el, r);
    var dot = document.createElement('i');
    dot.style.cssText = 'left:' + (x - r.left - size / 2) + 'px;top:' + (y - r.top - size / 2) +
                        'px;width:' + size + 'px;height:' + size + 'px';
    box.appendChild(dot);
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 600);
  }

  function cancelPending() {
    if (pending) { clearTimeout(pending.timer); pending = null; }
  }
  function firePending() {
    if (!pending) return;
    var p = pending;
    cancelPending();
    ripple(p.el, p.x, p.y);
  }

  document.addEventListener('pointerdown', function (e) {
    if (reduce.matches || e.button !== 0) return;
    var el = find(e.target, TAPPABLE);
    if (!el) return;
    cancelPending();
    if (e.pointerType === 'mouse') { ripple(el, e.clientX, e.clientY); return; }
    // Chạm: chờ một nhịp, nếu là vuốt để cuộn thì không gợn
    pending = { el: el, x: e.clientX, y: e.clientY, timer: setTimeout(firePending, 80) };
  }, { capture: true, passive: true });

  document.addEventListener('pointermove', function (e) {
    if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 10) cancelPending();
  }, { capture: true, passive: true });
  document.addEventListener('pointerup', firePending, { capture: true, passive: true });
  document.addEventListener('pointercancel', cancelPending, { capture: true, passive: true });

  /* ---------- Quầng sáng theo chuột ---------- */
  var spot = null, frame = 0, last = null;

  function hideSpot() {
    if (spot) spot.classList.remove('on');
  }

  function drawSpot() {
    frame = 0;
    var el = last && find(last.target, CARDS);
    if (!el || !el.isConnected) { hideSpot(); return; }
    var r = el.getBoundingClientRect();
    var next = overlay('a3-spot on', el, r);
    next.style.setProperty('--x', (last.x - r.left) + 'px');
    next.style.setProperty('--y', (last.y - r.top) + 'px');
    if (!spot) { spot = next; document.body.appendChild(spot); return; }
    spot.style.cssText = next.style.cssText;
    spot.className = next.className;
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || reduce.matches) { hideSpot(); return; }
    last = { target: e.target, x: e.clientX, y: e.clientY };
    if (!frame) frame = requestAnimationFrame(drawSpot);
  }, { passive: true });
  // Bấm có thể mở cửa sổ / đổi trang ngay dưới con trỏ: tắt quầng, chuột nhúc nhích sẽ vẽ lại đúng chỗ
  document.addEventListener('pointerdown', hideSpot, { capture: true, passive: true });
  document.addEventListener('scroll', hideSpot, { capture: true, passive: true });
  document.documentElement.addEventListener('pointerleave', hideSpot, { passive: true });
})();
