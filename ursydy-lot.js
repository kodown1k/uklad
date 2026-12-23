/* ============================================================
   ursydy-lot.js — film „Ursydy: lot przez żywy Układ”: wersy ze scenariusza
   (docs/superpowers/zrodla/ursydy-lot-scenariusz.md), zegar filmu, kotwice trasy i jedno miejsce ustawień.
   Znaczniki tempa ze scenariusza nie mają obsługi w torze nagrań; zwolnienie niosą cisze.
   Wektory to tablice [x, y, z] w układzie sceny (y w górę), j. = jednostka sceny (1 AU = 46 j.).
   Czysta matematyka, bez DOM/THREE/Web Audio. Dual-export IIFE (jak film-os.js).
   ZjawiskaRoje brany dopiero przy wywołaniu: awaria zjawiska/roje.js nie może wywrócić wczytania strony.
   ============================================================ */
(function (root) {
  'use strict';

  var wezel = typeof module !== 'undefined' && module.exports;
  var Os = wezel ? require('./film-os.js') : root.FilmOs;
  var Kino = wezel ? require('./kino.js') : root.Kino;
  var Eph = wezel ? require('./ephemeris.js') : root.Ephemeris;
  var Sky = wezel ? require('./sky-math.js') : root.SkyMath;
  function roje() { return wezel ? require('./zjawiska/roje.js') : root.ZjawiskaRoje; }
  var V = Kino._v;

  /* ---------- wersy ---------- */
  // Partytura: napis, [napis, wymowa] (lektor czyta wymowę) albo liczba (sekundy ciszy).
  function ujecie(id, rozdzial, partytura) {
    var n = 0;
    return { id: id, rozdzial: rozdzial, minRuch: 0, partytura: partytura.map(function (el) {
      if (typeof el === 'number') return { cisza: el };
      var w = { wers: id + '/' + (++n) };
      if (typeof el === 'string') w.napis = el;
      else { w.napis = el[0]; w.wymowa = el[1]; }
      return w;
    }) };
  }

  var UJECIA = [
    ujecie('noc', 'Próg', [
      'Oprzyj plecy i postaw stopy na podłodze.',
      'Ta podłoga też jest gdzieś na kuli, nad którą wisisz.',
      ['Jest noc, 17 grudnia.', 'Jest noc, siedemnasty grudnia.'],
      'Światła w dole to miasta, a jedno z nich to Warszawa.',
      3,
      'Za chwilę polecisz. Reguła jest jedna: trzymaj się pyłu.',
      'Dopóki masz go wokół siebie, Ziemia jest blisko.',
      'Zejdziesz z niego, a Ziemia zniknie ci z oczu.',
      'Na końcu wrócisz tutaj, nad te same światła.',
      2
    ]),
    ujecie('odjazd', 'Rzeka', [
      'Stopy nadal stoją na podłodze, a z każdym twoim oddechem miasta w dole są mniejsze.',
      'Krawędź Ziemi zamyka się w kulę.',
      'Wyciągnij przed siebie dłoń.',
      'Cała ta kula już się za nią chowa.',
      3,
      'Obok ciebie wisi drobina.',
      'Druga jest za twoim ramieniem.',
      'Potem jest ich tyle, że nie ma czego liczyć.',
      4,
      'Pył ciągnie się w obie strony jak rzeka.',
      ['Od brzegu do brzegu ma 21 milionów kilometrów, a Ziemia dopiero w nią wchodzi.',
        'Od brzegu do brzegu ma dwadzieścia jeden milionów kilometrów, a Ziemia dopiero w nią wchodzi.']
    ]),
    ujecie('rzeka', null, [
      'Zostań tu i nie ruszaj się.',
      'Mija dzień, potem drugi. Ziemia sama przyjeżdża do ciebie, w poprzek pyłu, z każdym obrotem bliżej.',
      4,
      ['22 grudnia, 23:10. Środek rzeki.', 'Dwudziesty drugi grudnia, dziesięć po jedenastej wieczorem. Środek rzeki.'],
      'W dole ktoś zadziera głowę.',
      ['Okruch wpada w powietrze, 33 kilometry na sekundę, i nad dachem zapala się cienka kreska. Stąd jej nie widać.',
        'Okruch wpada w powietrze, trzydzieści trzy kilometry na sekundę, i nad dachem zapala się cienka kreska. Stąd jej nie widać.'],
      2,
      'Wszystkie kreski wybiegają z jednej strony nieba, od Małej Niedźwiedzicy.',
      'Tylko że tam nikogo nie ma.',
      2
    ]),
    ujecie('linia', 'Druga linia', [
      'Połóż dłonie na kolanach tak, żeby się nie stykały. Lewa jest pyłem.',
      'Prawa jest linią, która świeci po nocnej stronie Ziemi.',
      ['Między nią a Ziemią jest 14 milionów kilometrów niczego.', 'Między nią a Ziemią jest czternaście milionów kilometrów niczego.'],
      3,
      'Tamtędy chodzi kometa. Pył jest jej, a dociera tu bez niej, powoli.',
      ['Okruchy, które zaświeciły w roku 1945, zgubiła, kiedy w Polsce panował Jagiełło.',
        'Okruchy, które zaświeciły w roku tysiąc dziewięćset czterdziestym piątym, zgubiła, kiedy w Polsce panował Jagiełło.'],
      3,
      'Zejdź teraz z pyłu.',
      'Ostatnia drobina zostaje za twoimi plecami.',
      'Ziemia jest kropką. Potem nie ma kropki.',
      4
    ]),
    ujecie('nad-drogami', 'Pod prąd', [
      'Oparcie jest tam, gdzie było.',
      'Z przodu została jedna świecąca nić, a światło biegnie po niej w twoją stronę, bo lecisz pod prąd.',
      'Nić wznosi się stromo. Drogi planet leżą teraz pod twoimi stopami, jedna w drugiej, jak kręgi na wodzie.',
      3,
      'Jesteś dalej niż Jowisz.',
      4
    ]),
    ujecie('najdalej', null, [
      'Dalej niż Saturn. Słońce jest jak lampa w cudzym oknie, po drugiej stronie bardzo dużego pola.',
      'Tutaj nić zawraca. Dalej kometa nie odchodzi.',
      ['Od Słońca idzie tu prawie 7 lat i dojdzie dopiero w połowie 2028 roku.',
        'Od Słońca idzie tu prawie siedem lat i dojdzie dopiero w połowie dwa tysiące dwudziestego ósmego roku.'],
      'Jesteś tu przed nią. Miejsce jest puste.',
      5
    ]),
    ujecie('bryla', 'Bryła', [
      'Weź wolny wdech. Kawałek dalej, na tej samej nici, brakuje kilku gwiazd.',
      2,
      'Coś je zasłania. Nie świeci, nie ma warkocza i idzie ci naprzeciw.',
      3,
      ['Bryła lodu i pyłu, 4,5 kilometra od brzegu do brzegu.', 'Bryła lodu i pyłu, cztery i pół kilometra od brzegu do brzegu.'],
      'Dałoby się ją obejść w jedno popołudnie.',
      ['To ona. Nazywa się 8P/Tuttle.', 'To ona. Nazywa się osiem pe Tatl.'],
      2,
      'Teraz spójrz za nią, na Słońce.',
      'Ziemia jest tuż przy nim, w jego blasku, razem z twoją podłogą. Stąd jej nie znajdziesz.',
      3
    ]),
    ujecie('powrot', 'Powrót', [
      'Zrób długi wydech. Słońce rośnie i mija cię z boku.',
      2,
      'Obok ciebie wisi drobina.',
      'Druga jest za twoim ramieniem.',
      2,
      'Pod tobą znowu jest noc i te same miasta.',
      ['26 grudnia, Ziemia wychodzi z pyłu.', 'Dwudziesty szósty grudnia, Ziemia wychodzi z pyłu.'],
      ['Przebyła w nim 26 milionów kilometrów, a ty razem z nią, bez wstawania z miejsca.',
        'Przebyła w nim dwadzieścia sześć milionów kilometrów, a ty razem z nią, bez wstawania z miejsca.'],
      'Kreski nad dachami mają imię po Niedźwiedzicy: Ursydy.',
      'Za rok, tuż przed Wigilią, zapalą się znowu.',
      2,
      'Dłonie leżą na kolanach i się nie stykają. Otwórz lewą, tę od pyłu.',
      2
    ])
  ];

  var LEKTOR = { glos: 'Stefan', atrybucja: [
    'Sposób mówienia uśredniony z nagrań Wolnych Lektur (wolnelektury.pl); czytają: Aleksander Bauman („Trzej muszkieterowie, tom drugi”, CC BY-SA 4.0), Jacek Rozenek („Przedwiośnie”, CC BY-SA 3.0), Jan Peszek („Cierpienia młodego Wertera”, CC BY-SA 3.0), Jasiek Staszczyk („Potop, tom drugi”, Licence Art Libre 1.3), Maciej Więckowski („Próby. Księga druga”, Licence Art Libre 1.3), Radosław Krzyżowski („Dawid Copperfield, tom pierwszy”, Licence Art Libre 1.3)'
  ] };

  // Jedyne miejsce decyzji gustu i skali.
  var USTAWIENIA = {
    skalaPlanet: 0.064, /* planety poza Ziemią; Ziemia ma stałe K.rZ */ punktPlanetPx: 3.5, punktZiemiPx: 4,
    galaktyki: { noc: 0, odjazd: 0, rzeka: 0, linia: 0, 'nad-drogami': 1, najdalej: 1, bryla: 1, powrot: 0 },
    pas: { noc: 0, odjazd: 0, rzeka: 0, linia: 0, 'nad-drogami': 1, najdalej: 1, bryla: 1, powrot: 1 },
    zorza: 0.3, biolum: 0, skosPoludnie: 22, skosCel: 10,   // [°] kamera na południe od Warszawy, cel na północ; 0 i 0 = pion
    strugaPx: 2.5, strugaKrycie: 0.95, nicPx: 2.5, nicKrycie: 0.9, sierp: 29   // sierp: kąt kamery od osi cienia na końcu `bryla` [°]
  };

  function wszystkieWersy() {
    var out = [];
    UJECIA.forEach(function (u) {
      u.partytura.forEach(function (el) {
        if (el.wers === undefined) return;
        var w = { id: el.wers, tekst: el.napis };
        if (el.wymowa !== undefined) w.wymowa = el.wymowa;
        out.push(w);
      });
    });
    return out;
  }

  /* ---------- zegar ---------- */
  var T17 = Date.UTC(2026, 11, 17, 22, 10), T22 = Date.UTC(2026, 11, 22, 22, 10), T26 = Date.UTC(2026, 11, 26, 22, 10);

  function przejscie(t, od, doT, msOd, msDo, rozbieg) { return msOd + (msDo - msOd) * Kino.cruise((t - od) / (doT - od), rozbieg); }

  // Zegar sceny [ms UTC] w chwili t [s] filmu na osi `os` (FilmOs.rozpisz(UJECIA, …)).
  function zegarMs(os, t) {
    var powrot = os.ujecia.filter(function (u) { return u.id === 'powrot'; })[0].start;
    if (t < powrot) return przejscie(t, Os.poczatek(os, 'rzeka/2'), Os.poczatek(os, 'rzeka/3'), T17, T22, 0.2);
    return przejscie(t, powrot, Os.poczatek(os, 'powrot/2'), T22, T26, 0.25);
  }

  /* ---------- kotwice ---------- */
  var AU = 46, DEG = Math.PI / 180;
  var R_ZIEMI = 0.08, R_JADRA = 0.05;                  // promienie w scenie [j.]
  var WARSZAWA = { lon: 21.01, lat: 52.23 };
  var NACHYLENIE = 23.44 * DEG;                         // oś Ziemi, jak `tilt` w solar.js
  var PROBKI_DROGI = 2000, PROBKI_STRUGI = 3600;

  function scena(p) { return [p.x * AU, p.z * AU, p.y * AU]; }     // jak eclToScene
  function punktOrbity(o, nu) { return scena(Eph.orbitalToEcliptic(o.a, o.e, o.i * DEG, o.wezel * DEG, o.argPeri * DEG, nu * DEG)); }
  function planetaZiemia() { return Eph.REAL_PLANETS.filter(function (p) { return p.id === 'earth'; })[0]; }

  function ziemia(ms) { return scena(Eph.positionAt(planetaZiemia(), Eph.julianDate(ms))); }

  // Kierunek ze środka Ziemi na Warszawę: punkt jak lonlatToLocal, potem obrót Ziemi jak w `animate` (solar.js):
  // mesh.rotation.y = −subSolarLon − phiSun, grupa nachylona wokół x.
  function warszawa(ms) {
    var a = WARSZAWA.lon * DEG, b = WARSZAWA.lat * DEG;
    var x = Math.cos(b) * Math.cos(a), y = Math.sin(b), z = -Math.cos(b) * Math.sin(a);
    var doSlonca = V.mul(ziemia(ms), -1);               // Słońce w środku sceny
    var phiSun = Math.atan2(-doSlonca[1] * Math.sin(NACHYLENIE) + doSlonca[2] * Math.cos(NACHYLENIE), doSlonca[0]);
    var d = new Date(ms), utcH = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    var th = -(15 * (12 - utcH)) * DEG - phiSun;
    var x1 = x * Math.cos(th) + z * Math.sin(th), z1 = -x * Math.sin(th) + z * Math.cos(th);
    var c = Math.cos(NACHYLENIE), s = Math.sin(NACHYLENIE);
    return [x1, y * c - z1 * s, y * s + z1 * c];
  }

  // Odległość punktu od łamanej [j.].
  function odLamanej(pts, p) {
    var best = Infinity;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], ab = V.sub(pts[i], a), ap = V.sub(p, a);
      var f = Math.max(0, Math.min(1, V.dot(ap, ab) / V.dot(ab, ab)));
      var d = V.len(V.sub(ap, V.mul(ab, f)));
      if (d < best) best = d;
    }
    return best;
  }

  // Droga po orbicie `o` od anomalii nuOd w dół (przeciwnie do ruchu ciała) do aphelium; u = ułamek długości łuku.
  function drogaDoAphelium(o, nuOd) {
    var luk = ((nuOd - 180) % 360 + 360) % 360, s = [0], poprz = punktOrbity(o, nuOd), i;
    for (i = 1; i <= PROBKI_DROGI; i++) {
      var p = punktOrbity(o, nuOd - luk * i / PROBKI_DROGI);
      s.push(s[i - 1] + V.len(V.sub(p, poprz)));
      poprz = p;
    }
    var dl = s[PROBKI_DROGI];
    return { dl: dl, punkt: function (u) {
      var cel = Math.max(0, Math.min(1, u)) * dl, lo = 0, hi = PROBKI_DROGI;
      while (hi - lo > 1) { var m = (lo + hi) >> 1; if (s[m] <= cel) lo = m; else hi = m; }
      var f = (cel - s[lo]) / (s[hi] - s[lo]);
      return punktOrbity(o, nuOd - luk * (lo + f) / PROBKI_DROGI);
    } };
  }

  // Stała geometria trasy. `aspekt` = szerokość kadru przez wysokość.
  function kotwice(aspekt) {
    var R = roje(), r = R.roj('ursydy');
    var jd = Eph.julianDate(T22), orbita = r.cialo.orbita, radiant = R.radiantW(r, jd);
    var kier = Sky.raDecToSceneDir(radiant.ra, radiant.dec);
    var os = [];                                        // oś strugi: orbita strumienia jako łamana
    for (var i = 0; i <= PROBKI_STRUGI; i++) os.push(punktOrbity(r.strumien.orbita, 360 * i / PROBKI_STRUGI));
    return {
      aspekt: aspekt, rZ: R_ZIEMI, rJ: R_JADRA,
      ziemia: ziemia, E: { d17: ziemia(T17), d22: ziemia(T22), d26: ziemia(T26) },
      warszawa: warszawa,
      R: R.szerokoscStrugi(r, r.kalendarz.rok) * AU / 2,
      odOsi: function (p) { return odLamanej(os, p); },
      droga: drogaDoAphelium(orbita, R.odlegloscOdOrbity(orbita, jd).nu),
      aphelium: punktOrbity(orbita, 180),
      jadro: scena(R.pozycjaCiala(r, jd)),
      radiant: [kier.x, kier.y, kier.z]
    };
  }

  var api = {
    UJECIA: UJECIA, LEKTOR: LEKTOR, USTAWIENIA: USTAWIENIA,
    wszystkieWersy: wszystkieWersy, zegarMs: zegarMs, kotwice: kotwice
  };
  if (wezel) module.exports = api;
  else root.UrsydyLot = api;
})(typeof window !== 'undefined' ? window : this);
