'use strict';
/* Zejście 1a — poza kamery zdjęcia z dopasowania linii nieba zdjęcia do linii nieba LiDAR (Task 3; kotwica 65 ujęcia klifu).
   Czysta matematyka, bez DOM/THREE; dual-export (przeglądarka: window.GeologiaZejsciePoza; w node wymaga ../teren.js,
   w przeglądarce bierze window.Teren — teren.js jest wcześniej w PLIKI, R1). Wyniki dla zdjęcia 65: scripts/dopasuj-poze.mjs
   → geologia/teneryfa/masca/kotwice.json.

   Poza = { x, z, y_m, az, nachylenie, przechyl, fovPion }: x, z [km] w układzie sceny Geologii (Teren.doLokalnych: +x E,
   +z S), y_m [m] nad morzem, az [°] od N przez E, nachylenie [°] jak `pochylenie` w kamera.js: ujemne = oś w dół, dodatnie =
   w górę (R6; zdjęcie 65 z łodzi ma horyzont morza na 74% wysokości, czyli kamera zadarta o ok. 10°), przechyl [°] dodatni =
   kamera obrócona zgodnie z ruchem wskazówek zegara (wektor góry ku prawej; horyzont w kadrze wznosi się w prawo),
   fovPion [°] pionowe pole widzenia; rzut prostoliniowy (otworkowy), fov poziome z proporcji w/h.
   kamera(poza) → { poz:[x,y,z], cel:[x,y,z], gora:[x,y,z], fov } — y w km; cel = poz + jednostkowy kierunek osi; tak ustawia
     kamerę THREE (position, up, lookAt) Task 4 — jedyne miejsce zamiany pozy na wektory.

   liniaNieba(rgb, w, h) → Float32Array(w): dla kolumny pierwszy od góry wiersz, który nie jest niebem, w ułamkach wysokości
     (granica pikseli: wiersz y → y/h); NaN = kolumna cała niebem. Niebo: jasność (V z HSV = max(r,g,b)/255) ≥ 0,55
     i nasycenie ((max−min)/max) ≤ 0,18 — zdjęcie 65 jest pochmurne, niebo jasnoszare. Skała od wiersza 0 (ściana sięga
     górnej krawędzi zdjęcia) → 0; prawdziwa linia nieba leży wtedy nad kadrem, więc dopasowanie takie kolumny pomija
     (bezGornejKrawedzi: 0 → NaN) — zamiast udawać, że grzbiet jest dokładnie na krawędzi.
   liniaNiebaLidar(siatki, poza, w, h) → Float32Array(w): ten sam rzut terenu. siatki = lista od najdokładniejszej (R6:
     [gigantes 5 m, lidar 10 m, rzeźba teno 34 m, rzeźba wyspy 105 m]; albo { gigantes, lidar, teno, wyspa }) — próbka
     z pierwszej siatki, która zawiera punkt. Dla azymutów pokrywających kadr (co pół piksela) marsz promienia po wysokościach:
     krok 5 m do 6 km, potem 10 m (nie mniej niż pół oczka siatki próbki) do wyjścia z siatek albo do odległości, od której
     nawet najwyższy punkt siatek nie przebije bieżącego maksimum; maks. kąt elewacji terenu
     atan((H − spadek − y)/d), spadek = d²·(1 − k)/(2R) — krzywizna Ziemi z refrakcją k = 0,13 (przy 6 km: 2,5 m, 0,02°,
     ułamek piksela, ale tanio). Azymuty na stałej siatce co gestosc·90°/w. Panorama E(az) to granica teren/niebo na sferze; jej łamana rzutowana do kadru daje dla
     kolumny najwyższe przecięcie = linię nieba. To ten sam marsz „po kolumnie” co w planie, tylko liczony po azymucie —
     dokładny także przy nachyleniu i przechyle (kolumna kadru zadartej kamery nie jest płaszczyzną pionową). Wartość może
     wyjść poza [0..1] (grzbiet nad / pod kadrem). Kolumna, którą pokrywa azymut, którego promień wychodzi poza wszystkie
     siatki przed 6 km → NaN (z rzeźbą wyspy w łańcuchu: praktycznie nigdy przy Teneryfie).
   blad(liniaZdjecia, liniaRenderu) → { rms, n, rmsPrzyciete }: RMS różnic w ułamkach wysokości po kolumnach, w których oba
     nie są NaN; rmsPrzyciete — bez 15% kolumn o największym błędzie (R6: próg G6 liczony na nim, rms obok).
   odlegloscOdBrzegu(siatki, x, z, maxKm) → km do najbliższego lądu (72 kierunki, krok 20 m).
   statystykiKadru(liniaZdjecia, liniaRenderu, { od, do, prog, wysokoscPx, szerokoscPx, progOdcinkow, minKolumn }) →
     { rmsPrzyciete, kolumnPonadProgiem, kolumn, mediana_px, maks_px, odcinki: [{ x0, x1, maks_px }] } — G6 w pasie kadru 2.39
     (0,128–0,872 wysokości zdjęcia), obie linie przycięte do pasa (po recenzji Task 3).
   dopasuj(zdjecie, siatki, start, zakres) → { poza, rms, n, szczegoly }: zdjecie = { linia, w, h } (albo { rgb, w, h }).
     1) siatka zgrubna: pozycje = komórki morza (teren ≤ 0) co krok_km (0,1) w zakres.obszar (bbox lon/lat) i odBrzegu_km
        [od, do] od lądu (R6), albo — bez obszaru — w promieniu promien_km od startu; y_m 3, przechył 0; dla każdej pozycji
        panorama 360° (co 0,25°, krok marszu 10 m), z niej rzut do 128 kolumn dla az co 2° (zakres.az = [od, do] zawęża),
        nachylenie +6…+16° co 1°, fov FOV_PION_65 (38,34°, tryb 28 mm, R7) ± 3% (3 wartości);
     2) Nelder–Mead na 7 parametrach (x, z, y_m 1–6 m, az, nachylenie, przechył ±3°, fovPion ± 3%) z kilku najlepszych,
        wzajemnie odległych punktów siatki (wielostart; 256 kolumn), potem doszlifowanie najlepszego w pełnej szerokości.
     Funkcja celu: RMS po kolumnach ważnych na zdjęciu (wielostart — pełny, gładszy i z krawędziami brył; szlif w pełnej
     szerokości — przycięty jak rmsPrzyciete), kolumna z NaN w renderze liczy się
     jak błąd KARA_NAN (0,02) — bez tego dopasowanie mogłoby „uciekać” w pozy, w których trudne kolumny wypadają; poza
     granicami (y, przechył, fov, ląd, obszar) → kara. Zwracane rms/rmsPrzyciete/n = blad() w pełnej szerokości zdjęcia
     (bez kary), na linii bezGornejKrawedzi. */
(function (root) {
  var WNODE = typeof module !== 'undefined' && module.exports;
  var Teren = WNODE ? require('../teren.js') : root.Teren;
  var RAD = Math.PI / 180;
  var R_ZIEMI_M = 6371000;
  var REFRAKCJA = 0.13;                       // współczynnik refrakcji (promień światła zakrzywiony ~1/7,7 krzywizny Ziemi)
  var NIEBO_JASNOSC = 0.55, NIEBO_NASYCENIE = 0.18;
  var KROK_BLISKO_KM = 0.005, KROK_DALEKO_KM = 0.010, BLISKO_KM = 6;
  var SZEROKOSC_ANALIZY = 1024;               // zdjęcie 65 dekodowane do 1024×576 (scripts/dopasuj-poze.mjs)
  var KARA_NAN = 0.02;
  var PRZYCIECIE = 0.15;                      // rmsPrzyciete: bez 15% najgorszych kolumn (R6)
  // Fov zdjęcia 65 z geometrii (R6, R7): Xiaomi 15 Ultra, aparat główny Sony LYT-900 — typ 1", 50 MP 8192×6144, piksel
  // 1,6 µm → obszar aktywny 13,107 × 9,830 mm (4:3, przekątna 16,38 mm; mnożnik do małego obrazka 43,27/16,38 = 2,64; kontrola:
  // ogniskowa fizyczna 8,72 mm → 23,0 mm ekw. — tryb natywny). Zdjęcie 65 zrobiono w trybie 28 mm (EXIF oryginału:
  // FocalLengthIn35mmFilm 28, zoomMultiple 1,2) — kadrowanie tej samej matrycy, więc ogniskowa efektywna = 28 mm / 2,64 =
  // 10,60 mm. Kadr 16:9 wycięty na pełnej szerokości kadru 4:3: wysokość = szerokość · 9/16. fovPion = 38,34°
  // (przy zoomMultiple 1,2 dokładnie: 8,72 · 1,2 = 10,46 mm → 38,83°, +1,3% — w zakresie dopasowania ±3%).
  var MATRYCA_MM = { szer: 8192 * 0.0016, wys: 6144 * 0.0016 }, OGNISKOWA_MM = 8.72, OGNISKOWA_EKW_65_MM = 28;
  var MALY_OBRAZEK_PRZEKATNA_MM = Math.hypot(36, 24);
  var OGNISKOWA_EFEKTYWNA_65_MM = OGNISKOWA_EKW_65_MM * Math.hypot(MATRYCA_MM.szer, MATRYCA_MM.wys) / MALY_OBRAZEK_PRZEKATNA_MM;
  var FOV_PION_65 = 2 * Math.atan(MATRYCA_MM.szer * 9 / 16 / 2 / OGNISKOWA_EFEKTYWNA_65_MM) / RAD;
  var SPADEK = (1 - REFRAKCJA) / (2 * R_ZIEMI_M);

  // ---------- linia nieba zdjęcia ----------
  function liniaNieba(rgb, w, h) {
    var out = new Float32Array(w);
    for (var x = 0; x < w; x++) {
      var y = 0;
      for (; y < h; y++) {
        var i = (y * w + x) * 3, r = rgb[i], g = rgb[i + 1], b = rgb[i + 2];
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        var niebo = mx / 255 >= NIEBO_JASNOSC && (mx > 0 ? (mx - mn) / mx : 0) <= NIEBO_NASYCENIE;
        if (!niebo) break;
      }
      out[x] = y >= h ? NaN : y / h;
    }
    return out;
  }
  function bezGornejKrawedzi(linia) {
    var out = new Float32Array(linia.length);
    for (var i = 0; i < linia.length; i++) out[i] = linia[i] === 0 ? NaN : linia[i];
    return out;
  }

  // RMS z kwadratów różnic bez floor(PRZYCIECIE·n) największych (R6: roślinność na grani i wygładzenie LiDAR to znane
  // granice danych — pojedyncze kolumny-szpilki nie mają decydować o zgodności).
  function rmsBezNajgorszych(kw, m) {
    var odrzuc = Math.floor(PRZYCIECIE * m);
    if (!m) return NaN;
    var t = kw.subarray(0, m).sort(), s = 0;
    for (var i = 0; i < m - odrzuc; i++) s += t[i];
    return Math.sqrt(s / (m - odrzuc));
  }
  function blad(a, b) {
    var s = 0, n = 0, kw = new Float64Array(Math.min(a.length, b.length));
    for (var i = 0; i < a.length && i < b.length; i++) {
      var d = a[i] - b[i];
      if (d === d) { s += d * d; kw[n++] = d * d; }
    }
    return { rms: n ? Math.sqrt(s / n) : NaN, n: n, rmsPrzyciete: rmsBezNajgorszych(kw, n) };
  }

  // G6 w pasie kadru (po recenzji Task 3): obie linie przycięte do pasa [od, do] wysokości zdjęcia (kadr 2.39 w zdjęciu 16:9 —
  // grzbiet nad kadrem i grzbiet na górnej krawędzi pasa to ten sam obraz), wszystkie kolumny, w których obie linie nie są
  // NaN. Zwraca rmsPrzyciete (jak blad), liczbę kolumn z |błędem| > prog, medianę i maksimum |błędu| w px przy wysokości
  // wysokoscPx oraz odcinki ≥ minKolumn kolejnych kolumn z |błędem| > progOdcinkow (domyślnie prog), x w px przy szerokości
  // szerokoscPx (zdjęcie w repo: 2048 × 1152): x0 = i0 · szerokoscPx / w, x1 = i1 · szerokoscPx / w.
  function statystykiKadru(lz, lr, o) {
    o = Object.assign({ od: 0.128, do: 0.872, prog: 0.0037, wysokoscPx: 1152, szerokoscPx: 2048, minKolumn: 3 }, o || {});
    var progO = o.progOdcinkow || o.prog, w = Math.min(lz.length, lr.length);
    var A = new Float32Array(w), B = new Float32Array(w), e = new Float64Array(w).fill(NaN);
    function przytnij(v) { return v !== v ? NaN : Math.min(o.do, Math.max(o.od, v)); }
    var bledy = [];
    for (var i = 0; i < w; i++) {
      A[i] = przytnij(lz[i]); B[i] = przytnij(lr[i]);
      var d = Math.abs(A[i] - B[i]);
      if (d === d) { e[i] = d; bledy.push(d); }
    }
    var b = blad(A, B), ponad = 0, maks = 0;
    for (var j = 0; j < bledy.length; j++) { if (bledy[j] > o.prog) ponad++; if (bledy[j] > maks) maks = bledy[j]; }
    bledy.sort(function (x, y) { return x - y; });
    var n = bledy.length, med = n ? (n % 2 ? bledy[(n - 1) / 2] : (bledy[n / 2 - 1] + bledy[n / 2]) / 2) : NaN;
    var odcinki = [], s0 = -1, skala = o.szerokoscPx / w;
    for (var k = 0; k <= w; k++) {
      if (k < w && e[k] > progO) { if (s0 < 0) s0 = k; continue; }
      if (s0 >= 0 && k - s0 >= o.minKolumn) {
        var m = 0; for (var q = s0; q < k; q++) if (e[q] > m) m = e[q];
        odcinki.push({ x0: Math.round(s0 * skala), x1: Math.round((k - 1) * skala), maks_px: +(m * o.wysokoscPx).toFixed(1) });
      }
      s0 = -1;
    }
    return { rmsPrzyciete: b.rmsPrzyciete, kolumnPonadProgiem: ponad, kolumn: n, mediana_px: med * o.wysokoscPx,
      maks_px: maks * o.wysokoscPx, odcinki: odcinki };
  }

  // ---------- kamera ----------
  function baza(p) {
    var az = p.az * RAD, el = p.nachylenie * RAD, ph = (p.przechyl || 0) * RAD;
    var hx = Math.sin(az), hz = -Math.cos(az), ce = Math.cos(el), se = Math.sin(el);
    var F = [ce * hx, se, ce * hz];
    var R0 = [Math.cos(az), 0, Math.sin(az)];
    var U0 = [R0[1] * F[2] - R0[2] * F[1], R0[2] * F[0] - R0[0] * F[2], R0[0] * F[1] - R0[1] * F[0]];
    var c = Math.cos(ph), s = Math.sin(ph);
    return { F: F, R: [R0[0] * c - U0[0] * s, R0[1] * c - U0[1] * s, R0[2] * c - U0[2] * s],
      U: [R0[0] * s + U0[0] * c, R0[1] * s + U0[1] * c, R0[2] * s + U0[2] * c] };
  }
  function kamera(p) {
    var B = baza(p), poz = [p.x, p.y_m / 1000, p.z];
    return { poz: poz, cel: [poz[0] + B.F[0], poz[1] + B.F[1], poz[2] + B.F[2]], gora: B.U, fov: p.fovPion };
  }

  // ---------- teren: siatki i marsz promienia ----------
  var PAMIEC = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  // Współczynniki: kolumna/wiersz siatki liniowo z (x, z) sceny (Teren.zLokalnych jest liniowe w x i z).
  function wspolczynniki(s) {
    var c = PAMIEC && PAMIEC.get(s);
    if (c) return c;
    var a = Teren.zLokalnych(s, 0, 0), b = Teren.zLokalnych(s, 1, 1), bb = s.bbox;
    var sx = (s.w - 1) / (bb.lonMax - bb.lonMin), sy = (s.h - 1) / (bb.latMax - bb.latMin);
    var hMax = -Infinity;
    for (var i = 0; i < s.wys.length; i++) if (s.wys[i] > hMax) hMax = s.wys[i];
    c = { ax: (a[0] - bb.lonMin) * sx, bx: (b[0] - a[0]) * sx, ay: (bb.latMax - a[1]) * sy, by: -(b[1] - a[1]) * sy,
      w: s.w, h: s.h, wys: s.wys, hMax: hMax };
    c.komorka_km = Math.max(1 / Math.abs(c.bx), 1 / Math.abs(c.by));
    if (PAMIEC) PAMIEC.set(s, c);
    return c;
  }
  // Lista siatek od najdokładniejszej (R6: gigantes 5 m, lidar 10 m, wstawka rzeźby teno 34 m, rzeźba wyspy 105 m);
  // obiekt { gigantes, lidar, teno, wyspa } też przechodzi w tej kolejności.
  function przygotuj(siatki) {
    var lista = Array.isArray(siatki) ? siatki : [siatki.gigantes, siatki.lidar, siatki.teno, siatki.wyspa];
    var G = lista.filter(Boolean).map(function (s) { return s.wys && s.ax !== undefined ? s : wspolczynniki(s); });
    G.hMax = -Infinity;
    for (var k = 0; k < G.length; k++) if (G[k].hMax > G.hMax) G.hMax = G[k].hMax;
    return G;
  }
  var komorka = 0;   // rozmiar oczka [km] siatki, z której pochodzi ostatnia próbka wysokosc()
  // Wysokość [m] w punkcie sceny z pierwszej siatki, która go zawiera; NaN poza wszystkimi.
  function wysokosc(G, x, z) {
    for (var k = 0; k < G.length; k++) {
      var g = G[k], fx = g.ax + g.bx * x, fy = g.ay + g.by * z;
      if (!(fx >= 0 && fx <= g.w - 1 && fy >= 0 && fy <= g.h - 1)) continue;
      var x0 = Math.floor(fx), y0 = Math.floor(fy);
      if (x0 > g.w - 2) x0 = g.w - 2; if (y0 > g.h - 2) y0 = g.h - 2;
      var tx = fx - x0, ty = fy - y0, i = y0 * g.w + x0, W = g.wys;
      komorka = g.komorka_km;
      return (W[i] * (1 - tx) + W[i + 1] * tx) * (1 - ty) + (W[i + g.w] * (1 - tx) + W[i + g.w + 1] * tx) * ty;
    }
    return NaN;
  }
  function teren(siatki, x, z) { return wysokosc(przygotuj(siatki), x, z); }
  // Maks. kąt elewacji terenu [rad] wzdłuż azymutu; NaN, gdy promień wychodzi poza wszystkie siatki przed BLISKO_KM.
  // Krok: kBlisko do 6 km, dalej kDaleko, ale nie mniej niż pół oczka siatki, z której jest próbka (teno 34 m → 17 m,
  // wyspa 105 m → 53 m). Koniec marszu: wyjście poza siatki albo chwila, od której nawet najwyższy punkt wszystkich siatek
  // (G.hMax) nie podniósłby się ponad bieżące maksimum — dalej nic nie zmieni wyniku (dokładne, nie przybliżenie).
  function elewacjaMax(G, x, z, y_m, sa, ca, kBlisko, kDaleko) {
    var dx = sa, dz = -ca, tmax = -Infinity, d = kBlisko, hMax = G.hMax;
    for (;;) {
      var H = wysokosc(G, x + dx * d, z + dz * d);
      if (H !== H) { if (d < BLISKO_KM) return NaN; break; }
      var dm = d * 1000, spadek = dm * dm * SPADEK, t = (H - spadek - y_m) / dm;
      if (t > tmax) tmax = t;
      if ((hMax - spadek - y_m) / dm < tmax) break;
      d += d < BLISKO_KM ? kBlisko : Math.max(kDaleko, komorka / 2);
    }
    return Math.atan(tmax);
  }
  // Panorama: azymuty az0 + k·dAz (k < n) → kierunki jednostkowe granicy teren/niebo (dx, dy, dz) i znacznik NaN.
  function panorama(G, x, z, y_m, az0, dAz, n, kBlisko, kDaleko) {
    var P = { n: n, az0: az0, dAz: dAz, dx: new Float64Array(n), dy: new Float64Array(n), dz: new Float64Array(n), nan: new Uint8Array(n) };
    for (var k = 0; k < n; k++) {
      var a = (az0 + k * dAz) * RAD, sa = Math.sin(a), ca = Math.cos(a);
      var E = elewacjaMax(G, x, z, y_m, sa, ca, kBlisko, kDaleko);
      if (E !== E) { P.nan[k] = 1; E = 0; }
      var ce = Math.cos(E);
      P.dx[k] = ce * sa; P.dy[k] = Math.sin(E); P.dz[k] = -ce * ca;
    }
    return P;
  }
  // Łamana panoramy (indeksy k0…k1, modulo n przy panoramie pełnej) rzutowana do w kolumn: najwyższe przecięcie w kolumnie.
  function rzut(P, p, w, h, k0, k1, pelna) {
    var B = baza(p), F = B.F, R = B.R, U = B.U;
    var tanV = Math.tan(p.fovPion / 2 * RAD), tanH = tanV * w / h;
    var linia = new Float32Array(w).fill(Infinity), nan = new Uint8Array(w);
    var pu = 0, pv = 0, pok = false, pnan = 0;
    for (var kk = k0; kk <= k1; kk++) {
      var k = pelna ? ((kk % P.n) + P.n) % P.n : kk;
      if (k < 0 || k >= P.n) { pok = false; continue; }
      var dx = P.dx[k], dy = P.dy[k], dz = P.dz[k];
      var cz = dx * F[0] + dy * F[1] + dz * F[2];
      if (cz <= 1e-6) { pok = false; continue; }
      var cx = dx * R[0] + dy * R[1] + dz * R[2], cy = dx * U[0] + dy * U[1] + dz * U[2];
      var u = (0.5 + 0.5 * cx / (cz * tanH)) * w - 0.5, v = 0.5 - 0.5 * cy / (cz * tanV), kn = P.nan[k];
      if (pok) {
        var lo = Math.ceil(Math.min(pu, u)), hi = Math.floor(Math.max(pu, u));
        if (lo < 0) lo = 0; if (hi > w - 1) hi = w - 1;
        for (var i = lo; i <= hi; i++) {
          if (kn || pnan) { nan[i] = 1; continue; }
          var t = u === pu ? 0 : (i - pu) / (u - pu), vv = pv + t * (v - pv);
          if (vv < linia[i]) linia[i] = vv;
        }
      }
      pu = u; pv = v; pok = true; pnan = kn;
    }
    for (var j = 0; j < w; j++) if (nan[j] || linia[j] === Infinity) linia[j] = NaN;
    return linia;
  }
  function zawin(a) { a = ((a + 180) % 360 + 360) % 360 - 180; return a; }
  // Zakres azymutów [°, względem az kamery] pokrytych przez kadr (z brzegu kadru; zenit nigdy nie wpada w kadr).
  function zakresAzymutu(p, w, h, podzial) {
    var B = baza(p), tanV = Math.tan(p.fovPion / 2 * RAD), tanH = tanV * w / h, mn = Infinity, mx = -Infinity, N = podzial || 32;
    for (var s = 0; s <= N; s++) {
      var q = -1 + 2 * s / N, brzeg = [[-1, q], [1, q], [q, -1], [q, 1]];
      for (var b = 0; b < 4; b++) {
        var a = brzeg[b][0] * tanH, c = brzeg[b][1] * tanV;
        var d0 = B.F[0] + a * B.R[0] + c * B.U[0], d2 = B.F[2] + a * B.R[2] + c * B.U[2];
        var th = zawin(Math.atan2(d0, -d2) / RAD - p.az);
        if (th < mn) mn = th; if (th > mx) mx = th;
      }
    }
    return [mn, mx];
  }

  function liniaNiebaLidar(siatki, p, w, h, opcje) {
    var o = opcje || {}, G = przygotuj(siatki);
    // Azymuty panoramy na stałej siatce (wielokrotności dAz, niezależnie od az i fov kamery): mała zmiana pozy zmienia tylko
    // rzut, nie próbkowanie terenu — funkcja celu dopasowania jest gładka poniżej piksela. dAz = gestosc · 90°/w (kadr ma
    // ok. 70–90° w poziomie, więc przy gestosc 0,5 to ok. pół piksela).
    var dAz = (o.gestosc || 0.5) * 90 / w;
    var zak = zakresAzymutu(p, w, h), k0 = Math.floor((p.az + zak[0]) / dAz) - 2, k1 = Math.ceil((p.az + zak[1]) / dAz) + 2;
    var n = k1 - k0 + 1;
    var P = panorama(G, p.x, p.z, p.y_m, k0 * dAz, dAz, n, o.krokBlisko || KROK_BLISKO_KM, o.krokDaleko || KROK_DALEKO_KM);
    return rzut(P, p, w, h, 0, n - 1, false);
  }

  // ---------- dopasowanie ----------
  // Linia zdjęcia uśredniona do W kolumn (NaN, gdy którakolwiek ze składowych jest NaN).
  function przeskaluj(linia, W) {
    var w = linia.length, out = new Float32Array(W);
    for (var i = 0; i < W; i++) {
      var a = Math.floor(i * w / W), b = Math.max(a + 1, Math.floor((i + 1) * w / W)), s = 0;
      for (var j = a; j < b; j++) s += linia[j];
      out[i] = s / (b - a);
    }
    return out;
  }
  // przyciete = false: zwykły RMS (siatka zgrubna — sortowanie przy milionach póz byłoby za drogie); true: jak rmsPrzyciete.
  function cel(foto, rend, przyciete) {
    var s = 0, m = 0, kw = przyciete ? new Float64Array(foto.length) : null;
    for (var i = 0; i < foto.length; i++) {
      var f = foto[i];
      if (f !== f) continue;
      var d = rend[i] - f, e = d === d ? d * d : KARA_NAN * KARA_NAN;
      s += e; if (kw) kw[m] = e; m++;
    }
    if (!m) return Infinity;
    return kw ? rmsBezNajgorszych(kw, m) : Math.sqrt(s / m);
  }
  // Odległość [km] punktu morza od najbliższego lądu (teren > 0): 72 kierunki, krok 20 m, do maxKm; Infinity, gdy dalej.
  function odlegloscOdBrzegu(siatki, x, z, maxKm) {
    var G = przygotuj(siatki), naj = Infinity;
    for (var k = 0; k < 72; k++) {
      var a = k * 5 * RAD, sa = Math.sin(a), ca = Math.cos(a);
      for (var d = 0.02; d <= Math.min(maxKm, naj); d += 0.02) {
        if (wysokosc(G, x + sa * d, z - ca * d) > 0) { naj = d; break; }
      }
    }
    return naj;
  }

  function nelderMead(f, x0, kroki, maxIt, tol) {
    var n = x0.length, S = [x0.slice()], V = [f(x0)], it = 0;
    for (var i = 0; i < n; i++) { var x = x0.slice(); x[i] += kroki[i]; S.push(x); V.push(f(x)); }
    function srodek(bez) {
      var c = new Array(n).fill(0);
      for (var j = 0; j <= n; j++) if (j !== bez) for (var k = 0; k < n; k++) c[k] += S[j][k] / n;
      return c;
    }
    function punkt(c, x, t) { var r = []; for (var k = 0; k < n; k++) r.push(c[k] + t * (x[k] - c[k])); return r; }
    for (; it < maxIt; it++) {
      var idx = V.map(function (v, j) { return j; }).sort(function (a, b) { return V[a] - V[b]; });
      S = idx.map(function (j) { return S[j]; }); V = idx.map(function (j) { return V[j]; });
      if (Math.abs(V[n] - V[0]) <= tol * (Math.abs(V[0]) + 1e-12)) break;
      var c = srodek(n), xr = punkt(c, S[n], -1), fr = f(xr);
      if (fr < V[0]) {
        var xe = punkt(c, S[n], -2), fe = f(xe);
        if (fe < fr) { S[n] = xe; V[n] = fe; } else { S[n] = xr; V[n] = fr; }
      } else if (fr < V[n - 1]) { S[n] = xr; V[n] = fr; }
      else {
        var zewn = fr < V[n], xc = punkt(c, zewn ? xr : S[n], 0.5), fc = f(xc);
        if (fc < (zewn ? fr : V[n])) { S[n] = xc; V[n] = fc; }
        else for (var j = 1; j <= n; j++) { S[j] = punkt(S[0], S[j], 0.5); V[j] = f(S[j]); }
      }
    }
    var b = 0; for (var q = 1; q <= n; q++) if (V[q] < V[b]) b = q;
    return { x: S[b], f: V[b], it: it };
  }

  // Rozwiązanie A·x = b (n×n, eliminacja Gaussa z wyborem elementu głównego); null przy osobliwej macierzy.
  function rozwiaz(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c;
      for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (!(Math.abs(M[p][c]) > 1e-300)) return null;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      for (var r2 = c + 1; r2 < n; r2++) {
        var f = M[r2][c] / M[c][c];
        for (var k = c; k <= n; k++) M[r2][k] -= f * M[c][k];
      }
    }
    var x = new Array(n);
    for (var i = n - 1; i >= 0; i--) { var s = M[i][n]; for (var j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  }
  // Levenberg–Marquardt: f(v) — funkcja celu z karami (akceptacja kroku), render(v) — linia renderu (reszty i jakobian).
  function szlifLM(f, render, foto, v0, maxIt) {
    var H = [0.003, 0.003, 0.3, 0.02, 0.02, 0.02, 0.02], n = 7;
    var v = v0.slice(), fv = f(v), r = render(v), lam = 1e-3, it = 0;
    for (; it < maxIt; it++) {
      var idx = [];
      for (var i = 0; i < foto.length; i++) if (foto[i] === foto[i] && r[i] === r[i]) idx.push(i);
      idx.sort(function (a, b) { return Math.abs(r[a] - foto[a]) - Math.abs(r[b] - foto[b]); });
      idx = idx.slice(0, Math.ceil((1 - PRZYCIECIE) * idx.length));
      var Jk = [];
      for (var k = 0; k < n; k++) {
        var vp = v.slice(), vm = v.slice(); vp[k] += H[k]; vm[k] -= H[k];
        var rp = render(vp), rm = render(vm), kol = new Float64Array(idx.length);
        for (var q = 0; q < idx.length; q++) { var d = (rp[idx[q]] - rm[idx[q]]) / (2 * H[k]); kol[q] = d === d ? d : 0; }
        Jk.push(kol);
      }
      var A = [], g = [];
      for (var a = 0; a < n; a++) {
        A.push([]); var sg = 0;
        for (var q2 = 0; q2 < idx.length; q2++) sg += Jk[a][q2] * (r[idx[q2]] - foto[idx[q2]]);
        g.push(-sg);
        for (var b = 0; b < n; b++) { var s = 0; for (var q3 = 0; q3 < idx.length; q3++) s += Jk[a][q3] * Jk[b][q3]; A[a].push(s); }
      }
      var przyjety = false;
      for (var proba = 0; proba < 8 && !przyjety; proba++) {
        var Ad = A.map(function (wiersz, i2) { return wiersz.map(function (x, j2) { return i2 === j2 ? x * (1 + lam) + 1e-12 : x; }); });
        var dlt = rozwiaz(Ad, g);
        if (dlt) {
          var vn = v.map(function (x, i3) { return x + dlt[i3]; }), fn = f(vn);
          if (fn < fv) { przyjety = true; var zysk = fv - fn; v = vn; fv = fn; r = render(v); lam = Math.max(lam / 3, 1e-7); }
        }
        if (!przyjety) lam *= 5;
      }
      if (!przyjety || zysk < 1e-4 * fv) break;
    }
    return { x: v, f: fv, it: it };
  }

  function dopasuj(zdjecie, siatki, start, zakres) {
    var Z = Object.assign({ promien_km: 2.5, obszar: null, odBrzegu_km: null, krok_km: 0.1, az: null, krokAz: 2,
      nachylenie: [6, 16], krokNachylenia: 1, fov: FOV_PION_65, fovWzgl: 0.03, krokiFov: 3, y_m: [1.0, 6], przechyl: 3,
      kolumnyZgrubne: 128, kolumnyNM: 256, starty: 6, restarty: 2, iteracje: 200, szlif: 40, krokPanoramy: 0.25, gestosc: 0.5 }, zakres || {});
    var G = przygotuj(siatki), w = zdjecie.w, h = zdjecie.h;
    var linia = bezGornejKrawedzi(zdjecie.linia || liniaNieba(zdjecie.rgb, w, h));
    var y0 = start.y_m || 3, fovMin = Z.fov * (1 - Z.fovWzgl), fovMax = Z.fov * (1 + Z.fovWzgl);
    var szczegoly = { pozycje: 0, ocenZgrubnych: 0, ocenNM: 0, ocenLM: 0, starty: [], czas_ms: {} }, t0 = Date.now();

    // 1) siatka zgrubna
    var Wc = Z.kolumnyZgrubne, hc = Wc * h / w, fotoC = przeskaluj(linia, Wc);
    var pelna = !Z.az, dP = Z.krokPanoramy, azOd = pelna ? 0 : Z.az[0], azDo = pelna ? 360 - Z.krokAz : Z.az[1];
    var nach = [], fovy = [], azy = [];
    for (var a = Z.nachylenie[0]; a <= Z.nachylenie[1] + 1e-9; a += Z.krokNachylenia) nach.push(a);
    for (var f = 0; f < Z.krokiFov; f++) fovy.push(fovMin + (fovMax - fovMin) * (Z.krokiFov === 1 ? 0.5 : f / (Z.krokiFov - 1)));
    for (var az = azOd; az <= azDo + 1e-9; az += Z.krokAz) azy.push(az);
    // margines panoramy: najszerszy kadr (największe fov i nachylenie)
    var marg = 0;
    [Z.nachylenie[0], Z.nachylenie[1]].forEach(function (nn) {
      var zk = zakresAzymutu({ az: 0, nachylenie: nn, przechyl: 0, fovPion: fovMax }, w, h);
      marg = Math.max(marg, -zk[0], zk[1]);
    });
    marg += 2 * dP;
    var panOd = pelna ? 0 : azOd - marg, nPan = pelna ? Math.round(360 / dP) : Math.ceil((azDo + marg - panOd) / dP) + 1;
    var zakresy = nach.map(function (nn) {
      return fovy.map(function (fv) { return zakresAzymutu({ az: 0, nachylenie: nn, przechyl: 0, fovPion: fv }, w, h); });
    });
    // Pozycje: obszar { lonMin, lonMax, latMin, latMax } (R6) z komórkami morza odBrzegu_km = [od, do] od lądu, albo koło
    // promien_km wokół startu; w obu przypadkach siatka co krok_km w układzie sceny.
    var pozycje = [];
    if (Z.obszar) {
      var o = Z.obszar, s0 = { bbox: o }, r1 = Teren.doLokalnych(s0, o.lonMin, o.latMax), r2b = Teren.doLokalnych(s0, o.lonMax, o.latMin);
      var oknoX = [r1[0], r2b[0]], oknoZ = [r1[1], r2b[1]];
      for (var zz = Math.ceil(oknoZ[0] / Z.krok_km) * Z.krok_km; zz <= oknoZ[1] + 1e-9; zz += Z.krok_km)
        for (var xx = Math.ceil(oknoX[0] / Z.krok_km) * Z.krok_km; xx <= oknoX[1] + 1e-9; xx += Z.krok_km) pozycje.push([xx, zz]);
    } else {
      var r2 = Z.promien_km * Z.promien_km, nKroku = Math.floor(Z.promien_km / Z.krok_km + 1e-9);
      for (var iz = -nKroku; iz <= nKroku; iz++) for (var ix = -nKroku; ix <= nKroku; ix++) {
        if (ix * ix * Z.krok_km * Z.krok_km + iz * iz * Z.krok_km * Z.krok_km > r2 + 1e-12) continue;
        pozycje.push([start.x + ix * Z.krok_km, start.z + iz * Z.krok_km]);
      }
    }
    var kandydaci = [];
    for (var ip = 0; ip < pozycje.length; ip++) {
      var x = pozycje[ip][0], z = pozycje[ip][1];
      if (!(wysokosc(G, x, z) <= 0)) continue;     // tylko morze (NaN = poza siatkami też odpada)
      if (Z.odBrzegu_km) {
        var db = odlegloscOdBrzegu(G, x, z, Z.odBrzegu_km[1] + 0.02);
        if (db < Z.odBrzegu_km[0] || db > Z.odBrzegu_km[1]) continue;
      }
      szczegoly.pozycje++;
      var P = panorama(G, x, z, y0, panOd, dP, nPan, KROK_DALEKO_KM, KROK_DALEKO_KM);
      for (var ia = 0; ia < azy.length; ia++) {
        var najAz = null;                          // z każdej pary (pozycja, az) tylko najlepsze nachylenie i fov
        for (var in_ = 0; in_ < nach.length; in_++) for (var ifv = 0; ifv < fovy.length; ifv++) {
          var p = { x: x, z: z, y_m: y0, az: azy[ia], nachylenie: nach[in_], przechyl: 0, fovPion: fovy[ifv] };
          var zk2 = zakresy[in_][ifv];
          var k0 = Math.floor((p.az + zk2[0] - panOd) / dP) - 1, k1 = Math.ceil((p.az + zk2[1] - panOd) / dP) + 1;
          var J = cel(fotoC, rzut(P, p, Wc, hc, k0, k1, pelna));
          szczegoly.ocenZgrubnych++;
          if (!najAz || J < najAz.J) najAz = { J: J, p: p };
        }
        kandydaci.push(najAz);
      }
    }
    kandydaci.sort(function (a, b) { return a.J - b.J; });
    // najlepsze wzajemnie odległe (≥ 300 m albo ≥ 6° azymutu od już wybranych)
    var wybrane = [];
    for (var c = 0; c < kandydaci.length && wybrane.length < Z.starty; c++) {
      var k = kandydaci[c], blisko = wybrane.some(function (q) {
        return Math.hypot(q.p.x - k.p.x, q.p.z - k.p.z) < 0.3 && Math.abs(zawin(q.p.az - k.p.az)) < 6;
      });
      if (!blisko && isFinite(k.J)) wybrane.push(k);
    }

    // 2) Nelder–Mead (wielostart), potem szlif w pełnej szerokości
    function zWektora(v) {
      return { x: v[0], z: v[1], y_m: v[2], az: ((v[3] % 360) + 360) % 360, nachylenie: v[4], przechyl: v[5], fovPion: v[6] };
    }
    function funkcja(W, foto, przyciete) {
      var hh = W * h / w;
      return function (v) {
        szczegoly.ocenNM++;
        var kara = 0;
        if (v[2] < Z.y_m[0]) kara += Z.y_m[0] - v[2]; if (v[2] > Z.y_m[1]) kara += v[2] - Z.y_m[1];
        if (Math.abs(v[5]) > Z.przechyl) kara += Math.abs(v[5]) - Z.przechyl;
        if (v[6] < fovMin) kara += fovMin - v[6]; if (v[6] > fovMax) kara += v[6] - fovMax;
        if (!(wysokosc(G, v[0], v[1]) <= 0)) kara += 1;
        if (Z.obszar) {
          var ll = Teren.zLokalnych(null, v[0], v[1]), o = Z.obszar;
          if (ll[0] < o.lonMin || ll[0] > o.lonMax || ll[1] < o.latMin || ll[1] > o.latMax) kara += 1;
        }
        if (kara > 0) return 10 + kara;
        return cel(foto, liniaNiebaLidar(G, zWektora(v), W, hh, { gestosc: Z.gestosc * W / w }), przyciete);
      };
    }
    // Nelder–Mead na 7 parametrach, zagnieżdżony: zewnętrzny po pozycji (x, z, y_m), wewnętrzny po orientacji (az, nachylenie,
    // przechył, fov). Panorama zależy tylko od pozycji, więc liczy się raz na ocenę zewnętrzną, a wewnętrzny NM tylko ją
    // rzutuje (mikrosekundy) — ok. 100× taniej niż pełny render na każdą ocenę 7-wymiarowego sympleksu, a dolina
    // odległość ↔ fov ↔ az leży w zewnętrznych 3 wymiarach, gdzie sympleks radzi sobie dobrze.
    var Wn = Z.kolumnyNM, hn = Wn * h / w, fotoN = przeskaluj(linia, Wn), dAzN = Z.gestosc * 90 / w;
    var KROKI_POZ = [0.05, 0.05, 1], KROKI_ORI = [1.5, 0.75, 0.75, 1.5];
    function karaPozycji(v) {
      var kara = 0;
      if (v[2] < Z.y_m[0]) kara += Z.y_m[0] - v[2]; if (v[2] > Z.y_m[1]) kara += v[2] - Z.y_m[1];
      if (!(wysokosc(G, v[0], v[1]) <= 0)) kara += 1;
      if (Z.obszar) {
        var ll = Teren.zLokalnych(null, v[0], v[1]), o = Z.obszar;
        if (ll[0] < o.lonMin || ll[0] > o.lonMax || ll[1] < o.latMin || ll[1] > o.latMax) kara += 1;
      }
      return kara;
    }
    function orientacja(P, x, z, y, o0) {
      var f = function (o) {
        szczegoly.ocenNM++;
        var kara = 0;
        if (Math.abs(o[2]) > Z.przechyl) kara += Math.abs(o[2]) - Z.przechyl;
        if (o[3] < fovMin) kara += fovMin - o[3]; if (o[3] > fovMax) kara += o[3] - fovMax;
        if (kara > 0) return 10 + kara;
        var p = { x: x, z: z, y_m: y, az: o[0], nachylenie: o[1], przechyl: o[2], fovPion: o[3] };
        var zk = zakresAzymutu(p, w, h, 4);   // brzeg kadru co 1/4 boku + margines 1° (kadr wypukły na sferze)
        var a0 = Math.max(0, Math.floor((p.az + zk[0] - 1 - P.az0) / P.dAz)), a1 = Math.min(P.n - 1, Math.ceil((p.az + zk[1] + 1 - P.az0) / P.dAz));
        return cel(fotoN, rzut(P, p, Wn, hn, a0, a1, false));
      };
      var r = nelderMead(f, o0, KROKI_ORI, 200, 1e-6);
      return nelderMead(f, r.x, KROKI_ORI.map(function (s) { return s / 4; }), 100, 1e-6);
    }
    function pozycjaStartu(k) {
      var azC = k.p.az, ori = [k.p.az, k.p.nachylenie, 0, k.p.fovPion];
      // panorama ±(pół kadru + 25°) wokół az startu, na stałej siatce azymutów
      var pol = Math.max(-zakresAzymutu(k.p, w, h)[0], zakresAzymutu(k.p, w, h)[1]) + 25;
      var k0 = Math.floor((azC - pol) / dAzN), n = Math.ceil(2 * pol / dAzN) + 1;
      var f = function (v) {
        var kara = karaPozycji(v);
        if (kara > 0) return 10 + kara;
        var P = panorama(G, v[0], v[1], v[2], k0 * dAzN, dAzN, n, KROK_BLISKO_KM, KROK_DALEKO_KM);
        var r = orientacja(P, v[0], v[1], v[2], ori);
        if (r.f < f.naj) { f.naj = r.f; ori = r.x; f.ori = r.x.slice(); }
        return r.f;
      };
      f.naj = Infinity;
      var v0 = [k.p.x, k.p.z, k.p.y_m];
      // tolerancja zewnętrznego sympleksu 1e-4: wynik wewnętrznego NM ma szum rzędu 1e-4 względnie, a dokładne minimum i tak
      // domyka szlif LM
      var r = nelderMead(f, v0, KROKI_POZ, Z.iteracje, 1e-4);
      for (var rs = 0; rs < Z.restarty; rs++) {
        var r2_ = nelderMead(f, r.x, KROKI_POZ.map(function (s) { return s / 2; }), Z.iteracje, 1e-4);
        var lepiej = r.f - r2_.f;
        r = r2_.f < r.f ? r2_ : r;
        if (lepiej < 0.01 * r.f) break;
      }
      return { x: [r.x[0], r.x[1], r.x[2]].concat(f.ori || ori), f: r.f };
    }
    szczegoly.czas_ms.zgrubnie = Date.now() - t0; t0 = Date.now();
    var naj = null;
    wybrane.forEach(function (k) {
      var r = pozycjaStartu(k);
      szczegoly.starty.push({ zgrubnie: k.J, J: r.f, poza: zWektora(r.x) });
      if (!naj || r.f < naj.f) naj = r;
    });
    szczegoly.czas_ms.nm = Date.now() - t0; t0 = Date.now();
    if (!naj) return { poza: null, rms: NaN, n: 0, szczegoly: szczegoly };
    // 3) szlif w pełnej szerokości: Levenberg–Marquardt na resztach kolumn (przycięty — co iterację 85% kolumn o najmniejszym
    //    błędzie). NM stoi w płaskiej dolinie odległość ↔ fov ↔ az kilka dziesiątych piksela od minimum; LM z jakobianem
    //    z różnic centralnych dochodzi do niego w kilkunastu krokach.
    var fP = funkcja(w, linia, true);
    var sz = szlifLM(fP, function (v) { szczegoly.ocenLM++; return liniaNiebaLidar(G, zWektora(v), w, h, { gestosc: Z.gestosc }); },
      linia, naj.x, Z.szlif);
    szczegoly.lm = { iteracje: sz.it, przed: naj.f, po: sz.f };
    szczegoly.czas_ms.lm = Date.now() - t0;
    var poza = zWektora(sz.x), wynik = blad(linia, liniaNiebaLidar(G, poza, w, h));
    return { poza: poza, rms: wynik.rms, rmsPrzyciete: wynik.rmsPrzyciete, n: wynik.n, szczegoly: szczegoly };
  }

  var api = { liniaNieba: liniaNieba, liniaNiebaLidar: liniaNiebaLidar, blad: blad, dopasuj: dopasuj, kamera: kamera,
    bezGornejKrawedzi: bezGornejKrawedzi, statystykiKadru: statystykiKadru, teren: teren, odlegloscOdBrzegu: odlegloscOdBrzegu, FOV_PION_65: FOV_PION_65,
    MATRYCA_MM: MATRYCA_MM, OGNISKOWA_MM: OGNISKOWA_MM, OGNISKOWA_EKW_65_MM: OGNISKOWA_EKW_65_MM, PRZYCIECIE: PRZYCIECIE, SZEROKOSC_ANALIZY: SZEROKOSC_ANALIZY, REFRAKCJA: REFRAKCJA,
    NIEBO_JASNOSC: NIEBO_JASNOSC, NIEBO_NASYCENIE: NIEBO_NASYCENIE };
  if (WNODE) module.exports = api; else root.GeologiaZejsciePoza = api;
})(typeof window !== 'undefined' ? window : globalThis);
