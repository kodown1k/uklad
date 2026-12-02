'use strict';
/* Film „klif” (Zejście 1a, Task 4) — 20-sekundowe ujęcie klifu Los Gigantes z pozy zdjęcia 65: zdjęcie w kadrze → przenikanie
   w render terenu w tej samej pozie → brzeg kiedyś → dziś (Task 7) → powolny najazd kamery. Adres
   `#geologia=teneryfa&film=klif[&swiatlo=zdjecie|slonce][&godz=HH:MM]`, hak `?smoke&geologia=teneryfa&film=klif&t=0..1` → marker
   `GEOLOGIA_READY teneryfa film klif`. Teren w barwach skały ze zdjęć (Task 5, GeologiaZejscieSkala), morze z falą i pianą, niebo z chmurami
   i dwa warianty światła z adresu (Task 6: swiatloKlifu).
   Dual-export (R2): w node czysta część — FILMY, DLUGOSC_S, FAZY, faza, kryciaZdjecia, plakietkaZdjecia, najazd, kadrZdjecia,
   HORYZONT_ZDJECIA, HORYZONT_KADRU, WYMIAR_ZDJECIA, PLAKIETKA_ZDJECIA, ATRYBUCJA, swiatloKlifu, GODZ_SLONCA — wymaga tylko film.js
   (zegar, licznik, atrybucja), zdjecia.js, skala.js i (w swiatloKlifu) slonce.js; moduły przeglądarkowe (Teren, GeologiaZejsciePoza,
   KinoKadr, GeologiaScena, GeologiaFale) przez root.* w utworz. skok(ulamek, { maska }) — w smoke klatka z maską: 'niebo' (bez
   kopuły, tło czarne — linia nieba kanwy) albo 'morze' (piksele morza magenta — udział morza w kadrze).

   faza(t) → { nazwa: 'zdjecie' | 'przenikanie' | 'brzeg' | 'dzis', u ∈ [0, 1] } — t [s] przycięte do [0, 20]; granice 0–3 s
     zdjęcie, 3–5 s przenikanie, 5–17 s brzeg (Task 7), 17–20 s dziś; granica należy do fazy, która się w niej zaczyna.
   kryciaZdjecia(t) → 1 w fazie zdjęcia, 1 − smoothstep(u) w przenikaniu, 0 potem.
   plakietkaZdjecia(t) → plakietka „ZDJĘCIE 27.11.2026” widoczna: w fazie zdjęcia i przenikania, gaśnie 2 s po wejściu renderu (5 s).
   najazd(t) → ułamek drogi kamery do celu: w fazie „dziś” liniowo 0 → 0,06 (odległość do celu −6%), wcześniej 0. Cel = pierwsze
     trafienie osi optycznej pozy 65 w teren (marsz co 5 m po siatkach gigantes → lidar → teno → wyspa).
   Task 7 — „tu był brzeg kiedyś → tu jest dziś” (faza brzegu 5–17 s, R19 „tam i z powrotem”):
     czasBrzegu(u) → 5–9 s tMa = 5·smoothstep(3u) (teren odrasta w morze, licznik w tył), 9–17 s tMa = 5·(1 − v)² (klif cofa się);
     tMaKlifu(t) → czasBrzegu(u) w fazie brzegu, poza nią 0 (dziś); zasiegKlifu(tMa) — front lądu chwili [m od dzisiejszego lądu];
     licznik = GeologiaZejscie.licznik(tMaKlifu(t)); plakietka(t) → 'ZDJĘCIE 27.11.2026' (do 5 s), 'REKONSTRUKCJA' (faza brzegu),
     null (dziś). Teren gigantes i lidar = GeologiaZejscieTeren.wysokosci(szkic R18 { klif: 'obwiednia' }, tMa) — dawny ląd do
     800 m w morze o wysokości obwiedni brzegu cofa się do dzisiejszego klifu; w paśmie PAS_ZSZYCIA_M przy brzegu bbox gigantes
     zmiana terenu z lidar (pasZszycia / zszyj — bez szwu dawny/dzisiejszy ląd; tMa 0 = LiDAR co do bitu); teno i wyspa — dziś.
     Siatki liczone od nowa przy zmianie tMa > 1e-4 (dokładnie w 0 i 5,0) do buforów szkicu, wierzchołki i normalne w miejscu.
     liniaDawnegoBrzegu(siatka, stan) → łamane izolinii 0 m przy tMa 5,0 (piksele siatki) — w scenie przerywana linia
     (LineDashedMaterial) na wodzie od LINIA_OD_S (9 s, tMa 5,0) do końca ujęcia, z podpisem PODPIS_LINII (.zs-podpis).
     BLOKI_MA / startBloku(m) / ileBlokow(t) / bloki(t) — na każdym pełnym milionie lat cofania (9–17 s) blok z czoła dawnego klifu
     spada do morza z pyłem i pianą (czysta funkcja t). Task 9: brylaBloku(ziarno = m) → { pozycje [m], indeksy, wymiary } — bryła
     odłamu (ścięta superelipsoida z garbami, klin ku górze; obwiednia w ±15% BLOK_WYM, BRYLA = parametry), w scenie z własnym
     materiałem (materialBloku: pakiety bazalt/ochra i warstwy jak ściana, w układzie bloku — pasy jadą z bryłą). R17/R19: przesuniecieKamery(baza, t) — przenikanie 3–5 s w pozie 65 bez
     ruchu; od 5 s kamera cofa się wstecz wzdłuż poziomego rzutu osi widzenia (do 1,8 km) i w górę (do 40 m) przed odrastającym
     lądem (zawsze ≥ 200 m przed frontem lądu chwili), wraca do pozy 65 w 17 s; orientacja, fov i setViewOffset bez zmian (kadr
     zdjęcia i horyzont na 88% — ten sam rzut, przesunięty środek).
   kadrZdjecia(kadr, wZdj, hZdj) → { x, y, w, h } [px, względem lewego górnego rogu kadru] — zdjęcie w swoim rozmiarze kątowym na
     szerokość kadru; w kadrze z pasami przesunięte pionowo tak, by horyzont morza (HORYZONT_ZDJECIA = 0,745 wysokości zdjęcia —
     pomiar z linii wody; z pozy kotwice.json wychodzi 0,7447, test pilnuje ± 0,002) wypadł na 88% wysokości kadru (Global
     Constraints) — kadr 2.39 pokazuje pas zdjęcia 0,090–0,834 jego wysokości (pasFilmu); w kadrze „pelny” (telefon w pionie)
     wyśrodkowane w pionie, całe w kadrze (R10, Review Focus 4).
   pasFilmu(wZdj, hZdj, proporcja?) → { od, do } — pas kadru 2.39 w ułamkach wysokości zdjęcia (R11: G6 dla właściciela).
     Kamera renderu: fov i proporcja CAŁEGO zdjęcia (kotwice.json: fovPion, 16:9) i setViewOffset na prostokąt kadru w układzie
     zdjęcia — render leży na zdjęciu piksel w piksel w każdym oknie (także niesymetryczny pas 88%).
   GeologiaZejscieKlif.utworz(ctx) → { wejdz(film, opcje), wyjdz(), klatka(dt) → bool, dopasuj(w, h) → kadr, klawisz(key) → bool,
     gotowy(), stan(), skok(ulamek), diagnostyka() } — kontrakt jak GeologiaZejscie (film.js); ctx = { T, renderer, korzen, smoke,
     zap, el, guzik, komunikat, doUkladu, pelnyEkran, dekodujObraz(url) → Promise<{ w, h, rgba }>, wczytajRzezbe(miejsce) }.
     opcje = { swiatlo: 'zdjecie' | 'slonce', godz: 'HH:MM' } (z adresu; Task 6: swiatloKlifu → światło, niebo, cienie).
   swiatloKlifu(wariant, godz) — czysta (Task 6): wariant `zdjecie` (domyślny; pochmurno jak na zdjęciu 65 — światło z nieba,
     kierunkowe ≤ 0,2 · ambient od Słońca za chmurami o 14:26, bez cieni, niebo jasnoszare, pełne chmury) albo `slonce` (Słońce
     27.11.2026 o godz [czas wyspy, domyślnie 13:00 (R14)] z GeologiaSlonce.slonce(ms, 28,25, −16,84): kierunkowe z cieniem z shadowMap
     odświeżaną raz na zmianę światła, niebo błękitne z chmurami kłębiastymi); `slonce` z godziną, o której Słońce jest pod
     horyzontem, odrzuca się do `zdjecie` z komunikatem (stan().oswietlenie.komunikat i komunikat na ekranie).
   stan() → { film: 'klif', t, dlugosc_s, faza, krycieZdjecia, plakietka (tekst | null), pauza, koniec, gotowa, swiatlo, godz (z adresu),
     tMa, obraz: { tMaSiatki, sumaY: [gigantes, lidar], linia: { widoczna, wKadrze, wierzcholki, podpis }, bloki: { ile, widoczne,
     wKadrze, pyl, piana }, msTerenu } (Task 7), kamera.{ przesuniecie, nadTerenem_m, nadLadem, odFrontu_m } (R17),
     oswietlenie (swiatloKlifu: wariant w użyciu, az, el, intensywnosc, ambient, chmury, cien, komunikat, mapaCieni, mapaCieniRozmiar),
     kontekst: 'ok' | 'utracony' (webglcontextlost → komunikat, film stoi), morze: { pole } | null,
     kamera: { poz, cel, gora, fov, najazd } | null, g6, skala: { brzeg } | null, zdjecie: { prostokat }, licznik, dom, kadr }.
   g6 — G6 zmierzone w przeglądarce raz przy budowie sceny: linia nieba RENDERU = maska nieba sceny (osobny przebieg do celu
     1024×576 = rozdzielczość analizy zdjęcia w poza.js: kamera pozy 65 bez najazdu i bez setViewOffset, czyli całe zdjęcie;
     materiał zastępczy MeshBasicMaterial biały, tło czarne, bez mgły; w kolumnie pierwszy od góry wiersz niebędący tłem, y/h);
     linia nieba ZDJĘCIA = GeologiaZejsciePoza.liniaNieba z 65.jpg zdekodowanego bez zarządzania kolorem i zmniejszonego 2×2 do
     1024×576. { rms, n — rmsPrzyciete i kolumny pasu filmu; pasFilmu, pasKadru: { od, do, rmsPrzyciete, kolumnPonadProgiem,
     kolumn, mediana_px, maks_px } — R11: pas kadru filmu 2.39 (pasFilmu(), 0,090–0,834; liczba G6 dla właściciela) i pas z Task 3
     (kotwice.json g6.pasKadru, 0,128–0,872), oba porównywane w smoke z kotwice.json g6.pasFilmu / g6.pasKadru;
     pelne: { rms, rmsPrzyciete, n } — jak kotwice.json rms/rmsPrzyciete/n (pełna szerokość, bezGornejKrawedzi) }; jednostka:
     ułamek wysokości zdjęcia (0,5% wysokości kadru 2.39 = 0,0037).
   Scena (1 j. = 1 km, układ Teren.doLokalnych): siatki terenu od najdokładniejszej, każda próbka wierzchołkiem — gigantes 5 m;
     lidar 10 m z wyciętym obszarem gigantes (R3: komórki całe w bbox gigantes pominięte, zakładka 1 oczka na brzegu z wierzchołkami
     wewnątrz bbox opuszczonymi o 5 m); dalej wstawka rzeźby teno 34 m (wycięty lidar, zakładka opuszczona o 17 m) i rzeźba wyspy
     105 m w oknie ± OKNO_WYSPY_KM wokół kamery (wycięte lidar i teno, zakładka −50 m) — ten sam łańcuch co dopasowanie pozy
     (poza.js, R6), więc linia nieba renderu = linia z node. Bez fartucha (krawędzie lidar przechodzą w teno/wyspę). Krzywizna
     Ziemi z refrakcją (k = 0,13, jak poza.js) wpieczona w wysokości wierzchołków względem pozy 65 — także w taflę morza.
     Komórki morza (≤ 0 m) pod taflą (MORZE_POD_KM). Morze (Task 6): ShaderMaterial (chunki logdepthbuf_*, mgła) — normalne
     z 8 fal kierunkowych (FALE_MORZA, fazy na lekko zaburzonej siatce) i martwej fali skręcającej ku lądowi przy brzegu, barwa głębi = albedo PALETA.morze
     (mediana morza zdjęcia 65), odbicie nieba z pełnego Fresnela (niebo przyciemnione i zabarwione tonią) i kontrast od nachylenia fal, piana w pasie 0–40 m od brzegu; dwie tekstury z siatki gigantes (5 m):
     GeologiaFale.poleFal (kierunek grzbietu, ekspozycja, stromość) i odległość od brzegu (GeologiaScena.odlegloscOdBrzegu, m);
     czas fal = czas ujęcia (skok = wejście wprost). Niebo (Task 6): kopuła z gradientem zenit → horyzont i warstwą chmur
     (fbm w kierunku patrzenia, rzut na pułap chmur, powolny ruch z czasem ujęcia); mgła w barwie horyzontu. Materiał terenu (Task 5): jeden MeshStandardMaterial z onBeforeCompile —
     barwa per piksel z GeologiaZejscieSkala (glsl(): paleta ze zdjęć 65/54, warstwy z falującym upadem, almagre w soczewkach,
     żyły pionowe WSW–ENE, kępy roślin; odniesienie x = brzeg = pierwszy ląd na wschód od kamery) i szum normalnych triplanarnie; stan().skala.brzeg = [x, z] km.
   Zdjęcie: <img class="zs-zdjecie"> w .zs-film (nad canvasem, pod plakietką), krycie z kryciaZdjecia; gotowy() dopiero po
     img.decode() — zrzut w t = 0 ma zdjęcie. Zasoby GPU (geometrie, materiały) powstają przy wejściu i są zwalniane w wyjdz()
     (widok woła je przy zmianie filmu, trybu i przy wyjściu z zakładki); cel maski g6 i jej materiał zwalniane od razu po pomiarze.
     Dane CPU (siatki, linia nieba zdjęcia, rzeźba z widok.js) zostają między wejściami. */
(function (root) {
  var WNODE = typeof module !== 'undefined' && module.exports;
  var F = WNODE ? require('./film.js') : root.GeologiaZejscie;              // zegar, podepnijWidocznosc, licznik, ATRYBUCJA
  var Zdjecia = WNODE ? require('./zdjecia.js') : root.GeologiaZejscieZdjecia;
  var Skala = WNODE ? require('./skala.js') : root.GeologiaZejscieSkala;    // paleta, warstwy, żyły, rośliny (Task 5)

  var FILMY = ['klif'];                             // ten film; rejestr: GeologiaLadowanie.FILMY i MODULY_FILMOW (test)
  var DLUGOSC_S = 20;
  var FAZY = [{ nazwa: 'zdjecie', od: 0, do: 3 }, { nazwa: 'przenikanie', od: 3, do: 5 }, { nazwa: 'brzeg', od: 5, do: 17 },
    { nazwa: 'dzis', od: 17, do: 20 }];
  var PLAKIETKA_PO_S = 2;                           // plakietka zdjęcia gaśnie 2 s po wejściu renderu (start przenikania)
  var NAJAZD = 0.06;                                // faza „dziś”: odległość do celu −6% liniowo
  var ZDJECIE = '65';
  var WYMIAR_ZDJECIA = [2048, 1152];                // zdjecia.json['65'] (test) — prostokąt zdjęcia przed zdekodowaniem
  var PLAKIETKA_ZDJECIA = Zdjecia.opis(ZDJECIE);    // 'ZDJĘCIE 27.11.2026'
  var ATRYBUCJA = F.ATRYBUCJA;                      // 'MDT05-cob1 2008-2015 CC-BY 4.0 scne.es' (= licencja gigantes.json i lidar.json)
  var HORYZONT_ZDJECIA = 0.745;                     // horyzont morza na zdjęciu 65 [ułamek wysokości od góry] — linia wody; poza: 0,7447
  var HORYZONT_KADRU = 0.88;                        // Global Constraints: horyzont na 88% wysokości kadru (morze ≤ 12%)

  function smoothstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  /* ---------- światło ujęcia (Task 6) ---------- */
  // R2: slonce.js jest czysty (wolno go wczytać w node); w przeglądarce GeologiaSlonce ze strony (PLIKI: slonce.js przed klif.js)
  var Slonce = function () { return WNODE ? require('../slonce.js') : root.GeologiaSlonce; };
  var MIEJSCE_SLONCA = { lat: 28.25, lon: -16.84 };    // klif Los Gigantes
  var DZIEN_SLONCA = Date.UTC(2026, 10, 27, 12);        // 27.11.2026 (dzień zdjęć); godzina = czas wyspy (msGodzinyWyspy)
  var GODZ_SLONCA = '13:00';                            // domyślna godzina wariantu `slonce` (R14: Słońce z S — boczne światło na ścianie
                                                        // z kadru; 16:30 = Słońce dokładnie za kamerą, cienie schowane — przez adres)
  var GODZ_ZDJECIA = '14:26';                           // zdjecia.json['65'].czas — Słońce za chmurami w chwili zdjęcia
  // Warianty (barwy sRGB; moce jak w three.js r128 bez physicallyCorrectLights: ściana o albedo a w świetle rozproszonym A
  // ma jasność ≈ a·A, w kierunkowym I — a·I·cos):
  //   zdjecie — pochmurno jak na zdjęciu 65: prawie całe światło z nieba (półsfera niebo/ziemia), kierunkowe ≤ 0,2 · ambient
  //     od strony Słońca za chmurami, bez cieni; niebo jasnoszare, pokrywa chmur prawie pełna (szare masy jaśniejsze i ciemniejsze);
  //   slonce — Słońce 27.11.2026 o godzinie `godz` (az/el z GeologiaSlonce.slonce): kierunkowe z cieniem, barwa cieplejsza
  //     i moc mniejsza przy niskim Słońcu, rozproszone niebieskawe; niebo błękitne z chmurami kłębiastymi.
  var SWIATLO_ZDJECIA = { intensywnosc: 0.24, ambient: 1.2, kolor: '#ffffff', rozproszone: { niebo: '#eef0f2', ziemia: '#b8b9b9' },
    niebo: { zenit: '#a8aeb4', horyzont: '#cdd1d4' }, chmury: 0.95, barwyChmur: { jasna: '#d9dcde', ciemna: '#8e949a' }, mgla_km: [6, 120] };
  var SWIATLO_SLONCA = { ambient: 0.6, moc: [0.5, 1.4], cieplo_el: [0, 35], kolor: ['#ffb070', '#fff4e4'],
    rozproszone: { niebo: '#bcd0ea', ziemia: '#7a6a58' }, niebo: { zenit: '#4876b4', horyzont: '#c3d3e2' }, chmury: 0.45,
    barwyChmur: { jasna: '#f6f6f4', ciemna: '#a3abb6' }, mgla_km: [10, 160] };
  function minutyGodz(g) {
    var m = typeof g === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(g) : null;
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }
  function dwie(n) { return (n < 10 ? '0' : '') + n; }
  function polozenieSlonca(min) {
    var S = Slonce();
    return S.slonce(S.msGodzinyWyspy(DZIEN_SLONCA, min), MIEJSCE_SLONCA.lat, MIEJSCE_SLONCA.lon);
  }
  function mieszajHex(a, b, t) {
    var x = [1, 3, 5].map(function (i) { return parseInt(a.slice(i, i + 2), 16); }), y = [1, 3, 5].map(function (i) { return parseInt(b.slice(i, i + 2), 16); });
    return '#' + x.map(function (v, i) { var c = Math.round(v + (y[i] - v) * t); return (c < 16 ? '0' : '') + c.toString(16); }).join('');
  }
  // swiatloKlifu(wariant, godz) → { wariant, godz, az, el, intensywnosc, ambient, kolor, rozproszone: { niebo, ziemia },
  //   niebo: { zenit, horyzont }, chmury, barwyChmur: { jasna, ciemna }, mgla_km, cien, komunikat } — `slonce` z godziną spoza
  //   dnia (Słońce ≤ 0°) odrzuca się do `zdjecie` z komunikatem; nieznany wariant = `zdjecie`; zła/brak godziny = 13:00 (R14).
  function swiatloKlifu(wariant, godz) {
    var Z = SWIATLO_ZDJECIA, L = SWIATLO_SLONCA;
    if (wariant === 'slonce') {
      var min = minutyGodz(godz);
      if (min === null) min = minutyGodz(GODZ_SLONCA);
      var g = dwie(Math.floor(min / 60)) + ':' + dwie(min % 60), s = polozenieSlonca(min);
      if (s.el > 0) {
        var c = smoothstep((s.el - L.cieplo_el[0]) / (L.cieplo_el[1] - L.cieplo_el[0]));
        return { wariant: 'slonce', godz: g, az: s.az, el: s.el, intensywnosc: L.moc[0] + (L.moc[1] - L.moc[0]) * c, ambient: L.ambient,
          kolor: mieszajHex(L.kolor[0], L.kolor[1], c), rozproszone: { niebo: L.rozproszone.niebo, ziemia: L.rozproszone.ziemia },
          niebo: { zenit: L.niebo.zenit, horyzont: L.niebo.horyzont }, chmury: L.chmury,
          barwyChmur: { jasna: L.barwyChmur.jasna, ciemna: L.barwyChmur.ciemna }, mgla_km: L.mgla_km.slice(), cien: true, komunikat: null };
      }
      var z = swiatloKlifu('zdjecie');
      z.komunikat = 'Słońce 27.11.2026 o ' + g + ' jest pod horyzontem (' + s.el.toFixed(1).replace('.', ',') + '°) — światło jak na zdjęciu.';
      return z;
    }
    var p = polozenieSlonca(minutyGodz(GODZ_ZDJECIA));
    return { wariant: 'zdjecie', godz: GODZ_ZDJECIA, az: p.az, el: p.el, intensywnosc: Z.intensywnosc, ambient: Z.ambient, kolor: Z.kolor,
      rozproszone: { niebo: Z.rozproszone.niebo, ziemia: Z.rozproszone.ziemia }, niebo: { zenit: Z.niebo.zenit, horyzont: Z.niebo.horyzont },
      chmury: Z.chmury, barwyChmur: { jasna: Z.barwyChmur.jasna, ciemna: Z.barwyChmur.ciemna }, mgla_km: Z.mgla_km.slice(), cien: false, komunikat: null };
  }

  function faza(t) {
    t = +t; if (!(t > 0)) t = 0; if (t > DLUGOSC_S) t = DLUGOSC_S;
    for (var i = 0; i < FAZY.length; i++) {
      var f = FAZY[i];
      if (t < f.do || i === FAZY.length - 1) {
        var u = (t - f.od) / (f.do - f.od);
        return { nazwa: f.nazwa, u: u < 0 ? 0 : u > 1 ? 1 : u };
      }
    }
  }
  function kryciaZdjecia(t) {
    var f = faza(t);
    return f.nazwa === 'zdjecie' ? 1 : f.nazwa === 'przenikanie' ? 1 - smoothstep(f.u) : 0;
  }
  function plakietkaZdjecia(t) { t = +t; return !(t >= FAZY[1].od + PLAKIETKA_PO_S); }
  function najazd(t) { var f = faza(t); return f.nazwa === 'dzis' ? NAJAZD * f.u : 0; }

  /* ---------- Task 7: „tu był brzeg kiedyś → tu jest dziś” (czysta część) ---------- */
  var TS_ = function () { return WNODE ? require('./teren-szkic.js') : root.GeologiaZejscieTeren; };
  var BRZEG_MA = 5;                                 // dawny brzeg: ok. 5 mln lat temu (ląd 800 m dalej w morzu, szkic R3)
  var PLAKIETKA_PRZESZLOSCI = 'REKONSTRUKCJA';      // Global Constraints: plakietka przeszłości
  var PODPIS_LINII = 'brzeg ok. 5 mln lat temu';    // podpis przy linii dawnego brzegu (jedna linia, ≤ 30 znaków)
  var BLOKI_MA = [4, 3, 2, 1];                      // na każdym pełnym milionie lat cofania (9–17 s) odpada blok z czoła klifu
  var SZCZYT_U = 1 / 3;                             // R19: faza brzegu „tam i z powrotem” — tMa 0 → 5 do u = 1/3 (9 s), potem 5 → 0
  var LINIA_OD_S = FAZY[2].od + (FAZY[2].do - FAZY[2].od) * SZCZYT_U;   // 9 s: tMa 5,0 — od tej chwili linia dawnego brzegu
  var BLOK = { spadek_s: 1.6, pyl_s: 3.0, pylNarost_s: 0.3, uderzenie: 0.75, piana_s: 2.2 };
  // R17/R19: odsunięcie kamery wzdłuż osi widzenia (ułamek f · wstecz_km w poziomie, f · gora_km w górę): 0 do od_s (zdjęcie
  // i przenikanie 3–5 s w pozie 65, bez ruchu), smoothstep do 1 w pelne_s — kamera cofa się przed lądem odrastającym w morze
  // (zawsze ≥ 200 m przed frontem lądu chwili, zasiegKlifu(tMa)), postój, powrót smoothstep od powrot_s do pozy 65 w do_s (17 s;
  // najazd fazy „dziś” bez zmian)
  // (kadr pozy 65 sięga tylko ok. 26° nad poziom: dawny klif ok. 560 m mieści się w kadrze z ≥ 1,3 km — stąd 1,8 km wstecz;
  // 40 m w górę kładzie linię dawnego brzegu w środek pasa morza kadru, nie na horyzont)
  var ODSUNIECIE = { od_s: 5, pelne_s: 8.5, powrot_s: 13, do_s: 17, wstecz_km: 1.8, gora_km: 0.04 };

  // tMa w fazie brzegu (R19, „tam i z powrotem”): do u = 1/3 teren odrasta w morze — tMa = 5·smoothstep(3u) (licznik w tył),
  // potem klif cofa się — tMa = 5·(1 − v)², v = postęp tej części (wolniej na końcu, ku dziś)
  function czasBrzegu(u) {
    u = +u; if (!(u > 0)) u = 0; if (u > 1) u = 1;
    if (u <= SZCZYT_U) return BRZEG_MA * smoothstep(u / SZCZYT_U);
    var r = 1 - (u - SZCZYT_U) / (1 - SZCZYT_U);
    return BRZEG_MA * r * r;
  }
  // zasięg dawnego lądu w morze w chwili tMa [m od dzisiejszego lądu] — front lądu chwili (szkic: PRZEDLUZENIE_M·(1 − e))
  function zasiegKlifu(tMa) { return TS_().PRZEDLUZENIE_M * (1 - smoothstep((BRZEG_MA - (tMa > 0 ? tMa : 0)) / BRZEG_MA)); }
  // tMa chwili t ujęcia: dziś (0) w zdjęciu, przenikaniu i fazie „dziś”, czasBrzegu(u) w fazie brzegu
  function tMaKlifu(t) { var f = faza(t); return f.nazwa === 'brzeg' ? czasBrzegu(f.u) : 0; }
  // plakietka chwili: zdjęcie (do 5 s), REKONSTRUKCJA w fazie brzegu, potem żadna
  function plakietka(t) {
    if (plakietkaZdjecia(t)) return PLAKIETKA_ZDJECIA;
    return faza(t).nazwa === 'brzeg' ? PLAKIETKA_PRZESZLOSCI : null;
  }
  // chwila [s], w której tMa cofania (9–17 s) mija m mln lat (5·(1 − v)² = m)
  function startBloku(m) { return LINIA_OD_S + (FAZY[2].do - LINIA_OD_S) * (1 - Math.sqrt(m / BRZEG_MA)); }
  function ileBlokow(t) { t = +t; var n = 0; for (var i = 0; i < BLOKI_MA.length; i++) if (t > startBloku(BLOKI_MA[i])) n++; return n; }
  // bloki(t) → [{ tMa, start, postep (spadek 0 → 1, potem pod wodą), pyl, piana (krycie 0..1) }] — czysta funkcja t
  function bloki(t) {
    t = +t; if (!(t > 0)) t = 0;
    return BLOKI_MA.map(function (m) {
      var s = startBloku(m), tau = t - s, B = BLOK, u = tau / B.spadek_s;
      var pyl = tau > 0 && tau < B.pyl_s ? smoothstep(tau / B.pylNarost_s) * (1 - smoothstep((tau - B.pylNarost_s) / (B.pyl_s - B.pylNarost_s))) : 0;
      var ti = tau - B.uderzenie * B.spadek_s;
      var piana = ti > 0 && ti < B.piana_s ? smoothstep(ti / 0.25) * (1 - smoothstep(ti / B.piana_s)) : 0;
      return { tMa: m, start: s, postep: u > 0 ? (u < 1 ? u : 1) : 0, pyl: pyl, piana: piana };
    });
  }
  // R17: ułamek odsunięcia kamery w chwili t (0 = poza 65)
  function odsuniecie(t) {
    var O = ODSUNIECIE; t = +t;
    if (!(t > O.od_s) || t >= O.do_s) return 0;
    if (t < O.pelne_s) return smoothstep((t - O.od_s) / (O.pelne_s - O.od_s));
    if (t <= O.powrot_s) return 1;
    return 1 - smoothstep((t - O.powrot_s) / (O.do_s - O.powrot_s));
  }
  // przesunięcie [km] kamery bazy (GeologiaZejsciePoza.kamera: { poz, cel }) w chwili t: wstecz (f · wstecz_km) wzdłuż poziomego
  // rzutu osi widzenia i w górę (f² · gora_km); orientacja, fov i setViewOffset bez zmian (kadr zdjęcia ten sam — przesuwa się tylko środek rzutu)
  function przesuniecieKamery(baza, t) {
    var f = odsuniecie(t);
    if (!f) return [0, 0, 0];
    var fx = baza.cel[0] - baza.poz[0], fz = baza.cel[2] - baza.poz[2], fl = Math.hypot(fx, fz), w = ODSUNIECIE.wstecz_km * f;
    return [-fx / fl * w, ODSUNIECIE.gora_km * f * f, -fz / fl * w];   // R20: w górę ∝ f² — przy powrocie kamera schodzi szybciej, niż
                                                                      // się zbliża, i linia dawnego brzegu zostaje w kadrze do 15,5 s
  }

  // Zszycie (Task 7): szkic terenu liczony osobno na gigantes (5 m) i lidar (10 m) różni się przy brzegu bbox gigantes (obwiednia
  // z okien przyciętych do siatki, czoło klifu w innym oczku: mediana 20–65 m przy tMa 5,0). W paśmie PAS_ZSZYCIA_M przy brzegu bbox
  // gigantes ZMIANA terenu (teren chwili − LiDAR) przechodzi od zmiany lidar (dwuliniowo, na brzegu) do zmiany gigantes (smoothstep
  // odległości od brzegu) — na brzegu szew jest dokładnie dzisiejszy (LiDAR 5 m − LiDAR 10 m, zakryty zakładką R3), w tMa 0 obie
  // zmiany = 0, więc teren = LiDAR co do bitu (G6 i barwy z Task 4–6 bez zmian).
  var PAS_ZSZYCIA_M = 250;
  // pasZszycia(gig, lid, pas_m) → { n, idx, w, waga, l, tx, ty } — idx: węzły gigantes w paśmie, w: ich waga gigantes [0, 1),
  // waga: waga każdego węzła (1 poza pasmem), l / tx / ty: lewy górny węzeł lidar i ułamki (lon/lat wspólne obu siatek)
  function pasZszycia(gig, lid, pas_m) {
    var b = gig.bbox, c = lid.bbox, w = gig.w, h = gig.h, mx = gig.mNaPikselX || gig.mNaPiksel, my = gig.mNaPikselY || gig.mNaPiksel;
    var waga = new Float32Array(w * h), idx = [], ww = [], l = [], tx = [], ty = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = y * w + x, d = Math.min(x * mx, (w - 1 - x) * mx, y * my, (h - 1 - y) * my), v = smoothstep(d / pas_m);
      waga[i] = v;
      if (v >= 1) continue;
      var lon = b.lonMin + x / (w - 1) * (b.lonMax - b.lonMin), lat = b.latMax - y / (h - 1) * (b.latMax - b.latMin);
      var fx = (lon - c.lonMin) / (c.lonMax - c.lonMin) * (lid.w - 1), fy = (c.latMax - lat) / (c.latMax - c.latMin) * (lid.h - 1);
      var x0 = Math.min(Math.floor(fx), lid.w - 2), y0 = Math.min(Math.floor(fy), lid.h - 2);
      idx.push(i); ww.push(v); l.push(y0 * lid.w + x0); tx.push(fx - x0); ty.push(fy - y0);
    }
    return { n: idx.length, idx: Int32Array.from(idx), w: Float32Array.from(ww), waga: waga, l: Int32Array.from(l), lw: lid.w,
      tx: Float64Array.from(tx), ty: Float64Array.from(ty) };
  }
  // zszyj(pas, hG, LG, hL, LL) → hG (w miejscu, bez alokacji): hG, hL — teren chwili gigantes i lidar [m], LG, LL — LiDAR
  function zszyj(pas, hG, LG, hL, LL) {
    var lw = pas.lw;
    for (var k = 0; k < pas.n; k++) {
      var i = pas.idx[k], a = pas.l[k], tx = pas.tx[k], ty = pas.ty[k];
      var dl = ((hL[a] - LL[a]) * (1 - tx) + (hL[a + 1] - LL[a + 1]) * tx) * (1 - ty) +
        ((hL[a + lw] - LL[a + lw]) * (1 - tx) + (hL[a + lw + 1] - LL[a + lw + 1]) * tx) * ty;
      var dg = hG[i] - LG[i];
      hG[i] = LG[i] + (dl + (dg - dl) * pas.w[k]);
    }
    return hG;
  }

  // Linia dawnego brzegu: izolinia 0 m terenu szkicu w chwili tMa 5,0 (marching squares, łamane sklejone po wspólnych
  // krawędziach oczek). Znak (ląd / morze) z wysokosci(stan, 5); położenie przecięcia na krawędzi oczka z odległości od dzisiejszego
  // lądu (D(5,0) − 1 m − odleglosc, liniowo) — morze LiDAR ma 0 m, więc interpolacja wysokości kładłaby punkt w komórce morza.
  // → [Float64Array [fx0, fy0, fx1, fy1, …]] w pikselach siatki (ułamkowych; wiersz 0 = północ).
  function liniaDawnegoBrzegu(siatka, stan) {
    var TS = TS_(), w = stan.w, h = stan.h, h5 = TS.wysokosci(stan, BRZEG_MA), odl = stan.odleglosc, D = TS.PRZEDLUZENIE_M;
    var wew = function (i) { return h5[i] > 0; };
    // krawędź pozioma (x, y)–(x + 1, y): id 2·(y·w + x); pionowa (x, y)–(x, y + 1): 2·(y·w + x) + 1
    function punkt(id) {
      var k = id >> 1, x = k % w, y = (k - x) / w, j = id & 1 ? k + w : k + 1;
      var a = wew(k) ? k : j, b = a === k ? j : k, ga = D - odl[a], gb = D - odl[b];
      // poziom 1 m po stronie lądu: odległość nie jest liniowa wzdłuż krawędzi — punkt na 800,0 m z interpolacji wypadał o ułamek
      // metra dalej niż dawny ląd
      var u = ga >= 0 && gb < 0 ? Math.max(0, (ga - 1) / (ga - gb)) : 0.5;
      if (a !== k) u = 1 - u;                         // u liczone od rogu k
      return id & 1 ? [x, y + u] : [x + u, y];
    }
    var seg = [], przy = new Map();
    function dodaj(e1, e2) {
      var n = seg.length; seg.push(e1, e2);
      [e1, e2].forEach(function (e) { var l = przy.get(e); if (l) l.push(n); else przy.set(e, [n]); });
    }
    for (var y = 0; y < h - 1; y++) for (var x = 0; x < w - 1; x++) {
      var a = y * w + x, wa = wew(a), wb = wew(a + 1), wc = wew(a + w + 1), wd = wew(a + w);
      if (wa === wb && wb === wc && wc === wd) continue;
      var e0 = 2 * a, e1 = 2 * (a + 1) + 1, e2 = 2 * (a + w), e3 = 2 * a + 1, kr = [];
      if (wa !== wb) kr.push(e0); if (wb !== wc) kr.push(e1); if (wd !== wc) kr.push(e2); if (wa !== wd) kr.push(e3);
      if (kr.length === 2) { dodaj(kr[0], kr[1]); continue; }
      // siodło: środek oczka (średnia D − odleglosc rogów) rozstrzyga, czy przekątna lądu się łączy
      var srodek = (4 * D - odl[a] - odl[a + 1] - odl[a + w + 1] - odl[a + w]) / 4 >= 0;
      if (wa === srodek) { dodaj(e0, e1); dodaj(e2, e3); } else { dodaj(e0, e3); dodaj(e1, e2); }
    }
    var uzyty = new Uint8Array(seg.length / 2), linie = [];
    // od segmentu s idź przez krawędź e do następnego nieużytego segmentu
    function dalej(s, e, lista) {
      for (;;) {
        var l = przy.get(e), nast = -1;
        for (var q = 0; q < l.length; q++) if (l[q] !== s && !uzyty[l[q] / 2]) { nast = l[q]; break; }
        if (nast < 0) return;
        uzyty[nast / 2] = 1;
        e = seg[nast] === e ? seg[nast + 1] : seg[nast];
        lista.push(e); s = nast;
      }
    }
    for (var s = 0; s < seg.length; s += 2) {
      if (uzyty[s / 2]) continue;
      uzyty[s / 2] = 1;
      var przod = [seg[s + 1]], tyl = [];
      dalej(s, seg[s + 1], przod);
      dalej(s, seg[s], tyl);
      var ids = tyl.reverse().concat([seg[s]], przod), out = new Float64Array(ids.length * 2);
      for (var i = 0; i < ids.length; i++) { var p = punkt(ids[i]); out[2 * i] = p[0]; out[2 * i + 1] = p[1]; }
      linie.push(out);
    }
    return linie;
  }
  // R10: kadr „pelny” (telefon pionowo, okno bliskie kwadratu) — zdjęcie wyśrodkowane w pionie (mieści się zawsze: h ≤ 0,84 kadru);
  // kadr z pasami (i bez trybu) — horyzont na 88%
  function kadrZdjecia(kadr, wZdj, hZdj) {
    var w = kadr.w, h = w * hZdj / wZdj;
    var y = kadr.tryb === 'pelny' ? (kadr.h - h) / 2 : HORYZONT_KADRU * kadr.h - HORYZONT_ZDJECIA * h;
    return { x: 0, y: y, w: w, h: h };
  }
  // R11: pas kadru filmu 2.39 (z pasami) w ułamkach wysokości zdjęcia — tu liczy się G6 dla właściciela (kotwice.json g6.pasFilmu)
  function pasFilmu(wZdj, hZdj, proporcja) {
    var r = kadrZdjecia({ w: proporcja || 2.39, h: 1, tryb: 'pasy' }, wZdj, hZdj);
    return { od: -r.y / r.h, do: (1 - r.y) / r.h };
  }

  /* ---------- przeglądarka ---------- */
  var KATALOG = 'geologia/teneryfa/masca/';
  // kamera 1,1 m nad morzem; kadr „pelny” telefonu (R10, zdjęcie w środku) sięga ok. 44° pod poziom i 54° od osi — morze 1,6 m
  // wzdłuż promienia = 0,97 m głębi: przy płaszczyźnie 1 m pas na dole kadru odsłaniał teren pod taflą
  var BLIZEJ_KM = 0.0005, DALEJ_KM = 150;
  var MORZE_POD_KM = -0.02;                         // komórki morza (≤ 0 m) pod taflą
  var MORZE_ROZMIAR_KM = 200, MORZE_ODCINKI = 100;  // tafla wokół kamery (krzywizna wpieczona — horyzont jak w node)
  var KOPULA_KM = 100;                              // kopuła nieba wokół kamery (< DALEJ_KM), rysowana pierwsza, bez zapisu głębi
  // Morze (Task 6): fale kierunkowe [λ m, kąt względem kierunku martwej fali °, nachylenie a·k, faza] — dyspersja głębokiej
  // wody ω = √(g·k); fala krótsza niż ok. 3 px gaśnie (pochodne ekranowe). Przy brzegu (< 300 m) martwa fala skręca ku lądowi:
  // grzbiety równoległe do brzegu (faza od odległości), siła × ekspozycja z poleFal. Piana: pas 0–40 m od brzegu × ekspozycja
  // × stromość (klif — rozbryzg), wzór szumu płynący ku brzegowi i puls grzbietu — wszystko z czasu ujęcia (determinizm).
  var FALE_MORZA = [[70, 0, 0.04, 0.0], [31, -25, 0.05, 1.7], [13, 35, 0.06, 4.1], [5.5, -60, 0.08, 2.3], [2.3, 80, 0.09, 5.2], [1.1, -15, 0.09, 0.9], [0.55, 50, 0.1, 3.3], [0.27, -70, 0.1, 6.0]];
  var FALA_BRZEGU = { l_m: 40, nachylenie: 0.1, pas_m: [60, 300] };
  var PIANA = { pas_m: 40, styk_m: 6, wzor_m: 6 };
  // runda 1: odbicie nieba z pełnym Fresnelem (z bliska ściany fal odchylone od patrzącego łapią niebo — faktura), niebo w odbiciu
  // przyciemnione ODBICIE_MORZA (strojone pod morze zdjęcia 65: dal jak dotąd, bliskie morze z fakturą)
  var ODBICIE_MORZA = 0.25;
  var BARWA_ODBICIA = 0.6;                          // odbicie zabarwione odcieniem toni (zdjęcie 65: pod szarym niebem morze granatowe)
  // runda 1: kontrast od nachylenia fali — ściana fali odchylona od patrzącego odbija wyżej położone, jaśniejsze niebo, zwrócona
  // ku niemu pokazuje ciemną toń; liczony z gradientu fal, które przetrwały filtr ekranowy (z daleka g → 0, dal bez zmian)
  var KONTRAST_FAL = { jasniej: 1.0, ciemniej: 0.35, nachylenie: 0.12 };
  // słońce: mapa cieni 4096² (ok. 3 m/teksel, ok. 128 MB z głębią); runda 1 (R16): na małym ekranie (pointer: coarse albo krótszy
  // bok okna < 900 px — okno 1600×900 dostaje 4096²) 2048² (ok. 32 MB, 6 m/teksel), zawsze ≤ maxTextureSize
  var CIEN = { mapa: 4096, mapaMala: 2048, malyBok_px: 900, pol_km: 6, dalej_km: 40, przed_km: 2.5, bias: -0.0002, normalBias: 0.003 };
  var OKNO_WYSPY_KM = 20;                           // rzeźba wyspy (105 m) w oknie ± 20 km wokół kamery (kadr i tło)
  var OPUSZCZENIE_KM = { lidar: 0.005, teno: 0.017, wyspa: 0.05 };  // zakładka szwu (R3: lidar 5 m; dalsze — pół oczka)
  var REFRAKCJA = 0.13, R_ZIEMI_M = 6371000;        // jak poza.js (k = 0,13)
  var SPADEK_KM = (1 - REFRAKCJA) / (2 * R_ZIEMI_M) * 1000;   // spadek [km] = d_km² · SPADEK_KM
  var MASKA = { w: 1024, prog: 127 };               // maska nieba g6: rozdzielczość analizy zdjęcia (poza.js SZEROKOSC_ANALIZY)
  var CEL = { krok_km: 0.005, max_km: 10, zapas_km: 2 };
  var BRZEG = { krok_km: 0.005, max_km: 3, zapas_km: 0.4 };   // brzeg = pierwszy ląd na wschód od kamery (odniesienie żył i upadu)
  // Task 7: teren w czasie liczony od nowa, gdy tMa zmieniło się o więcej niż PROG_TMA (dokładnie w 0 i w 5,0 — jak film.js)
  var PROG_TMA = 1e-4;
  // linia dawnego brzegu: przerywana (LineDashedMaterial, kreska/przerwa w km sceny), nad wodą; trzy kopie przesunięte w górę
  // o ułamek metra — WebGL rysuje linię zawsze 1 px, kopie dają ok. 3 px z 0,3–1 km, a z daleka zlewają się w jedną
  var LINIA = { kolor: 0xf6e7c1, krycie: 0.95, kreska_km: 0.03, przerwa_km: 0.018, nad_km: 0.0005, kopie_km: [0, 0.0004, 0.0008],
    podpisX: 0.28, podpisSonda: 4 };
  // bloki z czoła klifu: azymut względem osi kamery [°] (rozrzut w kadrze), wymiary [m], odsuw od ściany i wychył w czasie spadku
  var BLOK_AZ = [-14, 9, -4, 16];
  // R20: czoło dawnego lądu jest pochyłe (rampa 150 m) — blok startuje 90 m za krawędzią zasięgu (ok. 2/3 wysokości obwiedni)
  // i odsuwa się 140 m, czyli spada za krawędź, do wody
  var BLOK_WYM = { szer_m: 70, wys_m: 110, gl_m: 40, odsuw_m: 140, wychyl_st: 80, wglab_m: 90 };
  // pył (z czoła, wzdłuż toru spadku) i piana (pierścień na wodzie w miejscu uderzenia): cząstek na blok, rozmiary [m]
  var PYL = { n: 48, rozrost_m: [8, 60], wznios_m: 25, rozmiar_m: [15, 40], krycie: [0.25, 0.6], kolor: [0.62, 0.57, 0.49] };
  var PIANA_BLOKU = { n: 40, promien_m: [6, 50], rozmiar_m: [8, 22], krycie: 0.85, nad_m: 0.5, kolor: [0.86, 0.88, 0.89] };

  // Task 9: bryła bloku — odłam czoła klifu, nie prostopadłościan. Ikosfera (podzial: 2 → 162 wierzchołki, 320 trójkątów)
  // rozdęta do superelipsoidy (|x|^wykladnik — pełniejsza od kuli), z garbami (garby: kierunki i amplitudy z ziarna, ostrość = wykładnik cosinusa) i drganiem promienia, ścięta płaszczyznami
  // spękań (ciecia: losowe normalne, odsunięcie od środka w promieniach — płaskie ściany odłamu, żadna przez całą bryłę),
  // potem płyta BLOK_WYM: grubość (z) maleje ku górze o zwezenie (klin odspojony od ściany), pochylenie x o pochyl·y,
  // i skala osi do BLOK_WYM · (1 ± tolerancja) — obwiednia w ±15% wymiarów (test).
  var BRYLA = { podzial: 2, wykladnik: 0.5, garby: 6, garb: [0.04, 0.12], ostrosc: 3, drganie: 0.04, ciecia: 9, ciecie: [0.6, 0.85],
    sylwetka: 0.35, zwezenie: 0.5, pochyl: 0.14, tolerancja: 0.08 };
  // generator z ziarnem (mulberry32) — deterministyczny w node i w przeglądarce
  function losBryly(ziarno) {
    var a = (Math.imul((ziarno | 0) + 0x9e3779b9, 0x85ebca6b) ^ 0x2545f491) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // ikosfera jednostkowa: { v: [[x, y, z]], f: [[a, b, c]] } (trójkąty CCW na zewnątrz), każdy podział dzieli trójkąt na 4
  function ikosfera(podzial) {
    var t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    var norm = function (p) { var l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
    v = v.map(norm);
    for (var s = 0; s < podzial; s++) {
      var srodki = {}, nf = [];
      var srodek = function (a, b) {
        var k = a < b ? a + '_' + b : b + '_' + a;
        if (srodki[k] === undefined) { srodki[k] = v.length; v.push(norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2])); }
        return srodki[k];
      };
      f.forEach(function (tr) {
        var ab = srodek(tr[0], tr[1]), bc = srodek(tr[1], tr[2]), ca = srodek(tr[2], tr[0]);
        nf.push([tr[0], ab, ca], [tr[1], bc, ab], [tr[2], ca, bc], [ab, bc, ca]);
      });
      f = nf;
    }
    return { v: v, f: f };
  }
  // brylaBloku(ziarno) → { pozycje: Float32Array [m] (x szerokość, y wysokość, z grubość — lokalne +z ku morzu, środek obwiedni
  // w 0), indeksy: Uint16Array (trójkąty CCW na zewnątrz), wymiary: [x, y, z] [m] obwiedni, przelom: Float32Array (1 = wierzchołek
  // na płaszczyźnie cięcia — świeży przełam, w scenie ciemniejszy bazalt) } — czysta, deterministyczna
  function brylaBloku(ziarno) {
    var B = BRYLA, W = BLOK_WYM, los = losBryly(ziarno), ik = ikosfera(B.podzial);
    // superelipsoida (|x|^e): pełniejsza od kuli — blok, nie otoczak; potem dopiero garby i cięcia
    var v = ik.v.map(function (p) { return p.map(function (x) { return (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), B.wykladnik); }); });
    var kierunek = function () {
      var z = 2 * los() - 1, a = 2 * Math.PI * los(), r = Math.sqrt(1 - z * z);
      return [r * Math.cos(a), z, r * Math.sin(a)];
    };
    var garby = [];
    for (var i = 0; i < B.garby; i++) garby.push({ d: kierunek(), a: (los() < 0.35 ? -1 : 1) * (B.garb[0] + (B.garb[1] - B.garb[0]) * los()) });
    v.forEach(function (p) {
      var s = 1 + (2 * los() - 1) * B.drganie;
      garby.forEach(function (g) { var c = p[0] * g.d[0] + p[1] * g.d[1] + p[2] * g.d[2]; if (c > 0) s += g.a * Math.pow(c, B.ostrosc); });
      p[0] *= s; p[1] *= s; p[2] *= s;
    });
    // cięcia: co drugie z normalną blisko płaszczyzny x–y (|z| ≤ sylwetka) — kanciasty zarys bryły widzianej od morza
    var przelom = new Float32Array(v.length);
    for (i = 0; i < B.ciecia; i++) {
      var n = kierunek(), o = B.ciecie[0] + (B.ciecie[1] - B.ciecie[0]) * los();
      if (i % 2 === 0) { var nl = Math.hypot(n[0], n[1]) || 1, nz = n[2] * B.sylwetka; n = [n[0] / nl, n[1] / nl, nz]; nl = Math.hypot(n[0], n[1], nz); n = [n[0] / nl, n[1] / nl, nz / nl]; }
      v.forEach(function (p, j) {
        var e = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - o;
        if (e > 0) { p[0] -= e * n[0]; p[1] -= e * n[1]; p[2] -= e * n[2]; przelom[j] = 1; }
      });
    }
    var strona = los() < 0.5 ? -1 : 1;
    v.forEach(function (p) {
      p[2] *= 1 - B.zwezenie * (p[1] + 1) / 2;            // u dołu pełna grubość, u góry (1 − zwezenie)
      p[0] += strona * B.pochyl * p[1];
    });
    var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    v.forEach(function (p) { for (var k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; } });
    var cel = [W.szer_m, W.wys_m, W.gl_m].map(function (d) { return d * (1 + (2 * los() - 1) * B.tolerancja); });
    var poz = new Float32Array(v.length * 3), ind = new Uint16Array(ik.f.length * 3);
    v.forEach(function (p, j) {
      for (var k = 0; k < 3; k++) poz[3 * j + k] = (p[k] - (mn[k] + mx[k]) / 2) / (mx[k] - mn[k]) * cel[k];
    });
    ik.f.forEach(function (tr, j) { ind[3 * j] = tr[0]; ind[3 * j + 1] = tr[1]; ind[3 * j + 2] = tr[2]; });
    return { pozycje: poz, indeksy: ind, wymiary: cel, przelom: przelom };
  }

  function utworz(c) {
    var T = c.T, KK = root.KinoKadr, Teren = root.Teren, Poza = root.GeologiaZejsciePoza;
    var doc = root.document, korzen = c.korzen, el = c.el, smoke = c.smoke, zap = c.zap || {};
    var P = { aktywny: false, gotowy: false, budowa: 0, film: null, kadr: null, brudny: true, koniecPokazany: false, klasaCiszy: false,
      opcje: {}, swiatlo: swiatloKlifu('zdjecie'), maska: null, g6: null, dom: { krycie: null, plakietka: undefined, licznik: null, podpis: null },
      dane: null, tMaSiatki: NaN, sumaY: null, obraz: null, msTerenu: null };
    var Z = F.zegar(DLUGOSC_S), ui = null, cisza = null, odepnij = null, klikPodpiety = false;
    var sc = null;               // { scena, kamera, baza, cel, zasoby: [geometrie i materiały do dispose] }
    // runda 1: utrata kontekstu WebGL (np. brak pamięci GPU na telefonie) — zamiast czarnego ekranu komunikat; film stoi
    // (bez preventDefault: kontekst nie wraca, zasoby sceny i tak przepadły — ratunek to odświeżenie strony). Zakładka nie ma
    // wspólnej obsługi (grep webglcontextlost: brak), więc film słucha sam; słuchacz jeden na życie obiektu filmu.
    var KOMUNIKAT_UTRATY = 'Przeglądarka straciła dostęp do grafiki (utrata kontekstu WebGL) — film „klif” zatrzymany. Odśwież stronę; na słabszym urządzeniu wybierz światło zdjęcia (&swiatlo=zdjecie).';
    c.renderer.domElement.addEventListener('webglcontextlost', function () {
      if (P.utrata) return;
      P.utrata = true;
      if (!P.aktywny) return;
      console.warn('Geologia/uwaga: film „klif” — utrata kontekstu WebGL');
      c.komunikat(KOMUNIKAT_UTRATY, true);
    });
    var dane = null;             // Promise<{ kotwica, siatki: [gigantes, lidar, teno, wyspa], liniaZdjecia }>

    /* ---------- DOM ---------- */
    function zbudujUI() {
      if (ui) return ui;
      ui = {};
      ui.film = el('div', 'zs-film', null, korzen); ui.film.hidden = true; ui.film.dataset.film = 'klif';
      ui.zdjecie = el('img', 'zs-zdjecie', null, ui.film);
      ui.zdjecie.alt = 'Klif Los Gigantes z łodzi — zdjęcie z 27.11.2026'; ui.zdjecie.decoding = 'async'; ui.zdjecie.draggable = false;
      ui.plakietka = el('p', 'zs-plakietka', PLAKIETKA_ZDJECIA, ui.film);
      ui.licznik = el('p', 'zs-licznik', '', ui.film);
      ui.podpis = el('p', 'zs-podpis', PODPIS_LINII, ui.film); ui.podpis.hidden = true;   // Task 7: przy linii dawnego brzegu
      ui.stopka = el('p', 'zs-stopka', ATRYBUCJA, ui.film);
      ui.pauza = el('p', 'zs-pauza', 'Pauza — spacja albo klik', ui.film); ui.pauza.hidden = true;
      return ui;
    }
    function odswiezPauze() {
      if (!ui) return;
      var p = Z.pauza() && P.gotowy && !smoke;
      ui.pauza.hidden = !p;
      if (cisza) cisza.wstrzymaj(p || Z.koniec);
    }

    /* ---------- dane ---------- */
    function json(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ': HTTP ' + r.status); return r.json(); }); }
    function siatkaLidar(nazwa) {
      return json(KATALOG + nazwa + '.json').then(function (meta) {
        return c.dekodujObraz(KATALOG + nazwa + '.png').then(function (px) {
          if (px.w !== meta.w || px.h !== meta.h) throw new Error(nazwa + '.png: ' + px.w + '×' + px.h + ' zamiast ' + meta.w + '×' + meta.h);
          var s = Teren.zPikseli(px.rgba, px.w, px.h, meta), st = Teren.statystyki(s);
          // kontrola dekodowania jak rzeźba makiety i film.js: korekcja koloru przesuwa wysokości po cichu
          if (st.hMax !== meta.hMax || st.hMin !== meta.hMin) {
            var e = new Error('LiDAR ' + nazwa + ' zdekodowany z błędem — szczyt ' + st.hMax + ' m, dno ' + st.hMin + ' m zamiast ' + meta.hMax + ' / ' + meta.hMin + ' m (zarządzanie kolorem?)');
            e.lidar = true; throw e;
          }
          s.id = nazwa;
          return s;
        });
      });
    }
    // Linia nieba zdjęcia 65 w rozdzielczości analizy poza.js (1024 kolumny): piksele bez zarządzania kolorem, średnia 2×2
    function liniaZdjecia(px) {
      var W = MASKA.w, sk = px.w / W, H = Math.round(px.h / sk), rgb = new Uint8Array(W * H * 3);
      if (sk !== 2 || H * 2 !== px.h) throw new Error('zdjęcie ' + ZDJECIE + ': ' + px.w + '×' + px.h + ' — oczekiwane 2048×1152');
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var a = (2 * y * px.w + 2 * x) * 4, b = a + px.w * 4, o = (y * W + x) * 3;
        for (var k = 0; k < 3; k++) rgb[o + k] = Math.round((px.rgba[a + k] + px.rgba[a + 4 + k] + px.rgba[b + k] + px.rgba[b + 4 + k]) / 4);
      }
      return { linia: Poza.liniaNieba(rgb, W, H), w: W, h: H };
    }
    function wczytajDane() {
      if (dane) return dane;
      var p = Promise.all([json(KATALOG + 'kotwice.json'), siatkaLidar('gigantes'), siatkaLidar('lidar'), c.wczytajRzezbe('teneryfa'),
        c.dekodujObraz(Zdjecia.plik(ZDJECIE))]).then(function (r) {
        var kotwica = r[0][ZDJECIE];
        if (!kotwica || !kotwica.poza) throw new Error('kotwice.json bez pozy zdjęcia ' + ZDJECIE);
        var teno = (r[3].wstawki || []).filter(function (s) { return s.id === 'teno'; })[0];
        if (!teno) throw new Error('rzeźba bez wstawki teno');
        if (smoke) console.log('GEOLOGIA_LIDAR gigantes hMax=' + Teren.statystyki(r[1]).hMax + ' lidar hMax=' + Teren.statystyki(r[2]).hMax + ' zgodne z json');
        // Task 7: szkic terenu w czasie (R18: klif „obwiednia”) na gigantes i lidar, pasmo zszycia, linie dawnego brzegu, bufory
        // teren chwili [m] (jeden na siatkę, bez alokacji w klatce) — dane CPU zostają między wejściami
        var TS = root.GeologiaZejscieTeren, gig = r[1], lid = r[2];
        var stG = TS.przygotuj(gig, { klif: 'obwiednia' }), stL = TS.przygotuj(lid, { klif: 'obwiednia' });
        var szkic = { gig: stG, lid: stL, pas: pasZszycia(gig, lid, PAS_ZSZYCIA_M),
          linie: { gig: liniaDawnegoBrzegu(gig, stG), lid: liniaDawnegoBrzegu(lid, stL) },
          bufG: Float32Array.from(gig.wys), bufL: Float32Array.from(lid.wys) };
        return { kotwica: kotwica, siatki: [gig, lid, teno, r[3].wyspa], zdjecie: liniaZdjecia(r[4]), szkic: szkic };
      });
      dane = p.then(null, function (e) { dane = null; throw e; });
      return dane;
    }
    // zdjęcie w DOM wczytane i zdekodowane (zrzut w t = 0 ma je w kadrze)
    function zdjecieGotowe() {
      zbudujUI();
      if (!ui.zdjecie.getAttribute('src')) ui.zdjecie.src = Zdjecia.plik(ZDJECIE);
      return ui.zdjecie.decode ? ui.zdjecie.decode() : Promise.resolve();
    }

    /* ---------- teren ---------- */
    function prostokat(s) {                         // bbox siatki w układzie sceny [km]
      var b = s.bbox, a = Teren.doLokalnych(s, b.lonMin, b.latMax), z = Teren.doLokalnych(s, b.lonMax, b.latMin);
      return { x0: a[0], z0: a[1], x1: z[0], z1: z[1] };
    }
    function wewnatrz(r, x, z) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }
    // Siatka terenu: każda próbka (w oknie [i0, i1] × [j0, j1]) wierzchołkiem; morze pod taflą; wierzchołki w bbox siatek
    // dokładniejszych opuszczone o opusc_km (zakładka szwu, R3), komórki całe w jednym z tych bbox pominięte; krzywizna Ziemi
    // względem kamery (kx, kz); normalne z różnic skończonych na regularnej siatce.
    // Task 7: o.zmienna — siatka z terenem w czasie: g.zs = { s, i0, j0, nx, ny, px, pz, wyc, opusc, krzywizna } dla
    // ustawWysokosci (ten sam wzór y co przy budowie: teren w tMa 0 = LiDAR co do bitu).
    function siatkaTerenu(s, o) {
      var r = prostokat(s), px = (r.x1 - r.x0) / (s.w - 1), pz = (r.z1 - r.z0) / (s.h - 1);
      var i0 = o.i0 || 0, j0 = o.j0 || 0, i1 = o.i1 === undefined ? s.w - 1 : o.i1, j1 = o.j1 === undefined ? s.h - 1 : o.j1;
      var nx = i1 - i0 + 1, ny = j1 - j0 + 1, n = nx * ny, wyc = o.wyciecia || [];
      var poz = new Float32Array(n * 3), nor = new Float32Array(n * 3), w = new Uint8Array(n);
      var krz = o.zmienna ? new Float64Array(n) : null;
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
        var k = j * nx + i, x = r.x0 + (i0 + i) * px, z = r.z0 + (j0 + j) * pz, h = s.wys[(j0 + j) * s.w + i0 + i];
        var y = h > 0 ? h / 1000 : MORZE_POD_KM, dx = x - o.kx, dz = z - o.kz;
        for (var q = 0; q < wyc.length; q++) if (wewnatrz(wyc[q], x, z)) { w[k] = 1 + q; y -= o.opusc_km; break; }
        poz[3 * k] = x; poz[3 * k + 1] = y - (dx * dx + dz * dz) * SPADEK_KM; poz[3 * k + 2] = z;
        if (krz) krz[k] = (dx * dx + dz * dz) * SPADEK_KM;
      }
      normalne(poz, nor, nx, ny, px, pz);
      // komórka pominięta, gdy wszystkie 4 rogi leżą w tym samym bbox dokładniejszej siatki
      var pomin = function (a) { var v = w[a]; return v && w[a + 1] === v && w[a + nx] === v && w[a + nx + 1] === v; };
      var ile = 0;
      for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) if (!pomin(j * nx + i)) ile++;
      var idx = new Uint32Array(ile * 6), m = 0;
      for (j = 0; j < ny - 1; j++) for (i = 0; i < nx - 1; i++) {
        var a = j * nx + i;
        if (pomin(a)) continue;
        var b = a + 1, cc = a + nx, d = cc + 1;     // (a, c, b) i (b, c, d) — normalna w górę (+x wschód, +z południe)
        idx[m++] = a; idx[m++] = cc; idx[m++] = b; idx[m++] = b; idx[m++] = cc; idx[m++] = d;
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(poz, 3));
      g.setAttribute('normal', new T.BufferAttribute(nor, 3));
      g.setIndex(new T.BufferAttribute(idx, 1));
      if (krz) {
        g.attributes.position.setUsage(T.DynamicDrawUsage); g.attributes.normal.setUsage(T.DynamicDrawUsage);
        g.zs = { s: s, i0: i0, j0: j0, nx: nx, ny: ny, px: px, pz: pz, wyc: w, opusc: o.opusc_km || 0, krzywizna: krz };
      }
      return g;
    }
    // normalne z różnic skończonych na regularnej siatce: powierzchnia y = f(x, z) → (−∂f/∂x, 1, −∂f/∂z)
    function normalne(poz, nor, nx, ny, px, pz) {
      for (var j = 0; j < ny; j++) {
        var jg = j > 0 ? j - 1 : j, jd = j < ny - 1 ? j + 1 : j;
        for (var i = 0; i < nx; i++) {
          var il = i > 0 ? i - 1 : i, ip = i < nx - 1 ? i + 1 : i, kk = j * nx + i;
          var fx = (poz[3 * (j * nx + ip) + 1] - poz[3 * (j * nx + il) + 1]) / ((ip - il) * px);
          var fz = (poz[3 * (jd * nx + i) + 1] - poz[3 * (jg * nx + i) + 1]) / ((jd - jg) * pz);
          var nl = 1 / Math.sqrt(fx * fx + 1 + fz * fz);
          nor[3 * kk] = -fx * nl; nor[3 * kk + 1] = nl; nor[3 * kk + 2] = -fz * nl;
        }
      }
    }
    // Task 7: wysokości siatki zmiennej z bufora terenu chwili [m] (w·h siatki) — wierzchołki i normalne bez alokacji
    function ustawWysokosci(g, wysM) {
      var z = g.zs, s = z.s, a = g.attributes.position.array, nx = z.nx, ny = z.ny, krz = z.krzywizna, wyc = z.wyc, op = z.opusc;
      for (var j = 0; j < ny; j++) {
        var rz = (z.j0 + j) * s.w + z.i0;
        for (var i = 0; i < nx; i++) {
          var k = j * nx + i, h = wysM[rz + i], y = h > 0 ? h / 1000 : MORZE_POD_KM;
          if (wyc[k]) y -= op;
          a[3 * k + 1] = y - krz[k];
        }
      }
      normalne(a, g.attributes.normal.array, nx, ny, z.px, z.pz);
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    }
    // okno próbek siatki wokół punktu (± km), przycięte do siatki
    function okno(s, x, z, km) {
      var r = prostokat(s), px = (r.x1 - r.x0) / (s.w - 1), pz = (r.z1 - r.z0) / (s.h - 1);
      var cl = function (v, mx) { return Math.max(0, Math.min(mx, v)); };
      return { i0: cl(Math.floor((x - km - r.x0) / px), s.w - 1), i1: cl(Math.ceil((x + km - r.x0) / px), s.w - 1),
        j0: cl(Math.floor((z - km - r.z0) / pz), s.h - 1), j1: cl(Math.ceil((z + km - r.z0) / pz), s.h - 1) };
    }

    // Cel najazdu: pierwsze trafienie osi optycznej pozy w teren (siatki od najdokładniejszej, jak dopasowanie pozy)
    function celNajazdu(b, siatki) {
      var F_ = [b.cel[0] - b.poz[0], b.cel[1] - b.poz[1], b.cel[2] - b.poz[2]];
      for (var d = CEL.krok_km; d <= CEL.max_km; d += CEL.krok_km) {
        var x = b.poz[0] + F_[0] * d, y = b.poz[1] + F_[1] * d, z = b.poz[2] + F_[2] * d, h = Poza.teren(siatki, x, z);
        if (h === h && h / 1000 > y) return [x, y, z];
      }
      return [b.poz[0] + F_[0] * CEL.zapas_km, b.poz[1] + F_[1] * CEL.zapas_km, b.poz[2] + F_[2] * CEL.zapas_km];
    }

    // Brzeg (Task 5): pierwszy ląd na wschód od kamery pozy 65 — południk odniesienia upadu warstw i żył; z odniesienia = z kamery (szum roślin i soczewek almagre w małych liczbach)
    function brzegNaWschod(b, siatki) {
      for (var d = 0; d <= BRZEG.max_km; d += BRZEG.krok_km) {
        var h = Poza.teren(siatki, b.poz[0] + d, b.poz[2]);
        if (h === h && h > 0) return [b.poz[0] + d, b.poz[2]];
      }
      return [b.poz[0] + BRZEG.zapas_km, b.poz[2]];
    }

    // Materiał skały (Task 5, R13): MeshStandardMaterial + onBeforeCompile — barwa per piksel z GeologiaZejscieSkala (paleta ze zdjęć,
    // warstwy 0,6–3 m z upadem 20° ku W, zmiennym ±5° i falującym, pakiety po 5 warstw bazalt ↔ ochra, almagre (barwa zdjęcia 65)
    // na co 5. granicy w soczewkach o szerokości ekranowej R17, żyły pionowe WSW–ENE, kępy roślin na stokach i półkach) i szum normalnych triplanarnie (4 / 1,5 / 0,5 m). Szczegół
    // mniejszy od piksela uśredniony (pochodne ekranowe), więc z łodzi ściana nie migocze.
    // Task 6: rozbryzg u stóp ściany — biała piana na skale w pasie 0…h m nad wodą: h rośnie ze stromością brzegu i ekspozycją
    // (poleFal, ta sama tekstura co morze) i pulsuje z grzbietem fali; wzór szumu spływa w dół; czas = czas ujęcia. Z łodzi
    // (0,4–1 km, 1 m nad wodą) pas piany na tafli (0–40 m) ma ułamek piksela wysokości — widać ją tylko na ścianie.
    var ROZBRYZG = { h_m: [0.8, 3], wzor_m: 2.5, plama_m: 20, krycie: 0.85 };
    function materialSkaly(brzeg, pm, tPole, U, kam) {
      var mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
      var r = c.renderer;
      if (!r.capabilities.isWebGL2) mat.extensions = { derivatives: true };   // dFdx (WebGL1 z OES_standard_derivatives)
      var W = Skala.WARSTWY, SO = Skala.SOCZEWKA, f = function (x) { return (+x).toFixed(6); };
      var uni = { uZsBrzeg: { value: new T.Vector2(brzeg[0], brzeg[1]) }, uZsPole: { value: tPole },
        uZsProst: { value: new T.Vector4(pm.prost.x0, pm.prost.z0, pm.prost.x1, pm.prost.z1) }, uZsRozm: { value: new T.Vector2(pm.w, pm.h) },
        uZsCzas: U.uCzas, uZsKam: { value: new T.Vector2(kam[0], kam[1]) } };
      mat.onBeforeCompile = function (sh) {
        Object.keys(uni).forEach(function (k) { sh.uniforms[k] = uni[k]; });
        sh.vertexShader = 'varying vec3 vZsPoz;\nvarying vec3 vZsN;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n  vZsPoz = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vZsN = objectNormal;');
        sh.fragmentShader = 'varying vec3 vZsPoz;\nvarying vec3 vZsN;\nuniform vec2 uZsBrzeg;\nuniform sampler2D uZsPole;\nuniform vec4 uZsProst;\nuniform vec2 uZsRozm;\nuniform float uZsCzas;\nuniform vec2 uZsKam;\n' + Skala.glsl() + sh.fragmentShader
          .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
            // metry: x od brzegu (E), y wysokość, z od kamery (S)
            'vec3 zsPm = vec3((vZsPoz.x - uZsBrzeg.x) * 1000.0, vZsPoz.y * 1000.0, (vZsPoz.z - uZsBrzeg.y) * 1000.0);\n' +
            '  vec3 zsN = normalize(vZsN);\n' +
            '  float zsFwP = max(max(length(dFdx(zsPm)), length(dFdy(zsPm))), 1e-3);\n' +
            '  float zsU = zsWspWarstwy(zsPm);\n' +
            '  float zsFwU = max(length(vec2(dFdx(zsU), dFdy(zsU))), 1e-4);\n' +
            '  float zsW = zsPasy(zsU), zsPak = floor(zsW / ' + f(Skala.ALMAGRE.co) + ');\n' +
            // pakiet (5 warstw, ok. 9 m): bazalt ↔ ochra; warstwa: jaśniej / ciemniej; obie gasną do średniej, gdy < ok. 1–3 px
            '  float zsAP = 1.0 - smoothstep(' + f(1.5 * W.krok_m) + ', ' + f(5 * W.krok_m) + ', zsFwU);\n' +
            '  float zsAW = 1.0 - smoothstep(' + f(0.3 * W.krok_m) + ', ' + f(W.krok_m) + ', zsFwU);\n' +
            '  float zsTon = clamp(zsLos(zsPak + ' + f(W.ziarnoPakietu) + ') + (zsSzum(zsPm.xz / ' + f(W.pakiet_m) + ' + vec2(3.0 * zsPak, 0.0)) - 0.5) * ' + f(W.pakietZmiennosc) + ', 0.0, 1.0);\n' +
            '  vec3 zsK = mix(ZS_BAZALT, ZS_OCHRA, 0.5 + (zsTon - 0.5) * ' + f(W.tonPakietu) + ' * zsAP);\n' +
            '  zsK *= 1.0 + (zsLos(zsW + ' + f(W.ziarnoTonu) + ') - 0.5) * ' + f(2 * W.kontrast) + ' * zsAW;\n' +
            // almagre: warstwa na co 5. granicy (najbliższa poniżej i powyżej), szerokość ekranowa R17, krycie = soczewka
            '  float zsA = 0.0;\n' +
            '  for (int i = 0; i <= 1; i++) {\n' +
            '    float wa = (zsPak + float(i)) * ' + f(Skala.ALMAGRE.co) + ', od = zsGranica(wa), gr = zsGranica(wa + 1.0) - od;\n' +
            '    float so = smoothstep(' + f(SO.prog[0]) + ', ' + f(SO.prog[1]) + ', zsSzum(zsPm.xz / ' + f(SO.m) + ' + vec2(0.0, 7.0 * (zsPak + float(i)))));\n' +
            '    float pol = 0.5 * ' + Skala.glslSzerokoscAlmagre('zsFwU', 'gr') + ' * zsFwU;\n' +
            '    zsA = max(zsA, so * (1.0 - smoothstep(pol - 0.5 * zsFwU, pol + 0.5 * zsFwU, abs(zsU - od - 0.5 * gr))));\n' +
            '  }\n' +
            '  zsK = mix(zsK, ZS_ALMAGRE, zsA);\n' +
            '  float zsNach = degrees(acos(clamp(zsN.y, -1.0, 1.0)));\n' +
            '  zsK = mix(zsK, ZS_ZYLA, zsZyly(zsPm, zsNach));\n' +
            '  zsK = mix(zsK, ZS_ROSLINY, zsRosliny(zsNach, zsPm.y, zsPm.xz, zsFwP));\n' +
            // rozbryzg (Task 6): wysokość nad taflą z krzywizną (tafla opada jak teren: d²·SPADEK od kamery)
            '  vec2 zsKd = vZsPoz.xz - uZsKam;\n' +
            '  float zsNadWoda = zsPm.y + dot(zsKd, zsKd) * ' + f(SPADEK_KM * 1000) + ';\n' +
            '  vec2 zsF = (vZsPoz.xz - uZsProst.xy) / (uZsProst.zw - uZsProst.xy);\n' +
            '  float zsWp = step(0.0, zsF.x) * step(zsF.x, 1.0) * step(0.0, zsF.y) * step(zsF.y, 1.0);\n' +
            '  vec4 zsPf = texture2D(uZsPole, (clamp(zsF, 0.0, 1.0) * (uZsRozm - 1.0) + 0.5) / uZsRozm);\n' +
            '  float zsPuls = 0.5 + 0.5 * sin(dot(zsPm.xz, vec2(0.11, 0.07)) - 1.6 * uZsCzas);\n' +
            '  float zsHr = mix(' + f(ROZBRYZG.h_m[0]) + ', ' + f(ROZBRYZG.h_m[1]) + ', zsPf.a * zsWp) * mix(0.5, 1.0, mix(1.0, zsPf.b, zsWp)) * (0.6 + 0.4 * zsPuls);\n' +
            '  float zsWz = zsSzum(vec2(zsPm.x + zsPm.z, zsPm.y + uZsCzas * 0.6) / ' + f(ROZBRYZG.wzor_m) + ');\n' +
            '  zsWz = mix(zsWz, 0.5, smoothstep(0.4, 1.0, zsFwP / ' + f(ROZBRYZG.wzor_m) + '));\n' +
            '  float zsRb = (1.0 - smoothstep(0.4 * zsHr, zsHr, zsNadWoda)) * smoothstep(0.3, 0.7, zsWz + 0.45 * (1.0 - clamp(zsNadWoda / zsHr, 0.0, 1.0)));\n' +
            // fala łamie się kawałkami: plamy wzdłuż brzegu (szum ok. 20 m, zmienny w czasie), między nimi mokra skała bez piany
            '  zsRb *= smoothstep(0.4, 0.65, zsSzum(vec2((zsPm.x + zsPm.z) / ' + f(ROZBRYZG.plama_m) + ', uZsCzas * 0.25)));\n' +
            '  zsK = mix(zsK, vec3(0.80, 0.82, 0.83), zsRb * ' + f(ROZBRYZG.krycie) + ');\n' +
            '  vec4 diffuseColor = vec4( diffuse * zsK, opacity );')
          .replace('#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n  normal = normalize(normal + mat3(viewMatrix) * zsDetal(zsPm, zsN, zsFwP));');
      };
      return mat;
    }

    /* ---------- morze i niebo (Task 6) ---------- */
    // Pole morza z siatki gigantes (5 m, kadr): odległość od brzegu [km] (GeologiaScena) i pole fal (GeologiaFale, RGBA:
    // kierunek grzbietu, ekspozycja, stromość) — liczone raz (dane CPU zostają między wejściami), tekstury przy każdej budowie
    function poleMorza(s) {
      if (s.poleMorza) return s.poleMorza;
      var r = prostokat(s), dx = (r.x1 - r.x0) / (s.w - 1), dz = (r.z1 - r.z0) / (s.h - 1);
      var odl = root.GeologiaScena.odlegloscOdBrzegu(s.wys, s.w, s.h, dx, dz);
      var pole = root.GeologiaFale.poleFal(s.wys, s.w, s.h, dx, dz, odl), n = s.w * s.h, o = new Uint8Array(n * 4);
      for (var i = 0; i < n; i++) { var m = Math.round(odl[i] * 1000); o[4 * i] = m > 255 ? 255 : m; o[4 * i + 3] = 255; }   // R = odległość [m], do 255
      s.poleMorza = { w: s.w, h: s.h, prost: r, pole: pole, odl: o };
      return s.poleMorza;
    }
    function tekstura(dane, w, h) {
      var t = new T.DataTexture(dane, w, h, T.RGBAFormat, T.UnsignedByteType);
      t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false;
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true;
      return t;
    }
    var f6 = function (x) { return (+x).toFixed(6); };
    // szum wartości (GLSL) — siatka całkowita zawinięta mod 289 (sin skrótu bez dużych argumentów)
    var GLSL_SZUM = [
      'float zsH(vec2 i) { i = mod(i, 289.0); return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }',
      'float zsN(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(zsH(i), zsH(i + vec2(1.0, 0.0)), u.x), mix(zsH(i + vec2(0.0, 1.0)), zsH(i + vec2(1.0, 1.0)), u.x), u.y); }',
      'float zsFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * zsN(p); p = p * 2.03 + vec2(17.1, 9.7); a *= 0.5; } return s / 0.96875; }'
    ].join('\n');
    var VERT_SWIAT = [
      '#include <common>', '#include <fog_pars_vertex>', '#include <logdepthbuf_pars_vertex>',
      'varying vec3 vZsSwiat;',
      'void main() {',
      '  vec4 swiat = modelMatrix * vec4(position, 1.0);',
      '  vZsSwiat = swiat.xyz;',
      '  vec4 mvPosition = viewMatrix * swiat;',
      '  gl_Position = projectionMatrix * mvPosition;',
      '  #include <logdepthbuf_vertex>',
      '  #include <fog_vertex>',
      '}'
    ].join('\n');
    function lin3(hex, k) { var c = new T.Color(hex).convertSRGBToLinear(); return new T.Vector3(c.r, c.g, c.b).multiplyScalar(k === undefined ? 1 : k); }
    function kierunekSlonca(W) {
      var a = W.az * Math.PI / 180, e = W.el * Math.PI / 180;
      return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    }
    // uniformy światła wspólne dla morza i nieba (wartości ustawia ustawSwiatlo)
    function uniformySwiatla() {
      return { uCzas: { value: 0 }, uSlonce: { value: new T.Vector3(0, 1, 0) }, uKolorSlonca: { value: new T.Vector3() },
        uAmbNiebo: { value: new T.Vector3() }, uAmbZiemia: { value: new T.Vector3() }, uZenit: { value: new T.Vector3() },
        uHoryzont: { value: new T.Vector3() }, uChmury: { value: 0 }, uChmJasna: { value: new T.Vector3() }, uChmCiemna: { value: new T.Vector3() },
        uSlonceW: { value: 0 }, uMaska: { value: 0 } };
    }
    function materialMorza(pm, tPole, tOdl, U) {
      var Fale = root.GeologiaFale, kf = Fale.KIERUNEK_FALI, al = Skala.albedo('morze').map(function (v) { return v / 255; });
      var uni = T.UniformsUtils.clone(T.UniformsLib.fog);   // tylko mgła (bez tekstur — klon tekstury byłby osobnym zasobem GPU)
      Object.keys(U).forEach(function (k) { uni[k] = U[k]; });
      uni.uPole = { value: tPole }; uni.uOdl = { value: tOdl };
      uni.uProst = { value: new T.Vector4(pm.prost.x0, pm.prost.z0, pm.prost.x1, pm.prost.z1) };
      uni.uRozm = { value: new T.Vector2(pm.w, pm.h) };
      uni.uKierFali = { value: new T.Vector2(kf[0], kf[1]) };
      uni.uMorze = { value: lin3('#' + al.map(function (v) { var c = Math.round(v * 255); return (c < 16 ? '0' : '') + c.toString(16); }).join('')) };
      var fale = FALE_MORZA.map(function (f) {
        var k = 2 * Math.PI / f[0], kat = f[1] * Math.PI / 180;
        return '  zsFala(g, xm, rot(uKierFali, ' + f6(kat) + '), ' + f6(k) + ', ' + f6(Math.sqrt(9.81 * k)) + ', ' + f6(f[2]) + ' * (1.0 - 0.6 * wB), ' + f6(f[3]) + ', ' + f6(f[0]) + ', fx, fy);';
      }).join('\n');
      var FB = FALA_BRZEGU, kb = 2 * Math.PI / FB.l_m;
      var frag = [
        '#include <common>', '#include <fog_pars_fragment>', '#include <logdepthbuf_pars_fragment>',
        'uniform sampler2D uPole; uniform sampler2D uOdl; uniform vec4 uProst; uniform vec2 uRozm; uniform vec2 uKierFali; uniform vec3 uMorze;',
        'uniform float uCzas; uniform vec3 uSlonce; uniform vec3 uKolorSlonca; uniform vec3 uAmbNiebo; uniform vec3 uAmbZiemia;',
        'uniform vec3 uZenit; uniform vec3 uHoryzont; uniform float uChmury; uniform vec3 uChmJasna; uniform vec3 uChmCiemna; uniform float uSlonceW; uniform float uMaska;',
        'varying vec3 vZsSwiat;',
        GLSL_SZUM,
        'vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }',
        // fala kierunkowa: gradient wysokości (nachylenie·cos fazy) w kierunku d; gaśnie, gdy λ < ok. 3 px wzdłuż jej kierunku
        // (ślad piksela rzutowany na d — przy patrzeniu wzdłuż tafli fale biegnące w poprzek zostają, wzdłuż osi gasną)
        'void zsFala(inout vec2 g, vec2 xm, vec2 d, float k, float w, float s, float f0, float l, vec2 fx, vec2 fy) {',
        '  float fw = max(abs(dot(fx, d)), abs(dot(fy, d)));',
        '  float aa = 1.0 - smoothstep(l / 8.0, l / 3.0, fw);',
        '  g += d * (s * cos(k * dot(xm, d) - w * uCzas + f0) * aa);',
        '}',
        'void main() {',
        '  #include <logdepthbuf_fragment>',
        '  vec2 xz = vZsSwiat.xz;',
        '  vec2 xm = (xz - uProst.xy) * 1000.0;',                     // metry od rogu pola (mała liczba — faza w float32)
        '  vec2 f = (xz - uProst.xy) / (uProst.zw - uProst.xy);',
        '  float wPolu = step(0.0, f.x) * step(f.x, 1.0) * step(0.0, f.y) * step(f.y, 1.0);',
        '  vec2 uv = (clamp(f, 0.0, 1.0) * (uRozm - 1.0) + 0.5) / uRozm;',
        '  vec4 pf = mix(vec4(uKierFali * 0.5 + 0.5, 1.0, 0.0), texture2D(uPole, uv), wPolu);',   // poza polem: otwarte morze
        '  float odl = mix(1000.0, texture2D(uOdl, uv).r * 255.0, wPolu);',                    // [m]
        '  vec2 kN = pf.rg * 2.0 - 1.0; kN /= max(length(kN), 1e-3);',
        '  vec2 fx = dFdx(xm), fy = dFdy(xm);',
        '  float eks = pf.b, fw = max(length(fwidth(xm)), 1e-3);',
        '  float wB = 1.0 - smoothstep(' + f6(FB.pas_m[0]) + ', ' + f6(FB.pas_m[1]) + ', odl);',
        '  vec2 g = vec2(0.0);',
        // runda 1: fazy fal na lekko zaburzonej siatce (szum 9 m, ± 3 m) — suma sinusów bez regularnej kraty
        '  vec2 xw = xm + (vec2(zsN(xm / 9.0 + vec2(uCzas * 0.05, 0.0)), zsN(xm / 9.0 + vec2(5.2, 1.3 - uCzas * 0.05))) - 0.5) * 6.0;',
        fale.replace(/zsFala\(g, xm,/g, 'zsFala(g, xw,'),
        // martwa fala przy brzegu: grzbiety równoległe do brzegu (faza od odległości), płynie ku lądowi (kN)
        '  float fB = ' + f6(kb) + ' * -odl - ' + f6(Math.sqrt(9.81 * kb)) + ' * uCzas;',
        '  g += kN * (' + f6(FB.nachylenie) + ' * cos(fB) * wB * mix(0.3, 1.0, eks) * (1.0 - smoothstep(' + f6(FB.l_m / 8) + ', ' + f6(FB.l_m / 3) + ', fw)));',
        '  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));',
        '  vec3 V = normalize(cameraPosition - vZsSwiat);',
        '  float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);',
        '  vec3 R = reflect(-V, n); R.y = abs(R.y);',
        '  vec3 niebo = mix(uHoryzont, uZenit, pow(R.y, 0.5));',
        '  niebo = mix(niebo, mix(uChmCiemna, uChmJasna, 0.5), uChmury * 0.8 * smoothstep(0.0, 0.2, R.y));',
        '  niebo *= mix(vec3(1.0), uMorze / max(max(uMorze.r, uMorze.g), uMorze.b), ' + f6(BARWA_ODBICIA) + ');',
        '  vec3 L = normalize(uSlonce);',
        '  vec3 cialo = uMorze * (mix(uAmbZiemia, uAmbNiebo, 0.5 + 0.5 * n.y) + uKolorSlonca * max(dot(n, L), 0.0) * 0.5);',
        '  vec3 kol = mix(cialo, niebo * ' + f6(ODBICIE_MORZA) + ', fres);',
        '  vec2 vh = V.xz / max(length(V.xz), 1e-4); float gv = dot(g, vh);',
        '  kol += niebo * ' + f6(ODBICIE_MORZA * KONTRAST_FAL.jasniej) + ' * smoothstep(0.0, ' + f6(KONTRAST_FAL.nachylenie) + ', gv);',
        '  kol *= 1.0 - ' + f6(KONTRAST_FAL.ciemniej) + ' * smoothstep(0.0, ' + f6(KONTRAST_FAL.nachylenie) + ', -gv);',
        '  float rs = max(dot(R, L), 0.0);',
        // połysk słońca; runda 1: wąski (pow 400 × 6) na gładkich falach rysował z bliska cienkie pierścienie (miejsce geometryczne
        // ścian odbijających Słońce) — szerszy i słabszy, gaśnie na mocno pochylonych ścianach
        '  kol += uKolorSlonca * (pow(rs, 150.0) * 1.5 * (1.0 - smoothstep(0.2, 0.4, length(g))) + pow(rs, 40.0) * 0.08) * uSlonceW;',
        // piana: pas przy brzegu × ekspozycja × stromość; wzór płynie ku brzegowi, puls z fazy martwej fali
        '  float pas = 1.0 - smoothstep(0.0, ' + f6(PIANA.pas_m) + ', odl);',
        '  float moc = mix(0.45, 1.0, eks) * mix(0.6, 1.0, pf.a);',
        '  float puls = 0.5 + 0.5 * sin(fB + 1.2);',
        '  float wz = zsFbm(xm / ' + f6(PIANA.wzor_m) + ' - kN * uCzas * 0.25) * 0.75 + zsN(xm / 1.3 + vec2(uCzas * 0.3, 0.0)) * 0.25;',
        '  float prog = 1.0 - pas * moc * (0.55 + 0.45 * puls);',
        '  float piana = smoothstep(prog - 0.08, prog + 0.08, wz) * step(1e-3, pas);',   // runda 1: poza pasem bez piany (szczyty szumu > 0,92 dawały pierścienie)
        '  piana = max(piana, (1.0 - smoothstep(0.0, ' + f6(PIANA.styk_m) + ', odl)) * moc * (0.7 + 0.3 * puls));',
        '  piana = mix(piana, pas * moc * 0.5, smoothstep(1.0, 4.0, fw)) * wPolu;',    // z daleka uśredniona (bez migotania)
        '  vec3 kPiany = vec3(0.82, 0.84, 0.85) * (mix(uAmbZiemia, uAmbNiebo, 0.85) + uKolorSlonca * max(L.y, 0.0));',
        '  kol = mix(kol, kPiany, clamp(piana, 0.0, 1.0) * 0.9);',
        '  gl_FragColor = vec4(kol, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <encodings_fragment>',
        '  #include <fog_fragment>',
        '  if (uMaska > 0.5) gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);',    // smoke: maska pikseli morza
        '}'
      ].join('\n');
      var m = new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT_SWIAT, fragmentShader: frag, fog: true });
      m.extensions = { derivatives: true };                    // fwidth (WebGL1 z OES_standard_derivatives)
      return m;
    }
    // Kopuła nieba: gradient zenit → horyzont, tarcza i poświata Słońca (wariant slonce), chmury — fbm kierunku patrzenia
    // rzutowanego na pułap chmur (ok. 2 km), powolny ruch z czasem ujęcia; przy horyzoncie chmury giną w mgiełce
    function materialNieba(U) {
      var frag = [
        '#include <common>', '#include <logdepthbuf_pars_fragment>',
        'uniform float uCzas; uniform vec3 uSlonce; uniform vec3 uKolorSlonca; uniform vec3 uZenit; uniform vec3 uHoryzont;',
        'uniform float uChmury; uniform vec3 uChmJasna; uniform vec3 uChmCiemna; uniform float uSlonceW;',
        'varying vec3 vZsSwiat;',
        GLSL_SZUM,
        'void main() {',
        '  #include <logdepthbuf_fragment>',
        '  vec3 d = normalize(vZsSwiat - cameraPosition);',
        '  float h = clamp(d.y, 0.0, 1.0);',
        '  vec3 kol = mix(uHoryzont, uZenit, pow(h, 0.5));',
        '  vec3 L = normalize(uSlonce); float mu = dot(d, L);',
        '  kol += uKolorSlonca * (pow(max(mu, 0.0), 8.0) * 0.12 + smoothstep(0.99985, 0.9999, mu) * 3.0) * uSlonceW;',
        '  vec2 p = d.xz / (d.y + 0.04) * 0.6 + vec2(0.011, 0.004) * uCzas;',
        '  float n = zsFbm(p), sz = zsFbm(p * 1.9 + vec2(3.1, 7.7));',
        '  float pokr = smoothstep(1.0 - uChmury - 0.12, 1.0 - uChmury + 0.28, n);',
        '  vec3 chm = mix(uChmCiemna, uChmJasna, smoothstep(0.25, 0.75, sz * 0.6 + n * 0.4));',
        '  chm += uKolorSlonca * pow(max(mu, 0.0), 6.0) * 0.25 * uSlonceW;',
        '  kol = mix(kol, chm, pokr * smoothstep(0.0, 0.1, d.y));',
        '  gl_FragColor = vec4(kol, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <encodings_fragment>',
        '}'
      ].join('\n');
      var uni = {}; Object.keys(U).forEach(function (k) { uni[k] = U[k]; });
      return new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT_SWIAT, fragmentShader: frag, side: T.BackSide, depthWrite: false, fog: false });
    }
    // światło wariantu W (swiatloKlifu) w scenie nowe: lampy, uniformy morza i nieba, mgła; cienie — tylko słońce, mapa
    // odświeżana raz (shadowMap.autoUpdate = false w widok.js; needsUpdate przed najbliższą klatką)
    function ustawSwiatlo(nowe, W) {
      var U = nowe.uni, L = kierunekSlonca(W), b = nowe.baza;
      nowe.swiatlo = W;
      nowe.slonce.color.set(W.kolor).convertSRGBToLinear(); nowe.slonce.intensity = W.intensywnosc;
      nowe.polsfera.color.set(W.rozproszone.niebo).convertSRGBToLinear(); nowe.polsfera.groundColor.set(W.rozproszone.ziemia).convertSRGBToLinear();
      nowe.polsfera.intensity = W.ambient;
      // cel światła: przed kamerą (w poziomie osi), źródło wzdłuż kierunku Słońca; prostopadłościan cienia ± pol_km
      var fx = b.cel[0] - b.poz[0], fz = b.cel[2] - b.poz[2], fl = Math.hypot(fx, fz) || 1;
      var cel = new T.Vector3(b.poz[0] + fx / fl * CIEN.przed_km, 0.3, b.poz[2] + fz / fl * CIEN.przed_km);
      nowe.slonce.target.position.copy(cel); nowe.slonce.target.updateMatrixWorld();
      nowe.slonce.position.copy(cel).addScaledVector(L, CIEN.dalej_km / 2);
      nowe.slonce.castShadow = !!W.cien;
      if (!W.cien) zwolnijCien(nowe);                    // runda 1: słońce → zdjęcie w trakcie filmu zwalnia mapę cieni od razu
      nowe.tereny.forEach(function (m) { m.castShadow = m.receiveShadow = !!W.cien; });
      // Task 9 (runda 1): bloki przyjmują cień ściany (blok w cieniu żlebu ciemnieje jak skała za nim); same go nie rzucają
      if (nowe.bloki) nowe.bloki.lista.forEach(function (B) { B.mesh.receiveShadow = !!W.cien; });
      nowe.cienDoOdswiezenia = !!W.cien;
      U.uSlonce.value.copy(L);
      U.uKolorSlonca.value.copy(lin3(W.kolor, W.intensywnosc));
      U.uAmbNiebo.value.copy(lin3(W.rozproszone.niebo, W.ambient)); U.uAmbZiemia.value.copy(lin3(W.rozproszone.ziemia, W.ambient));
      U.uZenit.value.copy(lin3(W.niebo.zenit)); U.uHoryzont.value.copy(lin3(W.niebo.horyzont));
      U.uChmury.value = W.chmury; U.uChmJasna.value.copy(lin3(W.barwyChmur.jasna)); U.uChmCiemna.value.copy(lin3(W.barwyChmur.ciemna));
      U.uSlonceW.value = W.cien ? 1 : 0;
      var hz = new T.Color(W.niebo.horyzont).convertSRGBToLinear();
      nowe.scena.background = hz; nowe.scena.fog.color.copy(hz); nowe.scena.fog.near = W.mgla_km[0]; nowe.scena.fog.far = W.mgla_km[1];
    }
    function rozmiarMapyCieni() {
      var w = root.innerWidth || 0, h = root.innerHeight || 0;
      var maly = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches) || (w > 0 && h > 0 && Math.min(w, h) < CIEN.malyBok_px);
      return Math.min(CIEN.mapa, c.renderer.capabilities.maxTextureSize || CIEN.mapa, maly ? CIEN.mapaMala : CIEN.mapa);
    }
    function zwolnijCien(nowe) {
      var sh = nowe && nowe.slonce && nowe.slonce.shadow;
      if (sh && sh.map) { sh.map.dispose(); sh.map = null; }
    }

    /* ---------- scena ---------- */
    function zbudujScene(d) {
      var p = d.kotwica.poza, b = Poza.kamera(p), kx = p.x, kz = p.z;
      var nowe = { scena: new T.Scene(), kamera: new T.PerspectiveCamera(b.fov, WYMIAR_ZDJECIA[0] / WYMIAR_ZDJECIA[1], BLIZEJ_KM, DALEJ_KM),
        baza: b, cel: celNajazdu(b, d.siatki), zasoby: [], wierzcholki: 0, tereny: [], uni: uniformySwiatla(), cienDoOdswiezenia: false };
      sc = nowe;
      var zasob = function (x) { nowe.zasoby.push(x); return x; };
      nowe.scena.fog = new T.Fog(0xffffff, 1, 2);            // barwa i zasięg: ustawSwiatlo (barwa horyzontu wariantu)

      nowe.brzeg = brzegNaWschod(b, d.siatki);
      var G = d.siatki, gig = G[0], lid = G[1], teno = G[2], wys = G[3];
      // Task 6: pole morza (siatka gigantes): fale i piana tafli, rozbryzg na skale; czas = czas ujęcia
      var pm = poleMorza(gig), U = nowe.uni;
      var tPole = zasob(tekstura(pm.pole, pm.w, pm.h)), tOdl = zasob(tekstura(pm.odl, pm.w, pm.h));
      var mat = zasob(materialSkaly(nowe.brzeg, pm, tPole, U, [kx, kz]));
      var dodaj = function (g) {
        zasob(g);
        var m = new T.Mesh(g, mat);
        m.frustumCulled = false;                     // zawsze w kadrze; bez bounding sphere po milionie wierzchołków
        nowe.scena.add(m);
        nowe.tereny.push(m);
        nowe.wierzcholki += g.attributes.position.count;
        return m;
      };
      // Task 7: gigantes i lidar z terenem w czasie (szkic R18 + zszycie), teno i wyspa — dziś
      nowe.gG = dodaj(siatkaTerenu(gig, { kx: kx, kz: kz, zmienna: true })).geometry;
      nowe.gL = dodaj(siatkaTerenu(lid, { kx: kx, kz: kz, wyciecia: [prostokat(gig)], opusc_km: OPUSZCZENIE_KM.lidar, zmienna: true })).geometry;
      d.szkic.bufG.set(gig.wys); d.szkic.bufL.set(lid.wys); P.tMaSiatki = 0; P.sumaY = null;
      dodaj(siatkaTerenu(teno, { kx: kx, kz: kz, wyciecia: [prostokat(lid)], opusc_km: OPUSZCZENIE_KM.teno }));
      var ow = okno(wys, kx, kz, OKNO_WYSPY_KM);
      dodaj(siatkaTerenu(wys, { kx: kx, kz: kz, i0: ow.i0, i1: ow.i1, j0: ow.j0, j1: ow.j1, wyciecia: [prostokat(lid), prostokat(teno)],
        opusc_km: OPUSZCZENIE_KM.wyspa }));

      // morze: tafla wokół kamery z wpieczoną krzywizną (horyzont jak w dopasowaniu pozy)
      var gm = zasob(new T.PlaneGeometry(MORZE_ROZMIAR_KM, MORZE_ROZMIAR_KM, MORZE_ODCINKI, MORZE_ODCINKI));
      gm.rotateX(-Math.PI / 2);
      gm.translate(kx, 0, kz);
      var pt = gm.attributes.position;
      for (var i = 0; i < pt.count; i++) { var dx = pt.getX(i) - kx, dz = pt.getZ(i) - kz; pt.setY(i, -(dx * dx + dz * dz) * SPADEK_KM); }
      gm.computeVertexNormals();
      nowe.morze = new T.Mesh(gm, zasob(materialMorza(pm, tPole, tOdl, U)));
      nowe.morze.frustumCulled = false;
      nowe.scena.add(nowe.morze);
      // niebo: kopuła wokół kamery (przesuwana z kamerą w klatce), rysowana pierwsza
      nowe.kopula = new T.Mesh(zasob(new T.SphereGeometry(KOPULA_KM, 48, 24)), zasob(materialNieba(U)));
      nowe.kopula.frustumCulled = false; nowe.kopula.renderOrder = -1;
      nowe.scena.add(nowe.kopula);

      nowe.slonce = new T.DirectionalLight(0xffffff, 0);
      var sh = nowe.slonce.shadow, kc = sh.camera;
      nowe.mapaCieni = rozmiarMapyCieni();
      sh.mapSize.set(nowe.mapaCieni, nowe.mapaCieni); sh.bias = CIEN.bias; sh.normalBias = CIEN.normalBias;
      kc.left = kc.bottom = -CIEN.pol_km; kc.right = kc.top = CIEN.pol_km; kc.near = 0.05; kc.far = CIEN.dalej_km; kc.updateProjectionMatrix();
      nowe.polsfera = new T.HemisphereLight(0xffffff, 0x000000, 0);
      nowe.scena.add(nowe.slonce); nowe.scena.add(nowe.slonce.target); nowe.scena.add(nowe.polsfera);
      ustawSwiatlo(nowe, P.swiatlo);

      P.g6 = zmierzG6(d);
      if (smoke) console.log('GEOLOGIA_G6 ' + JSON.stringify(P.g6));
      // Task 7: linia dawnego brzegu i bloki — po pomiarze G6 (maska nieba to sam teren dziś)
      zbudujLinie(nowe, d, zasob, kx, kz);
      zbudujBloki(nowe, d, zasob, kx, kz);
      // linia, bloki i cząstki są ukryte do 5 s: jeden przebieg do celu 1×1 z nimi widocznymi wgrywa geometrie i kompiluje programy
      // od razu (bez przycięcia w chwili pojawienia się; renderer.info = diagnostyka() od wejścia)
      var task7 = [nowe.linia.grupa, nowe.bloki.punkty].concat(nowe.bloki.lista.map(function (B) { return B.mesh; }));
      var rt = new T.WebGLRenderTarget(1, 1), r = c.renderer;
      task7.forEach(function (o) { o.visible = true; });
      try { r.setRenderTarget(rt); r.render(nowe.scena, nowe.kamera); }
      finally { r.setRenderTarget(null); task7.forEach(function (o) { o.visible = false; }); rt.dispose(); }
    }

    /* ---------- Task 7: teren w czasie, linia dawnego brzegu, bloki ---------- */
    // próbka dwuliniowa pola siatki (w·h) w punkcie sceny [km]; NaN poza siatką
    function probkaSiatki(s, pole, x, z) {
      var r = prostokat(s), fx = (x - r.x0) / (r.x1 - r.x0) * (s.w - 1), fy = (z - r.z0) / (r.z1 - r.z0) * (s.h - 1);
      if (!(fx >= 0 && fy >= 0 && fx <= s.w - 1 && fy <= s.h - 1)) return NaN;
      var x0 = Math.min(Math.floor(fx), s.w - 2), y0 = Math.min(Math.floor(fy), s.h - 2), tx = fx - x0, ty = fy - y0, k = y0 * s.w + x0;
      return (pole[k] * (1 - tx) + pole[k + 1] * tx) * (1 - ty) + (pole[k + s.w] * (1 - tx) + pole[k + s.w + 1] * tx) * ty;
    }
    // teren chwili [m] w punkcie sceny: bufor gigantes (po zszyciu), bufor lidar, dalej teno i wyspa (dziś); poza wszystkimi 0
    function terenChwili(d, x, z) {
      var G = d.siatki, h = probkaSiatki(G[0], d.szkic.bufG, x, z);
      if (h !== h) h = probkaSiatki(G[1], d.szkic.bufL, x, z);
      if (h !== h) h = Poza.teren([G[2], G[3]], x, z);
      return h === h ? h : 0;
    }
    // odległość [m] od dzisiejszego lądu (szkic gigantes, poza nim lidar)
    function odlegloscOdLadu(d, x, z) {
      var h = probkaSiatki(d.siatki[0], d.szkic.gig.odleglosc, x, z);
      return h === h ? h : probkaSiatki(d.siatki[1], d.szkic.lid.odleglosc, x, z);
    }
    // teren chwili tMa do buforów szkicu (gigantes zszyty z lidar)
    function terenWChwili(d, tMa) {
      var TS = root.GeologiaZejscieTeren, z = d.szkic, G = d.siatki;
      TS.wysokosci(z.gig, tMa, z.bufG); TS.wysokosci(z.lid, tMa, z.bufL);
      zszyj(z.pas, z.bufG, G[0].wys, z.bufL, G[1].wys);
    }
    // teren siatek w chwili t: tylko przy zmianie tMa > PROG_TMA (dokładnie w 0 i w 5,0); mapa cieni (słońce) od nowa
    function aktualizujTeren(t) {
      var tMa = tMaKlifu(t), d = P.dane;
      if (Math.abs(tMa - P.tMaSiatki) <= PROG_TMA && !(tMa !== P.tMaSiatki && (tMa === 0 || tMa === BRZEG_MA))) return;
      var t0 = root.performance ? root.performance.now() : 0;
      terenWChwili(d, tMa);
      ustawWysokosci(sc.gG, d.szkic.bufG); ustawWysokosci(sc.gL, d.szkic.bufL);
      P.tMaSiatki = tMa; P.sumaY = null;
      if (sc.swiatlo && sc.swiatlo.cien) sc.cienDoOdswiezenia = true;
      P.msTerenu = root.performance ? Math.round((root.performance.now() - t0) * 10) / 10 : null;
    }
    // suma wysokości buforów (stan() — porównanie skoku z wejściem wprost), liczona leniwie raz na tMa siatki
    function sumaY() {
      if (P.sumaY === null && P.dane) {
        var a = 0, b = 0, z = P.dane.szkic, i;
        for (i = 0; i < z.bufG.length; i++) a += z.bufG[i];
        for (i = 0; i < z.bufL.length; i++) b += z.bufL[i];
        P.sumaY = [Math.round(a), Math.round(b)];
      }
      return P.sumaY;
    }

    // Linia dawnego brzegu (izolinia 0 m przy tMa 5,0): łamane gigantes w jej bbox, lidar poza nim; LineSegments kolejno wzdłuż
    // łamanych (lineDistance ciągłe — kreski równe), nad wodą z krzywizną.
    function zbudujLinie(nowe, d, zasob, kx, kz) {
      var G = d.siatki, rG = prostokat(G[0]), poz = [];
      var dodajLinie = function (s, linie, pomin) {
        var r = prostokat(s), px = (r.x1 - r.x0) / (s.w - 1), pz = (r.z1 - r.z0) / (s.h - 1);
        linie.forEach(function (l) {
          var pop = null;
          for (var i = 0; i < l.length; i += 2) {
            var x = r.x0 + l[i] * px, z = r.z0 + l[i + 1] * pz, dx = x - kx, dz = z - kz;
            var p = pomin && wewnatrz(pomin, x, z) ? null : [x, LINIA.nad_km - (dx * dx + dz * dz) * SPADEK_KM, z];
            if (p && pop) poz.push(pop[0], pop[1], pop[2], p[0], p[1], p[2]);
            pop = p;
          }
        });
      };
      dodajLinie(G[0], d.szkic.linie.gig, null);
      dodajLinie(G[1], d.szkic.linie.lid, rG);
      var g = zasob(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(poz, 3));
      var m = zasob(new T.LineDashedMaterial({ color: LINIA.kolor, dashSize: LINIA.kreska_km, gapSize: LINIA.przerwa_km, transparent: true,
        opacity: LINIA.krycie, depthWrite: false }));
      var grupa = new T.Group();
      LINIA.kopie_km.forEach(function (dy, i) {
        var l = new T.LineSegments(g, m);
        if (i === 0) l.computeLineDistances();
        l.position.y = dy; l.frustumCulled = false; l.renderOrder = 2;
        grupa.add(l);
      });
      grupa.visible = false;
      nowe.scena.add(grupa);
      nowe.linia = { grupa: grupa, n: poz.length / 3, poz: g.attributes.position.array, v: new T.Vector3() };
    }
    // ile wierzchołków linii (co LINIA.podpisSonda-ty) w kadrze kamery chwili (NDC w [−1, 1]², przed kamerą); podpis — przy
    // wierzchołku w kadrze najbliższym LINIA.podpisX szerokości kadru (wybór z kamery chwili: czysta funkcja t)
    function liniaWKadrze() {
      var L = sc.linia, v = L.v, k = sc.kamera, n = 0, a = L.poz, krok = 3 * LINIA.podpisSonda, cel = 2 * LINIA.podpisX - 1, naj = Infinity, pod = null;
      if (!L.grupa.visible) return { wKadrze: 0, podpis: null };
      for (var i = 0; i < a.length; i += krok) {
        v.set(a[i], a[i + 1], a[i + 2]).project(k);
        if (!(v.z > -1 && v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1)) continue;
        n++;
        if (Math.abs(v.x) <= 0.9 && v.y <= 0.9 && Math.abs(v.x - cel) < naj) { naj = Math.abs(v.x - cel); pod = [(v.x + 1) / 2, (1 - v.y) / 2]; }
      }
      return { wKadrze: n, podpis: pod };
    }

    // Task 9: materiał bloku — barwy skały klifu jak materialSkaly (pakiety bazalt ↔ ochra po 5 warstw, jasność warstwy, gaśnięcie
    // poniżej ok. 1–5 px; stałe ZS_* = albedo palety ze wspólnym k z Task 6, więc ta sama jasność co ściana w tym samym świetle),
    // ale w układzie BLOKU (pozycja lokalna [m] + aZsPrzes = miejsce oderwania): pasy jadą z bryłą, nie „pływają” po niej przy
    // spadku i obrocie. JASNOSC_BLOKU (runda 1): albedo × 1,55 — kamera ok. 40 m n.p.m. widzi blok od dołu (spody i ściany pionowe,
    // mniej nieba niż pochyłe czoło za nim); pomiar: blok z materiałem samej ściany wychodził o 18–21 (szarość 0–255) ciemniejszy
    // od skały za nim, z × 1,55 różnica +2…+5 w świetle zdjęcia (t 0,5222 / 0,627 / 0,7011). Ściany cięć (brylaBloku().przelom) — świeży przełam w barwie bazaltu (PRZELOM_BAZALT: udział), reszta
    // zwietrzała jak ściana. Bez almagre, żył, roślin i rozbryzgu (z ok. 2 km kilka pikseli); flatShading — ściany odłamu.
    var JASNOSC_BLOKU = 1.55, PRZELOM_BAZALT = 0.35, SCIANA_TON = 0.08, OBROT_BLOKU_ST = [40, 60], PRZECHYL_BLOKU_ST = [6, 14];
    function materialBloku() {
      var mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true });
      if (!c.renderer.capabilities.isWebGL2) mat.extensions = { derivatives: true };   // dFdx i flatShading (WebGL1)
      var W = Skala.WARSTWY, f = function (x) { return (+x).toFixed(6); };
      mat.onBeforeCompile = function (sh) {
        sh.vertexShader = 'attribute vec3 aZsPrzes;\nattribute float aZsPrzelom;\nattribute float aZsTon;\nvarying vec3 vZsLok;\nvarying float vZsPrzelom;\nvarying float vZsTon;\n' +
          sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vZsLok = transformed * 1000.0 + aZsPrzes;\n  vZsPrzelom = aZsPrzelom;\n  vZsTon = aZsTon;');
        sh.fragmentShader = 'varying vec3 vZsLok;\nvarying float vZsPrzelom;\nvarying float vZsTon;\n' + Skala.glsl() + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
          'float zsU = zsWspWarstwy(vZsLok);\n' +
          '  float zsFwU = max(length(vec2(dFdx(zsU), dFdy(zsU))), 1e-4);\n' +
          '  float zsW = zsPasy(zsU), zsPak = floor(zsW / ' + f(Skala.ALMAGRE.co) + ');\n' +
          '  float zsAP = 1.0 - smoothstep(' + f(1.5 * W.krok_m) + ', ' + f(5 * W.krok_m) + ', zsFwU);\n' +
          '  float zsAW = 1.0 - smoothstep(' + f(0.3 * W.krok_m) + ', ' + f(W.krok_m) + ', zsFwU);\n' +
          '  float zsTon = clamp(zsLos(zsPak + ' + f(W.ziarnoPakietu) + ') + (zsSzum(vZsLok.xz / ' + f(W.pakiet_m) + ' + vec2(3.0 * zsPak, 0.0)) - 0.5) * ' + f(W.pakietZmiennosc) + ', 0.0, 1.0);\n' +
          '  vec3 zsK = mix(ZS_BAZALT, ZS_OCHRA, 0.5 + (zsTon - 0.5) * ' + f(W.tonPakietu) + ' * zsAP);\n' +
          '  zsK *= 1.0 + (zsLos(zsW + ' + f(W.ziarnoTonu) + ') - 0.5) * ' + f(2 * W.kontrast) + ' * zsAW;\n' +
          '  zsK = mix(zsK, ZS_BAZALT, ' + f(PRZELOM_BAZALT) + ' * vZsPrzelom) * vZsTon * ' + f(JASNOSC_BLOKU) + ';\n' +
          '  vec4 diffuseColor = vec4( diffuse * zsK, opacity );');
      };
      return mat;
    }

    // Bloki: na każdym pełnym milionie lat (BLOKI_MA) blok odpada z czoła dawnego klifu (w chwili tMa = m czoło stoi D(m) od
    // dzisiejszego lądu) do morza — pod azymutem BLOK_AZ od osi kamery pełnego odsunięcia; środek i góra bloku = teren chwili m
    // BLOK_WYM.wglab_m za krawędzią zasięgu (na pochyłym czole, R20); spadek z wychyłem ku morzu, pod wodę; pył wzdłuż toru i piana w miejscu uderzenia (BLOK.uderzenie toru). Czysta
    // funkcja t (bloki(t)): skok = wejście wprost.
    function zbudujBloki(nowe, d, zasob, kx, kz) {
      var TS = root.GeologiaZejscieTeren, b = nowe.baza, pr = przesuniecieKamery(b, ODSUNIECIE.pelne_s);
      var cx = b.poz[0] + pr[0], cz = b.poz[2] + pr[2], fx = b.cel[0] - b.poz[0], fz = b.cel[2] - b.poz[2], fl = Math.hypot(fx, fz);
      var az0 = Math.atan2(fx / fl, -fz / fl), W = BLOK_WYM, RAD = Math.PI / 180;
      var lista = BLOKI_MA.map(function (m, k) {
        var D = TS.PRZEDLUZENIE_M * (1 - smoothstep((BRZEG_MA - m) / BRZEG_MA)), a = az0 + BLOK_AZ[k] * RAD, ux = Math.sin(a), uz = -Math.cos(a);
        var dd = 0, od;
        for (; dd <= 4; dd += 0.005) { od = odlegloscOdLadu(d, cx + ux * dd, cz + uz * dd); if (od <= D) break; }
        var x = cx + ux * dd, z = cz + uz * dd;
        terenWChwili(d, m);
        var H = terenChwili(d, x + ux * W.wglab_m / 1000, z + uz * W.wglab_m / 1000);
        return { m: m, x: x + ux * W.wglab_m / 1000, z: z + uz * W.wglab_m / 1000, ox: -ux, oz: -uz, H: Math.max(H, W.wys_m), czolo: [x, z], D: D };
      });
      d.szkic.bufG.set(d.siatki[0].wys); d.szkic.bufL.set(d.siatki[1].wys);           // siatki stoją w tMa 0 (P.tMaSiatki)
      // Task 9: każdy blok to osobna bryła odłamu (brylaBloku, ziarno = m) w barwach skały klifu (materialBloku)
      var mat = zasob(materialBloku());
      lista.forEach(function (B) {
        // bez indeksów (każdy trójkąt osobno): ściana odłamu ma własny ton (SCIANA_TON, los z ziarnem) i przełam całej ściany
        // (wszystkie 3 wierzchołki na płaszczyźnie cięcia) — fasety czytelne także w rozproszonym świetle zdjęcia
        var br = brylaBloku(B.m), ind = br.indeksy, n = ind.length, poz = new Float32Array(3 * n), prz = new Float32Array(3 * n);
        var przel = new Float32Array(n), ton = new Float32Array(n);
        // pasy w układzie bloku (jadą z bryłą); aZsPrzes = miejsce oderwania [m od brzegu, osie świata jak w materialSkaly] dodane do
        // pozycji LOKALNEJ — tylko wybiera wycinek pasów (każdy blok inny, tony pakietów z tej wysokości ściany); pasy nie są
        // przedłużeniem pasów ściany, bo osie bloku są obrócone względem świata (obrót przesunięcia nic by nie dał przy obrocie bryły)
        var o = [(B.x - nowe.brzeg[0]) * 1000, B.H - W.wys_m / 2, (B.z - nowe.brzeg[1]) * 1000];
        for (var j = 0; j < n; j++) {
          var w = ind[j], f = j - j % 3;
          for (var q = 0; q < 3; q++) { poz[3 * j + q] = br.pozycje[3 * w + q] / 1000; prz[3 * j + q] = o[q]; }
          przel[j] = Math.min(br.przelom[ind[f]], br.przelom[ind[f + 1]], br.przelom[ind[f + 2]]);
          ton[j] = 1 + (Skala.los(f / 3 + 1009 * B.m) - 0.5) * 2 * SCIANA_TON;
        }
        var geo = zasob(new T.BufferGeometry());
        geo.setAttribute('position', new T.BufferAttribute(poz, 3));
        geo.setAttribute('aZsPrzes', new T.BufferAttribute(prz, 3));
        geo.setAttribute('aZsPrzelom', new T.BufferAttribute(przel, 1));
        geo.setAttribute('aZsTon', new T.BufferAttribute(ton, 1));
        geo.computeVertexNormals();
        B.mesh = new T.Mesh(geo, mat);
        // lokalne +z ku kamerze pełnego odsunięcia (kierunek odsuwu toru), obrócone o OBROT_BLOKU_ST (40–60°, los z ziarnem) — od
        // strony kamery widać dwie ściany (szeroką i bok), nie płaską tarczę zwróconą w obiektyw (wariant `slonce`: szeroka ściana
        // ku Słońcu z S, bok w cieniu)
        B.mesh.rotation.order = 'YXZ';
        B.mesh.rotation.y = Math.atan2(B.ox, B.oz) + (OBROT_BLOKU_ST[0] + (OBROT_BLOKU_ST[1] - OBROT_BLOKU_ST[0]) * Skala.los(B.m + 4001)) * RAD;
        // przechył w płaszczyźnie kamery (znak i kąt z ziarnem): zarys bez pionowej krawędzi na całą wysokość
        B.mesh.rotation.z = (Skala.los(B.m + 4003) < 0.5 ? -1 : 1) * (PRZECHYL_BLOKU_ST[0] + (PRZECHYL_BLOKU_ST[1] - PRZECHYL_BLOKU_ST[0]) * Skala.los(B.m + 4007)) * RAD;
        B.mesh.visible = false; B.mesh.frustumCulled = false;
        B.mesh.receiveShadow = !!(nowe.swiatlo && nowe.swiatlo.cien);
        nowe.scena.add(B.mesh);
      });
      // cząstki: pył i piana wszystkich bloków w jednej geometrii (pozycja, krycie, rozmiar liczone w klatce)
      var los = function (i) { var v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
      var nb = PYL.n + PIANA_BLOKU.n, n = lista.length * nb;
      var poz = new Float32Array(n * 3), alfa = new Float32Array(n), rozm = new Float32Array(n), kolor = new Float32Array(n * 3), cz_ = [];
      for (var i = 0; i < n; i++) {
        var pyl = i % nb < PYL.n, kk = pyl ? PYL.kolor : PIANA_BLOKU.kolor;
        var c = new T.Color(kk[0], kk[1], kk[2]).convertSRGBToLinear();
        kolor[3 * i] = c.r; kolor[3 * i + 1] = c.g; kolor[3 * i + 2] = c.b;
        var th = los(3 * i + 1) * 2 * Math.PI, ph = Math.acos(2 * los(3 * i + 2) - 1);
        cz_.push({ pyl: pyl, q: los(3 * i), j: [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], r: los(7 * i + 5), th: th, a: los(11 * i + 3) });
      }
      var gp = zasob(new T.BufferGeometry());
      gp.setAttribute('position', new T.BufferAttribute(poz, 3).setUsage(T.DynamicDrawUsage));
      gp.setAttribute('aAlfa', new T.BufferAttribute(alfa, 1).setUsage(T.DynamicDrawUsage));
      gp.setAttribute('aRozmiar', new T.BufferAttribute(rozm, 1).setUsage(T.DynamicDrawUsage));
      gp.setAttribute('aKolor', new T.BufferAttribute(kolor, 3));
      var uni = T.UniformsUtils.clone(T.UniformsLib.fog);
      uni.uSkala = { value: 1 };
      var mp = zasob(new T.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, fog: true,
        vertexShader: ['#include <common>', '#include <fog_pars_vertex>', '#include <logdepthbuf_pars_vertex>',
          'attribute float aAlfa; attribute float aRozmiar; attribute vec3 aKolor; uniform float uSkala; varying float vAlfa; varying vec3 vKolor;',
          'void main() {', '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);', '  gl_Position = projectionMatrix * mvPosition;',
          '  gl_PointSize = aRozmiar * uSkala / max(-mvPosition.z, 1e-4);', '  vAlfa = aAlfa; vKolor = aKolor;',
          '  #include <logdepthbuf_vertex>', '  #include <fog_vertex>', '}'].join('\n'),
        fragmentShader: ['#include <common>', '#include <fog_pars_fragment>', '#include <logdepthbuf_pars_fragment>',
          'varying float vAlfa; varying vec3 vKolor;',
          'void main() {', '  #include <logdepthbuf_fragment>', '  float r = length(gl_PointCoord - 0.5) * 2.0;',
          '  float a = vAlfa * (1.0 - smoothstep(0.35, 1.0, r));', '  if (a < 0.003) discard;', '  gl_FragColor = vec4(vKolor, a);',
          '  #include <tonemapping_fragment>', '  #include <encodings_fragment>', '  #include <fog_fragment>', '}'].join('\n') }));
      var punkty = new T.Points(gp, mp);
      punkty.frustumCulled = false; punkty.visible = false; punkty.renderOrder = 3;
      nowe.scena.add(punkty);
      nowe.bloki = { lista: lista, punkty: punkty, czastki: cz_, nb: nb, kx: kx, kz: kz, v: new T.Vector3(), aktywne: false };
    }
    // położenie bloku B przy postępie p: { x, y, z } [km] (y z krzywizną) i wychył [rad]
    function torBloku(B, p, kx, kz) {
      var W = BLOK_WYM, U = BLOK.uderzenie, y0 = B.H - W.wys_m / 2, h2 = W.wys_m / 2;
      var y = p <= U ? y0 - (y0 - h2) * (p / U) * (p / U) : h2 - 1.1 * W.wys_m * (p - U) / (1 - U);
      var o = W.odsuw_m * p / 1000, x = B.x + B.ox * o, z = B.z + B.oz * o, dx = x - kx, dz = z - kz;
      return { x: x, y: y / 1000 - (dx * dx + dz * dz) * SPADEK_KM, z: z, kat: W.wychyl_st * Math.PI / 180 * p * p };
    }
    function ustawBloki(t) {
      var Bl = sc.bloki, st = bloki(t), wid = 0, kad = 0, akt = false, k = sc.kamera, v = Bl.v;
      Bl.lista.forEach(function (B, i) {
        var s = st[i], m = B.mesh;
        m.visible = s.postep > 0 && s.postep < 1;
        if (m.visible) {
          var tor = torBloku(B, s.postep, Bl.kx, Bl.kz);
          m.position.set(tor.x, tor.y, tor.z); m.rotation.x = tor.kat;
          wid++;
          v.set(tor.x, tor.y, tor.z).project(k);
          if (v.z > -1 && v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) kad++;
        }
        if (s.pyl > 0 || s.piana > 0) akt = true;
      });
      var pk = Bl.punkty;
      pk.visible = akt;
      if (akt || Bl.aktywne) {
        var g = pk.geometry, poz = g.attributes.position.array, al = g.attributes.aAlfa.array, rz = g.attributes.aRozmiar.array;
        Bl.czastki.forEach(function (c, i) {
          var b = Math.floor(i / Bl.nb), B = Bl.lista[b], s = st[b], o;
          if (c.pyl) {
            var gp = Math.min(1, Math.max(0, (t - s.start) / BLOK.pyl_s)), tor = torBloku(B, Math.min(c.q, s.postep), Bl.kx, Bl.kz);
            var r = (PYL.rozrost_m[0] + (PYL.rozrost_m[1] - PYL.rozrost_m[0]) * gp) / 1000;
            poz[3 * i] = tor.x + c.j[0] * r; poz[3 * i + 1] = tor.y + c.j[1] * r * 0.6 + PYL.wznios_m * gp / 1000; poz[3 * i + 2] = tor.z + c.j[2] * r;
            rz[i] = (PYL.rozmiar_m[0] + (PYL.rozmiar_m[1] - PYL.rozmiar_m[0]) * (0.5 * gp + 0.5 * c.r)) / 1000;
            al[i] = s.pyl * (PYL.krycie[0] + (PYL.krycie[1] - PYL.krycie[0]) * c.a) * (c.q <= s.postep ? 1 : 0);
          } else {
            var ti = t - s.start - BLOK.uderzenie * BLOK.spadek_s, g2 = Math.min(1, Math.max(0, ti / BLOK.piana_s));
            o = torBloku(B, BLOK.uderzenie, Bl.kx, Bl.kz);
            var rr = (PIANA_BLOKU.promien_m[0] + (PIANA_BLOKU.promien_m[1] - PIANA_BLOKU.promien_m[0]) * g2) * (0.35 + 0.65 * c.r) / 1000;
            var x = o.x + Math.cos(c.th) * rr, z = o.z + Math.sin(c.th) * rr, dx = x - Bl.kx, dz = z - Bl.kz;
            poz[3 * i] = x; poz[3 * i + 1] = PIANA_BLOKU.nad_m / 1000 - (dx * dx + dz * dz) * SPADEK_KM; poz[3 * i + 2] = z;
            rz[i] = (PIANA_BLOKU.rozmiar_m[0] + (PIANA_BLOKU.rozmiar_m[1] - PIANA_BLOKU.rozmiar_m[0]) * c.r) / 1000;
            al[i] = s.piana * PIANA_BLOKU.krycie * (0.5 + 0.5 * c.a);
          }
        });
        g.attributes.position.needsUpdate = true; g.attributes.aAlfa.needsUpdate = true; g.attributes.aRozmiar.needsUpdate = true;
        Bl.aktywne = akt;
      }
      return { ile: ileBlokow(t), widoczne: wid, wKadrze: kad, pyl: st.some(function (x) { return x.pyl > 0; }), piana: st.some(function (x) { return x.piana > 0; }) };
    }
    // scena chwili t (po ustawKamere): teren, linia z podpisem, bloki — wynik do stan().obraz
    function aktualizujScene(t) {
      aktualizujTeren(t);
      sc.kamera.updateMatrixWorld();
      sc.linia.grupa.visible = t >= LINIA_OD_S;                 // R19: od chwili tMa 5,0 (9 s) do końca ujęcia
      var li = liniaWKadrze(), bl = ustawBloki(t), dm = P.dom, pod = li.podpis;
      var klucz = pod ? Math.round(pod[0] * P.kadr.w) + ',' + Math.round(pod[1] * P.kadr.h) : null;
      if (klucz !== dm.podpis) {
        ui.podpis.hidden = !pod;
        if (pod) { ui.podpis.style.left = Math.round(pod[0] * P.kadr.w) + 'px'; ui.podpis.style.top = Math.round(pod[1] * P.kadr.h) + 'px'; }
        dm.podpis = klucz;
      }
      P.obraz = { tMaSiatki: P.tMaSiatki, linia: { widoczna: sc.linia.grupa.visible, wKadrze: li.wKadrze, wierzcholki: sc.linia.n,
        podpis: pod ? { tekst: PODPIS_LINII, x: pod[0], y: pod[1] } : null }, bloki: bl, msTerenu: P.msTerenu };
    }

    // G6 w przeglądarce: maska nieba sceny (osobny przebieg do celu 1024×576, kamera pozy bez najazdu, całe zdjęcie) vs linia
    // nieba zdjęcia; statystyki tą samą funkcją co node (GeologiaZejsciePoza.statystykiKadru / blad)
    function zmierzG6(d) {
      var W = MASKA.w, H = d.zdjecie.h, r = c.renderer, s = sc.scena, b = sc.baza;
      var rt = new T.WebGLRenderTarget(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true, stencilBuffer: false });
      var kam = new T.PerspectiveCamera(b.fov, W / H, BLIZEJ_KM, DALEJ_KM), bufor = new Uint8Array(W * H * 4);
      kam.position.fromArray(b.poz); kam.up.fromArray(b.gora); kam.lookAt(b.cel[0], b.cel[1], b.cel[2]); kam.updateProjectionMatrix();
      var mat = new T.MeshBasicMaterial({ color: 0xffffff }), tlo = s.background, mgla = s.fog;
      s.overrideMaterial = mat; s.background = new T.Color(0x000000); s.fog = null; sc.kopula.visible = false;   // kopuła nieba to nie teren
      try {
        r.setRenderTarget(rt);
        r.render(s, kam);
        r.readRenderTargetPixels(rt, 0, 0, W, H, bufor);
      } finally {
        r.setRenderTarget(null);
        s.overrideMaterial = null; s.background = tlo; s.fog = mgla; sc.kopula.visible = true;
        rt.dispose(); mat.dispose();
      }
      var lr = new Float32Array(W);
      for (var x = 0; x < W; x++) {
        var y = 0;
        for (; y < H; y++) if (bufor[((H - 1 - y) * W + x) * 4] > MASKA.prog) break;   // readPixels: wiersz 0 = dół
        lr[x] = y >= H ? NaN : y / H;
      }
      var lz = d.zdjecie.linia, pf = pasFilmu(WYMIAR_ZDJECIA[0], WYMIAR_ZDJECIA[1], KK.PROPORCJA);
      var pk = d.kotwica.g6 && d.kotwica.g6.pasKadru || { od: 0.128, do: 0.872 };
      var pe = Poza.blad(Poza.bezGornejKrawedzi(lz), lr);
      var r6 = function (v) { return Math.round(v * 1e6) / 1e6; };
      // ta sama struktura co kotwice.json g6.pasKadru / g6.pasFilmu (bez odcinków)
      var pas = function (od, doo) {
        var st = Poza.statystykiKadru(lz, lr, { od: od, do: doo, wysokoscPx: WYMIAR_ZDJECIA[1], szerokoscPx: WYMIAR_ZDJECIA[0] });
        return { od: r6(od), do: r6(doo), rmsPrzyciete: r6(st.rmsPrzyciete), kolumnPonadProgiem: st.kolumnPonadProgiem, kolumn: st.kolumn,
          mediana_px: Math.round(st.mediana_px * 10) / 10, maks_px: Math.round(st.maks_px * 10) / 10 };
      };
      var sF = pas(pf.od, pf.do), sK = pas(pk.od, pk.do);
      // smoke: obie linie do porównania z node (scripts/smoke-geologia.mjs, kontrolaKlifu) — diagnostyka().linieG6
      P.linieG6 = smoke ? { render: Array.prototype.slice.call(lr), zdjecie: Array.prototype.slice.call(lz), w: W, h: H } : null;
      return { rms: sF.rmsPrzyciete, n: sF.kolumn, pasFilmu: sF, pasKadru: sK,
        pelne: { rms: r6(pe.rms), rmsPrzyciete: r6(pe.rmsPrzyciete), n: pe.n },
        jednostka: 'ułamek wysokości zdjęcia', maska: W + '×' + H };
    }

    function zwolnijScene() {
      if (!sc) return;
      sc.zasoby.forEach(function (x) { x.dispose(); });
      zwolnijCien(sc);
      sc = null;
      c.renderer.renderLists.dispose();
    }
    // kamera chwili t: poza 65 (GeologiaZejsciePoza.kamera — jedyne miejsce zamiany pozy na wektory), najazd ku celowi w fazie
    // „dziś”; fov i proporcja całego zdjęcia, setViewOffset = prostokąt kadru w układzie zdjęcia (kadrZdjecia)
    // Task 7 (R17): poza 65 + przesuniecieKamery (wstecz wzdłuż osi widzenia i w górę; kierunek, fov i setViewOffset bez zmian, więc
    // kadr zdjęcia — prostokąt kadrZdjecia — i horyzont na 88% zostają tym samym rzutem, przesuwa się tylko środek rzutu)
    function pozaKamery(t) {
      if (!sc) return null;
      var b = sc.baza, f = najazd(t), pr = przesuniecieKamery(b, t);
      var poz = [0, 1, 2].map(function (i) { return b.poz[i] + pr[i] + (sc.cel[i] - b.poz[i]) * f; });
      return { poz: poz, cel: [0, 1, 2].map(function (i) { return poz[i] + b.cel[i] - b.poz[i]; }), gora: b.gora.slice(), fov: b.fov, najazd: f,
        celNajazdu: sc.cel.slice(), przesuniecie: pr };
    }
    // R17: kamera nad terenem chwili — teren z buforów szkicu (ten sam, z którego są wierzchołki), morze = 0
    function nadTerenem(p) {
      if (!sc || !p || !P.dane) return { nadTerenem_m: null, nadLadem: null };
      var h = terenChwili(P.dane, p.poz[0], p.poz[2]), lad = h > 0;
      return { nadTerenem_m: p.poz[1] * 1000 - (lad ? h : 0), nadLadem: lad,
        odFrontu_m: odlegloscOdLadu(P.dane, p.poz[0], p.poz[2]) - zasiegKlifu(tMaKlifu(Z.t)) };
    }
    function ustawKamere(t) {
      var p = pozaKamery(t), k = sc.kamera, kd = P.kadr, r = kadrZdjecia(kd, WYMIAR_ZDJECIA[0], WYMIAR_ZDJECIA[1]);
      k.position.fromArray(p.poz); k.up.fromArray(p.gora); k.lookAt(p.cel[0], p.cel[1], p.cel[2]);
      k.fov = p.fov; k.aspect = WYMIAR_ZDJECIA[0] / WYMIAR_ZDJECIA[1];
      k.setViewOffset(r.w, r.h, -r.x, -r.y, Math.max(1, kd.w), Math.max(1, kd.h));   // woła updateProjectionMatrix
      return p;
    }
    // DOM chwili t (tylko przy zmianie): krycie zdjęcia, plakietka, licznik (Task 7: tMa fazy brzegu; tu dziś)
    function aktualizuj(t) {
      var kr = kryciaZdjecia(t), pl = plakietka(t), li = F.licznik(tMaKlifu(t)), dm = P.dom;
      if (kr !== dm.krycie) { ui.zdjecie.style.opacity = String(kr); ui.zdjecie.style.visibility = kr > 0 ? '' : 'hidden'; dm.krycie = kr; }
      if (pl !== dm.plakietka) { ui.plakietka.hidden = !pl; if (pl) ui.plakietka.textContent = pl; dm.plakietka = pl; }
      if (li !== dm.licznik) { ui.licznik.textContent = li; dm.licznik = li; }
    }

    /* ---------- sterowanie ---------- */
    function pauza(wl) {
      if (!P.gotowy || smoke) return;
      if (wl === undefined && Z.koniec) { Z.skok(0); Z.pauza(false); P.koniecPokazany = false; }   // koniec: spacja = od początku
      else Z.pauza(wl === undefined ? !Z.pauza() : wl);
      P.brudny = true;
      odswiezPauze();
    }
    function klik() { if (P.aktywny) pauza(); }
    var sterowanie = { pauza: function (b) {
      if (P.gotowy) pauza(!!b); else if (P.aktywny && !smoke) Z.pauza(!!b);
      return Z.pauza();
    } };

    /* ---------- API ---------- */
    function wejdz(film, opcje) {
      zbudujUI();
      var o = opcje || {};
      P.opcje = { swiatlo: o.swiatlo === 'slonce' ? 'slonce' : 'zdjecie', godz: typeof o.godz === 'string' ? o.godz : null };
      var W = swiatloKlifu(P.opcje.swiatlo, P.opcje.godz), zmiana = JSON.stringify(W) !== JSON.stringify(P.swiatlo);
      P.swiatlo = W;
      var juz = P.aktywny && P.film === film && P.gotowy && sc;
      if (juz && zmiana) { ustawSwiatlo(sc, W); if (W.komunikat) c.komunikat(W.komunikat); }   // zmiana &swiatlo / &godz w adresie bez przebudowy
      P.aktywny = true; P.film = film;
      ui.film.hidden = false;
      if (!cisza && !smoke) cisza = KK.cisza(korzen, { klasa: 'ge-cisza' });
      if (smoke) { korzen.classList.add('ge-cisza'); P.klasaCiszy = true; }
      if (!odepnij && !smoke) odepnij = F.podepnijWidocznosc(doc, sterowanie);
      if (!klikPodpiety && !smoke) { c.renderer.domElement.addEventListener('click', klik); klikPodpiety = true; }
      if (juz) { if (smoke) Z.skok((zap.t || 0) * DLUGOSC_S); P.brudny = true; return; }
      zwolnijScene();
      P.gotowy = false; P.koniecPokazany = false; P.g6 = null; P.dom = { krycie: null, plakietka: undefined, licznik: null, podpis: null };   // plakietka: undefined — pierwsza chwila zawsze ustawia (null = brak plakietki)
      P.obraz = null; P.dane = null; P.tMaSiatki = NaN; P.sumaY = null;
      if (ui.podpis) ui.podpis.hidden = true;
      Z.skok(smoke ? (zap.t || 0) * DLUGOSC_S : 0);
      Z.pauza(!smoke && !!(doc && doc.hidden));
      odswiezPauze();
      aktualizuj(Z.t);                                  // zdjęcie i plakietka chwili od razu (także przed gotowością)
      var moja = ++P.budowa;
      c.komunikat('Wczytuję film…', true);
      Promise.all([wczytajDane(), zdjecieGotowe()]).then(function (r) {
        if (moja !== P.budowa || !P.aktywny) return;
        P.dane = r[0];
        zbudujScene(r[0]);
        P.gotowy = true; P.brudny = true;
        c.komunikat(P.swiatlo.komunikat || '');           // słońce pod horyzontem → światło zdjęcia (komunikat znika po 6 s)
        odswiezPauze();
      }).then(null, function (e) {
        if (moja !== P.budowa) return;
        zwolnijScene();
        var msg = e && e.message || String(e);
        console.error('Geologia: ' + (e && e.lidar ? msg : 'film „klif” — ' + msg));
        c.komunikat('Nie udało się uruchomić filmu (' + msg + ').', true);
      });
    }
    function wyjdz() {
      if (!P.aktywny && !sc && !cisza && !odepnij && !klikPodpiety && !P.klasaCiszy) return;
      P.aktywny = false; P.gotowy = false; P.budowa++;
      if (cisza) { cisza.zwolnij(); cisza = null; }
      if (P.klasaCiszy) { korzen.classList.remove('ge-cisza'); P.klasaCiszy = false; }
      if (odepnij) { odepnij(); odepnij = null; }
      if (klikPodpiety) { c.renderer.domElement.removeEventListener('click', klik); klikPodpiety = false; }
      if (ui) { ui.film.hidden = true; ui.pauza.hidden = true; }
      zwolnijScene();
    }
    function klatka(dt) {
      if (P.aktywny && P.utrata) { if (!P.utrataPokazana) { P.utrataPokazana = true; c.komunikat(KOMUNIKAT_UTRATY, true); } return true; }
      if (!P.aktywny || !P.gotowy || !sc || !P.kadr) return false;
      if (smoke && !P.brudny) return true;
      P.brudny = false;
      if (!smoke) Z.krok(dt);
      if (Z.koniec && !P.koniecPokazany) { P.koniecPokazany = true; odswiezPauze(); }
      ustawKamere(Z.t);
      aktualizuj(Z.t);
      aktualizujScene(Z.t);
      var r = c.renderer, ac = r.autoClear, U = sc.uni, mk = P.maska, tlo = sc.scena.background;
      // cząstki bloków: rozmiar w metrach → piksele (wysokość bufora rysowania · skala rzutu pionowego / 2)
      sc.bloki.punkty.material.uniforms.uSkala.value = r.domElement.height * sc.kamera.projectionMatrix.elements[5] / 2;
      U.uCzas.value = Z.t;                               // fale, piana i chmury: czas ujęcia (skok = wejście wprost)
      sc.kopula.position.copy(sc.kamera.position); sc.kopula.updateMatrixWorld();
      if (sc.cienDoOdswiezenia) { r.shadowMap.needsUpdate = true; sc.cienDoOdswiezenia = false; }   // mapa cieni: raz na zmianę światła
      // smoke (skok z maską): 'niebo' — bez kopuły, tło czarne (linia nieba kanwy); 'morze' — piksele morza magenta (udział w kadrze)
      if (mk === 'niebo') { sc.kopula.visible = false; sc.scena.background = new T.Color(0x000000); }
      if (mk === 'morze') U.uMaska.value = 1;
      r.setRenderTarget(null);
      r.toneMappingExposure = 1;
      r.autoClear = true;
      r.render(sc.scena, sc.kamera);
      r.autoClear = ac;
      if (mk) { sc.kopula.visible = true; sc.scena.background = tlo; U.uMaska.value = 0; P.brudny = true; }
      return true;
    }
    function dopasuj(w, h) {
      var k = KK.kadrKinowy(w, h);
      P.kadr = k; P.brudny = true;
      zbudujUI();
      var s = ui.film.style;
      s.left = k.x + 'px'; s.top = k.y + 'px'; s.width = k.w + 'px'; s.height = k.h + 'px';
      s.setProperty('--zs-film-h', k.h + 'px');
      ui.film.dataset.pion = String(h > w);
      var r = kadrZdjecia(k, WYMIAR_ZDJECIA[0], WYMIAR_ZDJECIA[1]), z = ui.zdjecie.style;
      z.left = r.x + 'px'; z.top = r.y + 'px'; z.width = r.w + 'px'; z.height = r.h + 'px';
      return k;
    }
    function klawisz(k) {
      if (!P.aktywny) return false;
      if (k === ' ') { pauza(); return true; }
      if (k === 'Escape') { c.doUkladu(); return true; }
      return false;
    }
    function kameraStanu(t) {
      var p = pozaKamery(t);
      if (!p) return null;
      var nt = nadTerenem(p);
      p.nadTerenem_m = nt.nadTerenem_m; p.nadLadem = nt.nadLadem; p.odFrontu_m = nt.odFrontu_m;
      return p;
    }
    function stan() {
      var t = Z.t, kd = P.kadr;
      return { film: P.film, t: t, dlugosc_s: DLUGOSC_S, faza: faza(t), krycieZdjecia: kryciaZdjecia(t), plakietka: plakietka(t),
        pauza: Z.pauza(), koniec: Z.koniec, gotowa: !!(P.gotowy && P.aktywny), swiatlo: P.opcje.swiatlo || 'zdjecie', godz: P.opcje.godz || null,
        oswietlenie: { wariant: P.swiatlo.wariant, godz: P.swiatlo.godz, az: P.swiatlo.az, el: P.swiatlo.el, intensywnosc: P.swiatlo.intensywnosc,
          ambient: P.swiatlo.ambient, chmury: P.swiatlo.chmury, cien: P.swiatlo.cien, komunikat: P.swiatlo.komunikat,
          mapaCieni: !!(sc && sc.slonce && sc.slonce.shadow.map), mapaCieniRozmiar: sc ? sc.mapaCieni : null },
        kontekst: P.utrata ? 'utracony' : 'ok',
        morze: sc ? { pole: [sc.morze.material.uniforms.uRozm.value.x, sc.morze.material.uniforms.uRozm.value.y] } : null,
        kamera: kameraStanu(t), g6: P.g6, skala: sc ? { brzeg: sc.brzeg.slice() } : null,
        zdjecie: { prostokat: kd ? kadrZdjecia(kd, WYMIAR_ZDJECIA[0], WYMIAR_ZDJECIA[1]) : null, wymiar: WYMIAR_ZDJECIA.slice() },
        tMa: tMaKlifu(t), licznik: F.licznik(tMaKlifu(t)),
        obraz: sc && P.obraz ? Object.assign({ sumaY: sumaY() }, P.obraz) : null,
        dom: ui ? { plakietka: ui.plakietka.hidden ? null : ui.plakietka.textContent, licznik: ui.licznik.textContent,
          podpis: ui.podpis.hidden ? null : ui.podpis.textContent,
          krycieZdjecia: ui.zdjecie.style.visibility === 'hidden' ? 0 : +(ui.zdjecie.style.opacity || 1), stopka: ui.stopka.textContent } : null,
        kadr: kd ? { x: kd.x, y: kd.y, w: kd.w, h: kd.h, tryb: kd.tryb } : null };
    }
    // opcje (tylko smoke): { maska: 'niebo' | 'morze' } — ta jedna klatka z maską (kanwa czytana w tym samym zadaniu), następna normalna
    function skok(ulamek, opcje) {
      if (!P.gotowy) return null;
      var u = +ulamek; u = u > 0 ? (u < 1 ? u : 1) : 0;
      Z.skok(u * DLUGOSC_S); P.koniecPokazany = false; P.brudny = true;
      P.maska = smoke && opcje && (opcje.maska === 'niebo' || opcje.maska === 'morze') ? opcje.maska : null;
      klatka(0);
      P.maska = null;
      return stan();
    }
    function diagnostyka() {
      if (!sc) return { geometrie: 0, materialy: 0, tekstury: 0, wierzcholki: 0 };
      var g = sc.zasoby.filter(function (x) { return x.isBufferGeometry; });
      // tekstury: pole morza (2) + mapa cieni słońca, gdy jest (render target)
      var d = { geometrie: g.length, materialy: sc.zasoby.filter(function (x) { return x.isMaterial; }).length,
        tekstury: sc.zasoby.filter(function (x) { return x.isTexture; }).length + (sc.slonce.shadow.map ? 1 : 0),
        wierzcholki: g.reduce(function (s, x) { return s + x.attributes.position.count; }, 0) };
      if (smoke && P.linieG6) d.linieG6 = P.linieG6;
      return d;
    }

    return { wejdz: wejdz, wyjdz: wyjdz, klatka: klatka, dopasuj: dopasuj, klawisz: klawisz, stan: stan, skok: skok, diagnostyka: diagnostyka,
      gotowy: function () { return !!(P.gotowy && P.aktywny); } };
  }

  var api = { FILMY: FILMY, DLUGOSC_S: DLUGOSC_S, FAZY: FAZY, ZDJECIE: ZDJECIE, WYMIAR_ZDJECIA: WYMIAR_ZDJECIA, PLAKIETKA_ZDJECIA: PLAKIETKA_ZDJECIA,
    ATRYBUCJA: ATRYBUCJA, pasFilmu: pasFilmu, HORYZONT_ZDJECIA: HORYZONT_ZDJECIA, HORYZONT_KADRU: HORYZONT_KADRU, NAJAZD: NAJAZD,
    GODZ_SLONCA: GODZ_SLONCA, GODZ_ZDJECIA: GODZ_ZDJECIA, MIEJSCE_SLONCA: MIEJSCE_SLONCA, swiatloKlifu: swiatloKlifu,
    faza: faza, kryciaZdjecia: kryciaZdjecia, plakietkaZdjecia: plakietkaZdjecia, najazd: najazd, kadrZdjecia: kadrZdjecia, utworz: utworz,
    BRZEG_MA: BRZEG_MA, PLAKIETKA_PRZESZLOSCI: PLAKIETKA_PRZESZLOSCI, PODPIS_LINII: PODPIS_LINII, BLOKI_MA: BLOKI_MA, BLOK: BLOK,
    ODSUNIECIE: ODSUNIECIE, LINIA_OD_S: LINIA_OD_S, zasiegKlifu: zasiegKlifu, czasBrzegu: czasBrzegu, tMaKlifu: tMaKlifu, plakietka: plakietka, startBloku: startBloku, ileBlokow: ileBlokow,
    bloki: bloki, odsuniecie: odsuniecie, przesuniecieKamery: przesuniecieKamery, liniaDawnegoBrzegu: liniaDawnegoBrzegu,
    PAS_ZSZYCIA_M: PAS_ZSZYCIA_M, pasZszycia: pasZszycia, zszyj: zszyj, BLOK_WYM: BLOK_WYM, BRYLA: BRYLA, brylaBloku: brylaBloku };
  if (WNODE) module.exports = api; else root.GeologiaZejscieKlif = api;
})(typeof window !== 'undefined' ? window : globalThis);
