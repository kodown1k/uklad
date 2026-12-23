'use strict';
/* Zjawiska naukowe — czysta logika widoku prezentacji (bez DOM/THREE; dual-export jak earth-fx.js).
   - adres: hash `#zjawisko=<id>&krok=N` i zapytanie `?smoke&zjawisko=<id>&krok=N` (oba z hakiem `&lektor=lokalny`),
     źródło nagrań lektora (`zrodloLektora`), adresy plików z wersją (`adresyNagran`) i wersy dla odtwarzacza (`wersyLektora`),
   - przejścia między krokami i mapowanie klawiszy,
   - pomocnicze funkcje czasu/kamery (wygładzanie, pętla, okno),
   - wartości schematów: Ryc. 4 (dwa zachowania pierścienia) i Ryc. 5 (trzy źródła energii),
   - walidacja definicji zjawiska (używana w testach rejestru). */
(function (root) {
  var ID_RE = /^[a-z0-9][a-z0-9-]*$/;

  /* ---------- adres ---------- */
  function _pola(s) {
    var out = {};
    String(s).split('&').forEach(function (kawalek) {
      if (!kawalek) return;
      var i = kawalek.indexOf('=');
      var k = i < 0 ? kawalek : kawalek.slice(0, i);
      var v = i < 0 ? '' : kawalek.slice(i + 1);
      try { v = decodeURIComponent(v); } catch (_) { /* zostaw surowe */ }
      out[k] = v;
    });
    return out;
  }
  function _chwila(v) {                       // `t=` sekundy filmu ≥ 0; puste albo nieliczbowe → brak
    var t = Number(v);
    return (v != null && v !== '' && isFinite(t)) ? Math.max(0, t) : undefined;
  }
  function _data(v) {                         // 'RRRR-MM-DD' istniejącego dnia kalendarza (gregoriańskiego, UTC)
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(typeof v === 'string' ? v : '');
    if (!m) return false;
    var r = Number(m[1]), mi = Number(m[2]), d = Number(m[3]), t = new Date(Date.UTC(r, mi - 1, d));
    return t.getUTCFullYear() === r && t.getUTCMonth() === mi - 1 && t.getUTCDate() === d;
  }
  function _krok(v) {
    var n = Math.floor(Number(v));
    return (isFinite(n) && n >= 1) ? n : 1;
  }
  // '#zjawisko=id&krok=N' → {zjawisko, krok}; '#zjawiska' → lista ({zjawisko:null}); obcy hash → null.
  function parsujHash(hash) {
    if (typeof hash !== 'string') return null;
    var s = hash.charAt(0) === '#' ? hash.slice(1) : hash;
    if (!s) return null;
    var p = _pola(s);
    if ('zjawisko' in p) {
      if (!ID_RE.test(p.zjawisko)) return null;
      var o = { zjawisko: p.zjawisko, krok: _krok(p.krok) };
      if ('film' in p) {                       // '#zjawisko=id&film[&t=sekundy]' — film zjawiska od chwili t
        o.film = true;
        if (_chwila(p.t) !== undefined) o.t = _chwila(p.t);
      }
      if (p.lektor === 'lokalny') o.lektor = 'lokalny';   // hak nagrań lektora z repo (tylko localhost — zrodloLektora)
      return o;
    }
    if ('zjawiska' in p) return { zjawisko: null, krok: 1 };
    return null;
  }
  // '?smoke&zjawisko=id&krok=N[&data=RRRR-MM-DD]' → {zjawisko, krok, smoke, data?}; bez `zjawisko` → null.
  function parsujZapytanie(search) {
    if (typeof search !== 'string') return null;
    var s = search.charAt(0) === '?' ? search.slice(1) : search;
    var p = _pola(s);
    if (!('zjawisko' in p) || !ID_RE.test(p.zjawisko)) return null;
    var o = { zjawisko: p.zjawisko, krok: _krok(p.krok), smoke: ('smoke' in p) };
    // hak daty `&data=RRRR-MM-DD` (smoke: zegar zjawiska = południe UTC tego dnia, `ctx.teraz` w widoku); dzień
    // nieistniejący albo zły kształt = brak pola, nie data „poprawiona”
    if (_data(p.data)) o.data = p.data;
    // hak smoke filmu `?smoke&zjawisko=id&film&t=S`: `t` = sekundy filmu (bez `film` `t` to faza ujęcia 0..1).
    // solar.js nie startuje filmu Voyagera, gdy w zapytaniu jest `zjawisko=` (pilnuje test).
    if ('film' in p) {
      o.film = true;
      if (_chwila(p.t) !== undefined) o.t = _chwila(p.t);
      if (TYPY_PRZEJSC.indexOf(p.przejscie) >= 0) o.przejscie = p.przejscie;   // podgląd: każde przejście tego typu
    }
    if (p.lektor === 'lokalny') o.lektor = 'lokalny';     // `&lektor=lokalny`: smoke filmu z osią z nagrań (bez odtwarzacza)
    return o;
  }
  // Źródło nagrań lektora filmu zjawiska → { baza: 'zjawiska/lektor/<id>/' } albo null (film bez lektora, zero żądań).
  // o = { id, deklaracja, lektor, host }: `deklaracja` = pole `lektor` definicji ({ glos, atrybucja }) — nagrania są
  // w publikacji, więc baza na każdym hoście; bez deklaracji tylko hak `lektor === 'lokalny'` na hoście lokalnym
  // (sondy, nagrania z repo — zachowanie z zadania 16); każdy inny przypadek → null.
  var HOSTY_LOKALNE = ['localhost', '127.0.0.1', '[::1]', '::1'];
  function _deklaracjaLektora(d) { return !!d && typeof d === 'object' && !Array.isArray(d) && typeof d.glos === 'string' && !!d.glos.trim(); }
  function zrodloLektora(o) {
    o = o || {};
    if (typeof o.id !== 'string' || !ID_RE.test(o.id)) return null;
    if (!_deklaracjaLektora(o.deklaracja) && (o.lektor !== 'lokalny' || HOSTY_LOKALNE.indexOf(o.host) < 0)) return null;
    return { baza: 'zjawiska/lektor/' + o.id + '/' };
  }
  // Adres pliku nagrania z wersją: funkcja plik → `<baza><plik>?v=<pierwsze 8 znaków plik_sha1 z czasy.json>` (dla
  // GeologiaLektor.utworz, które przyjmuje katalog albo funkcję adresu). Sieć z pamięcią podręczną (Pages, nginx) po
  // ponownej syntezie oddałaby stary plik pod nową osią czasu; nowa wersja = nowy adres. Wpis bez plik_sha1, skrót
  // spoza [0-9a-f] albo krótszy niż 8 znaków, plik spoza czasy.json → adres bez `?v=`.
  function adresyNagran(baza, czasyJson) {
    var wersja = {}, wpisy = czasyJson && czasyJson.wersy || {};
    Object.keys(wpisy).forEach(function (id) {
      var w = wpisy[id], v = w && typeof w.plik_sha1 === 'string' ? w.plik_sha1.slice(0, 8) : '';
      if (w && typeof w.plik === 'string' && /^[0-9a-f]{8}$/.test(v)) wersja[w.plik] = v;
    });
    return function (plik) {
      return String(baza || '') + plik + (Object.prototype.hasOwnProperty.call(wersja, plik) ? '?v=' + wersja[plik] : '');
    };
  }
  function budujHash(id, krok) {
    if (!id) return '#zjawiska';
    return '#zjawisko=' + id + '&krok=' + _krok(krok);
  }
  // Link do filmu zjawiska (karta „Odtwórz”): '#zjawisko=id&film'.
  function budujHashFilmu(id) { return '#zjawisko=' + id + '&film'; }

  /* ---------- kroki ---------- */
  function ograniczKrok(n, liczba) {
    var m = (liczba >= 1) ? Math.floor(liczba) : 1;
    var k = Math.floor(Number(n));
    if (!isFinite(k) || k < 1) return 1;
    return k > m ? m : k;
  }
  // akcja: 'dalej' | 'wstecz' | 'pierwszy' | 'ostatni' | {idz:N}; nieznana → bez zmiany.
  function przejscie(krok, akcja, liczba) {
    if (akcja === 'dalej') return ograniczKrok(krok + 1, liczba);
    if (akcja === 'wstecz') return ograniczKrok(krok - 1, liczba);
    if (akcja === 'pierwszy') return 1;
    if (akcja === 'ostatni') return ograniczKrok(Infinity === liczba ? 1 : liczba, liczba);
    if (akcja && typeof akcja === 'object' && 'idz' in akcja) return ograniczKrok(akcja.idz, liczba);
    return ograniczKrok(krok, liczba);
  }
  // Klawisz → akcja widoku. Z Ctrl/Alt/Meta oddajemy klawisz przeglądarce (Alt+← = wstecz w historii).
  function akcjaKlawisza(e) {
    if (!e || e.ctrlKey || e.altKey || e.metaKey) return null;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': return 'dalej';
      case 'ArrowLeft': case 'PageUp': return 'wstecz';
      case ' ': case 'Spacebar': return e.shiftKey ? 'wstecz' : 'dalej';
      case 'Home': return 'pierwszy';
      case 'End': return 'ostatni';
      case 'Escape': case 'Esc': return 'zamknij';
      case 'o': case 'O': return 'rozejrzyj';
      case 'f': case 'F': return 'pelnyEkran';
      case 't': case 'T': return 'tekst';
      case 's': case 'S': return 'seans';
      default: return null;
    }
  }

  /* ---------- czas / kamera ---------- */
  function wygladz(k) {                       // easeInOutCubic, obcięte do [0,1]
    if (!(k > 0)) return 0;
    if (k >= 1) return 1;
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }
  function mieszaj3(a, b, k) {
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  function tempoRuchu(ograniczony) { return ograniczony ? 0.35 : 1; }
  function petla(t, okres) {                  // faza pętli animacji w [0,1)
    if (!(okres > 0)) return 0;
    var f = (t / okres) % 1;
    return f < 0 ? f + 1 : f;
  }
  function odcinek(f, a, b) {                 // postęp 0..1 wewnątrz okna [a,b]
    if (f <= a) return 0;
    if (f >= b) return 1;
    return (f - a) / (b - a);
  }

  /* =====================================================================
     KINO: kadr 2.39:1, ujęcia kamery, napisy, seans, rozsuwanie etykiet
     ===================================================================== */
  var KINO = {
    PROPORCJA: 2.39,          // format kadru (CinemaScope)
    // Progi pasów [px] dla rem 16 px (PAS_MIN od okna ≥ 1209 px, NAV przy każdym, PLANSZA_WYS od ≥ 1329 px) — domyślne,
    // gdy widok nie poda pasów z pasyKina (testy, node);
    // widok liczy je z rozmiaru czcionki dokumentu i szerokości okna (recenzja kinowa r1, B2: kadr mieści napis, M1: przy
    // rem 20 px progi w pikselach ucinały wersy). PAS_MIN = najwęższy pas: dwa wiersze napisu + etykieta wersu ramki
    // + odstęp, nie mniej niż pasek + wiersz planszy; NAV = nawigacja kroków w przepływie pasa dolnego; PLANSZA_WYS =
    // plansza rozdziału w dwóch wierszach z kreską. Było PAS_MIN 76: napis dwuwierszowy miał 32 px obok nawigacji.
    PAS_MIN: 84,
    NAV: 44,
    PASEK: 52,                // górny pasek z przyciskami [px] (zjawiska.css: --zj-pasek, w pikselach)
    NAV_MALA_DO: 1000,        // kadr węższy [px] → nawigacja na kadrze ze strzałek (nawigacjaMala)
    PLANSZA_WYS: 71,
    FOV_MAX: 75,              // sufit FOV (dolly zoom nie rozciąga kadru w rybie oko)
    NAPIS_MIN: 2.2,           // najkrótszy czas wersu bez nagrania [s]
    NAPIS_NA_ZNAK: 0.062,     // czas czytania na znak [s]
    NAPIS_ROZBIEG: 0.9,       // stały narzut na wers [s]
    PAUZA_LEKTORA: 0.35,      // oddech po nagranym wersie: wers trwa tyle co nagranie plus ta pauza [s]
    NAPIS_PO_GLOSIE: 1.5,     // film z lektorem: napis wersu z nagraniem gaśnie tyle po końcu nagrania, gdy nie ma po nim wersu [s]
    ODDECH_PO_NAPISACH: 2.5,  // seans: chwila na sam obraz po ostatnim wersie [s]
    DOJAZD: 1.6,              // płynne przejście kamery między krokami tej samej sceny [s]
    CZERN: 0.5,               // połowa cięcia przez czerń [s]
    // film: domyślne czasy przejść [s] (połowa przed zmianą zawartości, połowa po) i sufit rozciągnięcia ruchu kamery
    PRZEJSCIE: { start: 0, dojazd: 1.6, ciecie: 0, przenikanie: 1.6, most: 2.4, przelot: 1.4, czern: 1.0 },
    PLANSZA: 2.2,             // czerń z napisem (plansza rozdziału): dłuższa, żeby napis dało się przeczytać [s]
    ROZCIAGNIECIE_MAX: 1.8
  };

  // Kroje z zjawiska.css (w rem, `vw` jako ułamek szerokości okna) — z nich pasyKina; test stylu pilnuje zgodności z CSS.
  var KROJE = {
    NAPIS: [1.02, 0.0175, 1.34], NAPIS_WIERSZ: 1.42,     // .zj-napisy: clamp(1.02rem, 1.75vw, 1.34rem)/1.42
    ETYKIETA: 0.7 * 1.6,                                 // .zj-napisy .zj-net: 0,7rem / 1,6 (wers ramki)
    ODSTEP_NAPISU: 5,                                    // [px] luz napisu od krawędzi pasa
    NAV_REM: 0.7 + 2 * 0.65, NAV_PX: 2 + 10,             // .zj-nav button: 0,7rem/1, padding 0,65rem, ramka 1px; .zj-stopka: 10px pod spodem
    TYTUL: [1.3, 0.025, 2.1], TYTUL_WIERSZ: 1.1,         // .zj-plansza h2: clamp(1.3rem, 2.5vw, 2.1rem)/1.1
    GLOWA: 0.7 * 1.4, ODSTEP_TYTULU: 0.25, KRESKA: 0.55, // głowa rozdziału (.zj-brew), margines tytułu, kreska pod tytułem
    TYTUL_CIASNY: 1.25                                   // tytuł planszy w jednym wierszu (zj-plansza-ciasna)
  };
  function _klamra(a, v, b) { return Math.max(a, Math.min(v, b)); }
  // Progi pasów kadru z rozmiaru czcionki dokumentu `rem` [px] i szerokości okna `vw` [px] (podaje widok; logika bez DOM).
  function pasyKina(rem, vw) {
    rem = rem > 0 ? rem : 16; vw = vw > 0 ? vw : 1920;
    var K = KROJE, napis = _klamra(K.NAPIS[0] * rem, K.NAPIS[1] * vw, K.NAPIS[2] * rem) * K.NAPIS_WIERSZ;
    var tytul = _klamra(K.TYTUL[0] * rem, K.TYTUL[1] * vw, K.TYTUL[2] * rem) * K.TYTUL_WIERSZ;
    var pasNapisu = Math.ceil(2 * napis + K.ETYKIETA * rem + K.ODSTEP_NAPISU);
    var wierszPlanszy = Math.ceil(K.TYTUL_CIASNY * rem * K.TYTUL_WIERSZ + 4);
    return {
      pasMin: Math.max(pasNapisu, KINO.PASEK + wierszPlanszy),
      nav: Math.ceil(K.NAV_REM * rem + K.NAV_PX),
      plansza: Math.ceil((K.GLOWA + K.ODSTEP_TYTULU + K.KRESKA) * rem + tytul + 1 + 4)
    };
  }
  // Kadr z rozmiaru okna. Poziomo: zawsze 2.39:1 z czarnymi pasami (napisy w dolnym; przy niskim oknie pasy też po bokach). Telefon w pionie: kadr pełny
  // (bez letterboxu), a pod nim strefa tekstu — narracja nie może zniknąć.
  // `pasy` (pasyKina) — progi z czcionki i okna; bez nich KINO.PAS_MIN.
  function kadrKinowy(w, h, pasy) {
    w = Math.max(0, Math.floor(w) || 0); h = Math.max(0, Math.floor(h) || 0);
    if (w < h) {
      var gora = Math.min(52, h), kh = Math.max(0, Math.min(Math.round(h * 0.42), h - gora));
      return { tryb: 'pelny', x: 0, y: gora, w: w, h: kh, pasGora: gora, pasDol: h - gora - kh };
    }
    var pas = Math.min(pasy && pasy.pasMin > 0 ? pasy.pasMin : KINO.PAS_MIN, Math.floor(h / 2));
    var wys = Math.max(0, Math.min(Math.round(w / KINO.PROPORCJA), h - 2 * pas));
    var szer = Math.min(w, Math.round(wys * KINO.PROPORCJA));      // niskie, szerokie okno: pasy także po bokach — kadr zostaje 2.39:1
    var pg = Math.floor((h - wys) / 2);
    return { tryb: 'kino', x: Math.floor((w - szer) / 2), y: pg, w: szer, h: wys, pasGora: pg, pasDol: h - wys - pg };
  }
  // Nawigacja kroków poza pasem dolnym, na dolnej krawędzi kadru (recenzja kinowa r1, B2): w kadrze kinowym, gdy pas
  // nie mieści nawigacji i napisu (nav + pasMin z `pasy`, bez nich KINO.NAV + KINO.PAS_MIN). W seansie nawigacja wychodzi
  // z pasa zawsze (zjawiska.css, klasa zj-film); telefon w pionie (kadr pełny) ma tekst pod kadrem i nawigację w przepływie.
  function _pasy(pasy) { return { pasMin: pasy && pasy.pasMin > 0 ? pasy.pasMin : KINO.PAS_MIN, nav: pasy && pasy.nav > 0 ? pasy.nav : KINO.NAV, plansza: pasy && pasy.plansza > 0 ? pasy.plansza : KINO.PLANSZA_WYS }; }
  function nawigacjaWKadrze(kadr, pasy) { var p = _pasy(pasy); return !!kadr && kadr.tryb === 'kino' && kadr.pasDol < p.pasMin + p.nav; }
  // Plansza rozdziału w jednym wierszu (recenzja kinowa r1, D11): górny pas kadru kinowego niższy niż pasek z przyciskami
  // + plansza w dwóch wierszach — inaczej tytuł z kreską wchodził w kadr, a głowa rozdziału pod tytuł zjawiska w pasku.
  // Mała nawigacja (strzałki i „n / N”) na wąskim kadrze kinowym — telefon poziomo; nawigacja z opisami zajęłaby tam
  // ponad 5% kadru (recenzja kinowa r1, B2/C1).
  function nawigacjaMala(kadr) { return !!kadr && kadr.tryb === 'kino' && kadr.w < KINO.NAV_MALA_DO; }
  function planszaCiasna(kadr, pasy) { return !!kadr && kadr.tryb === 'kino' && kadr.pasGora < KINO.PASEK + _pasy(pasy).plansza; }
  // Ujęcia są komponowane dla 2.39:1; węższy kadr trzyma POZIOMY kąt widzenia (nic nie wypada bokami).
  function fovDlaProporcji(fov, aspekt, bazowa) {
    var b = bazowa || KINO.PROPORCJA;
    if (!(aspekt > 0) || aspekt >= b) return fov;
    return 2 * Math.atan(Math.tan(fov * Math.PI / 360) * b / aspekt) * 180 / Math.PI;
  }

  // Catmull-Rom (jednorodny) przez punkty kontrolne; u ∈ [0,1], końce przypięte.
  function katmull(p, u) {
    var n = p.length;
    if (n === 1) return p[0].slice();
    if (!(u > 0)) return p[0].slice();
    if (u >= 1) return p[n - 1].slice();
    var x = u * (n - 1), i = Math.min(Math.floor(x), n - 2), t = x - i;
    if (n === 2) return mieszaj3(p[0], p[1], t);
    var p0 = p[Math.max(i - 1, 0)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(i + 2, n - 1)], t2 = t * t, t3 = t2 * t, o = [];
    for (var k = 0; k < 3; k++) {
      o.push(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
    }
    return o;
  }
  // Dolly zoom (vertigo): kamera jedzie, FOV zmienia się przeciwnie — obiekt trzyma rozmiar w kadrze.
  function fovDollyZoom(fov0, d0, d) {
    if (!(d > 0) || !(d0 > 0)) return fov0;
    var f = 2 * Math.atan(Math.tan(fov0 * Math.PI / 360) * d0 / d) * 180 / Math.PI;
    return f > KINO.FOV_MAX ? KINO.FOV_MAX : f;
  }
  function _dyst(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2])); }
  function _para(v, u, wymiar) {             // wartość stała albo [start, koniec] → interpolacja liniowa
    if (v == null) return wymiar === 2 ? [0, 0] : 0;
    if (wymiar === 2) {
      if (typeof v[0] === 'number') return [v[0], v[1]];
      return [v[0][0] + (v[1][0] - v[0][0]) * u, v[0][1] + (v[1][1] - v[0][1]) * u];
    }
    if (typeof v === 'number') return v;
    return v[0] + (v[1] - v[0]) * u;
  }
  // Stan kamery w postępie u ∈ [0,1] ujęcia: pozycja na torze, cel, FOV, kompozycja (gdzie w kadrze leży cel,
  // w NDC: ±1/3 = linie trójpodziału) i przechył. opcje.bezDollyZoom (prefers-reduced-motion) → FOV stały = końcowy.
  function stanUjecia(uj, u, opcje) {
    u = u < 0 ? 0 : (u > 1 ? 1 : u);
    var poz = katmull(uj.tor, u);
    var cel = (typeof uj.cel[0] === 'number') ? uj.cel.slice() : katmull(uj.cel, u);
    var fov;
    if (uj.dollyZoom) {
      var f0 = typeof uj.fov === 'number' ? uj.fov : uj.fov[0];
      var c0 = (typeof uj.cel[0] === 'number') ? uj.cel : uj.cel[0], c1 = (typeof uj.cel[0] === 'number') ? uj.cel : uj.cel[uj.cel.length - 1];
      var d0 = _dyst(uj.tor[0], c0);
      fov = (opcje && opcje.bezDollyZoom) ? fovDollyZoom(f0, d0, _dyst(uj.tor[uj.tor.length - 1], c1)) : fovDollyZoom(f0, d0, _dyst(poz, cel));
    } else fov = _para(uj.fov, u, 1);
    return { poz: poz, cel: cel, fov: fov, komp: _para(uj.komp, u, 2), przechyl: _para(uj.przechyl, u, 1) };
  }
  // Płaszczyzna `near` kamery w postępie u ∈ [0,1] ujęcia: pole `blisko` (liczba > 0 albo para [start, koniec] > 0,
  // interpolowana GEOMETRYCZNIE — odjazd w logarytmie odległości) albo null, gdy ujęcie go nie ma (silnik zostaje przy
  // swoim near). Zła wartość = błąd, nie ciche near domyślne.
  function _dodatnia(v) { return typeof v === 'number' && isFinite(v) && v > 0; }
  function bliskoUjecia(uj, u) {
    var b = uj && uj.blisko;
    if (b == null) return null;
    var para = Array.isArray(b);
    if (!(para ? b.length === 2 && _dodatnia(b[0]) && _dodatnia(b[1]) : _dodatnia(b))) {
      throw new Error('ZjawiskaLogika.bliskoUjecia: blisko ma być liczbą > 0 albo parą [start, koniec] liczb > 0, jest ' + JSON.stringify(b));
    }
    if (!para) return b;
    u = u < 0 ? 0 : (u > 1 ? 1 : u);
    return u === 0 ? b[0] : (u === 1 ? b[1] : b[0] * Math.pow(b[1] / b[0], u));
  }
  function postepUjecia(t, czas) {            // łagodny start i koniec ruchu (sinus), monotoniczny
    if (!(czas > 0)) return 1;
    var k = t / czas;
    if (!(k > 0)) return 0;
    if (k >= 1) return 1;
    return 0.5 - 0.5 * Math.cos(Math.PI * k);
  }
  // Oddech kamery: suma niewspółmiernych sinusów, |składowa| ≤ siła.
  function oddech(t, sila) {
    if (!(sila > 0)) return [0, 0, 0];
    return [
      sila * (0.6 * Math.sin(t * 0.43) + 0.4 * Math.sin(t * 0.97 + 1.3)),
      sila * (0.6 * Math.sin(t * 0.37 + 2.1) + 0.4 * Math.sin(t * 0.83 + 0.4)),
      sila * (0.6 * Math.sin(t * 0.29 + 4.0) + 0.4 * Math.sin(t * 0.71 + 2.7))
    ];
  }
  function czyCiecie(scenaA, scenaB) { return !!scenaA && !!scenaB && scenaA !== scenaB; }

  /* ---------- napisy / seans ---------- */
  var ZDANIE_RE = /[^.?!…]+(?:[.?!…]+[”"»)]*|$)/g;
  function podzielNaZdania(akapity) {
    var out = [];
    (akapity || []).forEach(function (a) {
      (String(a).match(ZDANIE_RE) || []).forEach(function (z) { z = z.trim(); if (z) out.push(z); });
    });
    return out;
  }
  function czasCzytania(zdanie) { return Math.max(KINO.NAPIS_MIN, KINO.NAPIS_ROZBIEG + KINO.NAPIS_NA_ZNAK * String(zdanie).length); }
  function harmonogramNapisow(zdania) {
    var t = 0;
    return zdania.map(function (z) { var o = { start: t, koniec: t + czasCzytania(z) }; t = o.koniec; return o; });
  }
  // Po końcu ostatniego wersu zostaje on na ekranie — chyba że ma chwilę `gasnie` (wers z nagraniem lektora, oś filmu:
  // koniec nagrania + KINO.NAPIS_PO_GLOSIE; recenzja kinowa r1, P7) i ta minęła: wtedy -1 (pusto). Harmonogram kroków
  // i oś z tekstu nie mają `gasnie`, więc zachowują się jak dawniej.
  function indeksNapisu(h, t) {
    if (!h.length) return -1;
    for (var i = 0; i < h.length; i++) if (t < h[i].koniec) return i;
    var o = h[h.length - 1];
    return o.gasnie != null && t >= o.gasnie ? -1 : h.length - 1;
  }
  function czasKroku(zdania) {
    var h = harmonogramNapisow(zdania);
    return (h.length ? h[h.length - 1].koniec : 0) + KINO.ODDECH_PO_NAPISACH;
  }
  // Dron (opcjonalny dźwięk): niski ton rosnący z krokiem, 46 → 92 Hz (oktawa na całą opowieść).
  function czestotliwoscDronu(krok, liczba) {
    var u = liczba > 1 ? (ograniczKrok(krok, liczba) - 1) / (liczba - 1) : 0;
    return 46 * Math.pow(2, u);
  }

  /* ---------- rozsuwanie etykiet ----------
     Wejście: prostokąty {x,y,w,h} w kolejności ważności (null = etykieta niewidoczna). Pierwsza zostaje; każda
     następna, jeśli nachodzi na już ułożone, jest przesuwana TYLKO w pionie o najmniejszy skok, który kończy kolizję. */
  function _nachodza(a, b, luz) { return a.x < b.x + b.w + luz && b.x < a.x + a.w + luz && a.y < b.y + b.h + luz && b.y < a.y + a.h + luz; }
  // `granice.przeszkody` = prostokąty, których etykiety nie zakrywają (np. nawigacja na kadrze); same się nie ruszają,
  // a etykieta bez miejsca w pionie szuka go w poziomie (tylko z przeszkodami — bez nich układ jak dawniej).
  function rozsunEtykiety(prost, granice) {
    var ulozone = (granice && granice.przeszkody || []).filter(Boolean).map(function (q) { return { x: q.x, y: q.y, w: q.w, h: q.h }; });
    var out = [], LUZ = 2, H = granice && granice.h > 0 ? granice.h : Infinity, Wd = granice && granice.w > 0 ? granice.w : Infinity;
    var przeszkody = ulozone.length > 0;
    for (var i = 0; i < prost.length; i++) {
      var p = prost[i];
      if (!p) { out.push(null); continue; }
      var r = { x: p.x, y: p.y, w: p.w, h: p.h };
      var kandydaci = [r.y];
      for (var j = 0; j < ulozone.length; j++) { kandydaci.push(ulozone[j].y + ulozone[j].h + LUZ + 1, ulozone[j].y - r.h - LUZ - 1); }
      kandydaci.sort(function (a, b) { return Math.abs(a - p.y) - Math.abs(b - p.y); });
      var wolne = false;
      for (var k = 0; k < kandydaci.length; k++) {
        var y = kandydaci[k];
        if (y < 0 || y + r.h > H) continue;
        var kol = false;
        for (var m = 0; m < ulozone.length && !kol; m++) kol = _nachodza({ x: r.x, y: y, w: r.w, h: r.h }, ulozone[m], LUZ);
        if (!kol) { r.y = y; wolne = true; break; }
      }
      // z przeszkodami (nawigacja na kadrze): gdy w pionie nie ma miejsca, etykieta przesuwa się w poziomie na swojej wysokości
      if (!wolne && przeszkody) {
        var xs = [];
        for (var q = 0; q < ulozone.length; q++) xs.push(ulozone[q].x - r.w - LUZ - 1, ulozone[q].x + ulozone[q].w + LUZ + 1);
        xs.sort(function (a, b) { return Math.abs(a - p.x) - Math.abs(b - p.x); });
        for (var c = 0; c < xs.length; c++) {
          if (xs[c] < 0 || xs[c] + r.w > Wd) continue;
          var kx = false;
          for (var m2 = 0; m2 < ulozone.length && !kx; m2++) kx = _nachodza({ x: xs[c], y: p.y, w: r.w, h: r.h }, ulozone[m2], LUZ);
          if (!kx) { r.x = xs[c]; r.y = p.y; break; }
        }
      }
      ulozone.push(r); out.push(r);
    }
    return out;
  }

  /* ---------- Ryc. 4: dwa zachowania pierścienia (schemat, nie pomiar) ---------- */
  var RYC4 = { F_FALI: 100, F_MIN: 5, F_MAX: 195, MOC_MAX: 6 };
  function strefaPierscienia(fObrotu) {
    if (fObrotu < RYC4.F_FALI) return 'pochlania';
    if (fObrotu > RYC4.F_FALI) return 'wzmacnia';
    return 'prog';
  }
  function pozycjaNaOsi(f) {
    var u = (f - RYC4.F_MIN) / (RYC4.F_MAX - RYC4.F_MIN);
    return u < 0 ? 0 : (u > 1 ? 1 : u);
  }
  function przemiatanie(u) {
    var k = u < 0 ? 0 : (u > 1 ? 1 : u);
    return RYC4.F_MIN + (RYC4.F_MAX - RYC4.F_MIN) * k;
  }
  function skretOdbitej(fObrotu) { return fObrotu > RYC4.F_FALI ? -1 : 1; }
  // Amplituda rysowanej fali odbitej względem wejściowej. DWA STANY, nie krzywa: artykuł podaje tylko
  // „słabnie” poniżej progu i „moc nawet ×6” powyżej (amplituda = √mocy). Wartość „słabnie” jest umowna.
  function amplitudaUmowna(fObrotu) {
    var s = strefaPierscienia(fObrotu);
    if (s === 'pochlania') return 0.55;
    if (s === 'wzmacnia') return Math.sqrt(RYC4.MOC_MAX);
    return 1;
  }

  /* ---------- Ryc. 5: ułamek masy zamieniany w energię ---------- */
  var RYC5 = [
    { id: 'uran', nazwa: 'rozszczepienie uranu', procent: 0.1, opis: 'ok. 0,1%' },
    { id: 'slonce', nazwa: 'synteza wodoru w Słońcu', procent: 0.7, opis: 'ok. 0,7%' },
    { id: 'dziura', nazwa: 'wirująca czarna dziura', procent: 29, opis: 'do 29%' }
  ];
  function ulamekObrotu() { return 1 - 1 / Math.SQRT2; }
  function dlugosciSlupkow(maks) {
    var m = Math.max.apply(null, RYC5.map(function (z) { return z.procent; }));
    return RYC5.map(function (z) { return maks * z.procent / m; });
  }
  function ileRazy(idA, idB) {
    var a = RYC5.filter(function (z) { return z.id === idA; })[0];
    var b = RYC5.filter(function (z) { return z.id === idB; })[0];
    return (a && b && b.procent > 0) ? a.procent / b.procent : NaN;
  }

  /* ---------- walidacja definicji zjawiska ---------- */
  function liczZdania(akapity) {
    var n = 0;
    (akapity || []).forEach(function (a) {
      var m = String(a).match(ZDANIE_RE) || [];
      m.forEach(function (z) { if (z.trim()) n++; });
    });
    return n;
  }
  function _trojka(v) { return Array.isArray(v) && v.length === 3 && v.every(function (x) { return typeof x === 'number' && isFinite(x); }); }
  /* ---------- film: jeden seans z przejściami (spec docs/superpowers/specs/2026-11-19-zjawiska-film-design.md) ----------
     Krok i zajmuje [start, koniec). Przejście DO kroku i trwa `czas` i jest wyśrodkowane na `start` (chwila zmiany
     zawartości): połowa w oddechu poprzedniego kroku, połowa w nowym. Napisy kroku startują po przejściu, a kończą
     się co najmniej ODDECH_PO_NAPISACH przed końcem kroku. Ruch kamery kroku przy przejściu ciągłym (dojazd,
     przenikanie, most) zaczyna się z początkiem przejścia — schodzi z pozy końcowej poprzedniego ujęcia (jak `pose`
     w kino.js) — więc wymiana zawartości wypada w ruchu, nie w bezruchu. Ruch trwa do początku następnego przejścia,
     rozciągnięty najwyżej ×ROZCIAGNIECIE_MAX; dalej kamera trzyma kadr. */
  var TYPY_PRZEJSC = ['dojazd', 'ciecie', 'przenikanie', 'most', 'przelot', 'czern'];
  var CIAGLE = { dojazd: true, przenikanie: true, most: true };
  // Przejście z kroku a do b: pole `b.przejscie` (typ albo {typ, czas?, napis?, cisza?}) albo domyślne (ta sama scena =
  // dojazd, inna = czerń — dzisiejsze zachowanie widoku, więc zjawisko bez danych dostaje film bez zmian). Czerń na granicy
  // rozdziałów (`czesc`) bez własnego napisu dostaje planszę rozdziału: napis = `b.czesc`, czas ≥ PLANSZA.
  function przejscieKroku(a, b) {
    if (!a) return { typ: 'start', czas: 0, napis: null };
    var p = b && b.przejscie, typ, czas, napis = null;
    if (p && typeof p === 'object') { typ = p.typ; czas = p.czas; napis = p.napis || null; }
    else typ = p || (czyCiecie(a.scena, b.scena) ? 'czern' : 'dojazd');
    var plansza = typ === 'czern' && (napis || (a.czesc && b.czesc && a.czesc !== b.czesc));
    if (plansza && !napis) napis = b.czesc;
    if (!(czas >= 0)) czas = plansza ? KINO.PLANSZA : KINO.PRZEJSCIE[typ];
    var o = { typ: typ, czas: czas, napis: napis };
    if (p && p.cisza) o.cisza = true;          // pełna cisza dźwięku na czas przejścia (celowe czernie)
    return o;
  }
  // Stabilny identyfikator wersu (nazwa nagrania lektora): `<id zjawiska>/<klucz kroku albo k<nr kroku od 1>>/<nr>`.
  // `zrodlo` = indeks zdania narracji (od 0; numer = indeks + 1) albo 'r<nr>' (wers ramki, nr od 1: najpierw zdania
  // `ramka.tekst`, potem `ramka.punkty`). Separator `/`, bo `nazwaPliku` (scripts/lib/lektor.mjs) zamienia go na `_`.
  // Zły argument = wyjątek, bez wartości zastępczej.
  function idWersu(def, i, zrodlo) {
    if (!def || typeof def.id !== 'string' || !def.id) throw new Error('idWersu: definicja bez id');
    if (!Array.isArray(def.kroki) || !(i >= 0 && i % 1 === 0 && i < def.kroki.length)) throw new Error('idWersu: krok ' + i + ' poza def.kroki');
    var k = def.kroki[i], czlon = k && k.klucz ? String(k.klucz) : 'k' + (i + 1), koncowka;
    if (typeof zrodlo === 'number' && zrodlo >= 0 && zrodlo % 1 === 0) koncowka = String(zrodlo + 1);
    else if (typeof zrodlo === 'string' && /^r[1-9]\d*$/.test(zrodlo)) koncowka = zrodlo;
    else throw new Error('idWersu: zły zrodlo ' + JSON.stringify(zrodlo) + ' (indeks zdania od 0 albo "r<nr>")');
    return def.id + '/' + czlon + '/' + koncowka;
  }
  // Wersy kroku w filmie: [{tekst, ramka, zrodlo, id?}] — `ramka` = wers zastrzeżenia (widok styluje go jako ramkę),
  // `zrodlo` = indeks zdania narracji (ramka: null / 'ramka' przy pierwszym zdaniu), `id` = identyfikator wersu (idWersu),
  // gdy podano `def` i indeks kroku `i` (dwuargumentowe wywołanie zwraca pola jak dawniej, bez `id`).
  // 'pelna' = jak kroki (narracja + ramka z punktami); 'skrot' = zdania wybrane w `film.wersy` (indeksy zdań narracji)
  // + tekst ramki (zastrzeżenia zostają; mają te same id co w wersji pełnej); bez wyboru skrót = pełna.
  function wersyFilmu(k, dlugosc, def, i) {
    var zd = podzielNaZdania(k.narracja), wybor = dlugosc === 'skrot' && k.film && Array.isArray(k.film.wersy);
    var idx = wybor ? k.film.wersy.filter(function (j) { return zd[j] != null; }) : zd.map(function (_, j) { return j; });
    var z = function (src) { return def ? idWersu(def, i, src) : undefined; };
    var out = idx.map(function (j) { var w = { tekst: zd[j], ramka: false, zrodlo: j }; if (def) w.id = z(j); return w; });
    if (k.ramka) {
      var r = podzielNaZdania([k.ramka.tekst || '']);
      if (!wybor) r = r.concat(k.ramka.punkty || []);
      r.forEach(function (t, j) {
        var w = { tekst: t, ramka: true, zrodlo: j ? null : 'ramka' };   // kotwica 'ramka' = jej pierwsze zdanie
        if (def) w.id = z('r' + (j + 1));
        out.push(w);
      });
    }
    return out;
  }
  // Wszystkie wersy do nagrania: [{id, tekst, wymowa}] — każde zdanie narracji i każdy wers ramki (zdania `ramka.tekst`,
  // potem `ramka.punkty`) wszystkich kroków, w kolejności kroków. `wymowa` = `krok.wymowa[indeks zdania]` albo
  // `krok.wymowa['r<nr>']` (tekst dla syntezatora), a bez niej undefined.
  function wersyDoNagran(def) {
    var out = [];
    def.kroki.forEach(function (k, i) {
      var wym = k.wymowa || {};
      podzielNaZdania(k.narracja).forEach(function (t, j) { out.push({ id: idWersu(def, i, j), tekst: t, wymowa: wym[String(j)] }); });
      if (k.ramka) {
        podzielNaZdania([k.ramka.tekst || '']).concat(k.ramka.punkty || []).forEach(function (t, j) {
          out.push({ id: idWersu(def, i, 'r' + (j + 1)), tekst: t, wymowa: wym['r' + (j + 1)] });
        });
      }
    });
    return out;
  }
  // Znaki tekstu, których lektor nie przeczyta: wszystko poza literami łacińskimi i polskimi, cyframi, spacją (U+0020)
  // i `,.;:?!…„”"()–—-`. Celowo bez \p{L} (λ to nie litera dla lektora). Każde wystąpienie, w kolejności.
  var CZYTELNY_ZNAK = /^[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9 ,.;:?!…„”"()–—-]$/;
  function znakiBezWymowy(tekst) {
    return Array.from(String(tekst)).filter(function (c) { return !CZYTELNY_ZNAK.test(c); });
  }
  // Czas nagrania wersu z mapy `czasy` ({id: s}): tylko liczba skończona > 0 jest nagraniem, inaczej 0.
  function czasNagrania(czasy, id) {
    var v = czasy && id != null ? czasy[id] : undefined;
    return typeof v === 'number' && isFinite(v) && v > 0 ? v : 0;
  }
  // Wersy rozpisane w czasie od chwili t0 (harmonogram napisów): [{tekst, ramka, zrodlo, id?, start, koniec}].
  // Wers z nagraniem (`czasy[id] > 0`) trwa nagranie + KINO.PAUZA_LEKTORA, pozostałe jak czasCzytania; kolejne stoją jeden za drugim.
  // Wers z nagraniem niesie też `gasnie` = koniec nagrania + KINO.NAPIS_PO_GLOSIE (indeksNapisu: napis ostatniego wersu
  // kroku nie wisi w ciszy po głosie); wers bez nagrania pola nie ma (obiekt jak dawniej).
  function rozpiszWersy(wersy, t0, czasy) {
    var acc = 0;   // suma od 0 i dopiero + t0 — bit w bit jak dawne t0 + harmonogramNapisow
    return wersy.map(function (w) {
      var n = czasNagrania(czasy, w.id), dur = n ? n + KINO.PAUZA_LEKTORA : czasCzytania(w.tekst);
      var o = { tekst: w.tekst, ramka: w.ramka, zrodlo: w.zrodlo, start: t0 + acc, koniec: t0 + (acc + dur) };
      if (n) o.gasnie = t0 + (acc + n + KINO.NAPIS_PO_GLOSIE);
      if (w.id != null) o.id = w.id;
      acc += dur;
      return o;
    });
  }
  // Zdarzenia sceny przypięte do wersów: `k.zdarzenia = {nazwa: {wers, po?}}` (wers = indeks zdania narracji albo 'ramka', po = s
  // od początku wersu) → {nazwa: chwila} w czasie rozpisanych `wersy`; null, gdy krok nie ma zdarzeń. Wers pominięty
  // w skrócie nie daje zdarzenia — sprawdzZjawisko pilnuje, żeby `film.wersy` zawierało każdy wers z kotwicą.
  function chwileZdarzen(k, wersy) {
    if (!k.zdarzenia) return null;
    var out = {};
    Object.keys(k.zdarzenia).forEach(function (n) {
      var z = k.zdarzenia[n], w = wersy.find(function (x) { return x.zrodlo === z.wers; });
      if (w) out[n] = w.start + (z.po || 0);
    });
    return out;
  }
  // Tryb kroków: zdarzenia w czasie od wejścia w krok (napisy pełnej narracji od 0, jak w widoku).
  function zdarzeniaKroku(k) { return chwileZdarzen(k, rozpiszWersy(wersyFilmu(k, 'pelna'), 0)); }
  // Chwile zdarzeń w innym czasie: t' = t·skala + d (null zostaje null).
  function przesunZdarzenia(zd, d, skala) {
    if (!zd) return null;
    var out = {}, s = skala == null ? 1 : skala;
    for (var n in zd) out[n] = zd[n] * s + d;
    return out;
  }
  // Najkrótsze przejście ciągłe, przy którym obrót kierunku patrzenia nie przekracza 90% limitu (70°/s, most 35°/s).
  // Mierzone symulacją mieszania (kamera obiega strefę, cel liniowo — sam kąt między kierunkami zaniża obrót),
  // z najszybszym możliwym ruchem ujęcia B (bez rozciągnięcia). Kandydaci rosną od czasu domyślnego.
  var OBROT_MAX = 70, OBROT_MOST = 35;
  function _kierunek(p) { return [p.cel[0] - p.poz[0], p.cel[1] - p.poz[1], p.cel[2] - p.poz[2]]; }
  function _katMiedzy(a, b) {
    var na = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), nb = Math.sqrt(b[0] * b[0] + b[1] * b[1] + b[2] * b[2]);
    return Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb || 1)))) * 180 / Math.PI;
  }
  function _mieszajPoze(a, p, w, s) {
    return { poz: mieszajWokol(a.poz, p.poz, w, s), cel: mieszaj3(a.cel, p.cel, w), fov: a.fov + (p.fov - a.fov) * w,
      komp: [a.komp[0] + (p.komp[0] - a.komp[0]) * w, a.komp[1] + (p.komp[1] - a.komp[1]) * w],
      przechyl: a.przechyl + (p.przechyl - a.przechyl) * w };
  }
  // Ujęcia kroku w kolejności: `ujecie` i opcjonalne `drugieUjecie` ({od: {wers, po}, …pola ujęcia}) — film przechodzi
  // w drugie dojazdem od kotwicy wersu (długi kadr bez postoju); tryb kroków pokazuje pierwsze.
  function ujeciaKroku(k) { return k.drugieUjecie ? [k.ujecie, k.drugieUjecie] : [k.ujecie]; }
  function pozaKoncowa(k) { var u = ujeciaKroku(k); return stanUjecia(u[u.length - 1], 1); }
  // Most: w połowie przejścia zawartość jest zgaszona i widać same gwiazdy (w nieskończoności), więc pozycja przeskakuje
  // niewidocznie, a kierunek patrzenia obraca się po wielkim kole — czas mostu zależy tylko od kąta między ujęciami,
  // nie od odległości ich celów (liniowe mieszanie celu z nieba łąki ku Ziemi wychylało kierunek i wydłużało most do 12 s).
  function _mieszajMost(a, p, w) {
    var r = _mieszajPoze(a, p, w, null), b = w < 0.5 ? a : p, l = _dyst(a.poz, a.cel) + (_dyst(p.poz, p.cel) - _dyst(a.poz, a.cel)) * w;
    var d = _slerp(_norm(_kierunek(a)), _norm(_kierunek(p)), w);
    r.poz = b.poz.slice(); r.cel = [b.poz[0] + d[0] * l, b.poz[1] + d[1] * l, b.poz[2] + d[2] * l];
    return r;
  }
  function _mieszajPrzejscie(typ, a, p, w, s) { return typ === 'most' ? _mieszajMost(a, p, w) : _mieszajPoze(a, p, w, s); }
  function czasPrzejsciaCiaglego(krokA, krokB, typ, domyslny) {
    var limit = 0.9 * (typ === 'most' ? OBROT_MOST : OBROT_MAX), a = pozaKoncowa(krokA), s = krokB.strefa || krokA.strefa || null;
    var kandydaci = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5].map(function (x) { return x * domyslny; });
    for (var c = 0; c < kandydaci.length; c++) {
      var czas = kandydaci[c], dt = 1 / 120, prev = null, ok = true;
      for (var t = 0; t <= czas + 1e-9 && ok; t += dt) {
        var p = _mieszajPrzejscie(typ, a, stanUjecia(krokB.ujecie, postepUjecia(t, krokB.ujecie.czas)), wygladz(t / czas), s), k = _kierunek(p);
        if (prev && _katMiedzy(prev, k) / dt > limit) ok = false;
        prev = k;
      }
      if (ok) return czas;
    }
    return kandydaci[kandydaci.length - 1];
  }
  function osCzasuFilmu(def, opcje) {
    var dl = (opcje && opcje.dlugosc) || 'pelna', czasy = opcje && opcje.czasy != null ? opcje.czasy : null, lektor = false;
    if (czasy !== null && (typeof czasy !== 'object' || Array.isArray(czasy) || Object.getPrototypeOf(czasy) !== Object.prototype && Object.getPrototypeOf(czasy) !== null)) throw new Error('osCzasuFilmu: czasy ma być zwykłym obiektem {id: sekundy}');
    var K = def.kroki, out = [], t = 0, tony = tonyKrokow(def);
    var P = K.map(function (k, i) {
      var p = przejscieKroku(i ? K[i - 1] : null, k), jawny = k.przejscie && typeof k.przejscie === 'object' && k.przejscie.czas != null;
      if (CIAGLE[p.typ] && !jawny) p.czas = czasPrzejsciaCiaglego(K[i - 1], k, p.typ, p.czas);
      return p;
    });
    for (var i = 0; i < K.length; i++) {
      var start = t, c = P[i].czas, ws = start + c / 2;
      var wersy = rozpiszWersy(wersyFilmu(K[i], dl, def, i), ws, czasy);
      if (wersy.some(function (w) { return czasNagrania(czasy, w.id) > 0; })) lektor = true;
      var tekstKoniec = wersy.length ? wersy[wersy.length - 1].koniec : ws;
      var ruchStart = start - (CIAGLE[P[i].typ] ? c / 2 : 0);
      var nast = P[i + 1], lead = nast && CIAGLE[nast.typ] ? nast.czas / 2 : 0, uj = K[i].ujecie;
      var rozciagnij = function (od, dokad, u) { return Math.min(Math.max(dokad - od, u.czas), KINO.ROZCIAGNIECIE_MAX * u.czas); };
      var u2 = K[i].drugieUjecie, t2 = u2 ? chwileZdarzen({ zdarzenia: { od: u2.od } }, wersy).od : undefined;
      var koniec = Math.max(tekstKoniec + KINO.ODDECH_PO_NAPISACH, ruchStart + uj.czas + lead);
      var drugie = null, ruchKoniec = koniec - lead;          // pierwsze ujęcie: do następnego kroku albo do dojazdu w drugie
      if (t2 != null) {
        koniec = Math.max(koniec, t2 + u2.czas + lead); ruchKoniec = t2 + KINO.DOJAZD;
        drugie = { start: t2, czas: rozciagnij(t2, koniec - lead, u2) };
      }
      var ruchCzas = rozciagnij(ruchStart, ruchKoniec, uj);
      var zd = chwileZdarzen(K[i], wersy);   // czas filmu (zestawy, akcenty) i czas kroku (krok/animuj sceny)
      out.push({ krok: i + 1, start: start, koniec: koniec, przejscie: P[i], wersy: wersy, zdarzenia: zd, zdarzeniaKroku: przesunZdarzenia(zd, -start),
        ruch: { start: ruchStart, czas: ruchCzas }, drugie: drugie, ton: tony[i] });
      t = koniec;
    }
    var wynik = { dlugosc: dl, kroki: out, calosc: t, lektor: lektor }, zk = zakonczenieFilmu(def);
    if (zk && out.length) {
      // zakończenie (recenzja kinowa r1, P1): ostatni krok trwa dłużej — kadr trzyma się `trzymaj` s po ostatnim wersie
      // (nie krócej niż dawny koniec kroku: ruch kamery i oddech po napisach zostają), potem czerń przez `czern` s
      var ost = out[out.length - 1], ow = ost.wersy[ost.wersy.length - 1], poWersie = ow ? ow.koniec : ost.start;
      var czernOd = Math.max(ost.koniec, poWersie + zk.trzymaj);
      if (ow && ow.gasnie == null) ow.gasnie = ow.koniec;   // napis zgaszony w zakończeniu także na osi z tekstu
      ost.koniec = czernOd + zk.czern;
      wynik.calosc = ost.koniec;
      wynik.zakonczenie = { trzymaj: zk.trzymaj, czern: zk.czern, poWersie: poWersie, czernOd: czernOd, koniec: ost.koniec };
    }
    return wynik;
  }
  // Zakończenie filmu z definicji: `def.film.zakonczenie = { trzymaj: s ≥ 0, czern: s > 0 }` → ta para albo null (bez
  // deklaracji film kończy się jak dawniej: na końcu ostatniego kroku, bez czerni). Zła wartość = wyjątek.
  function _zakonczenieZle(zk) {
    return !zk || typeof zk !== 'object' || Array.isArray(zk) || !(typeof zk.trzymaj === 'number' && isFinite(zk.trzymaj) && zk.trzymaj >= 0) ||
      !(typeof zk.czern === 'number' && isFinite(zk.czern) && zk.czern > 0);
  }
  function zakonczenieFilmu(def) {
    var zk = def && def.film && def.film.zakonczenie;
    if (zk == null) return null;
    if (_zakonczenieZle(zk)) throw new Error('osCzasuFilmu: film.zakonczenie ma być { trzymaj: s ≥ 0, czern: s > 0 }, jest ' + JSON.stringify(zk));
    return { trzymaj: zk.trzymaj, czern: zk.czern };
  }
  // Krycie czerni zakończenia w chwili t filmu: 0 przed `czernOd` i w filmie bez zakończenia, potem rośnie monotonicznie
  // (wygładzone) do 1 na końcu filmu. Obraz (czerń klatki) i dźwięk (mikserFilmu) gasną razem.
  function czernZakonczenia(os, t) {
    var z = os && os.zakonczenie;
    if (!z || !(t > z.czernOd)) return 0;
    return wygladz((t - z.czernOd) / (z.koniec - z.czernOd));
  }
  // Ile wersów ma wpis w czasy.json, ale nagranie nie jest aktualne (`aktualne` = GeologiaLektor.aktualne(wersy, czasyJson)):
  // te wersy film pokazuje napisem w tempie tekstu, bez głosu (widok ostrzega raz, gdy > 0). Wers bez wpisu się nie liczy.
  function nieaktualneNagrania(wersy, czasyJson, aktualne) {
    var wpisy = czasyJson && czasyJson.wersy || {}, a = aktualne || {};
    return (wersy || []).filter(function (w) { return Object.prototype.hasOwnProperty.call(wpisy, w.id) && !Object.prototype.hasOwnProperty.call(a, w.id); }).length;
  }
  // Wersy dla odtwarzacza lektora w kroku i (0-based) osi `os`: [{id, start, koniec}] kroku i i następnego, tylko te
  // z nagraniem AKTUALNYM (id w `czasy`, czas > 0) — wers bez wpisu idzie napisem bez głosu (inaczej odtwarzacz
  // zagrałby stare nagranie pod nowym napisem). Czasy filmu z osi (koniec = nagranie + KINO.PAUZA_LEKTORA).
  function wersyLektora(os, i, czasy) {
    var out = [];
    for (var j = i; j <= i + 1 && j < os.kroki.length; j++) {
      if (j < 0) continue;
      os.kroki[j].wersy.forEach(function (w) { if (czasNagrania(czasy, w.id) > 0) out.push({ id: w.id, start: w.start, koniec: w.koniec }); });
    }
    return out;
  }
  // Chwila t filmu → krok wg zawartości (i, 0-based), czas w kroku i przejście w toku ({do, f ∈ [0,1), typ}).
  function lokalizujFilm(os, t) {
    var K = os.kroki, i = 0;
    while (i < K.length - 1 && t >= K[i + 1].start) i++;
    var prz = null;
    for (var j = i; j <= i + 1 && j < K.length; j++) {
      var c = K[j].przejscie.czas, a = K[j].start - c / 2;
      if (c > 0 && t >= a && t < a + c) prz = { do: j, f: (t - a) / c, typ: K[j].przejscie.typ };
    }
    return { i: i, krok: i + 1, tKrok: t - K[i].start, przejscie: prz, wers: indeksNapisu(K[i].wersy, t) };
  }
  // Stan obrazu w fazie przejścia f (0 = początek, 0,5 = zmiana zawartości, 1 = koniec): czerń, udział nowej
  // zawartości, widoczność zawartości (most zostawia same gwiazdy) i smuga przelotu — wszystko w [0,1].
  function stanPrzejscia(typ, f) {
    f = f < 0 ? 0 : (f > 1 ? 1 : f);
    var szczyt = wygladz(1 - Math.abs(2 * f - 1));
    var o = { czern: 0, miks: f < 0.5 ? 0 : 1, zawartosc: 1, warp: 0, szczyt: szczyt };
    if (typ === 'czern') o.czern = szczyt;
    else if (typ === 'przenikanie') o.miks = wygladz(f);
    else if (typ === 'most') o.zawartosc = f < 0.35 ? 1 - wygladz(f / 0.35) : (f > 0.65 ? wygladz((f - 0.65) / 0.35) : 0);
    else if (typ === 'przelot') { o.warp = szczyt; o.zawartosc = 1 - 0.6 * szczyt; }
    return o;
  }
  // Obraz klatki bez przejścia: jedna scena kroku i, etykiety w pełni.
  function obrazJednej(i, czern) { return { sceny: [{ i: i, gwiazdy: false }], miks: 1, warp: 0, czern: czern || 0, etykiety: 1 }; }
  // Co rysuje klatka przejścia z kroku iA do iB w fazie f. `sceny` w kolejności renderu — krok zawartości (iA przed
  // zmianą, iB po) ZAWSZE ostatni (po renderze w scenie zostaje on: etykiety DOM liczą się z jego obiektów); `miks` =
  // udział ostatniej sceny w obrazie; `gwiazdy` = sam zestaw gwiazdy. Przenikanie = oba kroki naraz; most = krok gaśnie
  // do samych gwiazd i nowy się z nich wyłania; przelot = smuga `warp`. `etykiety` = krycie etykiet DOM (gasną ku
  // zmianie zawartości i wracają). Bez passu obrazu (słaby sprzęt) jedna scena: przenikanie → przygaszenie do 0,6,
  // most i przelot → czerń (spec §3 p. 6).
  function obrazPrzejscia(typ, f, iA, iB, zPassem) {
    var s = stanPrzejscia(typ, f), biez = f < 0.5 ? iA : iB, inny = biez === iA ? iB : iA;
    var o = obrazJednej(biez, s.czern);
    o.etykiety = 1 - s.szczyt;
    if (!zPassem) {
      if (typ === 'przenikanie') o.czern = 0.6 * s.szczyt;
      else if (typ === 'most') o.czern = 1 - s.zawartosc;
      else if (typ === 'przelot') o.czern = s.szczyt;
      return o;
    }
    if (typ === 'przenikanie' && s.miks > 0 && s.miks < 1) {
      o.sceny = [{ i: inny, gwiazdy: false }, { i: biez, gwiazdy: false }];
      o.miks = biez === iB ? s.miks : 1 - s.miks;
    } else if (typ === 'most' && s.zawartosc < 1) {
      o.sceny = [{ i: biez, gwiazdy: true }, { i: biez, gwiazdy: false }];
      o.miks = s.zawartosc;
    } else o.warp = s.warp;
    return o;
  }
  /* ---------- ciągłość wielkości wspólnych dla kroków (glob, pierścień, słońce) ----------
     Pokazana = cel + przesunięcie. Skok celu (zmiana kroku: inna faza, prędkość, kierunek) przenosi różnicę do
     przesunięcia, które wygasa z czasem TAU — bez przeskoku obrazu; płynny ruch celu jest śledzony dokładnie (bez
     opóźnienia). dt = 0 (pauza, smoke, pierwsza scena przenikania) nie zmienia stanu: obie sceny przenikania widzą
     ten sam glob i to samo słońce. Pierwszy cel — bez przesunięcia. Próg skoku rośnie z dt (rzadkie klatki). */
  var TAU_CIAGLOSCI = 1.0, POKOLENIE = 0;
  // Przewinięcie filmu (skok w czasie) to nie zmiana kroku: następny odczyt każdego stanu ustawia się od razu na cel.
  function resetCiaglosci() { POKOLENIE++; }
  function _zawin(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function ciaglyKat(stan, cel, dt) {
    if (stan.pokazany == null || stan.pokolenie !== POKOLENIE) { stan.pokolenie = POKOLENIE; stan.cel = cel; stan.przes = 0; stan.pokazany = cel; return cel; }
    if (!(dt > 0)) return stan.pokazany;
    if (Math.abs(_zawin(cel - stan.cel)) > Math.max(0.15, dt)) stan.przes = _zawin(stan.pokazany - cel);
    stan.przes *= Math.exp(-dt / TAU_CIAGLOSCI);
    stan.cel = cel; stan.pokazany = cel + stan.przes;
    return stan.pokazany;
  }
  function _norm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function _obroc(v, os, k) {                 // Rodrigues: v obrócony o k wokół jednostkowej osi
    var c = Math.cos(k), s = Math.sin(k), d = (os[0] * v[0] + os[1] * v[1] + os[2] * v[2]) * (1 - c);
    return [v[0] * c + (os[1] * v[2] - os[2] * v[1]) * s + os[0] * d,
            v[1] * c + (os[2] * v[0] - os[0] * v[2]) * s + os[1] * d,
            v[2] * c + (os[0] * v[1] - os[1] * v[0]) * s + os[2] * d];
  }
  function ciaglyKierunek(stan, cel, dt) {
    cel = _norm(cel);
    if (!stan.pokazany || stan.pokolenie !== POKOLENIE) { stan.pokolenie = POKOLENIE; stan.cel = cel; stan.kat = 0; stan.os = [0, 1, 0]; stan.pokazany = cel; return cel.slice(); }
    if (!(dt > 0)) return stan.pokazany.slice();
    var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
    if (Math.acos(Math.max(-1, Math.min(1, dot(cel, stan.cel)))) > Math.max(0.1, dt)) {
      var p = stan.pokazany, x = [cel[1] * p[2] - cel[2] * p[1], cel[2] * p[0] - cel[0] * p[2], cel[0] * p[1] - cel[1] * p[0]];
      var xl = Math.sqrt(dot(x, x));
      stan.kat = Math.acos(Math.max(-1, Math.min(1, dot(cel, p))));
      stan.os = xl > 1e-9 ? [x[0] / xl, x[1] / xl, x[2] / xl] : _norm(Math.abs(cel[1]) < 0.9 ? [cel[2], 0, -cel[0]] : [0, -cel[2], cel[1]]);
    }
    stan.kat *= Math.exp(-dt / TAU_CIAGLOSCI);
    stan.cel = cel; stan.pokazany = _norm(_obroc(cel, stan.os, stan.kat));
    return stan.pokazany.slice();
  }

  // Hak podglądu przejść (smoke): kopia definicji z jednym typem przejścia w każdym kroku poza pierwszym.
  function zPrzejsciami(def, typ) {
    return Object.assign({}, def, { kroki: def.kroki.map(function (k, i) { return i ? Object.assign({}, k, { przejscie: typ }) : k; }) });
  }
  // Interpolacja pozycji wokół środka `s` (np. Ziemi): kierunek po łuku wielkiego koła, promień logarytmicznie —
  // tor nie przechodzi przez kulę, w którą liniowe `mieszaj3` potrafi wejść. Bez `s` = liniowo.
  // Kierunek po wielkim kole z jednostkowego uA do uB (e ∈ [0,1]); antypody — po dowolnym okręgu prostopadłym.
  function _slerp(uA, uB, e) {
    var om = Math.acos(Math.max(-1, Math.min(1, uA[0] * uB[0] + uA[1] * uB[1] + uA[2] * uB[2])));
    if (om < 1e-6) return uA.slice();
    if (Math.PI - om < 1e-6) {
      var n = _norm(Math.abs(uA[1]) < 0.9 ? [uA[2], 0, -uA[0]] : [0, -uA[2], uA[1]]), ca = Math.cos(Math.PI * e), sa = Math.sin(Math.PI * e);
      return [uA[0] * ca + n[0] * sa, uA[1] * ca + n[1] * sa, uA[2] * ca + n[2] * sa];
    }
    var so = Math.sin(om), wa = Math.sin((1 - e) * om) / so, wb = Math.sin(e * om) / so;
    return [uA[0] * wa + uB[0] * wb, uA[1] * wa + uB[1] * wb, uA[2] * wa + uB[2] * wb];
  }
  function mieszajWokol(a, b, e, s) {
    if (!s) return mieszaj3(a, b, e);
    if (!(e > 0)) return a.slice();
    if (e >= 1) return b.slice();
    var A = [a[0] - s[0], a[1] - s[1], a[2] - s[2]], B = [b[0] - s[0], b[1] - s[1], b[2] - s[2]];
    var rA = Math.sqrt(A[0] * A[0] + A[1] * A[1] + A[2] * A[2]), rB = Math.sqrt(B[0] * B[0] + B[1] * B[1] + B[2] * B[2]);
    if (rA < 1e-9 || rB < 1e-9) return mieszaj3(a, b, e);
    var uA = [A[0] / rA, A[1] / rA, A[2] / rA], uB = [B[0] / rB, B[1] / rB, B[2] / rB];
    var d = _slerp(uA, uB, e), r = rA * Math.pow(rB / rA, e);
    return [s[0] + d[0] * r, s[1] + d[1] * r, s[2] + d[2] * r];
  }
  // Poza kamery w chwili t filmu — deterministyczna (przewijanie, testy). Ruch kroku z jego ujęcia; przy przejściu
  // ciągłym przez czas przejścia schodzi z pozy końcowej poprzedniego ujęcia (pozycja wokół strefy kroku).
  function pozaFilmu(def, os, t) {
    var K = os.kroki, j = 0;
    for (var i = 0; i < K.length; i++) if (K[i].ruch.start <= t) j = i;
    var kr = K[j], k = def.kroki[j], p = stanUjecia(k.ujecie, postepUjecia(t - kr.ruch.start, kr.ruch.czas)), P = kr.przejscie;
    if (j > 0 && CIAGLE[P.typ] && P.czas > 0 && t < kr.ruch.start + P.czas) {
      var f = (t - kr.ruch.start) / P.czas;
      p = _mieszajPrzejscie(P.typ, pozaKoncowa(def.kroki[j - 1]), p, wygladz(f), k.strefa || def.kroki[j - 1].strefa || null);
      if (P.typ === 'most' && stanPrzejscia('most', f).zawartosc === 0) p.bezPozycji = true;   // same gwiazdy: pozycja niewidoczna
    }
    var d = kr.drugie;
    if (d && t >= d.start) {             // drugie ujęcie: dojazd z bieżącej pozy pierwszego przez KINO.DOJAZD
      var p2 = stanUjecia(k.drugieUjecie, postepUjecia(t - d.start, d.czas)), e = (t - d.start) / KINO.DOJAZD;
      p = e >= 1 ? p2 : _mieszajPoze(p, p2, wygladz(e), k.strefa || null);
    }
    return p;
  }

  /* ---------- dźwięk filmu (spec 2026-11-19-zjawiska-film-design §5): zegar i mikser — czyste, deterministyczne ---------- */
  var DZWIEK = {
    MASTER: 0.45,             // głośność całości (≤ 0,5, za kompresorem)
    WYPRZEDZENIE: 1.2,        // nowy akord wchodzi tyle s przed zmianą zawartości (dźwięk prowadzi obraz)
    WIATR_PRZED: 1.5,         // wiatr sceny wraca/gaśnie tyle s przed obrazem
    POD_LEKTOREM: 0.5,        // podkład pod lektorem stale ciszej o 6 dB (mnożnik głośności, gdy `os.lektor`)
    CISZA: 3,                 // pełna cisza po kotwicy `zdarzenia.cisza` [s]
    PLAN: 0.15,               // planista akcentów: wyprzedzenie względem zegara filmu [s]
    WSTECZ: 0.25,             // planista: najdalej tyle s za zegarem zaczyna się okno (spóźnione akcenty grają od razu)
    FILTR: 900,               // otwarcie filtra padu [Hz]; czerń przejścia zamyka go do 15%
    POLTONY_NA_DEKADE: 4,     // „winda”: półtony na dziesięciokrotną wysokość orbity (160 km = 0)
    TONACJE: [0, -2, 3, -3, -4, 2, -1, 4, -3, 1]   // rozdziały bez wysokości w tytule; ostatni wraca do 0 (klamra)
  };
  // Wysokość orbity z tytułu rozdziału (część przed „ · ”, np. „600 do 39 700 km”) → [min, max] km albo null.
  // Tytuł rozdziału „głowa · tytuł” (np. „1957 · Pierwsza kula”) → {glowa, tytul}; bez separatora glowa = ''.
  function czescNapisu(czesc) {
    var c = String(czesc || '').split(' · ');
    return c.length > 1 ? { glowa: c[0], tytul: c.slice(1).join(' · ') } : { glowa: '', tytul: c[0] };
  }
  function wysokoscRozdzialu(czesc) {
    var glowa = czescNapisu(czesc).glowa;
    if (!/km/.test(glowa)) return null;
    var liczby = (glowa.match(/\d{1,3}(?: \d{3})+|\d+/g) || []).map(function (x) { return Number(x.replace(/ /g, '')); });
    return liczby.length ? [Math.min.apply(null, liczby), Math.max.apply(null, liczby)] : null;
  }
  // „Winda”: wysokość [km] → półtony nad parterem (log, więc umie zejść: GEO 9,4 → Mołnija 5,9 → słoneczna 2,5).
  function tonWindy(km) { return DZWIEK.POLTONY_NA_DEKADE * Math.log(Math.max(km, 1) / 160) / Math.LN10; }
  // Ton (półtony od D2) każdego kroku: rozdział z wysokością → winda (środek geometryczny zakresu), inny → tonacja
  // rozdziału z listy, ostatni rozdział → 0 (klamra z pierwszym).
  function tonyKrokow(def) {
    var rozdz = [], tony = [];
    def.kroki.forEach(function (k) { if (rozdz.indexOf(k.czesc) < 0) rozdz.push(k.czesc); });
    def.kroki.forEach(function (k) {
      var r = rozdz.indexOf(k.czesc), h = wysokoscRozdzialu(k.czesc);
      tony.push(h ? tonWindy(Math.sqrt(h[0] * h[1])) : (r === rozdz.length - 1 ? 0 : DZWIEK.TONACJE[r % DZWIEK.TONACJE.length]));
    });
    return tony;
  }
  // Cele dźwięku w chwili t filmu: {glosnosc, filtr, ton, wiatr, przelot, pasmo}. Głośność ×POD_LEKTOREM, gdy oś ma lektora
  // (`os.lektor`; w ciszy zostaje 0); bez ściszania przy pojedynczych wersach (dałoby pompowanie); ton i wiatr z chwili przesuniętej o wyprzedzenie, filtr i smuga z bieżącego przejścia.
  function mikserFilmu(def, os, t) {
    var lok = lokalizujFilm(os, t), K = os.kroki;
    var ton = K[lokalizujFilm(os, t + DZWIEK.WYPRZEDZENIE).i].ton;
    var kw = def.kroki[lokalizujFilm(os, t + DZWIEK.WIATR_PRZED).i];
    var p = lok.przejscie, st = p ? stanPrzejscia(p.typ, p.f) : null, zd = K[lok.i].zdarzenia;
    var cisza = (p && K[p.do].przejscie.cisza) || (zd && zd.cisza != null && t >= zd.cisza && t < zd.cisza + DZWIEK.CISZA);
    var cz = czernZakonczenia(os, t);        // zakończenie filmu: podkład gaśnie razem z obrazem (bez zakończenia 0)
    return {
      glosnosc: cisza ? 0 : DZWIEK.MASTER * (os.lektor ? DZWIEK.POD_LEKTOREM : 1) * (1 - cz),
      filtr: DZWIEK.FILTR * (1 - 0.85 * Math.max(st ? st.czern : 0, cz)),
      ton: ton,
      wiatr: kw.dzwiek && kw.dzwiek.wiatr ? kw.dzwiek.wiatr : 0,
      przelot: st && p.typ === 'przelot' ? st.warp : 0,
      pasmo: p && p.typ === 'przelot' ? 300 + 2700 * p.f : 300
    };
  }
  // Zegar filmu: t ∈ [0, calosc], pauza, przewinięcie. Bez mistrza t rośnie o dt klatki (obcięte do 1 s — długa przerwa
  // nie przeskakuje filmu); z mistrzem (`teraz()` → s, np. currentTime dźwięku) t = kotwica + (teraz − kotwica mistrza),
  // więc obraz idzie za dźwiękiem; pauza, wznowienie i przewinięcie tylko przestawiają kotwice.
  function zegarFilmu(calosc) {
    var z = { t: 0, pauza: false, calosc: calosc, mistrz: null }, m0 = 0, t0 = 0;
    function kotwicz() { if (z.mistrz) { m0 = z.mistrz.teraz(); t0 = z.t; } }
    z.krok = function (dt) {
      if (z.pauza) return z.t;
      var nowy = z.mistrz ? t0 + (z.mistrz.teraz() - m0) : z.t + Math.min(Math.max(dt || 0, 0), 1);
      if (nowy - z.t > 1) { nowy = z.t + 1; z.t = nowy; kotwicz(); }     // mistrz skoczył (uśpiona karta): najwyżej 1 s
      z.t = Math.min(calosc, Math.max(z.t, nowy));
      return z.t;
    };
    z.przewin = function (t) { z.t = Math.max(0, Math.min(calosc, t)); kotwicz(); };
    z.pauzuj = function (p) { z.pauza = !!p; kotwicz(); };
    z.ustawMistrza = function (m) { z.mistrz = m || null; kotwicz(); };
    return z;
  }

  // Planista akcentów: okno [od, do) chwil filmu do zaplanowania w tej klatce — od końca poprzedniego okna (wolna klatka
  // dłuższa niż PLAN nie gubi akcentów; spóźniony gra od razu), najwyżej WSTECZ s za zegarem (po przewinięciu
  // `planDo` = t), do t + PLAN; null, gdy nie ma czego planować.
  function oknoAkcentow(planDo, t) {
    var od = Math.max(planDo, t - DZWIEK.WSTECZ), d = t + DZWIEK.PLAN;
    return d > od ? { od: od, do: d } : null;
  }
  // Znaczniki rozdziałów na pasku filmu: początek każdego ciągu kroków o tym samym `czesc`.
  function rozdzialyFilmu(def, os) {
    var out = [];
    os.kroki.forEach(function (k, i) {
      var c = def.kroki[i].czesc;
      if (i === 0 || c !== def.kroki[i - 1].czesc) out.push({ czesc: c, krok: i + 1, start: k.start, ulamek: os.calosc > 0 ? k.start / os.calosc : 0 });
    });
    return out;
  }
  // Dokąd przewinąć film dla akcji nawigacji. Cel = chwila, w której zawartość kroku jest już w pełni widoczna
  // (koniec przejścia), więc przewinięcie nie ląduje w czerni. ← w pierwszych 2 s kroku cofa do poprzedniego.
  function celPrzewiniecia(os, t, akcja) {
    var K = os.kroki, n = K.length, i = lokalizujFilm(os, t).i, cel;
    var widoczny = function (j) { return K[j].start + K[j].przejscie.czas / 2; };
    if (akcja === 'dalej') cel = i + 1;
    else if (akcja === 'wstecz') cel = (t - widoczny(i) > 2) ? i : i - 1;
    else if (akcja === 'pierwszy') cel = 0;
    else if (akcja === 'ostatni') cel = n - 1;
    else if (akcja && typeof akcja === 'object' && 'idz' in akcja) cel = Math.floor(Number(akcja.idz)) - 1;
    else cel = i;
    cel = Math.max(0, Math.min(n - 1, isFinite(cel) ? cel : i));
    return widoczny(cel);
  }

  // Domyślne pola kroków: `def.domyslne` (np. { zestawy: [...], strefa: [...] }) trafia do każdego kroku, który
  // tego pola nie ma. Pole obecne w kroku wygrywa, także `null` (krok jawnie bez strefy). Tablice kopiowane, żeby
  // kroki nie dzieliły jednego obiektu. Plik zjawiska woła to na własnej definicji — widok i testy widzą to samo.
  function uzupelnijKroki(def) {
    var d = def && def.domyslne;
    if (!d || !Array.isArray(def.kroki)) return def;
    def.kroki = def.kroki.map(function (k) {
      var o = {};
      for (var pole in d) if (!(pole in k)) o[pole] = Array.isArray(d[pole]) ? d[pole].slice() : d[pole];
      for (var w in k) o[w] = k[w];
      return o;
    });
    return def;
  }
  // Kotwica w wersie ({wers, po}) — opis błędu albo null: wers spoza narracji, ramka bez ramki, wers wycięty ze skrótu.
  function bladKotwicy(k, z) {
    var nz = Array.isArray(k.narracja) ? podzielNaZdania(k.narracja).length : 0, wybor = k.film && Array.isArray(k.film.wersy) ? k.film.wersy : null;
    if (z.po != null && !(z.po >= 0)) return 'zły odstęp po (s ≥ 0)';
    if (z.wers === 'ramka') return k.ramka ? null : 'kotwica w ramce, a krok nie ma ramki';
    if (!(z.wers >= 0 && z.wers < nz && z.wers % 1 === 0)) return 'wers ' + z.wers + ' poza narracją (0–' + (nz - 1) + ')';
    if (wybor && wybor.indexOf(z.wers) < 0) return 'wers ' + z.wers + ' wypada ze skrótu (film.wersy)';
    return null;
  }
  function sprawdzZjawisko(def) {
    var u = [];
    if (!def || typeof def !== 'object') return ['brak definicji'];
    if (!def.id || !ID_RE.test(def.id)) u.push('złe id');
    if (!def.tytul) u.push('brak tytul');
    // deklaracja nagrań lektora (źródło nagrań w publikacji): { glos: niepusty napis, atrybucja: [niepuste napisy] }
    if ('lektor' in def && def.lektor !== undefined) {
      var lk = def.lektor;
      if (!_deklaracjaLektora(lk)) u.push('lektor: pole glos ma być niepustym napisem (głos nagrań z czasy.json)');
      if (!lk || !Array.isArray(lk.atrybucja) || !lk.atrybucja.every(function (a) { return typeof a === 'string' && !!a.trim(); }))
        u.push('lektor: atrybucja ma być tablicą niepustych napisów (pole attribution głosu z GET /voices)');
    }
    // pole `film` definicji (nie kroku): { zakonczenie?: { trzymaj: s ≥ 0, czern: s > 0 } } — zakończenie filmu (P1)
    if (def.film != null) {
      if (typeof def.film !== 'object' || Array.isArray(def.film)) u.push('film: ma być obiektem { zakonczenie? }');
      else if (def.film.zakonczenie != null && _zakonczenieZle(def.film.zakonczenie)) u.push('film.zakonczenie: ma być { trzymaj: s ≥ 0, czern: s > 0 }');
    }
    if (!Array.isArray(def.kroki) || !def.kroki.length) { u.push('brak kroków'); return u; }
    def.kroki.forEach(function (k, i) {
      var p = 'krok ' + (i + 1) + ': ';
      if (!k.tytul) u.push(p + 'brak tytul');
      if (!Array.isArray(k.narracja) || !k.narracja.length) u.push(p + 'brak narracji');
      else { var z = liczZdania(k.narracja); if (z < 3 || z > 7) u.push(p + 'narracja ma ' + z + ' zdań (ma być 3–7)'); }
      if (!k.podpis) u.push(p + 'brak podpis');
      var uj = k.ujecie;
      if (!uj || typeof uj !== 'object') { u.push(p + 'brak ujęcia kamery'); return; }
      if (!Array.isArray(uj.tor) || !uj.tor.length || !uj.tor.every(_trojka)) u.push(p + 'zły tor ujęcia (lista trójek)');
      if (!(_trojka(uj.cel) || (Array.isArray(uj.cel) && uj.cel.length && uj.cel.every(_trojka)))) u.push(p + 'zły cel ujęcia (trójka albo lista trójek)');
      var fv = [].concat(uj.fov);
      if (!fv.length || fv.length > 2 || !fv.every(function (f) { return typeof f === 'number' && f >= 5 && f <= KINO.FOV_MAX; })) u.push(p + 'zły FOV ujęcia');
      if (!(uj.czas > 0)) u.push(p + 'zły czas ujęcia');
      if (uj.blisko != null) { try { bliskoUjecia(uj, 0); } catch (e) { u.push(p + 'złe blisko ujęcia (liczba > 0 albo para liczb > 0)'); } }
      if (k.drugieUjecie && k.drugieUjecie.blisko != null) u.push(p + 'drugie ujęcie: pole blisko silnik czyta tylko z pierwszego ujęcia (`ujecie.blisko`)');
      if (k.przejscie != null) {
        var tp = typeof k.przejscie === 'object' ? k.przejscie.typ : k.przejscie;
        if (TYPY_PRZEJSC.indexOf(tp) < 0) u.push(p + 'przejście „' + tp + '” spoza zbioru (' + TYPY_PRZEJSC.join(', ') + ')');
      }
      var kotwica = function (nazwa, z) { var b = bladKotwicy(k, z || {}); if (b) u.push(p + nazwa + ': ' + b); };
      Object.keys(k.zdarzenia || {}).forEach(function (n) { kotwica('zdarzenie „' + n + '”', k.zdarzenia[n]); });
      if (k.drugieUjecie) kotwica('drugie ujęcie', k.drugieUjecie.od);
      if (k.wymowa != null) {
        if (typeof k.wymowa !== 'object' || Array.isArray(k.wymowa)) u.push(p + 'wymowa ma być obiektem {indeks zdania albo r<nr>: tekst}');
        else {
          var nzd = Array.isArray(k.narracja) ? podzielNaZdania(k.narracja).length : 0;
          var nr = k.ramka ? podzielNaZdania([k.ramka.tekst || '']).concat(k.ramka.punkty || []).length : 0;
          Object.keys(k.wymowa).forEach(function (klucz) {
            var m = /^r([1-9]\d*)$/.exec(klucz), ok = m ? +m[1] <= nr : (/^(0|[1-9]\d*)$/.test(klucz) && +klucz < nzd);
            if (!ok) u.push(p + 'wymowa: klucz „' + klucz + '” nie wskazuje wersu kroku (zdania 0–' + (nzd - 1) + (nr ? ', ramka r1–r' + nr : '') + ')');
            else if (typeof k.wymowa[klucz] !== 'string' || !k.wymowa[klucz].trim()) u.push(p + 'wymowa: wartość klucza „' + klucz + '” ma być niepustym napisem');
          });
        }
      }
    });
    return u;
  }

  // Rejestr → wpisy dla użytkownika: bez wpisów z DOKŁADNIE `ukryte: true` (ścisłe porównanie — `'false'` czy `1`
  // z literówki nie chowa zjawiska po cichu). Ukryty wpis jest dostępny po id (adres, smoke, testy), ale nie trafia
  // na listy (karty w widoku, lista na stronie filmy/). Wpis nie-obiektowy (null/undefined) przechodzi dalej —
  // błąd zgłosi strażnik listy. Kolejność rejestru zostaje.
  function widoczneZjawiska(rejestr) {
    return rejestr.filter(function (z) { return !(z && z.ukryte === true); });
  }

  var api = {
    parsujHash: parsujHash, parsujZapytanie: parsujZapytanie, budujHash: budujHash, budujHashFilmu: budujHashFilmu, zrodloLektora: zrodloLektora, adresyNagran: adresyNagran, wersyLektora: wersyLektora, nieaktualneNagrania: nieaktualneNagrania,
    ograniczKrok: ograniczKrok, przejscie: przejscie, akcjaKlawisza: akcjaKlawisza,
    uzupelnijKroki: uzupelnijKroki, TYPY_PRZEJSC: TYPY_PRZEJSC, PRZEJSCIA_CIAGLE: CIAGLE, przejscieKroku: przejscieKroku, wersyFilmu: wersyFilmu, idWersu: idWersu, wersyDoNagran: wersyDoNagran, znakiBezWymowy: znakiBezWymowy,
    rozpiszWersy: rozpiszWersy, chwileZdarzen: chwileZdarzen, ujeciaKroku: ujeciaKroku, czescNapisu: czescNapisu, DZWIEK: DZWIEK, wysokoscRozdzialu: wysokoscRozdzialu, tonWindy: tonWindy,
    tonyKrokow: tonyKrokow, mikserFilmu: mikserFilmu, zegarFilmu: zegarFilmu, oknoAkcentow: oknoAkcentow, zdarzeniaKroku: zdarzeniaKroku, przesunZdarzenia: przesunZdarzenia,
    ciaglyKat: ciaglyKat, ciaglyKierunek: ciaglyKierunek, resetCiaglosci: resetCiaglosci, obrazJednej: obrazJednej, obrazPrzejscia: obrazPrzejscia, zPrzejsciami: zPrzejsciami, rozdzialyFilmu: rozdzialyFilmu, celPrzewiniecia: celPrzewiniecia, OBROT_MAX: OBROT_MAX, OBROT_MOST: OBROT_MOST, osCzasuFilmu: osCzasuFilmu, czernZakonczenia: czernZakonczenia, lokalizujFilm: lokalizujFilm, stanPrzejscia: stanPrzejscia, mieszajWokol: mieszajWokol, pozaFilmu: pozaFilmu,
    wygladz: wygladz, mieszaj3: mieszaj3, tempoRuchu: tempoRuchu, petla: petla, odcinek: odcinek,
    RYC4: RYC4, strefaPierscienia: strefaPierscienia, pozycjaNaOsi: pozycjaNaOsi, przemiatanie: przemiatanie,
    skretOdbitej: skretOdbitej, amplitudaUmowna: amplitudaUmowna,
    RYC5: RYC5, ulamekObrotu: ulamekObrotu, dlugosciSlupkow: dlugosciSlupkow, ileRazy: ileRazy,
    liczZdania: liczZdania, sprawdzZjawisko: sprawdzZjawisko,
    KINO: KINO, kadrKinowy: kadrKinowy, pasyKina: pasyKina, KROJE: KROJE, nawigacjaWKadrze: nawigacjaWKadrze, nawigacjaMala: nawigacjaMala, planszaCiasna: planszaCiasna, fovDlaProporcji: fovDlaProporcji, katmull: katmull, fovDollyZoom: fovDollyZoom,
    stanUjecia: stanUjecia, postepUjecia: postepUjecia, bliskoUjecia: bliskoUjecia, oddech: oddech, czyCiecie: czyCiecie,
    podzielNaZdania: podzielNaZdania, czasCzytania: czasCzytania, harmonogramNapisow: harmonogramNapisow,
    indeksNapisu: indeksNapisu, czasKroku: czasKroku, czestotliwoscDronu: czestotliwoscDronu, rozsunEtykiety: rozsunEtykiety, widoczneZjawiska: widoczneZjawiska
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZjawiskaLogika = api;
})(typeof self !== 'undefined' ? self : this);
