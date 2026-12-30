/* TV remote support, shared by all of Arnan's sites. Source: /mnt/project-files/tv/ (README there).
   Does nothing on computers and phones. Wakes up on a TV browser, or with ?tv=1 in the address (?tv=0 stops it).
   Arrows move a ring between things you can press and scroll the page, OK presses, Back closes what is open.
   Written in old-style JavaScript on purpose: TV browsers are often years behind.
   A site can have its say first: window.tvKeys = function (dir) { ... }  with dir = left, right, up, down, ok or back.
   Return true: the site did it itself. 'site': let the site's own key code have it. 'esc': send the page an Escape. */
(function () {
  var ua = navigator.userAgent, html = document.documentElement, on = false;
  try {
    var ask = /[?&]tv=([01])/.exec(location.search);
    if (ask) sessionStorage.setItem('tv', ask[1]);
    var kept = sessionStorage.getItem('tv');
    if (kept === '0') return;
    on = kept === '1';
  } catch (e) { /* storage is off */ }
  // the same list that is proven on Arnan's own Sharp TV; a phone has a touch screen and says Mobile
  if (!on) on = /SMART-?TV|Tizen|Web0S|webOS|NetCast|HbbTV|AQUOS|SHARP|Android ?TV|Google ?TV|BRAVIA|VIDAA|Roku|CrKey|\bAFT[A-Z]|Viera|Philips|NETTV|NetRange|TitanOS|MiBOX|MITV|TV Safari|\bTV\b/i.test(ua) &&
    !(/Mobile/.test(ua) && navigator.maxTouchPoints > 0);
  if (!on) return;

  html.classList.add('tv');
  try { sessionStorage.setItem('fvHint', '1'); } catch (e) { /* no keyboard, so no 'Press F' note */ }
  // Sharp, but within reason: 3D and drawings are made 'wide' pixels across, at most 1600. A TV that turns out to be too slow
  // for that gets 1280, then 1024, remembers it for the next visit, and tells the page with a 'tvslow' event.
  var ratio = window.devicePixelRatio || 1, wide = 1600;
  try { wide = +localStorage.getItem('tvWide') || wide; } catch (e) { /* storage is off */ }
  // how many real pixels the screen has for one page pixel, held to 'top' real pixels across the whole page
  window.tvRatio = function (top) {
    var w = window.innerWidth || 1280, real = Math.max(ratio, Math.min(2, screen.width * ratio / w));
    return Math.min(real, (top || 1920) / w);
  };
  try { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: function () { return window.tvRatio(wide); } }); } catch (e) { /* keep it */ }
  (function () {
    var last = 0, from = 0, slow = 0, all = 0;
    function look(t) {
      requestAnimationFrame(look);
      var d = t - last; last = t;
      if (document.hidden || d > 1000) { from = t; slow = all = 0; return; } // loading, or not looking
      if (!from) from = t + 5000; // opening the page does not count
      if (t < from) return;
      all++; if (d > 55) slow++;
      if (t - from < 4000) return;
      if (all > 20 && slow > all * 0.6 && wide > 1024) {
        wide = wide > 1280 ? 1280 : 1024;
        try { localStorage.setItem('tvWide', wide); } catch (e) { /* storage is off */ }
        window.dispatchEvent(new Event('tvslow')); from = t + 2000;
      } else from = t;
      slow = all = 0;
    }
    requestAnimationFrame(look);
  })();
  // Sites that ask "is this a phone?" get a yes, so the TV gets the light films and the light 3D. Page layout is CSS and stays wide.
  var ask3 = window.matchMedia;
  if (ask3) window.matchMedia = function (q) {
    var say = /pointer: ?coarse/.test(q) ? true : /hover: ?hover/.test(q) ? false : null, real = ask3.call(window, q);
    if (say === null) return real;
    return { matches: say, media: q, onchange: null, addListener: function () {}, removeListener: function () {}, addEventListener: function () {}, removeEventListener: function () {}, dispatchEvent: function () { return false; } };
  };
  // 3D without the costly edge smoothing.
  var paper = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) {
    if (/webgl/.test(kind)) { var n = {}; for (var k in o) n[k] = o[k]; n.antialias = false; return paper.call(this, kind, n); }
    return paper.apply(this, arguments);
  };
  // Read from the sofa: lay the page out 1280 wide, so the TV draws everything bigger.
  var vp = document.querySelector('meta[name="viewport"]');
  if (vp) vp.setAttribute('content', 'width=1280');
  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = document.currentScript.src.replace(/tv\.js/, 'tv.css');
  document.head.appendChild(css);

  // small gaps in older browsers
  function add(o, name, f) { if (!o[name]) Object.defineProperty(o, name, { configurable: true, writable: true, value: f }); }
  function at(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }
  add(Array.prototype, 'at', at); add(String.prototype, 'at', at);
  add(String.prototype, 'replaceAll', function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === 'function' ? b(a) : b); });
  add(Element.prototype, 'replaceChildren', function () { this.textContent = ''; this.append.apply(this, arguments); });
  add(Element.prototype, 'checkVisibility', function () { return !!this.getClientRects().length && getComputedStyle(this).visibility !== 'hidden'; });

  var CAN = 'a[href],button,input,select,textarea,summary,video[controls],audio[controls],iframe,[role="button"],[role="tab"],[role="link"],[tabindex]:not([tabindex="-1"])';
  var cur = null, ring = null, frame = 0;
  function style(el) { return getComputedStyle(el); }
  function W() { return html.clientWidth; }
  function H() { return window.innerHeight; }

  function shown(el) {
    if (el.disabled || el.type === 'hidden' || el.type === 'file' && !el.offsetWidth) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || style(el).visibility === 'hidden') return false;
    for (var p = el; p && p !== html; p = p.parentElement) {
      if (+style(p).opacity < 0.15 || p.inert || p.getAttribute('aria-hidden') === 'true') return false;
    }
    return true;
  }
  function clear(el, r) { // is it really on top, or behind something?
    var xs = [0.5, 0.2, 0.8], ok = false;
    for (var i = 0; i < 3 && !ok; i++) {
      var x = Math.min(Math.max(r.left + r.width * xs[i], 1), W() - 2), y = Math.min(Math.max(r.top + r.height / 2, 1), H() - 2);
      var t = document.elementFromPoint(x, y);
      ok = !!t && (t === el || el.contains(t) || (t.contains(el) && t !== document.body && t !== html) || !!(t.closest && t.closest('label') && t.closest('label').control === el));
    }
    return ok || style(el).pointerEvents === 'none' && el.matches('input');
  }
  // A small bar that stays on screen (a menu bar, a floating button). Whole-screen pinned scenes are not bars.
  function bar(el) {
    for (var p = el; p && p !== document.body; p = p.parentElement) {
      var s = style(p).position;
      if (s === 'fixed' || (s === 'sticky' && /^(HEADER|NAV)$/.test(p.tagName))) {
        var r = p.getBoundingClientRect();
        if (r.width * r.height < W() * H() * 0.4) return p;
      }
    }
    return null;
  }
  function pinned(el) {
    for (var p = el; p && p !== document.body; p = p.parentElement) if (/fixed|sticky/.test(style(p).position)) return true;
    return false;
  }
  function scope() { // the open window, when there is one
    var list = document.querySelectorAll('dialog[open],[role="dialog"],[aria-modal="true"]'), i, best = null;
    for (i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect(), s = style(list[i]);
      if (r.width > W() * 0.2 && r.height > H() * 0.2 && r.bottom > 0 && r.top < H() && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.1 && s.pointerEvents !== 'none') best = list[i];
    }
    return best;
  }
  function slides(el, axis) { // the nearest box around it that scrolls by itself
    for (var p = el; p && p !== document.body && p !== html; p = p.parentElement) {
      var more = axis === 'x' ? p.scrollWidth - p.clientWidth : p.scrollHeight - p.clientHeight;
      if (more > 8 && /auto|scroll/.test(axis === 'x' ? style(p).overflowX : style(p).overflowY)) return p;
    }
    return null;
  }
  function inside(box) { // the part of an open window that scrolls
    var all = [box].concat([].slice.call(box.querySelectorAll('*'))), best = null, area = 0;
    all.forEach(function (p) {
      if (p.scrollHeight - p.clientHeight > 8 && p.clientHeight > 80 && /auto|scroll/.test(style(p).overflowY) && p.clientWidth * p.clientHeight > area) { best = p; area = p.clientWidth * p.clientHeight; }
    });
    return best;
  }
  function here(el) {
    if (!el || !document.contains(el) || !shown(el)) return false;
    var r = el.getBoundingClientRect();
    return r.bottom > 4 && r.top < H() - 4 && r.right > 4 && r.left < W() - 4;
  }

  // A picture viewer (one big picture, few buttons): left and right turn the pictures, as the site already does.
  function album(box) {
    if (!box || box.querySelectorAll(CAN).length > 5) return false;
    return [].slice.call(box.querySelectorAll('img')).some(function (i) { var r = i.getBoundingClientRect(); return r.height > H() * 0.45; });
  }

  function find(dir, box) {
    var flat = dir === 'left' || dir === 'right', back = dir === 'left' || dir === 'up';
    var from = here(cur) && (!box || box.contains(cur)) ? cur : null;
    var a = from ? from.getBoundingClientRect() : dir === 'down' ? { left: 0, right: W(), top: -1, bottom: 0 } : dir === 'up' ? { left: 0, right: W(), top: H(), bottom: H() + 1 }
      : { left: back ? W() : 0, right: back ? W() : 0, top: H() * 0.25, bottom: H() * 0.75 };
    var max = document.scrollingElement.scrollHeight - H(), y = window.pageYOffset;
    var mine = from && bar(from), row = from && slides(from, 'x');
    var list = (box || document).querySelectorAll(CAN), best = null, low = Infinity;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el === from || (from && from.contains(el) && !flat)) continue;
      var r = el.getBoundingClientRect();
      var side = flat && row && row.contains(el);
      if (r.bottom < 8 || r.top > H() - 8 || (!side && (r.right < 8 || r.left > W() - 8))) continue;
      var gap = dir === 'down' ? r.top - a.bottom : dir === 'up' ? a.top - r.bottom : dir === 'right' ? r.left - a.right : a.left - r.right;
      var go = dir === 'down' ? r.top + r.bottom - a.top - a.bottom : dir === 'up' ? a.top + a.bottom - r.top - r.bottom : dir === 'right' ? r.left + r.right - a.left - a.right : a.left + a.right - r.left - r.right;
      if (go < 8 || gap < -Math.min(flat ? r.width : r.height, from ? (flat ? a.right - a.left : a.bottom - a.top) : 1e4) * (flat ? 0.8 : 0.5)) continue;
      gap = Math.max(gap, 0);
      var off = flat ? Math.max(r.top - a.bottom, a.top - r.bottom, 0) : Math.max(r.left - a.right, a.left - r.right, 0);
      if (flat && off > 12) continue;
      var mid = from ? (flat ? Math.abs(r.top + r.bottom - a.top - a.bottom) : Math.abs(r.left + r.right - a.left - a.right)) / 2 : (flat ? 0 : r.left);
      var score = gap + off * 2.2 + mid * 0.25;
      if (score >= low || !shown(el)) continue;
      if (!side && !clear(el, r)) continue;
      if (!box) {
        // From the page, a bar is only reached at the very top or bottom, so it never steals a step.
        var b = bar(el);
        if (b && b !== mine) {
          if (flat ? from : dir === 'up' ? y > 12 : y < max - 12) continue;
          if (!flat) score = 1e4 + r.left; // enter a bar at its start
          if (score >= low) continue;
        }
      }
      low = score; best = el;
    }
    return best;
  }

  // ---- moving the page ----
  var goal = null, moving = null, raf = 0, sent = 0, clock = 0;
  function pos(p) { return p ? p.scrollTop : window.pageYOffset; }
  function step(t) {
    var dt = Math.min(Math.max(t - (clock || t - 16), 8), 250); clock = t; // by the clock, so a slow TV gets there just as fast
    raf = 0;
    var now = pos(moving), left = goal - now;
    if (Math.abs(left) < 1.5 || (sent !== null && Math.abs(now - sent) > H())) { goal = null; draw(); return; }
    var next = now + (Math.abs(left) < 6 ? left : left * (1 - Math.exp(-dt / 95)));
    next = left > 0 ? Math.ceil(next) : Math.floor(next);
    if (moving) moving.scrollTop = next; else window.scrollTo(0, next);
    sent = next;
    if (pos(moving) === now) { goal = null; return; } // the end, or the page is held still
    raf = requestAnimationFrame(step);
  }
  function roll(by, box) {
    var max = box ? box.scrollHeight - box.clientHeight : document.scrollingElement.scrollHeight - H();
    if (box !== moving) goal = null;
    moving = box;
    var to = Math.max(0, Math.min(max, (goal === null ? pos(box) : goal) + by));
    if (Math.abs(to - pos(box)) < 2) return false;
    goal = to; sent = null;
    if (!raf) clock = 0;
    if (!raf) raf = requestAnimationFrame(step);
    return true;
  }

  // ---- the ring ----
  function draw() {
    if (frame) return;
    frame = requestAnimationFrame(function again() {
      frame = 0;
      if (!ring || !cur) return;
      if (!here(cur)) { ring.classList.remove('on'); if (document.contains(cur)) frame = requestAnimationFrame(again); return; }
      var home = document.fullscreenElement || (cur.closest && cur.closest('dialog[open]')) || document.body;
      if (ring.parentNode !== home) home.appendChild(ring);
      var r = cur.getBoundingClientRect(), g = 7;
      var l = Math.max(r.left - g, 3), t = Math.max(r.top - g, 3), w = Math.min(r.right + g, W() - 3) - l, h = Math.min(r.bottom + g, H() - 3) - t;
      var key = [l, t, w, h].map(Math.round).join();
      if (ring.key !== key) {
        ring.key = key;
        ring.style.width = w + 'px'; ring.style.height = h + 'px';
        ring.style.transform = 'translate(' + l + 'px,' + t + 'px)';
        var q = ring.getBoundingClientRect(); // a moved window moves the ring too: put it back
        if (Math.abs(q.left - l) > 1 || Math.abs(q.top - t) > 1) ring.style.transform = 'translate(' + (2 * l - q.left) + 'px,' + (2 * t - q.top) + 'px)';
        var c = parseFloat(style(cur).borderTopLeftRadius) || 0;
        ring.style.borderRadius = Math.min(Math.max(c + g, 8), h / 2) + 'px';
      }
      ring.classList.add('on');
      frame = requestAnimationFrame(again);
    });
  }
  function typed(el) { return el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT.test(el.type || 'text')); }
  function pick(el, dir) {
    if (!ring) { ring = document.createElement('div'); ring.className = 'tv-ring'; ring.setAttribute('aria-hidden', 'true'); }
    cur = el;
    // A frame would swallow the remote, and a text box would open the TV's keyboard: those wait for OK.
    if (el.tagName === 'IFRAME' || typed(el)) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
    else try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    var r = el.getBoundingClientRect(), row = slides(el, 'x'), col = slides(el, 'y');
    if (row) { var q = row.getBoundingClientRect(); if (r.left < q.left + 20) row.scrollLeft += r.left - q.left - 40; else if (r.right > q.right - 20) row.scrollLeft += r.right - q.right + 40; }
    var top = H() * 0.16, end = H() * 0.8;
    if (col || !pinned(el)) {
      if (r.bottom > end && dir !== 'up') roll(Math.min(r.bottom - end, Math.max(r.top - top, 0)), col);
      else if (r.top < top && dir !== 'down') roll(Math.max(r.top - top, Math.min(r.bottom - end, 0)), col);
    }
    draw();
  }

  // A menu bar that stays on screen covers part of the page, and the remote only reaches it at the very top. So it steps
  // aside while you read further down, and comes back at the top, or as soon as a pointer moves.
  var tops = null, mouse = false;
  function aside() {
    var y = window.pageYOffset, down = y > H() * 0.2 && !mouse;
    if (!tops || !tops.length) {
      if (!down) return;
      tops = [].slice.call(document.querySelectorAll('header,nav,[role="banner"]')).filter(function (el) {
        var r = el.getBoundingClientRect(), s = style(el);
        return /fixed|sticky/.test(s.position) && r.top < 40 && r.height < H() * 0.25 && r.width > W() * 0.5;
      });
    }
    tops.forEach(function (el) {
      var busy = (cur && el.contains(cur) && here(cur)) || el.querySelector('[aria-expanded="true"]');
      el.classList.toggle('tv-aside', down && !busy);
    });
  }
  window.addEventListener('scroll', aside, { passive: true });

  // ---- the remote ----
  var DIR = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Left: 'left', Right: 'right', Up: 'up', Down: 'down', Enter: 'ok', Select: 'ok', OK: 'ok', Accept: 'ok',
    GoBack: 'back', BrowserBack: 'back', XF86Back: 'back', Back: 'back' };
  var CODE = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 23: 'ok', 461: 'back', 10009: 'back', 166: 'back' };
  var TEXT = /^(text|search|email|tel|url|number|password|date|time)$/;

  // After OK or Back a window may have opened or closed: bring the ring to where the work is.
  function settle() {
    [450, 1100].forEach(function (ms) {
      setTimeout(function () {
        var box = scope(), a = document.activeElement, there = a && a.matches(CAN) && here(a) ? a : null;
        if (box ? !cur || !box.contains(cur) || !here(cur) || (there && there !== cur && box.contains(there) && !typed(cur)) : there && there !== cur && !(here(cur) && (typed(cur) || cur.tagName === 'IFRAME'))) {
          var to = there && (!box || box.contains(there)) ? there : box ? find('down', box) : null;
          if (to) pick(to);
        }
      }, ms);
    });
  }
  function esc() {
    var t = document.activeElement || document.body, e;
    try { e = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }); t.dispatchEvent(e); } catch (x) { /* very old */ }
  }
  function back() {
    var box = scope(), was = box && box.getBoundingClientRect().width;
    if (box) {
      esc();
      if (box.open && box.close) { if (box.dispatchEvent(new Event('cancel', { cancelable: true }))) box.close(); }
      return !!was;
    }
    var open = [].slice.call(document.querySelectorAll('[aria-expanded="true"]')).filter(function (b) { return shown(b) && bar(b); })[0];
    if (open) { esc(); if (open.getAttribute('aria-expanded') === 'true') open.click(); if (shown(open)) pick(open); return true; }
    return false;
  }
  function ok() {
    var el = here(cur) ? cur : null;
    if (!el) return false;
    if (el.tagName === 'IFRAME') {
      var id = /(?:youtube(?:-nocookie)?\.com\/embed\/)([\w-]{6,})/.exec(el.src);
      if (id) location.href = 'https://www.youtube.com/watch?v=' + id[1]; else el.focus();
      return true;
    }
    if (el.tagName === 'VIDEO' || el.tagName === 'AUDIO') { if (el.paused) el.play(); else el.pause(); return true; }
    if (el.tagName === 'SELECT') {
      el.focus();
      try { el.showPicker(); } catch (x) { el.selectedIndex = (el.selectedIndex + 1) % el.length; ['input', 'change'].forEach(function (n) { el.dispatchEvent(new Event(n, { bubbles: true })); }); }
      return true;
    }
    if (/^(checkbox|radio|file|color)$/.test(el.type || '')) { el.click(); return true; }
    if (document.activeElement !== el) { if (el.focus) el.focus(); if (!typed(el)) el.click(); return true; }
    return false; // the browser presses it itself
  }

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || !e.isTrusted) return;
    var dir = DIR[e.key] || CODE[e.keyCode], t = document.activeElement, done = false;
    var type = t && (t.tagName === 'TEXTAREA' ? 'text' : t.tagName === 'INPUT' ? t.type || 'text' : '');
    if (!dir && e.key === 'Backspace' && !TEXT.test(type)) dir = 'back';
    if (!dir) return;
    mouse = false;
    if (t && t !== cur && t !== document.body && t.matches && t.matches(CAN) && t.tagName !== 'IFRAME' && here(t)) { cur = t; }
    var say = window.tvKeys ? window.tvKeys(dir, here(cur) ? cur : null, e) : 0;
    if (dir === 'ok' || dir === 'back') settle();
    if (say === 'site') return;
    if (say === 'esc') esc();
    if (say) { e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    if (dir === 'ok') done = ok();
    else if (dir === 'back') done = back();
    else {
      var flat = dir === 'left' || dir === 'right';
      if (flat && (type === 'range' || (TEXT.test(type) && t.value))) return;
      var box = scope();
      if (flat && album(box)) return;
      var to = find(dir, box);
      if (to && !(e.repeat && goal !== null)) { pick(to, dir); done = true; }
      else if (!flat) {
        if (!e.repeat || goal === null || Math.abs(goal - pos(moving)) < H() * 0.4) {
          var col = box ? inside(box) : here(cur) ? slides(cur, 'y') : null;
          var by = H() * (e.repeat ? 0.3 : 0.6) * (dir === 'up' ? -1 : 1);
          if (!box || col) { if (!roll(by, col) && col && !box) roll(by, null); } // an open window never moves the page behind it
          if (!box && cur && bar(cur)) { ring.classList.remove('on'); cur = null; } // leaving the menu bar
          done = true;
        } else done = true;
      }
    }
    // Left and right that lead nowhere go to the site itself (next picture, turn the jacket).
    if (done) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  // A TV has no tabs to speak of: open links in place, so Back returns here.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[target]');
    if (a && /^https?:/.test(a.href) && !/\.pdf($|\?)/i.test(a.href)) a.removeAttribute('target');
  }, true);
  // Remotes with a pointer: the ring steps aside while the pointer moves.
  var px = -1, py = -1;
  document.addEventListener('mousemove', function (e) {
    if (px >= 0 && Math.abs(e.screenX - px) + Math.abs(e.screenY - py) > 6 && ring) { ring.classList.remove('on'); cur = null; }
    if (px >= 0 && Math.abs(e.screenX - px) + Math.abs(e.screenY - py) > 6) { mouse = true; aside(); }
    px = e.screenX; py = e.screenY;
  }, true);
})();
