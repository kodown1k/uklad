'use strict';
/* Film „Zejście” (zakładka Geologia) — tryb `film`: animatik aktu 6 w kadrze kinowym. Szare bryły — animatik służy ocenie
   TEMPA i KAMERY, czytelność ważniejsza niż ładność. Task 5: szkielet (teren LiDAR, kadr, zegar, pauza); Task 6: teren w czasie
   (GeologiaZejscieTeren.wysokosci), pasy warstw, kontur dziś, bryły zdarzeń (żyły, gruz osuwisk, blok klifu), słowo i licznik.
   Dual-export: w node (testy) czysta część — FILMY, PLAKIETKA, ATRYBUCJA, zegar(), podepnijWidocznosc(), kolorWarstwy(), licznik();
   w przeglądarce window.GeologiaZejscie (plus utworz). Ładuje się z PLIKI przed widok.js (po teren.js i modułach zejscie/).

   zegar(dlugosc_s?) → { krok(dt), pauza(bool?) → bool, skok(t), t, koniec } — t [s] przycięte do [0, dlugosc_s || DLUGOSC_S]; w pauzie krok nie
     przesuwa t; na końcu t = DLUGOSC_S i stoi (koniec = true; skok wstecz go zdejmuje). pauza() bez argumentu = stan.
   podepnijWidocznosc(doc, zegar) → odepnij() — visibilitychange z doc.hidden → zegar.pauza(true); powrót NIE wznawia
     (spacja albo klik, jak w pokazie po pauzie ręcznej).
   kolorWarstwy(xKm, yKm, almagre?) → [r,g,b] (0–1, sRGB) — pasy co PAS_M = 40 m z upadem UPAD_ST = 20° ku W:
     pas p = floor((y − x·tan 20°)·1000 / 40), szarości 0,50 / 0,56 na przemian (R16: spokojnie, nie „zebra”); almagre ∈ [0, 1]
     = udział pomarańczowych pasów (albedo #a8613a, w kadrze ok. #c06a32) o grubości 10 m na dolnej granicy co 5. pasu (p ≡ 0 mod 5 → co 200 m wysokości
     wzdłuż pionu); xKm = km na wschód od południka odniesienia upadu (w filmie: cel kotwicy `przekroj` — klif zachodni
     taktu 1), yKm = wysokość [km]. Film: udział 0 przed postojem `gleba`, wyłania się przez 1,5 s od jego startu, potem 1
     (funkcja t, nie tMa).
   licznik(tMa) → '−6,5 mln lat' (≥ 1: jedna cyfra po przecinku), '−500 tys. lat' (< 1, całe tysiące), 'dziś' (0, NaN i mniej
     niż pół tysiąca lat — zegar dojeżdża do 0 płynnie, „−0 tys. lat” nie istnieje).
   GeologiaZejscie.utworz(ctx) → { wejdz(film), wyjdz(), klatka(dt) → bool, dopasuj(w, h) → kadr, klawisz(key) → bool,
     gotowy(), stan(), skok(ulamek), diagnostyka() }
   ctx = { T, renderer, korzen, smoke, zap, el(tag, klasa, tekst, rodzic), guzik, komunikat(t, trwaly), doUkladu(), pelnyEkran(),
     dekodujObraz(url) → Promise<{ w, h, rgba }> } — ten sam wzorzec co GeologiaPokaz.utworz (geologia/pokaz.js).
   stan() → { film, t [s], dlugosc_s, tMa, zdarzenie (GeologiaZejscieCzas.zdarzenieWChwili), pauza, koniec, gotowa,
     kamera: { poz, cel, fov } | null, nadTerenem_m, nadLadem, slowo: { tekst, widoczne }, licznik, obraz, kadr }.
     nadTerenem_m = y kamery − max(0, teren chwili pod kamerą) [m] (teren = wysokosci(tMa) pełnej rozdzielczości, dwuliniowo;
     poza siatką morze); nadLadem = teren pod kamerą > 0 (R6: nad lądem > 20 m, nad morzem > 0). obraz = stan brył i siatki
     (tMa siatki, suma wysokości wierzchołków, żyły, gruz, klif) — porównywany w smoke: skok 0,1 → 0,9 = wejście wprost w 0,9.
   Dane: geologia/teneryfa/masca/lidar.json + lidar.png (terrarium, dekodowane bez zarządzania kolorem — ctx.dekodujObraz);
   kontrola szczytu i dna co do metra z lidar.json (jak rzeźba makiety) — przy niezgodności „Geologia: LiDAR zdekodowany
   z błędem …” i gotowy() = false (smoke czerwony, nie cichy pusty kadr). Stan szkicu terenu (GeologiaZejscieTeren.przygotuj,
   kilkaset ms) liczony raz razem z danymi i trzymany między wejściami.
   Teren w czasie: wysokosci(stan, tMa, bufor) na PEŁNEJ siatce LiDAR (777×999, 2–3 ms) do jednego bufora (bez alokacji
   w klatce), siatka filmu bierze co KROK_SIATKI-tą próbkę — stan szkicu (obwiednia, transformata odległości, płaty, R3/R5)
   zostaje taki, jak go przetestowano w Task 3, a nadTerenem_m i góra żył czytają ten sam bufor. Aktualizacja, gdy tMa zmieniło
   się o > 1e-4 (oraz dokładnie w postoju i w 0 — siatka nie zostaje 1e-4 przed LiDAR „dziś”): wierzchołki i normalne
   z różnic skończonych na regularnej siatce (O(n), zamiast computeVertexNormals po 1,2 mln indeksów; teren cieniowany
   gładko — fasety 20 m z pozy końcowej znikają).
   GeologiaZejscieSkala.szerokoscAlmagrePx(m/px) (skala.js, od Zejście 1a Task 5; wcześniej tutaj) → szerokość pasa almagre na
     ekranie: 10 m w pikselach przycięte do [1,5; 4] px (R17; shader:
     długość gradientu ekranowego współrzędnej warstwy, brzeg wygładzony ~1 px; bez pochodnych — WebGL1 bez OES_standard_derivatives — pas fizyczny
     10 m z kolorWarstwy). obraz.pochodne mówi, którą drogą idzie kadr.
   Pasy warstw i almagre: kolorWarstwy liczony per piksel w shaderze terenu (onBeforeCompile, stałe wstrzyknięte z JS) — barwy
   wierzchołków przy oczku 20 m i pasie 40 m dawały zęby piły i pionowe smugi na ścianach.
   Scena: siatka co KROK_SIATKI próbek (oczko ok. 18 m E–W × 20 m N–S) jako PlaneGeometry w układzie sceny (1 j. = 1 km, +x wschód,
   +z południe, Teren.doLokalnych); komórki morza (≤ 0) pod taflą (MORZE_POD_KM). Fartuch: pas FARTUCH_SZER_KM przy każdej
   krawędzi siatki opada łagodnie (smoothstep, szerokość falująca wzdłuż krawędzi) do FARTUCH_KM — krawędź LiDAR (N i E
   przecinają masyw na 1,1 km) nie stoi prostą ścianą. Tafla morza MORZE_ROZMIAR_KM wokół środka siatki; tło (niebo) jaśniejsze
   i chłodniejsze od morza, mgła w kolorze tła, daleko (horyzont = krawędź tafli, nie zlewa się z niebem).
   Kontur dziś (spec: „przerywana linia dzisiejszego terenu — widz widzi, gdzie teraz stoi w wtedy”): linie LiDAR co 250 m
   w obu osiach (tylko ląd, poza fartuchem), LineDashedMaterial z planu; rysowane w drugim przebiegu po wyczyszczeniu głębi,
   zasłaniane tylko przez dzisiejszy teren (niewidoczna siatka LiDAR zapisująca głębię) — więc widać je przez masyw dawnego
   terenu, a nie widać ich tyłu za dzisiejszymi grzbietami.
   Bryły (czyste funkcje czasu filmu t; skok w dowolne t daje ten sam obraz):
     żyły (R12) — od postoju `zyly` ZYLY.ile jasnych płyt N–S (0,6 km × wysokość masywu × 12 m) na klifie zachodnim w kadrze
       taktu 1: środek roju = cel kotwicy `przekroj` + 0,4 km ku morzu azymutem 250° (R4: na dawnym lądzie, za jego frontem); wysuwają się z dołu
       przez 2 s; od postoju `wawoz` góra płyt w 1,5 s schodzi do terenu chwili i dalej za nim idzie. obraz.zyly: ndc środka
       roju z kamery chwili i promien ('zyla' | 'teren' | 'nic') — pierwsze trafienie promienia kamera → środek roju;
     gruz (R13) — na postojach `osuwisko-1` i `osuwisko-2` GRUZ.ile szarych sześcianów 160–320 m z płatu osuwiska
       (GeologiaZejscieTeren.PLATY, start w siatce i poza fartuchem) zsuwa się w 2 s ku NNE po terenie chwili (bez fizyki)
       i zatrzymuje na krawędzi płatu (albo brzegu fartucha — płat 1 sięga poza siatkę); 0,5 s po końcu postoju zapada się
       w teren (wybór: znika z postojem, nie z wypełnieniem — wypełnienie trwa całą przerwę, a gruz przy krawędzi płatu, gdzie
       niecka jest płytka, nie zostałby przykryty). obraz.gruz.wKadrze = ile środków sześcianów rzutuje się do kadru;
     blizna (R13) — niecka płatu przyciemniona w shaderze terenu do jasności BLIZNA.jasnosc z wagą = kształt płatu, od tMa
       osuwiska (6,2 / 6,1) do końca jego wypełnienia (6,1 / 5,0), zanika razem z wypełnieniem (obraz.blizna);
     klif — na postoju `klif` blok 120 × 80 × 60 m odrywa się od krawędzi klifu przed pozą końcową (najbliższy ląd > 50 m
       z kotwicy `koniec`) i w 1,5 s spada do morza; 0,5 s po końcu postoju tonie.
   DOM: .zs-licznik (prawy górny róg kadru, stale), .zs-slowo (słowo zdarzenia od startu postoju do 0,5 s po jego końcu;
   w kontenerze nad kadrem, pozycja z KinoKadr.ukladNapisow — w pasie pod kadrem albo nad dołem kadru).
   Smoke (?smoke&geologia=teneryfa&film=zejscie&t=0..1): zegar stoi na t · DLUGOSC_S, klatka tylko po zmianie, interfejs
   od razu schowany. Zasoby (geometrie, materiały) powstają przy wejściu i są zwalniane w wyjdz() (widok woła je przy
   wyjściu z trybu i z zakładki — także wprost do Myśliwców i Zjawisk). wyjdz() bez niczego do zwolnienia (film nieaktywny —
   widok woła je przy każdym otworz pokazu/makiety) nic nie robi; klasę ge-cisza zdejmuje tylko film, który ją ustawił.
   Karta w tle w trakcie wczytywania (albo wejście w karcie w tle) zostawia zegar w pauzie — po zbudowaniu sceny film stoi.
   Klasy DOM: prefiks `zs-` (`zj-` ma zakładka Zjawiska). */
(function (root) {
  var WNODE = typeof module !== 'undefined' && module.exports;
  var Czas = WNODE ? require('./os-czasu.js') : root.GeologiaZejscieCzas;
  var Skala = WNODE ? require('./skala.js') : root.GeologiaZejscieSkala;   // almagre (R16/R17) wspólne z filmem klif
  var D = Czas.DLUGOSC_S;

  var FILMY = ['zejscie'];                          // ta sama lista co GeologiaLadowanie.FILMY (test)
  var PLAKIETKA = 'SZKIC — ANIMATIK';               // Global Constraints: animatik nie udaje rekonstrukcji
  var ATRYBUCJA = 'MDT05-cob1 2008-2015 CC-BY 4.0 scne.es';   // dosłownie = lidar.json.licencja (test)
  var KATALOG = 'geologia/teneryfa/masca/';
  var KROK_SIATKI = 2;            // co 2. próbka LiDAR (10 m/piksel) → oczko 20 m
  var FARTUCH_KM = -0.2;          // krawędź siatki opada pod morze (kamera pierwszego taktu stoi za zachodnią krawędzią)
  var FARTUCH_SZER_KM = 0.8;      // szerokość łagodnego spadku przy krawędzi (falująca ±35% wzdłuż krawędzi — bez prostej linii)
  var MORZE_POD_KM = -0.02;       // komórki morza (≤ 0) pod taflą — bez migotania z taflą na 1,5 m
  var MORZE_Y_KM = 0.0015;        // tafla morza 1,5 m nad zerem
  var MORZE_ROZMIAR_KM = 200;     // tafla wokół środka siatki (≥ 60 × 60 km); jej krawędź = horyzont
  var MORZE_ODCINKI = 100;        // podział tafli (oczko 2 km)
  var KOLOR_MORZA = 0x4a5560, KOLOR_TLA = 0xbfccd8;  // niebo jaśniejsze i chłodniejsze od morza (horyzont się nie zlewa)
  var KOLOR_ZYL = 0xd8d8d8, KOLOR_GRUZU = 0x5c5c5c;
  var MGLA_OD_KM = 8, MGLA_DO_KM = 160;             // mgła w kolorze tła; krawędź tafli (ok. 100 km) zamglona w ok. 60%
  var SWIATLO = { az: 220, el: 35 };                // kierunkowe: azymut od N przez E, wysokość nad horyzontem [°]
  var BLIZEJ_KM = 0.002, DALEJ_KM = 150;            // płaszczyzny kamery (poza końcowa stoi 3 m nad morzem)
  var KONTUR = { co_km: 0.25, nad_km: 0.005, kolor: 0xffffff, dash: 0.06, gap: 0.04, krycie: 0.55 };
  var PROG_TMA = 1e-4;                              // siatka liczona od nowa, gdy tMa zmieniło się o więcej
  var ZYLY = { w_glab_km: 0.4, azymut_w_glab: 250, ile: 12, odstep_km: 0.08, dl_km: 0.6, grub_km: 0.012, odcinki: 30, dno_km: -0.2,
    wysuw_s: 2, przyciecie_s: 1.5, nad_terenem_km: 0.005, krok_promienia_km: 0.005 };
  // R12/R4: środek roju = cel kotwicy `przekroj` (klif zachodni taktu 1) + 0,4 km KU MORZU po azymucie 250° (na dawnym lądzie, za jego frontem);
  // rozkmina D4: przy brzegu Masca większość dajek pionowa — rój w kadrze postoju `zyly`
  // R13: bok 160–320 m (z ujęcia „góra”, ok. 7 km, czytelne bryły); start w płacie (r ≤ 0,75, w siatce, poza fartuchem), zsuw ku
  // NNE po terenie chwili do krawędzi płatu (r 0,97) albo do brzegu fartucha; 0,5 s po końcu postoju zapada się w teren
  var GRUZ = { ile: 40, zsuw_s: 2, opoznienie_s: 0.4, ton_s: 0.5, bok_km: [0.16, 0.32], r_start: 0.75, r_stop: 0.97, krok_km: 0.01 };
  var BLIZNA = { jasnosc: 0.3 };   // R13: blizna płatu w shaderze terenu (waga = kształt płatu), od osuwiska do końca wypełnienia
  var KLIF = { dl_km: 0.12, wys_km: 0.08, gl_km: 0.06, spadek_s: 1.5, ton_s: 0.5, wychyl_st: 80, za_brzegiem_km: 0.02, nad_km: 0.01,
    koniec_y_km: -0.01 };
  var SLOWO_PO_S = 0.5;                             // słowo znika 0,5 s po końcu postoju
  var RAD = Math.PI / 180;

  function przytnij(t, dl) { t = +t; dl = dl || D; if (!(t > 0)) return 0; return t > dl ? dl : t; }
  function smoothstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function postep(t, od, dl) { var x = (t - od) / dl; return x < 0 ? 0 : x > 1 ? 1 : x; }

  // dlugosc_s (opcjonalnie) — długość innego filmu tym samym zegarem (Zejście 1a: klif.js, 20 s); domyślnie DLUGOSC_S animatiku
  function zegar(dlugosc_s) {
    var t = 0, pauza = false, DL = dlugosc_s > 0 ? +dlugosc_s : D;
    var z = {
      krok: function (dt) { if (!pauza && dt > 0) t = Math.min(DL, t + dt); return t; },
      pauza: function (b) { if (b !== undefined) pauza = !!b; return pauza; },
      skok: function (x) { t = przytnij(x, DL); return t; }
    };
    Object.defineProperty(z, 't', { get: function () { return t; }, enumerable: true });
    Object.defineProperty(z, 'koniec', { get: function () { return t >= DL; }, enumerable: true });
    return z;
  }

  function podepnijWidocznosc(doc, z) {
    function zmiana() { if (doc.hidden) z.pauza(true); }
    doc.addEventListener('visibilitychange', zmiana);
    return function odepnij() { doc.removeEventListener('visibilitychange', zmiana); };
  }

  /* ---------- czyste: ile punktów w kadrze ---------- */
  // punkty: płaska tablica [x0, y0, z0, x1, …] albo lista [x, y, z]; macierz: 16 liczb kolumnowo (jak THREE Matrix4.elements),
  // rzut = projekcja · widok. Punkt jest w kadrze, gdy w > 0 (przed kamerą) i NDC x, y ∈ [−1, 1].
  function ileWKadrze(punkty, m) {
    var plaska = punkty.length > 0 && typeof punkty[0] === 'number', n = plaska ? Math.floor(punkty.length / 3) : punkty.length, ile = 0;
    for (var i = 0; i < n; i++) {
      var x = plaska ? punkty[3 * i] : punkty[i][0], y = plaska ? punkty[3 * i + 1] : punkty[i][1], z = plaska ? punkty[3 * i + 2] : punkty[i][2];
      var cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w > 0 && Math.abs(cx) <= w && Math.abs(cy) <= w) ile++;
    }
    return ile;
  }

  /* ---------- czyste: pasy warstw i licznik ---------- */
  var UPAD_ST = 20, TAN_UPADU = Math.tan(UPAD_ST * RAD), PAS_M = 40;
  // R16 (ocena właściciela: „pasy są za mocne”): jasności bliżej siebie; almagre — cienkie ciepłe pasy (na zdjęciach „prawie
  // pomarańczowe”) na co ALMAGRE.co-tej granicy warstw (dolna granica pasu p, p ≡ 0 mod 5 — deterministycznie z indeksu pasu),
  // grubość ALMAGRE.gr_m; zastępują jeden ciemny pas gleby z Task 6
  var JASNOSCI = [0.50, 0.56];                       // pas parzysty, nieparzysty (sRGB)
  // albedo #a8613a: w kadrze (światło kierunkowe + półkuliste, mgła) wychodzi ok. #c06a32 z rozstrzygnięcia R16 — samo #c06a32
  // jako albedo świeciło na ekranie ok. #dc7a3c (za jaskrawo)
  // barwa, co-ta granica, grubość i przedział px z GeologiaZejscieSkala.ALMAGRE (Zejście 1a, Task 5: wspólne z filmem klif)
  var ALMAGRE = { rgb: Skala.ALMAGRE.rgb, co: Skala.ALMAGRE.co, gr_m: Skala.ALMAGRE.gr_m, wylanianie_s: 1.5, px: Skala.ALMAGRE.px };
  // R17 (ocena właściciela: „warstwa robiła się naprawdę gruba, a czasami wręcz znikała”; pomiar: 1–170 px, setki strzępów z daleka):
  // na ekranie pas = 10 m w pikselach przycięte do [1,5; 4] px — shader bierze metry warstwy na piksel z |∇u| (dFdx, dFdy), brzeg ~1 px;
  // szerokoscAlmagrePx i jej GLSL (glslSzerokoscAlmagre) w skala.js
  // udział almagre a ∈ [0, 1] (film: 0 przed postojem `gleba`, wyłania się przez 1,5 s, potem 1); film liczy ten sam wzór
  // w shaderze fragmentów (pasyWShaderze, stałe stąd)
  function kolorWarstwy(xKm, yKm, almagre) {
    var u = (yKm - xKm * TAN_UPADU) * 1000, p = Math.floor(u / PAS_M), v = JASNOSCI[((p % 2) + 2) % 2];
    var a = +almagre; a = a > 0 ? (a < 1 ? a : 1) : 0;
    if (a > 0 && ((p % ALMAGRE.co) + ALMAGRE.co) % ALMAGRE.co === 0 && u - p * PAS_M < ALMAGRE.gr_m)
      return ALMAGRE.rgb.map(function (c) { return v + (c - v) * a; });
    return [v, v, v];
  }

  function licznik(tMa) {
    tMa = +tMa;
    if (!(tMa > 0)) return 'dziś';
    if (tMa < 1) {
      var tys = Math.round(tMa * 1000);
      if (tys < 1) return 'dziś';
      if (tys < 1000) return '−' + tys + ' tys. lat';
    }
    return '−' + tMa.toFixed(1).replace('.', ',') + ' mln lat';
  }

  // sRGB → liniowe (vertex colors w r128 są liniowe; materiały przez convertSRGBToLinear — jak hexLin w scena.js)
  function liniowe(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  // deterministyczny los (mulberry32) — gruz w każdym wejściu ten sam
  function los(ziarno) {
    var a = ziarno >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- przeglądarka ---------- */
  function utworz(c) {
    var T = c.T, KK = root.KinoKadr, Teren = root.Teren, Kam = root.GeologiaZejscieKamera, TS = root.GeologiaZejscieTeren;
    var doc = root.document;
    var korzen = c.korzen, el = c.el, smoke = c.smoke, zap = c.zap || {};
    var P = { aktywny: false, gotowy: false, budowa: 0, film: null, kadr: null, brudny: true, dane: null, koniecPokazany: false,
      klasaCiszy: false, tMaSiatki: NaN, sumaY: 0, obraz: null, dom: { slowo: null, slowoWid: null, licznik: null } };
    var Z = zegar(), ui = null, cisza = null, odepnij = null, klikPodpiety = false;
    var sc = null;               // { scena, nakladka, kamera, teren, … , zasoby: [geometrie i materiały do dispose] }
    var dane = null;             // Promise<{ meta, siatka, kotwice, szkic }> — dane CPU zostają między wejściami (jak rzeźba makiety)
    var H = Czas.harmonogram(), PO = {};
    H.forEach(function (h) { PO[h.id] = h; });
    var TMA = {};
    Czas.ZDARZENIA.forEach(function (z) { TMA[z.id] = z.tMa; });

    /* ---------- DOM: pola kadru ---------- */
    function zbudujUI() {
      if (ui) return ui;
      ui = {};
      ui.film = el('div', 'zs-film', null, korzen); ui.film.hidden = true;
      ui.plakietka = el('p', 'zs-plakietka', PLAKIETKA, ui.film);
      ui.licznik = el('p', 'zs-licznik', '', ui.film);
      ui.stopka = el('p', 'zs-stopka', ATRYBUCJA, ui.film);
      ui.pauza = el('p', 'zs-pauza', 'Pauza — spacja albo klik', ui.film); ui.pauza.hidden = true;
      // słowo poza .zs-film (overflow: hidden): w trybie „pas” stoi w czarnym pasie pod kadrem
      ui.slowo = el('p', 'zs-slowo', '', korzen); ui.slowo.hidden = true;
      return ui;
    }
    function odswiezPauze() {
      if (!ui) return;
      var p = Z.pauza() && P.gotowy && !smoke;
      ui.pauza.hidden = !p;
      if (cisza) cisza.wstrzymaj(p || Z.koniec);
    }

    /* ---------- dane: LiDAR wąwozu + stan szkicu terenu ---------- */
    function wczytajDane() {
      if (dane) return dane;
      var p = fetch(KATALOG + 'lidar.json').then(function (r) { if (!r.ok) throw new Error('lidar.json: HTTP ' + r.status); return r.json(); })
        .then(function (meta) {
          return c.dekodujObraz(KATALOG + 'lidar.png').then(function (px) {
            if (px.w !== meta.w || px.h !== meta.h) throw new Error('lidar.png: ' + px.w + '×' + px.h + ' zamiast ' + meta.w + '×' + meta.h);
            var s = Teren.zPikseli(px.rgba, px.w, px.h, meta), st = Teren.statystyki(s);
            // kontrola dekodowania jak rzeźba makiety: przeglądarka z korekcją koloru przesuwa wysokości po cichu
            if (st.hMax !== meta.hMax || st.hMin !== meta.hMin) {
              var e = new Error('LiDAR zdekodowany z błędem — szczyt ' + st.hMax + ' m, dno ' + st.hMin + ' m zamiast ' + meta.hMax + ' / ' + meta.hMin + ' m (zarządzanie kolorem?)');
              e.lidar = true; throw e;
            }
            if (smoke) console.log('GEOLOGIA_LIDAR hMax=' + st.hMax + ' hMin=' + st.hMin + ' zgodne z lidar.json');
            return { meta: meta, siatka: s, kotwice: Kam.kotwice(s), szkic: TS.przygotuj(s) };
          });
        });
      dane = p.then(null, function (e) { dane = null; throw e; });
      return dane;
    }

    /* ---------- geometria siatki ---------- */
    // Wymiary siatki co KROK_SIATKI próbek (ostatnia kolumna i wiersz = brzeg bbox, gdy (w − 1) dzieli się przez krok)
    function wymiary(s) { return { nx: Math.floor((s.w - 1) / KROK_SIATKI) + 1, ny: Math.floor((s.h - 1) / KROK_SIATKI) + 1 }; }
    // Układ siatki w scenie: róg NW (x0, z0) i krok piksela pełnej rozdzielczości [km]
    function uklad(s) {
      var b = s.bbox, p0 = Teren.doLokalnych(s, b.lonMin, b.latMax), p1 = Teren.doLokalnych(s, b.lonMax, b.latMin);
      return { x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1], px: (p1[0] - p0[0]) / (s.w - 1), pz: (p1[1] - p0[1]) / (s.h - 1) };
    }
    // Współczynnik fartucha 0 (krawędź) … 1 (wnętrze) w punkcie sceny; szerokość pasa falująca wzdłuż krawędzi
    function fartuch(u, x, z) {
      var dW = x - u.x0, dE = u.x1 - x, dN = z - u.z0, dS = u.z1 - z;
      var d = Math.min(dW, dE, dN, dS), wzdluz = (d === dW || d === dE) ? z : x;
      var szer = FARTUCH_SZER_KM * (1 + 0.22 * Math.sin(wzdluz * 2.1 + 0.7) + 0.13 * Math.sin(wzdluz * 5.3 + 2.0));
      return smoothstep(d / szer);
    }
    // Wysokość [m] z bufora pełnej rozdzielczości w punkcie sceny (dwuliniowo); poza siatką null
    function wysokoscW(u, s, buf, x, z) {
      var fx = (x - u.x0) / u.px, fy = (z - u.z0) / u.pz;
      if (!(fx >= 0 && fy >= 0 && fx <= s.w - 1 && fy <= s.h - 1)) return null;
      var x0 = Math.min(Math.floor(fx), s.w - 2), y0 = Math.min(Math.floor(fy), s.h - 2), tx = fx - x0, ty = fy - y0, k = y0 * s.w + x0;
      return (buf[k] * (1 - tx) + buf[k + 1] * tx) * (1 - ty) + (buf[k + s.w] * (1 - tx) + buf[k + s.w + 1] * tx) * ty;
    }

    // R13: ile blizny płatu k zostało w chwili tMa — 1 od osuwiska, maleje z wypełnieniem (te same granice co szkic terenu:
    // płat 1 zachodzi przy 6,2 i wypełnia się do 6,1; płat 2 zachodzi przy 6,1 i wypełnia się do 5,0), 0 przed i po
    function blizna(tMa, k) {
      var od = TMA[k === 0 ? 'osuwisko-1' : 'osuwisko-2'], doo = TMA[k === 0 ? 'osuwisko-2' : 'wypelnienie'];
      if (!(tMa <= od)) return 0;
      return 1 - smoothstep((od - tMa) / (od - doo));
    }

    // Wysokości siatki filmu z bufora pełnej rozdzielczości [m] (w·h, wiersz 0 = północ): y (morze pod taflą, fartuch),
    // normalne z różnic skończonych (almagre: uniform z t w aktualizuj). Bez alokacji.
    function ustawWysokosci(wysM, tMa) {
      var s = P.dane.siatka, m = sc.m, g = sc.teren.geometry;
      var a = g.attributes.position.array, nor = g.attributes.normal.array, f = sc.fart, suma = 0;
      sc.pasy.uBlizna.value.set(blizna(tMa, 0), blizna(tMa, 1));
      for (var j = 0; j < m.ny; j++) {
        for (var i = 0; i < m.nx; i++) {
          var k = j * m.nx + i, h = wysM[j * KROK_SIATKI * s.w + i * KROK_SIATKI];
          var y = h > 0 ? h / 1000 : MORZE_POD_KM;
          y = FARTUCH_KM + (y - FARTUCH_KM) * f[k];
          a[3 * k + 1] = y; suma += y;
        }
      }
      // normalne: powierzchnia y = f(x, z) → (−∂f/∂x, 1, −∂f/∂z), różnice centralne (na brzegu jednostronne)
      for (j = 0; j < m.ny; j++) {
        var jg = j > 0 ? j - 1 : j, jd = j < m.ny - 1 ? j + 1 : j;
        for (i = 0; i < m.nx; i++) {
          var il = i > 0 ? i - 1 : i, ip = i < m.nx - 1 ? i + 1 : i;
          var kk = j * m.nx + i;
          var fx = (a[3 * (j * m.nx + ip) + 1] - a[3 * (j * m.nx + il) + 1]) / ((ip - il) * sc.dx);
          var fz = (a[3 * (jd * m.nx + i) + 1] - a[3 * (jg * m.nx + i) + 1]) / ((jd - jg) * sc.dz);
          var nl = 1 / Math.sqrt(fx * fx + 1 + fz * fz);
          nor[3 * kk] = -fx * nl; nor[3 * kk + 1] = nl; nor[3 * kk + 2] = -fz * nl;
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
      P.sumaY = suma;
    }

    // Pasy warstw w shaderze fragmentów — ten sam wzór co kolorWarstwy (stałe z JS, nie przepisane): przy oczku
    // 20 m i pasie 40 m barwy wierzchołków dawały zęby piły na zboczach i pionowe smugi na ścianach; per piksel ściana klifu
    // jest przekrojem warstw. Jasności w sRGB → liniowe (jak barwy materiałów).
    function pasyWShaderze(mat, xUpadu) {
      var lin = JASNOSCI.map(liniowe), al = ALMAGRE.rgb.map(liniowe), f = function (x) { return x.toFixed(6); };
      // R17: pochodne — WebGL2 zawsze, WebGL1 z OES_standard_derivatives (getExtension wprost na kontekście: Three
      // extensions.get ostrzega w konsoli przy braku); bez nich zostaje pas fizyczny 10 m (dawne zachowanie). Uwaga: bez tego
      // rozszerzenia i tak nie kompiluje się żaden MeshStandardMaterial r128 (lights_physical_fragment: dFdx(geometryNormal))
      var r = c.renderer, gl = r.getContext();
      var pochodne = !!(r.capabilities.isWebGL2 || gl.getExtension('OES_standard_derivatives'));
      if (pochodne && !r.capabilities.isWebGL2) mat.extensions = { derivatives: true };
      sc.pochodne = pochodne;
      var pasAlmagre = pochodne
        // metry warstwy na piksel = długość gradientu (fwidth = |∂x| + |∂y| zawyża ją do √2 na pasach ukośnych — pomiar: p95 6–7 px)
        ? '  float zsFw = max(length(vec2(dFdx(zsU), dFdy(zsU))), 1e-4);\n' +
          '  float zsSz = ' + Skala.glslSzerokoscAlmagre('zsFw') + ';\n' +   // szerokość [px] (R17, skala.js)
          '  float zsPol = 0.5 * zsSz * zsFw;\n' +
          '  float zsOd = abs(mod(zsU - ' + f(ALMAGRE.gr_m / 2) + ' + ' + f(PAS_M * ALMAGRE.co / 2) + ', ' + f(PAS_M * ALMAGRE.co) + ') - ' + f(PAS_M * ALMAGRE.co / 2) + ');\n' +
          '  float zsA = 1.0 - smoothstep(zsPol - 0.5 * zsFw, zsPol + 0.5 * zsFw, zsOd);\n' +
          '  zsK = mix(zsK, vec3(' + al.map(f).join(', ') + '), uAlmagre * zsA);\n'
        : '  if (uAlmagre > 0.0 && mod(zsP, ' + f(ALMAGRE.co) + ') < 0.5 && zsU - zsP * ' + f(PAS_M) + ' < ' + f(ALMAGRE.gr_m) + ')\n' +
          '    zsK = mix(zsK, vec3(' + al.map(f).join(', ') + '), uAlmagre);\n';
      var uni = { uAlmagre: { value: 0 }, uBlizna: { value: new T.Vector2(0, 0) } };
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uAlmagre = uni.uAlmagre; sh.uniforms.uBlizna = uni.uBlizna;
        sh.vertexShader = 'attribute vec2 aBlizna;\nvarying vec2 vZsBl;\nvarying vec3 vZsPoz;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n  vZsPoz = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vZsBl = aBlizna;');
        sh.fragmentShader = 'varying vec3 vZsPoz;\nvarying vec2 vZsBl;\nuniform float uAlmagre;\nuniform vec2 uBlizna;\n' + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
          'float zsU = (vZsPoz.y - (vZsPoz.x - ' + f(xUpadu) + ') * ' + f(TAN_UPADU) + ') * 1000.0;\n' +
          '  float zsP = floor(zsU / ' + f(PAS_M) + ');\n' +
          '  vec3 zsK = vec3(mod(zsP, 2.0) < 0.5 ? ' + f(lin[0]) + ' : ' + f(lin[1]) + ');\n' +
          pasAlmagre +
          '  zsK = mix(zsK, vec3(' + f(liniowe(BLIZNA.jasnosc)) + '), clamp(max(vZsBl.x * uBlizna.x, vZsBl.y * uBlizna.y), 0.0, 1.0));\n' +
          '  vec4 diffuseColor = vec4( diffuse * zsK, opacity );');
      };
      return uni;
    }

    /* ---------- scena ---------- */
    function zbudujScene(d) {
      var s = d.siatka, m = wymiary(s), u = uklad(s);
      var nowe = { scena: new T.Scene(), nakladka: new T.Scene(), kamera: new T.PerspectiveCamera(40, 1, BLIZEJ_KM, DALEJ_KM), zasoby: [],
        m: m, u: u, dx: u.px * KROK_SIATKI, dz: u.pz * KROK_SIATKI, bufor: new Float32Array(s.w * s.h), fart: new Float32Array(m.nx * m.ny) };
      sc = nowe;
      P.dane = d; P.tMaSiatki = NaN;
      var zasob = function (x) { nowe.zasoby.push(x); return x; };
      // barwy materiałów i mgły w sRGB → liniowe (renderer ma outputEncoding sRGB; jak hexLin w scena.js) — na ekranie wychodzi
      // podany hex; tło (kolor czyszczenia) idzie bez kodowania, więc mgła na horyzoncie = tło
      var lin = function (hex) { return new T.Color(hex).convertSRGBToLinear(); };
      var mgla = new T.Fog(lin(KOLOR_TLA), MGLA_OD_KM, MGLA_DO_KM);
      nowe.scena.background = new T.Color(KOLOR_TLA);
      nowe.scena.fog = mgla; nowe.nakladka.fog = mgla;
      // południk odniesienia upadu warstw = cel kotwicy `przekroj` (klif zachodni taktu 1, przekrój warstw w kadrze postoju `gleba`)
      nowe.xUpadu = d.kotwice.przekroj.cel[0];

      // teren: PlaneGeometry (wiersz 0 = północ, kolumna 0 = zachód — normalna w górę); x/z w układzie sceny
      function siatkaTerenu() {
        var g = new T.PlaneGeometry(1, 1, m.nx - 1, m.ny - 1), poz = g.attributes.position;
        for (var j = 0; j < m.ny; j++) for (var i = 0; i < m.nx; i++) poz.setXYZ(j * m.nx + i, u.x0 + i * nowe.dx, 0, u.z0 + j * nowe.dz);
        return g;
      }
      for (var j = 0; j < m.ny; j++) for (var i = 0; i < m.nx; i++) nowe.fart[j * m.nx + i] = fartuch(u, u.x0 + i * nowe.dx, u.z0 + j * nowe.dz);
      var g = zasob(siatkaTerenu());
      // R13: waga blizny (kształt płatu osuwiska z GeologiaZejscieTeren) w wierzchołkach siatki filmu (co KROK_SIATKI-ta próbka)
      var bl = new Float32Array(m.nx * m.ny * 2);
      d.szkic.platy.forEach(function (pl, kk) {
        if (kk > 1) return;
        for (var q = 0; q < pl.indeksy.length; q++) {
          var ix = pl.indeksy[q] % s.w, iy = (pl.indeksy[q] / s.w) | 0;
          if (ix % KROK_SIATKI || iy % KROK_SIATKI) continue;
          bl[2 * ((iy / KROK_SIATKI) * m.nx + ix / KROK_SIATKI) + kk] = pl.wagi[q];
        }
      });
      g.setAttribute('aBlizna', new T.BufferAttribute(bl, 2));
      var mat = zasob(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }));
      nowe.pasy = pasyWShaderze(mat, nowe.xUpadu);
      nowe.teren = new T.Mesh(g, mat);
      nowe.teren.frustumCulled = false;            // zawsze w kadrze; bez computeBoundingSphere w każdej klatce
      nowe.scena.add(nowe.teren);

      // morze: tafla wokół środka siatki
      // podzielona (oczko 2 km): dwa trójkąty po 200 km przycinane płaszczyzną bliską 2 m dawały przy pozie końcowej
      // błędną głębokość mgły (morze 4 m przed kamerą zamglone jak 100 km dalej, zależnie od panoramy)
      var gm = zasob(new T.PlaneGeometry(MORZE_ROZMIAR_KM, MORZE_ROZMIAR_KM, MORZE_ODCINKI, MORZE_ODCINKI));
      gm.rotateX(-Math.PI / 2);
      var morze = new T.Mesh(gm, zasob(new T.MeshStandardMaterial({ color: lin(KOLOR_MORZA), roughness: 0.85, metalness: 0 })));
      morze.position.set((u.x0 + u.x1) / 2, MORZE_Y_KM, (u.z0 + u.z1) / 2);
      nowe.scena.add(morze);

      // światło: kierunkowe az 220°, el 35° + półkuliste
      var sw = new T.DirectionalLight(0xffffff, 1.0), ce = Math.cos(SWIATLO.el * RAD);
      sw.position.set(Math.sin(SWIATLO.az * RAD) * ce, Math.sin(SWIATLO.el * RAD), -Math.cos(SWIATLO.az * RAD) * ce).multiplyScalar(50);
      nowe.scena.add(sw);
      nowe.scena.add(new T.HemisphereLight(0xdfe6ec, 0x4a4640, 0.55));

      // kontur dziś: niewidoczna siatka LiDAR (tylko głębia) + linie co 250 m — drugi przebieg po wyczyszczeniu głębi
      var gd = zasob(siatkaTerenu()), pd = gd.attributes.position.array;
      for (j = 0; j < m.ny; j++) for (i = 0; i < m.nx; i++) {
        var k = j * m.nx + i, h = s.wys[j * KROK_SIATKI * s.w + i * KROK_SIATKI];
        pd[3 * k + 1] = FARTUCH_KM + ((h > 0 ? h / 1000 : MORZE_POD_KM) - FARTUCH_KM) * nowe.fart[k];
      }
      var dzis = new T.Mesh(gd, zasob(new T.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })));
      dzis.frustumCulled = false; dzis.renderOrder = 0;
      nowe.nakladka.add(dzis);
      var lk = [];
      var linia = function (x, z, x2, z2) {
        var ha = wysokoscW(u, s, s.wys, x, z), hb = wysokoscW(u, s, s.wys, x2, z2);
        if (!(ha > 0 && hb > 0) || fartuch(u, x, z) < 1 || fartuch(u, x2, z2) < 1) return;
        lk.push(x, ha / 1000 + KONTUR.nad_km, z, x2, hb / 1000 + KONTUR.nad_km, z2);
      };
      var x, z;
      for (x = u.x0 + KONTUR.co_km; x < u.x1; x += KONTUR.co_km) for (z = u.z0; z + nowe.dz <= u.z1; z += nowe.dz) linia(x, z, x, z + nowe.dz);
      for (z = u.z0 + KONTUR.co_km; z < u.z1; z += KONTUR.co_km) for (x = u.x0; x + nowe.dx <= u.x1; x += nowe.dx) linia(x, z, x + nowe.dx, z);
      var gk = zasob(new T.BufferGeometry());
      gk.setAttribute('position', new T.Float32BufferAttribute(lk, 3));
      var kontur = new T.LineSegments(gk, zasob(new T.LineDashedMaterial({ color: KONTUR.kolor, dashSize: KONTUR.dash, gapSize: KONTUR.gap,
        opacity: KONTUR.krycie, transparent: true })));
      kontur.computeLineDistances();
      kontur.renderOrder = 1;
      nowe.nakladka.add(kontur);
      nowe.konturOdcinki = lk.length / 6;

      var matBryl = zasob(new T.MeshStandardMaterial({ color: lin(KOLOR_GRUZU), flatShading: true, roughness: 0.9, metalness: 0 }));
      zbudujZyly(nowe, d, zasob, lin);
      zbudujGruz(nowe, d, zasob, matBryl);
      zbudujKlif(nowe, d, zasob, matBryl);
      // programy brył kompilowane od razu (compile bierze tylko widoczne obiekty) — bez przycięcia przy pierwszym postoju
      var bryly = [nowe.zyly.mesh, nowe.gruz.mesh, nowe.klif.mesh];
      bryly.forEach(function (b) { b.visible = true; });
      c.renderer.compile(nowe.scena, nowe.kamera);
      bryly.forEach(function (b) { b.visible = false; });
      if (P.kadr) ustawKamere();                        // rzuty brył (R12/R13) liczone z kamery chwili
      aktualizuj(Z.t);                                  // teren i bryły chwili od razu (stan() przed pierwszą klatką)
    }

    // Żyły: płyty N–S jako jedna geometria; na każdą płytę (odcinki + 1) przekrojów po 4 wierzchołki (W-dół, E-dół, E-góra,
    // W-góra) — góra każdego przekroju osobno (przycinanie do terenu chwili)
    function zbudujZyly(nowe, d, zasob, lin) {
      var s = d.siatka, u = nowe.u, S = ZYLY.odcinki, n = ZYLY.ile, cel = d.kotwice.przekroj.cel, az = ZYLY.azymut_w_glab * RAD;
      var c0 = [cel[0] + Math.sin(az) * ZYLY.w_glab_km, cel[2] - Math.cos(az) * ZYLY.w_glab_km];
      var poz = new Float32Array(n * (S + 1) * 4 * 3), idx = [], plyty = [], gora = 0, h2 = ZYLY.grub_km / 2;
      for (var p = 0; p < n; p++) {
        var x = c0[0] + (p - (n - 1) / 2) * ZYLY.odstep_km, zs = [], gl = -Infinity, baza = p * (S + 1) * 4;
        for (var k = 0; k <= S; k++) {
          var z = c0[1] - ZYLY.dl_km / 2 + k * ZYLY.dl_km / S, ob = wysokoscW(u, s, d.szkic.obwiednia, x, z);
          zs.push(z); if (ob > gl) gl = ob;
        }
        var top = gl / 1000 + 0.02;                     // wysokość masywu (obwiednia) nad płytą + 20 m
        if (top > gora) gora = top;
        for (k = 0; k <= S; k++) {
          var v = baza + 4 * k, xy = [[x - h2, ZYLY.dno_km], [x + h2, ZYLY.dno_km], [x + h2, top], [x - h2, top]];
          for (var q = 0; q < 4; q++) { poz[3 * (v + q)] = xy[q][0]; poz[3 * (v + q) + 1] = xy[q][1]; poz[3 * (v + q) + 2] = zs[k]; }
          if (k < S) {
            var a = v, b = v + 4;
            idx.push(a, b, b + 3, a, b + 3, a + 3, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1, a + 3, b + 3, b + 2, a + 3, b + 2, a + 2);
          }
        }
        var e0 = baza, e1 = baza + 4 * S;
        idx.push(e0, e0 + 3, e0 + 2, e0, e0 + 2, e0 + 1, e1, e1 + 2, e1 + 3, e1, e1 + 1, e1 + 2);
        plyty.push({ x: x, zs: zs, top: top, baza: baza });
      }
      var g = zasob(new T.BufferGeometry());
      g.setAttribute('position', new T.BufferAttribute(poz, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      var mesh = new T.Mesh(g, zasob(new T.MeshStandardMaterial({ color: lin(KOLOR_ZYL), flatShading: true, roughness: 0.8, metalness: 0,
        side: T.DoubleSide })));
      mesh.visible = false; mesh.frustumCulled = false;
      nowe.scena.add(mesh);
      nowe.zyly = { mesh: mesh, plyty: plyty, wys: gora - ZYLY.dno_km, przyciecie: -1, srodek: c0, h2: h2,
        gornaMin: Math.min.apply(null, plyty.map(function (p) { return p.top; })), v: new T.Vector3() };
    }
    function stanZyl(t) {
      var z = PO.zyly, w = PO.wawoz;
      if (t < z.start) return { widoczne: false, wysuniecie: 0, przyciecie: 0 };
      return { widoczne: true, wysuniecie: smoothstep(postep(t, z.start, ZYLY.wysuw_s)), przyciecie: smoothstep(postep(t, w.start, ZYLY.przyciecie_s)) };
    }
    function ustawZyly(st) {
      var Zy = sc.zyly, mesh = Zy.mesh;
      mesh.visible = st.widoczne;
      if (!st.widoczne) return;
      mesh.position.y = -Zy.wys * (1 - st.wysuniecie);
      // góra: stała (masyw) → teren chwili; przy przycięciu 0 nic do liczenia (geometria już ma stałą górę)
      if (st.przyciecie === 0 && Zy.przyciecie === 0) return;
      var a = mesh.geometry.attributes.position.array, s = P.dane.siatka, u = sc.u, S = ZYLY.odcinki;
      Zy.plyty.forEach(function (p) {
        for (var k = 0; k <= S; k++) {
          var h = wysokoscW(u, s, sc.bufor, p.x, p.zs[k]), ter = (h > 0 ? h / 1000 : MORZE_POD_KM) + ZYLY.nad_terenem_km;
          var y = p.top + (Math.max(ZYLY.dno_km, ter) - p.top) * st.przyciecie, v = p.baza + 4 * k;
          a[3 * (v + 2) + 1] = y; a[3 * (v + 3) + 1] = y;
        }
      });
      mesh.geometry.attributes.position.needsUpdate = true;
      Zy.przyciecie = st.przyciecie;
    }

    // R12: środek roju w kadrze i niezasłonięty — punkt celu = środek roju w połowie między terenem chwili a najniższą górą płyt
    // (z wysunięciem); NDC z kamery chwili; promień kamera → punkt krokiem 5 m: pierwsze trafienie płyty (|x − x płyty| ≤ 6 m,
    // z w płycie, y między dołem a górą przekroju) albo terenu chwili (y < teren z bufora; morze y < 0)
    function promienZyl() {
      var Zy = sc.zyly, k = sc.kamera, s = P.dane.siatka, c = Zy.srodek, dy = Zy.mesh.position.y;
      var hc = wysokoscW(sc.u, s, sc.bufor, c[0], c[1]), ter = Math.max(0, (hc || 0) / 1000), top = Zy.gornaMin + dy;
      var cy = (ter + top) / 2, v = Zy.v.set(c[0], cy, c[1]);
      k.updateMatrixWorld();
      v.project(k);
      var ndc = [Math.round(v.x * 1e4) / 1e4, Math.round(v.y * 1e4) / 1e4], przed = v.z < 1;
      var px = k.position.x, py = k.position.y, pz = k.position.z, ex = c[0] - px, ey = cy - py, ez = c[1] - pz;
      var dl = Math.sqrt(ex * ex + ey * ey + ez * ez), a = Zy.mesh.geometry.attributes.position.array, S = ZYLY.odcinki, trafienie = 'nic', odl = null;
      for (var d = 0; d <= dl + 0.3 && trafienie === 'nic'; d += ZYLY.krok_promienia_km) {
        var x = px + ex / dl * d, y = py + ey / dl * d, z = pz + ez / dl * d;
        for (var q = 0; q < Zy.plyty.length; q++) {
          var p = Zy.plyty[q], z0 = p.zs[0], zk = p.zs[S];
          if (Math.abs(x - p.x) > Zy.h2 || z < z0 || z > zk) continue;
          var kk = Math.min(S - 1, Math.floor((z - z0) / (zk - z0) * S)), w = (z - p.zs[kk]) / (p.zs[kk + 1] - p.zs[kk]);
          var g0 = a[3 * (p.baza + 4 * kk + 2) + 1], g1 = a[3 * (p.baza + 4 * (kk + 1) + 2) + 1];
          if (y >= ZYLY.dno_km + dy && y <= g0 + (g1 - g0) * w + dy) { trafienie = 'zyla'; odl = d; break; }
        }
        if (trafienie !== 'nic') break;
        var h = wysokoscW(sc.u, s, sc.bufor, x, z);
        if (y < 0 || (h > 0 && y < h / 1000)) { trafienie = 'teren'; odl = d; }
      }
      return { ndc: ndc, przed: przed, promien: trafienie, odl_km: odl === null ? null : Math.round(odl * 1e3) / 1e3, dl_km: Math.round(dl * 1e3) / 1e3 };
    }

    // Gruz osuwisk: GRUZ.ile sześcianów (jedna geometria, wierzchołki liczone z t); parametry z płatów osuwisk, los ustalony
    function zbudujGruz(nowe, d, zasob, mat) {
      var s = d.siatka, u = nowe.u, wzor = new T.BoxGeometry(1, 1, 1), n = GRUZ.ile;
      var wp = wzor.attributes.position.array, wi = wzor.index.array, nv = wp.length / 3;
      var poz = new Float32Array(n * wp.length), idx = new Uint16Array(n * wi.length);
      for (var q = 0; q < n; q++) for (var r = 0; r < wi.length; r++) idx[q * wi.length + r] = wi[r] + q * nv;
      var zdarzenia = TS.PLATY.map(function (def, e) {
        var rnd = los(7919 * (e + 1)), cz = Teren.doLokalnych(s, def.lon, def.lat), az = def.azymut * RAD;
        var ux = Math.sin(az), uy = Math.cos(az), kawalki = [];
        // r płatu (eliptycznie) punktu sceny; punkt dozwolony = w siatce i poza fartuchem
        var rPlatu = function (x, z) {
          var ex = (x - cz[0]) * 1000, ny = -(z - cz[1]) * 1000, wzd = ex * ux + ny * uy, wpo = ex * uy - ny * ux;
          return Math.sqrt((wzd / def.polosWielkaM) * (wzd / def.polosWielkaM) + (wpo / def.polosMalaM) * (wpo / def.polosMalaM));
        };
        var wolno = function (x, z) { return wysokoscW(u, s, s.wys, x, z) !== null && fartuch(u, x, z) >= 1; };
        for (var i = 0; i < n; i++) {
          var x = cz[0], z = cz[1];
          for (var proba = 0; proba < 200; proba++) {      // losowanie z odrzuceniem: płat sięga poza siatkę (nisze leżą na N masywu)
            var r0 = Math.sqrt(rnd()) * GRUZ.r_start, fi = rnd() * 2 * Math.PI;
            var wzd = r0 * Math.cos(fi) * def.polosWielkaM, wpo = r0 * Math.sin(fi) * def.polosMalaM;
            x = cz[0] + (wzd * ux + wpo * uy) / 1000; z = cz[1] - (wzd * uy - wpo * ux) / 1000;
            if (wolno(x, z)) break;
          }
          var bok = GRUZ.bok_km[0] + rnd() * (GRUZ.bok_km[1] - GRUZ.bok_km[0]), kier = (def.azymut + (rnd() - 0.5) * 24) * RAD;
          var dx = Math.sin(kier), dz = -Math.cos(kier), dl = 0;
          // zsuw ku NNE do krawędzi płatu (r_stop) albo brzegu fartucha — gruz zostaje w niecce, nie znika za grzbietem
          for (var dd = GRUZ.krok_km; dd < 3; dd += GRUZ.krok_km) {
            var xx = x + dx * dd, zz = z + dz * dd;
            if (rPlatu(xx, zz) > GRUZ.r_stop || !wolno(xx, zz)) break;
            dl = dd;
          }
          kawalki.push({ x: x, z: z, bok: bok, dx: dx, dz: dz, dl: dl,
            os: [-dz, 0, dx], obrot: 1.5 + rnd() * 2.5, opoznienie: rnd() * GRUZ.opoznienie_s });
        }
        return { id: def.id, kawalki: kawalki };
      });
      wzor.dispose();
      var g = zasob(new T.BufferGeometry());
      g.setAttribute('position', new T.BufferAttribute(poz, 3));
      g.setIndex(new T.BufferAttribute(idx, 1));
      var mesh = new T.Mesh(g, mat);
      mesh.visible = false; mesh.frustumCulled = false;
      nowe.scena.add(mesh);
      nowe.gruz = { mesh: mesh, wzor: Float32Array.from(wp), zdarzenia: zdarzenia, m: new T.Matrix4(), q: new T.Quaternion(),
        v: new T.Vector3(), os: new T.Vector3(), skala: new T.Vector3(), poz: new T.Vector3(), wKadrze: 0, srodki: [], rzut: new T.Matrix4() };
    }
    function stanGruzu(t) {
      for (var e = 0; e < 2; e++) {
        var h = PO['osuwisko-' + (e + 1)];
        if (t >= h.start && t <= h.koniec + GRUZ.ton_s) return { zdarzenie: h.id, indeks: e, postep: postep(t, h.start, GRUZ.zsuw_s),
          ton: smoothstep(postep(t, h.koniec, GRUZ.ton_s)), t: t - h.start };
      }
      return { zdarzenie: null, postep: 0, ton: 0 };
    }
    function ustawGruz(st) {
      var G = sc.gruz, mesh = G.mesh;
      mesh.visible = st.zdarzenie !== null;
      G.wKadrze = 0; G.srodki.length = 0;
      if (!mesh.visible) return;
      var a = mesh.geometry.attributes.position.array, w = G.wzor, nv = w.length / 3, kaw = G.zdarzenia[st.indeks].kawalki;
      var zsuw = GRUZ.zsuw_s - GRUZ.opoznienie_s, s = P.dane.siatka;
      sc.kamera.updateMatrixWorld();
      for (var i = 0; i < kaw.length; i++) {
        var k = kaw[i], uu = postep(st.t, k.opoznienie, zsuw), sh = smoothstep(uu);
        // krzywa: poziomo po prostej ku NNE, w pionie po terenie chwili (dno niecki); po postoju zapada się w teren
        var x = k.x + k.dx * k.dl * sh, z = k.z + k.dz * k.dl * sh, h = wysokoscW(sc.u, s, sc.bufor, x, z);
        var y = Math.max(0, (h || 0) / 1000) + k.bok * 0.35 - k.bok * 1.4 * st.ton;
        G.srodki.push(x, y, z);
        G.os.set(k.os[0], k.os[1], k.os[2]);
        G.q.setFromAxisAngle(G.os, k.obrot * sh);
        G.m.compose(G.poz.set(x, y, z), G.q, G.skala.set(k.bok, k.bok, k.bok));
        for (var v = 0; v < nv; v++) {
          G.v.set(w[3 * v], w[3 * v + 1], w[3 * v + 2]).applyMatrix4(G.m);
          var o = 3 * (i * nv + v);
          a[o] = G.v.x; a[o + 1] = G.v.y; a[o + 2] = G.v.z;
        }
      }
      mesh.geometry.attributes.position.needsUpdate = true;
      G.wKadrze = ileWKadrze(G.srodki, G.rzut.multiplyMatrices(sc.kamera.projectionMatrix, sc.kamera.matrixWorldInverse).elements);
    }

    // Klif: blok przy krawędzi lądu, którą kamera końcowa ma przed sobą (cel kotwicy `koniec` = najbliższy ląd > 50 m — tam
    // brzeg dochodzi do ok. 50 m n.p.m.); ściana bloku od morza = ten punkt, spada ku kamerze za linię brzegu (w morze)
    function zbudujKlif(nowe, d, zasob, mat) {
      var s = d.siatka, u = nowe.u, k = d.kotwice.koniec, bx = k.cel[0], bz = k.cel[2];
      var ox = k.poz[0] - bx, oz = k.poz[2] - bz, ol = Math.hypot(ox, oz) || 1;
      ox /= ol; oz /= ol;
      var doBrzegu = ol;                                // od celu ku kamerze do pierwszej komórki morza
      for (var dd = 0; dd <= ol; dd += 0.005) if (!(wysokoscW(u, s, s.wys, bx + ox * dd, bz + oz * dd) > 0)) { doBrzegu = dd; break; }
      var g = zasob(new T.BoxGeometry(KLIF.dl_km, KLIF.wys_km, KLIF.gl_km));
      var mesh = new T.Mesh(g, mat);
      mesh.visible = false;
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = Math.atan2(ox, oz);             // lokalne +z bloku = ku morzu (ku kamerze)
      nowe.scena.add(mesh);
      nowe.klif = { mesh: mesh, x: bx - ox * KLIF.gl_km / 2, z: bz - oz * KLIF.gl_km / 2, ox: ox, oz: oz, bx: bx, bz: bz,
        odsuw: doBrzegu + KLIF.za_brzegiem_km };
    }
    function stanKlifu(t) {
      var h = PO.klif;
      if (t < h.start || t > h.koniec + KLIF.ton_s) return { widoczny: false, postep: 0, ton: 0 };
      return { widoczny: true, postep: postep(t, h.start, KLIF.spadek_s), ton: smoothstep(postep(t, h.koniec, KLIF.ton_s)) };
    }
    function ustawKlif(st) {
      var K = sc.klif, mesh = K.mesh;
      mesh.visible = st.widoczny;
      if (!st.widoczny) return;
      // góra bloku 10 m nad terenem chwili w punkcie krawędzi (teren stoi w postoju — tMa klifu)
      var h = wysokoscW(sc.u, P.dane.siatka, sc.bufor, K.bx, K.bz);
      var y0 = Math.max(0, (h || 0) / 1000) + KLIF.nad_km - KLIF.wys_km / 2, y1 = KLIF.koniec_y_km, p = st.postep, sp = p * p;   // spadek ~ t²
      mesh.position.set(K.x + K.ox * K.odsuw * p, y0 + (y1 - y0) * sp - 0.15 * st.ton, K.z + K.oz * K.odsuw * p);
      mesh.rotation.x = KLIF.wychyl_st * RAD * sp;      // góra wychyla się ku morzu
    }

    function zwolnijScene() {
      if (!sc) return;
      sc.zasoby.forEach(function (x) { x.dispose(); });
      sc = null;
      c.renderer.renderLists.dispose();
    }
    function ustawKamere() {
      var p = Kam.poza(Z.t, P.dane.kotwice), k = sc.kamera;
      k.position.fromArray(p.poz);
      k.up.set(0, 1, 0);
      k.lookAt(p.cel[0], p.cel[1], p.cel[2]);
      k.fov = p.fov;
      k.aspect = P.kadr.w / Math.max(1, P.kadr.h);
      k.updateProjectionMatrix();
      return p;
    }

    /* ---------- obraz chwili t: teren, bryły, słowo, licznik (czysta funkcja t — skok daje ten sam obraz) ---------- */
    function slowoW(t) {
      var zd = Czas.zdarzenieWChwili(t);
      if (!zd) return { tekst: '', widoczne: false };
      return { tekst: zd.slowo, widoczne: t <= PO[zd.id].koniec + SLOWO_PO_S };
    }
    function aktualizuj(t) {
      var tMa = Czas.czasMa(t), zd = Czas.zdarzenieWChwili(t);
      // siatka: zmiana tMa > PROG_TMA; w postoju i w 0 dokładnie (bez zostawania o 1e-4 przed wartością postoju albo LiDAR)
      if (!(Math.abs(tMa - P.tMaSiatki) <= PROG_TMA) || (tMa !== P.tMaSiatki && (tMa === 0 || (zd && zd.wPostoju)))) {
        TS.wysokosci(P.dane.szkic, tMa, sc.bufor);
        ustawWysokosci(sc.bufor, tMa);
        P.tMaSiatki = tMa;
        sc.zyly.przyciecie = -1;                        // teren inny → góra żył do przeliczenia
      }
      // R16: almagre wyłania się przez 1,5 s od startu postoju `gleba` i zostaje — funkcja t (skok = wejście wprost)
      var almagre = smoothstep(postep(t, PO.gleba.start, ALMAGRE.wylanianie_s));
      sc.pasy.uAlmagre.value = almagre;
      var zy = stanZyl(t), gr = stanGruzu(t), kl = stanKlifu(t);
      ustawZyly(zy); ustawGruz(gr); ustawKlif(kl);
      if (zy.widoczne) { var pr = promienZyl(); zy.ndc = pr.ndc; zy.przed = pr.przed; zy.promien = pr.promien; zy.odl_km = pr.odl_km; zy.dl_km = pr.dl_km; }
      P.obraz = { pochodne: !!sc.pochodne, tMaSiatki: P.tMaSiatki, sumaY: Math.round(P.sumaY * 1e3) / 1e3, zyly: zy,
        gruz: { zdarzenie: gr.zdarzenie, postep: gr.postep, ton: gr.ton, wKadrze: sc.gruz.wKadrze, ile: GRUZ.ile },
        blizna: [blizna(tMa, 0), blizna(tMa, 1)], almagre: almagre, klif: kl, konturOdcinki: sc.konturOdcinki };
      // DOM tylko przy zmianie
      var sl = slowoW(t), li = licznik(tMa), dm = P.dom;
      if (sl.tekst !== dm.slowo) { ui.slowo.textContent = sl.tekst; dm.slowo = sl.tekst; }
      if (sl.widoczne !== dm.slowoWid) { ui.slowo.hidden = !sl.widoczne; dm.slowoWid = sl.widoczne; }
      if (li !== dm.licznik) { ui.licznik.textContent = li; dm.licznik = li; }
    }
    // kamera nad terenem chwili (R6): teren pod kamerą z bufora tMa siatki; poza siatką morze
    function nadTerenem(p) {
      if (!sc || !p) return { nadTerenem_m: null, nadLadem: null };
      var h = wysokoscW(sc.u, P.dane.siatka, sc.bufor, p.poz[0], p.poz[2]), lad = h > 0;
      return { nadTerenem_m: p.poz[1] * 1000 - (lad ? h : 0), nadLadem: lad };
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
    // karta w tle: po gotowości jak pauza ręczna; przed gotowością zegar zapamiętuje pauzę (po zbudowaniu sceny film stoi)
    var sterowanie = { pauza: function (b) {
      if (P.gotowy) pauza(!!b); else if (P.aktywny && !smoke) Z.pauza(!!b);
      return Z.pauza();
    } };

    /* ---------- API ---------- */
    function wejdz(film) {
      zbudujUI();
      var juz = P.aktywny && P.film === film && P.gotowy && sc;
      P.aktywny = true; P.film = film;
      ui.film.hidden = false;
      if (!cisza && !smoke) cisza = KK.cisza(korzen, { klasa: 'ge-cisza' });
      if (smoke) { korzen.classList.add('ge-cisza'); P.klasaCiszy = true; }
      if (!odepnij && !smoke) odepnij = podepnijWidocznosc(doc, sterowanie);
      if (!klikPodpiety && !smoke) { c.renderer.domElement.addEventListener('click', klik); klikPodpiety = true; }
      if (juz) { if (smoke) Z.skok((zap.t || 0) * D); P.brudny = true; return; }
      zwolnijScene();
      P.gotowy = false; P.koniecPokazany = false;
      Z.skok(smoke ? (zap.t || 0) * D : 0);
      Z.pauza(!smoke && !!(doc && doc.hidden));        // wejście w karcie w tle: film czeka w pauzie
      odswiezPauze();
      var moja = ++P.budowa;
      c.komunikat('Wczytuję film…', true);
      wczytajDane().then(function (d) {
        if (moja !== P.budowa || !P.aktywny) return;
        zbudujScene(d);
        P.gotowy = true; P.brudny = true;
        c.komunikat('');
        odswiezPauze();                                 // pauza zapamiętana przed gotowością → widoczna „Pauza”
      }).then(null, function (e) {
        if (moja !== P.budowa) return;
        zwolnijScene();
        var msg = e && e.message || String(e);
        console.error('Geologia: ' + (e && e.lidar ? msg : 'film „Zejście” — ' + msg));
        c.komunikat('Nie udało się uruchomić filmu (' + msg + ').', true);
      });
    }
    function wyjdz() {
      // widok woła wyjdz() przy każdym otworz pokazu i makiety, gdy film istnieje — nieaktywny film nie rusza wspólnej klasy
      // ge-cisza (chowanie interfejsu pokazu) ani niczego innego
      if (!P.aktywny && !sc && !cisza && !odepnij && !klikPodpiety && !P.klasaCiszy) return;
      P.aktywny = false; P.gotowy = false; P.budowa++;
      if (cisza) { cisza.zwolnij(); cisza = null; }                   // zwolnij() zdejmuje klasę, którą ta cisza ustawiała
      if (P.klasaCiszy) { korzen.classList.remove('ge-cisza'); P.klasaCiszy = false; }
      if (odepnij) { odepnij(); odepnij = null; }
      if (klikPodpiety) { c.renderer.domElement.removeEventListener('click', klik); klikPodpiety = false; }
      if (ui) { ui.film.hidden = true; ui.pauza.hidden = true; ui.slowo.hidden = true; P.dom.slowoWid = null; }
      zwolnijScene();
      P.dane = null; P.obraz = null;
    }
    function klatka(dt) {
      if (!P.aktywny || !P.gotowy || !sc || !P.kadr) return false;
      // smoke: zegar stoi — klatka tylko po zmianie (skok, rozmiar)
      if (smoke && !P.brudny) return true;
      P.brudny = false;
      if (!smoke) Z.krok(dt);
      if (Z.koniec && !P.koniecPokazany) { P.koniecPokazany = true; odswiezPauze(); }
      ustawKamere();
      aktualizuj(Z.t);
      var r = c.renderer, ac = r.autoClear;
      r.setRenderTarget(null);
      r.toneMappingExposure = 1;
      r.autoClear = true;
      r.render(sc.scena, sc.kamera);
      // kontur dziś: głębia tylko dzisiejszego terenu — linie widać przez dawny masyw, nie widać ich za dzisiejszymi grzbietami
      r.autoClear = false;
      r.clearDepth();
      r.render(sc.nakladka, sc.kamera);
      r.autoClear = ac;
      return true;
    }
    // kadr kinowy z całego kontenera (jak pokaz): canvas = prostokąt kadru, pasy = tło kontenera; pola filmu w kadrze,
    // słowo w kontenerze: KinoKadr.ukladNapisow — tryb „pas” (środek czarnego pasu pod kadrem) albo „w-kadrze” (dol_px)
    function dopasuj(w, h) {
      var k = KK.kadrKinowy(w, h);
      P.kadr = k; P.brudny = true;
      zbudujUI();
      var s = ui.film.style;
      s.left = k.x + 'px'; s.top = k.y + 'px'; s.width = k.w + 'px'; s.height = k.h + 'px';
      s.setProperty('--zs-film-h', k.h + 'px');
      ui.film.dataset.pion = String(h > w);
      var un = KK.ukladNapisow(k, w, h), roz = Math.round(un.rozmiar_px * 1.5), ss = ui.slowo.style;
      ss.left = (k.x + k.w / 2) + 'px';
      ss.fontSize = roz + 'px';
      ss.bottom = (un.tryb === 'pas' ? Math.max(0, Math.round((k.pasDol - 1.45 * roz) / 2)) : un.dol_px) + 'px';
      ui.slowo.dataset.tryb = un.tryb;
      return k;
    }
    function klawisz(k) {
      if (!P.aktywny) return false;
      if (k === ' ') { pauza(); return true; }
      if (k === 'Escape') { c.doUkladu(); return true; }
      return false;
    }
    function stan() {
      var t = Z.t, p = P.dane ? Kam.poza(t, P.dane.kotwice) : null, nt = nadTerenem(p), tMa = Czas.czasMa(t);
      return { film: P.film, t: t, dlugosc_s: D, tMa: tMa, zdarzenie: Czas.zdarzenieWChwili(t), pauza: Z.pauza(), koniec: Z.koniec,
        gotowa: !!(P.gotowy && P.aktywny), kamera: p ? { poz: p.poz, cel: p.cel, fov: p.fov } : null,
        nadTerenem_m: nt.nadTerenem_m, nadLadem: nt.nadLadem, slowo: slowoW(t), licznik: licznik(tMa),
        dom: ui ? { slowo: ui.slowo.hidden ? null : ui.slowo.textContent, licznik: ui.licznik.textContent } : null,
        obraz: P.obraz, kadr: P.kadr ? { x: P.kadr.x, y: P.kadr.y, w: P.kadr.w, h: P.kadr.h, tryb: P.kadr.tryb } : null };
    }
    // hak smoke: skok do ułamka filmu 0…1 i klatka od razu
    function skok(ulamek) {
      if (!P.gotowy) return null;
      var u = +ulamek; u = u > 0 ? (u < 1 ? u : 1) : 0;
      Z.skok(u * D); P.koniecPokazany = false; P.brudny = true;
      klatka(0);
      return stan();
    }
    function diagnostyka() {
      if (!sc) return { geometrie: 0, materialy: 0, wierzcholki: 0 };
      var g = sc.zasoby.filter(function (x) { return x.isBufferGeometry; });
      return { geometrie: g.length, materialy: sc.zasoby.length - g.length,
        wierzcholki: g.reduce(function (s, x) { return s + x.attributes.position.count; }, 0) };
    }

    return { wejdz: wejdz, wyjdz: wyjdz, klatka: klatka, dopasuj: dopasuj, klawisz: klawisz, stan: stan, skok: skok, diagnostyka: diagnostyka,
      gotowy: function () { return !!(P.gotowy && P.aktywny); } };
  }

  var api = { FILMY: FILMY, PLAKIETKA: PLAKIETKA, ATRYBUCJA: ATRYBUCJA, KROK_SIATKI: KROK_SIATKI, UPAD_ST: UPAD_ST, PAS_M: PAS_M,
    zegar: zegar, podepnijWidocznosc: podepnijWidocznosc, kolorWarstwy: kolorWarstwy, licznik: licznik, ileWKadrze: ileWKadrze, utworz: utworz };
  if (WNODE) module.exports = api; else root.GeologiaZejscie = api;
})(typeof window !== 'undefined' ? window : globalThis);
