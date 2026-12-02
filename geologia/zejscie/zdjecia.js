'use strict';
/* Zejście 1a — lista zdjęć z wycieczki 27.11.2026 używanych jako kotwice filmu (zdjęcie przechodzi w render w tej samej pozie).
   Czysty moduł, dual-export (przeglądarka: window.GeologiaZejscieZdjecia). Same pliki i metadane (bez współrzędnych):
   geologia/teneryfa/masca/zdjecia/<NN>.jpg + zdjecia.json (generuje scripts/gen-zdjecia-masca.mjs).
   LISTA — numery jako stringi ('00'…); numer = indeks 0-based w kolejności czasu 69 zasobów Immicha z 27.11.2026.
   plik(nr) → ścieżka względna strony; opis(nr) → podpis plakietki. Zdjęcia 64 (pomost) i 39 (film) nigdy tu nie trafiają. */
(function (root) {
  var LISTA = ['00', '01', '02', '03', '04', '05', '07', '08', '15', '19', '21', '22', '23', '27', '30', '34', '35', '37', '38', '41', '42', '47', '49', '53', '54', '60', '61', '65'];
  var KATALOG = 'geologia/teneryfa/masca/zdjecia/';

  function plik(nr) {
    nr = String(nr).length < 2 ? '0' + nr : String(nr);
    if (LISTA.indexOf(nr) < 0) throw new Error('GeologiaZejscieZdjecia: nieznane zdjęcie ' + nr);
    return KATALOG + nr + '.jpg';
  }
  function opis(nr) { plik(nr); return 'ZDJĘCIE 27.11.2026'; }

  var api = { LISTA: LISTA, KATALOG: KATALOG, plik: plik, opis: opis };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeologiaZejscieZdjecia = api;
})(typeof window !== 'undefined' ? window : globalThis);
