'use strict';
/* Film „Zejście” (zakładka Geologia) — kamera aktu 6 w trzech taktach. Czysta matematyka, bez DOM/THREE; dual-export
   (przeglądarka: window.GeologiaZejscieKamera; w node wymaga ../teren.js i ./os-czasu.js, w przeglądarce bierze window.Teren
   i window.GeologiaZejscieCzas — oba ładują się wcześniej w PLIKI).
   Układ sceny Geologii: 1 j. = 1 km, +x wschód, +z południe, y = wysokość [km], początek Teren.SRODEK. Azymut [°] od N przez E.
   POZA_65_SZKIC — poza zdjęcia 65 (GPS; azymut NIE z danych, pochylenie z horyzontu morza na 74% wysokości kadru).
   kotwice(siatka) → { przekroj, gora, koniec }, każda { poz:[x,y,z], cel:[x,y,z], fov } (fov pionowe [°]):
     przekroj (R6) — promień ze środka wąwozu azymutem 250° (WSW); brzeg = ostatni punkt lądu (LiDAR > 0) na promieniu przed
               wyjściem z siatki; kamera ODL_ZA_BRZEGIEM_KM dalej po promieniu na y 0,15 km, cel = brzeg na y 0,3 km — klif
               zachodni z boku, nad morzem;
     gora     — trzy czwarte z góry: y 3,5 km, 6 km poziomo od środka wąwozu na azymucie 210° (R7), cel = środek wąwozu
               na wysokości LiDAR (patrzy ku NNE/NE na osuwiska i wąwóz);
     koniec   — POZA_65_SZKIC: gdy LiDAR pod GPS > 0, pozycja idzie na W (ten sam wiersz siatki) do pierwszej komórki ≤ 0 m
               i dalej o 100 m; y = h_m/1000; patrzy w dół o `pochylenie` ku najbliższej komórce lądu > 50 m, cel w jej
               odległości poziomej; fov = fovPion.
   poza(t, k) → { poz, cel, fov } — czysta funkcja czasu filmu t [s] (przycięte do [0, DLUGOSC_S]). Przejścia kamery =
     przerwy harmonogramu (R2): 1→2 między postojami `gleba` i `osuwisko-1`, 2→3 między `wawoz` i `klif` — postęp
     smootherstep; pozycja po odcinku z wykładniczym dojazdem (patrz przejscie), kierunek patrzenia slerp, odległość
     kamera–cel liniowo w postępie, fov liniowo w czasie.
     W takcie powolny dryf (smootherstep przez cały takt, |kąt| ≤ 15°): takt 1 = pan (cel obraca się wokół kamery, kamera
     stoi), takt 2 = orbita kamery wokół celu, takt 3 = pan kończący się dokładnie na kotwicy w t = DLUGOSC_S.
     Dryfy idą ku następnej kotwicy, więc nie dokładają azymutu ponad to, co wymuszają same kotwice.
     poza(0) = przekroj, poza(DLUGOSC_S) = koniec ściśle (kopie tablic).
   przejscia() → [{ od, do }] — okna przejść [s] z harmonogramu. */
(function (root) {
  var WNODE = typeof module !== 'undefined' && module.exports;
  var Teren = WNODE ? require('../teren.js') : root.Teren;
  var Czas = WNODE ? require('./os-czasu.js') : root.GeologiaZejscieCzas;
  var RAD = Math.PI / 180;

  var POZA_65_SZKIC = { lat: 28.241111, lon: -16.840515, zrodlo: 'GPS zdjęcia 65 (Immich, IMG_20261127_142631.jpg, 14:26:31 UTC)',
    h_m: 3, pochylenie: -12, fovPion: 47.5, szkic: true };
  var SRODEK_WAWOZU = { lon: -16.845, lat: 28.298 };
  var AZYMUT_PRZEKROJU = 250;     // R6: promień ku WSW (klif zachodni = naturalny przekrój warstw)
  var ODL_ZA_BRZEGIEM_KM = 2.0;   // R6: najmniejsza z kroku 0,5 km, przy której okrąg 1 km wokół kamery jest cały w morzu
  var KROK_PROMIENIA_KM = 0.001;  // próbkowanie promienia przy szukaniu brzegu
  var Y_PRZEKROJU = 0.15, Y_CELU_PRZEKROJU = 0.3, FOV_PRZEKROJU = 34;
  var Y_GORY = 3.5, ODL_GORY_KM = 6, AZYMUT_GORY = 210, FOV_GORY = 30; // R7: 210° (nie 200°) — suma azymutu wokół celu ≤ 120°
  var PRZESUNIECIE_W_KM = 0.1;    // koniec: za pierwszą komórką morza jeszcze 100 m na W
  var PROG_LADU_M = 50;           // koniec: azymut ku najbliższej komórce lądu wyższej niż 50 m
  // Dryf w takcie [° azymutu]: takt 1 pan w lewo (ku widokowi z góry), takt 2 orbita i takt 3 pan ku pozie 65.
  var DRYF = { przekroj: -15, gora: 10, koniec: 10 };

  function smootherstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * x * (x * (x * 6 - 15) + 10); }
  function kopia(p) { return { poz: p.poz.slice(), cel: p.cel.slice(), fov: p.fov }; }
  function wektorAz(az) { return [Math.sin(az * RAD), -Math.cos(az * RAD)]; } // [dx, dz] dla azymutu
  function terenM(s, x, z) { var g = Teren.zLokalnych(s, x, z), h = Teren.probka(s, g[0], g[1]); return h; }

  function przekroj(s) {
    var c = Teren.doLokalnych(s, SRODEK_WAWOZU.lon, SRODEK_WAWOZU.lat), u = wektorAz(AZYMUT_PRZEKROJU);
    var brzeg = null;
    for (var i = 0; ; i++) {
      var d = i * KROK_PROMIENIA_KM, h = terenM(s, c[0] + u[0] * d, c[1] + u[1] * d);
      if (h === null) break;           // koniec siatki
      if (h > 0) brzeg = d;
    }
    if (brzeg === null) throw new Error('GeologiaZejscieKamera: brak lądu na promieniu przekroju');
    var dk = brzeg + ODL_ZA_BRZEGIEM_KM;
    return { poz: [c[0] + u[0] * dk, Y_PRZEKROJU, c[1] + u[1] * dk], cel: [c[0] + u[0] * brzeg, Y_CELU_PRZEKROJU, c[1] + u[1] * brzeg],
      fov: FOV_PRZEKROJU };
  }

  function gora(s) {
    var c = Teren.doLokalnych(s, SRODEK_WAWOZU.lon, SRODEK_WAWOZU.lat), u = wektorAz(AZYMUT_GORY);
    var hc = Teren.probka(s, SRODEK_WAWOZU.lon, SRODEK_WAWOZU.lat) || 0;
    return { poz: [c[0] + u[0] * ODL_GORY_KM, Y_GORY, c[1] + u[1] * ODL_GORY_KM], cel: [c[0], hc / 1000, c[1]], fov: FOV_GORY };
  }

  function koniec(s) {
    var P = POZA_65_SZKIC, b = s.bbox;
    var gps = Teren.doLokalnych(s, P.lon, P.lat), x = gps[0], z = gps[1];
    var lonKol = function (i) { return b.lonMin + i / (s.w - 1) * (b.lonMax - b.lonMin); };
    var latWier = function (j) { return b.latMax - j / (s.h - 1) * (b.latMax - b.latMin); };
    if (Teren.probka(s, P.lon, P.lat) > 0) {
      var wier = Math.round((b.latMax - P.lat) / (b.latMax - b.latMin) * (s.h - 1));
      var kol = Math.round((P.lon - b.lonMin) / (b.lonMax - b.lonMin) * (s.w - 1));
      while (kol > 0 && s.wys[wier * s.w + kol] > 0) kol--;
      x = Teren.doLokalnych(s, lonKol(kol), P.lat)[0] - PRZESUNIECIE_W_KM;
    }
    // najbliższa komórka lądu > PROG_LADU_M (przeszukanie całej siatki; współrzędne sceny liniowe w lon i lat)
    var x0 = Teren.doLokalnych(s, lonKol(0), latWier(0)), x1 = Teren.doLokalnych(s, lonKol(1), latWier(1));
    var dxK = x1[0] - x0[0], dzW = x1[1] - x0[1], best = Infinity, bx = 0, bz = 0;
    for (var j = 0; j < s.h; j++) {
      var zj = x0[1] + j * dzW, dz2 = (zj - z) * (zj - z);
      if (dz2 >= best) continue;
      for (var i = 0; i < s.w; i++) {
        if (!(s.wys[j * s.w + i] > PROG_LADU_M)) continue;
        var xi = x0[0] + i * dxK, d2 = (xi - x) * (xi - x) + dz2;
        if (d2 < best) { best = d2; bx = xi; bz = zj; }
      }
    }
    var dh = Math.sqrt(best), y = P.h_m / 1000, nach = Math.tan(P.pochylenie * RAD);
    return { poz: [x, y, z], cel: [x + (bx - x), y + dh * nach, z + (bz - z)], fov: P.fovPion };
  }

  function kotwice(s) { return { przekroj: przekroj(s), gora: gora(s), koniec: koniec(s) }; }

  // Pan: cel obraca się wokół pionowej osi przez kamerę o kąt [°] (dodatni = zgodnie z azymutem, ku E od N).
  // Orbita: kamera obraca się wokół pionowej osi przez cel. Kąt 0 → kopia kotwicy (ściśle).
  function obrot(srodek, punkt, kat) {
    var c = Math.cos(kat * RAD), sn = Math.sin(kat * RAD), dx = punkt[0] - srodek[0], dz = punkt[2] - srodek[2];
    return [srodek[0] + dx * c - dz * sn, punkt[1], srodek[2] + dz * c + dx * sn];
  }
  function pan(p, kat) { if (kat === 0) return kopia(p); return { poz: p.poz.slice(), cel: obrot(p.poz, p.cel, kat), fov: p.fov }; }
  function orbita(p, kat) { if (kat === 0) return kopia(p); return { poz: obrot(p.cel, p.poz, kat), cel: p.cel.slice(), fov: p.fov }; }

  function norm(v) { var n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; }
  function slerp(a, b, x) {
    var d = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), om = Math.acos(d);
    if (om < 1e-9) return a.slice();
    var sa = Math.sin((1 - x) * om) / Math.sin(om), sb = Math.sin(x * om) / Math.sin(om);
    return norm([a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb]);
  }
  // Przejście A → B, u = postęp 0..1 w przerwie, x = smootherstep(u). Kamera jedzie po odcinku A.poz → B.poz, ale odległość
  // od B.poz maleje wykładniczo w x: r(x) = (rA + c)^(1−x)·c^x − c, c = odległość kamera–cel w B. Zwykłe lerp z
  // smootherstep w przejściu 2→3 (z 3,5 km do 3 m nad morzem w 5 s) dawało do 2,46% odległości kamera–cel na klatkę
  // (próg 1,5%); tak: 0,76% (R8; pomiar przy `gora` 200°, przy 210° z R7: 2,73% → 0,88%). Kierunek patrzenia slerp(x),
  // odległość kamera–cel liniowo w x, fov liniowo w u.
  function przejscie(A, B, u) {
    var x = smootherstep(u), poz = [0, 0, 0];
    var dA = [A.cel[0] - A.poz[0], A.cel[1] - A.poz[1], A.cel[2] - A.poz[2]];
    var dB = [B.cel[0] - B.poz[0], B.cel[1] - B.poz[1], B.cel[2] - B.poz[2]];
    var lA = Math.hypot(dA[0], dA[1], dA[2]), lB = Math.hypot(dB[0], dB[1], dB[2]);
    var rA = Math.hypot(A.poz[0] - B.poz[0], A.poz[1] - B.poz[1], A.poz[2] - B.poz[2]);
    var f = rA > 0 ? (Math.pow(rA + lB, 1 - x) * Math.pow(lB, x) - lB) / rA : 0; // 1 → 0
    for (var i = 0; i < 3; i++) poz[i] = B.poz[i] + (A.poz[i] - B.poz[i]) * f;
    var k = slerp(norm(dA), norm(dB), x), l = lA + (lB - lA) * x;
    return { poz: poz, cel: [poz[0] + k[0] * l, poz[1] + k[1] * l, poz[2] + k[2] * l], fov: A.fov + (B.fov - A.fov) * u };
  }

  function przejscia() {
    var h = Czas.harmonogram(), po = function (id) { return h.filter(function (e) { return e.id === id; })[0]; };
    return [{ od: po('gleba').koniec, do: po('osuwisko-1').start }, { od: po('wawoz').koniec, do: po('klif').start }];
  }

  function poza(t, k) {
    var T = Czas.DLUGOSC_S, pr = przejscia(), a = pr[0], b = pr[1];
    t = +t;
    if (!(t > 0)) t = 0;
    if (t > T) t = T;
    if (t <= a.od) return pan(k.przekroj, DRYF.przekroj * smootherstep(t / a.od));
    if (t < a.do) return przejscie(pan(k.przekroj, DRYF.przekroj), kopia(k.gora), (t - a.od) / (a.do - a.od));
    if (t <= b.od) return orbita(k.gora, DRYF.gora * smootherstep((t - a.do) / (b.od - a.do)));
    if (t < b.do) return przejscie(orbita(k.gora, DRYF.gora), pan(k.koniec, -DRYF.koniec), (t - b.od) / (b.do - b.od));
    var x = 1 - smootherstep((t - b.do) / (T - b.do));
    return pan(k.koniec, x === 0 ? 0 : -DRYF.koniec * x);
  }

  var api = { POZA_65_SZKIC: POZA_65_SZKIC, SRODEK_WAWOZU: SRODEK_WAWOZU, AZYMUT_PRZEKROJU: AZYMUT_PRZEKROJU,
    ODL_ZA_BRZEGIEM_KM: ODL_ZA_BRZEGIEM_KM, DRYF: DRYF, kotwice: kotwice, poza: poza, przejscia: przejscia, smootherstep: smootherstep };
  if (WNODE) module.exports = api; else root.GeologiaZejscieKamera = api;
})(typeof window !== 'undefined' ? window : globalThis);
