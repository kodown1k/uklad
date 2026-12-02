'use strict';
/* Skała klifu Los Gigantes (Zejście 1a, Task 5, poprawka R13) — czysta: paleta zmierzona na zdjęciach właściciela, warstwy
   z upadem, almagre, żyły, roślinność; te same wzory jako GLSL (glsl()) wstrzykiwane do shadera terenu w klif.js — stałe tylko tutaj.
   Dual-export (przeglądarka: window.GeologiaZejscieSkala); w PLIKI przed film.js (animatik bierze stąd ALMAGRE — #a8613a,
   zaakceptowane przez właściciela — i szerokość R17: szerokoscAlmagrePx, glslSzerokoscAlmagre; przeniesione z film.js bez kopii).

   PALETA — barwy sRGB 0–255, każda = mediana kanałów w prostokącie zrodlo.prostokat [x0, y0, x1, y1) w pikselach pliku
     geologia/teneryfa/masca/zdjecia/<zrodlo.zdjecie>.jpg (2048×1152, magick bez zarządzania kolorem; test liczy ją z pliku):
     bazalt  — zdjęcie 54, 1340,160–1440,260: ciemna ściana wąwozu (ciemny szary, lekko chłodny);
     ochra   — zdjęcie 65, 1700,505–1740,530: płowa plama prawej ściany (ochra);
     almagre — zdjęcie 65, 754,656–770,672: najbardziej pomarańczowy blok 16 px soczewki almagre nad plażą (maks. R − B);
       animatik zostaje przy ALMAGRE.rgb = #a8613a (R13);
     zyla    — zdjęcie 65, 345,780–352,830: jasna pionowa żyła na lewo od pomarańczowego pasa przy plaży (szarobeżowa);
     rosliny — zdjęcie 65, 896,256–928,288: zarośnięty stok pod szczytem masywu środkowego (kępy z prześwitami gleby —
       oliwkowo-szarozielona; R13: dawny blok 12 px 1190,364 trafiał w najjaśniejsze, żółtawe czubki kęp: 178,180,147);
     morze   — zdjęcie 65, 0,900–2048,1152: pas morza pod linią wody (0,745 · 1152 = 858 px) — barwa głębi tafli (Task 6).
   KALIBRACJA.albedo (Task 6) — JEDEN współczynnik dla całej palety: albedo(n) = PALETA[n].rgb · k (sRGB), tak by w świetle
     `swiatlo=zdjecie` (klif.js, swiatloKlifu) barwy w kadrze t 0,25 wychodziły jak na zdjęciu (smoke: ΔE76 prostokąta `srednia`
     ≤ 15, almagre ≤ 5). Bez osobnego albedo jednej barwy (dawne albedo almagre z R13 = rgb · ok. 0,91 — zastąpione wspólnym k).
     Ta sama skała w obu wariantach światła — w `slonce` inne jest tylko światło. Shader bierze albedo(n) (sRGB → liniowe).
   los(n) → [0, 1) — skrót całkowity mod 4093 (kwadrat kwadratu): dokładny w float32 GLSL (iloczyny < 2²⁴), więc shader liczy
     te same warstwy i żyły co node. los2(i, j), szum(x, y) — szum wartości na siatce całkowitej (wygładzenie Hermite'a).
   Współrzędne [m]: x na wschód od brzegu (klif.js: pierwszy ląd na wschód od kamery pozy 65), z na POŁUDNIE od kamery
     (oś +z sceny), wysokość.
   wspWarstwy(wys_m, x_m, z_m = 0) → u [m] = wys − x·tan 20° + F(x, z) — upad 20° ku W jak w animatiku, F (R13): zmienność
     upadu (szum 1200 m, ±55 m — lokalny upad 17–24° w 90% miejsc) i falowanie powierzchni warstw ±8 m na 450 m i ±4 m na
     200 m; deterministyczne (szum z ziarnem).
   pasy(u_m) → { warstwa, od, do, grubosc, pakiet, ton, tonPakietu, almagre } — granice warstw: n·1,8 m + (los(n) − ½)·1,2 m,
     więc grubość ∈ (0,6; 3) m z losu ziarnem z indeksu; pakiet = 5 warstw (floor(warstwa/5)); almagre = 1 dla warstwy na co 5.
     granicy (warstwa ≡ 0 mod 5 — gleba wypalona przez wylew, który ją przykrył; G4 rozkminy); ton, tonPakietu ∈ [0, 1).
   zyla(x_m, z_m) → 0 | 1 — żyły pionowe, bieg WSW–ENE (R13: prostopadle do ściany z kadru — na zdjęciu 65 proste pionowe pasy
     widziane krawędzią); wspZyl(x, z) = współrzędna w poprzek biegu. Widoczne (bazowe) co 20–80 m (środki n·50 m + los·±15 m)
     i drobne co 3–9 m (środki n·6 m + los·±1,5 m, obecna z p = 0,55) — udział ok. 0,08 (R13: sprzeczność briefu z D3 „do ⅓”
     rozstrzygnięta w dół, test [0,05; 0,35]); grubość każdej 0,6–0,8 m.
     Shader: bazowe w szerokości ekranowej jak almagre (glslSzerokoscAlmagre: grubość w px przycięta do [1,5; 4]), krycie 0,6,
     gasną, gdy odstęp 50 m < 12–4 px; drobne — fizycznie z bliska, z daleka uśrednione (lekkie rozjaśnienie, bez „włosków”);
     obie tylko na ścianach (> 45–65°; na stokach rumosz).
   rosliny(nachylenie°, wys_m[, x_m, z_m]) → 0..KRYCIE — bez położenia: potencjał (1 do 35°, zanik do 0 przy 60°; zero przy wodzie,
     pełny od 150 m); z położeniem: kępa = próg szumu (komórki 9 m i 4 m, miękki brzeg) razy krycie 0,7 — kępy 3–15 m na
     półkach i łagodnych stokach, zero na ścianach > 60°.
   szerokoscAlmagrePx(m/px, gr_m = 10) → szerokość pasa almagre na ekranie: gr_m w pikselach przycięte do [1,5; 4] px (R17;
     animatik: pas 10 m; klif: warstwa almagre 0,6–3 m; żyły bazowe 0,6–0,8 m). glslSzerokoscAlmagre(fw, gr?) → ten sam clamp w GLSL.
   glsl() → funkcje GLSL: zsModP, zsLos, zsLos2, zsSzumG, zsSzum, zsWspWarstwy, zsGranica, zsPasy, zsZyly, zsRosliny, zsDetal
     (szum normalnych triplanarnie, skale 4 / 1,5 / 0,5 m, wygaszane, gdy skala < 4 px) i stałe palety ZS_* (liniowe). */
(function (root) {
  var RAD = Math.PI / 180;
  var P = 4093;                                     // pierwsza; 4092² + 7·4092 + 13 < 2²⁴ — iloczyny dokładne w float32
  var UPAD_ST = 20, TAN_UPADU = Math.tan(UPAD_ST * RAD);   // = film.js (test)

  var PALETA = {
    bazalt: { rgb: [100, 100, 104], zrodlo: { zdjecie: '54', prostokat: [1340, 160, 1440, 260] } },
    ochra: { rgb: [135, 123, 101], zrodlo: { zdjecie: '65', prostokat: [1700, 505, 1740, 530] } },
    almagre: { rgb: [210, 166, 121], zrodlo: { zdjecie: '65', prostokat: [754, 656, 770, 672] } },
    zyla: { rgb: [160, 156, 143], zrodlo: { zdjecie: '65', prostokat: [345, 780, 352, 830] } },
    rosliny: { rgb: [153, 157, 141], zrodlo: { zdjecie: '65', prostokat: [896, 256, 928, 288] } },
    morze: { rgb: [81, 90, 105], zrodlo: { zdjecie: '65', prostokat: [0, 900, 2048, 1152] } }
  };
  // Task 6: jeden współczynnik albedo całej palety (strojony w świetle `zdjecie`; smoke: bramka barw i almagre)
  var KALIBRACJA = { albedo: 0.93 };
  function albedo(n) { var k = KALIBRACJA.albedo; return PALETA[n].rgb.map(function (v) { return v * k; }); }
  // R16/R17 (animatik): albedo #a8613a, co 5. granica, pas 10 m, na ekranie [1,5; 4] px; klif bierze stąd co/px, barwę z PALETA
  var ALMAGRE = { rgb: [0xa8 / 255, 0x61 / 255, 0x3a / 255], co: 5, gr_m: 10, px: [1.5, 4] };
  // kontrast: jasność warstwy ±; pakiet: ton bazalt ↔ ochra z losu pakietu zmieniany wzdłuż biegu szumem (pakiet_m,
  // ±pakietZmiennosc/2) i ściśnięty do ±tonPakietu/2 wokół środka — na zdjęciu 65 warstwy widać, ale są stonowane (R13: odchylenie
  // jasności pasów wzdłuż upadu ok. 16° w masywie środkowym — zdjęcie 4,3, render 3,1 przy 0,10 / 0,7 → podniesione)
  var WARSTWY = { krok_m: 1.8, rozrzut_m: 0.6, kontrast: 0.13, ziarnoTonu: 2003, ziarnoPakietu: 3001, pakiet_m: 60, pakietZmiennosc: 0.8,
    tonPakietu: 0.85 };
  // R13: zmienność upadu i falowanie powierzchni warstw: składnik A·(2·szum(x/L + o) − 1)
  var FALOWANIE = [{ L_m: 1200, A_m: 55, o: [31, 47] }, { L_m: 450, A_m: 8, o: [73, 11] }, { L_m: 200, A_m: 4, o: [5, 89] }];
  // soczewki almagre wzdłuż biegu warstwy (na zdjęciu 65 pomarańcz jest plamami, nie ciągłą linią)
  var SOCZEWKA = { m: 150, prog: [0.82, 0.88] };   // ok. 5% biegu każdej warstwy almagre (szum wartości > 0,85)
  // bieg_st: azymut biegu żył (WSW–ENE); kontrast: krycie barwy żyły; sciana: żyły widać na ścianach — na stokach < 45° rumosz
  var ZYLY = { bieg_st: 67.5, krok_m: 50, rozrzut_m: 15, grubosc_m: [0.6, 0.8], kontrast: 0.6, sciana: [45, 65],
    drobne: { krok_m: 6, rozrzut_m: 1.5, udzial: 0.55, kontrast: 0.5, fw_m: [0.15, 0.4] },
    ziarna: [5003, 6007, 7001, 8009, 9001] };
  // normalna płaszczyzny żyły w (x wschód, z południe): azymut bieg + 90°
  var NX = Math.sin((ZYLY.bieg_st + 90) * RAD), NZ = -Math.cos((ZYLY.bieg_st + 90) * RAD);
  var ROSLINY = { nachylenie: [35, 60], wys_m: [20, 150], komorki_m: [9, 4], wagi: [0.65, 0.35], pokrycie: 0.4, brzeg: 0.12,
    krycie: 0.7, sredniePokrycie: 0.12, fw_m: [3, 8] };
  var SZCZEGOL = { skale_m: [4, 1.5, 0.5], wagi: [1, 0.6, 0.35], sila: 0.45, px: 4 };

  function modP(x) { var r = x % P; return r < 0 ? r + P : r; }
  function los(n) {
    var a = modP(Math.floor(n)), m = modP(a * a + 7 * a + 13);
    return modP(m * m + a + 7) / P;
  }
  function los2(i, j) { var b = modP(Math.floor(j)); b = modP(b * b + 7 * b + 13); return los(Math.floor(i) + 1013 * b); }
  function szum(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = los2(i, j), b = los2(i + 1, j), c = los2(i, j + 1), d = los2(i + 1, j + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function smoothstep(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

  /* ---------- warstwy ---------- */
  function falowanie(x, z) {
    var f = 0;
    for (var i = 0; i < FALOWANIE.length; i++) { var F = FALOWANIE[i]; f += F.A_m * (2 * szum(x / F.L_m + F.o[0], z / F.L_m + F.o[1]) - 1); }
    return f;
  }
  function wspWarstwy(wys_m, x_m, z_m) { return wys_m - x_m * TAN_UPADU + falowanie(+x_m, +(z_m || 0)); }
  function granica(n) { return n * WARSTWY.krok_m + (los(n) - 0.5) * 2 * WARSTWY.rozrzut_m; }
  function pasy(u) {
    u = +u;
    var n0 = Math.floor(u / WARSTWY.krok_m), w = n0 - 1;
    if (u >= granica(n0)) w++;
    if (u >= granica(n0 + 1)) w++;
    var od = granica(w), d = granica(w + 1), pak = Math.floor(w / ALMAGRE.co);
    return { warstwa: w, od: od, do: d, grubosc: d - od, pakiet: pak, ton: los(w + WARSTWY.ziarnoTonu),
      tonPakietu: los(pak + WARSTWY.ziarnoPakietu), almagre: ((w % ALMAGRE.co) + ALMAGRE.co) % ALMAGRE.co === 0 ? 1 : 0 };
  }

  /* ---------- żyły ---------- */
  var Z = ZYLY.ziarna, D = ZYLY.drobne;
  function gruboscZyly(los01) { return ZYLY.grubosc_m[0] + (ZYLY.grubosc_m[1] - ZYLY.grubosc_m[0]) * los01; }
  function wspZyl(x_m, z_m) { return x_m * NX + z_m * NZ; }
  function srodekBazowej(n) { return (n + 0.5) * ZYLY.krok_m + (los(n + Z[0]) - 0.5) * 2 * ZYLY.rozrzut_m; }
  function srodekDrobnej(n) { return (n + 0.5) * D.krok_m + (los(n + Z[2]) - 0.5) * 2 * D.rozrzut_m; }
  function zyla(x_m, z_m) {
    var q = wspZyl(+x_m, +(z_m || 0)), n0 = Math.floor(q / ZYLY.krok_m), k;
    for (k = n0 - 1; k <= n0 + 1; k++) if (Math.abs(q - srodekBazowej(k)) <= gruboscZyly(los(k + Z[1])) / 2) return 1;
    n0 = Math.floor(q / D.krok_m);
    for (k = n0 - 1; k <= n0 + 1; k++) {
      if (los(k + Z[4]) < D.udzial && Math.abs(q - srodekDrobnej(k)) <= gruboscZyly(los(k + Z[3])) / 2) return 1;
    }
    return 0;
  }

  /* ---------- roślinność ---------- */
  function rosliny(nachylenie, wys_m, x_m, z_m) {
    var R = ROSLINY, pot = (1 - smoothstep(R.nachylenie[0], R.nachylenie[1], +nachylenie)) * smoothstep(R.wys_m[0], R.wys_m[1], +wys_m);
    if (!(pot > 0)) return 0;
    if (x_m === undefined) return pot;
    var n = R.wagi[0] * szum(x_m / R.komorki_m[0], z_m / R.komorki_m[0]) + R.wagi[1] * szum(x_m / R.komorki_m[1] + 17, z_m / R.komorki_m[1] + 5);
    var prog = 1 - R.pokrycie * pot;
    return R.krycie * smoothstep(prog, prog + R.brzeg, n);
  }

  /* ---------- R17 ---------- */
  function szerokoscAlmagrePx(mNaPiksel, gr_m) {
    var m = +mNaPiksel, gr = gr_m === undefined ? ALMAGRE.gr_m : +gr_m;
    if (!(m > 0)) return ALMAGRE.px[1];
    var w = gr / m;
    return w < ALMAGRE.px[0] ? ALMAGRE.px[0] : w > ALMAGRE.px[1] ? ALMAGRE.px[1] : w;
  }
  function f6(x) { return (+x).toFixed(6); }
  function glslSzerokoscAlmagre(fw, gr) {
    return 'clamp(' + (gr === undefined ? f6(ALMAGRE.gr_m) : gr) + ' / ' + fw + ', ' + f6(ALMAGRE.px[0]) + ', ' + f6(ALMAGRE.px[1]) + ')';
  }

  /* ---------- GLSL ---------- */
  function liniowe(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function vec3(rgb01) { return 'vec3(' + rgb01.map(function (v) { return f6(liniowe(v)); }).join(', ') + ')'; }
  function glsl() {
    var Pf = f6(P), W = WARSTWY, R = ROSLINY, S = SZCZEGOL;
    var pal = function (n) { return vec3(albedo(n).map(function (v) { return v / 255; })); };   // Task 6: rgb · KALIBRACJA.albedo
    var oktawy = S.skale_m.map(function (s, i) {
      return '  f = 1.0 - smoothstep(' + f6(s / S.px) + ', ' + f6(2 * s / S.px) + ', fw);\n' +
        '  if (f > 0.0) {\n' +
        '    vec3 gx = zsSzumG(p.yz / ' + f6(s) + '), gy = zsSzumG(p.xz / ' + f6(s) + '), gz = zsSzumG(p.xy / ' + f6(s) + ');\n' +
        '    g += ' + f6(S.wagi[i]) + ' * f * (w.x * vec3(0.0, gx.y, gx.z) + w.y * vec3(gy.y, 0.0, gy.z) + w.z * vec3(gz.y, gz.z, 0.0));\n' +
        '  }\n';
    }).join('');
    return [
      'const vec3 ZS_BAZALT = ' + pal('bazalt') + ';',
      'const vec3 ZS_OCHRA = ' + pal('ochra') + ';',
      'const vec3 ZS_ALMAGRE = ' + pal('almagre') + ';',   // barwa zdjęcia 65 (animatik: ALMAGRE.rgb)
      'const vec3 ZS_ZYLA = ' + pal('zyla') + ';',
      'const vec3 ZS_ROSLINY = ' + pal('rosliny') + ';',
      'const vec3 ZS_MORZE = ' + pal('morze') + ';',
      'float zsModP(float x) { float r = x - ' + Pf + ' * floor(x / ' + Pf + '); r += ' + Pf + ' * step(r, -0.5); r -= ' + Pf + ' * step(' + f6(P - 0.5) + ', r); return r; }',
      'float zsLos(float n) { float a = zsModP(floor(n)); float m = zsModP(a * a + 7.0 * a + 13.0); return zsModP(m * m + a + 7.0) / ' + Pf + '; }',
      'float zsLos2(vec2 p) { float b = zsModP(floor(p.y)); b = zsModP(b * b + 7.0 * b + 13.0); return zsLos(floor(p.x) + 1013.0 * b); }',
      // szum wartości z gradientem (x: wartość, y, z: pochodne po współrzędnych p)
      'vec3 zsSzumG(vec2 p) {',
      '  vec2 i = floor(p), f = p - i, u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);',
      '  float a = zsLos2(i), b = zsLos2(i + vec2(1.0, 0.0)), c = zsLos2(i + vec2(0.0, 1.0)), d = zsLos2(i + vec2(1.0, 1.0)), k = a - b - c + d;',
      '  return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du.x * ((b - a) + k * u.y), du.y * ((c - a) + k * u.x));',
      '}',
      'float zsSzum(vec2 p) { return zsSzumG(p).x; }',
      // u = wys − x·tan 20° + falowanie (p = [x, wys, z] w m)
      'float zsWspWarstwy(vec3 p) {',
      '  return p.y - p.x * ' + f6(TAN_UPADU) + FALOWANIE.map(function (F) {
        return ' + ' + f6(F.A_m) + ' * (2.0 * zsSzum(p.xz / ' + f6(F.L_m) + ' + vec2(' + f6(F.o[0]) + ', ' + f6(F.o[1]) + ')) - 1.0)';
      }).join('') + ';',
      '}',
      'float zsGranica(float n) { return n * ' + f6(W.krok_m) + ' + (zsLos(n) - 0.5) * ' + f6(2 * W.rozrzut_m) + '; }',
      'float zsPasy(float u) {',
      '  float n0 = floor(u / ' + f6(W.krok_m) + '), w = n0 - 1.0;',
      '  if (u >= zsGranica(n0)) w += 1.0;',
      '  if (u >= zsGranica(n0 + 1.0)) w += 1.0;',
      '  return w;',
      '}',
      // żyły: p = [x, wys, z] w m, nach [°]; wynik: krycie barwy żyły (bazowe w szerokości ekranowej almagre, drobne uśrednione)
      'float zsZyly(vec3 p, float nach) {',
      '  float q = p.x * ' + f6(NX) + ' + p.z * ' + f6(NZ) + ';',
      '  float fw = max(length(vec2(dFdx(q), dFdy(q))), 1e-4);',
      '  float aB = 0.0, aD = 0.0, n0 = floor(q / ' + f6(ZYLY.krok_m) + ');',
      '  for (int i = -1; i <= 1; i++) {',
      '    float n = n0 + float(i), c = (n + 0.5) * ' + f6(ZYLY.krok_m) + ' + (zsLos(n + ' + f6(Z[0]) + ') - 0.5) * ' + f6(2 * ZYLY.rozrzut_m) + ';',
      '    float t = ' + f6(ZYLY.grubosc_m[0]) + ' + ' + f6(ZYLY.grubosc_m[1] - ZYLY.grubosc_m[0]) + ' * zsLos(n + ' + f6(Z[1]) + ');',
      '    float pol = 0.5 * ' + glslSzerokoscAlmagre('fw', 't') + ' * fw;',
      '    aB = max(aB, 1.0 - smoothstep(pol - 0.5 * fw, pol + 0.5 * fw, abs(q - c)));',
      '  }',
      '  n0 = floor(q / ' + f6(D.krok_m) + ');',
      '  for (int i = -1; i <= 1; i++) {',
      '    float n = n0 + float(i), c = (n + 0.5) * ' + f6(D.krok_m) + ' + (zsLos(n + ' + f6(Z[2]) + ') - 0.5) * ' + f6(2 * D.rozrzut_m) + ';',
      '    if (zsLos(n + ' + f6(Z[4]) + ') < ' + f6(D.udzial) + ') {',
      '      float t = ' + f6(ZYLY.grubosc_m[0]) + ' + ' + f6(ZYLY.grubosc_m[1] - ZYLY.grubosc_m[0]) + ' * zsLos(n + ' + f6(Z[3]) + '), d = abs(q - c);',
      '      aD = max(aD, max(0.0, min(d + 0.5 * fw, 0.5 * t) - max(d - 0.5 * fw, -0.5 * t)) / fw);',
      '    }',
      '  }',
      '  aD = mix(aD, ' + f6(D.udzial * (ZYLY.grubosc_m[0] + ZYLY.grubosc_m[1]) / 2 / D.krok_m) + ', smoothstep(' + f6(D.fw_m[0]) + ', ' + f6(D.fw_m[1]) + ', fw));',
      // bazowe gasną, gdy ich średni odstęp (50 m) spada poniżej 12 → 4 px (telefon, daleki plan)
      '  aB *= 1.0 - smoothstep(' + f6(ZYLY.krok_m / 12) + ', ' + f6(ZYLY.krok_m / 4) + ', fw);',
      '  return max(aB * ' + f6(ZYLY.kontrast) + ', aD * ' + f6(D.kontrast) + ') * smoothstep(' + f6(ZYLY.sciana[0]) + ', ' + f6(ZYLY.sciana[1]) + ', nach);',
      '}',
      // rośliny: nachylenie [°], wysokość [m], xz [m], fw [m/px]
      'float zsRosliny(float nach, float wys, vec2 xz, float fw) {',
      '  float pot = (1.0 - smoothstep(' + f6(R.nachylenie[0]) + ', ' + f6(R.nachylenie[1]) + ', nach)) * smoothstep(' + f6(R.wys_m[0]) + ', ' + f6(R.wys_m[1]) + ', wys);',
      '  if (pot <= 0.0) return 0.0;',
      '  float n = ' + f6(R.wagi[0]) + ' * zsSzum(xz / ' + f6(R.komorki_m[0]) + ') + ' + f6(R.wagi[1]) + ' * zsSzum(xz / ' + f6(R.komorki_m[1]) + ' + vec2(17.0, 5.0));',
      '  float prog = 1.0 - ' + f6(R.pokrycie) + ' * pot;',
      '  return mix(' + f6(R.krycie) + ' * smoothstep(prog, prog + ' + f6(R.brzeg) + ', n), ' + f6(R.sredniePokrycie) + ' * pot, smoothstep(' + f6(R.fw_m[0]) + ', ' + f6(R.fw_m[1]) + ', fw));',
      '}',
      // szczegół: zaburzenie normalnej (świat) z szumu triplanarnie; p [m], n — normalna świata, fw [m/px]
      'vec3 zsDetal(vec3 p, vec3 n, float fw) {',
      '  vec3 w = n * n; w *= w; w /= (w.x + w.y + w.z);',
      '  vec3 g = vec3(0.0); float f;',
      oktawy + '  return -(g - dot(g, n) * n) * ' + f6(S.sila) + ';',
      '}'
    ].join('\n') + '\n';
  }

  var api = { PALETA: PALETA, KALIBRACJA: KALIBRACJA, albedo: albedo, ALMAGRE: ALMAGRE, WARSTWY: WARSTWY, FALOWANIE: FALOWANIE, SOCZEWKA: SOCZEWKA, ZYLY: ZYLY, ROSLINY: ROSLINY,
    SZCZEGOL: SZCZEGOL, UPAD_ST: UPAD_ST, TAN_UPADU: TAN_UPADU, los: los, los2: los2, szum: szum, wspWarstwy: wspWarstwy, pasy: pasy,
    zyla: zyla, wspZyl: wspZyl, rosliny: rosliny, szerokoscAlmagrePx: szerokoscAlmagrePx, glslSzerokoscAlmagre: glslSzerokoscAlmagre,
    liniowe: liniowe, glsl: glsl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GeologiaZejscieSkala = api;
})(typeof window !== 'undefined' ? window : globalThis);
