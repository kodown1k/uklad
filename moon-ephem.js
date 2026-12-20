/* ============================================================
   moon-ephem.js — Księżyc niskiej precyzji: położenie, oświetlenie, wysokość i zachód.
   Szereg skrócony (sześć wyrazów długości, sześć szerokości) na ekliptyce i równonocy daty; Słońce
   z ephemeris.js (długość J2000 + precesja). Kąty w stopniach, czas jako dzień juliański (JD, UTC).
   Wysokość geocentryczna (bez paralaksy i refrakcji); poprawkę niesie próg +0,4° w `zachod`.
   Czysta matematyka, bez DOM/THREE. Dual-export IIFE.
   ============================================================ */
(function (root) {
  'use strict';

  var Eph = (typeof require !== 'undefined') ? require('./ephemeris.js') : root.Ephemeris;
  // SkyMath w przeglądarce pobierany dopiero w chwili wywołania: znacznik stoi przed sky-math.js.
  var SkyNode = (typeof require !== 'undefined') ? require('./sky-math.js') : null;
  function sky() { return SkyNode || root.SkyMath; }

  var RAD = Math.PI / 180;
  var DEG = 180 / Math.PI;
  var J2000 = 2451545.0;
  var PROG_ZACHODU = 0.4;                     // [°] paralaksa (~0,95°) minus refrakcja (~0,57°)
  var KROK_SKANU = 5 / 1440;                  // [doby] 5 minut
  var DOKL_BISEKCJI = 1 / 86400;              // [doby] 1 sekunda

  function zawin360(a) { a %= 360; return a < 0 ? a + 360 : a; }
  function sin(st) { return Math.sin(st * RAD); }
  function stulecia(jd) { return (jd - J2000) / 36525; }

  /* ---------- Słońce ---------- */
  var ZIEMIA = null;
  function ziemia() {
    if (!ZIEMIA) {
      for (var i = 0; i < Eph.REAL_PLANETS.length; i++) {
        if (Eph.REAL_PLANETS[i].id === 'earth') { ZIEMIA = Eph.REAL_PLANETS[i]; break; }
      }
    }
    return ZIEMIA;
  }

  // Długość Słońca [°] na ekliptyce daty: heliocentryczna długość Ziemi J2000 + 180° + precesja.
  function lamSlonca(jd) {
    var p = Eph.positionAt(ziemia(), jd);
    return zawin360(Math.atan2(p.y, p.x) * DEG + 180 + 1.396971 * stulecia(jd));
  }

  /* ---------- Księżyc ---------- */
  // Długość i szerokość ekliptyczna daty oraz RA/Dec daty [°].
  function pozycja(jd) {
    var T = stulecia(jd);
    var Lp = 218.3164477 + 481267.88123421 * T;
    var D = 297.8501921 + 445267.1114034 * T;
    var Ms = 357.5291092 + 35999.0502909 * T;
    var Mp = 134.9633964 + 477198.8675055 * T;
    var F = 93.2720950 + 483202.0175233 * T;

    var lon = Lp + 6.289 * sin(Mp) + 1.274 * sin(2 * D - Mp) + 0.658 * sin(2 * D)
      + 0.214 * sin(2 * Mp) - 0.186 * sin(Ms) - 0.114 * sin(2 * F);
    var lat = 5.128 * sin(F) + 0.281 * sin(Mp + F) + 0.278 * sin(Mp - F) + 0.173 * sin(2 * D - F)
      + 0.055 * sin(2 * D - Mp + F) + 0.046 * sin(2 * D - Mp - F);
    lon = zawin360(lon);

    var eps = (23.439291 - 0.0130042 * T) * RAD;
    var l = lon * RAD, b = lat * RAD;
    var ra = Math.atan2(Math.sin(l) * Math.cos(eps) - Math.tan(b) * Math.sin(eps), Math.cos(l)) * DEG;
    var sinDec = Math.sin(b) * Math.cos(eps) + Math.cos(b) * Math.sin(eps) * Math.sin(l);
    var dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * DEG;
    return { lon: lon, lat: lat, ra: zawin360(ra), dec: dec };
  }

  // Oświetlona część tarczy 0..1: elongacja ψ, kąt fazowy i = 180° − ψ − 0,1468°·sin ψ, wynik (1 + cos i)/2.
  function oswietlenie(jd) {
    var p = pozycja(jd);
    var cosPsi = Math.cos(p.lat * RAD) * Math.cos((p.lon - lamSlonca(jd)) * RAD);
    var psi = Math.acos(Math.max(-1, Math.min(1, cosPsi))) * DEG;
    var i = 180 - psi - 0.1468 * sin(psi);
    return (1 + Math.cos(i * RAD)) / 2;
  }

  // Wysokość i azymut geocentryczne [°] dla obserwatora (szerokość, długość wschodnia).
  function wysokosc(jd, latDeg, lonDeg) {
    var p = pozycja(jd);
    var lst = zawin360(Eph.gmst(jd) * DEG + lonDeg);
    return sky().raDecToHorizon(p.ra, p.dec, latDeg, lst);
  }

  // Pierwsze w [jdOd, jdDo] przejście wysokości z góry na dół przez +0,4°: skan co 5 minut,
  // potem bisekcja do 1 sekundy. Przejście z dołu do góry (wschód) jest pomijane. Brak → null.
  function zachod(jdOd, jdDo, latDeg, lonDeg) {
    function f(jd) { return wysokosc(jd, latDeg, lonDeg).alt - PROG_ZACHODU; }
    var a = jdOd, fa = f(a);
    while (a < jdDo) {
      var b = Math.min(a + KROK_SKANU, jdDo), fb = f(b);
      if (fa > 0 && fb <= 0) {
        var lo = a, hi = b;
        while (hi - lo > DOKL_BISEKCJI) {
          var m = (lo + hi) / 2;
          if (f(m) > 0) lo = m; else hi = m;
        }
        return hi;
      }
      a = b; fa = fb;
    }
    return null;
  }

  // lamSlonca i PROG_ZACHODU eksportowane dla zjawiska/roje.js (jedno źródło położenia Słońca i progu horyzontu)
  var api = { pozycja: pozycja, oswietlenie: oswietlenie, wysokosc: wysokosc, zachod: zachod, lamSlonca: lamSlonca, PROG_ZACHODU: PROG_ZACHODU };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoonEphem = api;
})(typeof window !== 'undefined' ? window : globalThis);
