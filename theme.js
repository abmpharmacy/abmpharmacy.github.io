/* theme.js — ABM / Sirikatha theme toggle (sits in the header).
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

    if (!root.dataset.abmTitle) root.dataset.abmTitle = document.title;
    document.title = t === 'siri' ? root.dataset.abmTitle.replace(/ABM PHARMACY/g, 'SIRIKATHA PHARMACY') : root.dataset.abmTitle;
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

  function ready(fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }

  ready(function () {
    // the ABM header icon, taken before it is swapped for the Sirikatha one
    var bi = document.querySelector('.brand img');
    var abmIcon = bi ? (bi.dataset.abmSrc || bi.getAttribute('src')) : '';

    var tt = document.createElement('div');
    tt.className = 'tt';
    tt.setAttribute('role', 'group');
    tt.setAttribute('aria-label', 'Choose pharmacy');
    tt.innerHTML =
      '<span class="tt-knob" aria-hidden="true"></span>' +
      '<button type="button" data-t="abm" aria-label="ABM Pharmacy"><i class="tt-ico"><img alt="" src=""></i><span>ABM</span></button>' +
      '<button type="button" data-t="siri" aria-label="Sirikatha Pharmacy"><i class="tt-ico"><img alt="" src="' + ICON + '"></i><span>Sirikatha</span></button>';
    tt.querySelector('[data-t="abm"] img').setAttribute('src', abmIcon);

    var bar = document.querySelector('header .bar') || document.querySelector('header');
    if (bar) { bar.appendChild(tt); root.classList.add('has-tt'); }
    else { document.body.appendChild(tt); tt.style.cssText = 'position:fixed;top:12px;right:12px;z-index:95'; }

    function sync() {
      tt.setAttribute('data-on', current);
      tt.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === current)); });
    }

    applyAssets(current);
    if (current === 'siri') defaultPharmacy('siri');
    sync();

    tt.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.dataset.t === current) return;
      var t = b.dataset.t;
      function run() {
        current = t;
        root.setAttribute('data-theme', t);
        write(t);
        applyAssets(t);
        defaultPharmacy(t);
        sync();
      }
      var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (document.startViewTransition && !calm) {
        var r = b.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        var vt = document.startViewTransition(run);
        vt.ready.then(function () {
          root.animate(
            { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + end + 'px at ' + x + 'px ' + y + 'px)'] },
            { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(function () {});
      } else {
        root.classList.add('theme-anim');
        run();
        setTimeout(function () { root.classList.remove('theme-anim'); }, 600);
      }
    });
  });
})();
