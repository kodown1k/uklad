'use strict';
/* Roje meteorów — dane i matematyka (bez DOM/THREE; dual-export jak zjawiska/logika.js).
   Jedyne źródło prawdy o rojach dla zjawiska w zakładce Zjawiska, żywej warstwy w solar.js i gogli.
   - ROJE: wpisy rojów (każda grupa liczb ma `zrodlo: { url, sila, opis }`, sila ∈ P, O, W),
   - ATMOSFERA: wysokości samolotu, świecenia meteorów i stacji [km] ze źródłami (wspólne dla rojów),
   - sprawdzRoj / sprawdzZrodlo: walidacja kształtu wpisu (pełna lista pól każdego poziomu) i samego źródła,
   - lamSlonca / chwilaLamS: długość Słońca J2000 z pozycji Ziemi w ephemeris.js (+180°) i jej odwrotność,
   - oknoRoku / aktywny: okno aktywności roku maksimum i model aktywności 0..1 (spadek wykładniczy w λ☉),
   - oknoNastepne: okno trwające w danej chwili albo najbliższe przyszłe (karta roju: za ile dni Ziemia wejdzie w strugę),
   - radiantW / wysokoscRadiantu: położenie radiantu (interpolacja tabeli) i jego wysokość nad horyzontem,
   - widziane: ZHR → liczba meteorów na godzinę przy danej wysokości radiantu i zasięgu gwiazdowym,
   - elementyDoPositionAt / pozycjaCiala: elementy z epoką → kształt Ephemeris.positionAt; położenie ciała macierzystego,
   - odlegloscOdOrbity / szerokoscStrugi: odległość Ziemi od krzywej orbity; szerokość strugi z okna aktywności,
   - gwiazdyKatalogu / nieboHoryzontu: gwiazdy z geo/sky-data.json i ich położenie nad horyzontem obserwatora,
   - eklDoLokalnego: macierz obrotu ekliptyka J2000 → układ łąki (sceny orbit stoją pod tym samym niebem co łąka),
   - smugi / nakladka: deterministyczny generator smug od radiantu; kilka godzin nocy na jednym kadrze,
   - wysokoscSlonca: Słońce nad horyzontem obserwatora (granice nocy astronomicznej, maksimum poza nocą),
   - wTymRoku: najbliższe maksimum roju od chwili zegara, granice nazwanej nocy i Księżyc w niej dla miejsca
     (plansza „w tym roku”). Księżyc i długość Słońca z MoonEphem (moon-ephem.js): w node `require`, w przeglądarce
     `window.MoonEphem` brany dopiero przy wywołaniu — brak modułu to błąd funkcji, nie wczytania pliku (reszta
     funkcji działa bez niego).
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
  // Liczby wyłącznie ze źródeł z docs/superpowers/zrodla/ursydy-zrodla-pierwotne.md (Ź, numer sekcji w komentarzu).
  var IMO_2026 = 'https://www.imo.net/files/meteor-shower/cal2026.pdf';
  var EMETEORNEWS = 'https://www.emeteornews.net/2020/12/17/ursids-urs015-major-or-minor-shower-another-outburst-in-2020';
  var URSYDY_PRZEGLAD = { url: EMETEORNEWS, sila: 'W',
    opis: 'Przegląd historii wybuchów Ursydów (Miskotte i in., eMeteorNews 2020), tabela lat z cytatami ZHR.' };
  var ROJE = [
    { id: 'ursydy', nazwa: 'Ursydy', kodIAU: '015 URS',
      kalendarz: { rok: 2026, aktywnosc: ['12-17', '12-26'], lamSMaks: 270.7, zhr: 10,          // Ź 1
        zhrUwaga: 'occasionally variable up to 50', v: 33, r: 2.8,
        zrodlo: { url: IMO_2026, sila: 'O',
          opis: 'Kalendarz IMO 2026 (IMO INFO(3-25)), tabela 5 na s. 26, wiersz Ursids (015 URS); uwaga o zmienności ZHR (zhrUwaga) z opisu roju w kalendarzu IMO 2027, https://www.imo.net/files/meteor-shower/cal2027.pdf.' } },
      radiant: { punkty: [{ dzien: '12-20', ra: 217, dec: 76 }, { dzien: '12-25', ra: 217, dec: 74 }],   // Ź 1
        zrodlo: { url: IMO_2026, sila: 'O',
          opis: 'Kalendarz IMO 2026, tabela 6 na s. 27: położenie radiantu Ursydów 20 i 25 grudnia.' } },
      cialo: { nazwa: '8P/Tuttle', rodzaj: 'kometa',                                              // Ź 2
        orbita: { a: 5.70699, e: 0.8207612216, i: 54.96331811, wezel: 270.1809477, argPeri: 207.4891738,
          M: 140.2776602, epoka: 2461396.5 },
        moidZiemi: 0.0952731,
        zrodlo: { url: 'https://ssd.jpl.nasa.gov/api/horizons.api', sila: 'O',
          opis: 'JPL Horizons, elementy oskulacyjne 8P/Tuttle na 2026-12-22 00:00 TDB (rozwiązanie K215/24, ekliptyka J2000), moidZiemi 0,0952731 AU to wartość bazy SBDB dla rozwiązania K215/24 z epoki 2008-08-22 (https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=8P&full-prec=true&phys-par=true), a dla elementów z pola orbita (2026) najmniejsza odległość orbity od Ziemi w chwili maksimum wynosi 0,0910 AU.' } },
      strumien: { orbita: { a: 4.87, e: 0.807, i: 52.6, wezel: 270.1, argPeri: 205.6 }, vg: 32.9, n: 62,   // Ź 3
        zrodlo: { url: 'https://ceresiaumdc.ta3.sk/downloads/lists_shw_data/streamestablisheddata.txt', sila: 'O',
          opis: 'Baza IAU MDC, lista rojów ustalonych, wiersz 00148 roju 00015 URS (Jenniskens i in. 2016, Icarus 266, 331, CAMS).' } },
      wybuchy: [                                                                                    // Ź 4
        { rok: 1945, zhr: 108, uwaga: 'zgłoszone 169, po analizie Ceplechy szczyt 108', zrodlo: URSYDY_PRZEGLAD },
        { rok: 1986, zhr: 122, zrodlo: URSYDY_PRZEGLAD },
        { rok: 2000, zhr: 90,
          zrodlo: { url: 'https://api.semanticscholar.org/graph/v1/paper/DOI:10.1006/icar.2002.6855?fields=title,abstract,year,venue', sila: 'P',
            opis: 'Jenniskens, Lyytinen i in. 2002, Icarus 159, 197–209 (DOI 10.1006/icar.2002.6855), abstrakt: szczyt 22.12.2000 o 8:06 UT, ZHR ok. 90.' } },
        { rok: 2014, zhr: 50, uwaga: 'powyżej 50', zrodlo: URSYDY_PRZEGLAD }
      ],
      // rytmy planety `planeta` (id z Ephemeris.REAL_PLANETS; rezonanse ruchu średniego — na `planeta` jej obiegów
      // `cialo` obiegów pyłu / ciała), zsuwanie peryhelium pyłu [stulecia], opóźnienie pyłu za kometą [lata], ślady pyłu
      // z lat powrotu i wybuchy, które dały
      rezonans: { planeta: 'jupiter', pyl: { planeta: 14, cialo: 12 }, cialo: { planeta: 15, cialo: 13 }, stulecia: 6, opoznienieLat: 6,   // Ź 4
        slady: [{ rok: 1392, wybuch: 1945 }, { rok: 1378, wybuch: 1986 }],
        zrodlo: { url: 'https://api.semanticscholar.org/graph/v1/paper/DOI:10.1006/icar.2002.6855?fields=title,abstract,year,venue', sila: 'P',
          opis: 'Jenniskens, Lyytinen i in. 2002, Icarus 159, 197–209 (DOI 10.1006/icar.2002.6855), abstrakt: „meteoroids tend to be trapped in the 12:14 mean motion resonance with Jupiter, while the comet librates … around the 13:15 resonance. It takes 6 centuries … the meteoroids and comet separate in mean anomaly by 6 years”; ślady pyłu z 1392 (grudzień 1945) i 1378 (grudzień 1986).' } } }
  ];

  // Wysokości w atmosferze (przekrój w skali pionowej): wspólne dla każdego roju, nie należą do wpisu. Źródła w tym samym
  // kształcie co źródła wpisu roju (walidacja: sprawdzZrodlo).
  var ATMOSFERA = { samolotKm: 11, blyskKm: [80, 120], stacjaKm: 400,
    zrodla: {
      samolot: { url: 'https://time.com/5309905/how-high-do-planes-fly/', sila: 'W',                                   // Ź 8
        opis: 'Time, „How High Do Planes Fly?”: „Commercial aircraft typically fly between 31,000 and 38,000 feet” (9,4–11,6 km); w artykule i w scenie około 11 km.' },
      blysk: { url: 'https://www.amsmeteors.org/faq/', sila: 'O',                                                        // Ź 5
        opis: 'American Meteor Society, FAQ: „Most visible meteor activity occurs roughly 80–120 kilometers (50–75 miles) above the ground.”' },
      stacja: { url: 'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-the-international-space-station/', sila: 'O',   // Ź 8
        opis: 'NASA, „What Is the International Space Station?”: „It orbits Earth at an average altitude of approximately 250 miles.” (402 km); w artykule i w scenie około 400 km.' }
    } };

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
  // w przedziale szac ± ZAPAS (tam różnica rośnie monotonicznie od ok. −ZAPAS° do +ZAPAS°). `rok` tylko do komunikatu.
  function przejscie(lamS, szac, rok) {
    var lo = szac - ZAPAS, hi = szac + ZAPAS;
    for (var k = 0; k < 60 && hi - lo > 1e-9; k++) {
      var s = (lo + hi) / 2;
      if (zawin180(lamSlonca(s) - lamS) < 0) lo = s; else hi = s;
    }
    var t = (lo + hi) / 2;
    // Zbieżność: przejście musiało leżeć w przedziale szac ± ZAPAS; inaczej bisekcja kończy na brzegu przedziału
    // (albo na NaN przy niepoprawnym wejściu) i wynik nie ma żądanej długości. Przez publiczne funkcje z poprawnymi
    // danymi nieosiągalne (oszacowanie z ruchu średniego myli się o mniej niż 2°), więc bez testu.
    if (!(Math.abs(zawin180(lamSlonca(t) - lamS)) < 1e-6)) {
      throw new Error('przejscie: brak zbieżności dla λ☉ = ' + lamS + '° (rok ' + rok + ')');
    }
    return t;
  }

  // Pierwsza chwila od 1 stycznia `rok` 00:00 UTC, w której λ☉ = lamS. Rok kalendarzowy obejmuje ok. 360° λ☉:
  // w roku przestępnym długość z pierwszych godzin roku wraca jeszcze raz (bierzemy pierwszą); w zwykłym roku
  // wąski pas ok. 0,25° tuż przed λ☉ 1 stycznia nie wypada w roku wcale — wtedy wynik to pierwsze przejście
  // po początku roku, kilka godzin po 1 stycznia roku następnego.
  function chwilaLamS(lamS, rok) {
    var t0 = jdUTC(rok, 1, 1);
    var d = zawin360(lamS - lamSlonca(t0));
    return przejscie(lamS, t0 + d / TEMPO, rok);
  }
  // Najbliższa chwila z λ☉ = lamS nie później (kierunek −1) albo nie wcześniej (+1) niż `ref`.
  function przejscieOd(lamS, ref, kierunek) {
    var lamRef = lamSlonca(ref);
    var d = kierunek < 0 ? zawin360(lamRef - lamS) : zawin360(lamS - lamRef);
    if (d === 0) return ref;
    var t = przejscie(lamS, ref + kierunek * d / TEMPO, rokUTC(ref));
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

  // Okno zawierające `jd`, a gdy żadne nie zawiera — najbliższe z `od` > jd. Pierwsze jeszcze nieskończone okno ma obie
  // własności; okno roku r0 + 1 kończy się po jego maksimum, czyli zawsze po `jd`.
  function oknoNastepne(w, jd) {
    var r0 = rokUTC(jd), o;
    for (var r = r0 - 1; r <= r0 + 1; r++) {
      o = oknoRoku(w, r);
      if (jd <= o.do) return o;
    }
    return o;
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

  /* ---------- geometria orbit ---------- */
  var GAUSS = 0.9856076686;                   // ruch średni przy a = 1 AU [°/dobę] (stała Gaussa k w stopniach)

  function ruchSredni(a) { return GAUSS / Math.pow(a, 1.5); }   // [°/dobę]

  // Adapter elementów z epoką { a, e, i, wezel, argPeri, M, epoka } na kształt Ephemeris.positionAt / sampleOrbit:
  // peri = długość peryhelium [0, 360), L = średnia długość w J2000 [0, 360), LR = jej tempo na stulecie (plus tp, q).
  // Jedno źródło wzoru: Ephemeris.elementsFromPerihelion; tu tylko zamiana anomalii średniej M z epoki na moment
  // peryhelium tp = epoka − M / n (M w stopniach, n w °/dobę) i zawinięcie peri i L do [0, 360).
  function elementyDoPositionAt(o) {
    var n = ruchSredni(o.a);
    var el = Eph.elementsFromPerihelion({ a: o.a, e: o.e, i: o.i, om: o.wezel, w: o.argPeri, tp: o.epoka - o.M / n, n: n });
    el.peri = zawin360(el.peri);
    el.L = zawin360(el.L);
    return el;
  }

  // Punkt orbity (AU, ekliptyka J2000) dla anomalii prawdziwej nu [°].
  function punktOrbity(o, nu) {
    return Eph.orbitalToEcliptic(o.a, o.e, o.i / DEG, o.wezel / DEG, o.argPeri / DEG, nu / DEG);
  }

  // Położenie ciała macierzystego w chwili jd, niezależnie od elementyDoPositionAt: anomalia średnia z epoki
  // i ruchu średniego → równanie Keplera → anomalia prawdziwa → orbitalToEcliptic.
  function pozycjaCiala(w, jd) {
    var o = w.cialo.orbita;
    var M = zawin180(o.M + ruchSredni(o.a) * (jd - o.epoka)) / DEG;
    var E = Eph.solveKepler(M, o.e);
    var nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
    return punktOrbity(o, nu * DEG);
  }

  function odl(p, q) { return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z)); }

  // { au, nu }: najmniejsza odległość Ziemi w chwili jd od krzywej orbity (elipsa) i anomalia prawdziwa [°, 0–360)
  // jej najbliższego punktu. Próbki co 0,1° po całym obiegu, potem złoty podział w otoczeniu najlepszej próbki.
  function odlegloscOdOrbity(o, jd) {
    if (!(o.e < 1)) throw new Error('odlegloscOdOrbity: tylko orbita eliptyczna (e = ' + o.e + ')');
    var z = Eph.positionAt(ziemia(), jd);
    var f = function (nu) { return odl(punktOrbity(o, nu), z); };
    var krok = 0.1, best = 0, bestD = Infinity;
    for (var k = 0; k < 3600; k++) {
      var d = f(k * krok);
      if (d < bestD) { bestD = d; best = k * krok; }
    }
    var G = (Math.sqrt(5) - 1) / 2, lo = best - krok, hi = best + krok;
    var x1 = hi - G * (hi - lo), x2 = lo + G * (hi - lo), f1 = f(x1), f2 = f(x2);
    while (hi - lo > 1e-9) {
      if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - G * (hi - lo); f1 = f(x1); }
      else { lo = x1; x1 = x2; f1 = f2; x2 = lo + G * (hi - lo); f2 = f(x2); }
    }
    var nu = (lo + hi) / 2;
    return { au: f(nu), nu: zawin360(nu) };
  }

  function roznica(p, q) { return { x: p.x - q.x, y: p.y - q.y, z: p.z - q.z }; }
  function kat(u, v) {                        // kąt między wektorami [°]
    var c = (u.x * v.x + u.y * v.y + u.z * v.z) / (Math.sqrt(u.x * u.x + u.y * u.y + u.z * u.z) * Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z));
    return Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
  }

  // Szerokość strugi [AU] w roku maksimum `rok`: cięciwa drogi Ziemi od początku do końca okna aktywności razy
  // sinus kąta między prędkością strumienia (styczna do jego orbity w punkcie najbliższym Ziemi w maksimum, zwrot
  // ruchu = rosnąca anomalia prawdziwa) a prędkością Ziemi w maksimum.
  function szerokoscStrugi(w, rok) {
    var okno = oknoRoku(w, rok), ziem = ziemia(), o = w.strumien.orbita;
    var cieciwa = odl(Eph.positionAt(ziem, okno.do), Eph.positionAt(ziem, okno.od));
    var nu = odlegloscOdOrbity(o, okno.maks).nu, h = 1e-4, dt = 1e-3;
    var vStrumienia = roznica(punktOrbity(o, nu + h), punktOrbity(o, nu - h));
    var vZiemi = roznica(Eph.positionAt(ziem, okno.maks + dt), Eph.positionAt(ziem, okno.maks - dt));
    return cieciwa * Math.sin(kat(vStrumienia, vZiemi) / DEG);
  }

  /* ---------- niebo z katalogu ---------- */
  // Gwiazdy katalogu geo/sky-data.json (asteryzmy), unikalne po `ra|dec`; gwiazda z kilku asteryzmów
  // (np. Deneb w Łabędziu i w Trójkącie Letnim) zostaje raz, z nazwą pierwszego asteryzmu.
  function gwiazdyKatalogu(skyData) {
    var wynik = [], byly = {};
    var ast = (skyData && skyData.asterisms) || [];
    for (var i = 0; i < ast.length; i++) {
      var gw = ast[i].stars || [];
      for (var j = 0; j < gw.length; j++) {
        var s = gw[j], klucz = s.ra + '|' + s.dec;
        if (byly[klucz]) continue;
        byly[klucz] = true;
        wynik.push({ n: s.n, ra: s.ra, dec: s.dec, m: s.m, asteryzm: ast[i].name });
      }
    }
    return wynik;
  }

  // Gwiazdy nad horyzontem (alt > 0, ostro) i nie słabsze niż zasięg (m ≤ lm, nieostro) dla szerokości `lat` [°]
  // i czasu gwiazdowego lokalnego `lstDeg` [°]; alt, az z SkyMath.raDecToHorizon (azymut od północy przez wschód),
  // x, y, z — wektor jednostkowy układu łąki z SkyMath.horizonToLocal (+y zenit, +z północ, +x zachód).
  // lat, lstDeg i lm muszą być liczbami skończonymi (inaczej błąd, nie puste niebo). `podHoryzontem: true` = całe niebo
  // (także gwiazdy pod horyzontem — scena orbit patrzy w każdą stronę, tym samym obrotem co łąka).
  function nieboHoryzontu(gwiazdy, war) {
    ['lat', 'lstDeg', 'lm'].forEach(function (k) {
      wymagaj(liczba(war[k]), 'nieboHoryzontu', k, war[k], 'liczbą skończoną');
    });
    var wynik = [];
    for (var i = 0; i < gwiazdy.length; i++) {
      var s = gwiazdy[i];
      if (!(s.m <= war.lm)) continue;
      var h = Sky.raDecToHorizon(s.ra, s.dec, war.lat, war.lstDeg);
      if (!(h.alt > 0) && war.podHoryzontem !== true) continue;
      var v = Sky.horizonToLocal(h.alt, h.az);
      wynik.push({ n: s.n, m: s.m, alt: h.alt, az: h.az, x: v.x, y: v.y, z: v.z });
    }
    return wynik;
  }

  // Macierz 3×3 (wierszami, 9 liczb) z ekliptyki J2000 (x ku punktowi Barana, z ku biegunowi ekliptyki) do układu łąki
  // (SkyMath.horizonToLocal: +x zachód, +y zenit, +z północ) dla szerokości latDeg i czasu gwiazdowego lokalnego lstDeg [°]:
  // ekliptyka → równik (obrót o +ε wokół x, ε = SkyMath.EPS) → układ kąta godzinnego (obrót o LST wokół osi świata) → horyzont.
  // Ta sama droga co SkyMath.raDecToHorizon, więc obiekt z ekliptyki stoi w kadrze tam, gdzie jego gwiazdy na łące.
  function eklDoLokalnego(latDeg, lstDeg) {
    wymagaj(liczba(latDeg), 'eklDoLokalnego', 'latDeg', latDeg, 'liczbą skończoną');
    wymagaj(liczba(lstDeg), 'eklDoLokalnego', 'lstDeg', lstDeg, 'liczbą skończoną');
    var e = Sky.EPS, ce = Math.cos(e), se = Math.sin(e), cl = Math.cos(lstDeg / DEG), sl = Math.sin(lstDeg / DEG);
    var cp = Math.cos(latDeg / DEG), sp = Math.sin(latDeg / DEG);
    var C = [[1, 0, 0], [0, ce, -se], [0, se, ce]];                 // ekliptyka → równik
    var B = [[cl, sl, 0], [-sl, cl, 0], [0, 0, 1]];                 // równik → (ku południkowi, ku wschodowi, biegun)
    var A = [[0, -1, 0], [cp, 0, sp], [-sp, 0, cp]];                // → (zachód, zenit, północ)
    function razy(X, Y) { return X.map(function (r) { return [0, 1, 2].map(function (j) { return r[0] * Y[0][j] + r[1] * Y[1][j] + r[2] * Y[2][j]; }); }); }
    var M = razy(A, razy(B, C));
    return [M[0][0], M[0][1], M[0][2], M[1][0], M[1][1], M[1][2], M[2][0], M[2][1], M[2][2]];
  }

  /* ---------- smugi meteorów ---------- */
  var PRZEDZIAL = 60;                         // długość przedziału losowania [s sceny]
  var ODL_MIN = 15, ODL_MAX = 70;             // odległość początku smugi od radiantu [°]
  var DL_MIN = 8, DL_MAX = 20;                // długość smugi = (8–20°) · sin(odległość od radiantu)
  var CZAS_MIN = 0.3, CZAS_MAX = 1.0;         // czas trwania smugi [s]
  var MAG_MIN = -1;                           // najjaśniejsza smuga [mag]
  var LM_DOMYSLNY = 6.5;                      // zasięg gwiazdowy, gdy wywołujący go nie poda (niebo idealne)

  // Wartość spoza obsługi nie dostaje cichego zamiennika: błąd z nazwą funkcji, parametru i podaną wartością.
  function pokaz(v) { return typeof v === 'string' ? "'" + v + "'" : String(v); }
  function wymagaj(warunek, funkcja, nazwa, v, oczekiwane) {
    if (!warunek) throw new Error('ZjawiskaRoje.' + funkcja + ': ' + nazwa + ' ma być ' + oczekiwane + ', jest ' + pokaz(v));
  }

  // Finalizator murmur3 (fmix32): rozprasza bity, żeby ziarna sąsiednich przedziałów nie dawały przesuniętych ciągów.
  function mieszaj(h) {
    h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B);
    h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function ziarnoPrzedzialu(ziarno, k) { return mieszaj((mieszaj(ziarno >>> 0) + Math.imul(k | 0, 0x9E3779B9)) >>> 0); }
  // mulberry32 (ten sam wzór co generator w zjawiska/widok.js; tu własna kopia, żeby roje.js był samodzielny), [0, 1).
  function generator(ziarno) {
    var a = (ziarno >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function iloczyn(p, q) { return p.x * q.x + p.y * q.y + p.z * q.z; }
  function wektorowy(p, q) { return { x: p.y * q.z - p.z * q.y, y: p.z * q.x - p.x * q.z, z: p.x * q.y - p.y * q.x }; }
  function jednostkowy(p) { var d = Math.sqrt(iloczyn(p, p)); return { x: p.x / d, y: p.y / d, z: p.z / d }; }
  // Wektor układu łąki → { alt, az } [°] (odwrotność SkyMath.horizonToLocal: x = −cos h · sin A, z = cos h · cos A).
  function doAltAz(v) {
    return { alt: Math.asin(Math.max(-1, Math.min(1, v.y))) * DEG, az: zawin360(Math.atan2(-v.x, v.z) * DEG) };
  }
  // Punkt wielkiego koła wychodzącego z `r` w jednostkowym kierunku stycznym `t`, w odległości kątowej `d` [°].
  function naKole(r, t, d) {
    var c = Math.cos(d / DEG), s = Math.sin(d / DEG);
    return { x: c * r.x + s * t.x, y: c * r.y + s * t.y, z: c * r.z + s * t.z };
  }
  // Jasność z rozkładu ∝ r^m uciętego do [−1, lm], odwrotną dystrybuantą: F(m) = (r^m − r^−1) / (r^lm − r^−1).
  // Wymaga lm > −1 (smugi z lm ≤ −1 zwracają [] przed losowaniem).
  function jasnosc(r, lm, u) {
    if (r === 1) return MAG_MIN + u * (lm - MAG_MIN);
    var lo = Math.pow(r, MAG_MIN), hi = Math.pow(r, lm);
    return Math.max(MAG_MIN, Math.min(lm, Math.log(lo + u * (hi - lo)) / Math.log(r)));
  }

  // Smugi roju w oknie [tOd, tDo) czasu sceny [s] przy tempie `naGodzine` [smug/h] i radiancie `radiant` = { alt, az } [°];
  // `lm` ucina rozkład jasności: pominięty (undefined) → 6,5, podany musi być liczbą skończoną (inaczej błąd), lm ≤ −1 → []
  // (nic nie widać). `ziarno` musi być liczbą całkowitą (inaczej błąd). Wynik [{ t, czas, a, b, mag }] rosnąco po t;
  // a, b = { alt, az } początku i końca. Radiant pod horyzontem (alt ≤ 0) albo naGodzine ≤ 0 → [].
  // Addytywność z konstrukcji: oś czasu sceny dzieli się na stałe przedziały [60k, 60(k+1)) s, k całkowite (także ujemne).
  // Przedział k ma własny generator mulberry32 zasiany mieszaj(ziarno) + k · 0x9E3779B9 (po mieszaniu), który losuje
  // proces Poissona od początku przedziału (odstępy wykładnicze o średniej 3600 / naGodzine s) i dla każdej chwili,
  // w stałej kolejności, wszystkie parametry smugi: odległość, kąt pozycyjny, długość, czas, jasność. Chwile i smugi
  // zależą więc tylko od ziarna, tempa i bezwzględnego czasu sceny; tOd/tDo wybierają jedynie podzbiór tej samej
  // nieskończonej sekwencji (przy tym samym tempie), więc [0, 20) = [0, 10) + [10, 20). Proces bez pamięci, więc
  // start od nowa na granicy przedziału nie zmienia rozkładu chwil.
  // Geometria: początek 15–70° od radiantu (jednostajnie w odległości) w jednostajnym kącie pozycyjnym, koniec dalej po
  // tym samym wielkim kole od radiantu. Smuga z początkiem pod horyzontem (alt ≤ 0) odpada (po losowaniu, więc pozostałe
  // się nie przesuwają); koniec pod horyzontem jest dopuszczalny — smuga chowa się za horyzont.
  function smugi(w, war) {
    wymagaj(calkowita(war.ziarno), 'smugi', 'ziarno', war.ziarno, 'liczbą całkowitą');
    wymagaj(war.lm === undefined || liczba(war.lm), 'smugi', 'lm', war.lm, 'liczbą skończoną albo pominięty');
    var lm = war.lm === undefined ? LM_DOMYSLNY : war.lm;
    var tOd = war.tOd, tDo = war.tDo, rad = war.radiant;
    if (!(lm > MAG_MIN) || !(war.naGodzine > 0) || !rad || !(rad.alt > 0) || !(tDo > tOd)) return [];
    var r = w.kalendarz.r, tempo = war.naGodzine / 3600;
    var r0 = Sky.horizonToLocal(rad.alt, rad.az);
    var pom = Math.abs(r0.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    var c = iloczyn(pom, r0);
    var e1 = jednostkowy({ x: pom.x - c * r0.x, y: pom.y - c * r0.y, z: pom.z - c * r0.z }), e2 = wektorowy(r0, e1);
    var wynik = [];
    for (var k = Math.floor(tOd / PRZEDZIAL); k * PRZEDZIAL < tDo; k++) {
      var los = generator(ziarnoPrzedzialu(war.ziarno, k));
      var t = k * PRZEDZIAL, koniec = t + PRZEDZIAL;
      for (;;) {
        t -= Math.log(1 - los()) / tempo;
        if (t >= koniec) break;
        var d = ODL_MIN + los() * (ODL_MAX - ODL_MIN);
        var pa = los() * 2 * Math.PI;
        var dl = (DL_MIN + los() * (DL_MAX - DL_MIN)) * Math.sin(d / DEG);
        var czas = CZAS_MIN + los() * (CZAS_MAX - CZAS_MIN);
        var mag = jasnosc(r, lm, los());
        if (t < tOd || t >= tDo) continue;
        var kier = { x: Math.cos(pa) * e1.x + Math.sin(pa) * e2.x, y: Math.cos(pa) * e1.y + Math.sin(pa) * e2.y,
          z: Math.cos(pa) * e1.z + Math.sin(pa) * e2.z };
        var a = doAltAz(naKole(r0, kier, d));
        if (!(a.alt > 0)) continue;
        wynik.push({ t: t, czas: czas, a: a, b: doAltAz(naKole(r0, kier, d + dl)), mag: mag });
      }
    }
    return wynik;
  }

  // Kilka godzin nocy na jednym kadrze: `godziny` pełnych godzin od jd0 (JD, UTC), obserwator lat/lon [°], zasięg lm.
  // Dla każdej godziny g tempo = widziane() z wysokości radiantu (wysokoscRadiantu) w środku godziny, a smugi z okna
  // [3600g, 3600(g+1)) s sceny (t liczone od jd0); każda smuga dostaje `radiant` { alt, az } swojej godziny.
  // ziarno — liczba całkowita, godziny — liczba całkowita ≥ 0 (0 → pusta nakładka), lm — liczba skończona; inaczej błąd.
  // Wynik { smugi, liczba (= smugi.length), godziny (liczba godzin, ta sama co na wejściu),
  // poGodzinach: [{ jd (środek godziny), radiant, naGodzine, liczba }] }.
  function nakladka(w, war) {
    wymagaj(calkowita(war.ziarno), 'nakladka', 'ziarno', war.ziarno, 'liczbą całkowitą');
    wymagaj(calkowita(war.godziny) && war.godziny >= 0, 'nakladka', 'godziny', war.godziny, 'liczbą całkowitą ≥ 0');
    wymagaj(liczba(war.lm), 'nakladka', 'lm', war.lm, 'liczbą skończoną');
    var wszystkie = [], godz = [];
    for (var g = 0; g < war.godziny; g++) {
      var jdG = war.jd0 + (g + 0.5) / 24;
      var h = wysokoscRadiantu(w, jdG, war.lat, war.lon), rad = { alt: h.alt, az: h.az };
      var tempo = widziane(w, { h: h.alt, lm: war.lm });
      var s = smugi(w, { ziarno: war.ziarno, tOd: g * 3600, tDo: (g + 1) * 3600, naGodzine: tempo, radiant: rad, lm: war.lm });
      for (var i = 0; i < s.length; i++) {
        s[i].radiant = { alt: rad.alt, az: rad.az };
        wszystkie.push(s[i]);
      }
      godz.push({ jd: jdG, radiant: rad, naGodzine: tempo, liczba: s.length });
    }
    return { smugi: wszystkie, liczba: wszystkie.length, godziny: war.godziny, poGodzinach: godz };
  }

  /* ---------- Słońce nad horyzontem ---------- */
  function moonEphem(funkcja) {
    var M = (typeof require !== 'undefined') ? require('../moon-ephem.js') : root.MoonEphem;
    if (!M) throw new Error('ZjawiskaRoje.' + funkcja + ': brak modułu MoonEphem (moon-ephem.js ma się wczytać przed wywołaniem)');
    return M;
  }
  // { alt, az } [°] Słońca dla obserwatora (szerokość latDeg, długość wschodnia lonDeg): długość Słońca na ekliptyce daty
  // z MoonEphem.lamSlonca (jedno źródło), β = 0, nachylenie ekliptyki daty, wysokość geocentryczna (bez refrakcji).
  function wysokoscSlonca(jd, latDeg, lonDeg) {
    wymagaj(liczba(jd), 'wysokoscSlonca', 'jd', jd, 'liczbą skończoną');
    wymagaj(liczba(latDeg), 'wysokoscSlonca', 'latDeg', latDeg, 'liczbą skończoną');
    wymagaj(liczba(lonDeg), 'wysokoscSlonca', 'lonDeg', lonDeg, 'liczbą skończoną');
    var T = (jd - 2451545) / 36525, lam = moonEphem('wysokoscSlonca').lamSlonca(jd) / DEG, eps = (23.439291 - 0.0130042 * T) / DEG;
    var ra = zawin360(Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * DEG), dec = Math.asin(Math.sin(eps) * Math.sin(lam)) * DEG;
    return Sky.raDecToHorizon(ra, dec, latDeg, zawin360(Eph.gmst(jd) * DEG + lonDeg));
  }
  var NOC_ALT = -18;                          // noc astronomiczna: Słońce więcej niż 18° pod horyzontem
  var KROK_NOCY = 5 / 1440, DOKL_NOCY = 1 / 86400;   // skan co 5 minut, bisekcja do 1 sekundy [doby]
  // Pierwsze w [od, doK] przejście Słońca przez NOC_ALT w kierunku `kier` (−1: w dół = koniec zmierzchu, +1: w górę =
  // początek świtu); brak → null.
  function przejscieSlonca(od, doK, lat, lon, kier) {
    function f(j) { return (wysokoscSlonca(j, lat, lon).alt - NOC_ALT) * kier; }
    var a = od, fa = f(a);
    while (a < doK) {
      var b = Math.min(a + KROK_NOCY, doK), fb = f(b);
      if (fa < 0 && fb >= 0) {
        var lo = a, hi = b;
        while (hi - lo > DOKL_NOCY) { var m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
        return hi;
      }
      a = b; fa = fb;
    }
    return null;
  }

  /* ---------- „w tym roku” ---------- */
  var ROK_EFEMERYD_MAX = 2050;                // ostatni rok maksimum w zakresie efemeryd Planet i Księżyca
  var POLA_ROKU = ['rok', 'maks', 'oknoDo', 'minelo', 'nocOd', 'nocDo', 'miesiac', 'zmierzch', 'swit', 'maksWCiemnosci', 'slonceAlt',
    'oswietlenie', 'ksiezycAlt', 'ksiezycOd', 'ksiezycNad', 'zachodKsiezyca', 'naGodzine'];
  // Najbliższe maksimum roju `w` od chwili `terazMs` (ms od epoki, zegar) i Księżyc w nazwanej nocy dla miejsca { lat, lon }:
  //   rok — rok najbliższego maksimum, którego okno (oknoRoku) jeszcze się nie skończyło; maks — JD maksimum; oknoDo — JD
  //     końca okna (dzień po ostatnim dniu aktywności); minelo — maksimum przed chwilą zegara (okno trwa),
  //   nocOd / nocDo / miesiac — dni miesiąca nazwanej nocy i miesiąc pierwszego z nich: noc trwa od lokalnego południa
  //     (średni czas słoneczny, UTC + lon / 15 h) dnia nocOd do południa dnia nocDo, maksimum leży w tej dobie,
  //   zmierzch / swit — JD końca zmierzchu astronomicznego wieczorem dnia nocOd i początku świtu astronomicznego rano
  //     dnia nocDo (Słońce −18°); null, gdy tej doby nie ma nocy astronomicznej,
  //   maksWCiemnosci — maksimum w nocy astronomicznej tej doby (Słońce poniżej −18° i zmierzch ≤ maks ≤ swit),
  //   slonceAlt — wysokość Słońca w chwili maksimum [°],
  //   oswietlenie — oświetlona część tarczy w chwili maksimum (MoonEphem.oswietlenie), ksiezycAlt — wysokość Księżyca [°],
  //   ksiezycOd — początek szukania zachodu: maks, gdy maksimum w ciemności, inaczej zmierzch (null bez nocy);
  //   ksiezycNad — Księżyc nad progiem horyzontu MoonEphem.PROG_ZACHODU w chwili ksiezycOd,
  //   zachodKsiezyca — JD zachodu Księżyca w [ksiezycOd, swit] (MoonEphem.zachod), wyłącznie w nazwanej nocy; null: brak,
  //   naGodzine: { ciemne — widziane() przy lm 6,5 z wysokości radiantu w chwili maksimum, przyKsiezycu — widziane() przy
  //     lm = 6,5 − 2 · oswietlenie, gdy Księżyc jest nad progiem horyzontu w chwili maksimum, inaczej jak ciemne
  //     (szacunek) }; radiant pod horyzontem → 0 (widziane),
  //   pozaZakresem — true (reszta pól null), gdy rok > 2050.
  function wTymRoku(w, terazMs, miejsce) {
    wymagaj(liczba(terazMs), 'wTymRoku', 'terazMs', terazMs, 'liczbą skończoną [ms]');
    wymagaj(obiekt(miejsce), 'wTymRoku', 'miejsce', miejsce, 'obiektem { lat, lon }');
    wymagaj(liczba(miejsce.lat) && Math.abs(miejsce.lat) <= 90, 'wTymRoku', 'lat', miejsce.lat, 'kątem −90–90°');
    wymagaj(liczba(miejsce.lon), 'wTymRoku', 'lon', miejsce.lon, 'liczbą skończoną [°]');
    var M = moonEphem('wTymRoku'), PROG = M.PROG_ZACHODU, lat = miejsce.lat, lon = miejsce.lon;
    var jd = Eph.julianDate(terazMs), rok = rokUTC(jd) - 1, o;
    for (;; rok++) {
      if (rok > ROK_EFEMERYD_MAX) {
        var pusty = { pozaZakresem: true };
        POLA_ROKU.forEach(function (k) { pusty[k] = null; });
        return pusty;
      }
      o = oknoRoku(w, rok);
      if (o.do > jd) break;
    }
    var maks = o.maks, przes = lon / 360;                         // lokalny średni czas słoneczny = UTC + przes [doby]
    var noc = new Date((maks + przes - 0.5 - 2440587.5) * 86400000), nast = new Date(noc.getTime() + 86400000);
    // południe dnia nocOd (lokalne) jako JD: początek nazwanej doby; jej koniec = południe dnia nocDo
    var p0 = Eph.julianDate(Date.UTC(noc.getUTCFullYear(), noc.getUTCMonth(), noc.getUTCDate(), 12)) - przes, p1 = p0 + 1;
    var zm = przejscieSlonca(p0, p1, lat, lon, -1), sw = zm != null ? przejscieSlonca(zm, p1, lat, lon, 1) : null;
    if (sw == null) zm = null;
    var sl = wysokoscSlonca(maks, lat, lon).alt;
    var ciemnosc = zm != null && sl < NOC_ALT && zm <= maks && maks <= sw;
    var osw = M.oswietlenie(maks), ks = M.wysokosc(maks, lat, lon), h = wysokoscRadiantu(w, maks, lat, lon).alt;
    var ksOd = zm == null ? null : (ciemnosc ? maks : zm), ksNad = ksOd == null ? null : M.wysokosc(ksOd, lat, lon).alt > PROG;
    var ciemne = widziane(w, { h: h, lm: LM_DOMYSLNY });
    return { rok: rok, maks: maks, oknoDo: o.do, minelo: maks < jd,
      nocOd: noc.getUTCDate(), nocDo: nast.getUTCDate(), miesiac: noc.getUTCMonth() + 1,
      zmierzch: zm, swit: sw, maksWCiemnosci: ciemnosc, slonceAlt: sl,
      oswietlenie: osw, ksiezycAlt: ks.alt, ksiezycOd: ksOd, ksiezycNad: ksNad,
      zachodKsiezyca: ksNad ? M.zachod(ksOd, sw, lat, lon) : null,
      naGodzine: { ciemne: ciemne, przyKsiezycu: ks.alt > PROG ? widziane(w, { h: h, lm: LM_DOMYSLNY - 2 * osw }) : ciemne },
      pozaZakresem: false };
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
  var DNI_MIESIACA = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];   // luty: 29 (dzień bez roku)
  function dzien(v) {
    var md = parsujDzien(v);
    return !!md && md.m >= 1 && md.m <= 12 && md.d >= 1 && md.d <= DNI_MIESIACA[md.m - 1];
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
  var RYTM = {                                // rezonans ruchu średniego z planetą: na `planeta` jej obiegów `cialo` obiegów
    planeta: { wym: true, ok: function (v) { return calkowita(v) && v > 0; }, opis: 'liczba całkowita > 0' },
    cialo: { wym: true, ok: function (v) { return calkowita(v) && v > 0; }, opis: 'liczba całkowita > 0' }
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
    } },
    // grupa nieobowiązkowa: rój bez znanych rezonansów jej nie ma (sceny pokazują wtedy tylko orbity i strugę)
    rezonans: { wym: false, pod: {
      planeta: { wym: true, ok: function (v) { return napis(v) && Eph.REAL_PLANETS.some(function (p) { return p.id === v; }); }, opis: 'id planety z Ephemeris.REAL_PLANETS' },
      pyl: { wym: true, pod: RYTM }, cialo: { wym: true, pod: RYTM },
      stulecia: { wym: true, ok: dodatnia, opis: 'liczba > 0 [stulecia]' },
      opoznienieLat: { wym: true, ok: dodatnia, opis: 'liczba > 0 [lata]' },
      slady: { wym: true, niepusta: true, el: {
        rok: { wym: true, ok: calkowita, opis: 'rok powrotu (liczba całkowita)' },
        wybuch: { wym: true, ok: calkowita, opis: 'rok wybuchu (liczba całkowita)' }
      } },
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
  // Lista błędów samego źródła `{ url, sila, opis }` — ta sama reguła co pole `zrodlo` wpisu roju.
  function sprawdzZrodlo(z) {
    var bledy = [];
    if (!obiekt(z)) return ['zrodlo: ma być obiektem'];
    sprawdzObiekt(z, ZRODLO, 'zrodlo', bledy);
    return bledy;
  }

  var api = {
    ROJE: ROJE, ATMOSFERA: ATMOSFERA, roj: roj, sprawdzRoj: sprawdzRoj, sprawdzZrodlo: sprawdzZrodlo,
    lamSlonca: lamSlonca, chwilaLamS: chwilaLamS, oknoRoku: oknoRoku, oknoNastepne: oknoNastepne, aktywny: aktywny,
    radiantW: radiantW, wysokoscRadiantu: wysokoscRadiantu, widziane: widziane,
    elementyDoPositionAt: elementyDoPositionAt, pozycjaCiala: pozycjaCiala,
    odlegloscOdOrbity: odlegloscOdOrbity, szerokoscStrugi: szerokoscStrugi,
    gwiazdyKatalogu: gwiazdyKatalogu, nieboHoryzontu: nieboHoryzontu, eklDoLokalnego: eklDoLokalnego, smugi: smugi, nakladka: nakladka,
    wysokoscSlonca: wysokoscSlonca, wTymRoku: wTymRoku
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZjawiskaRoje = api;
})(typeof self !== 'undefined' ? self : this);
