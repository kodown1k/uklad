'use strict';
/* Zjawiska naukowe — wspólne narzędzia budowy scen (prymitywy Three.js) dla plików zjawisk.
   Jedno źródło dla helperów, które każde zjawisko kopiowało u siebie (materiały, linie, rury, kule, grot,
   poświaty). Różnice między zjawiskami to opcje, nie osobne kopie:
     - `linia(..., { glebia: false })` → materiał linii z `depthWrite: false`,
     - `matL(c, kolor, o, jasnosc)` → kolor Lamberta przemnożony przez `jasnosc` (domyślnie bez zmiany),
     - `poswiata(..., stopy)` / `teksturaRadialna` → własne stopy gradientu (tekstura w pamięci na kolor+stopy).
   Geometria łąki (wspólna dla scen z widokiem człowieka): `kopulaNieba(c, { r, poswiata, barwy })` (poświata zachodu
   w kierunku albo `null`), `liniaLasu(c, { r, los, material })`, `trawa(c, { los, kierunek, rozrzut, n, material })`
   → `{ siatka, uniformy }` (animuj `uCzas`), `czlowiek(c, { material })`. Kolejność pobrań z `los` jest częścią
   kontraktu (zmiana przestawia kadr): kopuła 0 pobrań, las 361 (jedno na każdy słupek), trawa 6 · n, człowiek 0.
   Wszystko wołane tylko w przeglądarce, z `ctx` widoku (`c.THREE`, `c.kolor`). Plik nie zależy od THREE przy
   wczytaniu, więc w node (testy treści) `require` działa bez sceny. Dual-export: `window.ZjawiskaRysunek`. */
(function (root) {
  var TAU = Math.PI * 2;

  function pol(T, r, fi, y) { return new T.Vector3(r * Math.cos(fi), y || 0, -r * Math.sin(fi)); }
  function mat(c, kolor, o) { return new c.THREE.MeshBasicMaterial(Object.assign({ color: c.kolor(kolor) }, o || {})); }
  function matL(c, kolor, o, jasnosc) {
    var m = new c.THREE.MeshLambertMaterial(Object.assign({ color: c.kolor(kolor) }, o || {}));
    if (jasnosc != null) m.color.multiplyScalar(jasnosc);
    return m;
  }
  function przezr(c, kolor, krycie, o) { return mat(c, kolor, Object.assign({ transparent: true, opacity: krycie, depthWrite: false }, o || {})); }

  function linia(c, punkty, kolor, o) {
    var T = c.THREE; o = o || {};
    var g = new T.BufferGeometry().setFromPoints(punkty);
    var p = { color: c.kolor(kolor), transparent: true, opacity: o.krycie == null ? 1 : o.krycie };
    if (o.glebia === false) p.depthWrite = false;
    var m = o.kreski
      ? new T.LineDashedMaterial(Object.assign(p, { dashSize: o.kreski[0], gapSize: o.kreski[1] }))
      : new T.LineBasicMaterial(p);
    var l = new T.Line(g, m);
    if (o.kreski) l.computeLineDistances();
    return l;
  }
  function punktyOkregu(T, r, n, y) { var p = []; for (var i = 0; i <= n; i++) p.push(pol(T, r, i / n * TAU, y)); return p; }
  function okrag(c, r, kolor, o) { return linia(c, punktyOkregu(c.THREE, r, 128, (o && o.y) || 0), kolor, o); }
  function rura(c, punkty, promien, kolor, o) {
    var T = c.THREE;
    var krzywa = (typeof punkty.getPoint === 'function') ? punkty : new T.CatmullRomCurve3(punkty, !!(o && o.zamknieta));
    var g = new T.TubeGeometry(krzywa, (o && o.odcinki) || 96, promien, 6, !!(o && o.zamknieta));
    var m = new T.Mesh(g, (o && o.material) || mat(c, kolor, o && o.mat));
    m.userData.krzywa = krzywa;      // druga rura po tej samej krzywej (np. poświata wokół trzonu)
    return m;
  }

  // Tekstura z radialnego gradientu w kolorze `kolor`: stopy [[pozycja, krycie], …], r0 = promień wewnętrzny
  // (ułamek). Jedna tekstura na (kolor, stopy, rozmiar) — trzymana w `c._tekstury`.
  function teksturaRadialna(c, kolor, stopy, rozmiar, r0) {
    var T = c.THREE, n = rozmiar || 64, klucz = kolor + '|' + n + '|' + (r0 || 0) + '|' + JSON.stringify(stopy);
    c._tekstury = c._tekstury || {};
    if (!c._tekstury[klucz]) {
      var cv = document.createElement('canvas'); cv.width = cv.height = n;
      var h = n / 2, x = cv.getContext('2d'), g = x.createRadialGradient(h, h, (r0 || 0) * h, h, h, h), k = c.kolor(kolor);
      var rgb = Math.round(k.r * 255) + ',' + Math.round(k.g * 255) + ',' + Math.round(k.b * 255);
      stopy.forEach(function (s) { g.addColorStop(s[0], 'rgba(' + rgb + ',' + s[1] + ')'); });
      x.fillStyle = g; x.fillRect(0, 0, n, n);
      c._tekstury[klucz] = new T.CanvasTexture(cv);
    }
    return c._tekstury[klucz];
  }
  var STOPY_POSWIATY = [[0, 1], [0.25, 0.45], [1, 0]];
  // Miękka poświata (sprite addytywny) — tania namiastka bloomu przy samym obiekcie.
  function poswiata(c, kolor, rozmiar, krycie, stopy) {
    var T = c.THREE;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: teksturaRadialna(c, kolor, stopy || STOPY_POSWIATY), transparent: true, opacity: krycie == null ? 0.8 : krycie, depthWrite: false, blending: T.AdditiveBlending }));
    sp.scale.set(rozmiar, rozmiar, 1);
    return sp;
  }
  function kula(c, r, kolor, o) { return new c.THREE.Mesh(new c.THREE.SphereGeometry(r, 20, 14), (o && o.material) || mat(c, kolor, o)); }
  var OS_Y = null;
  function skieruj(T, obiekt, kier) {            // ustaw oś +y obiektu (stożek, walec) wzdłuż `kier`
    OS_Y = OS_Y || new T.Vector3(0, 1, 0);
    obiekt.quaternion.setFromUnitVectors(OS_Y, kier.clone().normalize());
  }
  function grot(c, kolor, rozmiar) {
    var s = rozmiar || 0.12;
    return new c.THREE.Mesh(new c.THREE.ConeGeometry(s * 0.55, s * 1.6, 12), mat(c, kolor));
  }

  // Liczba jako literał GLSL float (1 → "1.0"), do wstawiania wartości w tekst shadera.
  function glslLiczba(x) { return Number.isInteger(x) ? x.toFixed(1) : String(x); }

  // Kopuła nieba (kula widziana od środka, shader): gradient zenit → noc, opcjonalnie poświata zachodu.
  // `poswiata`: kierunek poziomy [x, y, z] (y pomijane; składowe x, z są normalizowane, wektor zerowy albo
  // nieskończony/NaN rzuca błąd) albo `null` = bez poświaty; nie pobiera nic z generatora; `barwy`: nazwy kolorów
  // { horyzont, lak, zenit, noc }. Uniformy w `userData.uniformy`.
  function kopulaNieba(c, o) {
    var T = c.THREE, b = o.barwy, p = o.poswiata;
    if (p) {
      var dl = Math.hypot(p[0], p[2]);
      if (!isFinite(dl) || dl === 0) throw new Error('ZjawiskaRysunek.kopulaNieba: poświata wymaga skończonego, niezerowego kierunku poziomego (x, z)');
      p = [p[0] / dl, 0, p[2] / dl];
    }
    var uni = { uHoryzont: { value: c.kolor(b.horyzont) }, uLak: { value: c.kolor(b.lak) }, uZenit: { value: c.kolor(b.zenit) }, uNoc: { value: c.kolor(b.noc) } };
    var fs = [
      'uniform vec3 uHoryzont; uniform vec3 uLak; uniform vec3 uZenit; uniform vec3 uNoc; varying vec3 vP;',
      'void main(){ vec3 d = normalize(vP); float e = max(d.y, 0.0);'
    ];
    if (p) fs.push('  float zach = pow(max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), vec3(' + glslLiczba(p[0]) + ', 0.0, ' + glslLiczba(p[2]) + ')), 0.0), 2.5);');
    fs.push('  vec3 k = mix(uZenit * 1.35, uNoc + uZenit * 0.25, smoothstep(0.05, 0.9, e));');
    fs.push(p
      ? '  k += uLak * zach * exp(-e * 9.0) * 0.55 + uHoryzont * zach * exp(-e * 22.0) * 0.6 + uZenit * exp(-e * 5.0) * 0.5;'
      : '  k += uZenit * exp(-e * 5.0) * 0.5;');
    fs.push('  gl_FragColor = vec4(k, 1.0); }');
    var m = new T.Mesh(new T.SphereGeometry(o.r, 48, 32), new T.ShaderMaterial({ uniforms: uni, side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: fs.join('\n') }));
    m.userData.uniformy = uni;
    return m;
  }

  // Linia lasu (sylwetka): pas o promieniu `r` z nierówną koroną; pobiera z `los` jedną liczbę
  // na KAŻDY słupek k = 0..NL (361 pobrań przy NL = 360); na parzystych k wynik jest mnożony przez 0.
  function liniaLasu(c, o) {
    var T = c.THREE, r = o.r, los = o.los, NL = 360, las = [], idx = [];
    for (var k = 0; k <= NL; k++) {
      var a = k / NL * TAU, h = 4 + 5 * Math.pow(Math.abs(Math.sin(a * 3.1) * Math.sin(a * 7.7 + 1)), 0.6) + 2.2 * los() * (k % 2);
      las.push(r * Math.cos(a), -0.5, r * Math.sin(a), r * Math.cos(a), h, r * Math.sin(a));
      if (k < NL) { var b = k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    var gl = new T.BufferGeometry(); gl.setAttribute('position', new T.BufferAttribute(new Float32Array(las), 3)); gl.setIndex(idx);
    return new T.Mesh(gl, o.material);
  }

  // Trawa: cienkie źdźbła-trójkąty (sylwetki) w wachlarzu o środku w `kierunek` (radiany, południe = −π/2)
  // i rozwarciu `rozrzut`, lekko kołysane w shaderze (`uniformy.uCzas`). Rysuje własnym ShaderMaterial: `material`
  // daje WYŁĄCZNIE kolor (`material.color`); oświetlenie i pozostałe jego właściwości są ignorowane, a brak `.color`
  // rzuca błąd. Z `los` pobiera 6 liczb na źdźbło (6 · n): promień, kąt, wysokość, szerokość, pochylenie i jedno
  // pobranie zachowane dla kontraktu kolejności.
  function trawa(c, o) {
    if (!o.material || !o.material.color) throw new Error('ZjawiskaRysunek.trawa: `material` musi mieć właściwość `color` (jedyne, co z niego czytamy)');
    var T = c.THREE, los = o.los, NT = o.n, tr = new Float32Array(NT * 9);
    for (var s = 0; s < NT; s++) {
      var rr = 0.7 + Math.pow(los(), 0.7) * 9, aa = o.kierunek + (los() - 0.5) * o.rozrzut, x0 = rr * Math.cos(aa), z0 = rr * Math.sin(aa);
      var hh = 0.25 + los() * 0.55, sz = 0.012 + los() * 0.02, nx = Math.cos(aa + Math.PI / 2) * sz, nz = Math.sin(aa + Math.PI / 2) * sz, pochyl = (los() - 0.5) * 0.25;
      tr.set([x0 - nx, 0, z0 - nz, x0 + nx, 0, z0 + nz, x0 + pochyl, hh, z0 + pochyl * 0.5], s * 9);
      los();   // pobranie zachowane tylko dla kontraktu kolejności z `los` (kadr satelitów); wartość nieużywana
    }
    var gt = new T.BufferGeometry(); gt.setAttribute('position', new T.BufferAttribute(tr, 3));
    var uni = { uCzas: { value: 0 }, uKolor: { value: o.material.color.clone() } };
    var siatka = new T.Mesh(gt, new T.ShaderMaterial({ uniforms: uni, side: T.DoubleSide,
      vertexShader: 'uniform float uCzas; void main(){ vec3 p = position; p.x += sin(uCzas * 1.3 + p.z * 0.9 + p.x * 0.4) * 0.05 * p.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 uKolor; void main(){ gl_FragColor = vec4(uKolor + vec3(0.012, 0.014, 0.02), 1.0); }' }));
    return { siatka: siatka, uniformy: uni };
  }

  // Człowiek na łące (sylwetka: tułów, barki, głowa, nogi), stoi na y = 0, głowa na ok. 1,7.
  function czlowiek(c, o) {
    var T = c.THREE, m = o.material, g = new T.Group();
    var cialo = new T.Mesh(new T.CylinderGeometry(0.2, 0.15, 1.05, 16), m); cialo.position.y = 0.95; g.add(cialo);
    var barki = new T.Mesh(new T.SphereGeometry(0.21, 16, 10), m); barki.scale.set(1.15, 0.5, 0.8); barki.position.y = 1.44; g.add(barki);
    var glowa = new T.Mesh(new T.SphereGeometry(0.12, 16, 12), m); glowa.position.set(0, 1.66, -0.04); g.add(glowa);
    [-0.09, 0.09].forEach(function (x) { var n2 = new T.Mesh(new T.CylinderGeometry(0.07, 0.06, 0.5, 10), m); n2.position.set(x, 0.25, 0); g.add(n2); });
    return g;
  }

  var API = {
    TAU: TAU, pol: pol, mat: mat, matL: matL, przezr: przezr, linia: linia, punktyOkregu: punktyOkregu, okrag: okrag,
    rura: rura, teksturaRadialna: teksturaRadialna, poswiata: poswiata, kula: kula, skieruj: skieruj, grot: grot,
    kopulaNieba: kopulaNieba, liniaLasu: liniaLasu, trawa: trawa, czlowiek: czlowiek
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.ZjawiskaRysunek = API;
})(typeof self !== 'undefined' ? self : this);
