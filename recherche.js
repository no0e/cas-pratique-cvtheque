/* recherche.js — sommaire actif, filtres du catalogue, ouverture des blocs repliés */
(function () {
  'use strict';

  // Sommaire : surligne la section en cours de lecture
  var links = [].slice.call(document.querySelectorAll('.side a[href^="#"]'));
  var map = {};
  links.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    if (document.getElementById(id)) map[id] = a;
  });
  var ids = Object.keys(map);
  function spy() {
    if (!ids.length) return;
    var cur = ids[0];
    ids.forEach(function (id) {
      if (document.getElementById(id).getBoundingClientRect().top <= 96) cur = id;
    });
    links.forEach(function (a) { a.classList.toggle('on', a === map[cur]); });
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { spy(); ticking = false; });
  }, { passive: true });
  spy();

  // Filtres par catégorie (catalogue des pièges)
  [].forEach.call(document.querySelectorAll('[data-filter-for]'), function (box) {
    var target = document.getElementById(box.getAttribute('data-filter-for'));
    if (!target) return;
    var items = [].slice.call(target.querySelectorAll('[data-cat]'));
    var count = document.querySelector('[data-count-for="' + target.id + '"]');
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      [].forEach.call(box.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var cat = b.getAttribute('data-cat'), n = 0;
      items.forEach(function (it) {
        var ok = cat === 'all' || (' ' + it.getAttribute('data-cat') + ' ').indexOf(' ' + cat + ' ') >= 0;
        it.hidden = !ok;
        if (ok) n++;
      });
      if (count) count.textContent = n + ' sur ' + items.length;
    });
  });

  // Tout déplier / replier
  [].forEach.call(document.querySelectorAll('[data-toggle-all]'), function (btn) {
    btn.addEventListener('click', function () {
      var scope = document.getElementById(btn.getAttribute('data-toggle-all'));
      if (!scope) return;
      var ds = [].slice.call(scope.querySelectorAll('details'));
      var open = ds.some(function (d) { return !d.open && !d.hidden; });
      ds.forEach(function (d) { d.open = open; });
      btn.textContent = open ? 'Tout replier' : 'Tout déplier';
    });
  });

  // Un lien pointant dans un bloc replié l'ouvre
  function openTarget() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    var d = el.tagName === 'DETAILS' ? el : el.closest('details');
    if (d) { d.hidden = false; d.open = true; el.scrollIntoView(); }
  }
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();
