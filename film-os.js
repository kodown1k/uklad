/* ============================================================
   film-os.js — oś czasu filmu sceny z lektorem. Z listy ujęć (wersy i cisze) oraz długości nagrań
   liczy, kiedy co się dzieje, i daje monotoniczną krzywą postępu przypiętą do wersów.
   Wszystkie czasy w sekundach od początku filmu.
   Czysta matematyka, bez DOM/THREE/Web Audio. Dual-export IIFE (jak kino.js).
   ============================================================ */
(function (root) {
  'use strict';

  var TEMPO = 12.1;             // znaków na sekundę: tempo lektora dla wersu bez nagrania
  var ODDECH = 0.35;            // s ciszy po każdym wersie
  var NAPIS_PO_GLOSIE = 1.5;    // s, które napis wisi po końcu mowy

  function czasNagrania(czasy, id) {
    var v = czasy ? czasy[id] : undefined;
    return skonczona(v) && v > 0 ? v : 0;
  }

  function skonczona(v) { return typeof v === 'number' && isFinite(v); }

  // ujecia: [{ id, minRuch, partytura: [{ wers, napis, wymowa? } | { cisza: s }] }], czasy: { [idWersu]: s } | null
  function rozpisz(ujecia, czasy) {
    var calosc = 0, lektor = false, wszystkie = [];
    var out = ujecia.map(function (u) {
      if (!skonczona(u.minRuch) || u.minRuch < 0) throw new Error('FilmOs.rozpisz: ujęcie ' + u.id + ': minRuch musi być liczbą >= 0');
      var t = 0, wersy = [];    // t: czas od początku ujęcia
      u.partytura.forEach(function (el) {
        if (el.cisza !== undefined) {
          if (!skonczona(el.cisza)) throw new Error('FilmOs.rozpisz: ujęcie ' + u.id + ': cisza musi być liczbą');
          t += el.cisza;
          return;
        }
        if (el.wers === undefined) throw new Error('FilmOs.rozpisz: ujęcie ' + u.id + ': element partytury to ani wers, ani cisza');
        var nagranie = czasNagrania(czasy, el.wers);
        var mowa = nagranie || Array.from(el.wymowa || el.napis).length / TEMPO;
        if (nagranie) lektor = true;
        var w = { id: el.wers, napis: el.napis, start: calosc + t, koniec: calosc + t + mowa, gasnie: 0 };
        wersy.push(w);
        wszystkie.push(w);
        t += mowa + ODDECH;
      });
      var ujecie = { id: u.id, start: calosc, dur: Math.max(t, u.minRuch), wersy: wersy };
      calosc += ujecie.dur;
      return ujecie;
    });
    wszystkie.forEach(function (w, i) {
      var nastepny = wszystkie[i + 1];
      w.gasnie = Math.min(w.koniec + NAPIS_PO_GLOSIE, nastepny ? nastepny.start : Infinity);
    });
    return { calosc: calosc, lektor: lektor, ujecia: out };
  }

  // Ujęcie w chwili t. Granica należy do następnego ujęcia; za końcem filmu zostaje ostatnie z u = 1.
  function lokalizuj(os, t) {
    var i = os.ujecia.length - 1;
    while (i > 0 && t < os.ujecia[i].start) i--;
    var u = os.ujecia[i], local = Math.min(u.dur, Math.max(0, t - u.start));
    if (t >= os.calosc) local = u.dur;    // calosc - start bywa o ulp mniejsze niż dur
    return { i: i, id: u.id, local: local, u: local / u.dur };
  }

  function wers(os, id) {
    for (var i = 0; i < os.ujecia.length; i++) {
      var wersy = os.ujecia[i].wersy;
      for (var j = 0; j < wersy.length; j++) if (wersy[j].id === id) return wersy[j];
    }
    throw new Error('FilmOs: nieznany wers ' + id);
  }
  function poczatek(os, id) { return wers(os, id).start; }
  function koniec(os, id) { return wers(os, id).koniec; }

  // Monotoniczna krzywa przez punkty: sześcienne Hermite'a z nachyleniami Fritscha–Carlsona, stała poza końcami.
  function krzywa(xs, ys) {
    var n = xs.length;
    if (!n || ys.length !== n) throw new Error('FilmOs.krzywa: xs i ys muszą mieć tyle samo punktów (co najmniej jeden)');
    if (!xs.every(skonczona) || !ys.every(skonczona)) throw new Error('FilmOs.krzywa: xs i ys muszą być skończonymi liczbami');
    var sieczne = [], rosnie = false, maleje = false, i;
    for (i = 0; i < n - 1; i++) {
      if (!(xs[i + 1] > xs[i])) throw new Error('FilmOs.krzywa: xs muszą rosnąć');
      var d = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
      if (d > 0) rosnie = true;
      if (d < 0) maleje = true;
      sieczne.push(d);
    }
    if (rosnie && maleje) throw new Error('FilmOs.krzywa: ys muszą być stale niemalejące albo stale nierosnące');

    var m = [];    // nachylenia w punktach; w pierwszym i ostatnim zero
    for (i = 0; i < n; i++) m.push(i > 0 && i < n - 1 ? (sieczne[i - 1] + sieczne[i]) / 2 : 0);
    // Ograniczenie pary (α, β) każdego przedziału do okręgu o promieniu 3; płaski przedział zeruje oba nachylenia.
    for (i = 0; i < n - 1; i++) {
      if (sieczne[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      var a = m[i] / sieczne[i], b = m[i + 1] / sieczne[i], r = Math.sqrt(a * a + b * b);
      if (r > 3) { m[i] *= 3 / r; m[i + 1] *= 3 / r; }
    }

    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      var k = 0;
      while (x > xs[k + 1]) k++;
      var h = xs[k + 1] - xs[k], s = (x - xs[k]) / h, s2 = s * s, s3 = s2 * s;
      return ys[k] * (2 * s3 - 3 * s2 + 1) + h * m[k] * (s3 - 2 * s2 + s) +
        ys[k + 1] * (3 * s2 - 2 * s3) + h * m[k + 1] * (s3 - s2);
    };
  }

  // punkty: [{ wers, przy: 'start' | 'koniec', u }] → funkcja t → u (krzywa na chwilach wersów).
  function postep(os, punkty) {
    var czasy = punkty.map(function (p) {
      if (p.przy !== 'start' && p.przy !== 'koniec') throw new Error('FilmOs.postep: przy to start albo koniec, nie ' + p.przy);
      return p.przy === 'start' ? poczatek(os, p.wers) : koniec(os, p.wers);
    });
    var us = punkty.map(function (p) {
      if (!skonczona(p.u)) throw new Error('FilmOs.postep: u przy wersie ' + p.wers + ' musi być liczbą');
      return p.u;
    });
    if (us.some(function (u, i) { return i > 0 && u < us[i - 1]; })) throw new Error('FilmOs.postep: u maleje');
    return krzywa(czasy, us);
  }

  var api = {
    TEMPO: TEMPO, ODDECH: ODDECH, NAPIS_PO_GLOSIE: NAPIS_PO_GLOSIE,
    rozpisz: rozpisz, lokalizuj: lokalizuj, poczatek: poczatek, koniec: koniec, krzywa: krzywa, postep: postep
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FilmOs = api;
})(typeof window !== 'undefined' ? window : this);
