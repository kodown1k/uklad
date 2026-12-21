'use strict';
/* Zjawiska naukowe — silnik prezentacji wspólny dla wszystkich zjawisk (wykonanie kinowe).
   Odpowiada za: zakładki „Układ Słoneczny | Zjawiska naukowe”, listę zjawisk z rejestru, leniwe ładowanie
   pliku zjawiska, nawigację po krokach (klawisze / przyciski / kropki / hash) oraz KINO:
     - kadr 2.39:1 z pasami liczonymi z okna (telefon w pionie: kadr pełny), napisy zdanie po zdaniu w dolnym pasie,
       plansza tytułu w górnym; UI (pasek, nawigacja) znika po ~3 s bezruchu — w krokach tylko po ruchu myszy
       (klawiatura i dotyk: zostaje), w seansie także po dotyku i klawiszu (obudzUI); nawigacja kroków dzieli dolny pas
       z napisami tylko w krokach i tylko przy wysokim pasie — w seansie i przy niskim pasie (L.nawigacjaWKadrze, klasa
       zj-nav-w-kadrze) leży na kadrze, w prawym dolnym rogu nad paskiem postępu, w jednym wierszu bez kropek, a napisy
       mają cały pas (najwęższy pas mieści dwa wiersze i etykietę ramki; progi pasów liczy L.pasyKina z rozmiaru czcionki
       dokumentu i szerokości okna); na wąskim kadrze (telefon poziomo, L.nawigacjaMala, klasa zj-nav-mala) nawigacja to
       strzałki i „n / N”, a etykiety sceny ją omijają, dopóki jest widoczna (przeszkodyEtykiet → L.rozsunEtykiety);
       górny pas niższy niż pasek + plansza (L.planszaCiasna, klasa zj-plansza-ciasna) dostaje planszę w jednym
       wierszu pod paskiem, bez kreski — nic nie wchodzi w kadr ani pod tytuł zjawiska w pasku,
     - kamerę REŻYSEROWANĄ: każdy krok ma `ujecie` (tor Catmull-Rom, cel, FOV, czas, kompozycja, przechył,
       dolly zoom); płynny dojazd między krokami tej samej „sceny”, cięcie przez czerń przy zmianie sceny,
       oddech kamery; OrbitControls = tryb „rozejrzyj się” (przeciągnięcie albo `O`; Dalej/Wstecz wznawia reżyserię),
     - obraz: własny pass bloom + winieta + ziarno na render targetach (bez bibliotek), z bezpiecznym powrotem
       do zwykłego renderu, gdy pass się nie zbuduje,
     - seans = film (spacja = pauza), pełny ekran (`F`), dźwięk (domyślnie wyłączony): w filmie silnik `dzwiek.js`
       sterowany mikserem z logika.js i akcentami scen (zegar filmu idzie za currentTime), w krokach dron,
     - lektor filmu: nagrania wersów z `zjawiska/lektor/<id>/` (źródło: `ZjawiskaLogika.zrodloLektora` — definicja
       z polem `lektor` na każdym hoście, bez niego tylko hak `&lektor=lokalny` na localhost; bez źródła film jak dawniej,
       zero żądań). Adres pliku nagrania niesie wersję (`ZjawiskaLogika.adresyNagran`: `?v=` z plik_sha1 czasy.json),
       więc pamięć podręczna sieci nie odda starego nagrania pod nową osią czasu. Ze źródłem: przy otwarciu zjawiska
       raz `geologia/lektor.js` (widok zjawisk nie dokłada drugiego znacznika; gdy wstawiła go już Geologia — czeka na
       jej) i `czasy.json` (GeologiaLektor.pobierzCzasy) — oba w jednym terminie 4 s; film powstaje dopiero po
       rozstrzygnięciu pobrania (karta startu z napisem „Wczytuję lektora…”, silnik dźwięku już w geście), na osi
       `osCzasuFilmu(def, { dlugosc: 'skrot', czasy: GeologiaLektor.aktualne(wersyDoNagran(def), czasy.json) })` — wersy
       z nagraniem aktualnym trwają nagranie + pauza lektora, nieaktualne idą w tempie tekstu bez głosu (jedno
       console.warn z ich liczbą — `nieaktualneNagrania`). Napis wersu z nagraniem gaśnie KINO.NAPIS_PO_GLOSIE po końcu
       nagrania, gdy nie przejmuje go następny wers (pole `gasnie` wersu osi → indeksNapisu; recenzja kinowa r1, P7);
       film bez lektora i tryb kroków trzymają ostatni wers jak dawniej. Oś liczy się raz, na starcie filmu: wers, którego MP3 nie
       doszło w trakcie filmu, trwa tyle co nagranie i idzie w ciszy z napisem. Błąd albo limit pobrania: oś z tekstu i jedno `console.warn('Zjawiska: lektor
       niedostępny (…)')`. Odtwarzacz (GeologiaLektor.utworz) tylko w filmie z dźwiękiem, na AudioContext silnika
       (`{ wyjscie: silnik.wejscie }`, głos obok podkładu): co klatkę `planuj(wersyLektora(os, krok, czasy), 1)`,
       `kotwicz(film.t + GeologiaLektor.WYPRZEDZENIE)` (głos zgodny z chwilą filmu: odtwarzacz wiąże kotwicę z
       currentTime + WYPRZEDZENIE, zegar filmu z currentTime) po utworzeniu, przewinięciu, wznowieniu, powrocie karty
       i zmianie mistrza zegara, a także gdy zegar filmu przyciął skok mistrza (rozjazd > 0,1 s), `przygotuj`
       bieżącego kroku na starcie i po przewinięciu, następnego przy 30% bieżącego; `zwolnij()` przed `silnik.zamknij()`.
       Smoke ze źródłem (deklaracja albo hak): oś z nagrań bez odtwarzacza i bez AudioContext (marker po zbudowaniu osi). Tryb kroków bez lektora.
       Stan: `Zjawiska.stan().film.lektor` → { stan, grajace, poziom, roznica, kotwice } albo null (bez odtwarzacza; roznica =
       zegar odtwarzacza − film.t [s], null bez zegara, np. w pauzie; `roznica`, `film.t` i `dzwiek.czas` w stan() pochodzą
       z tej samej klatki — zegaryKlatki; przed pierwszą klatką filmu i po każdym przewinięciu, do następnej klatki,
       odczyt na żywo; kotwice = liczba `kotwicz` od utworzenia odtwarzacza — na starcie filmu z dźwiękiem
       i po ponownym włączeniu dźwięku liczy od nowa; w biegu bez zdarzeń nie rośnie, a kotwica w każdej klatce znaczy
       rozjazd, którego `roznica` nie widzi, bo zegar() przez WYPRZEDZENIE po kotwicy stoi na jej chwili);
       `Zjawiska.stan().lektor` → { stan } albo null —
       czy odtwarzacz istnieje, niezależnie od filmu (zwolnienie po wyjściu).

   WŁASNY renderer, scena i kamera na własnym <canvas> — nic nie trafia do sceny solar.js.
   Gdy `Zjawiska.aktywny === true`, pętla `animate` w solar.js nie renderuje (strażnik na jej początku).

   Kontrakt pliku zjawiska: `Zjawiska.rejestruj({ id, tytul, zrodla, pochodzenie, zestawy, kroki, dane?, lektor?, film? })`
     film = { zakonczenie: { trzymaj, czern } } — zakończenie filmu (recenzja kinowa r1, P1; sprawdza sprawdzZjawisko):
       po ostatnim wersie kadr trzyma się `trzymaj` s (nie krócej niż dawny koniec ostatniego kroku; ruch kamery
       i oddech trwają, napis zgaszony), potem obraz i podkład gasną do czerni przez `czern` s (osCzasuFilmu wydłuża
       ostatni krok i daje `os.zakonczenie`, więc pasek postępu, `calosc` i nagranie MP4 je obejmują;
       ZjawiskaLogika.czernZakonczenia → czerń klatki i mikserFilmu), a po czerni film wraca do kroków cięciem pod
       czernią (bez dojazdu kamery), która gaśnie po KINO.CZERN. Bez pola: oś, obraz i dźwięk jak dawniej.
     lektor = { glos, atrybucja[] } — deklaracja nagrań w zjawiska/lektor/<id>/ (czasy.json + MP3, publiczne; test rejestru
       pilnuje, że pole ⇔ czasy.json i głos się zgadza); `zrodla` ma wtedy pozycję o głosie z dosłowną atrybucją.
     dane = { nazwa: 'ścieżka.json' } — pliki JSON pobierane po rejestracji, ZANIM zjawisko się otworzy (ładowanie czeka
       na nie); zestawy i kroki dostają je jako `ctx.dane.<nazwa>` (adres z tym samym dopiskiem wersji co dane Układu,
       `APP_VER` z solar.js). Nieudane pobranie = odrzucenie ładowania i błąd konsoli `Zjawiska: …`, nigdy puste dane.
     zestawy[nazwa](ctx) → { grupa, ustaw?(opcje), animuj?(t, dt, zd), wlasneSwiatlo? }   — obiekty wspólne dla wielu kroków, budowane raz
     wlasneSwiatlo: true (w zestawie albo w wyniku `zbuduj` kroku) = scena niesie własne światła; dopóki jest pokazana,
       światła silnika (`gl.swiatla`: ambient + kierunkowe) są zgaszone — przełącza `pokazZawartosc`, także w każdym
       z dwóch renderów klatki przejścia filmu. Bez tego pola oświetlenie jak dotąd.
     krok = { czesc, tytul, narracja[], ramka?, podpis, przypisy?, scena, ujecie:{ruch,tor,cel,fov,czas,komp?,przechyl?,dollyZoom?,tlo?},
              zestawy?[], ustaw?(ctx, z), zbuduj?(ctx) → { grupa, etykiety?, krok?(t, z, zd), akcenty?(tOd, tDo, zd, t0), ton?(t, t0), ... },
              etykiety?[], przyrzad?, animuj?(ctx, t, wlasne, z, dt, zd), zdarzenia?{nazwa: {wers, po?}}, dzwiek?{wiatr},
              tPogl?, strefa?[x,y,z,r] }
              (strefa = bryła, w którą kamera ujęcia nie wchodzi; pilnuje test „kontrakt kina”)
     ujecie.blisko? = płaszczyzna `near` kamery na czas renderu tego kroku (liczba > 0 albo [start, koniec], interpolowana
       geometrycznie w postępie ujęcia — `ZjawiskaLogika.bliskoUjecia`), także w każdym z dwóch renderów klatki przejścia
       filmu; bez pola near = BLISKO (0,05), jak dotąd. Tylko pierwsze ujęcie: `drugieUjecie.blisko` silnik pomija, więc
       `sprawdzZjawisko` je odrzuca. Po co: odjazd w prawdziwej skali od promienia Ziemi do 10 AU.
   Zdarzenia sceny przypięte do wersów: `zd` = {nazwa: chwila} w czasie odbiorcy (krok: t kroku; zestaw: jego t), liczone
   z napisów — w filmie z osi czasu (`os.kroki[i].zdarzenia` = czas filmu, `zdarzeniaKroku` = czas kroku), w krokach od
   wejścia w krok; null, gdy krok ich nie ma. `akcenty(tOd, tDo, zd)` → [{t, typ, …}] zdarzenia dźwiękowe sceny w oknie
   [tOd, tDo) — okno, `zd` i wynik w czasie zestawów (film: czas filmu, `zd` = `os.kroki[i].zdarzenia`); `t0` = chwila
   filmu, w której krok ma czas 0. `ton?(t, t0)` w wyniku `zbuduj` → półtony dodane do tonu kroku (glissando sceny).
   Bez `animuj` widok co klatkę woła `krok(t, z)` z wyniku `zbuduj` (jeśli jest); `animuj` go zastępuje.
   `ctx.doKamery(obiekt)` → obiekt co klatkę zwrócony do kamery (po animacji kroku), bez lookAt w kodzie zjawiska.
   Film w przejściu rysuje DWA kroki w jednej klatce i przełącza między nimi zawartość, więc: `ustaw` (zestawu i kroku)
   ma być idempotentne (pełny stan z parametrów, bez przyrostów), a `krok`/`animuj` kroku funkcją czasu `t` — stan
   przyrostowy (np. malowanie płótna) sam się resetuje, gdy `t` wraca. `dt` dostają tylko zestawy, raz na klatkę.
   Sceny budowane leniwie przy pierwszym wejściu w krok; przy wyjściu tylko `visible = false` (zero realokacji).
   Haki testowe: `?smoke&zjawisko=<id>&krok=N[&t=0..1][&data=RRRR-MM-DD][&lektor=lokalny]` — kamera od razu w kadrze końcowym ujęcia (albo
   w postępie t), napisy w całości, UI widoczne, bez ziarna i cięć; marker `ZJAWISKA_READY <id> <krok> <liczba>`.
   Zegar: `ctx.teraz()` → ms od epoki — poza smoke `Date.now()`, w smoke z `&data=` południe UTC tego dnia, w smoke bez
   daty stałe 2026-12-19 12:00 UTC (data zła albo nieistniejąca: `parsujZapytanie` jej nie podaje — zegar stały i błąd
   konsoli `Zjawiska: zła data w adresie …`, więc smoke z literówką jest czerwony). */
(function () {
  var L = window.ZjawiskaLogika;
  var REJESTR = window.ZjawiskaRejestr || [];
  var $ = function (id) { return document.getElementById(id); };

  var el = {
    korzen: $('zjawiska'), pasek: $('zjPasek'), zakZjawiska: $('zakZjawiska'),
    nazwa: $('zjNazwa'), doListy: $('zjDoListy'), zamknij: $('zjZamknij'),
    seans: $('zjSeans'), dzwiek: $('zjDzwiek'), pelny: $('zjPelny'), tekstBtn: $('zjTekstBtn'),
    lista: $('zjLista'), karty: $('zjKarty'), komunikat: $('zjKomunikat'),
    prezentacja: $('zjPrezentacja'), kadr: $('zjKadr'), canvas: $('zjCanvas'), etykiety: $('zjEtykiety'),
    wskazowka: $('zjWskazowka'), postep: $('zjPostep'), czern: $('zjCzern'), czernNapis: $('zjCzernNapis'),
    przyrzad: $('zjPrzyrzad'), podpis: $('zjPodpis'), plansza: $('zjPlansza'), czesc: $('zjCzesc'), tytul: $('zjTytul'),
    napisy: $('zjNapisy'), panel: $('zjPanel'), tresc: $('zjTresc'), pCzesc: $('zjPCzesc'), pTytul: $('zjPTytul'),
    narracja: $('zjNarracja'), ramka: $('zjRamka'), pPodpis: $('zjPPodpis'), przypisy: $('zjPrzypisy'), zrodla: $('zjZrodla'),
    zrodlaLista: $('zjZrodlaLista'), pochodzenie: $('zjPochodzenie'),
    wstecz: $('zjWstecz'), dalej: $('zjDalej'), licznik: $('zjLicznik'), kropki: $('zjKropki'),
    start: $('zjStart'), startTytul: $('zjStartTytul'), startDzwiek: $('zjStartDzwiek'), startCicho: $('zjStartCicho')
  };
  if (!el.korzen || !L) return;

  var Z = window.Zjawiska = { aktywny: false };

  var definicje = {};            // id → definicja zarejestrowana przez plik zjawiska
  var ladowanie = {};            // id → Promise ładowania skryptu (i danych z pola `dane`)
  var daneZjawisk = {};          // id → { nazwa: JSON } pobrane z pola `dane` definicji (→ ctx.dane)
  var przebiegi = {};            // id → stan uruchomieniowy (korzeń sceny, zbudowane zestawy, cache kroków)
  var tryb = 'uklad';            // 'uklad' | 'lista' | 'prezentacja'
  var biez = null;               // bieżący przebieg (w trybie 'prezentacja')
  var gl = null;                 // { renderer, scena, kamera, sterowanie }
  var post = null;               // pass bloom/winieta/ziarno (null = zwykły render)
  var raf = 0, ostatnia = 0;
  var tGlob = 0, tKrok = 0;      // czas animacji [s], skalowany tempem (prefers-reduced-motion = wolniej)
  var tReal = 0, tNapisy = 0, tDojazd = 0;   // czas rzeczywisty: oddech kamery, napisy, dojazd między ujęciami
  var kadr = { tryb: 'kino', x: 0, y: 0, w: 1, h: 1, pasGora: 0, pasDol: 0 };
  var pasy = null;               // progi pasów kadru z L.pasyKina (rozmiar czcionki dokumentu, szerokość okna)
  var rezyseria = true;          // false = użytkownik się rozgląda (OrbitControls)
  var zrodloDojazdu = null;      // stan kamery, z którego płynnie dojeżdżamy do nowego ujęcia (null = cięcie)
  var ciecie = null;             // { n, zegar } — trwające cięcie przez czerń
  var etAkt = [];                // aktywne etykiety 2D
  var slupki = null;             // { min, max, paski[] } bieżącego przyrządu
  var napisy = { h: [], el: [], idx: -1, caly: false };
  var obrazKlatki = null;        // obraz ostatniej klatki (diagnostyka Z.stan)
  var film = null;               // Seans = film zjawiska: logika.zegarFilmu (t, pauza, mistrz) + os z logika.osCzasuFilmu (null = tryb kroków)
  var dzwiekWl = false;          // przycisk dźwięku: w filmie gra silnik filmu (zjawiska/dzwiek.js), w krokach dron
  var dron = null;               // { ctx, osc[], wzm } po pierwszym włączeniu w krokach (gra, gdy dzwiekWl && !film)
  var dronGra = false;           // dron ustawiony na granie (Zjawiska.stan().dron)
  var silnik = null;             // dźwięk filmu (ZjawiskaDzwiek) — tylko w filmie z włączonym dźwiękiem
  var planDo = 0, miksT = -1;    // planista: akcenty zaplanowane do tej chwili filmu; czas audio ostatniego miksu
  var hakLektora = null;         // 'lokalny' z adresu (#…&lektor=lokalny, ?smoke&…&lektor=lokalny) — na życie strony
  var lektor = null;             // { id, baza, obietnica, wynik } — czasy.json zjawiska w tym otwarciu (wynik: {baza, czasyJson, czasy} | null)
  var czekaStart = null;         // { p } — start filmu czeka na czasy.json (drugi klik nie startuje drugiego filmu)
  var odtw = null, odtwKrok = -1;   // odtwarzacz lektora (GeologiaLektor) — tylko z silnikiem; krok, dla którego przygotowano następny
  var odtwKotwice = 0;              // wywołania odtw.kotwicz od utworzenia tego odtwarzacza (stan().film.lektor.kotwice)
  var smoke = false, smokeT = null, smokeTeraz = null, gotowosc = null;
  var TERAZ_SMOKE = Date.UTC(2026, 11, 19, 12);   // zegar zjawiska w smoke bez `&data=`
  var mqRuch = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var maMysz = false;            // UI chowa się tylko wtedy, gdy ktoś naprawdę ruszał myszą (dotyk/klawiatura: UI zostaje)
  var wek = null, wek2 = null;
  var palety = {};
  var ciszaZegar = 0;
  var zegaryKlatki = null;       // { t, audio, roznica } — zegary filmu, dźwięku i lektora odczytane w tej samej klatce
  var fps = { n: 0, t0: 0, wart: 0, slabe: 0 };
  var jakosc = 'pelna';          // 'pelna' (pass obrazu, DPR ≤ 2) | 'oszczedna' (zwykły render, DPR 1) — spada sama przy < 28 kl./s

  /* ---------- drobne narzędzia ---------- */
  function ograniczonyRuch() { return !!mqRuch.matches; }
  function teraz() { return smoke ? smokeTeraz : Date.now(); }
  function token(nazwa) {
    if (!(nazwa in palety)) {
      // paleta sceny (--scena-*) jest osobna od interfejsu (Depesza nocą) — zob. nagłówek zjawiska.css
      var v = getComputedStyle(document.documentElement).getPropertyValue('--scena-' + nazwa).trim();
      if (!v) console.error('Zjawiska: brak koloru sceny --scena-' + nazwa + ' w zjawiska/zjawiska.css — dopisz go do palety sceny w :root');
      palety[nazwa] = v || '#ffffff';
    }
    return palety[nazwa];
  }
  function wpisRejestru(id) { for (var i = 0; i < REJESTR.length; i++) if (REJESTR[i].id === id) return REJESTR[i]; return null; }
  function generator(ziarno) {   // mulberry32 — deterministyczne „losowe” rozmieszczenia (stały wygląd scen)
    var a = (ziarno >>> 0) || 1;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  /* ---------- rejestracja i ładowanie zjawisk ---------- */
  Z.rejestruj = function (def) {
    if (!def || !def.id || !Array.isArray(def.kroki)) { console.error('Zjawiska: zła definicja', def && def.id); return; }
    definicje[def.id] = def;
  };
  // Pliki z pola `dane` definicji → daneZjawisk[id]; zjawisko bez `dane` przechodzi od razu (jak dotąd).
  function pobierzDane(def) {
    var dane = def.dane || {}, nazwy = Object.keys(dane);
    if (!nazwy.length || daneZjawisk[def.id]) { daneZjawisk[def.id] = daneZjawisk[def.id] || {}; return Promise.resolve(def); }
    var wersja = typeof APP_VER === 'string' ? '?v=' + encodeURIComponent(APP_VER) : '';   // APP_VER: solar.js (dane Układu)
    return Promise.all(nazwy.map(function (n) {
      var adres = dane[n] + wersja;
      return fetch(adres).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) { return [n, j]; }, function (e) {
        throw new Error('nie udało się pobrać danych „' + n + '” (' + adres + '): ' + (e && e.message || e));
      });
    })).then(function (pary) {
      var o = {};
      pary.forEach(function (p) { o[p[0]] = p[1]; });
      daneZjawisk[def.id] = o;
      return def;
    });
  }
  function zaladuj(id) {
    if (ladowanie[id]) return ladowanie[id];
    var wpis = wpisRejestru(id);
    if (!wpis) return Promise.reject(new Error('nieznane zjawisko'));
    var skrypt = definicje[id] ? Promise.resolve(definicje[id]) : new Promise(function (ok, zle) {
      var s = document.createElement('script');
      s.src = wpis.skrypt;
      s.onload = function () { definicje[id] ? ok(definicje[id]) : zle(new Error('plik nie zarejestrował zjawiska')); };
      s.onerror = function () { zle(new Error('nie udało się wczytać pliku')); };
      document.head.appendChild(s);
    });
    ladowanie[id] = skrypt.then(pobierzDane).catch(function (e) {
      delete ladowanie[id];                       // następna próba wczytuje od nowa (plik albo same dane)
      console.error('Zjawiska: ' + id + ': ' + (e && e.message || e));
      throw e;
    });
    return ladowanie[id];
  }

  /* ---------- renderer / scena (jedne dla wszystkich zjawisk) ---------- */
  var BLISKO = 0.05;             // near kamery kroku bez pola `ujecie.blisko` (stałe od początku silnika)
  // near kroku na czas jego renderu (pole `ujecie.blisko` w postępie u); zmiana przelicza rzut (setViewOffset zostaje)
  function ustawBlisko(k, u) {
    var n = L.bliskoUjecia(k.ujecie, u), kam = gl.kamera;
    if (n == null) n = BLISKO;
    if (kam.near !== n) { kam.near = n; kam.updateProjectionMatrix(); }
  }
  function zapewnijGL() {
    if (gl) return gl;
    var T = window.THREE;
    var renderer = new T.WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: false });   // bez log-depth → własne shadery bez chunków logdepthbuf_*
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(new T.Color(token('pustka')), 1);
    var scena = new T.Scene();
    var kamera = new T.PerspectiveCamera(32, L.KINO.PROPORCJA, BLISKO, 600);
    kamera.position.set(0, 4, 12);
    var swiatla = new T.Group();                 // światła silnika — gaszone, gdy scena ma `wlasneSwiatlo`
    swiatla.name = 'swiatla-silnika';
    swiatla.add(new T.AmbientLight(0xffffff, 0.5));
    var swiatlo = new T.DirectionalLight(0xffffff, 0.95);
    swiatlo.position.set(4, 8, 6);
    swiatla.add(swiatlo);
    scena.add(swiatla);
    var sterowanie = new T.OrbitControls(kamera, el.canvas);
    sterowanie.enableDamping = true; sterowanie.dampingFactor = 0.08;
    sterowanie.enablePan = false; sterowanie.minDistance = 1.5; sterowanie.maxDistance = 60;
    sterowanie.addEventListener('start', function () { if (rezyseria) ustawRezyserie(false); });   // gest przerywa reżyserię
    wek = new T.Vector3(); wek2 = new T.Vector3();
    gl = { renderer: renderer, scena: scena, kamera: kamera, sterowanie: sterowanie, swiatla: swiatla };
    try { post = zbudujPost(T, renderer); } catch (e) { console.warn('Zjawiska: pass obrazu niedostępny, zwykły render', e); post = null; }
    window.addEventListener('resize', dopasuj);
    document.addEventListener('fullscreenchange', dopasuj);
    dopasuj();
    return gl;
  }

  /* ---------- obraz: bloom + winieta + ziarno (własny pass, bez bibliotek) ----------
     scena → rtScena (MSAA w WebGL2) → jasne partie ¼ rozdzielczości → rozmycie Gaussa ×2 → złożenie na ekran. */
  function zbudujPost(T, renderer) {
    var WIERZ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    var opcje = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false, stencilBuffer: false };
    function rtPelny() {
      return renderer.capabilities.isWebGL2
        ? new T.WebGLMultisampleRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat })
        : new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat });
    }
    var rtScena = renderer.capabilities.isWebGL2
      ? new T.WebGLMultisampleRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat })
      : new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat });
    var rtA = new T.WebGLRenderTarget(2, 2, opcje), rtB = new T.WebGLRenderTarget(2, 2, opcje);
    // druga scena przejścia filmu (przenikanie: drugi krok; most: same gwiazdy) — tworzona leniwie przy pierwszym
    // przejściu i zwalniana po filmie: pełnoekranowy bufor z MSAA to dziesiątki–setki MB, a przejścia trwają sekundy
    var rtDrugi = null;
    var kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene();
    var siatka = new T.Mesh(new T.PlaneGeometry(2, 2), null); siatka.frustumCulled = false; sc.add(siatka);
    function mat(frag, uni) { return new T.ShaderMaterial({ uniforms: uni, vertexShader: WIERZ, fragmentShader: frag, depthTest: false, depthWrite: false }); }
    var mJasne = mat([
      'uniform sampler2D tD; uniform sampler2D tD2; uniform float uMiks; uniform vec2 uTex; uniform float uProg; varying vec2 vUv;',
      'vec3 j(vec2 o){ vec2 q = vUv + o * uTex; vec3 c = mix(texture2D(tD2, q).rgb, texture2D(tD, q).rgb, uMiks); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(uProg, uProg + 0.26, l); }',
      'void main(){ gl_FragColor = vec4((j(vec2(-1.0,-1.0)) + j(vec2(1.0,-1.0)) + j(vec2(-1.0,1.0)) + j(vec2(1.0,1.0))) * 0.25, 1.0); }'
    ].join('\n'), { tD: { value: null }, tD2: { value: null }, uMiks: { value: 1 }, uTex: { value: new T.Vector2() }, uProg: { value: 0.74 } });
    var mRozm = mat([
      'uniform sampler2D tD; uniform vec2 uKier; varying vec2 vUv;',
      'void main(){ vec3 c = texture2D(tD, vUv).rgb * 0.227027;',
      '  c += (texture2D(tD, vUv + uKier * 1.3846).rgb + texture2D(tD, vUv - uKier * 1.3846).rgb) * 0.316216;',
      '  c += (texture2D(tD, vUv + uKier * 3.2308).rgb + texture2D(tD, vUv - uKier * 3.2308).rgb) * 0.070270;',
      '  gl_FragColor = vec4(c, 1.0); }'
    ].join('\n'), { tD: { value: null }, uKier: { value: new T.Vector2() } });
    var mKon = mat([
      'uniform sampler2D tScena; uniform sampler2D tDrugi; uniform float uMiks; uniform float uWarp; uniform sampler2D tBloom; uniform float uBloom; uniform float uWinieta; uniform float uZiarno; uniform float uCzas; uniform vec2 uRozm; varying vec2 vUv;',
      'float los(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uCzas * 7.13) * 43758.5453); }',
      // poza przejściem (uMiks = 1) bez próbkowania drugiej sceny
      'vec3 obraz(vec2 q){ vec3 b = texture2D(tScena, q).rgb; if (uMiks > 0.999) return b; return mix(texture2D(tDrugi, q).rgb, b, uMiks); }',
      'void main(){',
      '  vec3 c = obraz(vUv);',
      // przelot: radialna smuga od środka kadru (12 próbek wzdłuż promienia), jaśniejsza przy krawędziach
      // (16 próbek z losowym przesunięciem per piksel — bez schodków „duchów” przy równych odstępach)
      '  if (uWarp > 0.001) { vec2 d = vUv - 0.5; vec3 s = vec3(0.0); float j = los(vUv * uRozm);',
      '    for (int i = 0; i < 16; i++) s += obraz(0.5 + d * (1.0 - uWarp * 0.034 * (float(i) + j)));',
      '    c = mix(c, s / 16.0 * (1.0 + 0.6 * uWarp * length(d)), uWarp); }',
      '  c += texture2D(tBloom, vUv).rgb * uBloom;',
      '  vec2 d = (vUv - 0.5) * vec2(1.0, 0.72);',
      '  c *= 1.0 - uWinieta * smoothstep(0.30, 0.62, length(d));',
      '  c += (los(floor(vUv * uRozm / 1.5)) - 0.5) * uZiarno;',
      '  gl_FragColor = vec4(c, 1.0); }'
    ].join('\n'), { tScena: { value: null }, tDrugi: { value: null }, uMiks: { value: 1 }, uWarp: { value: 0 }, tBloom: { value: null }, uBloom: { value: 0.7 }, uWinieta: { value: 0.5 }, uZiarno: { value: 0.045 }, uCzas: { value: 0 }, uRozm: { value: new T.Vector2(1, 1) } });
    var rozm = new T.Vector2();
    function przebieg(m, cel) { siatka.material = m; renderer.setRenderTarget(cel); renderer.render(sc, kam); }
    return {
      rozmiar: function () {
        renderer.getDrawingBufferSize(rozm);
        var w = Math.max(2, rozm.x), h = Math.max(2, rozm.y), mw = Math.max(2, Math.round(w / 4)), mh = Math.max(2, Math.round(h / 4));
        rtScena.setSize(w, h); if (rtDrugi) rtDrugi.setSize(w, h); rtA.setSize(mw, mh); rtB.setSize(mw, mh);
        this.w = w; this.h = h;
        mJasne.uniforms.uTex.value.set(1 / w, 1 / h); mKon.uniforms.uRozm.value.set(w, h);
        this.mw = mw; this.mh = mh;
      },
      // pierwsza z dwóch scen przejścia (składana w `renderuj` z udziałem 1 − miks)
      renderujDrugi: function (scena, kamera) {
        if (!rtDrugi) { rtDrugi = rtPelny(); rtDrugi.setSize(this.w || 4, this.h || 4); }
        renderer.setRenderTarget(rtDrugi); renderer.render(scena, kamera);
      },
      zwolnijDrugi: function () { if (rtDrugi) { rtDrugi.dispose(); rtDrugi = null; } },
      // `opcje.miks` = udział tej sceny wobec `renderujDrugi` (1 = sama ta; bez wywołania renderujDrugi zawsze 1), `opcje.warp` = smuga
      renderuj: function (scena, kamera, czas, ziarno, opcje) {
        var miks = opcje && opcje.miks != null ? opcje.miks : 1;
        renderer.setRenderTarget(rtScena); renderer.render(scena, kamera);
        if (!rtDrugi) miks = 1;
        var drugi = rtDrugi ? rtDrugi.texture : rtScena.texture;
        mJasne.uniforms.tD.value = rtScena.texture; mJasne.uniforms.tD2.value = drugi; mJasne.uniforms.uMiks.value = miks; przebieg(mJasne, rtA);
        for (var i = 0; i < 2; i++) {
          mRozm.uniforms.tD.value = rtA.texture; mRozm.uniforms.uKier.value.set((1 + i) / this.mw, 0); przebieg(mRozm, rtB);
          mRozm.uniforms.tD.value = rtB.texture; mRozm.uniforms.uKier.value.set(0, (1 + i) / this.mh); przebieg(mRozm, rtA);
        }
        mKon.uniforms.tScena.value = rtScena.texture; mKon.uniforms.tDrugi.value = drugi; mKon.uniforms.uMiks.value = miks;
        mKon.uniforms.uWarp.value = (opcje && opcje.warp) || 0; mKon.uniforms.tBloom.value = rtA.texture;
        mKon.uniforms.uCzas.value = czas; mKon.uniforms.uZiarno.value = ziarno;
        przebieg(mKon, null);
      }
    };
  }

  // Geometria kadru z rozmiaru okna → zmienne CSS + rozmiar renderera.
  function dopasuj() {
    var W = el.korzen.clientWidth || window.innerWidth, H = el.korzen.clientHeight || window.innerHeight;
    // progi pasów z rozmiaru czcionki dokumentu (rem) i szerokości okna (vw w krojach napisów) — M1
    pasy = L.pasyKina(parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, window.innerWidth || W);
    kadr = L.kadrKinowy(W, H, pasy);
    var st = el.korzen.style;
    st.setProperty('--kadr-y', kadr.y + 'px'); st.setProperty('--kadr-h', kadr.h + 'px');
    st.setProperty('--kadr-x', kadr.x + 'px'); st.setProperty('--kadr-w', kadr.w + 'px');
    st.setProperty('--pas-gora', kadr.pasGora + 'px'); st.setProperty('--pas-dol', kadr.pasDol + 'px');
    el.korzen.classList.toggle('zj-pelny', kadr.tryb === 'pelny');
    el.korzen.classList.toggle('zj-nav-w-kadrze', L.nawigacjaWKadrze(kadr, pasy));   // B2: niski pas → napisy dostają cały pas
    el.korzen.classList.toggle('zj-nav-mala', L.nawigacjaMala(kadr));               // wąski kadr: nawigacja ze strzałek
    el.korzen.classList.toggle('zj-plansza-ciasna', L.planszaCiasna(kadr, pasy));   // D11: niski górny pas → plansza w jednym wierszu pod paskiem
    ustawTrybNapisow();
    if (!gl || !(kadr.w > 0 && kadr.h > 0)) return;
    gl.renderer.setSize(kadr.w, kadr.h, false);
    gl.kamera.aspect = kadr.w / kadr.h;
    if (post) post.rozmiar();
    for (var i = 0; i < etAkt.length; i++) etAkt[i].szer = 0;      // zmiana rozmiaru = ponowny pomiar etykiet
  }

  /* ---------- przebieg zjawiska: korzeń sceny + leniwe zestawy ---------- */
  function przebieg(def) {
    if (przebiegi[def.id]) return przebiegi[def.id];
    var T = window.THREE, g = zapewnijGL();
    var p = { def: def, korzen: new T.Group(), zestawy: {}, kroki: [], krok: 0, pokazany: 0, odwiedzone: {}, aktywne: [], z: {}, doKamery: [], zdKrokow: [],
      budowy: { naWejsciu: 0, zWyprzedzeniem: 0, doKompilacji: false, budowaMs: 0, kompilacjaMs: 0 } };
    p.korzen.name = 'zjawisko:' + def.id;
    g.scena.add(p.korzen);
    p.ctx = {
      THREE: T, L: L, scena: p.korzen, kamera: g.kamera,
      kolor: function (n) { return new T.Color(token(n)); },
      dane: daneZjawisk[def.id] || {},          // pliki z pola `dane` definicji (pobrane w `zaladuj`)
      generator: generator,
      ograniczonyRuch: ograniczonyRuch,
      rozmiar: function () { return { w: kadr.w, h: kadr.h, dpr: g.renderer.getPixelRatio() }; },
      zestaw: function (nazwa) { return zestaw(p, nazwa); },
      // obiekt zawsze zwrócony do kamery (zegar, tabliczka, szyba): widok robi lookAt co klatkę po animacji kroku
      doKamery: function (o) { p.doKamery.push(o); return o; },
      przyrzad: ustawSlupki,
      // zegar zjawiska [ms od epoki]: poza smoke Date.now(); w smoke `&data=RRRR-MM-DD` → południe UTC tego dnia, bez daty
      // stałe 2026-12-19 12:00 UTC (kadr deterministyczny)
      teraz: teraz
    };
    przebiegi[def.id] = p;
    return p;
  }
  // Zwolnienie zasobów GPU przebiegu (geometrie, materiały, tekstury) i usunięcie go ze sceny. Wołane przy powrocie
  // do Układu i przy przejściu na inne zjawisko; powrót z listy do TEGO SAMEGO zjawiska dalej korzysta z pamięci.
  // Geometrii sprite'ów nie zwalniamy: w Three r128 wszystkie Sprite dzielą jedną geometrię (też te w solar.js).
  function zwolnijPrzebieg(p) {
    var mats = [];
    p.korzen.traverse(function (o) {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      if (o.material) mats = mats.concat(o.material);
    });
    mats.forEach(function (m) {
      for (var klucz in m) { var v = m[klucz]; if (v && v.isTexture) v.dispose(); }
      if (m.uniforms) for (var u in m.uniforms) { var w = m.uniforms[u] && m.uniforms[u].value; if (w && w.isTexture) w.dispose(); }
      m.dispose();
    });
    if (gl) gl.scena.remove(p.korzen);
    delete przebiegi[p.def.id];
    if (biez === p) { biez = null; el.kropki.replaceChildren(); czyscEtykiety(); }
  }
  function zwolnijWszystkie(oprocz) {
    Object.keys(przebiegi).forEach(function (id) { if (przebiegi[id] !== oprocz) zwolnijPrzebieg(przebiegi[id]); });
  }
  function zestaw(p, nazwa) {
    if (p.zestawy[nazwa]) return p.zestawy[nazwa];
    var buduj = p.def.zestawy && p.def.zestawy[nazwa];
    if (typeof buduj !== 'function') throw new Error('Zjawiska: nieznany zestaw „' + nazwa + '”');
    var z = buduj(p.ctx) || {};
    if (z.grupa) { z.grupa.visible = false; p.korzen.add(z.grupa); }
    p.zestawy[nazwa] = z;
    return z;
  }

  /* ---------- etykiety 2D ---------- */
  function czyscEtykiety() { el.etykiety.replaceChildren(); etAkt = []; }
  function dodajEtykiete(e) {
    var d = document.createElement('div');
    d.className = 'zj-et' + (e.klasa ? ' ' + e.klasa : '');
    var tekstFn = typeof e.tekst === 'function' ? e.tekst : null;
    if (!tekstFn) d.textContent = e.tekst;
    el.etykiety.appendChild(d);
    var T = window.THREE;
    var zrodlo = Array.isArray(e.poz) ? new T.Vector3(e.poz[0], e.poz[1], e.poz[2]) : (e.poz || e.cel);
    etAkt.push({ el: d, zrodlo: zrodlo, kotwica: e.kotwica || 'gora', dx: e.dx || 0, dy: e.dy || 0, tekstFn: tekstFn, ostatni: null, szer: 0, wys: 0, r: { x: 0, y: 0, w: 0, h: 0 } });
  }
  var KOTWICE = { gora: [-50, -100, 0, -6], dol: [-50, 0, 0, 6], lewo: [-100, -50, -8, 0], prawo: [0, -50, 8, 0], srodek: [-50, -50, 0, 0] };
  function widocznyWGore(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  function rzutujEtykiety(t, krycie) {
    if (krycie == null) krycie = 1;
    var w = kadr.w, h = kadr.h, k = gl.kamera, prost = [], i, e;
    for (i = 0; i < etAkt.length; i++) {
      e = etAkt[i]; var z = e.zrodlo; prost.push(null);
      if (!z) continue;
      if (z.isObject3D) { if (!widocznyWGore(z)) continue; z.getWorldPosition(wek); } else wek.copy(z);
      wek.project(k);
      if (wek.z > 1 || wek.z < -1) continue;
      var x = (wek.x * 0.5 + 0.5) * w, y = (-wek.y * 0.5 + 0.5) * h, a = KOTWICE[e.kotwica] || KOTWICE.gora;
      if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
      if (e.tekstFn) { var s = e.tekstFn(t); if (s !== e.ostatni) { e.el.textContent = s; e.ostatni = s; e.szer = 0; } }
      if (!e.szer) { e.szer = e.el.offsetWidth; e.wys = e.el.offsetHeight; }      // pomiar raz na etykietę / zmianę tekstu
      var lx = x + a[2] + e.dx + a[0] / 100 * e.szer, ly = y + a[3] + e.dy + a[1] / 100 * e.wys;
      if (lx > w - e.szer - 4) lx = w - e.szer - 4;
      if (lx < 4) lx = 4;
      if (ly > h - e.wys - 2) ly = h - e.wys - 2;
      if (ly < 2) ly = 2;
      e.r.x = lx; e.r.y = ly; e.r.w = e.szer; e.r.h = e.wys; prost[i] = e.r;
    }
    var ulozone = L.rozsunEtykiety(prost, { w: w, h: h, przeszkody: przeszkodyEtykiet() });   // etykiety nie nachodzą na siebie ani na małą nawigację
    for (i = 0; i < etAkt.length; i++) {
      e = etAkt[i];
      if (!ulozone[i]) { e.el.style.opacity = 0; continue; }
      e.el.style.opacity = krycie;
      e.el.style.transform = 'translate(' + ulozone[i].x.toFixed(1) + 'px,' + ulozone[i].y.toFixed(1) + 'px)';
    }
  }

  // Mała nawigacja (wąski kadr, zj-nav-mala) leży na kadrze: dopóki jest widoczna, etykiety ją omijają (prostokąt
  // w układzie kadru). Na szerokim kadrze bez zmian — nawigacja zajmuje tam róg, a UI w seansie się chowa.
  function przeszkodyEtykiet() {
    var k = el.korzen.classList;
    if (!k.contains('zj-nav-mala') || k.contains('zj-cisza') || k.contains('zj-pelny') || !(film || k.contains('zj-nav-w-kadrze'))) return null;
    var n = el.dalej.parentNode, r = n.getBoundingClientRect(), s = el.canvas.getBoundingClientRect();
    if (!(r.width > 0)) return null;
    return [{ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }];
  }

  /* ---------- przyrząd: słupki względem zera (bez liczb — wielkości umowne) ---------- */
  function zbudujPrzyrzad(p) {
    slupki = null;
    el.przyrzad.replaceChildren();
    if (!p) { el.przyrzad.hidden = true; return; }
    el.przyrzad.hidden = false;
    var min = p.zakres ? p.zakres[0] : 0, max = p.zakres ? p.zakres[1] : 1;
    var zero = (0 - min) / (max - min) * 100;
    var t = document.createElement('p'); t.className = 'zj-pt'; t.textContent = p.tytul; el.przyrzad.appendChild(t);
    var paski = [];
    p.wiersze.forEach(function (w) {
      var d = document.createElement('div'); d.className = 'zj-wiersz';
      var n = document.createElement('div'); n.className = 'zj-we'; n.textContent = w.etykieta;
      var tor = document.createElement('div'); tor.className = 'zj-tor';
      var pasek = document.createElement('i'); pasek.style.background = token(w.kolor || 'atrament');
      var kreska = document.createElement('u'); kreska.style.left = zero + '%';
      tor.appendChild(pasek); tor.appendChild(kreska); d.appendChild(n); d.appendChild(tor); el.przyrzad.appendChild(d);
      paski.push(pasek);
    });
    if (p.zero) {
      var z = document.createElement('div'); z.className = 'zj-zero';
      var s = document.createElement('span'); s.style.left = zero + '%'; s.textContent = p.zero; z.appendChild(s); el.przyrzad.appendChild(z);
    }
    slupki = { min: min, max: max, zero: zero, paski: paski };
  }
  function ustawSlupki(wartosci) {
    if (!slupki) return;
    for (var i = 0; i < slupki.paski.length; i++) {
      var v = wartosci[i]; if (typeof v !== 'number' || !isFinite(v)) v = 0;
      v = Math.max(slupki.min, Math.min(slupki.max, v));
      var p = (v - slupki.min) / (slupki.max - slupki.min) * 100;
      var a = Math.min(p, slupki.zero), b = Math.max(p, slupki.zero);
      slupki.paski[i].style.left = a.toFixed(2) + '%';
      slupki.paski[i].style.width = (b - a).toFixed(2) + '%';
    }
  }

  /* ---------- napisy: zdanie po zdaniu w dolnym pasie; ramki uczciwości jako wersy z etykietą ---------- */
  function ustawTrybNapisow() {
    napisy.caly = smoke || kadr.tryb === 'pelny';
    el.napisy.classList.toggle('caly', napisy.caly);
  }
  // `lista` (film): gotowe wersy z osi czasu {tekst, ramka, start, koniec} — czasy bezwzględne filmu.
  function zbudujNapisy(k, lista) {
    var wersy;
    if (lista) {
      var pierwszy = true;
      wersy = lista.map(function (w) {
        if (!w.ramka) return { tekst: w.tekst };
        var o = { tekst: w.tekst, ramka: k.ramka, pierwszy: pierwszy }; pierwszy = false; return o;
      });
    } else {
      wersy = L.podzielNaZdania(k.narracja).map(function (z) { return { tekst: z }; });
      if (k.ramka) {
        var r = L.podzielNaZdania([k.ramka.tekst || '']);
        if (!smoke) r = r.concat(k.ramka.punkty || []);          // ?smoke: długie punkty ramki zostają w panelu „Tekst”
        r.forEach(function (z, i) { wersy.push({ tekst: z, ramka: k.ramka, pierwszy: i === 0 }); });
      }
    }
    el.napisy.replaceChildren();
    napisy.el = wersy.map(function (w) {
      var p = document.createElement('p');
      if (w.ramka) {
        p.className = 'ramka ' + w.ramka.typ + (w.pierwszy ? ' pierwszy-ramki' : '');
        var et = document.createElement('span'); et.className = 'zj-net'; et.textContent = w.ramka.etykieta; p.appendChild(et);
      }
      p.appendChild(document.createTextNode(w.tekst + ' '));
      el.napisy.appendChild(p);
      return p;
    });
    napisy.h = lista ? lista.map(function (w) { return { start: w.start, koniec: w.koniec, gasnie: w.gasnie }; }) : L.harmonogramNapisow(wersy.map(function (w) { return w.tekst; }));
    napisy.idx = -1;
    el.napisy.scrollTop = 0;
  }
  function pokazNapis(t) {
    var i = (napisy.h.length && t < napisy.h[0].start) ? -1 : L.indeksNapisu(napisy.h, t);   // film: przed pierwszym wersem (przejście) — pusto
    if (i === napisy.idx) return;
    if (napisy.idx >= 0 && napisy.el[napisy.idx]) napisy.el[napisy.idx].classList.remove('on');
    napisy.idx = i;
    if (i >= 0 && !smoke) {
      napisy.el[i].classList.add('on');
      if (napisy.caly && i > 0 && napisy.el[i].scrollIntoView) napisy.el[i].scrollIntoView({ block: 'nearest' });
    }
  }

  /* ---------- plansza, panel „Tekst”, kropki ---------- */
  function akapit(rodzic, tekst) { var p = document.createElement('p'); p.textContent = tekst; rodzic.appendChild(p); return p; }
  function wypelnijUI(p, n) {
    var k = p.def.kroki[n - 1], m = p.def.kroki.length;
    el.nazwa.textContent = p.def.tytul;
    el.czesc.textContent = k.czesc || ''; el.tytul.textContent = k.tytul;
    el.pCzesc.textContent = k.czesc || ''; el.pTytul.textContent = n + '. ' + k.tytul;
    el.plansza.classList.remove('wejscie'); void el.plansza.offsetWidth; el.plansza.classList.add('wejscie');
    el.narracja.replaceChildren();
    k.narracja.forEach(function (a) { akapit(el.narracja, a); });
    el.ramka.replaceChildren();
    if (k.ramka) {
      el.ramka.hidden = false;
      el.ramka.className = 'zj-ramka ' + k.ramka.typ;
      var et = document.createElement('span'); et.className = 'zj-ret'; et.textContent = k.ramka.etykieta; el.ramka.appendChild(et);
      if (k.ramka.tekst) akapit(el.ramka, k.ramka.tekst);
      if (k.ramka.punkty) { var ul = document.createElement('ul'); k.ramka.punkty.forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ul.appendChild(li); }); el.ramka.appendChild(ul); }
    } else el.ramka.hidden = true;
    el.pPodpis.textContent = k.podpis;
    el.przypisy.textContent = (k.przypisy && k.przypisy.length) ? 'Źródła tego kroku: ' + k.przypisy.map(function (x) { return '[' + x + ']'; }).join(' ') : '';
    var slowo = document.createElement('span'); slowo.className = 'zj-licznik-slowo'; slowo.textContent = 'Krok ';
    el.licznik.replaceChildren(slowo, document.createTextNode(n + ' / ' + m));
    el.wstecz.disabled = n <= 1; el.dalej.disabled = n >= m;
    var kr = el.kropki.children;
    for (var i = 0; i < kr.length; i++) {
      kr[i].classList.toggle('on', i === n - 1);
      kr[i].classList.toggle('byl', !!p.odwiedzone[i + 1] && i !== n - 1);
      if (i === n - 1) kr[i].setAttribute('aria-current', 'step'); else kr[i].removeAttribute('aria-current');
    }
    el.tresc.scrollTop = 0;
  }
  function wypelnijPodpis(k) {      // „Ryc. N” wyróżnione jak w artykule
    el.podpis.replaceChildren();
    var ryc = /^(Ryc\.\s*\d+)\.?\s*(.*)$/.exec(k.podpis);
    if (ryc) { var b = document.createElement('b'); b.textContent = ryc[1]; el.podpis.appendChild(b); el.podpis.appendChild(document.createTextNode(ryc[2])); }
    else el.podpis.textContent = k.podpis;
  }
  function zbudujStalePanelu(p) {
    el.kropki.replaceChildren();
    p.def.kroki.forEach(function (k, i) {
      var b = document.createElement('button'); b.type = 'button';
      b.title = (i + 1) + '. ' + k.tytul; b.setAttribute('aria-label', 'Krok ' + (i + 1) + ': ' + k.tytul);
      b.addEventListener('click', function () { idz({ idz: i + 1 }); });
      el.kropki.appendChild(b);
    });
    el.zrodlaLista.replaceChildren();
    (p.def.zrodla || []).forEach(function (z) {
      var li = document.createElement('li');
      li.appendChild(document.createTextNode(z.opis));
      (z.linki || []).forEach(function (l) {
        if (!/^https:\/\//.test(l.url)) return;
        li.appendChild(document.createTextNode(' '));
        var a = document.createElement('a'); a.href = l.url; a.textContent = l.tekst; a.target = '_blank'; a.rel = 'noopener';
        li.appendChild(a);
      });
      el.zrodlaLista.appendChild(li);
    });
    el.pochodzenie.textContent = p.def.pochodzenie || '';
    el.zrodla.open = false;
  }
  function ustawPanel(otwarty) {
    el.panel.hidden = !otwarty;
    el.tekstBtn.setAttribute('aria-expanded', String(!!otwarty));
    obudzUI();
  }

  /* ---------- kamera ---------- */
  function stanKamery() {
    var k = gl.kamera, t = gl.sterowanie.target;
    return { poz: k.position.toArray(), cel: t.toArray(), fov: stanKamery.fov || k.fov, komp: (stanKamery.komp || [0, 0]).slice(), przechyl: stanKamery.przechyl || 0 };
  }
  function mieszajStan(a, b, e) {
    return { poz: L.mieszaj3(a.poz, b.poz, e), cel: L.mieszaj3(a.cel, b.cel, e), fov: a.fov + (b.fov - a.fov) * e,
      komp: [a.komp[0] + (b.komp[0] - a.komp[0]) * e, a.komp[1] + (b.komp[1] - a.komp[1]) * e], przechyl: a.przechyl + (b.przechyl - a.przechyl) * e };
  }
  function ustawKamere(s, zOddechem) {
    var k = gl.kamera, w = kadr.w, h = kadr.h;
    k.position.fromArray(s.poz);
    if (zOddechem) {
      var d = Math.sqrt(Math.pow(s.poz[0] - s.cel[0], 2) + Math.pow(s.poz[1] - s.cel[1], 2) + Math.pow(s.poz[2] - s.cel[2], 2));
      var o = L.oddech(tReal, 0.0035 * d);
      k.position.x += o[0]; k.position.y += o[1]; k.position.z += o[2];
    }
    k.up.set(0, 1, 0);
    wek2.fromArray(s.cel); k.lookAt(wek2);
    if (s.przechyl) k.rotateZ(s.przechyl * Math.PI / 180);
    gl.sterowanie.target.copy(wek2);
    k.fov = L.fovDlaProporcji(s.fov, w / h);
    // kompozycja: cel ląduje w punkcie (komp) kadru — przesunięcie okna rzutu, bez zmiany perspektywy
    var skala = kadr.tryb === 'pelny' ? 0.35 : 1;
    k.setViewOffset(w, h, -s.komp[0] * skala * w / 2, s.komp[1] * skala * h / 2, w, h);   // woła updateProjectionMatrix
    stanKamery.fov = s.fov; stanKamery.komp = s.komp; stanKamery.przechyl = s.przechyl;
  }
  function ustawRezyserie(wl) {
    if (wl === rezyseria) return;
    rezyseria = wl;
    el.wskazowka.hidden = wl || smoke;
    if (wl) { zrodloDojazdu = stanKamery(); tDojazd = 0; }      // powrót do ujęcia płynnym dojazdem z bieżącego widoku
    else { gl.kamera.up.set(0, 1, 0); }
  }

  /* ---------- kroki ---------- */
  // Zawartość 3D + etykiety + napisy kroku n. `plynnie` = dojazd kamery z bieżącego stanu; inaczej cięcie.
  // Zawartość 3D kroku n w scenie (widoczność zestawów i grupy kroku + ich ustawienia). `tylkoGwiazdy` = sam zestaw
  // `gwiazdy` (środek mostu gwiezdnego), także gdy krok go nie ma (łąka). Film w przejściu przełącza zawartość między
  // dwoma renderami jednej klatki, dlatego to osobna, tania funkcja; zapamiętuje, co jest zastosowane.
  function pokazZawartosc(p, n, tylkoGwiazdy) {
    var k = p.def.kroki[n - 1], i = n - 1, nazwa;
    for (nazwa in p.zestawy) if (p.zestawy[nazwa].grupa) p.zestawy[nazwa].grupa.visible = false;
    for (var j = 0; j < p.kroki.length; j++) if (p.kroki[j] && p.kroki[j].grupa) p.kroki[j].grupa.visible = false;
    p.aktywne = [];
    if (!tylkoGwiazdy && zbudujKrok(p, i)) p.budowy.naWejsciu++;   // zestawy i scena kroku — licznik obejmuje oba
    var z = {}, nazwy = tylkoGwiazdy ? ((p.def.zestawy && p.def.zestawy.gwiazdy) ? ['gwiazdy'] : []) : (k.zestawy || []);
    nazwy.forEach(function (nz) {
      var zz = zestaw(p, nz);
      if (zz.grupa) zz.grupa.visible = true;
      if (zz.ustaw) zz.ustaw({});            // powrót do ustawień domyślnych (krok nadpisuje je w `ustaw`)
      z[nz] = zz; p.aktywne.push(zz);
    });
    if (!tylkoGwiazdy && p.kroki[i] && p.kroki[i].grupa) p.kroki[i].grupa.visible = true;
    // własne światło sceny (zestaw albo scena kroku) gasi światła silnika na czas tej zawartości
    var wlasne = p.aktywne.some(function (zz) { return zz.wlasneSwiatlo === true; }) || (!tylkoGwiazdy && !!p.kroki[i] && p.kroki[i].wlasneSwiatlo === true);
    gl.swiatla.visible = !wlasne;
    p.z = z;
    if (!tylkoGwiazdy && k.ustaw) k.ustaw(p.ctx, z, p.kroki[i]);
    p.zastosowany = n; p.zastosowaneGwiazdy = !!tylkoGwiazdy;
  }
  // Scena kroku i (zestawy + wynik `zbuduj`) w grafie, ukryta; true = coś zbudowano teraz.
  function zbudujKrok(p, i) {
    var k = p.def.kroki[i], nowe = false;
    (k.zestawy || []).forEach(function (nz) { if (!p.zestawy[nz]) { zestaw(p, nz); nowe = true; } });
    if (k.zbuduj && !p.kroki[i]) {
      var w = k.zbuduj(p.ctx) || {};
      if (w.grupa) { w.grupa.visible = false; p.korzen.add(w.grupa); }
      p.kroki[i] = w; nowe = true;
    }
    return nowe;
  }
  // Budowa z wyprzedzeniem (spec filmu §7): krok i+1 powstaje przy ~30% kroku i, a w NASTĘPNEJ klatce kompilują się
  // shadery (renderer.compile obejmuje też ukryte obiekty) — praca dzielona na dwie klatki, a zmiana zawartości nie czeka
  // ani na budowę, ani na kompilację. `zbudujKrok` jest idempotentne, więc to samo wołanie co klatkę jest tanie.
  var WYPRZEDZENIE_BUDOWY = 0.3;
  function przygotujNastepny(p, i, postep) {
    var b = p.budowy, t0;
    if (b.doKompilacji) { t0 = performance.now(); gl.renderer.compile(gl.scena, gl.kamera); b.doKompilacji = false; b.kompilacjaMs = performance.now() - t0; return; }
    if (postep < WYPRZEDZENIE_BUDOWY || i + 1 >= p.def.kroki.length) return;
    t0 = performance.now();
    if (zbudujKrok(p, i + 1)) { b.zWyprzedzeniem++; b.doKompilacji = true; b.budowaMs = performance.now() - t0; }
  }
  function wejdzWScene(n, plynnie) {
    var p = biez, k = p.def.kroki[n - 1], i = n - 1;
    pokazZawartosc(p, n, false);

    czyscEtykiety();
    (k.etykiety || []).forEach(dodajEtykiete);
    if (p.kroki[i] && p.kroki[i].etykiety) p.kroki[i].etykiety.forEach(dodajEtykiete);
    zbudujPrzyrzad(k.przyrzad || null);
    wypelnijPodpis(k);
    zbudujNapisy(k);

    zrodloDojazdu = (plynnie && p.pokazany) ? stanKamery() : null;
    p.pokazany = n;
    tKrok = 0; tNapisy = 0; tDojazd = 0;
    rezyseria = true; el.wskazowka.hidden = true;
    if (smoke) gotowosc = { id: p.def.id, krok: n, m: p.def.kroki.length };
  }
  // Stan + UI natychmiast (krok, hash, plansza, kropki); obraz płynnie albo przez czerń.
  // Bieżący krok: stan, plansza/panel/kropki i hash — wspólne dla kroków i filmu.
  function ustawKrok(p, n) {
    p.krok = n; p.odwiedzone[n] = true;
    wypelnijUI(p, n);
    try { history.replaceState(null, '', location.pathname + location.search + L.budujHash(p.def.id, n)); } catch (_) { /* file:// */ }
    ustawDron();
  }
  function pokazKrok(n, bezPrzejscia) {
    var p = biez;
    n = L.ograniczKrok(n, p.def.kroki.length);
    var k = p.def.kroki[n - 1];
    ustawKrok(p, n);
    if (ciecie) { clearTimeout(ciecie.zegar); ciecie = null; }
    var poprz = p.pokazany ? p.def.kroki[p.pokazany - 1] : null;
    var przezCzern = !bezPrzejscia && !smoke && poprz && L.czyCiecie(poprz.scena, k.scena);
    if (przezCzern) {
      el.czern.classList.add('on');
      ciecie = { n: n, zegar: setTimeout(function () { ciecie = null; wejdzWScene(n, false); el.czern.classList.remove('on'); }, ograniczonyRuch() ? 30 : L.KINO.CZERN * 1000) };
    } else {
      el.czern.classList.remove('on');
      wejdzWScene(n, !bezPrzejscia && !smoke);
    }
  }
  function idz(akcja) {
    if (tryb !== 'prezentacja' || !biez) return;
    if (film) { przewinFilm(L.celPrzewiniecia(film.os, film.t, akcja)); if (!rezyseria) ustawRezyserie(true); return; }
    var n = L.przejscie(biez.krok, akcja, biez.def.kroki.length);
    if (n !== biez.krok) pokazKrok(n, false);
    else if (!rezyseria) ustawRezyserie(true);
  }

  /* ---------- seans, pełny ekran, dźwięk ---------- */
  // Seans = film zjawiska (spec 2026-11-19-zjawiska-film-design): jeden zegar filmu napędza zawartość kroków, kamerę
  // (logika.pozaFilmu), czerń i napisy — deterministycznie, więc pauza i przewijanie nie rozjeżdżają obrazu.
  // `t0` = chwila startu [s]; bez niej film zaczyna od bieżącego kroku (na ostatnim — od początku).
  // `bezPowrotu` = wyjście z widoku (nie wracaj do ujęcia kroku). `zCzerni` = naturalny koniec filmu z zakończeniem:
  // obraz stoi w czerni (krycie 1 z osi), krok wraca CIĘCIEM pod czernią i dopiero potem czerń gaśnie (KINO.CZERN + CSS).
  function ustawSeans(wl, t0, bezPowrotu, zCzerni) {
    wl = !!wl && !!biez;
    if (!wl && czekaStart) { czekaStart = null; kartaCzeka(false); uzgodnijDzwiek(); }   // start czekający odwołany: jego silnik też
    else if (wl && czekaStart) return;          // start już czeka na czasy.json lektora (drugi klik nie startuje drugiego)
    else if (wl && czekajNaLektora(t0, bezPowrotu)) return;
    el.seans.setAttribute('aria-pressed', String(wl));
    el.seans.setAttribute('data-ikona', wl ? 'pauza' : 'gra');
    el.postep.hidden = !wl;
    el.korzen.classList.toggle('zj-film', wl);
    if (el.start) el.start.hidden = true;
    if (wl && document.activeElement && document.activeElement.tagName === 'BUTTON') el.korzen.focus({ preventScroll: true });   // spacja ma pauzować, nie klikać
    if (wl) {
      var nagrania = lektor && lektor.id === biez.def.id ? lektor.wynik || null : null;   // bez źródła: null (oś z tekstu)
      var os = L.osCzasuFilmu(smoke && q && q.przejscie ? L.zPrzejsciami(biez.def, q.przejscie) : biez.def, { dlugosc: 'skrot', czasy: nagrania ? nagrania.czasy : null });   // hak smoke: &przejscie=<typ>
      var t = typeof t0 === 'number' ? t0 : (biez.krok >= biez.def.kroki.length ? 0 : L.celPrzewiniecia(os, os.kroki[biez.krok - 1].start, { idz: biez.krok }));
      if (ciecie) { clearTimeout(ciecie.zegar); ciecie = null; }
      el.czern.classList.remove('on');
      film = L.zegarFilmu(os.calosc); film.os = os; film.nagrania = os.lektor ? nagrania : null;
      zbudujZnacznikiRozdzialow();
      if (!rezyseria) ustawRezyserie(true);
      zrodloDojazdu = null;
      przewinFilm(t, true);
      uzgodnijDzwiek();
      obudzUI();                                  // seans: UI zniknie po 3 s bezruchu (także bez myszy)
    } else if (film) {
      var zCz = !!zCzerni && !bezPowrotu && !!biez && !!biez.pokazany;
      film = null;
      napisCzerni(null);
      uzgodnijDzwiek();
      if (zCz) el.czern.classList.add('on');      // czerń zostaje (klasa) po zdjęciu krycia z osi
      el.czern.style.opacity = '';
      if (post) post.zwolnijDrugi();
      el.postep.replaceChildren(document.createElement('i'));
      if (zCz) {                                  // zakończenie: krok pod czernią cięciem, potem czerń gaśnie
        wejdzWScene(biez.krok, false);
        ciecie = { n: biez.krok, zegar: setTimeout(function () { ciecie = null; el.czern.classList.remove('on'); }, ograniczonyRuch() ? 30 : L.KINO.CZERN * 1000) };
      } else if (!bezPowrotu && biez && biez.pokazany) wejdzWScene(biez.krok, true);   // z powrotem w krokach: płynny dojazd do ujęcia kroku
      obudzUI();                                  // kroki: UI wraca (bez myszy zostaje widoczne)
    }
  }
  // Ustaw zegar filmu; zawartość kroku przełącza się od razu (klatka dociągnie kamerę i czerń z osi czasu).
  function przewinFilm(t, wymus) {
    if (!film || !biez) return;
    film.przewin(t);
    if (silnik) silnik.przewin();               // zaplanowane akcenty dotyczą starego miejsca filmu
    planDo = film.t;
    L.resetCiaglosci();                         // skok w czasie: glob/pierścień/słońce od razu w stanie celu, bez dokręcania
    var n = L.lokalizujFilm(film.os, film.t).krok;
    if (odtw) { kotwiczLektor(); odtwKrok = -1; odtw.przygotuj(idsLektora(n - 1)); }   // stare źródła stop, plan od nowego miejsca
    if (wymus || biez.pokazany !== n) krokFilmu(n);
  }
  function krokFilmu(n) {
    ustawKrok(biez, n);
    wejdzWScene(n, false);
    zbudujNapisy(biez.def.kroki[n - 1], film.os.kroki[n - 1].wersy);
  }
  // Napis na czerni przejścia: „głowa · tytuł” rozdziału jako dwie linie (głowa drobna), inny napis wprost.
  var napisCzerniTeraz = null;
  function napisCzerni(n) {
    n = n || '';
    if (n === napisCzerniTeraz) return;
    napisCzerniTeraz = n;
    var c = L.czescNapisu(n), m = document.createElement('small');
    m.textContent = c.glowa;
    el.czernNapis.replaceChildren();
    if (c.glowa) el.czernNapis.appendChild(m);
    el.czernNapis.appendChild(document.createTextNode(c.tytul));
  }
  function zbudujZnacznikiRozdzialow() {
    var bar = document.createElement('i');
    el.postep.replaceChildren(bar);
    L.rozdzialyFilmu(biez.def, film.os).forEach(function (r) {
      if (!r.ulamek) return;
      var b = document.createElement('b'); b.style.left = (r.ulamek * 100).toFixed(2) + '%';
      b.setAttribute('aria-hidden', 'true');
      el.postep.appendChild(b);
    });
  }
  function pauzaSeansu() {
    film.pauzuj(!film.pauza);
    if (silnik) silnik.wstrzymaj(film.pauza);   // pauza = ctx.suspend(); zegar przestawia kotwice mistrza
    if (odtw && !film.pauza) kotwiczLektor();   // wznowienie: wers od miejsca filmu, bez źródeł sprzed pauzy
    el.seans.setAttribute('data-ikona', film.pauza ? 'gra' : 'pauza');
  }
  function pelnyEkran() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.korzen.requestFullscreen) el.korzen.requestFullscreen();
    } catch (_) { /* brak wsparcia — bez pełnego ekranu */ }
  }
  // Przycisk dźwięku: w filmie gra silnik filmu (dzwiek.js, zegar filmu idzie za jego currentTime), w krokach dron.
  function ustawDzwiek(wl) {
    if (!(window.AudioContext || window.webkitAudioContext)) { el.dzwiek.disabled = true; return; }
    dzwiekWl = !!wl;
    el.dzwiek.setAttribute('aria-pressed', String(dzwiekWl));
    uzgodnijDzwiek();
  }
  // Start czekający na czasy.json (czekaStart) też ma silnik: AudioContext powstaje w obsłudze kliknięcia (Safari/iOS
  // nie wznawia kontekstu utworzonego poza gestem), a film go podejmuje, gdy powstanie; dron w tym czasie milczy.
  function uzgodnijDzwiek() {
    var wFilmie = dzwiekWl && (!!film || !!czekaStart) && !smoke;
    if (wFilmie && !silnik && window.ZjawiskaDzwiek) {
      silnik = window.ZjawiskaDzwiek.utworz();
      if (silnik) silnik.bezFilmu = true;
    }
    if (wFilmie && silnik && film && silnik.bezFilmu) {
      silnik.bezFilmu = false;
      planDo = film.t; miksT = -1;
      if (film.pauza) silnik.wstrzymaj(true);
    }
    if (wFilmie && silnik && film && !odtw && film.nagrania) utworzOdtwarzacz();
    if (!wFilmie && silnik) { zwolnijOdtwarzacz(); silnik.zamknij(); silnik = null; if (film) film.ustawMistrza(null); }
    ustawDronWl(dzwiekWl && !film && !czekaStart);
  }

  /* ---------- lektor filmu: źródło, czasy.json, odtwarzacz (geologia/lektor.js na AudioContext silnika) ---------- */
  var SKRYPT_LEKTORA = 'geologia/lektor.js';   // ten sam adres co w PLIKI zakładki Geologia (geologia/ladowanie.js)
  var TERMIN_LEKTORA = 4000;                   // [ms] jeden termin na skrypt odtwarzacza i obie próby czasy.json
  var UDZIAL_PIERWSZEJ = 0.625;                // pierwsza próba czasy.json: 5/8 czasu, który został (ponowienie: reszta)
  var skryptLektora = null;
  function zrodloLektora(def) { return L.zrodloLektora({ id: def.id, deklaracja: def.lektor, lektor: hakLektora, host: location.hostname }); }
  // geologia/lektor.js: gotowy GeologiaLektor, znacznik wstawiony już przez Geologię (czekamy na jego `load`) albo
  // jeden nowy — widok zjawisk nie dokłada drugiego znacznika; `limit_ms` = czas, który został z TERMIN_LEKTORA.
  // Wspólny termin: loader Geologii (geologia/ladowanie.js) wstawia swój bez sprawdzania,
  // więc po filmie zjawiska z lektorem i wejściu w Geologię plik wykona się drugi raz — podmienia tylko
  // window.GeologiaLektor na równoważne API, a żywy odtwarzacz zjawiska jest domknięciem (0 błędów, zmierzone).
  function zaladujSkryptLektora(limit_ms) {
    if (window.GeologiaLektor && window.GeologiaLektor.utworz) return Promise.resolve(window.GeologiaLektor);
    if (skryptLektora) return skryptLektora;
    skryptLektora = new Promise(function (ok, zle) {
      var s = document.querySelector('script[src="' + SKRYPT_LEKTORA + '"]'), nowy = !s;
      if (nowy) { s = document.createElement('script'); s.src = SKRYPT_LEKTORA; }
      var zeg = setTimeout(function () { zle(new Error(SKRYPT_LEKTORA + ': brak odpowiedzi')); }, limit_ms);
      s.addEventListener('load', function () { clearTimeout(zeg); if (window.GeologiaLektor) ok(window.GeologiaLektor); else zle(new Error(SKRYPT_LEKTORA + ' nie wystawił GeologiaLektor')); });
      s.addEventListener('error', function () { clearTimeout(zeg); zle(new Error('nie udało się wczytać ' + SKRYPT_LEKTORA)); });
      if (nowy) document.head.appendChild(s);
    });
    skryptLektora.then(null, function () { skryptLektora = null; });   // następne otwarcie próbuje od nowa
    return skryptLektora;
  }
  // czasy.json zjawiska — raz na otwarcie zjawiska (wołane przy wejściu w zjawisko i przy starcie filmu); bez źródła null.
  // Obietnica zawsze się spełnia: wynik { baza, czasyJson, czasy } albo null (film bez lektora, jedno ostrzeżenie).
  function daneLektora(def) {
    var zr = zrodloLektora(def);
    if (!zr) return null;
    if (lektor && lektor.id === def.id) return lektor.obietnica;
    var d = lektor = { id: def.id, baza: zr.baza, wynik: undefined }, termin = performance.now() + TERMIN_LEKTORA;
    d.obietnica = zaladujSkryptLektora(TERMIN_LEKTORA).then(function (GL) {
      var zostalo = termin - performance.now();
      if (!(zostalo > 1)) { var e = new Error('czasy.json: brak czasu po wczytaniu odtwarzacza'); e.powod = 'siec'; throw e; }
      return GL.pobierzCzasy({ adres: zr.baza + 'czasy.json', limit_ms: zostalo * UDZIAL_PIERWSZEJ, limitPonowienia_ms: zostalo * (1 - UDZIAL_PIERWSZEJ) }).then(function (cz) {
        var wersy = L.wersyDoNagran(def), czasy = GL.aktualne(wersy, cz), stare = L.nieaktualneNagrania(wersy, cz, czasy);
        if (stare) console.warn('Zjawiska: lektor — nieaktualne nagrania ' + stare + ' wersów (idą w tempie tekstu, bez głosu)');
        return { baza: zr.baza, czasyJson: cz, czasy: czasy };
      });
    }).then(null, function (e) {
      console.warn('Zjawiska: lektor niedostępny (' + (e && e.powod ? e.powod + ': ' : '') + (e && e.message || e) + ')');
      return null;
    }).then(function (w) { d.wynik = w; return w; });
    return d.obietnica;
  }
  // Start filmu ze źródłem, zanim pobranie czasy.json się rozstrzygnęło: czekamy (true), potem ustawSeans od nowa —
  // chyba że w międzyczasie wyszliśmy ze zjawiska (czekaStart wyzerowany) albo film już jest. Na czas czekania karta
  // startu stoi z nieaktywnymi przyciskami i napisem „Wczytuję lektora…”; silnik dźwięku powstaje od razu (w geście).
  function czekajNaLektora(t0, bezPowrotu) {
    var dl = daneLektora(biez.def);
    if (!dl || lektor.wynik !== undefined) return false;
    var c = czekaStart = { p: biez };
    kartaCzeka(true);
    uzgodnijDzwiek();
    dl.then(function () {
      if (czekaStart !== c) return;
      czekaStart = null;
      kartaCzeka(false);
      if (tryb === 'prezentacja' && biez === c.p && !film) ustawSeans(true, t0, bezPowrotu);
      else uzgodnijDzwiek();
    });
    return true;
  }
  var napisKarty = null;
  function kartaCzeka(wl) {
    if (!el.start) return;
    var et = el.start.querySelector('.zj-start-et');
    if (et && napisKarty === null) napisKarty = et.textContent;
    var NAPIS_CZEKANIA = 'Wczytuję lektora…';
    if (et) et.textContent = wl ? NAPIS_CZEKANIA : napisKarty;
    el.startDzwiek.disabled = el.startCicho.disabled = !!wl;
    if (wl) { if (biez) el.startTytul.textContent = biez.def.tytul; el.start.hidden = false; }
    else el.start.hidden = true;
  }
  // id wersów kroku i z nagraniem aktualnym (przygotuj: dekodowanie z wyprzedzeniem)
  function idsLektora(i) {
    var k = film.os.kroki[i];
    return k ? L.wersyLektora({ kroki: [k] }, 0, film.nagrania.czasy).map(function (w) { return w.id; }) : [];
  }
  function utworzOdtwarzacz() {
    if (!window.GeologiaLektor || !silnik.wejscie) return;
    var n = film.nagrania;
    odtw = window.GeologiaLektor.utworz(L.adresyNagran(n.baza, n.czasyJson), n.czasyJson, silnik.ctx, { wyjscie: silnik.wejscie });
    odtwKotwice = 0;
    kotwiczLektor();
    odtwKrok = -1;
    odtw.przygotuj(idsLektora(L.lokalizujFilm(film.os, film.t).i));
  }
  function zwolnijOdtwarzacz() { if (odtw) { odtw.zwolnij(); odtw = null; } }
  // chwila filmu ↔ głos: odtwarzacz wiąże kotwicę z currentTime + WYPRZEDZENIE, zegar filmu z currentTime — stąd + WYPRZEDZENIE
  function kotwiczLektor() { odtwKotwice++; odtw.kotwicz(film.t + window.GeologiaLektor.WYPRZEDZENIE); }
  function roznicaLektora() { var z = odtw.zegar(); return z == null ? null : z - film.t; }
  // `roznica` z ostatniej klatki (ten sam film.t co w stan().film.t); przed pierwszą klatką filmu i po każdym
  // przewinięciu (film.t ≠ t klatki) do następnej klatki — na żywo
  function stanLektora() {
    var k = zegaryKlatki && film && zegaryKlatki.t === film.t ? zegaryKlatki : null;
    return { stan: odtw.stan(), grajace: odtw.grajace(), poziom: silnik.poziomLektora(), roznica: k ? k.roznica : roznicaLektora(), kotwice: odtwKotwice };
  }
  // co klatkę (z planujDzwiek): wersy bieżącego i następnego kroku z horyzontem 1 s; następny krok dekodowany przy 30%
  function planujLektor(lok) {
    var os = film.os, i = lok.i, kr = os.kroki[i];
    odtw.planuj(L.wersyLektora(os, i, film.nagrania.czasy), 1);
    if (odtwKrok !== i && i + 1 < os.kroki.length && film.t - kr.start >= WYPRZEDZENIE_BUDOWY * (kr.koniec - kr.start)) {
      odtwKrok = i;
      odtw.przygotuj(idsLektora(i + 1));
    }
  }
  // Dron (tryb kroków): dwa lekko rozstrojone oscylatory przez filtr dolnoprzepustowy; wysokość z numeru kroku.
  function ustawDronWl(wl) {
    if (wl && !dron) {
      var ctx = new (window.AudioContext || window.webkitAudioContext)(), wzm = ctx.createGain(), filtr = ctx.createBiquadFilter(), osc = [];
      filtr.type = 'lowpass'; filtr.frequency.value = 320; wzm.gain.value = 0;
      ['sine', 'triangle'].forEach(function (typ, i) { var o = ctx.createOscillator(); o.type = typ; o.detune.value = i ? 7 : -5; o.connect(filtr); o.start(); osc.push(o); });
      filtr.connect(wzm); wzm.connect(ctx.destination);
      dron = { ctx: ctx, osc: osc, wzm: wzm };
    }
    dronGra = !!wl && !!dron;
    if (!dron) return;
    if (wl && dron.ctx.state === 'suspended') dron.ctx.resume();
    dron.wzm.gain.setTargetAtTime(wl ? 0.07 : 0, dron.ctx.currentTime, 0.4);
    ustawDron();
  }
  function ustawDron() {
    if (!dron || !dzwiekWl || film || !biez) return;   // dron gra tylko w krokach z włączonym dźwiękiem
    var f = L.czestotliwoscDronu(biez.krok, biez.def.kroki.length);
    dron.osc.forEach(function (o, i) { o.frequency.setTargetAtTime(f * (i ? 1.5 : 1), dron.ctx.currentTime, 1.2); });
  }
  // Planista dźwięku filmu (co klatkę): zegar filmu idzie za currentTime, gdy kontekst biegnie (uśpiony przez
  // przeglądarkę — zegar klatek); cele miksera ~10 razy na sekundę; akcenty kroku zawartości z wyprzedzeniem PLAN.
  function planujDzwiek(p, lok) {
    var biegnie = silnik.ctx.state === 'running';
    if (!film.pauza && biegnie !== !!film.mistrz) {
      film.ustawMistrza(biegnie ? silnik : null);
      if (odtw) kotwiczLektor();                // nowa kotwica zegara filmu = nowa kotwica lektora (ten sam czas)
    }
    // zegar filmu przyciął skok mistrza (wątek główny stał > 1 s, film ruszył w ukrytej karcie) i sam się przekotwiczył —
    // lektor został na currentTime: chwila kontekstu, w której odtwarzacz ma film.t, ≠ teraz o > 0,1 s → nowa kotwica.
    // (ctxChwili, nie zegar(): zegar() przez WYPRZEDZENIE po kotwicy stoi na jej chwili — dałby pętlę kotwic.)
    if (odtw && film.mistrz && !film.pauza) {
      var cL = odtw.ctxChwili(film.t);
      if (cL != null && Math.abs(cL - silnik.teraz()) > 0.1) kotwiczLektor();
    }
    var t = film.t, teraz = silnik.teraz(), kr = film.os.kroki[lok.i], w = p.kroki[lok.i];
    if (teraz - miksT >= 0.1) {
      var m = L.mikserFilmu(p.def, film.os, t);
      if (w && w.ton) m.ton += w.ton(t, kr.start);                 // glissando sceny (np. Mołnija z promienia satelity)
      silnik.ustaw(m); miksT = teraz;
    }
    if (odtw) planujLektor(lok);
    var o = (film.pauza || !biegnie) ? null : L.oknoAkcentow(planDo, t);
    if (!o) return;
    var ak = w && w.akcenty ? w.akcenty(o.od, o.do, kr.zdarzenia, kr.start) : [];
    for (var j = 0; j < ak.length; j++) silnik.akcent(ak[j], teraz + (ak[j].t - t));
    planDo = o.do;
  }

  /* ---------- UI: znika po bezruchu ---------- */
  function obudzUI() {
    el.korzen.classList.remove('zj-cisza');
    if (ciszaZegar) clearTimeout(ciszaZegar);
    ciszaZegar = 0;
    // w krokach UI chowa się tylko po ruchu myszy; w seansie także po dotyku i klawiszu (recenzja kinowa r1, B2)
    if (smoke || tryb !== 'prezentacja' || kadr.tryb === 'pelny' || (!maMysz && !film) || !el.panel.hidden) return;
    ciszaZegar = setTimeout(function () {
      var a = document.activeElement;
      if (a && /^(BUTTON|A|SUMMARY)$/.test(a.tagName) && el.korzen.contains(a) && a.matches(':focus-visible')) return;   // fokus klawiatury na kontrolce: UI zostaje
      el.korzen.classList.add('zj-cisza');
    }, 3000);
  }

  /* ---------- pętla ---------- */
  function klatka() {
    if (!Z.aktywny || tryb !== 'prezentacja' || !biez) { raf = 0; return; }
    raf = requestAnimationFrame(klatka);
    var teraz = performance.now();
    var dtSur = (teraz - ostatnia) / 1000, dtR = Math.min(dtSur, 0.1); ostatnia = teraz;
    var p = biez, g = gl;
    if (!p.pokazany) return;
    var k = p.def.kroki[p.pokazany - 1], uj = k.ujecie, wolno = ograniczonyRuch();
    fps.n++;
    if (teraz - fps.t0 >= 1000) {
      fps.wart = fps.n * 1000 / (teraz - fps.t0); fps.n = 0; fps.t0 = teraz;
      // słaby sprzęt: po 3 s poniżej 28 kl./s wyłącz pass obrazu i zejdź do DPR 1 (płynność ważniejsza niż poświata)
      fps.slabe = (fps.wart < 28 && !smoke && !document.hidden) ? fps.slabe + 1 : 0;
      if (fps.slabe >= 3 && jakosc === 'pelna') { jakosc = 'oszczedna'; g.renderer.setPixelRatio(1); dopasuj(); }
    }

    // Opis klatki — jeden kształt dla kroków i filmu: krok zawartości, czasy, poza kamery i obraz (sceny, miks,
    // smuga, czerń). Kamera, animacja i render niżej czytają go bez pytania o tryb.
    var opis = film ? opisFilmu(p, dtR, dtSur, wolno) : opisKrokow(p, k, uj, dtR, wolno);
    tKrok = opis.tKrok; tGlob = opis.tGlob;
    if (rezyseria) ustawKamere(opis.poza, !smoke && !wolno); else g.sterowanie.update();
    Z.u = opis.u;
    if (film) { el.czern.style.opacity = String(opis.obraz.czern); napisCzerni(opis.napis); }
    rysuj(p, opis, wolno);
    if (film && silnik) planujDzwiek(p, opis.lok);
    // zegary tej klatki obok siebie (stan(): film.t, dzwiek.czas, film.lektor.roznica) — czytane razem, bez rozjazdu
    // o przerwę między klatką a odczytem (sondy porównują je z tolerancją jednej–dwóch klatek)
    if (film) zegaryKlatki = { t: film.t, audio: silnik ? silnik.teraz() : null, roznica: odtw ? roznicaLektora() : null };
    if (!smoke) przygotujNastepny(p, p.pokazany - 1, opis.tKrok / opis.czasKroku);
    obrazKlatki = opis.obraz;
    rzutujEtykiety(tKrok, opis.obraz.etykiety);

    if (!smoke) {
      pokazNapis(tNapisy);
      if (film) {
        el.postep.firstElementChild.style.width = (Math.min(1, film.t / film.os.calosc) * 100).toFixed(2) + '%';
        // koniec filmu: zostajemy na ostatnim kroku; z zakończeniem — z czerni, cięciem na ujęcie kroku
        if (film.t >= film.os.calosc) ustawSeans(false, null, false, !!film.os.zakonczenie);
      }
    }
    Z.klatki = (Z.klatki || 0) + 1;
    if (gotowosc && !czekaStart) { console.log('ZJAWISKA_READY ' + gotowosc.id + ' ' + gotowosc.krok + ' ' + gotowosc.m); gotowosc = null; }
  }
  // Kroki: czas kroku, ujęcie z dojazdem z poprzedniej kamery, jedna scena.
  function opisKrokow(p, k, uj, dtR, wolno) {
    var dt, u, tempo = smoke ? 1 : L.tempoRuchu(wolno);
    if (smoke) { tKrok = (typeof k.tPogl === 'number') ? k.tPogl : 5; tGlob = tKrok; dt = 0; u = smokeT == null ? 1 : smokeT; tNapisy = 0; }
    else {
      dt = dtR * tempo;
      tGlob += dt; tKrok += dt; tReal += dtR; tNapisy += dtR; tDojazd += dtR;
      u = L.postepUjecia(tKrok, uj.czas);
    }
    var poza = null;
    if (rezyseria) {
      poza = L.stanUjecia(uj, u, { bezDollyZoom: wolno });
      if (zrodloDojazdu && !smoke) {
        var e = L.wygladz(tDojazd / (L.KINO.DOJAZD * (wolno ? 1.6 : 1)));
        if (e >= 1) zrodloDojazdu = null; else poza = mieszajStan(zrodloDojazdu, poza, e);
      }
    }
    // zdarzenia kroku od wejścia (napisy biegną w czasie rzeczywistym, tKrok w tempie ruchu — stąd skala); w czasie
    // zestawów przesunięte o tGlob − tKrok (stałe w kroku) — przeliczane tylko, gdy zmieni się tempo albo przesunięcie
    var i = p.pokazany - 1, t0 = tGlob - tKrok, z = p.zdKrokow[i];
    if (!z) z = p.zdKrokow[i] = { baza: L.zdarzeniaKroku(k) };
    if (z.tempo !== tempo || z.t0 !== t0) { z.tempo = tempo; z.t0 = t0; z.zd = L.przesunZdarzenia(z.baza, 0, tempo); z.zdG = L.przesunZdarzenia(z.zd, t0); }
    var c = { tKrok: tKrok, u: u, zd: z.zd, zdG: z.zdG };
    return { tKrok: tKrok, tGlob: tGlob, dt: dt, u: u, poza: poza, obraz: L.obrazJednej(i), czasy: function () { return c; },
      czasKroku: uj.czas };
  }
  // Film: jeden zegar (czas rzeczywisty; obcięcie 1 s tylko na długą przerwę, schowana karta pauzuje) — zawartość,
  // kamera, obraz przejścia i napisy z osi czasu. Smoke: zegar stoi w chwili `t`.
  function opisFilmu(p, dtR, dtSur, wolno) {
    if (!smoke) film.krok(dtSur);
    var os = film.os, lok = L.lokalizujFilm(os, film.t);
    if (p.pokazany !== lok.krok) krokFilmu(lok.krok);
    var dt = (smoke || film.pauza) ? 0 : dtR;
    tReal += dt; tNapisy = film.t;
    var czasy = function (i) {
      var kr = os.kroki[i];
      return { tKrok: Math.max(0, film.t - kr.start), u: L.postepUjecia(film.t - kr.ruch.start, kr.ruch.czas),
        zd: kr.zdarzeniaKroku, zdG: kr.zdarzenia };
    };
    var c = czasy(lok.i), zPassem = !!post && jakosc === 'pelna';
    var obraz = lok.przejscie
      ? L.obrazPrzejscia(lok.przejscie.typ, lok.przejscie.f, lok.przejscie.do - 1, lok.przejscie.do, zPassem)
      : L.obrazJednej(lok.i, L.czernZakonczenia(os, film.t));      // zakończenie filmu: czerń narasta do 1 (bez niego 0)
    return { tKrok: c.tKrok, tGlob: film.t, dt: dt, u: c.u, poza: rezyseria ? L.pozaFilmu(p.def, os, film.t) : null, obraz: obraz, czasy: czasy, lok: lok,
      czasKroku: os.kroki[lok.i].koniec - os.kroki[lok.i].start,
      napis: lok.przejscie ? os.kroki[lok.przejscie.do].przejscie.napis : null };
  }
  // Zawartość sceny `sc` ({i, gwiazdy}) w chwili klatki: tło ujęcia, animacje zestawów i kroku, obiekty do kamery.
  // `dtZestawow`: zestawy są wspólne dla obu scen przejścia, więc przyrost czasu dostają raz na klatkę (scena ostatnia).
  // Zdarzenia: krok dostaje `c.zd` (czas kroku), zestawy `c.zdG` (ich czas; w filmie czas filmu).
  function animujScene(p, sc, opis, dtZestawow) {
    if (p.zastosowany !== sc.i + 1 || p.zastosowaneGwiazdy !== !!sc.gwiazdy) pokazZawartosc(p, sc.i + 1, sc.gwiazdy);
    var k = p.def.kroki[sc.i], uj = k.ujecie, c = opis.czasy(sc.i);
    ustawBlisko(k, c.u);
    // tło przygaszane w ujęciu (przybliżenie „rack focus” bez postprocessingu głębi)
    var tlo = uj.tlo == null ? 1 : (typeof uj.tlo === 'number' ? uj.tlo : uj.tlo[0] + (uj.tlo[1] - uj.tlo[0]) * c.u);
    if (p.z.gwiazdy && p.z.gwiazdy.jasnosc) p.z.gwiazdy.jasnosc(sc.gwiazdy ? 1 : tlo);
    for (var i = 0; i < p.aktywne.length; i++) if (p.aktywne[i].animuj) p.aktywne[i].animuj(opis.tGlob, dtZestawow, c.zdG);
    if (!sc.gwiazdy) {
      var wlasne = p.kroki[sc.i];
      if (k.animuj) k.animuj(p.ctx, c.tKrok, wlasne, p.z, opis.dt, c.zd);
      else if (wlasne && wlasne.krok) wlasne.krok(c.tKrok, p.z, c.zd);       // domyślnie: ruch sceny kroku z jego `zbuduj`
    }
    for (var b = 0; b < p.doKamery.length; b++) p.doKamery[b].lookAt(gl.kamera.position);
  }
  // Render klatki: jedna scena albo dwie (przenikanie, most) złożone w passie obrazu; smuga przelotu w passie.
  function rysuj(p, opis, wolno) {
    var g = gl, o = opis.obraz, czas = smoke ? 0 : tReal, ziarno = (smoke || wolno) ? 0 : 0.045;
    if (post && jakosc === 'pelna') {
      // sceny w kolejności z obrazPrzejscia: krok zawartości ostatni (po renderze w scenie zostaje on — etykiety DOM)
      if (o.sceny.length === 2) { animujScene(p, o.sceny[0], opis, 0); post.renderujDrugi(g.scena, g.kamera); }
      animujScene(p, o.sceny[o.sceny.length - 1], opis, opis.dt);
      post.renderuj(g.scena, g.kamera, czas, ziarno, { miks: o.sceny.length === 2 ? o.miks : 1, warp: o.warp });
    } else {
      animujScene(p, o.sceny[0], opis, opis.dt);
      g.renderer.setRenderTarget(null); g.renderer.render(g.scena, g.kamera);
    }
  }
  function start() { if (!raf) { ostatnia = performance.now(); fps.t0 = ostatnia; fps.n = 0; raf = requestAnimationFrame(klatka); } }

  /* ---------- tryby: Układ / lista / prezentacja ---------- */
  function ustawTryb(t) {
    tryb = t;
    var wl = t !== 'uklad';
    Z.aktywny = wl;
    el.korzen.hidden = !wl;
    el.korzen.classList.toggle('zj-tryb-lista', t === 'lista');
    el.korzen.classList.toggle('zj-tryb-prezentacja', t === 'prezentacja');
    el.lista.hidden = t !== 'lista';
    el.prezentacja.hidden = t !== 'prezentacja';
    if (t !== 'prezentacja') {
      el.nazwa.textContent = 'Zjawiska naukowe';
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (ciecie) { clearTimeout(ciecie.zegar); ciecie = null; el.czern.classList.remove('on'); }
      if (film) ustawSeans(false, null, true);
      if (czekaStart) { czekaStart = null; kartaCzeka(false); }   // start czekający na lektora anulowany (silnik: niżej)
      lektor = null;                             // czasy.json — raz na otwarcie zjawiska
      if (dzwiekWl) ustawDzwiek(false);
      if (el.start) el.start.hidden = true;
      ustawPanel(false);
      if (t === 'uklad' && document.fullscreenElement === el.korzen) { try { document.exitFullscreen(); } catch (_) { /* nic */ } }
      if (t === 'uklad') zwolnijWszystkie(null);        // Układ renderuje sam — zjawiska nie trzymają pamięci GPU
    }
    obudzUI();
  }
  function zbudujListe() {
    if (el.karty.children.length) return;
    L.widoczneZjawiska(REJESTR).forEach(function (z) {   // ukryte (`ukryte: true`) działają po id, ale bez karty
      var li = document.createElement('li');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'zj-karta';
      var t = document.createElement('b'); t.textContent = z.tytul;
      var o = document.createElement('span'); o.className = 'zj-opis'; o.textContent = z.opis;
      var d = document.createElement('span'); d.className = 'zj-dalej'; d.textContent = 'Otwórz opowieść →';
      b.appendChild(t); b.appendChild(o); b.appendChild(d);
      b.addEventListener('click', function () { Z.otworz(z.id, 1); });
      li.appendChild(b); el.karty.appendChild(li);
    });
  }
  // Wejście w widok zjawisk przechodzi przez wspólny rejestr zakładek (zakladki.js): on blokuje wejście w locie
  // orbitalnym, zamyka poprzednią zakładkę, przełącza przyciski/pasek i woła `otworz(stan)` poniżej.
  var oczekujacyKomunikat = '';
  function wejdzLista(komunikat) {
    zbudujListe();
    el.komunikat.textContent = komunikat || '';
    var zUkladu = tryb === 'uklad';
    ustawTryb('lista');
    try { history[zUkladu ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + L.budujHash(null)); } catch (_) { /* file:// */ }
    if (!smoke) el.korzen.focus({ preventScroll: true });
    return true;
  }
  Z.otworzListe = function (komunikat) {
    if (tryb === 'uklad') {
      oczekujacyKomunikat = komunikat || '';
      var ok = window.Zakladki.przelacz('zjawiska', null);
      if (ok === false) oczekujacyKomunikat = '';          // wejście zablokowane: komunikat nie ma przeżyć do następnego otwarcia
      return ok;
    }
    return wejdzLista(komunikat);
  };
  Z.otworz = function (id, krok) {
    if (tryb === 'uklad') {
      return Promise.resolve(window.Zakladki.przelacz('zjawiska', { zjawisko: id, krok: krok }));   // false (blokada) albo obietnica z otworzZeStanu
    }
    return wejdzZjawisko(id, krok);
  };
  function wejdzZjawisko(id, krok) {
    if (!wpisRejestru(id)) { wejdzLista('Nie znam zjawiska „' + id + '”. Wybierz jedno z listy.'); return Promise.resolve(false); }
    if (tryb === 'uklad') { zbudujListe(); ustawTryb('lista'); try { history.pushState(null, '', location.pathname + location.search + L.budujHash(null)); } catch (_) { /* file:// */ } }
    el.komunikat.textContent = 'Wczytuję…';
    return zaladuj(id).then(function (def) {
      if (tryb === 'uklad') return false;                    // użytkownik zdążył wrócić do Układu
      el.komunikat.textContent = '';
      if (biez && biez.def.id !== def.id) {      // inne zjawisko prosto z prezentacji (hash): film i lektor poprzedniego koniec
        if (film || czekaStart) ustawSeans(false, null, true);
        lektor = null;
      }
      ustawTryb('prezentacja');
      try {
        zwolnijWszystkie(przebiegi[def.id]);       // inne zjawisko: poprzednie sceny zwolnione
        var p = przebieg(def);
        p.korzen.visible = true;
        if (biez !== p || !el.kropki.children.length) { biez = p; zbudujStalePanelu(p); }
        dopasuj();
        p.pokazany = 0;
        pokazKrok(krok || 1, true);               // wejście w zjawisko = cięcie; dojazdy tylko między krokami
        start();
        daneLektora(def);                         // ze źródłem nagrań: czasy.json od razu (start filmu zwykle już nie czeka)
        if (!smoke) el.korzen.focus({ preventScroll: true });
        return true;
      } catch (e) {
        console.error('Zjawiska: błąd budowy sceny', e);
        wejdzLista('Nie udało się zbudować sceny 3D tego zjawiska (' + (e && e.message || e) + ').');
        return false;
      }
    }, function (e) {
      if (tryb !== 'uklad') wejdzLista('Nie udało się wczytać zjawiska: ' + (e && e.message || e) + '.');
      return false;
    });
  };
  Z.zamknij = function () {
    if (tryb === 'uklad') return;
    window.Zakladki.zamknijDoUkladu();         // rejestr woła zamknijWidok() poniżej, czyści hash i oddaje fokus przyciskowi
  };
  function zamknijWidok() { if (tryb !== 'uklad') ustawTryb('uklad'); }   // bez history/fokusu — to robi wywołujący
  Z.idz = idz;
  Z.stan = function () {
    return { tryb: tryb, id: biez && tryb === 'prezentacja' ? biez.def.id : null, krok: biez ? biez.krok : 0, pokazany: biez ? biez.pokazany : 0,
      liczba: biez ? biez.def.kroki.length : 0, tween: !!zrodloDojazdu || !!ciecie, ciecie: !!ciecie, rezyseria: rezyseria,
      seans: !!film, pauza: !!(film && film.pauza), dzwiek: silnik ? { stan: silnik.ctx.state, mistrz: !!(film && film.mistrz), czas: zegaryKlatki && film && zegaryKlatki.t === film.t && zegaryKlatki.audio != null ? zegaryKlatki.audio : silnik.teraz(), akcenty: silnik.zagrane } : null, obraz: obrazKlatki ? { sceny: obrazKlatki.sceny.length, miks: obrazKlatki.miks, warp: obrazKlatki.warp, czern: obrazKlatki.czern, etykiety: obrazKlatki.etykiety } : null, film: film ? { t: film.t, calosc: film.os.calosc, krok: biez && biez.pokazany, lektor: odtw ? stanLektora() : null } : null, lektor: odtw ? { stan: odtw.stan() } : null, dron: dronGra, u: Z.u || 0, napis: napisy.idx, wersow: napisy.h.length, cisza: el.korzen.classList.contains('zj-cisza'),
      kadr: { tryb: kadr.tryb, x: kadr.x, w: kadr.w, h: kadr.h, y: kadr.y }, post: !!post && jakosc === 'pelna', jakosc: jakosc, fps: Math.round(fps.wart), klatki: Z.klatki || 0,
      kamera: gl ? { poz: gl.kamera.position.toArray(), fov: stanKamery.fov, komp: stanKamery.komp } : null };
  };
  // Kąt zestawu (glob, pierścień, stacja) — przyrząd ciągłości faz między krokami (shot-zjawiska-film).
  Z.katZestawu = function (nazwa) { var z = biez && biez.zestawy[nazwa]; return z && typeof z.kat === 'number' ? z.kat : null; };
  // Haki eye-checków: przewinięcie filmu (dokładne, bez pikseli paska), zestaw i zbudowana scena kroku (zdarzenia od wersu).
  Z.przewin = function (t) { przewinFilm(t); };
  Z.poziomDzwieku = function () { return silnik ? silnik.poziom() : null; };
  Z.zestaw = function (nazwa) { return (biez && biez.zestawy[nazwa]) || null; };
  Z.scenaKroku = function (n) { return (biez && biez.kroki[n - 1]) || null; };
  // Liczniki zasobów — test „tam i z powrotem” ma dać te same liczby po drugim przejściu co po pierwszym.
  Z.diagnostyka = function () {
    if (!gl) return null;
    var n = 0, geo = {}, mat = {};
    gl.scena.traverse(function (o) { n++; if (o.geometry) geo[o.geometry.uuid] = 1; if (o.material) mat[o.material.uuid] = 1; });
    var m = gl.renderer.info.memory, pr = gl.renderer.info.programs;
    // geometrieSceny/materialy = wszystko, co wisi w grafie sceny (miara wycieku); geometrieGPU rośnie leniwie przy
    // pierwszym narysowaniu obiektu (np. iskry widoczne tylko w części pętli), więc samo w sobie wycieku nie dowodzi
    return { geometrieSceny: Object.keys(geo).length, materialy: Object.keys(mat).length, geometrieGPU: m.geometries, tekstury: m.textures,
      programy: pr ? pr.length : 0, obiekty: n, etykiety: el.etykiety.children.length,
      budowy: biez ? { naWejsciu: biez.budowy.naWejsciu, zWyprzedzeniem: biez.budowy.zWyprzedzeniem, budowaMs: biez.budowy.budowaMs, kompilacjaMs: biez.budowy.kompilacjaMs } : null };
  };

  /* ---------- zdarzenia ---------- */
  el.zamknij.addEventListener('click', function () { Z.zamknij(); });
  el.doListy.addEventListener('click', function () { Z.otworzListe(); });
  el.wstecz.addEventListener('click', function () { idz('wstecz'); });
  el.dalej.addEventListener('click', function () { idz('dalej'); });
  el.seans.addEventListener('click', function () { ustawSeans(!film); });
  // pasek filmu: klik = przewinięcie do tego miejsca
  el.postep.addEventListener('click', function (e) {
    if (!film) return;
    var r = el.postep.getBoundingClientRect();
    if (r.width > 0) przewinFilm((e.clientX - r.left) / r.width * film.os.calosc);
  });
  // karta „Odtwórz” (link z `&film`): dźwięk i pełny obraz wymagają gestu — główny przycisk z dźwiękiem, drugi bez
  function startZKarty(zDzwiekiem) {
    var t = el.start.dataset.t ? Number(el.start.dataset.t) : 0;
    el.start.hidden = true;
    // najpierw seans: przy czekaniu na lektora istnieje już czekaStart, więc ustawDzwiek tworzy silnik filmu, nie dron
    ustawSeans(true, t);
    if (zDzwiekiem) ustawDzwiek(true);
  }
  if (el.start) {
    el.startDzwiek.addEventListener('click', function () { startZKarty(true); });
    el.startCicho.addEventListener('click', function () { startZKarty(false); });
  }
  function pokazKarteStartu(t) {
    if (!el.start || !biez) return;
    el.startTytul.textContent = biez.def.tytul;
    el.start.dataset.t = typeof t === 'number' ? String(t) : '';
    el.start.hidden = false;
    if (!smoke) el.startDzwiek.focus({ preventScroll: true });
  }
  el.dzwiek.addEventListener('click', function () { ustawDzwiek(!dzwiekWl); });
  el.pelny.addEventListener('click', pelnyEkran);
  el.tekstBtn.addEventListener('click', function () { ustawPanel(el.panel.hidden); });
  ['pointermove', 'pointerdown', 'touchstart', 'wheel'].forEach(function (n) {
    el.korzen.addEventListener(n, function (e) { if (e.pointerType) maMysz = e.pointerType === 'mouse'; obudzUI(); }, { passive: true });
  });

  // Klawiatura: nasłuch w fazie CAPTURE na window — gdy widok zjawisk jest aktywny, żaden klawisz nie dociera
  // do skrótów Układu (`,` `.` `c` Enter `[` `]` Esc w solar.js wiszą na window w fazie bubble). Gdy nieaktywny,
  // nasłuch nie robi nic, więc strzałki/spacja nie zmieniają kroków „pod spodem”.
  window.addEventListener('keydown', function (e) {
    if (!Z.aktywny) return;
    e.stopPropagation();
    obudzUI();
    var a = L.akcjaKlawisza(e);
    if (!a) return;
    var cel = e.target, tag = cel && cel.tagName, spacja = e.key === ' ' || e.key === 'Spacebar';
    var natywny = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (spacja && film && tryb === 'prezentacja') { e.preventDefault(); pauzaSeansu(); return; }   // w seansie spacja = pauza (także z fokusem na przycisku)
    if (natywny && spacja) return;                       // spacja na przycisku = jego własne kliknięcie
    e.preventDefault();
    if (a === 'zamknij') { if (!el.panel.hidden) ustawPanel(false); else if (film) ustawSeans(false); else Z.zamknij(); return; }   // w filmie Esc = z powrotem do kroków
    if (tryb !== 'prezentacja') return;
    if (a === 'rozejrzyj') ustawRezyserie(!rezyseria);
    else if (a === 'pelnyEkran') pelnyEkran();
    else if (a === 'tekst') ustawPanel(el.panel.hidden);
    else if (a === 'seans') ustawSeans(!film);
    else idz(a);
  }, true);
  window.addEventListener('keyup', function (e) { if (Z.aktywny) e.stopPropagation(); }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && film && !film.pauza) pauzaSeansu();
    else if (!document.hidden && film && odtw) kotwiczLektor();   // powrót karty: plan lektora od chwili filmu
  });

  // Stan z hasha (L.parsujHash) → widok; wołane przez rejestr zakładek (pierwszy parser, który rozpozna hash).
  function otworzZeStanu(h) {
    if (h && h.lektor) hakLektora = h.lektor;
    if (!h || !h.zjawisko) { var k = oczekujacyKomunikat; oczekujacyKomunikat = ''; if (tryb !== 'lista') wejdzLista(k); return; }
    if (tryb === 'prezentacja' && biez && biez.def.id === h.zjawisko) {
      if (h.film && !film) pokazKarteStartu(h.t);
      else if (h.krok !== biez.krok) idz({ idz: h.krok });
      return;
    }
    return wejdzZjawisko(h.zjawisko, h.krok).then(function (ok) { if (ok && h.film) pokazKarteStartu(h.t); return ok; });
  }
  window.Zakladki.zarejestruj({
    id: 'zjawiska', przycisk: el.zakZjawiska, pasek: function () { return el.pasek; },
    otworz: otworzZeStanu, zamknij: zamknijWidok, parsujHash: L.parsujHash
  });

  // Start: `?smoke&zjawisko=<id>&krok=N[&t=0..1]` (hak testowy) albo link z hashem `#zjawisko=<id>&krok=N`.
  var q = L.parsujZapytanie(location.search);
  if (q && q.smoke) {
    smoke = true; el.korzen.classList.add('zj-smoke');
    if (q.lektor) hakLektora = q.lektor;
    smokeTeraz = q.data ? Date.UTC(Number(q.data.slice(0, 4)), Number(q.data.slice(5, 7)) - 1, Number(q.data.slice(8, 10)), 12) : TERAZ_SMOKE;
    // `&data=` w adresie, którego parsujZapytanie nie przyjął (zły kształt, dzień nieistniejący): błąd konsoli — smoke
    // liczy błędy, więc literówka daje czerwony przebieg zamiast cichego zegara 2026-12-19
    if (!q.data && /[?&]data=/.test(location.search)) console.error('Zjawiska: zła data w adresie (' + (/[?&]data=([^&]*)/.exec(location.search) || [])[1] + '), oczekiwano RRRR-MM-DD istniejącego dnia; zegar smoke = 2026-12-19');
    if (q.film) {
      // `?smoke&zjawisko=id&film&t=S`: deterministyczna klatka filmu w chwili S [s]; marker podaje krok z osi czasu
      Z.otworz(q.zjawisko, 1).then(function (ok) { if (ok) ustawSeans(true, q.t || 0); });
    } else {
      var mt = /[?&]t=([0-9.]+)/.exec(location.search);
      if (mt) { var tv = parseFloat(mt[1]); if (isFinite(tv)) smokeT = Math.max(0, Math.min(1, tv)); }
      Z.otworz(q.zjawisko, q.krok);
    }
  } else if (L.parsujHash(location.hash)) window.Zakladki.zAdresu(location.hash);
})();
