'use strict';
/* Roje meteorów — dane i matematyka (bez DOM/THREE; dual-export jak zjawiska/logika.js).
   Jedyne źródło prawdy o rojach dla zjawiska w zakładce Zjawiska, żywej warstwy w solar.js i gogli.
   - ROJE: wpisy rojów (każda grupa liczb ma `zrodlo: { url, sila, opis }`, sila ∈ P, O, W),
   - sprawdzRoj: walidacja kształtu wpisu (pełna lista pól każdego poziomu),
   - lamSlonca / chwilaLamS: długość Słońca J2000 z pozycji Ziemi w ephemeris.js (+180°) i jej odwrotność,
   - oknoRoku / aktywny: okno aktywności roku maksimum i model aktywności 0..1 (spadek wykładniczy w λ☉),
   - radiantW / wysokoscRadiantu: położenie radiantu (interpolacja tabeli) i jego wysokość nad horyzontem,
   - widziane: ZHR → liczba meteorów na godzinę przy danej wysokości radiantu i zasięgu gwiazdowym.
   Kąty w stopniach, czas jako dzień juliański (JD, UTC). */
(function (root) {
  var Eph = (typeof require !== 'undefined') ? require('../ephemeris.js') : root.Ephemeris;
  var Sky = (typeof require !== 'undefined') ? require('../sky-math.js') : root.SkyMath;

  var DEG = 180 / Math.PI;
  var TEMPO = 360 / 365.2422;                 // średni ruch Słońca w λ [°/dobę]
  var ZAPAS = 5;                              // pół szerokości przedziału bisekcji [doby]; odchylenie od ruchu średniego < 2°
  var ID_RE = /^[a-z0-9][a-z0-9-]*$/;
  var DZIEN_RE = /^(\d\d)-(\d\d)$/;

  /* ---------- dane ---------- */
  var ROJE = [];

  function roj(id) {
    for (var i = 0; i < ROJE.length; i++) if (ROJE[i].id === id) return ROJE[i];
    return null;
  }

  /* ---------- kąty ---------- */
  function zawin360(a) { a %= 360; return a < 0 ? a + 360 : a; }
  function zawin180(a) {                      // do (−180, 180]
    a = zawin360(a);
    return a > 180 ? a - 360 : a;
  }

  /* ---------- czas ---------- */
  function jdUTC(rok, miesiac, dzien) { return Eph.julianDate(Date.UTC(rok, miesiac - 1, dzien)); }
  function rokUTC(jd) { return new Date((jd - 2440587.5) * 86400000).getUTCFullYear(); }
  function parsujDzien(s) {                   // 'MM-DD' → { m, d }
    var w = DZIEN_RE.exec(String(s));
    return w ? { m: Number(w[1]), d: Number(w[2]) } : null;
  }

  /* ---------- długość Słońca ---------- */
  var ZIEMIA = null;
  function ziemia() {
    if (!ZIEMIA) {
      for (var i = 0; i < Eph.REAL_PLANETS.length; i++) {
        if (Eph.REAL_PLANETS[i].id === 'earth') { ZIEMIA = Eph.REAL_PLANETS[i]; break; }
      }
    }
    return ZIEMIA;
  }

  // λ☉ J2000 [°] w [0, 360): heliocentryczna długość Ziemi + 180°.
  function lamSlonca(jd) {
    var p = Eph.positionAt(ziemia(), jd);
    return zawin360(Math.atan2(p.y, p.x) * DEG + 180);
  }

  // Chwila, w której λ☉ = lamS, w pobliżu oszacowania `szac`: bisekcja po różnicy zawiniętej do (−180, 180]
  // w przedziale szac ± ZAPAS (tam różnica rośnie monotonicznie od ok. −ZAPAS° do +ZAPAS°).
  function przejscie(lamS, szac) {
    var lo = szac - ZAPAS, hi = szac + ZAPAS;
    for (var k = 0; k < 60 && hi - lo > 1e-9; k++) {
      var s = (lo + hi) / 2;
      if (zawin180(lamSlonca(s) - lamS) < 0) lo = s; else hi = s;
    }
    return (lo + hi) / 2;
  }

  // Pierwsza chwila od 1 stycznia `rok` 00:00 UTC, w której λ☉ = lamS. Rok kalendarzowy obejmuje ok. 360° λ☉:
  // w roku przestępnym długość z pierwszych godzin roku wraca jeszcze raz (bierzemy pierwszą); w zwykłym roku
  // wąski pas ok. 0,25° tuż przed λ☉ 1 stycznia nie wypada w roku wcale — wtedy wynik to pierwsze przejście
  // po początku roku, kilka godzin po 1 stycznia roku następnego.
  function chwilaLamS(lamS, rok) {
    var t0 = jdUTC(rok, 1, 1);
    var d = zawin360(lamS - lamSlonca(t0));
    return przejscie(lamS, t0 + d / TEMPO);
  }
  // Najbliższa chwila z λ☉ = lamS nie później (kierunek −1) albo nie wcześniej (+1) niż `ref`.
  function przejscieOd(lamS, ref, kierunek) {
    var lamRef = lamSlonca(ref);
    var d = kierunek < 0 ? zawin360(lamRef - lamS) : zawin360(lamS - lamRef);
    if (d === 0) return ref;
    var t = przejscie(lamS, ref + kierunek * d / TEMPO);
    return kierunek < 0 ? Math.min(t, ref) : Math.max(t, ref);
  }

  /* ---------- okno aktywności ---------- */
  // Wystąpienie dnia 'MM-DD' (+ przesuniecie dób) o 00:00 UTC najbliższe `ref` po wskazanej stronie
  // (−1: nie później, +1: nie wcześniej, 0: najbliższe w ogóle).
  function wystapienie(dzien, ref, kierunek, przesuniecie) {
    var md = parsujDzien(dzien), r0 = rokUTC(ref), best = null;
    for (var r = r0 - 1; r <= r0 + 1; r++) {
      var t = jdUTC(r, md.m, md.d + (przesuniecie || 0));
      if (kierunek < 0 && t > ref) continue;
      if (kierunek > 0 && t < ref) continue;
      if (best === null || Math.abs(t - ref) < Math.abs(best - ref)) best = t;
    }
    return best;
  }

  // { od, maks, do } (JD) dla roku maksimum `rok`. W roku kalendarza granice z dat (koniec = dzień po ostatnim
  // dniu aktywności, 00:00 UTC); w innym roku granice przeniesione przez λ☉.
  function oknoRoku(w, rok) {
    var k = w.kalendarz;
    var maks = chwilaLamS(k.lamSMaks, rok);
    if (rok === k.rok) {
      return { od: wystapienie(k.aktywnosc[0], maks, -1, 0), maks: maks, do: wystapienie(k.aktywnosc[1], maks, 1, 1) };
    }
    var baza = oknoRoku(w, k.rok);
    return {
      od: przejscieOd(lamSlonca(baza.od), maks, -1),
      maks: maks,
      do: przejscieOd(lamSlonca(baza.do), maks, 1)
    };
  }

  // Okno zawierające `jd` (sprawdzane lata maksimum: rok chwili ± 1) albo null.
  function oknoZ(w, jd) {
    var r0 = rokUTC(jd);
    for (var r = r0 - 1; r <= r0 + 1; r++) {
      var o = oknoRoku(w, r);
      if (jd >= o.od && jd <= o.do) return o;
    }
    return null;
  }
  // Okno zawierające `jd` albo najbliższe mu (odległość od przedziału [od, do]).
  function oknoBlisko(w, jd) {
    var r0 = rokUTC(jd), best = null, bestOdl = Infinity;
    for (var r = r0 - 1; r <= r0 + 1; r++) {
      var o = oknoRoku(w, r);
      var odl = jd < o.od ? o.od - jd : (jd > o.do ? jd - o.do : 0);
      if (odl < bestOdl) { best = o; bestOdl = odl; }
    }
    return best;
  }

  // Aktywność 0..1 (model, nie pomiar): 1 w maksimum, 10^(−B·|Δλ|), na bliższej granicy okna 0,1; poza oknem 0.
  // Δλ liczone od λ☉ obliczonej chwili maksimum (równej lamSMaks z dokładnością bisekcji), zawijane przez 360°.
  function aktywny(w, jd) {
    var o = oknoZ(w, jd);
    if (!o) return 0;
    var lamM = lamSlonca(o.maks);
    var dl = Math.abs(zawin180(lamSlonca(jd) - lamM));
    var granica = Math.min(Math.abs(zawin180(lamSlonca(o.od) - lamM)), Math.abs(zawin180(lamSlonca(o.do) - lamM)));
    if (!(granica > 0)) return dl === 0 ? 1 : 0;
    return Math.pow(10, -dl / granica);
  }

  /* ---------- radiant ---------- */
  // { ra, dec } [°]: interpolacja liniowa w czasie między punktami tabeli (dzień 'MM-DD' o 00:00 UTC najbliższy
  // maksimum okna chwili `jd`); RA krótszą drogą przez 0°/360°; poza tabelą punkt skrajny.
  function radiantW(w, jd) {
    var pkt = (w.radiant && w.radiant.punkty) || [];
    if (!pkt.length) return null;
    var maks = oknoBlisko(w, jd).maks;
    var tab = pkt.map(function (p) { return { t: wystapienie(p.dzien, maks, 0, 0), ra: p.ra, dec: p.dec }; });
    tab.sort(function (a, b) { return a.t - b.t; });
    if (jd <= tab[0].t) return { ra: tab[0].ra, dec: tab[0].dec };
    var n = tab.length - 1;
    if (jd >= tab[n].t) return { ra: tab[n].ra, dec: tab[n].dec };
    for (var i = 0; i < n; i++) {
      var a = tab[i], b = tab[i + 1];
      if (jd >= a.t && jd <= b.t) {
        var f = b.t > a.t ? (jd - a.t) / (b.t - a.t) : 0;
        return { ra: zawin360(a.ra + f * zawin180(b.ra - a.ra)), dec: a.dec + f * (b.dec - a.dec) };
      }
    }
    return { ra: tab[n].ra, dec: tab[n].dec };
  }

  // { alt, az } [°] radiantu nad obserwatorem (szerokość latDeg, długość wschodnia lonDeg).
  function wysokoscRadiantu(w, jd, latDeg, lonDeg) {
    var rd = radiantW(w, jd);
    var lst = zawin360(Eph.gmst(jd) * DEG + lonDeg);
    return Sky.raDecToHorizon(rd.ra, rd.dec, latDeg, lst);
  }

  /* ---------- ile widać ---------- */
  // Smug na godzinę: ZHR · sin h / r^(6,5 − lm); radiant na horyzoncie albo pod nim → 0.
  function widziane(w, war) {
    var h = war.h;
    if (!(h > 0)) return 0;
    return w.kalendarz.zhr * Math.sin(h / DEG) / Math.pow(w.kalendarz.r, 6.5 - war.lm);
  }

  /* ---------- walidacja wpisu ---------- */
  function liczba(v) { return typeof v === 'number' && isFinite(v); }
  function napis(v) { return typeof v === 'string' && v.length > 0; }
  function obiekt(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function wPrzedziale(lo, hi) { return function (v) { return liczba(v) && v >= lo && v <= hi; }; }
  function dodatnia(v) { return liczba(v) && v > 0; }
  function nieujemna(v) { return liczba(v) && v >= 0; }
  function calkowita(v) { return liczba(v) && Math.floor(v) === v; }
  function kat360(v) { return liczba(v) && v >= 0 && v < 360; }
  function dzien(v) {
    var md = parsujDzien(v);
    return !!md && md.m >= 1 && md.m <= 12 && md.d >= 1 && md.d <= 31;
  }

  // Schemat: pole → { wym: wymagane?, ok: test wartości, opis: co ma być, pod: schemat obiektu, el: schemat elementu tablicy }.
  var ZRODLO = {
    url: { wym: true, ok: function (v) { return napis(v) && /^https?:\/\//.test(v); }, opis: 'adres http(s)' },
    sila: { wym: true, ok: function (v) { return v === 'P' || v === 'O' || v === 'W'; }, opis: 'P, O albo W' },
    opis: { wym: true, ok: napis, opis: 'niepusty napis' }
  };
  function zrodlo() { return { wym: true, pod: ZRODLO }; }
  var ORBITA_STRUMIENIA = {
    a: { wym: true, ok: liczba, opis: 'liczba [AU]' },
    e: { wym: true, ok: nieujemna, opis: 'liczba ≥ 0' },
    i: { wym: true, ok: wPrzedziale(0, 180), opis: 'kąt 0–180°' },
    wezel: { wym: true, ok: kat360, opis: 'kąt 0–360°' },
    argPeri: { wym: true, ok: kat360, opis: 'kąt 0–360°' }
  };
  var ORBITA_CIALA = {
    a: ORBITA_STRUMIENIA.a, e: ORBITA_STRUMIENIA.e, i: ORBITA_STRUMIENIA.i,
    wezel: ORBITA_STRUMIENIA.wezel, argPeri: ORBITA_STRUMIENIA.argPeri,
    M: { wym: true, ok: liczba, opis: 'kąt [°]' },
    epoka: { wym: true, ok: dodatnia, opis: 'dzień juliański' }
  };
  var SCHEMAT = {
    id: { wym: true, ok: function (v) { return typeof v === 'string' && ID_RE.test(v); }, opis: 'id z [a-z0-9-]' },
    nazwa: { wym: true, ok: napis, opis: 'niepusty napis' },
    kodIAU: { wym: true, ok: napis, opis: 'niepusty napis' },
    kalendarz: { wym: true, pod: {
      rok: { wym: true, ok: calkowita, opis: 'rok kalendarza (liczba całkowita)' },
      aktywnosc: { wym: true, ok: function (v) { return Array.isArray(v) && v.length === 2 && dzien(v[0]) && dzien(v[1]); },
        opis: "dwa dni 'MM-DD'" },
      lamSMaks: { wym: true, ok: kat360, opis: 'kąt 0–360°' },
      zhr: { wym: true, ok: nieujemna, opis: 'liczba ≥ 0' },
      zhrUwaga: { wym: false, ok: napis, opis: 'niepusty napis' },
      v: { wym: true, ok: dodatnia, opis: 'prędkość > 0 [km/s]' },
      r: { wym: true, ok: function (v) { return liczba(v) && v > 1; }, opis: 'wskaźnik populacji > 1' },
      zrodlo: zrodlo()
    } },
    radiant: { wym: true, pod: {
      punkty: { wym: true, niepusta: true, el: {
        dzien: { wym: true, ok: dzien, opis: "dzień 'MM-DD'" },
        ra: { wym: true, ok: kat360, opis: 'kąt 0–360°' },
        dec: { wym: true, ok: wPrzedziale(-90, 90), opis: 'kąt −90–90°' }
      } },
      zrodlo: zrodlo()
    } },
    cialo: { wym: true, pod: {
      nazwa: { wym: true, ok: napis, opis: 'niepusty napis' },
      rodzaj: { wym: true, ok: function (v) { return v === 'kometa' || v === 'planetoida'; }, opis: 'kometa albo planetoida' },
      orbita: { wym: true, pod: ORBITA_CIALA },
      moidZiemi: { wym: true, ok: nieujemna, opis: 'liczba ≥ 0 [AU]' },
      kometaSceny: { wym: false, ok: function (v) { return typeof v === 'string' && ID_RE.test(v); }, opis: 'id z COMETS' },
      zrodlo: zrodlo()
    } },
    strumien: { wym: true, pod: {
      orbita: { wym: true, pod: ORBITA_STRUMIENIA },
      vg: { wym: true, ok: dodatnia, opis: 'prędkość geocentryczna > 0 [km/s]' },
      n: { wym: true, ok: function (v) { return calkowita(v) && v > 0; }, opis: 'liczba orbit (całkowita > 0)' },
      zrodlo: zrodlo()
    } },
    wybuchy: { wym: true, el: {
      rok: { wym: true, ok: calkowita, opis: 'rok (liczba całkowita)' },
      zhr: { wym: true, ok: nieujemna, opis: 'liczba ≥ 0' },
      uwaga: { wym: false, ok: napis, opis: 'niepusty napis' },
      zrodlo: zrodlo()
    } }
  };

  function sprawdzObiekt(obj, schemat, sciezka, bledy) {
    var pre = sciezka ? sciezka + '.' : '';
    Object.keys(obj).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(schemat, k)) bledy.push('nieznane pole ' + pre + k);
    });
    Object.keys(schemat).forEach(function (k) {
      var reg = schemat[k], v = obj[k], s = pre + k;
      if (v === undefined) { if (reg.wym) bledy.push(s + ': brak pola'); return; }
      if (reg.pod) {
        if (!obiekt(v)) { bledy.push(s + ': ma być obiektem'); return; }
        sprawdzObiekt(v, reg.pod, s, bledy);
      } else if (reg.el) {
        if (!Array.isArray(v)) { bledy.push(s + ': ma być tablicą'); return; }
        if (reg.niepusta && !v.length) bledy.push(s + ': pusta tablica');
        v.forEach(function (el, i) {
          if (!obiekt(el)) { bledy.push(s + '[' + i + ']: ma być obiektem'); return; }
          sprawdzObiekt(el, reg.el, s + '[' + i + ']', bledy);
        });
      } else if (!reg.ok(v)) {
        bledy.push(s + ': ' + JSON.stringify(v) + ' — ma być ' + reg.opis);
      }
    });
  }

  // Lista błędów wpisu; pusta = poprawny.
  function sprawdzRoj(wpis) {
    var bledy = [];
    if (!obiekt(wpis)) return ['wpis: ma być obiektem'];
    sprawdzObiekt(wpis, SCHEMAT, '', bledy);
    return bledy;
  }

  var api = {
    ROJE: ROJE, roj: roj, sprawdzRoj: sprawdzRoj,
    lamSlonca: lamSlonca, chwilaLamS: chwilaLamS, oknoRoku: oknoRoku, aktywny: aktywny,
    radiantW: radiantW, wysokoscRadiantu: wysokoscRadiantu, widziane: widziane
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZjawiskaRoje = api;
})(typeof self !== 'undefined' ? self : this);
