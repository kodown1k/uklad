'use strict';
/* Zjawisko „Ursydy: pył komety, która tędy nie przechodzi” (ukryte do odsłonięcia: wpis rejestru `ukryte: true`).
   Narracja WYŁĄCZNIE ze zdań artykułu Bajarza (docs/superpowers/zrodla/ursydy-artykul.md, 20 grudnia 2026), cięta,
   nic dopisanego: krok o kluczu `k` bierze zdania z sekcji `{#k}` (pilnuje test wierności). Liczby w kadrze (zegar,
   mnożnik czekania, „N smug z M godzin”, smugi na godzinę) liczy kod z `ZjawiskaRoje`, nie autor podpisu.

   Jedno niebo: gwiazdy z katalogu geo/sky-data.json (`dane.niebo` → `ctx.dane.niebo`) w układzie horyzontu Warszawy
   w chwili sceny 22.12.2026 22:10 UTC (23:10 czasu polskiego, noc maksimum). Łąka północna przy pełni: Księżyc za
   plecami widza (z MoonEphem), szron jasny, cień człowieka na północ. Smuga leci w tempie 1:1 (`czas` z
   ZjawiskaRoje.smugi); przyspieszane jest tylko czekanie. Sceny budują `ZjawiskaScenyRoju` z wpisu roju.
   Przekrój atmosfery (kroki „atmosfera” i „ziarenko”): wysokości z ZjawiskaRoje.ATMOSFERA w jednej skali pionowej,
   tory równoległe do radiantu tej chwili; to samo niebo (zestaw `gwiazdy`, w nieskończoności) w moście z łąki,
   z boku przekroju i spod torów, gdzie tory zbiegają się w radiancie.
   Orbity (kroki „wstecz” … „struga”): scena `orbity` w skali 1 AU = 10 jednostek, początek układu w środku Ziemi,
   ekliptyka obrócona do nieba łąki (ZjawiskaRoje.eklDoLokalnego) — to samo niebo (zestaw `nieboOrbit`, całe, w
   nieskończoności). Szew na radiancie, w obu trybach: kierunek, FOV i kompozycja Z_FOV / Z_KOMP są wspólne dla końca
   pierwszego ujęcia „ziarenko” (ostatni kadr trybu kroków), końca jego drugiego ujęcia (makro wraca na linię wzroku
   obserwatora — ostatni kadr filmu) i całego odjazdu „wstecz”, więc gwiazdy i radiant stoją w kadrze przez most; kamera
   jedzie tyłem wzdłuż osi radiantu od ok. 450 km nad Ziemią do 10 AU, z płaszczyzną `near` z pola ujęcia `blisko`.
   Film: trzy mosty po gwiazdach na zmianach świata (łąka → atmosfera, atmosfera → orbity, orbity → łąka), poza nimi
   dojazdy; `film.wersy` każdego kroku to PROPOZYCJA skrótu do akceptacji właściciela (zawiera każdy wers z kotwicą).

   Plik dual-export: w node zwraca samą definicję (dane kroków; THREE i DOM tylko w `zestawy`/`zbuduj`); w przeglądarce
   rejestruje się w `Zjawiska`. Hak `?smoke&zjawisko=ursydy&krok=N` pokazuje deterministyczny kadr w chwili `tPogl`. */
(function (root) {
  var wNode = typeof module !== 'undefined' && module.exports;
  var L = wNode ? require('./logika.js') : root.ZjawiskaLogika;
  var Roje = wNode ? require('./roje.js') : root.ZjawiskaRoje;
  var Eph = wNode ? require('../ephemeris.js') : root.Ephemeris;
  var Sky = wNode ? require('../sky-math.js') : root.SkyMath;
  var Ksiezyc = wNode ? require('../moon-ephem.js') : root.MoonEphem;
  // sceny roju: czyste rachunki (przekrój atmosfery) w node i w przeglądarce, budowa scen tylko w przeglądarce
  var SR = wNode ? require('./sceny-roju.js') : root.ZjawiskaScenyRoju;
  function Sceny() { return root.ZjawiskaScenyRoju; }     // tylko w przeglądarce (znacznik po zjawiska/rysunek.js)
  function Rys() { return root.ZjawiskaRysunek; }

  /* =====================================================================
     Miejsce, chwila, warunki (brief zadania 9; liczby nieba z artykułu i z kalendarza w roje.js)
     ===================================================================== */
  var ROJ = 'ursydy';
  var MIEJSCE = { lat: 52.23, lon: 21.01, strefa: 'Europe/Warsaw' };          // łąka pod Warszawą
  var CHWILA = { jd: Eph.julianDate(Date.UTC(2026, 11, 22, 22, 10)), lat: MIEJSCE.lat, lon: MIEJSCE.lon };
  // zasięg gwiazdowy: niebo przy pełni (trzy gwiazdy Małego Wozu), liczenie smug przy tym Księżycu (artykuł
  // {#uproszczenia}: 0,8–1,9 kreski na godzinę), niebo idealne (definicja ZHR)
  var LM = { pelnia: 3.2, przyKsiezycu: 5.0, ciemne: 6.5 };
  var TLO = { pelnia: 1.7, ciemne: 0.45 };                                     // jasność tła nieba (kopuła łąki)
  // ziarna smug wybrane tak, żeby smuga przecinała kadr (sprawdzone na zrzutach smoke)
  var ZIARNA = { laka: 305, klamra: 1867, nakladka: 2359, ciemne: 1182, pelnia: 481, wybuch: 7 };
  var NAKLADKA = { godziny: 4, jd0: Eph.julianDate(Date.UTC(2026, 11, 22, 20, 0)) };   // od 21:00 czasu polskiego
  var ROK_WYBUCHU = 1986;
  // Mnożnik czekania kroku „Ile naprawdę” dobrany tak, żeby pod najgęstszym niebem przypadały ŚREDNIO 3 smugi na sekundę
  // obrazu. To średnia procesu Poissona, nie ograniczenie: w pojedynczej sekundzie bywa ich więcej (smuga to cienka
  // linia, nie duża jasna plama, więc nie miga całym kadrem).
  var SREDNIO_NA_SEKUNDE = 3;
  var OKNO_CZEKANIA = 3 * 3600; // ile nocy [s] przeszukać, czekając na pierwszą widoczną smugę
  var KAMERA = [0, 1.0, -4.2], CZLOWIEK = [1.6, 0, 0];   // statyw za plecami człowieka, niżej niż jego głowa
  var PATRZY = 0;               // azymut kadru łąki [°, SkyMath]: północ, w stronę radiantu nad lasem
  var ILE_START = { alt: 21, az: 356 };   // pierwszy kadr kroku „ile” — i kierunek, w którym kończy się „struga” (most)
  // Człowiek na łące = prymityw `czlowiek` z zjawiska/rysunek.js postawiony w CZLOWIEK: stoi na y = 0, czubek głowy na
  // 1,66 + 0,12 m, najdalej od osi sięgają barki (0,21 · 1,15 m). Strefa kroków łąki (kontrakt kina: kamera poza nią, także
  // w przejściach filmu, które obchodzą ją po łuku) = kula opisana na walcu wokół jego osi; test mierzy prymityw.
  var WZROST = 1.66 + 0.12, OD_OSI = 0.21 * 1.15;
  var STREFA_CZLOWIEKA = [CZLOWIEK[0], CZLOWIEK[1] + WZROST / 2, CZLOWIEK[2], Math.hypot(OD_OSI, WZROST / 2)];
  // Cel ujęć łąki leży na linii wzroku BLISKO kamery: widok kołysze kamerę oddechem o sile 0,0035 · |kamera − cel| na oś
  // (zjawiska/widok.js, ustawKamere), a łąka ma stać jak na statywie. Kierunek patrzenia i kadr zależą tylko od kierunku
  // do celu, więc odległość go nie zmienia; etykiety i plakietki na niebie mają własne kotwice (bez zmian).
  var CEL_LAKI = 10;
  function roj() { return Roje.roj(ROJ); }
  var RADIANT = Roje.wysokoscRadiantu(roj(), CHWILA.jd, CHWILA.lat, CHWILA.lon);
  // Księżyc i Słońce nad łąką w chwili sceny (tarcza Księżyca, jej faza i jasny brzeg; światło i cień łąki)
  var KS_SCENY = Ksiezyc.wysokosc(CHWILA.jd, CHWILA.lat, CHWILA.lon), SLONCE_SCENY = Roje.wysokoscSlonca(CHWILA.jd, CHWILA.lat, CHWILA.lon);
  var R_TARCZY = 226, POW_TARCZY = 3;      // tarcza tuż przed sferą gwiazd (r 228), powiększona 3× (podpis: nie w skali)
  // artykuł {#ksiezyc}: oświetlenie Księżyca w noc maksimum tych lat (liczby kadru ↔ narracja)
  var LATA_KSIEZYCA = [2026, 2027, 2028, 2029, 2030];
  // plansza „w tym roku” poza zakresem efemeryd: przykład roku 2026 (brief zadania 12), liczony z tej chwili zegara
  var PRZYKLAD_MS = Date.UTC(2026, 11, 19, 12);
  var MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  // Przekrój atmosfery (kroki „atmosfera” i „ziarenko”): obserwator w początku układu, tory wzdłuż radiantu tej chwili.
  var WAR_ATM = { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd };
  var PRZEKROJ = SR.przekrojAtmosfery(roj(), WAR_ATM);
  var KLATKI_NA_SEKUNDE = 60;   // „jednej klatki filmu, jednej sześćdziesiątej sekundy” (artykuł {#ziarenko})
  // tor ok. 32° nad radiantem: smuga 1:1 ma tam 9,4°/s (specyfikacja: 6–11°/s; bliżej radiantu smugi są wolniejsze)
  var TOR_SMUGI = 8, SMUGA_CZAS = 0.9;   // czas lotu smugi 1:1 [s]
  function smugaZiarenka() { return SR.smugaNaTorze(PRZEKROJ, TOR_SMUGI, { v: roj().kalendarz.v, czas: SMUGA_CZAS }); }

  /* =====================================================================
     Rachunki kroków (czyste: bez THREE)
     ===================================================================== */
  function wPrzod(alt, az, d) { var v = Sky.horizonToLocal(alt, az); return [KAMERA[0] + v.x * d, KAMERA[1] + v.y * d, KAMERA[2] + v.z * d]; }
  function statyw(ruch, cel0, cel1, fov) { return { ruch: ruch, tor: [KAMERA.slice(), KAMERA.slice()], cel: [cel0, cel1], fov: fov, czas: 24, komp: [0, 0] }; }
  function forma(n, jedna, kilka, wiele) {
    if (n === 1) return jedna;
    var d = n % 10, s = n % 100;
    return d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele;
  }
  function smug(n) { return n + ' ' + forma(n, 'smuga', 'smugi', 'smug'); }
  var ZEGAR = null;
  function zegar(jd) {
    ZEGAR = ZEGAR || new Intl.DateTimeFormat('pl-PL', { timeZone: MIEJSCE.strefa, hour: '2-digit', minute: '2-digit' });
    return ZEGAR.format(new Date((jd - 2440587.5) * 86400000));
  }
  function radiant() { return { alt: RADIANT.alt, az: RADIANT.az }; }
  // Pierwsza smuga nocy jaśniejsza niż zasięg nieba przy pełni (słabszych przy tym Księżycu nie widać), w tempie
  // smug na godzinę z `widziane` dla warunków łąki.
  function pierwszaWidoczna(ziarno) {
    var r = roj(), lista = Roje.smugi(r, { ziarno: ziarno, tOd: 0, tDo: OKNO_CZEKANIA, radiant: radiant(), lm: LM.przyKsiezycu,
      naGodzine: Roje.widziane(r, { h: RADIANT.alt, lm: LM.przyKsiezycu }) });
    for (var i = 0; i < lista.length; i++) if (lista[i].mag <= LM.pelnia) return lista[i];
    throw new Error('Ursydy: ziarno ' + ziarno + ' nie daje widocznej smugi w ' + OKNO_CZEKANIA + ' s nocy');
  }
  // Rój w noc wybuchu: ten sam wpis z ZHR wybuchu z listy `wybuchy`.
  function rojWybuchu(rok) {
    var r = roj(), w = r.wybuchy.filter(function (x) { return x.rok === rok; })[0];
    if (!w) throw new Error('Ursydy: brak wybuchu z roku ' + rok + ' we wpisie roju');
    return Object.assign({}, r, { kalendarz: Object.assign({}, r.kalendarz, { zhr: w.zhr }) });
  }
  function tempaNiebios() {
    return { ciemne: Roje.widziane(roj(), { h: RADIANT.alt, lm: LM.ciemne }), pelnia: Roje.widziane(roj(), { h: RADIANT.alt, lm: LM.przyKsiezycu }),
      wybuch: Roje.widziane(rojWybuchu(ROK_WYBUCHU), { h: RADIANT.alt, lm: LM.ciemne }) };
  }
  function gladko(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  var WAR_NAKLADKI = { ziarno: ZIARNA.nakladka, godziny: NAKLADKA.godziny, jd0: NAKLADKA.jd0, lat: CHWILA.lat, lon: CHWILA.lon, lm: LM.przyKsiezycu };

  // Orbity: przeliczniki z briefu („Math.round(au · 149.6) mln km”, „au · 149597870.7 / 384400 odległości Księżyca”)
  var MLN_KM_NA_AU = 149.6, KM_NA_AU = 149597870.7, KM_KSIEZYCA = 384400;
  var ROK_SLADU = 1945;          // artykuł {#stulecia}: „W grudniu 1945 roku w Ziemię trafił pył, który kometa zostawiła w roku 1392”
  // Lata gęstszego pasma w kadrze strugi — wybór redakcyjny (wybuchy z artykułu {#struga}); każdy rok musi stać we
  // `wybuchy` wpisu roju, czyli w danych ze źródłem (inaczej błąd)
  var LATA_PASMA = [1945, 1986, 2000];
  // polskie nazwy planet rezonansu (id z Ephemeris.REAL_PLANETS w `rezonans.planeta` wpisu roju)
  var NAZWY_PLANET = { jupiter: 'Jowisz', saturn: 'Saturn' };
  function dzienUTC(jd) { return new Date((jd - 2440587.5) * 86400000).getUTCDate(); }
  // Scena orbit: ta sama chwila i miejsce co łąka (Ziemia chwili w początku układu); czyste rachunki także w node.
  var GEO = SR.geometriaOrbit(roj(), WAR_ATM);

  // Liczby kadru — JEDNO źródło dla plakietek i etykiet (i dla testu zgodności z narracją): wszystko z wywołań
  // ZjawiskaRoje; `kadr` = te same wartości zaokrąglone tak, jak pokazuje je obraz.
  function liczbyKadru() {
    var tempa = tempaNiebios(), n = Roje.nakladka(roj(), WAR_NAKLADKI);
    var k = { radiantAlt: RADIANT.alt, naGodzine: tempa, sekundNaSmugeWybuchu: 3600 / tempa.wybuch,
      mnoznikIle: Math.floor(SREDNIO_NA_SEKUNDE * 3600 / tempa.wybuch),
      nakladka: { liczba: n.liczba, godziny: n.godziny, war: Object.assign({}, WAR_NAKLADKI) } };
    var A = Roje.ATMOSFERA;
    k.atmosfera = { samolotKm: A.samolotKm, blyskKm: A.blyskKm.slice(), stacjaKm: A.stacjaKm };
    k.predkosc = roj().kalendarz.v;                                   // km/s, kalendarz IMO
    k.metrowNaKlatke = k.predkosc * 1000 / KLATKI_NA_SEKUNDE;
    // orbity (zadanie 11): wszystko z wpisu roju przez ZjawiskaRoje i Ephemeris
    var r = roj(), C = r.cialo.orbita, c0 = Roje.pozycjaCiala(r, CHWILA.jd), nb = Roje.odlegloscOdOrbity(C, CHWILA.jd);
    k.cialoNazwa = r.cialo.nazwa;
    // okres z III prawa Keplera (a [AU] → lata), odległość od Słońca z położenia w chwili sceny
    var Ze = Eph.REAL_PLANETS.filter(function (x) { return x.id === 'earth'; })[0], zS = Eph.positionAt(Ze, CHWILA.jd);
    // „N razy dalej od Słońca niż Ziemia”: iloraz odległości ciała i Ziemi od Słońca w chwili sceny
    k.orbita = { odSlonca: Math.hypot(c0.x, c0.y, c0.z), razyDalej: Math.hypot(c0.x, c0.y, c0.z) / Math.hypot(zS.x, zS.y, zS.z),
      nachylenie: C.i, okresLat: Math.pow(C.a, 1.5), q: C.a * (1 - C.e), Q: C.a * (1 + C.e) };
    k.tuzObok = { au: nb.au, mlnKm: nb.au * MLN_KM_NA_AU, ksiezyca: nb.au * KM_NA_AU / KM_KSIEZYCA };
    var z = r.rezonans, slad = z.slady.filter(function (x) { return x.wybuch === ROK_SLADU; })[0];
    if (!slad) throw new Error('Ursydy: brak śladu pyłu z wybuchem ' + ROK_SLADU + ' w grupie rezonansu wpisu roju');
    if (!NAZWY_PLANET[z.planeta]) throw new Error('Ursydy: brak polskiej nazwy planety rezonansu ' + z.planeta);
    k.rezonans = { planeta: z.planeta, planetaNazwa: NAZWY_PLANET[z.planeta], pyl: Object.assign({}, z.pyl), cialo: Object.assign({}, z.cialo),
      stulecia: z.stulecia, opoznienieLat: z.opoznienieLat, slad: Object.assign({}, slad) };
    var okno = Roje.oknoRoku(r, GEO.rok);
    var p0 = Eph.positionAt(Ze, okno.od), p1 = Eph.positionAt(Ze, okno.do);
    k.struga = { szerokoscAU: Roje.szerokoscStrugi(r, GEO.rok), drogaAU: Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z),
      od: dzienUTC(okno.od), do: dzienUTC(okno.do - 1),                      // `do` okna = dzień po ostatnim dniu aktywności
      lata: LATA_PASMA.map(function (rok) {
        if (!r.wybuchy.some(function (w) { return w.rok === rok; })) throw new Error('Ursydy: rok ' + rok + ' z LATA_PASMA nie stoi we wybuchy wpisu roju');
        return rok;
      }) };
    // Księżyc w chwili maksimum lat z artykułu: MoonEphem.oswietlenie(chwilaLamS(lamSMaks, rok))
    var chw = LATA_KSIEZYCA.map(function (rok) { return Roje.chwilaLamS(r.kalendarz.lamSMaks, rok); });
    k.ksiezyc = { lata: LATA_KSIEZYCA.slice(), chwile: chw, oswietlenie: chw.map(function (j) { return Ksiezyc.oswietlenie(j); }) };
    k.kadr = { radiantAlt: Math.round(k.radiantAlt), sekundNaSmugeWybuchu: Math.round(k.sekundNaSmugeWybuchu),
      naGodzine: { ciemne: Math.round(tempa.ciemne), pelnia: Math.round(tempa.pelnia), wybuch: Math.round(tempa.wybuch) },
      atmosfera: { samolotKm: Math.round(A.samolotKm), blyskKm: A.blyskKm.map(Math.round), stacjaKm: Math.round(A.stacjaKm) },
      predkosc: Math.round(k.predkosc), metrowNaKlatke: Math.round(k.metrowNaKlatke),
      orbita: { razyDalej: Math.round(k.orbita.razyDalej), nachylenie: Math.round(k.orbita.nachylenie), okresLat: Math.round(k.orbita.okresLat * 10) / 10 },
      tuzObok: { mlnKm: Math.round(k.tuzObok.mlnKm), ksiezyca: Math.round(k.tuzObok.ksiezyca) },
      rezonans: { pyl: k.rezonans.pyl, cialo: k.rezonans.cialo, stulecia: k.rezonans.stulecia, opoznienieLat: k.rezonans.opoznienieLat,
        slad: { rok: slad.rok, wybuch: slad.wybuch } },
      struga: { szerokoscMlnKm: Math.round(k.struga.szerokoscAU * MLN_KM_NA_AU), drogaMlnKm: Math.round(k.struga.drogaAU * MLN_KM_NA_AU),
        od: k.struga.od, do: k.struga.do, lata: k.struga.lata.slice() },
      ksiezyc: { procent: k.ksiezyc.oswietlenie.map(function (x) { return Math.round(x * 100); }) } };
    return k;
  }
  // Napisy plakietek z liczb kadru (czyste; widok dokłada zegar).
  var NIEBA = { ciemne: 'ciemne niebo', pelnia: 'przy Księżycu', wybuch: 'noc wybuchu jak w ' + ROK_WYBUCHU + ', ciemne niebo' };
  var napisyKadru = {
    skad: function (K) { return smug(K.nakladka.liczba) + ' z ' + K.nakladka.godziny + ' ' + forma(K.nakladka.godziny, 'godziny', 'godzin', 'godzin'); },
    ile: function (K, niebo) {
      return NIEBA[niebo] + '\n' + smug(K.kadr.naGodzine[niebo]) + ' na godzinę' +
        (niebo === 'wybuch' ? ', jedna co ' + K.kadr.sekundNaSmugeWybuchu + ' s' : '') + '\nczekanie przyspieszone ×' + K.mnoznikIle;
    },
    radiant: function (K) { return 'radiant · ' + K.kadr.radiantAlt + '° nad horyzontem'; },
    samolot: function (K) { return 'samolot · ' + K.kadr.atmosfera.samolotKm + ' km'; },
    stacja: function (K) { return 'stacja kosmiczna · ' + K.kadr.atmosfera.stacjaKm + ' km'; },
    pas: function (K) { return 'tu świecą meteory\n' + K.kadr.atmosfera.blyskKm[0] + '–' + K.kadr.atmosfera.blyskKm[1] + ' km nad ziemią'; },
    ziarenko: function (K) { return K.kadr.predkosc + ' km/s · smuga w prawdziwym tempie\nw jednej klatce filmu: ' + K.kadr.metrowNaKlatke + ' m'; },
    kometa: function (K) { return K.cialoNazwa + ' dziś, bez warkocza\n' + K.kadr.orbita.razyDalej + ' razy dalej od Słońca niż Ziemia'; },
    orbita: function (K) { return 'pętla komety · nachylona o ' + K.kadr.orbita.nachylenie + '°\njeden obieg: ' + przecinek(K.kadr.orbita.okresLat) + ' roku'; },
    tuzObok: function (K) { return K.kadr.tuzObok.mlnKm + ' mln km\n' + K.kadr.tuzObok.ksiezyca + ' odległości Księżyca'; },
    planeta: function (K) { var z = K.kadr.rezonans.pyl; return K.rezonans.planetaNazwa + '\nna jego ' + z.planeta + ' obiegów pył robi ' + z.cialo; },
    pyl: function (K) { var z = K.kadr.rezonans; return 'pętla pyłu zsuwa się przez ' + z.stulecia + ' stuleci\npył zostaje ' + z.opoznienieLat + ' lat za kometą'; },
    slad: function (K) { var z = K.kadr.rezonans.slad; return 'pył z roku ' + z.rok + '\nw Ziemi w grudniu ' + z.wybuch; },
    strugaWejscie: function (K) { return K.kadr.struga.od + ' grudnia'; },
    strugaWyjscie: function (K) { return K.kadr.struga.do + ' grudnia'; },
    strugaDroga: function (K) { return 'droga Ziemi w strudze: ' + K.kadr.struga.drogaMlnKm + ' mln km'; },
    strugaPoprzek: function (K) { return 'w poprzek: ' + K.kadr.struga.szerokoscMlnKm + ' mln km'; },
    pasmo: function (K) { return 'gęstsze pasma, wybuchy\n' + K.kadr.struga.lata.join(' · '); },
    tarcza: function () { return 'Księżyc'; },
    // Plansza „w tym roku” z JEDNEGO wyniku ZjawiskaRoje.wTymRoku (W); `przyklad` = nagłówek „przykład: rok …”.
    // Wszystko o nazwanej nocy (nocOd/nocDo): zachód Księżyca tylko z niej; maksimum poza nocą astronomiczną mówi, kiedy
    // wypada (za dnia / o świcie / o zmierzchu), i plansza nie podaje wtedy liczby smug na godzinę.
    plansza: function (W, przyklad) {
      var m = W.miesiac, noc = W.nocDo > W.nocOd ? W.nocOd + '/' + W.nocDo + ' ' + MIESIACE[m - 1]
        : W.nocOd + ' ' + MIESIACE[m - 1] + '/' + W.nocDo + ' ' + MIESIACE[m % 12];
      var koniec = new Date((W.oknoDo - 1 - 2440587.5) * 86400000);          // ostatni dzień aktywności (oknoDo = dzień po nim)
      var nagl = przyklad ? 'przykład: rok ' + W.rok
        : (W.minelo ? 'Maksimum minęło\nrój czynny do ' + koniec.getUTCDate() + ' ' + MIESIACE[koniec.getUTCMonth()] : 'Najbliższe maksimum');
      var kiedy = W.maksWCiemnosci ? '' : ', ' + (W.slonceAlt > 0 ? 'za dnia' : (godzinaSloneczna(W.maks) < 12 ? 'o świcie' : 'o zmierzchu'));
      var ks = W.ksiezycNad == null ? '' : ', ' + (!W.ksiezycNad ? (W.maksWCiemnosci ? 'w maksimum pod horyzontem' : 'o zmierzchu pod horyzontem')
        : (W.zachodKsiezyca != null ? 'zachodzi o ' + zegar(W.zachodKsiezyca) : 'nie zachodzi przed świtem'));
      var wiersze = [nagl, 'noc ' + noc + ' ' + W.rok, 'maksimum około ' + zegar(W.maks) + kiedy,
        'Księżyc: ' + Math.round(W.oswietlenie * 100) + '% tarczy' + ks];
      return wiersze.concat(W.maksWCiemnosci
        ? ['ciemne niebo: ' + smug(Math.round(W.naGodzine.ciemne)) + ' na godzinę',
          'przy tym Księżycu: ' + smug(Math.round(W.naGodzine.przyKsiezycu)) + ' na godzinę', '(szacunek)']
        : ['maksimum wypada poza nocą, więc liczby smug na tę noc plansza nie podaje']).join('\n');
    }
  };
  // Tekst planszy dla chwili zegara `ms`: najbliższe maksimum i Księżyc dla łąki; poza zakresem efemeryd przykład 2026.
  function planszaWTymRoku(ms) {
    var W = Roje.wTymRoku(roj(), ms, MIEJSCE);
    return W.pozaZakresem ? napisyKadru.plansza(Roje.wTymRoku(roj(), PRZYKLAD_MS, MIEJSCE), true) : napisyKadru.plansza(W);
  }
  function przecinek(x) { return String(x).replace('.', ','); }
  // godzina średniego czasu słonecznego łąki (0–24) w chwili jd — przed lokalnym południem / po nim
  function godzinaSloneczna(jd) { var f = (jd + 0.5 + MIEJSCE.lon / 360) % 1; return (f < 0 ? f + 1 : f) * 24; }

  /* =====================================================================
     Zestawy (budowane raz, wspólne dla kroków łąki)
     ===================================================================== */
  var zestawy = {
    niebo: function (c) { return Sceny().niebo(c, roj(), { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd, lm: LM.pelnia }); },
    // to samo niebo bez łąki (środek mostu gwiezdnego w filmie i niebo przekroju atmosfery): pełny katalog, bez Księżyca,
    // w nieskończoności (sfera jedzie z kamerą — z boku przekroju i spod torów gwiazdy stoją w tych samych kierunkach)
    // zakotwiczone w statywie łąki: z kamery łąki dokładnie niebo łąki (most bez podwójnych gwiazd), dalej — nieskończoność
    gwiazdy: function (c) { return Sceny().niebo(c, roj(), { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd, lm: LM.ciemne, wNieskonczonosci: { kotwica: KAMERA, zasieg: 2 } }); },
    atmosfera: function (c) { return Sceny().atmosfera(c, roj(), WAR_ATM); },
    // łąka z tarczą Księżyca w jej grupie (kierunek i faza z MoonEphem w chwili sceny, jasny brzeg ku Słońcu)
    lakaNoc: function (c) {
      var l = Sceny().lakaNoc(c, { ksiezyc: KS_SCENY, patrzy: PATRZY, czlowiek: CZLOWIEK });
      l.tarcza = Sceny().tarczaKsiezyca(c, { alt: KS_SCENY.alt, az: KS_SCENY.az, oswietlenie: Ksiezyc.oswietlenie(CHWILA.jd), slonce: SLONCE_SCENY, r: R_TARCZY, powiekszenie: POW_TARCZY });
      l.grupa.add(l.tarcza.grupa);
      return l;
    },
    smugi: function (c) { return Sceny().smugiNaNiebie(c, { r: 220 }); },
    // scena orbit: całe niebo (także pod horyzontem łąki — kamera patrzy w każdą stronę) w czystej nieskończoności,
    // ten sam obrót co łąka; orbity, Ziemia, struga z wpisu roju
    nieboOrbit: function (c) { return Sceny().niebo(c, roj(), { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd, lm: LM.ciemne, calaSfera: true, wNieskonczonosci: {} }); },
    orbity: function (c) { return Sceny().orbity(c, roj(), WAR_ATM); }
  };

  /* =====================================================================
     Sceny kroków
     ===================================================================== */
  // Plakietka w prawym dolnym rogu kadru (nad lasem na północnym wschodzie, pod Wielkim Wozem; z dala od człowieka).
  var PLAKIETKA = wPrzod(6, 38, 120);
  // W kroku „skad” kadr unosi się w radiant (41°): plakietka na 6° zjeżdżała na dolną krawędź, więc wisi wyżej.
  var PLAKIETKA_SKAD = wPrzod(14, 38, 120);
  function etykietaGwiazdy(n, nazwa, tekst, widac) {      // n = zestaw `niebo`
    return { tekst: widac ? function (t) { return widac(t) ? tekst : ''; } : tekst, cel: n.gwiazda(nazwa), kotwica: 'prawo', klasa: 'm', dx: 4 };
  }
  // Jedna smuga po długim czekaniu: zegar nocy biegnie przyspieszony do chwili smugi (kotwica `smuga`), smuga leci 1:1,
  // dalej czas płynie normalnie. Mnożnik = czas nocy do smugi / czas kroku do kotwicy.
  function jednaSmuga(c, ziarno) {
    var s = pierwszaWidoczna(ziarno), st = { zd: null, klucz: null, lista: null };
    function jdNocy(t) { var tS = st.zd.smuga; return CHWILA.jd + (t < tS ? t * s.t / tS : s.t + (t - tS)) / 86400; }
    return {
      etykiety: [{ poz: PLAKIETKA, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
        if (!st.zd) return '';
        var tS = st.zd.smuga;
        return zegar(jdNocy(t)) + '\n' + (t < tS ? 'czekanie przyspieszone ×' + Math.round(s.t / tS) : 'smuga w prawdziwym tempie');
      } }],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== zd.smuga) { st.klucz = zd.smuga; st.lista = [Object.assign({}, s, { t: zd.smuga })]; }
        z.smugi.pokaz(st.lista, t);
      }
    };
  }
  // Nakładka kilku godzin (krok „skad”): smugi z NAKLADKA.godziny zbierają się w czasie przyspieszonym od kotwicy
  // `nakladka` do `wstecz`, każda leci 1:1 i zostaje słabym śladem; od `wstecz` przedłużenia do radiantu i jego znacznik.
  function zbudujNakladke(c) {
    var T = c.THREE, R0 = Rys(), g = new T.Group(), Rr = c.zestaw('smugi');
    var K = liczbyKadru(), n = Sceny().nakladkaNaNiebie(roj(), K.nakladka.war, CHWILA.jd);
    var ODC = 48, r = 219;
    function wek(a) { var v = Sky.horizonToLocal(a.alt, a.az); return new T.Vector3(v.x, v.y, v.z); }
    var linie = n.smugi.map(function (s) {
      var A = wek(s.a), Rv = wek(s.radiant), pts = [];
      for (var i = 0; i <= ODC; i++) pts.push(A.clone().lerp(Rv, i / ODC).normalize().multiplyScalar(r));
      var l = R0.linia(c, pts, 'zar', { krycie: 0, kreski: [2.4, 1.8], glebia: false }); g.add(l); return l;
    });
    var Rv = wek(RADIANT), e1 = new T.Vector3(0, 1, 0).cross(Rv).normalize(), e2 = Rv.clone().cross(e1), kolo = [];
    for (var k = 0; k <= 72; k++) {
      var f = k / 72 * Math.PI * 2, ro = 2.2 * Math.PI / 180;
      kolo.push(Rv.clone().multiplyScalar(Math.cos(ro)).addScaledVector(e1, Math.sin(ro) * Math.cos(f)).addScaledVector(e2, Math.sin(ro) * Math.sin(f)).multiplyScalar(r));
    }
    var znak = R0.linia(c, kolo, 'zar', { krycie: 0, glebia: false }); g.add(znak);
    var st = { zd: null, klucz: null, lista: null, M: 1, D: 1 };
    function przelicz(zd) {
      st.D = Math.max(1, zd.wstecz - zd.nakladka - 0.8); st.M = K.nakladka.godziny * 3600 / st.D;
      st.lista = n.smugi.map(function (s) { return Object.assign({}, s, { t: zd.nakladka + s.t / st.M }); });
      st.klucz = zd.nakladka + '|' + zd.wstecz;
    }
    function widacRadiant(t) { return st.zd && t >= st.zd.wstecz + 1.4; }
    return { grupa: g,
      etykiety: [
        { poz: PLAKIETKA_SKAD, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
          if (!st.zd) return '';
          var u = Math.max(0, Math.min(st.D, t - st.zd.nakladka)), ile = st.lista.filter(function (s) { return s.t <= t; }).length;
          var godz = zegar(NAKLADKA.jd0 + u * st.M / 86400);
          if (u < st.D) return godz + '\n' + smug(ile) + ' · czekanie przyspieszone ×' + Math.round(st.M);
          return godz + '\n' + napisyKadru.skad(K);
        } },
        etykietaGwiazdy(c.zestaw('niebo'), 'Kochab', 'Kochab', widacRadiant),
        etykietaGwiazdy(c.zestaw('niebo'), 'Polaris', 'Polarna', widacRadiant),
        { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: function (t) { return widacRadiant(t) ? 'radiant' : ''; } }
      ],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== zd.nakladka + '|' + zd.wstecz) przelicz(zd);
        Rr.pokaz(st.lista, t, { slad: true });
        var p = gladko((t - zd.wstecz) / 2.6);
        linie.forEach(function (l) { l.geometry.setDrawRange(0, Math.ceil(p * (ODC + 1))); l.material.opacity = 0.5 * Math.min(1, p * 4); });
        znak.material.opacity = 0.75 * gladko((t - zd.wstecz - 1.4) / 1.0);
      } };
  }
  // Trzy nieba po kolei (krok „ile”): ciemne, przy pełni, w noc wybuchu — przejścia płynne (1,2 s), ten sam mnożnik
  // czekania pod każdym niebem (pod najgęstszym średnio SREDNIO_NA_SEKUNDE smug na sekundę obrazu), liczby kadru
  // z `liczbyKadru`.
  function zbudujTrzyNieba(c) {
    var K = liczbyKadru(), tempa = K.naGodzine, M = K.mnoznikIle;
    var st = { zd: null, klucz: null, lista: null };
    function odcinek(nazwa, od, doK, lm) {
      return Roje.smugi(roj(), { ziarno: ZIARNA[nazwa], tOd: 0, tDo: (doK - od) * M, naGodzine: tempa[nazwa], radiant: radiant(), lm: lm })
        .map(function (s) { return Object.assign({}, s, { t: od + s.t / M }); });
    }
    function przelicz(zd) {
      st.lista = [].concat(odcinek('ciemne', zd.ciemne, zd.pelnia, LM.ciemne), odcinek('pelnia', zd.pelnia, zd.wybuch, LM.przyKsiezycu),
        odcinek('wybuch', zd.wybuch, zd.wybuch + 40, LM.ciemne));
      st.klucz = [zd.ciemne, zd.pelnia, zd.wybuch].join('|');
    }
    function ciemnosc(t, zd) { var s = function (x) { return gladko(x / 1.2); }; return s(t - zd.ciemne) - s(t - zd.pelnia) + s(t - zd.wybuch); }
    function niebo(t) {
      var zd = st.zd;
      if (!zd || t < zd.ciemne) return null;
      return t < zd.pelnia ? 'ciemne' : (t < zd.wybuch ? 'pelnia' : 'wybuch');
    }
    return {
      etykiety: [
        { poz: PLAKIETKA, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
          var n = niebo(t);
          return n ? napisyKadru.ile(K, n) : '';
        } },
        { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: napisyKadru.radiant(K) }
      ],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== [zd.ciemne, zd.pelnia, zd.wybuch].join('|')) przelicz(zd);
        var w = ciemnosc(t, zd);
        z.lakaNoc.ustaw({ tlo: TLO.pelnia + (TLO.ciemne - TLO.pelnia) * w, ksiezyc: 1 - w });
        z.niebo.ustaw({ lm: LM.pelnia + (LM.ciemne - LM.pelnia) * w });
        z.smugi.pokaz(st.lista, t);
      } };
  }
  function ustawPelnie(c, z) { z.lakaNoc.ustaw({ tlo: TLO.pelnia }); z.niebo.ustaw({ lm: LM.pelnia }); }

  /* ---------- przekrój atmosfery (kroki „atmosfera” i „ziarenko”) ---------- */
  // Wektory przekroju: Rk = kierunek radiantu (oś torów), Hk = poziomo ku radiantowi, Pk = bok przekroju (kamera z boku
  // stoi po stronie +Pk i ma Hk w prawo kadru), Nk = w poprzek torów (w górę kadru patrzącego w radiant).
  function v3(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function suma() { var o = [0, 0, 0]; for (var i = 0; i < arguments.length; i += 2) o = v3(o, arguments[i], arguments[i + 1]); return o; }
  function jedn(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  var Rk = PRZEKROJ.kierunek, Hk = PRZEKROJ.poziom, Pk = PRZEKROJ.bok, Nk = PRZEKROJ.wpoprzek, GORA = [0, 1, 0];
  var OKO = v3(PRZEKROJ.obserwator, GORA, 0.02);                          // oko obserwatora (100 m nad gruntem w tej skali)
  // Kadr z boku: w pionie od −1/8 do 11/10 wysokości stacji (pod krawędzią gruntu miejsce na podpis, nad stacją na jej
  // etykietę), w poziomie na środku zawartości przekroju; odległość z kąta widzenia przy FOV 40°.
  var BOK_FOV = 40, BOK_PION = [-Roje.ATMOSFERA.stacjaKm / 8, Roje.ATMOSFERA.stacjaKm * 1.1];
  var BOK_SRODEK = v3(v3(PRZEKROJ.obserwator, Hk, (PRZEKROJ.zawartosc[0] + PRZEKROJ.zawartosc[1]) / 2), GORA, PRZEKROJ.naScene((BOK_PION[0] + BOK_PION[1]) / 2));
  var BOK_ODL = PRZEKROJ.naScene((BOK_PION[1] - BOK_PION[0]) / 2) / Math.tan(BOK_FOV / 2 * Math.PI / 180);
  var BOK = v3(BOK_SRODEK, Pk, BOK_ODL);
  var W_RADIANT = v3(OKO, Rk, 100);
  // Smuga kroku „ziarenko” i makro w jej środku (schemat: okruch obok ziarenka piasku).
  var SMUGA = smugaZiarenka(), MAKRO = { r: 0.08 };
  MAKRO.srodek = [(SMUGA.a[0] + SMUGA.b[0]) / 2, (SMUGA.a[1] + SMUGA.b[1]) / 2, (SMUGA.a[2] + SMUGA.b[2]) / 2];
  MAKRO.widok = jedn(v3(MAKRO.srodek, OKO, -1));                         // od obserwatora do okrucha
  MAKRO.obok = jedn([MAKRO.widok[1] * GORA[2] - MAKRO.widok[2] * GORA[1], MAKRO.widok[2] * GORA[0] - MAKRO.widok[0] * GORA[2], MAKRO.widok[0] * GORA[1] - MAKRO.widok[1] * GORA[0]]);   // w prawo kadru
  // z boku toru: składowa widoku prostopadła do torów (ślad okrucha biegnie wtedy w poprzek kadru)
  MAKRO.bok = jedn(v3(MAKRO.widok, Rk, -(MAKRO.widok[0] * Rk[0] + MAKRO.widok[1] * Rk[1] + MAKRO.widok[2] * Rk[2])));
  // Pierwsze ujęcie kończy się, patrząc tam, gdzie patrzy makro (cel wspólny, kamera na tej samej prostej): dojazd
  // w drugie ujęcie jest wtedy czystym najazdem, bez obrotu. Kamera cofa się poziomo (od radiantu): poza ujęcia stoi
  // nad gruntem (y = 0,02; cofanie wzdłuż osi torów sprowadzało ją do y = −0,24). Oddech kamery (siła 0,0035 · ok. 21
  // = 0,075 na oś) kołysze ją jednak o kilka setnych także pod powierzchnię — płaszczyznę przekroju i tak gasi `grunt: 0`.
  var Z_OKO = v3(OKO, Hk, -0.4), Z_CEL = v3(MAKRO.srodek, MAKRO.obok, MAKRO.r * 1.6), Z_OS = jedn(v3(Z_CEL, Z_OKO, -1));
  var Z_FOV = 50, Z_KOMP = [0.15, 0.35];    // kadr szwu na radiancie: koniec obu ujęć „ziarenko” i cały odjazd „wstecz”
  var GORA_MAKRO = jedn(v3(GORA, Z_OS, -Z_OS[1]));                     // „w górę” kadru makro (pion bez składowej wzdłuż osi)
  function blisko(c) {                                                  // 0 = kamera przy torach, 1 = przy okruchu (makro)
    var k = c.kamera.position, d = Math.hypot(k.x - MAKRO.srodek[0], k.y - MAKRO.srodek[1], k.z - MAKRO.srodek[2]);
    return gladko((14 - d) / (14 - 2.5));
  }
  function etykietyNieba(c) {
    var gw = c.zestaw('gwiazdy');
    return [etykietaGwiazdy(gw, 'Kochab', 'Kochab'), etykietaGwiazdy(gw, 'Polaris', 'Polarna'),
      { cel: gw.radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: 'radiant' }];
  }
  // Płaszczyzna przekroju (grunt, pas świecenia, ich linie, znaczek obserwatora) gaśnie, gdy kamera schodzi pod tory —
  // od odległości GRUNT_GASNIE[1] od oka do GRUNT_GASNIE[0] (w filmie i w krokach to ostatnie ok. 4 s ujęcia
  // „atmosfera”) — i nie wraca w „ziarenko”: kamera przy oku stoi w tej płaszczyźnie, a oddech (siła 0,0035 · 100 na
  // oś, |przesunięcie| ≤ 0,61 < GRUNT_GASNIE[0]) rozwierałby ją w klin przez pół kadru. Funkcja położenia kamery.
  var GRUNT_GASNIE = [0.8, 3.6];
  function gruntPrzekroju(poz) { return gladko((Math.hypot(poz[0] - OKO[0], poz[1] - OKO[1], poz[2] - OKO[2]) - GRUNT_GASNIE[0]) / (GRUNT_GASNIE[1] - GRUNT_GASNIE[0])); }
  function zbudujPrzekroj(c) {
    var K = liczbyKadru(), kw = c.zestaw('atmosfera').kotwice, st = { grunt: 1 };
    function wPlaszczyznie(tekst) { return function () { return st.grunt > 0.5 ? tekst : ''; }; }
    return { etykiety: [
      { cel: kw.samolot, kotwica: 'prawo', klasa: 'w', dx: 10, tekst: napisyKadru.samolot(K) },
      { cel: kw.stacja, kotwica: 'gora', klasa: 'w', tekst: napisyKadru.stacja(K) },
      { cel: kw.pas, kotwica: 'srodek', klasa: 'zar', tekst: wPlaszczyznie(napisyKadru.pas(K)) },
      { cel: kw.obserwator, kotwica: 'dol', klasa: 'm', dy: 4, tekst: wPlaszczyznie('ty, na łące') }
    ].concat(etykietyNieba(c)),
      krok: function (t, z) {
        var k = c.kamera.position;
        st.grunt = gruntPrzekroju([k.x, k.y, k.z]);
        z.atmosfera.ustaw({ grunt: st.grunt });
      } };
  }
  // Krok „ziarenko”: smuga 1:1 na torze (kotwica `smuga`), potem makro okrucha (drugie ujęcie) i świecące powietrze
  // (kotwica `zar`). Przekrój gaśnie, gdy kamera dojeżdża do okrucha, a makro się pojawia — funkcja położenia kamery
  // w tej klatce (tryb kroków zostaje przy pierwszym ujęciu, więc makro się w nim nie włącza).
  function zbudujZiarenko(c) {
    var K = liczbyKadru(), m = Sceny().makroOkrucha(c, { srodek: MAKRO.srodek, ruch: Rk.map(function (x) { return -x; }), obok: MAKRO.obok, r: MAKRO.r,
      ksiezyc: Ksiezyc.wysokosc(CHWILA.jd, CHWILA.lat, CHWILA.lon) });
    var st = { b: 0, zar: 0, piasek: 1 };
    var PLAK = v3(OKO, jedn(suma(Z_OS, 1, Pk, 0.22, Nk, -0.26)), 60);     // pod smugą, w kadrze od radiantu do toru
    return { grupa: m.grupa, wlasneSwiatlo: true,
      etykiety: [
        { poz: PLAK, kotwica: 'lewo', klasa: 'w', tekst: function () { return st.b > 0.5 ? '' : napisyKadru.ziarenko(K); } },
        { poz: v3(MAKRO.srodek, GORA_MAKRO, -MAKRO.r * 1.9), kotwica: 'dol', klasa: 'w', tekst: function () { return st.b > 0.5 ? 'okruch' : ''; } },
        { poz: v3(v3(MAKRO.srodek, MAKRO.obok, MAKRO.r * 3.2), GORA_MAKRO, -MAKRO.r * 1.6), kotwica: 'dol', klasa: 'w',
          tekst: function () { return st.b > 0.5 && st.piasek > 0.5 ? 'ziarenko piasku' : ''; } },
        { cel: m.powietrze, kotwica: 'gora', klasa: 'zar', tekst: function () { return st.b > 0.5 && st.zar > 0.5 ? 'świecące powietrze' : ''; } }
      ].concat(etykietyNieba(c)),
      krok: function (t, z, zd) {
        st.b = blisko(c);
        st.zar = zd ? gladko((t - zd.zar) / 3.5) : 0;
        st.piasek = 1 - st.zar;
        z.atmosfera.ustaw({ krycie: 1 - st.b, grunt: 0 });
        z.atmosfera.smuga(SMUGA, zd ? t - zd.smuga : null);
        m.ustaw({ krycie: st.b, zar: st.zar, piasek: st.piasek });
        m.animuj(t);
      } };
  }

  /* ---------- orbity (kroki „wstecz” … „struga”) ---------- */
  function wekt(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function skal(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function obrocWokol(v, os, katDeg) {                                    // Rodrigues: v obrócony wokół jednostkowej osi
    var k = katDeg * Math.PI / 180, c = Math.cos(k), sn = Math.sin(k), d = skal(os, v) * (1 - c), x = wekt(os, v);
    return [v[0] * c + x[0] * sn + os[0] * d, v[1] * c + x[1] * sn + os[1] * d, v[2] * c + x[2] * sn + os[2] * d];
  }
  var ORBITY = ['nieboOrbit', 'orbity'];
  var RZ = GEO.promienZiemi, NE = GEO.normalnaEkliptyki, NC = GEO.normalnaCiala, ND = GEO.liniaWezlow;
  var BLISKO_SILNIKA = 0.05;         // near kamery silnika bez pola `blisko` (zjawiska/widok.js, BLISKO): odjazd kończy się na nim
  // Wstecz: kierunek, FOV i kompozycja końca kroku „ziarenko” (W_KIER = oś kadru spod torów) — gwiazdy stoją w kadrze.
  // Kamera jedzie tyłem wzdłuż osi radiantu (−Rk), przesunięta w bok o W_B od środka Ziemi (Ziemia z prawej strony kadru,
  // radiant i Kochab nad jej brzegiem), od wysokości ~450 km (W_B = 1,07 promienia Ziemi) do 10 AU. Odległość od Ziemi
  // d(u) = RZ · exp(L0 + (L1 − L0) · u^W_P): na początku wolno (Ziemia zasłania pół kadru), w połowie kula (ok. 15 promieni),
  // na końcu kropka; |d ln d / dt| ≤ 1,8 1/s przy czasie W_CZAS (docs/material-filmowy.md:285, test briefu).
  var W_KIER = Z_OS, W_B = 1.07 * RZ, W_P = 2.23, W_CZAS = 18, W_PUNKTY = 61;
  var W_BOK = (function () { var p = jedn(wekt(W_KIER, GORA)); return jedn(v3(p, Rk, -skal(p, Rk))).map(function (x) { return -x; }); })();
  var W_TOR = [], W_CEL = [];
  (function () {
    var L0 = Math.log(W_B / RZ), L1 = Math.log(10 * GEO.skala / RZ);
    for (var i = 0; i < W_PUNKTY; i++) {
      var u = i / (W_PUNKTY - 1), d = RZ * Math.exp(L0 + (L1 - L0) * Math.pow(u, W_P)), sR = Math.sqrt(Math.max(0, d * d - W_B * W_B));
      var P = v3(v3([0, 0, 0], Rk, -sR), W_BOK, W_B);
      W_TOR.push(P); W_CEL.push(v3(P, W_KIER, d));                         // cel w odległości d: kierunek stały, krok pozycji względny
    }
  })();
  // Orbita: łuk kamery wokół środka pętli ciała i drogi Ziemi — od widoku z ukosa (pętla otwarta) do widoku prawie wzdłuż
  // linii węzłów, gdzie obie płaszczyzny widać z krawędzi i pętla stoi do drogi Ziemi pod kątem nachylenia.
  var O_SRODEK = (function () {
    var pk = GEO.orbitaCiala.concat(GEO.orbitaZiemi), mn = [0, 1, 2].map(function (i) { return Math.min.apply(null, pk.map(function (q) { return q[i]; })); });
    var mx = [0, 1, 2].map(function (i) { return Math.max.apply(null, pk.map(function (q) { return q[i]; })); });
    return [0, 1, 2].map(function (i) { return (mn[i] + mx[i]) / 2; });
  })();
  function kierunekLuku(a) { var k = a * Math.PI / 180; return jedn(suma(NC, Math.cos(k), ND, Math.sin(k))); }
  var O_ODL = 140, O_LUK = [40, 54, 68, 82];
  // Tuż obok: kamera prostopadle do odcinka Ziemia → najbliższy punkt orbity ciała (obie drogi widać wtedy jako dwie
  // równoległe linie z przerwą) i do dwusiecznej kierunków obu dróg; łuk wokół odcinka.
  var T_N = GEO.najblizej, T_EN = jedn(T_N), T_SRODEK = v3([0, 0, 0], T_N, 0.5);
  var T_TC = jedn(v3(GEO.punktCiala(GEO.nuNajblizej + 0.2), GEO.punktCiala(GEO.nuNajblizej - 0.2), -1));
  var T_TZ = jedn(v3(GEO.ziemiaW(CHWILA.jd + 0.01), GEO.ziemiaW(CHWILA.jd - 0.01), -1));
  var T_WIDOK = jedn(wekt(T_EN, jedn(v3(T_TC, T_TZ, 1))));
  var POW_ZIEMI = 25;                 // powiększenie kuli Ziemi w krokach „tuż obok” i „struga” (podpis: ciała powiększone)
  // Struga: kamera prostopadle do osi strugi i do drogi Ziemi (obie w pełnej długości, przecinają się pod kątem cięcia).
  var S_TS = jedn(v3(GEO.punktStrumienia(GEO.nuStrugi + 0.2), GEO.punktStrumienia(GEO.nuStrugi - 0.2), -1));
  var S_SRODEK = v3(GEO.wejscie, v3(GEO.wyjscie, GEO.wejscie, -1), 0.5), S_WIDOK = jedn(wekt(S_TS, T_TZ)).map(function (x) { return -x; });
  // Powrót na łąkę wzdłuż osi radiantu (specyfikacja §5.3): łuk kamery wokół drogi Ziemi (oś T_TZ — Ziemia przez cały
  // łuk przejeżdża w poprzek kadru) kończy się, patrząc w kierunek pierwszego kadru „ile” (scena orbit jest obrócona do
  // nieba łąki, więc to ten sam kierunek i te same gwiazdy): most na łąkę obraca kadr tylko o resztę kąta.
  var S_ILE = (function () { var v = Sky.horizonToLocal(ILE_START.alt, ILE_START.az), d = [v.x, v.y, v.z]; return jedn(v3(d, T_TZ, -skal(d, T_TZ))); })();
  var S_LUK = [-12, Math.atan2(skal(T_TZ, wekt(S_WIDOK, S_ILE)), skal(S_WIDOK, S_ILE)) * 180 / Math.PI], S_PUNKTY = 5, S_ODL = [3.7, 3.25];
  // czas przejazdu Ziemi przez strugę w kadrze [s] (dni aktywności przyspieszone): od kotwicy `jazda` („Ziemia wjeżdża
  // w strugę 17 grudnia”) Ziemia dojeżdża do „26 grudnia”, zanim lektor skończy to zdanie i zanim zacznie się most na łąkę
  var S_JAZDA = 5.0;
  // Sześć stuleci: od widoku całości (pętla ciała i orbita Jowisza) do przerwy z kroku „tuż obok”, w której pasma pyłu
  // zsuwają się z pętli komety na drogę Ziemi.

  // Kochab z lewej strony gwiazdy: z prawej przesuwa się Ziemia, która w połowie odjazdu staje tuż obok niego
  function etykietyOrbit(c) { var n = c.zestaw('nieboOrbit'); return [{ cel: n.gwiazda('Kochab'), tekst: 'Kochab', kotwica: 'lewo', klasa: 'm', dx: -4 }, etykietaGwiazdy(n, 'Polaris', 'Polarna')]; }
  function et(cel, tekst, klasa, kotwica, dx, dy) { return { cel: cel, tekst: tekst, klasa: klasa || 'w', kotwica: kotwica || 'prawo', dx: dx || 0, dy: dy || 0 }; }
  function zbudujWstecz(c) {
    var kw = c.zestaw('orbity').kotwice;
    return { etykiety: etykietyOrbit(c).concat([et(kw.ziemia, 'Ziemia', 'granat', 'prawo', 10)]),
      krok: function (t, z) {
        // orbity i znaczniki Słońca i ciała wyłaniają się, gdy kamera odjedzie dalej niż ok. 0,03 AU (funkcja położenia
        // kamery w tej klatce, a ono — funkcja t)
        var dAU = c.kamera.position.length() / GEO.skala, k = gladko(Math.log(dAU / 0.03) / Math.log(0.6 / 0.03));
        z.orbity.ustaw({ orbity: k, znaczniki: k });
      } };
  }
  function zbudujOrbite(c) {
    var K = liczbyKadru(), kw = c.zestaw('orbity').kotwice;
    return { etykiety: [et(kw.slonce, 'Słońce', 'zloto', 'gora', 0, -8), et(kw.ziemia, 'Ziemia', 'granat', 'dol', 0, 8),
      et(kw.cialo, napisyKadru.kometa(K), 'w', 'prawo', 10), et(kw.kat, napisyKadru.orbita(K), 'zloto', 'prawo', 8)],
      krok: function (t, z) { z.orbity.ustaw({ kat: gladko(t / 3) }); } };
  }
  function zbudujTuzObok(c) {
    var K = liczbyKadru(), kw = c.zestaw('orbity').kotwice;
    return { etykiety: [et(kw.ziemia, 'Ziemia', 'granat', 'dol', 0, 8), et(kw.najblizej, napisyKadru.tuzObok(K), 'zar', 'prawo', 12),
      et(kw.punktNajblizej, 'pętla komety', 'zloto', 'gora', 0, -8), et(kw.ksiezyc, 'orbita Księżyca w skali', 'm', 'prawo', 6)],
      krok: function (t, z) {
        // Ziemia rośnie do powiększenia w pierwszych sekundach (ciągle z kadrem kroku „orbita”)
        z.orbity.ustaw({ odcinek: gladko((t - 0.5) / 2), ksiezyc: gladko((t - 1) / 2), powiekszenie: 1 + (POW_ZIEMI - 1) * gladko(t / 2.5) });
      } };
  }
  function zbudujStulecia(c) {
    var K = liczbyKadru(), kw = c.zestaw('orbity').kotwice;
    return { etykiety: [et(kw.planeta, napisyKadru.planeta(K), 'w', 'prawo', 10), et(kw.cialo, K.cialoNazwa, 'zloto', 'prawo', 10),
      et(kw.zsuw, napisyKadru.pyl(K), 'w', 'lewo', -12), et(kw.ziemia, napisyKadru.slad(K), 'zar', 'prawo', 12)],
      krok: function (t, z, zd) {
        var pyl = zd ? gladko((t - zd.pyl) / 8) : 1, zsuw = zd ? gladko((t - zd.zsuw) / 10) : 1;
        z.orbity.ustaw({ planeta: 1, cialoOrbita: 1, strumien: 0.6 * zsuw, slady: { odkryte: pyl, zsuw: zsuw, zsuwKrycie: pyl } });
      } };
  }
  // Stan sceny orbit w kroku „struga” w chwili t kroku: z drogi Ziemi zostaje tylko łuk przy strudze — dalsza strona
  // orbity (przecinała dolną tercję kadru) gaśnie w pierwszych 2 s (addytywnie: orbita · (1 − w) + łuk · w, więc łuk
  // świeci równo) —, a Słońce jest przygaszone (najjaśniejszym punktem kadru ma być struga, nie Słońce bez etykiety).
  var S_SLONCE = 0.3, S_ORBITA = 0.6;
  function stanStrugi(t, jd) {
    var w = gladko(t / 2);
    return { struga: 1, strumien: 0.5, orbity: S_ORBITA * (1 - w), lukZiemi: S_ORBITA * w, slonce: S_SLONCE, cialoOrbita: 0, powiekszenie: POW_ZIEMI, jd: jd };
  }
  function zbudujStruge(c) {
    var K = liczbyKadru(), kw = c.zestaw('orbity').kotwice, ok = GEO.okno;
    return { etykiety: [et(kw.strugaWejscie, napisyKadru.strugaWejscie(K), 'granat', 'dol', 0, 10), et(kw.strugaWyjscie, napisyKadru.strugaWyjscie(K), 'granat', 'dol', 0, 10),
      et(kw.strugaDroga, napisyKadru.strugaDroga(K), 'granat', 'gora', 0, -10), et(kw.strugaPoprzek, napisyKadru.strugaPoprzek(K), 'w', 'prawo', 10),
      et(kw.pasmo, napisyKadru.pasmo(K), 'zar', 'lewo', -12), et(kw.ziemia, 'Ziemia', 'granat', 'gora', 0, -8)],
      krok: function (t, z, zd) {
        var f = zd ? gladko((t - zd.jazda) / S_JAZDA) : 0.5;
        z.orbity.ustaw(stanStrugi(t, ok.od + (ok.do - ok.od) * f));
      } };
  }

  /* ---------- Księżyc (krok „ksiezyc”) ---------- */
  // Kamera obraca się od radiantu do Księżyca (kąt K_KAT z kierunków sceny) i schodzi nisko przed człowieka, po stronie
  // przeciwnej do Księżyca: w kadrze końcowym tarcza nad głową człowieka, który od tej strony jest w cieniu (sylwetka
  // pod światło kierunkowe łąki). Kierunek patrzenia biegnie łukiem po sferze (Bézier na sferze przez punkt K_LUK nad
  // zachodnią stroną nieba), nie przez sam zenit: przy lookAt z pionem +y przejście tuż obok zenitu obraca obraz o 180°
  // w ułamku sekundy.
  function nakierunek(h) { var v = Sky.horizonToLocal(h.alt, h.az); return [v.x, v.y, v.z]; }
  function slerp3(a, b, f) {
    var om = Math.acos(Math.max(-1, Math.min(1, skal(a, b))));
    if (om < 1e-9) return a.slice();
    var sn = Math.sin(om), wa = Math.sin((1 - f) * om) / sn, wb = Math.sin(f * om) / sn;
    return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
  }
  var K_RAD = nakierunek(RADIANT), K_KS = nakierunek(KS_SCENY);
  var K_KAT = Math.acos(Math.max(-1, Math.min(1, skal(K_RAD, K_KS)))) * 180 / Math.PI;       // ok. 75° (specyfikacja §3.5: 73–75°)
  var K_LUK = nakierunek({ alt: 55, az: 285 }), K_PUNKTY = 25;
  var GLOWA = [CZLOWIEK[0], 1.66, CZLOWIEK[2]];          // środek głowy prymitywu człowieka (zjawiska/rysunek.js, czlowiek)
  // kamera nad najwyższą trawą (źdźbła do 0,8 m, zjawiska/rysunek.js, trawa), głowa i barki człowieka u dołu kadru
  var K_ODL = 1.0, K_WYS = 0.85, K_FOV = 60, K_KOMP = [-0.2, 0.34];
  var K_KONIEC = (function () { var w = nakierunek({ alt: 0, az: KS_SCENY.az + 180 }); return [CZLOWIEK[0] + w[0] * K_ODL, K_WYS, CZLOWIEK[2] + w[2] * K_ODL]; })();
  // tor obchodzi człowieka od wschodu (−x) po łuku, kamera cały czas nad trawą, nad strefą człowieka
  // co najmniej 7,5 cm, czyli ≥ √3 · siła oddechu kamery (0,0035 · CEL_LAKI na oś) w każdej klatce
  var K_TOR = [KAMERA.slice(), [0.3, 0.95, 0.2], K_KONIEC], K_CEL = [];
  for (var ik = 0; ik < K_PUNKTY; ik++) {
    var fk = ik / (K_PUNKTY - 1), dk = slerp3(slerp3(K_RAD, K_LUK, fk), slerp3(K_LUK, K_KS, fk), fk);
    // cel CEL_LAKI przed kamerą w węźle toru (to samo u ujęcia), w kierunku dk
    K_CEL.push(v3(L.katmull(K_TOR, fk), jedn(dk), CEL_LAKI));
  }
  // kotwica planszy w kadrze końcowym (NDC kadru 2.39:1: prawo od tarczy, poniżej jej wysokości)
  var K_PLANSZA = (function () {
    var F = K_KS, Rt = jedn([-F[2], 0, F[0]]), G = wekt(Rt, F), tv = Math.tan(K_FOV / 2 * Math.PI / 180), th = tv * 2.39;
    var ndc = [0.08, -0.12];
    return v3(K_KONIEC, jedn(suma(F, 1, Rt, (ndc[0] - K_KOMP[0]) * th, G, (ndc[1] - K_KOMP[1]) * tv)), 100);
  })();
  var KADR_KSIEZYCA = { kamera: K_KONIEC, tarcza: [K_KS[0] * R_TARCZY, K_KS[1] * R_TARCZY, K_KS[2] * R_TARCZY], plansza: K_PLANSZA, glowa: GLOWA, kat: K_KAT };
  // Plansza „w tym roku”: tekst z zegara silnika (`ctx.teraz()`) — funkcja pełnej godziny zegara, przeliczana, gdy ta
  // się zmieni (karta otwarta przez dni nie pokazuje minionego maksimum); widoczna, gdy kamera patrzy nie dalej niż 14°
  // od tarczy. Niebo: z ciemnego (koniec kroku „ile”, noc wybuchu)
  // płynnie do pełni w pierwszych 3 s — Księżyc wraca.
  function zbudujKsiezyc(c) {
    var T = c.THREE, n = c.zestaw('niebo'), tarcza = c.zestaw('lakaNoc').tarcza.tarcza, GODZ = 3600000;
    var st = { godz: null, tekst: '' };
    function tekstPlanszy() {
      var g = Math.floor(c.teraz() / GODZ);
      if (g !== st.godz) { st.godz = g; st.tekst = planszaWTymRoku(g * GODZ); }
      return st.tekst;
    }
    var kier = new T.Vector3(), doT = new T.Vector3(), PROG = Math.cos(14 * Math.PI / 180);
    function patrzyNaKsiezyc() {
      c.kamera.getWorldDirection(kier); tarcza.getWorldPosition(doT).sub(c.kamera.position).normalize();
      return kier.dot(doT) > PROG;
    }
    return {
      etykiety: [
        { cel: n.radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: 'radiant' },
        etykietaGwiazdy(n, 'Kochab', 'Kochab'),
        // na poświacie Księżyca (sceny-roju.js, poswiataNieba): klasa z ciemnym cieniem, odsunięta od rdzenia blasku w bok
        { cel: tarcza, kotwica: 'prawo', klasa: 'w na-blasku', dx: 48, tekst: napisyKadru.tarcza() },
        { poz: K_PLANSZA, kotwica: 'prawo', klasa: 'w plansza', tekst: function () { return patrzyNaKsiezyc() ? tekstPlanszy() : ''; } }
      ],
      krok: function (t, z) {
        var w = 1 - gladko(t / 3);
        z.lakaNoc.ustaw({ tlo: TLO.pelnia + (TLO.ciemne - TLO.pelnia) * w, ksiezyc: 1 - w });
        z.niebo.ustaw({ lm: LM.pelnia + (LM.ciemne - LM.pelnia) * w });
        z.smugi.pokaz(null, t);
      } };
  }

  /* =====================================================================
     Kroki
     ===================================================================== */
  var R1 = 'Łąka pod Warszawą · Jedna kreska';
  var R2 = 'Łąka pod Warszawą · Skąd wyleciała';
  var R3 = 'Nad łąką · Sto kilometrów nad tobą';
  var R4 = 'Nad łąką · Jedno ziarenko';
  var R5 = 'Wokół Słońca · Wstecz po torze';
  var R6 = 'Wokół Słońca · Kometa, która tędy nie przechodzi';
  var R7 = 'Wokół Słońca · Tuż obok';
  var R8 = 'Wokół Słońca · Sześć stuleci';
  var R9 = 'Wokół Słońca · Ziemia wchodzi w strugę';
  var R10 = 'Łąka pod Warszawą · Ile naprawdę';
  var R11 = 'Łąka pod Warszawą · Księżyc';
  var R12 = 'Łąka pod Warszawą · Jak spojrzeć samemu';
  var NA_POLNOC = [wPrzod(21, PATRZY, CEL_LAKI), wPrzod(24, PATRZY, CEL_LAKI)];
  var LAKA = ['lakaNoc', 'niebo', 'smugi'];

  var kroki = [
    {
      klucz: 'laka', czesc: R1, tytul: 'Jedna kreska',
      narracja: [
        'Jest noc z 22 na 23 grudnia 2026 roku, kilka minut po jedenastej. Stoisz na łące pod Warszawą, twarzą na północ.',
        'Księżyc, prawie w pełni, świeci ci w plecy, więc szron przed tobą jest jasny, a twój cień leży na trawie i pokazuje dokładnie tam, gdzie patrzysz. Nad czarną linią lasu wisi Mały Wóz, ale niecały.',
        'Przez długie minuty nie dzieje się nic.',
        'I nagle wysoko nad lasem ktoś przeciąga po niebie cienką kreskę światła. Gaśnie, zanim zdążysz ją komuś pokazać.'
      ],
      podpis: 'Łąka pod Warszawą w noc maksimum, gwiazdy z katalogu na swoich miejscach. Kadr poglądowy: czekanie przyspieszone, smuga leci w prawdziwym tempie.',
      przypisy: [5],
      scena: 'laka', strefa: STREFA_CZLOWIEKA,
      ujecie: statyw('tilt: statyw na łące, kadr bardzo wolno unosi się nad las', NA_POLNOC[0], NA_POLNOC[1], 49),
      film: { wersy: [1, 4, 5] },
      zestawy: LAKA,
      zdarzenia: { smuga: { wers: 5, po: 0.4 } },                 // smuga pod „I nagle … cienką kreskę światła”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: function (c) { return jednaSmuga(c, ZIARNA.laka); }
    },
    {
      klucz: 'skad', czesc: R2, tytul: 'Skąd wyleciała',
      narracja: [
        'Gdybyś miał cierpliwość aparatu, który przez kilka godzin nie zamyka migawki, zebrałbyś na jednym zdjęciu kilka takich kresek. Każda biegnie w inną stronę.',
        'Ale przedłuż je wstecz, a spotkają się w jednym miejscu nieba: tuż przy Kochabie, jaśniejszej z dwóch gwiazd na końcu Małego Wozu.',
        'To miejsce nazywa się radiant. Rój meteorów bierze imię od gwiazdozbioru, w którym leży jego radiant, a Mała Niedźwiedzica to po łacinie Ursa Minor. Stąd Ursydy.',
        'Radiant jest złudzeniem, i to takim, które znasz z ziemi.'
      ],
      podpis: 'Nakładka kilku godzin nocy jak na zdjęciu składanym: każda smuga zostaje słabym śladem, przedłużone wstecz zbiegają się w radiancie. Kadr poglądowy, czekanie przyspieszone; smugi lecą w prawdziwym tempie.',
      przypisy: [1, 9],
      scena: 'laka', strefa: STREFA_CZLOWIEKA,
      przejscie: 'dojazd',
      ujecie: { ruch: 'tilt: z nakładki kadr unosi się w radiant', tor: [KAMERA.slice(), KAMERA.slice()],
        cel: [NA_POLNOC[1], L.mieszaj3(NA_POLNOC[1], wPrzod(RADIANT.alt, RADIANT.az, CEL_LAKI), 0.12), wPrzod(RADIANT.alt, RADIANT.az, CEL_LAKI)], fov: [49, 55], czas: 24, komp: [0, 0] },
      zestawy: LAKA,
      film: { wersy: [0, 2, 3] },
      zdarzenia: { nakladka: { wers: 0, po: 0.5 }, wstecz: { wers: 2, po: 1.0 } },   // zbieranie od „Gdybyś miał cierpliwość aparatu”, przedłużenia od „przedłuż je wstecz”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: zbudujNakladke
    },
    {
      klucz: 'atmosfera', czesc: R3, tytul: 'Sto kilometrów nad tobą',
      narracja: [
        'Kreska, którą widziałeś, nie zapaliła się daleko w kosmosie.',
        'Samolot, który mruga na tym samym niebie, leci około 11 kilometrów nad ziemią. Stacja kosmiczna krąży na wysokości około 400 kilometrów. Meteory świecą pomiędzy nimi: od 120 do 80 kilometrów nad ziemią.',
        'Okruchy, które tej nocy wpadają w powietrze, lecą obok siebie, prawie równolegle.',
        'Równoległe tory oglądane wzdłuż zbiegają się w oddali, tak jak szyny kolejowe zbiegają się na horyzoncie, choć nigdzie się nie stykają. Miejsce, w którym „stykają się” tory Ursydów, to właśnie radiant.'
      ],
      podpis: 'Przekrój atmosfery w skali pionowej: grunt, samolot, pas świecenia meteorów i stacja kosmiczna na swoich wysokościach, jedna skala dla wszystkich (znaczki samolotu i stacji powiększone). Tory okruchów równoległe, gwiazdy na swoich miejscach.',
      przypisy: [9, 11, 12],
      scena: 'atmosfera', strefa: null,
      przejscie: 'most',                                          // te same gwiazdy: z kadru w radiant na łące w bok przekroju
      ujecie: { ruch: 'arc: z boku przekroju kamera schodzi pod tory i obraca się w ich oś, w radiant',
        tor: [BOK, v3(BOK, Pk, -8), suma(OKO, 1, Hk, -10, GORA, 8, Pk, 45), OKO],
        cel: [BOK_SRODEK, BOK_SRODEK, v3(OKO, Rk, 30), W_RADIANT], fov: [BOK_FOV, 55], czas: 24, komp: [0, 0], tlo: [0.5, 1] },
      film: { wersy: [0, 4, 6] },
      zestawy: ['gwiazdy', 'atmosfera'],
      ustaw: function (c, z) { z.atmosfera.ustaw({}); },
      zbuduj: zbudujPrzekroj
    },
    {
      klucz: 'ziarenko', czesc: R4, tytul: 'Jedno ziarenko',
      narracja: [
        'Wiele meteorów widocznych gołym okiem to drobiny wielkości od ziarenka piasku do małego kamyka.',
        'Taki okruch wpada w powietrze z prędkością 33 kilometrów na sekundę. W czasie jednej klatki filmu, jednej sześćdziesiątej sekundy, przelatuje 550 metrów.',
        'Samego ziarenka nie widzisz.',
        'Widzisz powietrze: okruch wpada w nie tak szybko, że ściska je przed sobą i rozgrzewa, aż zaczyna świecić. Kreska na niebie to ślad rozżarzonego powietrza, który zostaje po ziarenku na ułamek sekundy.',
        'Okruch, który krążył wokół Słońca przez stulecia, kończy drogę w niecałą sekundę.'
      ],
      podpis: 'Tory z przekroju w skali pionowej, smuga leci w prawdziwym tempie. W seansie dochodzi schemat: okruch obok ziarenka piasku i świecące wokół niego powietrze, rozmiary poglądowe.',
      przypisy: [1, 9, 13],
      scena: 'atmosfera', strefa: null,
      przejscie: 'dojazd',
      // kadr od początku obejmuje radiant (niżej z lewej) i tor smugi (wyżej z prawej): smuga zawsze w kadrze, w filmie i w krokach
      ujecie: { ruch: 'zoom: spod torów kadr wolno zacieśnia się na torze, po którym przeleci smuga (kamera cofa się poziomo; bez oddechu nad gruntem)', tor: [OKO, Z_OKO],
        cel: Z_CEL, fov: [55, Z_FOV], czas: 14, komp: Z_KOMP },
      // drugie ujęcie: makro okrucha (obok ziarenka piasku), trzecie w jego ruchu — kamera obchodzi okruch z boku toru,
      // a na końcu wraca na linię wzroku obserwatora i kończy się kadrem, od którego zaczyna „wstecz” (kierunek Z_OS, FOV
      // i kompozycja szwu): ostatnia klatka filmu kroku = pierwsza klatka odjazdu, most bez obrotu i bez przesunięcia gwiazd
      drugieUjecie: { od: { wers: 3, po: 0.2 }, ruch: 'makro: okruch obok ziarenka piasku, potem kamera obchodzi go z boku — świeci powietrze — i wraca na linię wzroku',
        tor: [v3(Z_CEL, Z_OS, -1.3), v3(Z_CEL, Z_OS, -1.15), v3(v3(MAKRO.srodek, Rk, 0.35), jedn(L.mieszaj3(MAKRO.widok, MAKRO.bok, 0.8)), -2.0), v3(Z_CEL, Z_OS, -1.6)],
        cel: [Z_CEL, Z_CEL, v3(MAKRO.srodek, Rk, 0.35), Z_CEL],
        fov: [30, Z_FOV], czas: 24, komp: [[0, 0], Z_KOMP] },
      zestawy: ['gwiazdy', 'atmosfera'],
      film: { wersy: [1, 3, 4] },                                  // kotwice: smuga (1), drugie ujęcie (3), żar (4)
      zdarzenia: { smuga: { wers: 1, po: 0.8 }, zar: { wers: 4, po: 1.0 } },   // smuga pod „wpada w powietrze z prędkością”, żar pod „Widzisz powietrze”
      ustaw: function (c, z) { z.atmosfera.ustaw({ grunt: 0 }); },
      zbuduj: zbudujZiarenko
    },
    {
      klucz: 'wstecz', czesc: R5, tytul: 'Wstecz po torze',
      narracja: [
        'Znasz już kierunek, więc sprawdź, co leży na jego drugim końcu. Nie spuszczaj oczu z Kochaba i zacznij się oddalać od Ziemi, tyłem, wzdłuż linii, po której lecą okruchy.',
        'Gwiazdy nie drgną: są za daleko, żeby twoja podróż je poruszyła. Za to Ziemia maleje. Najpierw zasłania pół nieba, potem jest kulą, potem kropką na tle tych samych gwiazd.',
        'Oddalasz się, aż zobaczysz to, czego z łąki zobaczyć się nie da: drogi, po których to wszystko krąży.'
      ],
      podpis: 'Odjazd w skali wzdłuż osi radiantu: Ziemia w prawdziwej wielkości, gwiazdy na swoich miejscach, odległość rośnie logarytmicznie. Gdy Ziemia w kadrze ma mniej niż dwa piksele średnicy, zastępuje ją znacznik.',
      przypisy: [],
      scena: 'orbity', strefa: [0, 0, 0, RZ],
      przejscie: 'most',                                          // te same gwiazdy w tym samym miejscu kadru: szew na radiancie
      ujecie: { ruch: 'dolly-out: tyłem wzdłuż osi radiantu, od Ziemi tuż pod kamerą do dziesięciu odległości Ziemi od Słońca',
        tor: W_TOR, cel: W_CEL, fov: Z_FOV, komp: Z_KOMP, czas: W_CZAS, blisko: [5e-6, BLISKO_SILNIKA] },
      film: { wersy: [1, 2, 5] },
      zestawy: ORBITY,
      ustaw: function (c, z) { z.orbity.ustaw({ orbity: 0, znaczniki: 0 }); },
      zbuduj: zbudujWstecz
    },
    {
      klucz: 'orbita', czesc: R6, tytul: 'Kometa, która tędy nie przechodzi',
      narracja: [
        'Nazywa się 8P/Tuttle, a jej jądro, bryła lodu i pyłu, ma 4,5 kilometra średnicy. Okrąża Słońce raz na 13,6 roku po wydłużonej pętli.',
        'Jej pętla stoi do drogi Ziemi prawie na sztorc: jest pochylona o 55 stopni.',
        'W grudniu 2026 roku komety tu nie ma. Jest po drugiej stronie pętli, 10 razy dalej od Słońca niż Ziemia, i wciąż się oddala.',
        'Tak daleko od Słońca kometa nie ma warkocza. To ciemna, zamarznięta bryła.'
      ],
      podpis: 'Odległości w skali: pętla komety i droga Ziemi z elementów orbit, kometa w położeniu z grudnia. Słońce, Ziemia i kometa jako znaczniki, bo w tej skali byłyby niewidoczne.',
      przypisy: [4, 5],
      scena: 'orbity', strefa: GEO.slonce.concat([1]),
      przejscie: 'dojazd',
      ujecie: { ruch: 'arc: łuk wokół pętli od widoku z ukosa do widoku wzdłuż linii węzłów — pętla staje na sztorc',
        tor: O_LUK.map(function (a) { return v3(O_SRODEK, kierunekLuku(a), -O_ODL); }), cel: O_SRODEK, fov: 40, czas: 22, komp: [0, 0] },
      film: { wersy: [0, 2, 3] },
      zestawy: ORBITY,
      ustaw: function (c, z) { z.orbity.ustaw({}); },
      zbuduj: zbudujOrbite
    },
    {
      klucz: 'tuz-obok', czesc: R7, tytul: 'Tuż obok',
      narracja: [
        'Znajdź miejsce, w którym pętla komety podchodzi najbliżej drogi Ziemi. Nie przecinają się. Między nimi zostaje przerwa szeroka na 14 milionów kilometrów, 35 razy tyle, ile dzieli Ziemię od Księżyca.',
        'Ziemia nigdy nie wjeżdża na tor komety. Mija go bokiem.',
        'Pył komety tu jest. Skoro kometa tędy nie przechodzi, to skąd się wziął?'
      ],
      podpis: 'Odległości w skali, ciała powiększone. Orbita Księżyca w skali, odcinek do najbliższego punktu pętli komety policzony z jej elementów.',
      przypisy: [5],
      scena: 'orbity', strefa: [0, 0, 0, RZ * POW_ZIEMI * 3],
      przejscie: 'dojazd',
      ujecie: { ruch: 'arc: łuk wokół przerwy między drogami — z każdej strony to dwie osobne linie',
        tor: [-24, 0, 24].map(function (a, i) { return v3(T_SRODEK, obrocWokol(T_WIDOK, T_EN, a), -[2.7, 2.5, 2.3][i]); }), cel: T_SRODEK, fov: 32, czas: 22, komp: [0, 0] },
      film: { wersy: [3, 5, 6] },
      zestawy: ORBITY,
      ustaw: function (c, z) { z.orbity.ustaw({ odcinek: 0 }); },
      zbuduj: zbudujTuzObok
    },
    {
      klucz: 'stulecia', czesc: R8, tytul: 'Sześć stuleci',
      narracja: [
        'Za każdym razem, gdy kometa wraca w pobliże Słońca, zostawia za sobą pył. Okruchy ruszają prawie tą samą pętlą co ona, ale nie zostają na niej na zawsze, bo rządzi nimi Jowisz.',
        'Trzyma je w rytmie: na każde 14 swoich okrążeń Słońca pozwala im zrobić 12.',
        'Pył uwięziony w swoim nie rozsypuje się wzdłuż orbity, tylko trzyma się w pasmach. Jego pętla powoli się zsuwa i po mniej więcej sześciu stuleciach jej najbliższy Słońcu punkt schodzi na drogę Ziemi.',
        'Dlatego najgęstszy pył trafia w Ziemię wtedy, gdy komety dawno tu nie ma: około sześciu lat po jej powrocie, kiedy ona jest na dalekim końcu pętli.',
        'W grudniu 1945 roku w Ziemię trafił pył, który kometa zostawiła w roku 1392.'
      ],
      podpis: 'Schemat: pasma pyłu między pętlą komety a strugą i ich zsuwanie, przyspieszone; orbity Jowisza i komety oraz rytm pyłu z pracy o śladach pyłu komety.',
      przypisy: [7],
      scena: 'orbity', strefa: GEO.slonce.concat([1]),
      przejscie: 'dojazd',
      ujecie: { ruch: 'dolly-in: od Jowisza i całej pętli do przerwy przy Ziemi, gdzie pasmo pyłu schodzi z pętli komety na drogę Ziemi',
        tor: [v3(O_SRODEK, kierunekLuku(82), -200), v3(T_SRODEK, obrocWokol(T_WIDOK, T_EN, -30), -45), v3(T_SRODEK, T_WIDOK, -3.0)],
        cel: [O_SRODEK, L.mieszaj3(O_SRODEK, T_SRODEK, 0.85), T_SRODEK],
        fov: [40, 36], czas: 24, komp: [0, 0] },
      zestawy: ORBITY,
      film: { wersy: [0, 4, 5] },
      // pasma od „zostawia za sobą pył” (w nagraniu 4,8–6,7 s wersu, w tempie tekstu wers trwa 5,4 s), zsuwanie od
      // „Jego pętla powoli się zsuwa”
      zdarzenia: { pyl: { wers: 0, po: 4.4 }, zsuw: { wers: 4, po: 0.5 } },
      ustaw: function (c, z) { z.orbity.ustaw({ planeta: 1, slady: { odkryte: 0, zsuw: 0, zsuwKrycie: 0 } }); },
      zbuduj: zbudujStulecia
    },
    {
      klucz: 'struga', czesc: R9, tytul: 'Ziemia wchodzi w strugę',
      narracja: [
        'Zobacz więc drugą drogę, tę, której z łąki nie widać: strugę pyłu. Biegnie podobnie jak pętla komety, ale obok niej, i to ona, nie kometa, przechodzi przez drogę Ziemi.',
        'Ziemia wjeżdża w strugę 17 grudnia i wyjeżdża z niej 26. Przez te dni pokonuje 26 milionów kilometrów. Tnie strugę na ukos, więc sama struga jest węższa: ma w poprzek około 21 milionów kilometrów.',
        'Czasem trafia się w strudze pasmo dużo gęstsze, jeden z tych sześćsetletnich śladów. Wtedy jest wybuch.'
      ],
      podpis: 'Szerokość strugi w skali, gęstość umowna: cząstek ubywa od osi, gęstsze pasmo opisane latami wybuchów. Ziemia powiększona, jej droga przez strugę w dniach aktywności roju.',
      przypisy: [1, 6],
      scena: 'orbity', strefa: [0, 0, 0, GEO.strugaPromien],
      przejscie: 'dojazd',
      ujecie: { ruch: 'arc: wolny łuk wokół drogi Ziemi — od boku strugi do kierunku nieba łąki; Ziemia przejeżdża przez strugę w poprzek kadru',
        tor: Array.from({ length: S_PUNKTY }, function (_, i) {
          var f = i / (S_PUNKTY - 1);
          return v3(S_SRODEK, obrocWokol(S_WIDOK, T_TZ, S_LUK[0] + (S_LUK[1] - S_LUK[0]) * f), -(S_ODL[0] + (S_ODL[1] - S_ODL[0]) * f));
        }), cel: S_SRODEK, fov: 36, czas: 22, komp: [0, 0] },
      zestawy: ORBITY,
      film: { wersy: [0, 1, 2] },
      zdarzenia: { jazda: { wers: 2, po: 0 } },                    // Ziemia rusza pod „Ziemia wjeżdża w strugę 17 grudnia”
      ustaw: function (c, z) { z.orbity.ustaw(stanStrugi(0, GEO.okno.od)); },
      zbuduj: zbudujStruge
    },
    {
      klucz: 'ile', czesc: R10, tytul: 'Ile naprawdę',
      narracja: [
        'W kalendarzach przy Ursydach stoi liczba 10: dziesięć meteorów na godzinę.',
        'Na twojej łące radiant stoi niżej, 41 stopni nad horyzontem. Pod naprawdę ciemnym niebem zobaczyłbyś stąd około 7 kresek na godzinę, a nad ranem, gdy radiant się wzniesie, do 9. Przy Księżycu takim jak tej nocy zostaje mniej więcej jedna. Jedna na godzinę.',
        'A w noc wybuchu, takiego jak w 1986 roku, z tej samej łąki pod ciemnym niebem widziałbyś 80 kresek na godzinę: jedną co 45 sekund.'
      ],
      podpis: 'Ta sama łąka pod trzema niebami: ciemnym, przy pełni i w noc wybuchu; smugi na godzinę policzone wzorem na widoczne meteory. Kadr poglądowy: czekanie przyspieszone tak samo pod każdym niebem.',
      przypisy: [1, 3, 10],
      scena: 'laka', strefa: STREFA_CZLOWIEKA,
      przejscie: 'most',                                          // z nieba orbit (całe, w nieskończoności) na to samo niebo łąki
      ujecie: statyw('pan: statyw, kadr przesuwa się wolno wzdłuż lasu', wPrzod(ILE_START.alt, ILE_START.az, CEL_LAKI), wPrzod(22, 4, CEL_LAKI), 49),
      zestawy: LAKA,
      film: { wersy: [2, 3, 5] },                                  // kotwice trzech nieb
      zdarzenia: { ciemne: { wers: 2, po: 0.3 }, pelnia: { wers: 3, po: 0.3 }, wybuch: { wers: 5, po: 0.3 } },
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: zbudujTrzyNieba
    },
    {
      klucz: 'ksiezyc', czesc: R11, tytul: 'Księżyc',
      narracja: [
        'Sprawca wisi za twoimi plecami. Zadrzyj głowę i poprowadź wzrok przez sam środek nieba na drugą stronę. Tam, wysoko nad południem, świeci Księżyc, tej nocy oświetlony w 98 procentach. Słabych meteorów jest dużo więcej niż jasnych i to one giną w jego poświacie pierwsze.',
        'W 2026 roku nie ma przed nim ucieczki: świeci całą noc i zachodzi dopiero, gdy już świta. Ale Księżyc co roku jest gdzie indziej. W noc maksimum w 2027 roku jest oświetlony w 21 procentach, w 2028 w 36, w 2029 znów w 97, a w 2030 zaledwie w 5.'
      ],
      podpis: 'Ta sama łąka: kadr obraca się od radiantu do Księżyca, a człowiek staje pod światło. Tarcza Księżyca powiększona, nie w skali, jej położenie i faza z obliczeń. Plansza liczy najbliższe maksimum i Księżyc nad Warszawą z zegara urządzenia; liczba smug przy Księżycu to szacunek.',
      przypisy: [1, 5],
      scena: 'laka', strefa: STREFA_CZLOWIEKA,
      przejscie: 'dojazd',
      ujecie: { ruch: 'tilt: kadr obraca się od radiantu łukiem przez środek nieba do Księżyca, kamera schodzi nisko przed człowieka',
        tor: K_TOR, cel: K_CEL, fov: [49, K_FOV], czas: 12, komp: [[0, 0], K_KOMP] },
      film: { wersy: [0, 2, 5] },
      zestawy: LAKA,
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: zbudujKsiezyc
    },
    {
      klucz: 'klamra', czesc: R12, tytul: 'Jak spojrzeć samemu',
      narracja: [
        'Wróć na łąkę. Ta sama północ nad lasem, ten sam niecały Mały Wóz. Teraz wiesz, na co patrzysz.',
        'Znajdź Gwiazdę Polarną, od niej Mały Wóz, a na jego drugim końcu Kochaba.',
        'Księżyc zostaw poza polem widzenia.',
        'I daj sobie czas.',
        'To poczta od komety, która sama nigdy tędy nie przejdzie: okruchy zgubione setki lat temu, doręczane po jednym, w grudniową noc, temu, kto akurat patrzy na północ.'
      ],
      podpis: 'Ta sama łąka i ten sam kadr na północ co na początku. Kadr poglądowy: czekanie przyspieszone, smuga leci w prawdziwym tempie.',
      przypisy: [1, 2],
      scena: 'laka', strefa: STREFA_CZLOWIEKA,
      // dojazd z kadru przed człowiekiem na statyw za jego plecami: kamera obchodzi strefę człowieka po łuku (mieszajWokol)
      przejscie: 'dojazd',
      ujecie: statyw('tilt: ten sam statyw, kadr znów wolno unosi się nad las', NA_POLNOC[0], NA_POLNOC[1], 49),
      zestawy: LAKA,
      film: { wersy: [3, 5, 6] },
      zdarzenia: { smuga: { wers: 6, po: 5.5 } },                 // smuga pod „doręczane po jednym”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: function (c) {
        var w = jednaSmuga(c, ZIARNA.klamra);
        w.etykiety = w.etykiety.concat([etykietaGwiazdy(c.zestaw('niebo'), 'Polaris', 'Polarna'), etykietaGwiazdy(c.zestaw('niebo'), 'Kochab', 'Kochab'),
          { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: 'radiant' }]);
        return w;
      }
    }
  ];
  // Wymowa dla lektora (zadanie 15): klucz = DOKŁADNY tekst zdania narracji, wartość = tekst czytany (liczby słownie,
  // nazwa komety fonetycznie, interpunkcja dla syntezy). Przypięta do tekstu zdania, nie do jego numeru: po zmianie
  // zdania wymowa zostaje osierocona i wczytanie definicji kończy się wyjątkiem (inaczej nagranie byłoby „aktualne”,
  // a lektor mówiłby co innego niż napis); zmiana klucza bez wartości — liczby napisu ≠ liczby tekstu czytanego
  // (test/zjawiska-ursydy.test.js). Z niej powstaje `krok.wymowa` (kontrakt silnika: indeks zdania od 0 → tekst czytany).
  var WYMOWA = {
    'Jest noc z 22 na 23 grudnia 2026 roku, kilka minut po jedenastej.': 'Jest noc z dwudziestego drugiego na dwudziestego trzeciego grudnia dwa tysiące dwudziestego szóstego roku, kilka minut po jedenastej.',
    'Samolot, który mruga na tym samym niebie, leci około 11 kilometrów nad ziemią.': 'Samolot, który mruga na tym samym niebie, leci około jedenastu kilometrów nad ziemią.',
    'Stacja kosmiczna krąży na wysokości około 400 kilometrów.': 'Stacja kosmiczna krąży na wysokości, około czterystu kilometrów.',
    'Meteory świecą pomiędzy nimi: od 120 do 80 kilometrów nad ziemią.': 'Meteory świecą pomiędzy nimi: od stu dwudziestu do osiemdziesięciu kilometrów nad ziemią.',
    'Taki okruch wpada w powietrze z prędkością 33 kilometrów na sekundę.': 'Taki okruch wpada w powietrze z prędkością trzydziestu trzech kilometrów na sekundę.',
    'W czasie jednej klatki filmu, jednej sześćdziesiątej sekundy, przelatuje 550 metrów.': 'W czasie jednej klatki filmu, jednej sześćdziesiątej sekundy, przelatuje pięćset pięćdziesiąt metrów.',
    'Nazywa się 8P/Tuttle, a jej jądro, bryła lodu i pyłu, ma 4,5 kilometra średnicy.': 'Nazywa się osiem pe Tatl, a jej jądro, bryła lodu i pyłu, ma cztery i pół kilometra średnicy.',
    'Okrąża Słońce raz na 13,6 roku po wydłużonej pętli.': 'Okrąża Słońce raz na trzynaście i sześć dziesiątych roku po wydłużonej pętli.',
    'Jej pętla stoi do drogi Ziemi prawie na sztorc: jest pochylona o 55 stopni.': 'Jej pętla stoi do drogi Ziemi prawie na sztorc: jest pochylona o pięćdziesiąt pięć stopni.',
    'W grudniu 2026 roku komety tu nie ma.': 'W grudniu dwa tysiące dwudziestego szóstego roku komety tu nie ma.',
    'Jest po drugiej stronie pętli, 10 razy dalej od Słońca niż Ziemia, i wciąż się oddala.': 'Jest po drugiej stronie pętli, dziesięć razy dalej od Słońca niż Ziemia, i wciąż się oddala.',
    'Między nimi zostaje przerwa szeroka na 14 milionów kilometrów, 35 razy tyle, ile dzieli Ziemię od Księżyca.': 'Między nimi zostaje przerwa szeroka na czternaście milionów kilometrów, trzydzieści pięć razy tyle, ile dzieli Ziemię od Księżyca.',
    'Trzyma je w rytmie: na każde 14 swoich okrążeń Słońca pozwala im zrobić 12.': 'Trzyma je w rytmie: na każde czternaście swoich okrążeń Słońca pozwala im zrobić dwanaście.',
    'W grudniu 1945 roku w Ziemię trafił pył, który kometa zostawiła w roku 1392.': 'W grudniu tysiąc dziewięćset czterdziestego piątego roku w Ziemię trafił pył, który kometa zostawiła w roku tysiąc trzysta dziewięćdziesiątym drugim.',
    'Ziemia wjeżdża w strugę 17 grudnia i wyjeżdża z niej 26.': 'Ziemia wjeżdża w strugę siedemnastego grudnia i wyjeżdża z niej dwudziestego szóstego.',
    'Przez te dni pokonuje 26 milionów kilometrów.': 'Przez te dni pokonuje dwadzieścia sześć milionów kilometrów.',
    'Tnie strugę na ukos, więc sama struga jest węższa: ma w poprzek około 21 milionów kilometrów.': 'Tnie strugę na ukos, więc sama struga jest węższa: ma w poprzek około dwudziestu jeden milionów kilometrów.',
    'W kalendarzach przy Ursydach stoi liczba 10: dziesięć meteorów na godzinę.': 'W kalendarzach przy Ursydach stoi liczba dziesięć: dziesięć meteorów na godzinę.',
    'Na twojej łące radiant stoi niżej, 41 stopni nad horyzontem.': 'Na twojej łące radiant stoi niżej, czterdzieści jeden stopni nad horyzontem.',
    'Pod naprawdę ciemnym niebem zobaczyłbyś stąd około 7 kresek na godzinę, a nad ranem, gdy radiant się wzniesie, do 9.': 'Pod naprawdę ciemnym niebem zobaczyłbyś stąd około siedmiu kresek na godzinę, a nad ranem, gdy radiant się wzniesie, do dziewięciu.',
    'A w noc wybuchu, takiego jak w 1986 roku, z tej samej łąki pod ciemnym niebem widziałbyś 80 kresek na godzinę: jedną co 45 sekund.': 'A w noc wybuchu, takiego jak w tysiąc dziewięćset osiemdziesiątym szóstym roku, z tej samej łąki pod ciemnym niebem widziałbyś osiemdziesiąt kresek na godzinę: jedną co czterdzieści pięć sekund.',
    'Tam, wysoko nad południem, świeci Księżyc, tej nocy oświetlony w 98 procentach.': 'Tam, wysoko nad południem, świeci Księżyc, tej nocy oświetlony w dziewięćdziesięciu ośmiu procentach.',
    'W 2026 roku nie ma przed nim ucieczki: świeci całą noc i zachodzi dopiero, gdy już świta.': 'W dwa tysiące dwudziestym szóstym roku nie ma przed nim ucieczki: świeci całą noc i zachodzi dopiero, gdy już świta.',
    'W noc maksimum w 2027 roku jest oświetlony w 21 procentach, w 2028 w 36, w 2029 znów w 97, a w 2030 zaledwie w 5.': 'W noc maksimum w dwa tysiące dwudziestym siódmym roku jest oświetlony w dwudziestu jeden procentach, w dwa tysiące dwudziestym ósmym w trzydziestu sześciu, w dwa tysiące dwudziestym dziewiątym znów w dziewięćdziesięciu siedmiu, a w dwa tysiące trzydziestym zaledwie w pięciu.',
    // zdanie bez liczb po nieudanych syntezach (urwane): zmieniona tylko interpunkcja
    'Stąd Ursydy.': 'Stąd: Ursydy.'
  };
  (function () {
    var uzyte = {};
    kroki.forEach(function (k) {
      L.podzielNaZdania(k.narracja).forEach(function (z, i) {
        if (!Object.prototype.hasOwnProperty.call(WYMOWA, z)) return;
        (k.wymowa = k.wymowa || {})[i] = WYMOWA[z];
        uzyte[z] = true;
      });
    });
    Object.keys(WYMOWA).forEach(function (z) {
      if (!uzyte[z]) throw new Error('Ursydy: wymowa bez zdania w narracji: „' + z + '” — popraw klucz ORAZ tekst czytany, potem nagraj wers (scripts/gen-lektor.mjs)');
    });
  })();
  // Kadr smoke (`tPogl`): chwila z kotwicy zdarzenia kroku (smuga w locie, nakładka z przedłużeniami, noc wybuchu).
  var POGL = { laka: ['smuga', 0.3], skad: ['wstecz', 4], ziarenko: ['smuga', 0.45], ile: ['wybuch', 7.7], klamra: ['smuga', 0.3],
    stulecia: ['zsuw', 6], struga: ['jazda', S_JAZDA / 2] };
  kroki.forEach(function (k) { var p = POGL[k.klucz]; if (p) k.tPogl = L.zdarzeniaKroku(k)[p[0]] + p[1]; });

  /* =====================================================================
     Źródła (13 pozycji z sekcji „Źródła” artykułu, w tej samej kolejności) i pozycja o głosie lektora
     ===================================================================== */
  // Nagrania lektora (zjawiska/lektor/ursydy/, publiczne od zadania 17): głos i jego przypisanie. `atrybucja` = DOSŁOWNIE
  // pole `attribution` głosu z GET http://192.168.0.207:9002/voices (serwer XTTS, odczyt 20.12.2026) — jedno źródło
  // tekstu pozycji źródeł niżej; `glos` = głos z czasy.json (pilnuje test rejestru w test/zjawiska-lektor.test.js).
  var LEKTOR = {
    glos: 'Gawędziarka',
    atrybucja: [
      'Barwa uśredniona z mówców korpusu Multilingual LibriSpeech (CC BY 4.0), nagrania LibriVox.',
      'Sposób mówienia uśredniony z nagrań Wolnych Lektur (wolnelektury.pl); czytają: Izabela Budzinowska („Puk z Pukowej Górki”, CC BY-SA 4.0), Aneta Todorczuk („Król Maciuś na wyspie bezludnej”, Licence Art Libre 1.3), Katarzyna Faszczewska („Król Maciuś Pierwszy”, Licence Art Libre 1.3), Masza Bogucka („Eneida”, Licence Art Libre 1.3), Paulina Chruściel („Zwierzęta i ludzie w baśniach i legendach dawnej Północy”, CC BY-SA 4.0), Magdalena Gaweł („Nad Niemnem, tom trzeci”, Licence Art Libre 1.3)'
    ]
  };
  // Pozycja o głosie: zdanie o syntezie + każdy wpis atrybucji dosłownie. Odnośnik tylko do adresu, który stoi w samym
  // tekście atrybucji (domena w nawiasie, np. „(wolnelektury.pl)”) — żadnych adresów dopisanych z pamięci.
  function zrodloGlosu(lk) {
    var opis = 'Lektor: synteza mowy XTTS, głos „' + lk.glos + '” zbudowany przez autora strony. ' + lk.atrybucja.join(' ');
    var linki = [];
    lk.atrybucja.forEach(function (a) {
      (a.match(/\(([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})\)/g) || []).forEach(function (m) {
        var dom = m.slice(1, -1);
        if (!linki.some(function (l) { return l.tekst === dom; })) linki.push({ tekst: dom, url: 'https://' + dom + '/' });
      });
    });
    return linki.length ? { opis: opis, linki: linki } : { opis: opis };
  }
  function zrodlo(opis, url) { return { opis: opis, linki: [{ tekst: url.replace(/^https:\/\//, '').split('/')[0], url: url }] }; }
  var zrodla = [
    zrodlo('International Meteor Organization, Meteor Shower Calendar 2026', 'https://www.imo.net/files/meteor-shower/cal2026.pdf'),
    zrodlo('International Meteor Organization, Meteor Shower Calendar 2027', 'https://www.imo.net/files/meteor-shower/cal2027.pdf'),
    zrodlo('IMO, słowniczek (definicja ZHR)', 'https://www.imo.net/resources/glossary/'),
    zrodlo('NASA JPL Small-Body Database, kometa 8P/Tuttle', 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=8P'),
    zrodlo('NASA JPL Horizons, położenie komety i Księżyca; odległości policzone z tych danych', 'https://ssd.jpl.nasa.gov/horizons/'),
    zrodlo('IAU Meteor Data Center, rój 015 URS; orbita strumienia: Jenniskens i in. 2016, Icarus 266, 331', 'https://ceresiaumdc.ta3.sk/downloads/lists_shw_data/streamestablisheddata.txt'),
    zrodlo('Jenniskens, Lyytinen i in. 2002, „Dust Trails of 8P/Tuttle and the Unusual Outbursts of the Ursid Shower”, Icarus 159, 197–209', 'https://doi.org/10.1006/icar.2002.6855'),
    zrodlo('Miskotte i in. 2020, „Ursids (URS#015) another outburst in 2020?”, eMeteorNews', 'https://www.emeteornews.net/2020/12/17/ursids-urs015-major-or-minor-shower-another-outburst-in-2020'),
    zrodlo('American Meteor Society, pytania i odpowiedzi o meteorach', 'https://www.amsmeteors.org/faq/'),
    zrodlo('Ryabova i Rendtel 2017, wzór na liczbę widocznych meteorów, MNRAS', 'https://arxiv.org/abs/1712.01516'),
    zrodlo('NASA, „What Is the International Space Station?”', 'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-the-international-space-station/'),
    zrodlo('Time, „How High Do Planes Fly?”', 'https://time.com/5309905/how-high-do-planes-fly/'),
    zrodlo('NASA, Basics of Space Flight, rozdział 1', 'https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/'),
    zrodloGlosu(LEKTOR)
  ];

  var definicja = {
    id: 'ursydy',
    tytul: 'Ursydy: pył komety, która tędy nie przechodzi',
    pochodzenie: 'Na podstawie artykułu „Ursydy: pył komety, która tędy nie przechodzi” (opowiedział Bajarz, 20 grudnia 2026). Liczby pochodzą ze źródeł wymienionych wyżej i z obliczeń, które da się powtórzyć.',
    zrodla: zrodla,
    lektor: LEKTOR,         // nagrania lektora w zjawiska/lektor/ursydy/ (ZjawiskaLogika.zrodloLektora: źródło na każdym hoście)
    // zakończenie filmu (recenzja kinowa r1, P1): 4 s kadru po ostatnim wersie, potem 2 s do czerni
    film: { zakonczenie: { trzymaj: 4, czern: 2 } },
    roj: ROJ,
    dane: { niebo: 'geo/sky-data.json' },
    chwila: CHWILA,
    zestawy: zestawy,
    kroki: kroki,
    liczbyKadru: liczbyKadru,
    napisyKadru: napisyKadru,
    smugaZiarenka: smugaZiarenka,
    miejsce: MIEJSCE,
    planszaWTymRoku: planszaWTymRoku,
    kadrKsiezyca: KADR_KSIEZYCA,
    oko: OKO.slice(),
    plakietkaSkad: PLAKIETKA_SKAD.slice(),   // kotwica plakietki nakładki w kroku „skad” (test D3)
    jazdaStrugi: S_JAZDA,               // czas przejazdu Ziemi przez strugę od kotwicy `jazda` [s] (test P4)
    gruntPrzekroju: gruntPrzekroju,     // krycie płaszczyzny przekroju w kroku „atmosfera” z położenia kamery (test B1)
    czlowiek: { pozycja: CZLOWIEK.slice(), strefa: STREFA_CZLOWIEKA.slice() },
    // wersy do nagrania lektora [{ id, tekst, wymowa }] (scripts/gen-lektor.mjs, scripts/odsluch-lektor.mjs)
    wszystkieWersy: function () { return L.wersyDoNagran(definicja); }
  };

  if (wNode) module.exports = definicja;
  else root.Zjawiska.rejestruj(definicja);
})(typeof self !== 'undefined' ? self : this);
