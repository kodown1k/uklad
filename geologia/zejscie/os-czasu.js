'use strict';
/* Film „Zejście” (zakładka Geologia) — oś czasu aktu 6. Czysta matematyka, bez DOM/THREE; dual-export
   (przeglądarka: window.GeologiaZejscieCzas).
   ZDARZENIA — osiem zdarzeń w kolejności (tMa = chwila postoju [mln lat temu], zrodlo = id faktów z rozkminy, slowo = jedno słowo
     napisu; propozycja: true — słowa czekają na akceptację właściciela).
   harmonogram() → [{ id, start, koniec }] — okna postojów [s filmu]; czasMa(t) → tMa [mln lat] (t przycięte do [0, DLUGOSC_S]):
     w postoju stałe = tMa zdarzenia, między postojami smoothstep w skali log(tMa + 0,01) (5 → 0,5 mln lat bez skoku),
     0–4 s: 6,6 → 6,5, od końca postoju klif (67 s) do 75 s: 0,5 → 0 (przycięte do 0, bez ujemnych).
   zdarzenieWChwili(t) → { id, slowo, wPostoju } | null — ostatnie rozpoczęte zdarzenie; null przed pierwszym postojem. */
(function (root) {
  var DLUGOSC_S = 75;
  var CZAS_START_MA = 6.6;      // t = 0 s
  var CZAS_KONIEC_MA = 0;       // t = DLUGOSC_S (dziś)
  var PIERWSZY_POSTOJ_S = 4;    // start pierwszego postoju
  var ODSTEP_STARTOW_S = 8.5;   // stały odstęp startów postojów, w [7, 10]
  var DLUGOSC_POSTOJU_S = 3.5;  // stała długość postoju (≥ 2,5); przerwy 5 s (teren, licznik i kamera ruszają się tylko w przerwach); 4 + 7·8,5 + 3,5 = 67 → klif kończy się w 67 s
  var PRZESUNIECIE_LOG = 0.01;  // log(tMa + 0,01): tMa = 0 dozwolone

  var ZDARZENIA = [
    { id: 'wylewy',      tMa: 6.5,  slowo: 'wylewy',      zrodlo: 'G1, G5', pewnosc: 'srednia', propozycja: true },
    { id: 'zyly',        tMa: 6.35, slowo: 'żyły',        zrodlo: 'D1, D3', pewnosc: 'wysoka',  propozycja: true },
    { id: 'gleba',       tMa: 6.25, slowo: 'gleba',       zrodlo: 'G4',     pewnosc: 'srednia', propozycja: true },
    { id: 'osuwisko-1',  tMa: 6.2,  slowo: 'osuwisko',    zrodlo: 'O1, O2', pewnosc: 'srednia', propozycja: true },
    { id: 'osuwisko-2',  tMa: 6.1,  slowo: 'drugie',      zrodlo: 'O2, O4', pewnosc: 'srednia', propozycja: true },
    { id: 'wypelnienie', tMa: 5.0,  slowo: 'wypełnienie', zrodlo: 'O5',     pewnosc: 'wysoka',  propozycja: true },
    { id: 'wawoz',       tMa: 2.5,  slowo: 'wąwóz',       zrodlo: 'E2, E4', pewnosc: 'niska',   propozycja: true },
    { id: 'klif',        tMa: 0.5,  slowo: 'klif',        zrodlo: 'K1',     pewnosc: 'wysoka',  propozycja: true }
  ];

  function harmonogram() {
    return ZDARZENIA.map(function (z, i) {
      var start = PIERWSZY_POSTOJ_S + i * ODSTEP_STARTOW_S;
      return { id: z.id, start: start, koniec: start + DLUGOSC_POSTOJU_S };
    });
  }

  function smoothstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function lg(ma) { return Math.log(ma + PRZESUNIECIE_LOG); }
  // przejście a → b (mln lat) po smoothstep w skali logarytmicznej; x = postęp 0..1
  function miedzy(a, b, x) {
    if (x <= 0) return a;
    if (x >= 1) return b;
    var v = Math.exp(lg(a) + (lg(b) - lg(a)) * smoothstep(x)) - PRZESUNIECIE_LOG;
    return Math.min(a, Math.max(b, v));
  }

  function czasMa(t) {
    t = +t;
    if (!(t > 0)) t = 0;
    if (t > DLUGOSC_S) t = DLUGOSC_S;
    var h = harmonogram();
    if (t < h[0].start) return miedzy(CZAS_START_MA, ZDARZENIA[0].tMa, t / h[0].start);
    for (var i = 0; i < h.length; i++) {
      if (t <= h[i].koniec) return ZDARZENIA[i].tMa;               // postój (t ≥ start wynika z poprzedniej gałęzi)
      var nast = i + 1 < h.length ? h[i + 1].start : DLUGOSC_S;
      var cel = i + 1 < h.length ? ZDARZENIA[i + 1].tMa : CZAS_KONIEC_MA;
      if (t < nast) return Math.max(0, miedzy(ZDARZENIA[i].tMa, cel, (t - h[i].koniec) / (nast - h[i].koniec)));
    }
    return CZAS_KONIEC_MA;
  }

  function zdarzenieWChwili(t) {
    var h = harmonogram(), idx = -1;
    for (var i = 0; i < h.length; i++) if (t >= h[i].start) idx = i;
    if (idx < 0) return null;
    return { id: ZDARZENIA[idx].id, slowo: ZDARZENIA[idx].slowo, wPostoju: t <= h[idx].koniec };
  }

  var api = { DLUGOSC_S: DLUGOSC_S, ZDARZENIA: ZDARZENIA, harmonogram: harmonogram, czasMa: czasMa, zdarzenieWChwili: zdarzenieWChwili };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeologiaZejscieCzas = api;
})(typeof window !== 'undefined' ? window : globalThis);
