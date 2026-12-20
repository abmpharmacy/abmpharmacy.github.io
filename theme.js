/* theme.js — ABM / Sirikatha theme switch.
   Load in <head> (no defer) so the saved theme is applied before the page paints. */
(function () {
  var KEY = 'abm-theme';
  var LOGO = 'sirikatha-logo.png', ICON = 'sirikatha-icon.png';
  var root = document.documentElement;

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var current = read() === 'siri' ? 'siri' : 'abm';
  root.setAttribute('data-theme', current);

  var SELECTS = { rshop: { abm: 'abm', siri: 'siri' },
                  shop:  { abm: '94768961778', siri: '94712068006' },
                  cshop: { abm: '94768961778', siri: '94712068006' } };

  function swapSrc(el, siriSrc, t) {
    if (!el) return;
    if (!el.dataset.abmSrc) el.dataset.abmSrc = el.getAttribute('src') || '';
    el.setAttribute('src', t === 'siri' ? siriSrc : el.dataset.abmSrc);
  }

  function applyAssets(t) {
    document.querySelectorAll('.brand img').forEach(function (el) { swapSrc(el, ICON, t); });
    document.querySelectorAll('.logo-card img, .loader img').forEach(function (el) { swapSrc(el, LOGO, t); });

    document.querySelectorAll('.brand').forEach(function (b) {
      for (var i = 0; i < b.childNodes.length; i++) {
        var n = b.childNodes[i];
        if (n.nodeType === 3 && n.nodeValue.trim()) {
          if (!b.dataset.abmText) b.dataset.abmText = n.nodeValue;
          n.nodeValue = t === 'siri' ? 'SIRIKATHA PHARMACY' : b.dataset.abmText;
          break;
        }
      }
    });

    var ic = document.querySelector('link[rel~="icon"]');
    if (ic) { if (!ic.dataset.abmHref) ic.dataset.abmHref = ic.getAttribute('href'); ic.setAttribute('href', t === 'siri' ? ICON : ic.dataset.abmHref); }

    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) { if (!tc.dataset.abm) tc.dataset.abm = tc.getAttribute('content'); tc.setAttribute('content', t === 'siri' ? '#071226' : tc.dataset.abm); }

    if (!document.documentElement.dataset.abmTitle) document.documentElement.dataset.abmTitle = document.title;
    document.title = t === 'siri' ? document.documentElement.dataset.abmTitle.replace(/ABM PHARMACY/g, 'SIRIKATHA PHARMACY') : document.documentElement.dataset.abmTitle;
  }

  function defaultPharmacy(t) {
    Object.keys(SELECTS).forEach(function (id) {
      var s = document.getElementById(id);
      if (s && SELECTS[id][t] !== undefined) {
        s.value = SELECTS[id][t];
        s.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  function syncButtons(sw) {
    sw.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === current)); });
  }

  function ready(fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }

  ready(function () {
    var sw = document.createElement('div');
    sw.className = 'theme-sw';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', 'Choose pharmacy theme');
    sw.innerHTML = '<button type="button" data-t="abm">ABM</button><button type="button" data-t="siri">Sirikatha</button>';
    document.body.appendChild(sw);

    applyAssets(current);
    if (current === 'siri') defaultPharmacy('siri');
    syncButtons(sw);

    sw.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.dataset.t === current) return;
      var t = b.dataset.t;
      function run() {
        current = t;
        root.setAttribute('data-theme', t);
        write(t);
        applyAssets(t);
        defaultPharmacy(t);
        syncButtons(sw);
      }
      var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !calm) {
        document.startViewTransition(run);
      } else {
        root.classList.add('theme-anim');
        run();
        setTimeout(function () { root.classList.remove('theme-anim'); }, 600);
      }
    });
  });
})();
