/* Offline support, the page's half (sw.js is the other).
   After one visit online the site opens without internet. Shared by all of Arnan's sites. */
(function () {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  var sw = new URL('../sw.js', document.currentScript.src).href;
  var root = new URL('./', sw).href;
  var c = navigator.connection || {};
  var small = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  var saver = !!c.saveData || /(^|-)2g$/.test(c.effectiveType || '');
  // Big files are only fetched ahead on Wi-Fi, a cable, or a computer with a good line.
  var roomy = !saver && c.effectiveType !== '3g' && (c.type ? c.type === 'wifi' || c.type === 'ethernet' : !small);

  function tell(msg) { navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage(msg); }); }
  function keep() {
    if (saver) return;
    tell({ pictures: true, small: window.tvRatio ? 'tv' : small, big: roomy && __BIG__ });
    // films the page already fetched before the offline copy was listening
    performance.getEntriesByType('resource').forEach(function (r) {
      if (r.initiatorType === 'fetch' && /\.(mp4|webm)$/.test(r.name) && r.name.indexOf(root) === 0) tell({ film: r.name });
    });
  }
  function start() {
    navigator.serviceWorker.register(sw, { updateViaCache: 'none' }).catch(function () {});
    setTimeout(keep, 2500);
    navigator.serviceWorker.addEventListener('controllerchange', function () { setTimeout(keep, 1000); });
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);

  // A film the visitor has reached is kept too.
  var asked = {};
  document.addEventListener('canplaythrough', function (e) {
    var src = e.target && e.target.currentSrc;
    if (saver || offline || !src || src.indexOf(root) !== 0 || asked[src]) return;
    asked[src] = 1;
    setTimeout(function () { tell({ film: src }); }, 4000);
  }, true);

  // ---- being offline, politely ----
  var offline = false, box, timer;
  function say(text) {
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('role', 'status');
      var s = { position: 'fixed', left: '50%', bottom: 'max(18px, env(safe-area-inset-bottom))', transform: 'translateX(-50%)',
        zIndex: '2147483647', maxWidth: 'min(88vw, 440px)', width: 'max-content', padding: '11px 18px', borderRadius: '14px',
        background: 'rgba(14,16,20,.94)', color: '#fff', border: '1px solid rgba(255,255,255,.18)',
        font: '500 14px/1.4 system-ui, sans-serif', textAlign: 'center', letterSpacing: '0', textTransform: 'none',
        opacity: '0', transition: 'opacity .3s', pointerEvents: 'none' };
      for (var k in s) box.style[k] = s[k];
    }
    // an open dialog sits above everything else, so the note goes inside it
    (document.querySelector('dialog[open]') || document.fullscreenElement || document.body).appendChild(box);
    box.textContent = text;
    clearTimeout(timer);
    setTimeout(function () { box.style.opacity = '1'; }, 30);
    timer = setTimeout(function () { box.style.opacity = '0'; }, 5000);
  }
  function check() {
    // HEAD is never answered from the saved copy, so this really asks the internet.
    return fetch(sw, { method: 'HEAD', cache: 'no-store' }).then(function () { return false; }, function () { return true; })
      .then(function (now) {
        if (now !== offline) {
          offline = now;
          say(now ? 'You’re offline. This is your saved copy.' : 'You’re back online.');
          frames(document);
          if (!now) { navigator.serviceWorker.getRegistration(root).then(function (r) { if (r) r.update().catch(function () {}); }); keep(); }
        }
      });
  }
  function away(href) {
    try { var u = new URL(href, location.href); return /^https?:$/.test(u.protocol) && u.origin !== location.origin; } catch (e) { return false; }
  }
  var note = 'That needs the internet. Try again when you’re back online.';
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && (offline || !navigator.onLine) && away(a.href)) { e.preventDefault(); say(note); }
  }, true);
  var open = window.open;
  window.open = function (href) {
    if ((offline || !navigator.onLine) && href && away(href)) { say(note); return null; }
    return open.apply(window, arguments);
  };
  // Videos from other sites: a short line instead of the browser's error page.
  function frames(root) {
    if (!root.querySelectorAll) return;
    var list = Array.prototype.slice.call(root.querySelectorAll('iframe'));
    if (root.tagName === 'IFRAME') list.push(root);
    list.forEach(function (f) {
      if (offline && away(f.src) && !f.hasAttribute('srcdoc')) {
        f.srcdoc = '<body bgcolor="#0e1014" text="#ffffff"><br><br><center><font face="system-ui, sans-serif">This video needs the internet.</font></center>';
        f.setAttribute('data-was-offline', '');
      } else if (!offline && f.hasAttribute('data-was-offline')) { f.removeAttribute('data-was-offline'); f.removeAttribute('srcdoc'); }
    });
  }
  new MutationObserver(function (ms) {
    if (offline) ms.forEach(function (m) { if (m.type === 'attributes') frames(m.target); else m.addedNodes.forEach(frames); });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  addEventListener('offline', check);
  addEventListener('online', check);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
})();
