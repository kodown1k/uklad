/* ============================================================
   licznik.js — piksel wejść na voyager.kodownik.co (GitHub Pages) do logu Bramy na ryzenie.
   Strona wczytuje https://kodownik.co/_l/voyager/<strona>.gif (nginx: empty_gif, no-cache), więc
   wejście trafia do zakładki „Publiczne” fleet-gate (źródło „licznik”: IP, kraj, sieć/ASN).
   Tylko host voyager.kodownik.co: wejścia na kodownik.co/uklad/ Brama loguje sama.
   Piksel liczy tylko Polskę (geoblokada 443 ryzena); świat liczy Cloudflare Web Analytics.
   Nazwa strony ≤ 31 znaków — dłuższy człon Brama zapisuje w logu jako {tok}.
   Dual-export IIFE (jak kino.js): czysta funkcja `piksel` + wpięcie w przeglądarce.
   ============================================================ */
(function (root) {
  'use strict';

  var HOST = 'voyager.kodownik.co';
  var BAZA = 'https://kodownik.co/_l/voyager/';
  // Rejestr filmów czytany dopiero w funkcjach: filmy/index.html ładuje licznik bez niego.
  function rejestr() { return root.FilmyRejestr || require('./filmy/rejestr.js'); }

  // strony rozróżniane w panelu (podpis „voyager/<strona>”); nowy film = sam wpis w filmy/rejestr.js
  function strony() {
    return rejestr().FILMY.map(function (f) { return f.zapytanie; }).concat(['scena', 'filmy']);
  }

  // Która strona Voyagera: film ten sam, który startuje solar.js (`zAdresu`); strona filmów nie pyta rejestru.
  function strona(pathname, search) {
    if (/^\/filmy\//.test(pathname)) return 'filmy';
    var wpis = rejestr().zAdresu(search);
    return wpis ? wpis.zapytanie : 'scena';
  }

  // Adres piksela albo null (inny host: kodownik.co/uklad/, localhost, file://).
  function piksel(host, pathname, search) {
    if (host !== HOST) return null;
    return BAZA + strona(pathname || '/', search || '') + '.gif';
  }

  var api = { piksel: piksel, strona: strona, strony: strony, HOST: HOST, BAZA: BAZA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.Licznik = api;
    try {
      var u = piksel(location.hostname, location.pathname, location.search);
      if (u) (new Image(1, 1)).src = u;
    } catch (e) { /* licznik nigdy nie psuje strony */ }
  }
})(typeof window !== 'undefined' ? window : this);
