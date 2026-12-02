'use strict';
/* Film „Zejście” (zakładka Geologia) — szkic terenu wąwozu Masca w czasie geologicznym. Czysta matematyka, bez DOM/THREE;
   dual-export (przeglądarka: window.GeologiaZejscieTeren). SZKIC animatiku, nie rekonstrukcja.
   Wejście: Siatka z geologia/teren.js ({ w, h, bbox, mNaPiksel, mNaPikselX?, mNaPikselY?, wys }; odległości, promienie i płaty
   w metrach osobno dla osi (fallback mNaPiksel), wiersz 0 = północ; ląd = wys > 0, morze = wys ≤ 0).
   przygotuj(siatka, opcje?) → stan — liczone raz (lidar.png 777×999: kilkaset ms):
     odleglosc  [m] od najbliższej komórki lądu (0 na lądzie) — dokładna transformata odległości (Felzenszwalb–Huttenlocher,
                euklidesowa w metrach, osie X/Y z innym krokiem), najblizszy = indeks tej komórki lądu;
     obwiednia  masyw przed erozją: max-filtr LiDAR (kwadrat o promieniu PROMIEN_M) → rozmycie pudełkowe PROMIEN_M
                (oba separowalnie: wiersze, potem kolumny) → max(·, LiDAR). Komórka morza do PRZEDLUZENIE_M od brzegu
                dostaje obwiednię najbliższej komórki lądu (ląd sięgał dalej w morze), dalej = LiDAR (R3);
     glebokosc  (obwiednia − LiDAR) / max po lądzie, w [0,1] (morze 0);
     platy      [{ id, indeksy, wagi, glebokoscM }] — komórki płatów osuwisk z kształtem (1 − r²)² (1 w środku, 0 na brzegu).
     opcje: { platy } — podmiana PLATY (np. w testach);
            { klif: 'obwiednia' } — wariant klifu filmu „klif” (R18, Task 7): morze w zasięgu D ma wysokość OBWIEDNI najbliższego
            brzegu (wysoki dawny klif cofa się do dzisiejszego), domyślnie (i dla każdej innej wartości) 'r5' — animatik bez zmian.
     klif       'r5' | 'obwiednia' — wariant z opcji (czyta go wysokosci).
   wysokosci(stan, tMa, out?) → Float32Array w*h [m]; z `out` pisze do niego i go zwraca (bez alokacji). s(a,b) = smoothstep
     po malejącym tMa (0 przy a, 1 przy b):
     tMa > 6,2        tarcza rośnie: H = obwiednia·g − 200·(1 − g), g = s(6,6; 6,2);
     5,0 < tMa ≤ 6,2  H = obwiednia − blizny; osuwisko 1 „zaszło” przy tMa ≤ 6,2 (w samym 6,2 blizna już pełna — postój
                      zdarzenia pokazuje bliznę), wypełnia się do 6,1 (głębokość·kształt·(1 − s(6,2; 6,1)));
                      osuwisko 2 zaszło przy tMa ≤ 6,1, wypełnia się do 5,0;
     0 < tMa ≤ 5,0    wcinanie od rysy: e = s(5,0; 0), e_k = clamp(2e − 1 + glebokosc_k, 0, 1),
                      ląd: H = LiDAR + (obwiednia − LiDAR)·(1 − e_k);
                      klif (R5): morze z odleglosc ≤ D = PRZEDLUZENIE_M·(1 − e) jest lądem o BIEŻĄCEJ wysokości
                      najbliższej komórki brzegu (najpierw ląd, potem morze; bez ściany przed wylotem wąwozu), dalej
                      LiDAR (D(5,0) = 800 m, a brzeg w 5,0 = obwiednia — bez skoku względem wcześniejszych faz);
                      klif 'obwiednia' (R18, R20): morze z odleglosc < D ma OBWIEDNIĘ najbliższej komórki brzegu razy
                      rampę czoła rampa((D − odleglosc) / RAMPA_M) — czoło pochyłe (0 m na krawędzi D, pełna obwiednia
                      RAMPA_M w głąb), więc przesuwający się front nie przeskakuje o całą wysokość w jednej klatce, a przy
                      D < RAMPA_M dawny ląd obniża się razem z zasięgiem (bez płaskiej ściany przed dzisiejszym klifem);
                      dawny ląd tylko przy D ≥ MIN_ZASIEG_M (gigantes i lidar tracą go w tej samej chwili, choć najbliższa
                      komórka morza leży u nich 4,4 albo 8,8 m od lądu);
     tMa ≤ 0 (i NaN)  kopia LiDAR co do próbki.
   PLATY — dwa płaty eliptyczne, oś wielka wzdłuż azymutu 22,5° (od N ku E, otwarte ku NNE); WYOBRAŻENIE: prawdziwe nisze
     osuwisk leżą na N masywu, poza tym wycinkiem — tu tylko ich krawędź. */
(function (root) {
  var PROMIEN_M = 600;        // promień max-filtra i rozmycia obwiedni
  var PRZEDLUZENIE_M = 800;   // jak daleko w morze sięgał ląd przed cofnięciem klifu (R3)
  var RAMPA_M = 150;          // R20: szerokość pochyłego czoła dawnego lądu (wariant 'obwiednia')
  var MIN_ZASIEG_M = 10;      // R20: poniżej tego zasięgu dawnego lądu nie ma (≥ oczko lidar 8,84 m)
  var DNO_TARCZY_M = -200;    // tarcza przed wynurzeniem (tMa ≥ 6,6)
  var T_TARCZA = 6.6, T_OSUWISKO_1 = 6.2, T_OSUWISKO_2 = 6.1, T_WCINANIE = 5.0;

  var PLATY = [
    { id: 'osuwisko-1', lon: -16.835, lat: 28.312, polosWielkaM: 1600, polosMalaM: 1000, glebokoscM: 350, azymut: 22.5 },
    { id: 'osuwisko-2', lon: -16.828, lat: 28.305, polosWielkaM: 1400, polosMalaM: 900, glebokoscM: 300, azymut: 22.5 }
  ];

  // Piksel w metrach osobno E–W i N–S (LiDAR nie jest kwadratowy); stare siatki bez pól: mNaPiksel w obu osiach.
  function mX(siatka) { return siatka.mNaPikselX > 0 ? siatka.mNaPikselX : siatka.mNaPiksel; }
  function mY(siatka) { return siatka.mNaPikselY > 0 ? siatka.mNaPikselY : siatka.mNaPiksel; }

  // R20: rampa czoła dawnego lądu na [0, 1] — przyspieszenie / stała / hamowanie (po RAMPA_ROZBIEG z każdej strony): ciągła
  // z pochodną (jak smoothstep), ale nachylenie maks. 1 / (1 − RAMPA_ROZBIEG) = 1,33 zamiast 1,5 smoothstepa — przy najszybszym
  // ruchu frontu (ok. 7 s ujęcia, 7,5 m na klatkę) skok wysokości komórki ≤ ok. 45 m na klatkę (smoothstep: 50,4 m)
  var RAMPA_ROZBIEG = 0.25;
  function rampa(x) {
    var k = RAMPA_ROZBIEG, v = 1 / (1 - k);
    if (!(x > 0)) return 0;
    if (x >= 1) return 1;
    if (x < k) return v * x * x / (2 * k);
    if (x > 1 - k) return 1 - v * (1 - x) * (1 - x) / (2 * k);
    return v * (x - k / 2);
  }

  // smoothstep po malejącym tMa: 0 przy tMa = a, 1 przy tMa = b (a > b)
  function s(a, b, t) {
    var x = (a - t) / (a - b);
    x = x < 0 ? 0 : x > 1 ? 1 : x;
    return x * x * (3 - 2 * x);
  }

  // Transformata odległości dokładna (Felzenszwalb–Huttenlocher, separowalna, odległość euklidesowa w METRACH osobno
  // dla osi X (mx) i Y (my)): przebieg po kolumnach, potem po wierszach; ziarno = indeks najbliższej komórki lądu.
  // 1D: dolna obwiednia parabol f(q) + sp²(i − q)²; tylko skończone f są miejscami (brak lądu → d = ∞, arg = −1).
  function edt1d(f, n, sp, d, arg, v, z) {
    var sp2 = sp * sp, k = -1, q, i;
    for (q = 0; q < n; q++) {
      if (!(f[q] < Infinity)) continue;
      while (k >= 0) {
        var pp = v[k], sx = ((f[q] + sp2 * q * q) - (f[pp] + sp2 * pp * pp)) / (2 * sp2 * (q - pp));
        if (sx <= z[k]) k--; else { z[k + 1] = sx; break; }
      }
      if (k < 0) { k = 0; v[0] = q; z[0] = -Infinity; z[1] = Infinity; }
      else { k++; v[k] = q; z[k + 1] = Infinity; }
    }
    if (k < 0) { for (i = 0; i < n; i++) { d[i] = Infinity; arg[i] = -1; } return; }
    var j = 0;
    for (i = 0; i < n; i++) {
      while (z[j + 1] < i) j++;
      var dd = (i - v[j]) * sp;
      d[i] = dd * dd + f[v[j]]; arg[i] = v[j];
    }
  }

  function odlegloscOdLadu(wys, w, h, mx, my) {
    var n = w * h, ziarno = new Int32Array(n), d2 = new Float64Array(n);
    var m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), arg = new Int32Array(m);
    var v = new Int32Array(m + 1), z = new Float64Array(m + 2), wier = new Int32Array(n), x, y;
    for (x = 0; x < w; x++) {                                   // kolumny: najbliższy ląd w pionie
      for (y = 0; y < h; y++) f[y] = wys[y * w + x] > 0 ? 0 : Infinity;
      edt1d(f, h, my, d, arg, v, z);
      for (y = 0; y < h; y++) { d2[y * w + x] = d[y]; wier[y * w + x] = arg[y]; }
    }
    for (y = 0; y < h; y++) {                                   // wiersze: minimum po kolumnach
      for (x = 0; x < w; x++) f[x] = d2[y * w + x];
      edt1d(f, w, mx, d, arg, v, z);
      for (x = 0; x < w; x++) {
        var i = y * w + x;
        d2[i] = d[x];
        ziarno[i] = arg[x] < 0 ? -1 : wier[y * w + arg[x]] * w + arg[x];
      }
    }
    return { ziarno: ziarno, d2: d2 };
  }

  // Max w oknie [i − r, i + r] wzdłuż jednej linii (van Herk / Gil-Werman, O(len) niezależnie od r); poza siatką −∞.
  function maxLinii(src, dst, start, krok, len, r, p, g, hh) {
    var k = 2 * r + 1, m = len + 2 * r, j;
    for (j = 0; j < m; j++) p[j] = (j < r || j >= len + r) ? -Infinity : src[start + (j - r) * krok];
    for (j = 0; j < m; j++) g[j] = (j % k === 0) ? p[j] : Math.max(g[j - 1], p[j]);
    for (j = m - 1; j >= 0; j--) hh[j] = (j % k === k - 1 || j === m - 1) ? p[j] : Math.max(hh[j + 1], p[j]);
    for (j = 0; j < len; j++) dst[start + j * krok] = Math.max(hh[j], g[j + 2 * r]);
  }

  // Średnia w oknie [i − r, i + r] wzdłuż linii, okno przycięte do siatki (dzielnik = liczba komórek w siatce).
  function sredniaLinii(src, dst, start, krok, len, r, pre) {
    var j;
    pre[0] = 0;
    for (j = 0; j < len; j++) pre[j + 1] = pre[j] + src[start + j * krok];
    for (j = 0; j < len; j++) {
      var a = j - r < 0 ? 0 : j - r, b = j + r + 1 > len ? len : j + r + 1;
      dst[start + j * krok] = (pre[b] - pre[a]) / (b - a);
    }
  }

  function filtr(src, w, h, rx, ry, rodzaj) {
    var n = w * h, tmp = new Float32Array(n), out = new Float32Array(n);
    var m = Math.max(w + 2 * rx, h + 2 * ry) + 1, p = new Float64Array(m), g = new Float64Array(m), hh = new Float64Array(m);
    var x, y;
    if (rodzaj === 'max') {
      for (y = 0; y < h; y++) maxLinii(src, tmp, y * w, 1, w, rx, p, g, hh);
      for (x = 0; x < w; x++) maxLinii(tmp, out, x, w, h, ry, p, g, hh);
    } else {
      for (y = 0; y < h; y++) sredniaLinii(src, tmp, y * w, 1, w, rx, p);
      for (x = 0; x < w; x++) sredniaLinii(tmp, out, x, w, h, ry, p);
    }
    return out;
  }

  // Komórki płatu: środek (lon, lat) → piksel jak Teren.probka; odległość eliptyczna w metrach (oś wielka wzdłuż azymutu).
  function plat(siatka, def) {
    var w = siatka.w, h = siatka.h, b = siatka.bbox, mx = mX(siatka), my = mY(siatka);
    var fx = (def.lon - b.lonMin) / (b.lonMax - b.lonMin) * (w - 1);
    var fy = (b.latMax - def.lat) / (b.latMax - b.latMin) * (h - 1);
    var az = def.azymut * Math.PI / 180, ux = Math.sin(az), uy = Math.cos(az);
    var A = def.polosWielkaM, B = def.polosMalaM, zx = Math.ceil(A / mx) + 1, zy = Math.ceil(A / my) + 1;
    var x0 = Math.max(0, Math.floor(fx - zx)), x1 = Math.min(w - 1, Math.ceil(fx + zx));
    var y0 = Math.max(0, Math.floor(fy - zy)), y1 = Math.min(h - 1, Math.ceil(fy + zy));
    var indeksy = [], wagi = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var ex = (x - fx) * mx, ny = (fy - y) * my;           // metry: wschód, północ
      var wzdluz = ex * ux + ny * uy, wpoprzek = ex * uy - ny * ux;
      var r2 = (wzdluz / A) * (wzdluz / A) + (wpoprzek / B) * (wpoprzek / B);
      if (r2 < 1) { indeksy.push(y * w + x); wagi.push((1 - r2) * (1 - r2)); }
    }
    return { id: def.id, indeksy: Int32Array.from(indeksy), wagi: Float32Array.from(wagi), glebokoscM: def.glebokoscM };
  }

  function przygotuj(siatka, opcje) {
    opcje = opcje || {};
    var w = siatka.w, h = siatka.h, n = w * h, wys = siatka.wys, mx = mX(siatka), my = mY(siatka);
    var rx = Math.max(1, Math.round(PROMIEN_M / mx)), ry = Math.max(1, Math.round(PROMIEN_M / my));

    var od = odlegloscOdLadu(wys, w, h, mx, my);
    var odleglosc = new Float32Array(n), najblizszy = od.ziarno;
    for (var i = 0; i < n; i++) odleglosc[i] = Math.sqrt(od.d2[i]);

    var obwiednia = filtr(filtr(wys, w, h, rx, ry, 'max'), w, h, rx, ry, 'srednia');
    for (i = 0; i < n; i++) if (wys[i] > 0 && obwiednia[i] < wys[i]) obwiednia[i] = wys[i];
    // morze: w zasięgu przedłużenia obwiednia najbliższego brzegu (ląd już policzony powyżej), dalej LiDAR
    for (i = 0; i < n; i++) if (!(wys[i] > 0)) {
      obwiednia[i] = (najblizszy[i] >= 0 && odleglosc[i] <= PRZEDLUZENIE_M) ? obwiednia[najblizszy[i]] : wys[i];
    }

    var glebokosc = new Float32Array(n), maxGl = 0;
    for (i = 0; i < n; i++) if (wys[i] > 0 && obwiednia[i] - wys[i] > maxGl) maxGl = obwiednia[i] - wys[i];
    if (maxGl > 0) for (i = 0; i < n; i++) if (wys[i] > 0) glebokosc[i] = Math.min(1, (obwiednia[i] - wys[i]) / maxGl);

    var platy = (opcje.platy || PLATY).map(function (d) { return plat(siatka, d); });
    return { w: w, h: h, n: n, lidar: wys, odleglosc: odleglosc, najblizszy: najblizszy, obwiednia: obwiednia,
      glebokosc: glebokosc, platy: platy, klif: opcje.klif === 'obwiednia' ? 'obwiednia' : 'r5' };
  }

  function wysokosci(st, tMa, out) {
    var n = st.n, L = st.lidar, O = st.obwiednia, i;
    if (!out) out = new Float32Array(n);
    if (!(tMa > 0)) { out.set(L); return out; }               // dziś (i NaN): LiDAR co do próbki

    if (tMa > T_OSUWISKO_1) {                                  // tarcza
      var g = s(T_TARCZA, T_OSUWISKO_1, tMa), dno = DNO_TARCZY_M * (1 - g);
      for (i = 0; i < n; i++) out[i] = O[i] * g + dno;
      return out;
    }

    if (tMa > T_WCINANIE) {                                    // osuwiska i wypełnienia
      out.set(O);
      var ile = [1 - s(T_OSUWISKO_1, T_OSUWISKO_2, tMa), tMa <= T_OSUWISKO_2 ? 1 - s(T_OSUWISKO_2, T_WCINANIE, tMa) : 0];
      for (var k = 0; k < st.platy.length && k < 2; k++) {
        var p = st.platy[k], f = p.glebokoscM * ile[k];
        if (f === 0) continue;
        for (var j = 0; j < p.indeksy.length; j++) out[p.indeksy[j]] -= f * p.wagi[j];
      }
      return out;
    }

    var e = s(T_WCINANIE, 0, tMa), D = PRZEDLUZENIE_M * (1 - e), dwaE = 2 * e - 1;
    var odl = st.odleglosc, gl = st.glebokosc;
    for (i = 0; i < n; i++) {
      var l = L[i];
      if (l > 0) {
        var ek = dwaE + gl[i];
        ek = ek < 0 ? 0 : ek > 1 ? 1 : ek;
        out[i] = l + (O[i] - l) * (1 - ek);
      } else {
        out[i] = l;
      }
    }
    // R5: morze w zasięgu klifu bierze BIEŻĄCĄ wysokość najbliższego brzegu (ląd policzony wyżej) — wcina się razem z nim;
    // R18 ('obwiednia', film klif): obwiednię najbliższego brzegu (= O morza w zasięgu przedłużenia, przygotuj)
    var nb = st.najblizszy;
    if (st.klif === 'obwiednia') {
      if (D >= MIN_ZASIEG_M) for (i = 0; i < n; i++) if (!(L[i] > 0) && odl[i] < D) {
        out[i] = O[nb[i]] * rampa((D - odl[i]) / RAMPA_M);
      }
    }
    else for (i = 0; i < n; i++) if (!(L[i] > 0) && odl[i] <= D) out[i] = out[nb[i]];
    return out;
  }

  var api = { przygotuj: przygotuj, wysokosci: wysokosci, PLATY: PLATY, PROMIEN_M: PROMIEN_M, PRZEDLUZENIE_M: PRZEDLUZENIE_M,
    RAMPA_M: RAMPA_M, MIN_ZASIEG_M: MIN_ZASIEG_M, rampa: rampa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeologiaZejscieTeren = api;
})(typeof window !== 'undefined' ? window : globalThis);
