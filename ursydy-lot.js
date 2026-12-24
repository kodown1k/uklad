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
      3,  // obraz przed pierwszym słowem: 1,6 s wychodzi z czerni, 1,4 s stoi jasny; wstępnie, przed recenzją r2 tej ciszy nie było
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
      2,  // czas dla ręki; wstępnie, przed recenzją r2 tej ciszy nie było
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
      5   // obraz bez napisu po ostatnim słowie; wstępnie, przed recenzją r2 było 2
    ])
  ];

  var LEKTOR = { glos: 'Gawędziarka', atrybucja: [
    'Barwa uśredniona z mówców korpusu Multilingual LibriSpeech (CC BY 4.0), nagrania LibriVox.',
    'Sposób mówienia uśredniony z nagrań Wolnych Lektur (wolnelektury.pl); czytają: Izabela Budzinowska („Puk z Pukowej Górki”, CC BY-SA 4.0), Aneta Todorczuk („Król Maciuś na wyspie bezludnej”, Licence Art Libre 1.3), Katarzyna Faszczewska („Król Maciuś Pierwszy”, Licence Art Libre 1.3), Masza Bogucka („Eneida”, Licence Art Libre 1.3), Paulina Chruściel („Zwierzęta i ludzie w baśniach i legendach dawnej Północy”, CC BY-SA 4.0), Magdalena Gaweł („Nad Niemnem, tom trzeci”, Licence Art Libre 1.3)'
  ] };

  // Jedyne miejsce decyzji gustu i skali.
  var USTAWIENIA = {
    skalaPlanet: 0.064, /* planety poza Ziemią; Ziemia ma stałe K.rZ */ punktPlanetPx: 3.5, punktZiemiPx: 6, punktZiemiKolor: 0x8fc0ff, pylMaksPx: 9,   // pylMaksPx: największa średnica ziarna pyłu
    galaktyki: { noc: 0, odjazd: 0, rzeka: 0, linia: 0, 'nad-drogami': 0, najdalej: 0, bryla: 0, powrot: 0 },   // zgaszone w całym filmie (decyzja właściciela 23.12)
    pas: { noc: 0, odjazd: 0, rzeka: 0, linia: 0, 'nad-drogami': 1, najdalej: 1, bryla: 1, powrot: 0 },   // w `powrot` byłby białą kreską za Ziemią
    orbity: { noc: 1, odjazd: 1, rzeka: 1, linia: 1, 'nad-drogami': 2, najdalej: 1, bryla: 1, powrot: 1 },   // ile razy jaśniejsze drogi planet niż w Układzie na żywo („jak kręgi na wodzie”)
    zorza: 0.3, zorzaTempo: 0.4, warszawaRazy: 1.5,       // tempo zorzy i wielkość napisu „Warszawa” wobec Układu na żywo
    biolum: 0, skosPoludnie: 22, skosCel: 10,   // [°] kamera na południe od Warszawy, cel na północ; 0 i 0 = pion
    strugaPlynie: 1.8,                                    // prędkość cząstek strugi [j./s] w odległości strugaTempo.przy w „jak rzeka”; potem jej ułamki (strugaDroga); 0 = struga stoi
    strugaTempo: { przy: 12, od: 0.25, do: 2 },           // prędkość rośnie z odległością od kamery [j.]: razy odległość/przy, w granicach od–do; od = do = 1: wszędzie jednakowa
    strugaPx: 2.5, strugaKrycie: 0.95, nicPx: 2.5, nicKrycie: 0.9, nicBryla: 0.5, nicDaleko: 0.3, nicDal: [20, 80],            // nicDal: od ilu do ilu j. od kamery nić przechodzi w daleką; nicBryla: przyciszenie nici od ujęcia `bryla`, żeby nie była najjaśniejsza w kadrze; nicDaleko: jeszcze raz dla dalekiej gałęzi (bez impulsu) od `bryla/1` do `bryla/5`: oko ma iść do nici z przerwą
    kropkaStruga: 0.12, kropkaNic: 0.1,                    // przygaszenie strugi i nici od linia/7 do końca linia/8, gdy Ziemia jest kropką: inaczej punkt w nich ginie; 1 = bez przygaszenia
    slonceBrzeg: 0.78,                                    // jasność brzegu tarczy Słońca i początku poświaty; środek = 1
    slonceBlask: 0.037,                                   // zasięg poświaty Słońca w wysokościach kadru (40 px z 1080): Ziemia i planety przy Słońcu w nim toną
    brylaCien: 0.02,                                      // światło bryły, zanim padnie „Coś je zasłania”: sam brak gwiazd; 1 = bez przyciemnienia
    sierp: 29   // sierp: kąt kamery od osi cienia na końcu `bryla` [°]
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

  // Odległość punktu od łamanej [j.]: funkcja p → d. Odcinki idą blokami po BLOK z kulą opisaną; blok, którego kula leży
  // dalej niż dotychczasowe minimum, odpada w całości (poza woła to co klatkę, a odcinków jest kilka tysięcy).
  var BLOK = 40;
  function odLamanej(pts) {
    var n = pts.length - 1, bloki = [], i, j;
    for (i = 0; i < n; i += BLOK) {
      var kon = Math.min(n, i + BLOK), sr = V.mul(V.add(pts[i], pts[kon]), 0.5), r = 0;
      for (j = i; j <= kon; j++) r = Math.max(r, V.len(V.sub(pts[j], sr)));
      bloki.push({ od: i, do: kon, x: sr[0], y: sr[1], z: sr[2], r: r });
    }
    var dol = new Float64Array(bloki.length);           // dolne ograniczenie odległości do bloku
    return function (p) {
      var px = p[0], py = p[1], pz = p[2], naj = 0, best = Infinity, k;
      for (k = 0; k < bloki.length; k++) {
        var b = bloki[k], ex = px - b.x, ey = py - b.y, ez = pz - b.z;
        dol[k] = Math.sqrt(ex * ex + ey * ey + ez * ez) - b.r;
        if (dol[k] < dol[naj]) naj = k;
      }
      function blok(b) {
        for (var q = b.od; q < b.do; q++) {
          var a = pts[q], c = pts[q + 1], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
          var wx = px - a[0], wy = py - a[1], wz = pz - a[2];
          var f = Math.max(0, Math.min(1, (wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz)));
          wx -= ux * f; wy -= uy * f; wz -= uz * f;
          var d = Math.sqrt(wx * wx + wy * wy + wz * wz);
          if (d < best) best = d;
        }
      }
      blok(bloki[naj]);                                 // najpierw najbliższy blok: reszta zwykle odpada od razu
      for (k = 0; k < bloki.length; k++) if (k !== naj && dol[k] < best) blok(bloki[k]);
      return best;
    };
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
    var droga = drogaDoAphelium(orbita, R.odlegloscOdOrbity(orbita, jd).nu), d22 = ziemia(T22), k = 1;
    for (i = 1; i < PROBKI_STRUGI; i++) if (V.len(V.sub(os[i], d22)) < V.len(V.sub(os[k], d22))) k = i;
    var osKier = V.norm(V.sub(os[k + 1], os[k - 1]));   // styczna osi strugi przy Ziemi 22.12, zgodna z kierunkiem lotu
    if (V.dot(osKier, V.sub(droga.punkt(0.004), droga.punkt(0))) < 0) osKier = V.mul(osKier, -1);
    return {
      aspekt: aspekt, rZ: R_ZIEMI, rJ: R_JADRA,
      ziemia: ziemia, E: { d17: ziemia(T17), d22: ziemia(T22), d26: ziemia(T26) },
      warszawa: warszawa,
      R: R.szerokoscStrugi(r, r.kalendarz.rok) * AU / 2,
      odOsi: odLamanej(os), osKier: osKier,
      droga: droga,
      aphelium: punktOrbity(orbita, 180),
      jadro: scena(R.pozycjaCiala(r, jd)),
      radiant: [kier.x, kier.y, kier.z]
    };
  }

  /* ---------- pozy ---------- */
  var ZAPAS_POWROTU = 2.466;                            // s przed ujęciem `powrot`, o które rusza jego tor (w ciszy kończącej `bryla`)
  var DRYF = 0.03;                                      // średnia prędkość dryfu w `linia` [j./s]
  var OD_NICI = 0.75;                                   // odległość kamery od nici w `nad-drogami` i `najdalej` [j.]

  function przytnij(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function mieszanka(a, b, w) { return V.add(V.mul(a, 1 - w), V.mul(b, w)); }
  function sumaW(baza) { for (var i = 1; i < arguments.length; i += 2) baza = V.add(baza, V.mul(arguments[i + 1], arguments[i])); return baza; }
  function kat(a, b) { return Math.acos(Math.max(-1, Math.min(1, V.dot(a, b)))) / DEG; }     // kierunki jednostkowe → [°]
  // Kierunek odległy od `b` o `st` stopni w stronę `a`.
  function odchyl(b, a, st) { return Kino.slerp(b, a, Math.min(1, st / Math.max(1e-6, kat(a, b)))); }

  // Kierunek podniesiony o `st` stopni (góra = +y sceny, jak w kadrze).
  function wGore(d, st) {
    var g = V.norm(V.sub([0, 1, 0], V.mul(d, d[1])));
    return V.add(V.mul(d, Math.cos(st * DEG)), V.mul(g, Math.sin(st * DEG)));
  }

  // Kierunek ze środka Ziemi `st` stopni od Warszawy po jej południku (dodatnie = na północ).
  function naPoludniku(K, ms, st) {
    var w = K.warszawa(ms), biegun = [0, Math.cos(NACHYLENIE), Math.sin(NACHYLENIE)];
    var pn = V.norm(V.sub(biegun, V.mul(w, V.dot(biegun, w))));
    return V.add(V.mul(w, Math.cos(st * DEG)), V.mul(pn, Math.sin(st * DEG)));
  }

  // Ustawienie kamery jako kwaternion [w, x, y, z]: oś patrzenia `l` i góra kadru możliwie blisko `g`.
  function ustawienie(l, g) {
    var x = V.norm(V.cross(l, g)), y = V.cross(x, l), z = V.mul(l, -1);
    var m00 = x[0], m11 = y[1], m22 = z[2], q;
    if (m00 + m11 + m22 > 0) q = [1 + m00 + m11 + m22, y[2] - z[1], z[0] - x[2], x[1] - y[0]];
    else if (m00 > m11 && m00 > m22) q = [y[2] - z[1], 1 + m00 - m11 - m22, y[0] + x[1], z[0] + x[2]];
    else if (m11 > m22) q = [z[0] - x[2], y[0] + x[1], 1 + m11 - m00 - m22, z[1] + y[2]];
    else q = [x[1] - y[0], z[0] + x[2], z[1] + y[2], 1 + m22 - m00 - m11];
    var d = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    return q.map(function (v) { return v / d; });
  }
  function miedzyUstawieniami(a, b, w) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], zn = d < 0 ? -1 : 1, om = Math.acos(Math.min(1, d * zn));
    var ka = om < 1e-6 ? 1 - w : Math.sin((1 - w) * om) / Math.sin(om), kb = (om < 1e-6 ? w : Math.sin(w * om) / Math.sin(om)) * zn;
    return a.map(function (v, i) { return v * ka + b[i] * kb; });
  }
  function katUstawien(a, b) { return 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) / DEG; }
  function osPatrzenia(q) { return [-2 * (q[1] * q[3] + q[0] * q[2]), -2 * (q[2] * q[3] - q[0] * q[1]), -(1 - 2 * (q[1] * q[1] + q[2] * q[2]))]; }
  function goraKadru(q) { return [2 * (q[1] * q[2] - q[0] * q[3]), 1 - 2 * (q[1] * q[1] + q[3] * q[3]), 2 * (q[2] * q[3] + q[0] * q[1])]; }
  // Przechył `roll` (jak w kinoKamera w solar.js: góra = [0, 1, 0] obrócone o roll wokół osi patrzenia), który daje górę kadru `y`.
  function przechyl(l, y) {
    var g = V.sub([0, 1, 0], V.mul(l, l[1]));
    return Math.atan2(V.dot(y, V.cross(l, g)), V.dot(y, g));
  }

  // Wzrok jako ciąg zwrotów: każdy {od, do, na, gora?} przeprowadza kadr do kierunku `na` (stały wektor albo funkcja
  // (t, pozycja)) krzywą rozbieg–przelot–hamowanie i trzyma go do następnego. Obraca się cały kadr (kierunek z górą) wokół
  // jednej osi: samo prowadzenie kierunku przy górze [0, 1, 0] wiruje obrazem do 400°/s, gdy wzrok mija pion sceny.
  function ciagWzroku(start, zwroty) {
    function kadr(z, t, pos) { return ustawienie(typeof z.na === 'function' ? z.na(t, pos) : z.na, z.gora || [0, 1, 0]); }
    return function (t, pos) {
      var i = zwroty.length - 1;
      while (i >= 0 && t <= zwroty[i].od) i--;
      if (i < 0) return kadr({ na: start }, t, pos);
      var z = zwroty[i], na = kadr(z, t, pos);
      if (t >= z.do) return na;
      return miedzyUstawieniami(kadr(i ? zwroty[i - 1] : { na: start }, t, pos), na, Kino.cruise((t - z.od) / (z.do - z.od), 0.15, 0.15));
    };
  }

  // Chwile osi pod krótkimi nazwami: P = początek wersu, KO = koniec wersu, start = początek ujęcia.
  function chwile(os) {
    return {
      P: function (id) { return Os.poczatek(os, id); },
      KO: function (id) { return Os.koniec(os, id); },
      start: function (id) { return os.ujecia.filter(function (x) { return x.id === id; })[0].start; }
    };
  }

  // Skośny kadr nad nocą: kierunek kamery od środka Ziemi i cel. Ten sam w `noc` (17.12) i na końcu `powrot` (26.12).
  function kadrNocy(K, ms, ziemiaW) {
    return {
      kierKamery: naPoludniku(K, ms, -USTAWIENIA.skosPoludnie),
      cel: V.add(ziemiaW, V.mul(naPoludniku(K, ms, USTAWIENIA.skosCel), 1.02 * K.rZ))
    };
  }

  // Ujęcie `bryla` z dolotem z aphelium (`skad` = położenie kamery na końcu `najdalej/4`). Zwraca chwile dolot, przyJadrze
  // i koniec (stąd rusza powrót), pozycja(t), wzrok(t, pozycja), pozKoncowa i bok (poziomy wektor w bok od osi cienia).
  var FI_DOLOTU = 25 * DEG;                             // kąt kamery od osi cienia na starcie ujęcia: prawie cała tarcza nocna
  function budujBryle(os, K, skad) {
    var c = chwile(os), pion = K.aspekt < 1, jadro = K.jadro, E26 = K.E.d26;
    var dolot = c.KO('najdalej/4'), b1 = c.P('bryla/1'), b3 = c.P('bryla/3'), b6 = c.P('bryla/6'), koniec = c.start('powrot') - ZAPAS_POWROTU;
    // Układ jądra: oś cienia (od Słońca), w bok i w górę; kierunek od jądra = kąt fazowy fi od osi cienia i azymut az.
    var osCienia = V.norm(jadro), bok = V.norm(V.cross(osCienia, [0, 1, 0])), gora = V.cross(bok, osCienia);
    function odJadra(fi, az) {
      return V.add(V.mul(osCienia, Math.cos(fi)), V.mul(V.add(V.mul(bok, Math.cos(az)), V.mul(gora, Math.sin(az))), Math.sin(fi)));
    }
    // Koniec łuku: kąt USTAWIENIA.sierp od osi cienia (w pionie o 3° mniej, żeby bryła zmieściła się nad Słońcem).
    var fiKonca = (USTAWIENIA.sierp - (pion ? 3 : 0)) * DEG, azKonca = pion ? -Math.PI / 2 : 0, luk = (pion ? -96 : 96) * DEG;
    var odsuniecieKonca = V.mul(odJadra(fiKonca, azKonca), 0.25 / Math.cos(fiKonca)), pozKoncowa = V.add(jadro, odsuniecieKonca);
    var fiRosnie = Os.krzywa([b1, b3], [FI_DOLOTU, 100 * DEG]), fiMaleje = Os.krzywa([b3, b6, koniec], [100 * DEG, 48 * DEG, fiKonca]);
    // Azymut najpierw szybko: przy fi bliskim 100° kamera ma stać z boku, a nie nad bryłą, gdzie obraz by wirował.
    var azymut = Os.krzywa([b1, b3, b6, koniec], [azKonca - luk, azKonca - 0.47 * luk, azKonca - 0.13 * luk, azKonca].map(function (x) { return pion ? -x : x; }));
    var lnOdleglosci = Os.krzywa([b1, b3, b6, koniec], [0, Math.log(0.6), Math.log(0.36), Math.log(V.len(odsuniecieKonca))]);
    var odsuniecieDolotu = V.sub(skad, jadro), kierDolotu = V.norm(odsuniecieDolotu), kierPrzyJadrze = odJadra(FI_DOLOTU, azKonca - luk);
    function pozycja(t) {
      if (t < b1) {
        var x = Kino.cruise((t - dolot) / (b1 - dolot), 0.25);
        return V.add(jadro, V.mul(Kino.slerp(kierDolotu, kierPrzyJadrze, x), Kino.logLerp(V.len(odsuniecieDolotu), 1, x)));
      }
      return V.add(jadro, V.mul(odJadra(t < b3 ? fiRosnie(t) : fiMaleje(t), pion ? -azymut(t) : azymut(t)), Math.exp(lnOdleglosci(t))));
    }
    // Dolot: od razu kierunek, w którym jądro stanie na końcu (samo jądro uciekałoby z niego do 33°/s). Potem od jądra
    // przez środek między nim a Słońcem do Ziemi (przy Słońcu).
    var odBryly = Os.krzywa([c.KO('bryla/5'), b6, koniec],                            // [°] od jądra
      [0, 24, kat(V.norm(V.sub(jadro, pozKoncowa)), V.norm(V.sub(E26, pozKoncowa)))]);
    function wzrok(t, pos) {
      if (t < b1) return V.mul(kierPrzyJadrze, -1);
      return odchyl(V.norm(V.sub(jadro, pos)), V.norm(V.sub(E26, pos)), odBryly(t));
    }
    return { dolot: dolot, przyJadrze: b1, koniec: koniec, pozycja: pozycja, wzrok: wzrok, pozKoncowa: pozKoncowa, bok: bok };
  }

  // Ujęcie `powrot` od końca łuku przy jądrze (`bryla` = wynik budujBryle): łuk przez kierunek pośredni, żeby wejść w strugę;
  // Słońce schodzi bokiem kadru. Zwraca pozycja(t), wzrok(t, pozycja) i cel(t) = punkt, na który patrzy kamera bez odchylenia.
  function budujPowrot(os, K, bryla) {
    var c = chwile(os), pion = K.aspekt < 1, E26 = K.E.d26, rZ = K.rZ;
    var T0 = bryla.koniec, T1 = c.P('powrot/2'), T2 = c.P('powrot/4');
    var kadrKonca = kadrNocy(K, T26, E26), odZiemi = V.sub(bryla.pozKoncowa, E26);
    // Pion: chwila, w której Słońce wychodzi bokiem kadru, tuż po słowach „i mija cię z boku”. Zapas 3,23 s do T1 i dolot
    // na 2,4 j. zamiast 2,25: inaczej na krótkich osiach przelot do Ziemi przekraczałby limit tempa.
    var w1 = c.P('powrot/1'), tBok = Math.min(w1 + 0.74 * (c.KO('powrot/1') - w1), T1 - 3.23);
    var kierStartu = V.norm(odZiemi), kierPosredni = V.norm([0.749, 0.202, 0.109]);
    var lnOdleglosci = Os.krzywa([T0, T0 + (pion ? 0.887 * (tBok - T0) : 0.513 * (T1 - T0)), T1, c.KO('powrot/3'), T2, T2 + 3, os.calosc],
      [Math.log(V.len(odZiemi)), pion ? 5.94 : 5.594, pion ? 0.87 : 0.81, Math.log(0.19), Math.log(0.18), Math.log(2 * rZ), Math.log(1.75 * rZ)]);
    // Koniec łuku nie dalej niż 0,95 czasu lotu za T1: przy długich powrot/2–3 kamera ścinałaby łuk bliżej Słońca.
    var koniecLuku = Math.min(T2, T1 + 0.95 * (T1 - T0));
    function pozycja(t) {
      var s = Kino.cruise((t - T0) / (1.05 * (koniecLuku - T0)), 0.092, 0.08);
      var kier = Kino.slerp(Kino.slerp(kierStartu, kierPosredni, s), Kino.slerp(kierPosredni, kadrKonca.kierKamery, s), s);
      return V.add(E26, V.mul(kier, Math.exp(lnOdleglosci(t))));
    }
    // Odchylenie wzroku od Ziemi, które trzyma Słońce z boku i wyprowadza je boczną krawędzią kadru: oś i kąt [rad] w chwili t.
    // Poziom: cała tarcza Słońca zostaje pod górnym pasem 2,39:1, dopóki nie wyjdzie prawą krawędzią. Pion: Słońce zostaje nad
    // napisem (środek najniżej na 0,76 wysokości okna), więc odchylenie narasta wolno, a w chwili `tBok` dostaje drugi, szybki
    // składnik. Liczby pionu z przeszukania na osiach testu.
    var osPozioma = V.norm(V.cross(kierStartu, bryla.bok)), obrotOsi = pion ? -1.42 : 0.79;
    var osOdchylenia = V.add(V.mul(osPozioma, Math.cos(obrotOsi)), V.mul(V.norm(V.cross(kierStartu, osPozioma)), Math.sin(obrotOsi)));
    function odchylenie(t) {
      var x = (t - T0) / (T1 - T0);
      if (!pion) return -0.65 * Kino.smooth(x / 0.736) * (1 - Kino.smooth((x - 0.736) / 0.262));
      return (-0.282 * Kino.cruise((t - T0) / (tBok - T0 + 0.97), 0.06, 0.045) - 0.22 * Kino.smooth((t - tBok + 0.513) / 0.945)) *
        (1 - Kino.smooth((x - 0.74) / 0.26));
    }
    function cel(t) { return mieszanka(E26, kadrKonca.cel, Kino.smooth((t - T2) / 4.5)); }
    function wzrok(t, pos) { return Kino.rotate(V.norm(V.sub(cel(t), pos)), osOdchylenia, odchylenie(t)); }
    return { pozycja: pozycja, wzrok: wzrok, cel: cel };
  }

  // Cały tor jednej osi i jednych proporcji: { pozycja(t), wzrok(t, pozycja), cel(t, pozycja) = odległość celu }.
  function zbuduj(os, K) {
    var pion = K.aspekt < 1, E17 = K.E.d17, E22 = K.E.d22, E26 = K.E.d26, jadro = K.jadro, rZ = K.rZ;
    var c = chwile(os), P = c.P, KO = c.KO, start = c.start;

    /* noc, odjazd, rzeka: odległość od Ziemi w logarytmie, kierunek po łuku */
    // Układ przy Ziemi 22.12: wzdłuż strugi (zgodnie z lotem), ku nici (najbliższy punkt orbity komety), w bok od obu.
    var wzdluzStrugi = K.osKier, kuNici = V.norm(V.sub(K.droga.punkt(0), E22)), wBokOdStrugi = V.norm(V.cross(wzdluzStrugi, kuNici));
    var noc = kadrNocy(K, T17, E17), kierPostoju = V.norm(sumaW([0, 0, 0], -1, wzdluzStrugi, 0.45, kuNici));
    var pozPostoju = sumaW(E22, 2.1, kierPostoju), odZiemi17 = V.sub(pozPostoju, E17), kierOdZiemi17 = V.norm(odZiemi17);
    var lnOdleglosci = Os.krzywa([0, start('odjazd'), P('odjazd/5'), P('odjazd/8')], [Math.log(1.75 * rZ), Math.log(2 * rZ), Math.log(1.1), Math.log(V.len(odZiemi17))]);
    function pozNoc(t) {
      var s = Kino.cruise((t - P('odjazd/1')) / (P('odjazd/8') - P('odjazd/1')), 0.3);
      return V.add(E17, V.mul(Kino.slerp(noc.kierKamery, kierOdZiemi17, s), Math.exp(lnOdleglosci(t))));
    }
    function pozRzeka(t) {
      return sumaW(E22, Kino.logLerp(2.1, 1.3, Kino.cruise((t - P('rzeka/3')) / (P('rzeka/6') - P('rzeka/3')), 0.2)), kierPostoju);
    }

    /* linia: postój w pyle, potem zejście na drogę komety */
    var postojWPyle = pion ? sumaW(E22, 1.4, kuNici, -1.2, wBokOdStrugi, -9, wzdluzStrugi) : sumaW(E22, 1.4, kuNici, -1.5, wBokOdStrugi, -5.5, wzdluzStrugi);
    // Przez linia/2–6 kamera nie stoi, tylko powoli dryfuje wzdłuż strugi: ziarna przy niej się przesuwają.
    var dryfOd = P('linia/2') - 1, dryfDo = KO('linia/6');
    function dryfWPyle(t) { return V.mul(wzdluzStrugi, DRYF * (dryfDo - dryfOd) * Kino.cruise((t - dryfOd) / (dryfDo - dryfOd), 0.08)); }
    var wzrokWPyle = V.norm(V.sub(sumaW(E22, 2.1, kuNici), postojWPyle));
    // Postęp po drodze. W zejściu ze strugi rośnie wykładniczo (od 0,15 okna do 38 j. na starcie linia/8): kamera mija
    // Ziemię o kilka jednostek i dopiero dalej może się rozpędzić.
    var l6k = KO('linia/6'), l8p = P('linia/8'), chwileU = [l6k, l6k + 0.15 * (l8p - l6k)], wartosciU = [0, 0];
    [0.25, 0.4, 0.55, 0.7, 0.85].forEach(function (x) {
      chwileU.push(l6k + x * (l8p - l6k));
      wartosciU.push(0.06 * Math.expm1(5 * (x - 0.15) / 0.85) / Math.expm1(5));
    });
    var postepDrogi = Os.krzywa(chwileU.concat([l8p, KO('linia/8'), P('nad-drogami/4'), P('najdalej/1'), P('najdalej/2'), P('najdalej/4')]),
      wartosciU.concat([0.06, 0.33, 0.62, 0.86, 0.985, 1]));
    function styczna(x) { return V.norm(V.sub(K.droga.punkt(x + 0.004), K.droga.punkt(x - 0.004))); }
    // Obok nici, po stronie odwrotnej do Słońca: nić zostaje między kamerą a Słońcem.
    function obokNici(x) {
      var p = K.droga.punkt(x), T = styczna(x);
      return V.add(p, V.mul(V.norm(V.sub(p, V.mul(T, V.dot(p, T)))), OD_NICI));
    }
    // Odsunięcie od nici gaśnie osobno wzdłuż strugi i w poprzek niej: najpierw kamera wyrównuje do nici, brzeg
    // strugi przecina w pierwszej połowie linia/7.
    var odejscie = V.sub(V.add(postojWPyle, dryfWPyle(dryfDo)), obokNici(0)), wzdluz = V.mul(wzdluzStrugi, V.dot(odejscie, wzdluzStrugi)), wPoprzek = V.sub(odejscie, wzdluz);
    function pozDroga(t) {
      var x = (t - l6k) / (l8p - l6k);
      return sumaW(obokNici(postepDrogi(t)), 1 - Kino.smooth(x / 0.7), wzdluz, 1 - Kino.smooth(x / 0.8), wPoprzek);
    }
    var tL = KO('rzeka/7'), pozPrzedLinia = pozRzeka(tL);
    function pozLinia(t) { return V.add(mieszanka(pozPrzedLinia, postojWPyle, Kino.cruise((t - tL) / (P('linia/2') - tL), 0.3)), dryfWPyle(t)); }

    var bryla = budujBryle(os, K, obokNici(1)), powrot = budujPowrot(os, K, bryla);
    var tB = bryla.dolot, b1 = bryla.przyJadrze, T0 = bryla.koniec;

    function pozycja(t) {
      if (t < P('rzeka/3')) return pozNoc(t);
      if (t < tL) return pozRzeka(t);
      if (t < l6k) return pozLinia(t);
      if (t < tB) return pozDroga(t);
      return t < T0 ? bryla.pozycja(t) : powrot.pozycja(t);
    }

    /* wzrok od Ziemi do aphelium */
    function doSlonca(t) { return V.norm(V.mul(pozycja(t), -1)); }
    function doZiemi22(t) { return V.norm(V.sub(E22, pozycja(t))); }
    // Kierunek `st` stopni od lotu w płaszczyźnie styczna–Słońce, w chwili t.
    function odLotu(t, st) {
      var T = styczna(postepDrogi(t)), s = doSlonca(t), n = V.norm(V.sub(s, V.mul(T, V.dot(s, T))));
      return V.add(V.mul(T, Math.cos(st * DEG)), V.mul(n, Math.sin(st * DEG)));
    }
    // Cel przechodzi z punktu na północ od Warszawy w środek Ziemi, gdy krawędź zamyka się w kulę.
    function celNocy(t) { return mieszanka(noc.cel, E17, Kino.smooth((t - P('odjazd/1')) / (P('odjazd/3') - P('odjazd/1')))); }
    var l8k = KO('linia/8'), n2 = (P('nad-drogami/2') + KO('nad-drogami/2')) / 2, n3 = P('nad-drogami/3') + 5.6, s1 = P('najdalej/1') + 1, s4 = P('najdalej/4');
    var LZ = Kino.slerp(Kino.slerp(doZiemi22(P('linia/8')), doZiemi22(l8k), 0.5), doSlonca(l8k), 0.1);
    var LD = odLotu(n3, 138), LJ = odchyl(doSlonca(s1), LD, 2), LK = wGore(doSlonca(s4), 2);
    // „jak rzeka”: wzrok skosem do osi strugi. Struga wygina się ku Słońcu, więc patrząc na tamtą stronę widać, jak bliskie cząstki
    // płyną w jedną stronę kadru, a dalekie w drugą. Poziom patrzy więc po stronie nici (25° od osi): cały nurt idzie w dół
    // kadru. Wąski kadr pionowy zostaje po stronie Słońca (30°): widzi sam skraj roju i ten płynie w jedną stronę.
    var skos = pion ? V.norm(sumaW([0, 0, 0], Math.cos(30 * DEG), wzdluzStrugi, -Math.sin(30 * DEG), kuNici)) :
      V.norm(sumaW([0, 0, 0], Math.cos(25 * DEG), wzdluzStrugi, Math.sin(25 * DEG) * Math.cos(30 * DEG), kuNici, -Math.sin(25 * DEG) * Math.sin(30 * DEG), wBokOdStrugi));
    // Zwrot ku Ziemi zostawianej z tyłu. Poziom: jeden kierunek na całe linia/8, Ziemia przechodzi przez środek kadru.
    // Pion: kadr jest na to za wąski, więc wzrok idzie za Ziemią między dwoma kierunkami (12,7° w bok od niej), z Ziemią
    // 12° pod środkiem kadru (niżej wchodziłaby pod napis); dłuższa droga, więc zwrot rusza już w połowie linia/4.
    var l7 = P('linia/7'), l7k = KO('linia/7'), z7 = doZiemi22(l7k), z8 = doZiemi22(l8k);
    var zwrotZ = pion ? [{ od: l6k, do: l7k + 0.25, na: wGore(odchyl(z7, z8, 12.7), 12) }, { od: l7k + 0.25, do: l8k, na: wGore(odchyl(z8, z7, 12.7), 12) }] :
      [{ od: l7, do: l8p, na: LZ }];
    // Przystanek zwrotu 43° przed kierunkiem wstecz (poziom: na starcie linia/7, pion: na końcu linia/6): ostatnia
    // drobina ucieka za krawędź kadru, a wzrok wraca na pył dopiero z Ziemią-kropką.
    var wstecz = V.mul(styczna(postepDrogi(l7)), -1), qZ1 = ustawienie(zwrotZ[0].na, [0, 1, 0]), qB, w7 = 1;
    do { w7 -= 0.01; qB = miedzyUstawieniami(ustawienie(wzrokWPyle, [0, 1, 0]), qZ1, w7); } while (w7 > 0 && kat(osPatrzenia(qB), wstecz) < 43);
    zwrotZ.unshift({ od: pion ? (P('linia/4') + KO('linia/4')) / 2 : P('linia/5'), do: pion ? l6k : l7, na: osPatrzenia(qB), gora: goraKadru(qB) });
    // Radiant stoi 19° od pionu sceny, więc góra kadru jest tam dowolna: ta, przy której oba zwroty (od Ziemi i do linii)
    // najmniej kręcą obrazem.
    var PZ = pozRzeka(P('rzeka/6')), qZ = ustawienie(V.norm(V.sub(E22, PZ)), [0, 1, 0]), qL = ustawienie(wzrokWPyle, [0, 1, 0]);
    var bokR = V.norm(V.cross(K.radiant, [0, 1, 0])), goraRadiantu, koszt = Infinity;
    for (var ps = 0; ps < 360; ps += 5) {
      var gR = Kino.rotate(bokR, K.radiant, ps * DEG), qR = ustawienie(K.radiant, gR);
      var ile = Math.max(katUstawien(qZ, qR) / (KO('rzeka/6') - KO('rzeka/5')), katUstawien(qR, qL) / (P('linia/2') - tL));
      if (ile < koszt) { koszt = ile; goraRadiantu = gR; }
    }
    var patrz = ciagWzroku(function (t, pos) { return V.norm(V.sub(celNocy(t), pos)); }, [
      { od: KO('odjazd/7'), do: P('odjazd/8'), na: skos },
      { od: KO('odjazd/8'), do: KO('odjazd/9'), na: function (t, pos) { return V.norm(V.sub(K.ziemia(zegarMs(os, t)), pos)); } },
      { od: KO('rzeka/5'), do: KO('rzeka/6'), na: K.radiant, gora: goraRadiantu },
      { od: tL, do: P('linia/2'), na: wzrokWPyle }
    ].concat(zwrotZ, [
      { od: l8k, do: n2, na: odLotu(KO('nad-drogami/2'), 50), gora: styczna(postepDrogi(KO('nad-drogami/2'))) },
      // rusza już w zdaniu o nici: Słońce ma stać nad napisem, zanim padnie „jedna w drugiej, jak kręgi na wodzie”
      { od: KO('nad-drogami/2') - 2.6, do: n3, na: LD, gora: styczna(postepDrogi(n3)) },
      { od: n3, do: s1, na: LJ, gora: styczna(postepDrogi(n3)) },
      { od: s1, do: s4, na: LK },
      { od: tB, do: b1, na: bryla.wzrok }
    ]));

    // Odległość celu: do ciała, wobec którego widać ruch (Ziemia, potem jądro, potem znowu Ziemia).
    function odlCelu(t, pos) {
      if (t < P('odjazd/3')) return V.len(V.sub(celNocy(t), pos));
      if (t < P('rzeka/3')) return V.len(V.sub(K.ziemia(zegarMs(os, t)), pos));
      if (t < tB) {                                     // od linia/7 cel co najmniej 60 j. przed kamerą
        var dE = V.len(V.sub(E22, pos)), w = Kino.smooth((t - P('linia/5')) / (l6k - P('linia/5')));
        return w > 0 ? Kino.logLerp(dE, Math.max(60, dE), w) : dE;
      }
      var doJ = V.len(V.sub(jadro, pos));
      if (t < b1) return Kino.logLerp(V.len(V.sub(E22, pos)), doJ, Kino.smooth((t - tB) / (b1 - tB)));
      if (t < T0) return Kino.logLerp(doJ, V.len(V.sub(E26, pos)), Kino.smooth((t - KO('bryla/5')) / (T0 - KO('bryla/5'))));
      return V.len(V.sub(powrot.cel(t), pos));
    }
    return {
      pozycja: pozycja, cel: odlCelu,
      wzrok: function (t, pos) {
        if (t >= T0) return { kier: powrot.wzrok(t, pos), roll: 0 };
        var q = patrz(t, pos), l = osPatrzenia(q);
        return { kier: l, roll: przechyl(l, goraKadru(q)) };
      }
    };
  }

  // Tor liczy się raz na parę (oś, kotwice); poza i stan pytają o niego co klatkę.
  var TORY = new WeakMap();
  function tor(os, K) {
    var dlaOsi = TORY.get(os);
    if (!dlaOsi) TORY.set(os, dlaOsi = new WeakMap());
    var x = dlaOsi.get(K);
    if (!x) dlaOsi.set(K, x = zbuduj(os, K));
    return x;
  }

  // Pionowe pole widzenia: 48° od 16:9 wzwyż, 60° od kwadratu do telefonu w pionie, pomiędzy liniowo.
  function pole(aspekt) { return 48 + 12 * przytnij((16 / 9 - aspekt) / (16 / 9 - 1)); }

  function poza(os, t, K) {
    t = Math.max(0, Math.min(os.calosc, t));
    var x = tor(os, K), pos = x.pozycja(t), l = x.wzrok(t, pos);
    return { pos: pos, target: V.add(pos, V.mul(l.kier, x.cel(t, pos))), roll: l.roll, fov: pole(K.aspekt) };
  }

  /* ---------- pył przy kamerze ---------- */
  var PYL = { n: 1400, bok: 1.2, ziarno: 7 };            // liczba ziaren, bok sześcianu [j.], ziarno losowania
  var BRZEG_PYLU = 0.2, BLISKO_PYLU = 0.01;             // pas zaniku przy ściance (ułamek pół boku) i przy kamerze [j.]

  // Ziarna stoją w świecie (siatka o okresie `bok`), a sześcian o tym boku jedzie z kamerą `pos`. `ziarna` = 3n liczb
  // z [0, 1); `wyjscie` = 4n: położenie względem kamery i krycie. Krycie schodzi do 0 przy ściance, na której ziarno
  // przeskakuje na drugą stronę, i tuż przy kamerze. `srodek` = środek sześcianu, gdy kamera zostawia pył za sobą.
  function pylWokol(pos, bok, ziarna, wyjscie, srodek) {
    var n = ziarna.length / 3, h = bok / 2;
    srodek = srodek || pos;
    for (var i = 0; i < n; i++) {
      var m = 0, kw = 0;
      for (var k = 0; k < 3; k++) {
        var x = (ziarna[3 * i + k] * bok - srodek[k] + h) % bok;
        x += x < 0 ? h : -h;
        m = Math.max(m, Math.abs(x) / h);
        x += srodek[k] - pos[k];
        wyjscie[4 * i + k] = x;
        kw += x * x;
      }
      wyjscie[4 * i + 3] = przytnij((1 - m) / BRZEG_PYLU) * Kino.smooth((Math.sqrt(kw) - BLISKO_PYLU) / BLISKO_PYLU);
    }
    return wyjscie;
  }

  // Udział ziaren pyłu 0–1, zgodnie ze zdaniami: jedno na `odjazd/5`, na `/6` po jednym aż do KILKA, wszystkie na końcu `/7`.
  // W `/7` w logarytmie, żeby liczba rosła „w oczach”, a nie dopiero pod koniec.
  var KILKA = 6;
  function pylUdzial(os, t, K) {
    var od6 = Os.poczatek(os, 'odjazd/6'), od7 = Os.poczatek(os, 'odjazd/7'), do7 = Os.koniec(os, 'odjazd/7');
    if (t > Os.koniec(os, 'linia/6')) return Math.exp(Math.log(OSTATNIE / PYL.n) * wchodzi(t, Os.koniec(os, 'linia/6'), chwilaWyjscia(os, K, 1)) * (1 - wchodzi(t, Os.poczatek(os, 'linia/8'), Os.koniec(os, 'linia/8'))));
    return przytnij((1 + (KILKA - 1) * przytnij((t - od6) / (od7 - od6))) * Math.exp(Math.log(PYL.n / KILKA) * wchodzi(t, od7, do7)) / PYL.n);
  }
  // Te same ziarna w kolejności, w jakiej mają się pojawiać: najpierw to, które najdłużej stoi w kadrze (z boku, przed
  // kamerą) w `odjazd/5`, potem KILKA − 1 takich, które widać w dwie sekundy po ich kolei w `/6`, reszta jak była.
  // Zwraca nową tablicę.
  function pylKolejnosc(os, K, ziarna) {
    var n = ziarna.length / 3, w = new Float32Array(4 * n), pierwsze = [], out = new Float32Array(3 * n), i, k = 0;
    function widoczne(t) {                              // dla każdego ziarna zapas do brzegu pola (0 = nie widać)
      var p = poza(os, t, K), l = V.norm(V.sub(p.target, p.pos)), x = V.norm(V.cross(l, Kino.rotate([0, 1, 0], l, p.roll))), y = V.cross(x, l);
      var th = Math.tan(p.fov * DEG / 2), z = [];
      pylWokol(p.pos, PYL.bok, ziarna, w);
      for (i = 0; i < n; i++) {
        var d = [w[4 * i], w[4 * i + 1], w[4 * i + 2]], g = V.dot(d, l), px = Math.abs(V.dot(d, x)) / g / th / K.aspekt, py = Math.abs(V.dot(d, y)) / g / th;
        z.push(g > 0.1 && w[4 * i + 3] > 0.5 && px > 0.2 ? Math.max(0, Math.min(0.85 - px, 0.5 - py)) : 0);
      }
      return z;
    }
    function wybierz(od, doT) {                         // najwięcej z 12 chwil w polu, a przy remisie większy zapas
      var suma = new Float64Array(n), naj = -1;
      for (var j = 0; j < 12; j++) widoczne(od + (doT - od) * j / 11).forEach(function (z, i) { if (z > 0) suma[i] += 1 + z / 12; });
      for (i = 0; i < n; i++) if (pierwsze.indexOf(i) < 0 && (naj < 0 || suma[i] > suma[naj])) naj = i;
      pierwsze.push(naj);
    }
    var od6 = Os.poczatek(os, 'odjazd/6'), krok = (Os.poczatek(os, 'odjazd/7') - od6) / (KILKA - 1);
    wybierz(Os.poczatek(os, 'odjazd/5'), Os.koniec(os, 'odjazd/5'));
    for (var nr = 1; nr < KILKA; nr++) wybierz(od6 + (nr - 0.5) * krok, od6 + (nr - 0.5) * krok + 2);
    function wpisz(i) { for (var c = 0; c < 3; c++) out[3 * k + c] = ziarna[3 * i + c]; k++; }
    pierwsze.forEach(wpisz);
    for (i = 0; i < n; i++) if (pierwsze.indexOf(i) < 0) wpisz(i);
    return out;
  }

  // Wyjście ze strugi („Ostatnia drobina zostaje za twoimi plecami”): pył nie blednie w miejscu. Od końca linia/6 rzednie do
  // OSTATNIE ziaren, w pierwszej z chwil WYJSCIE wersu linia/7 sześcian staje w świecie, a kamera odlatuje: ziarna uciekają za krawędź kadru.
  // Gasną dopiero od drugiej, zanim wzrok odwróci się do Ziemi i wróciłby na nie. W szerokim kadrze krawędź jest dalej od osi
  // patrzenia, więc obie chwile są wcześniej (między 16:9 a 2,37:1 liniowo).
  var OSTATNIE = 100, WYJSCIE = [0.36, 0.5], WYJSCIE_SZEROKIE = [0.15, 0.4];
  function chwilaWyjscia(os, K, nr) {
    var a = Os.poczatek(os, 'linia/7'), s = przytnij((K.aspekt - 16 / 9) / (2560 / 1080 - 16 / 9));
    return a + (WYJSCIE[nr] + s * (WYJSCIE_SZEROKIE[nr] - WYJSCIE[nr])) * (Os.koniec(os, 'linia/7') - a);
  }
  // Środek sześcianu pyłu w chwili t.
  function pylSrodek(os, t, K) {
    var t0 = chwilaWyjscia(os, K, 0);
    return tor(os, K).pozycja(t > t0 && t < Os.koniec(os, 'linia/8') ? t0 : Math.max(0, Math.min(os.calosc, t)));
  }

  // Droga cząstek strugi wzdłuż jej osi [j.] od początku filmu: całka z prędkości, liniowej między chwilami. Rusza w ciszy przed
  // „Pył ciągnie się (…) jak rzeka”, w „nie ruszaj się” ledwie dryfuje, potem płynie wolniej i staje z końcem `rzeka/5`.
  function strugaDroga(os, t) {
    function P(id) { return Os.poczatek(os, id); }
    function KO(id) { return Os.koniec(os, id); }
    var w = [[P('odjazd/8') - 1.5, 0], [P('odjazd/8'), 1], [KO('odjazd/9') - 1, 1], [P('rzeka/1') + 0.5, 0.03], [KO('rzeka/1'), 0.03],
      [P('rzeka/2') + 2.5, 0.5], [P('rzeka/5'), 0.5], [KO('rzeka/5'), 0]], suma = 0;
    for (var i = 1; i < w.length && t > w[i - 1][0]; i++) {
      var a = w[i - 1], b = w[i], x = Math.min(1, (t - a[0]) / (b[0] - a[0]));
      suma += (b[0] - a[0]) * x * (a[1] + (b[1] - a[1]) * x / 2);
    }
    return USTAWIENIA.strugaPlynie * suma;
  }

  /* ---------- stan ---------- */
  var PRZEJSCIE = 0.8;                                  // s miękkiego przejścia krycia
  var ETYKIETA_OD = 0.3, ETYKIETA_DO = 0.6;             // [j.] od środka Ziemi: napis „Warszawa” pełny / zgaszony

  function wchodzi(t, od, doT) { return Kino.smooth((t - od) / (doT - od)); }
  // Wartość z USTAWIEŃ dla ujęcia, z przejściem na początku ujęcia.
  function zUstawien(os, t, wartosci) {
    var x = Os.lokalizuj(os, t), teraz = wartosci[x.id];
    if (!x.i) return teraz;
    var bylo = wartosci[os.ujecia[x.i - 1].id];
    return bylo + (teraz - bylo) * Kino.smooth(x.local / PRZEJSCIE);
  }

  // Pył przy kamerze: pełny od 0,9 promienia strugi w głąb i do 2 j./s, zero poza strugą i od 3,5 j./s.
  function pylChwili(os, x, K, t) {
    var h = 1 / 120, od = Math.max(0, t - h), po = Math.min(os.calosc, t + h);
    var v = V.len(V.sub(x.pozycja(po), x.pozycja(od))) / (po - od);
    if (v >= 3.5) return 0;
    return Kino.smooth((K.R - K.odOsi(x.pozycja(t))) / (0.1 * K.R)) * (1 - Kino.smooth((v - 2) / 1.5));
  }
  // Średnia z okna długości przejścia, prawie całego przed kamerą: sam wzór gaśnie w wyjściu ze strugi w 0,3 s, a średnia
  // nie może szybciej niż w 0,8 s. Okno sięga naprzód, żeby w powrocie pył był pełny już na słowach „Obok ciebie wisi drobina”.
  // W wyjściu ze strugi (linia/6–8) obowiązuje pylSrodek, a nie prędkość.
  function pylKamery(os, x, K, t) {
    if (t > Os.koniec(os, 'linia/6') - PRZEJSCIE && t < Os.koniec(os, 'linia/8')) return 1 - wchodzi(t, chwilaWyjscia(os, K, 1), chwilaWyjscia(os, K, 1) + PRZEJSCIE);
    var N = 10, suma = 0;
    for (var i = 0; i < N; i++) suma += pylChwili(os, x, K, Math.max(0, Math.min(os.calosc, t + PRZEJSCIE * ((i + 0.5) / N - 0.1))));
    return suma / N;
  }

  // Krycia 0–1 obiektów sceny w chwili t; `orbity` = mnożnik krycia dróg planet, może być większy od 1.
  function stan(os, t, K) {
    t = Math.max(0, Math.min(os.calosc, t));
    function P(id) { return Os.poczatek(os, id); }
    function KO(id) { return Os.koniec(os, id); }
    function start(id) { return os.ujecia.filter(function (u) { return u.id === id; })[0].start; }
    var x = tor(os, K), pos = x.pozycja(t), d = K.odOsi(pos);
    var ms = zegarMs(os, t), rel = V.sub(pos, K.ziemia(ms)), r = V.len(rel);
    var nadHoryzontem = V.dot(K.warszawa(ms), rel) / r - K.rZ / r;      // > 0: kamera widzi miasto
    var l7 = P('linia/7'), l8 = P('linia/8'), l8k = KO('linia/8'), przedPowrotem = 1 - wchodzi(t, KO('powrot/1'), P('powrot/2'));
    var kropka = wchodzi(t, l7 - PRZEJSCIE, l7) * (1 - wchodzi(t, (l8 + l8k) / 2, l8k - 0.3));   // gaśnie, zanim skończy się „Potem nie ma kropki”
    // Struga i nić przygaszone, dopóki trwa wers: „Potem nie ma kropki” nie może ich zapalać. Wracają w ciszy po nim.
    var gasi = wchodzi(t, l7 - PRZEJSCIE, l7) * (1 - wchodzi(t, l8k, l8k + 2 * PRZEJSCIE));
    var radiant = wchodzi(t, P('rzeka/6'), P('rzeka/6') + PRZEJSCIE) * (1 - wchodzi(t, start('linia'), start('linia') + PRZEJSCIE));
    return {
      warszawa: Kino.smooth(nadHoryzontem / 0.05) * (1 - Kino.smooth(Math.log(r / ETYKIETA_OD) / Math.log(ETYKIETA_DO / ETYKIETA_OD))),
      // Nad miastami pyłu nie ma: pierwsze ziarno staje na „Obok ciebie wisi drobina”, a „Ziemia wychodzi z pyłu” go zabiera.
      pyl: pylKamery(os, x, K, t) * wchodzi(t, P('odjazd/5') - PRZEJSCIE, P('odjazd/5')) * (1 - wchodzi(t, P('powrot/5'), KO('powrot/5'))),
      pylIle: pylUdzial(os, t, K),
      struga: (1 - 0.94 * Kino.smooth(Math.log(d / 10) / Math.log(6))) * (1 - (1 - USTAWIENIA.kropkaStruga) * gasi),
      orbitaKomety: wchodzi(t, start('linia'), start('linia') + PRZEJSCIE) * przedPowrotem * (1 - (1 - USTAWIENIA.kropkaNic) * gasi) * (1 - (1 - USTAWIENIA.nicBryla) * wchodzi(t, start('bryla'), start('bryla') + PRZEJSCIE)),
      nicDaleko: 1 - (1 - USTAWIENIA.nicDaleko) * wchodzi(t, start('bryla') - PRZEJSCIE, start('bryla')) * (1 - wchodzi(t, KO('bryla/5'), P('bryla/6'))),
      niedzwiedzica: radiant,
      promien: radiant,
      orbitaZiemi: wchodzi(t, start('nad-drogami'), start('nad-drogami') + PRZEJSCIE) * przedPowrotem,
      bryla: wchodzi(t, P('najdalej/4'), P('najdalej/4') + PRZEJSCIE),
      brylaSwiatlo: USTAWIENIA.brylaCien + (1 - USTAWIENIA.brylaCien) * wchodzi(t, P('bryla/2'), P('bryla/3')),
      kropka: kropka,
      punkty: wchodzi(t, l7 - PRZEJSCIE, l7) * (1 - wchodzi(t, start('powrot'), start('powrot') + PRZEJSCIE)),
      galaktyki: zUstawien(os, t, USTAWIENIA.galaktyki),
      pas: zUstawien(os, t, USTAWIENIA.pas),
      orbity: zUstawien(os, t, USTAWIENIA.orbity)
    };
  }

  var api = {
    poza: poza, stan: stan,
    UJECIA: UJECIA, LEKTOR: LEKTOR, USTAWIENIA: USTAWIENIA, WARSZAWA: WARSZAWA, PYL: PYL, pylWokol: pylWokol, pylSrodek: pylSrodek, pylKolejnosc: pylKolejnosc,
    strugaDroga: strugaDroga, wszystkieWersy: wszystkieWersy, zegarMs: zegarMs, kotwice: kotwice
  };
  if (wezel) module.exports = api;
  else root.UrsydyLot = api;
})(typeof window !== 'undefined' ? window : this);
