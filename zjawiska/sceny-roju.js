'use strict';
/* Sceny roju meteorów — budowane Z WPISU ROJU (`ZjawiskaRoje.roj(id)`), bez danych konkretnego roju w kodzie:
   radiant, tempo, jasności i daty przychodzą z wpisu albo z parametrów, więc następny rój bierze te sceny bez zmian.
     - niebo(c, roj, { lat, lon, jd, lm, r? }) → { grupa, gwiazda(nazwa), radiant, ustaw({ lm }), jasnosc(k), animuj }:
       gwiazdy katalogu (`ctx.dane.niebo` = geo/sky-data.json) w układzie horyzontu obserwatora w chwili `jd`
       (+y zenit, +z północ, +x zachód — SkyMath.horizonToLocal); `lm` = zasięg gwiazdowy (uniform, płynnie zmienny),
     - lakaNoc(c, { patrzy, ksiezyc, czlowiek? }) → { grupa, czlowiek, cien, wlasneSwiatlo, animuj(t), ustaw({ tlo, ksiezyc, czlowiek }) }:
       łąka z kierunkiem patrzenia `patrzy` (azymut [°] jak w SkyMath, wymagany): człowiek stoi twarzą w tę stronę,
       wachlarz trawy leży przed nim. `ksiezyc: { alt, az }` (nad horyzontem) = materiały `matL` w świetle
       kierunkowym z kierunku Księżyca, cień człowieka to ciemna plama długości wzrost / tan(alt) w kierunku
       przeciwnym do Księżyca; `ksiezyc: null` = noc bez Księżyca (bez jego światła i bez cienia). Scena ma własne
       światło (`wlasneSwiatlo: true`): widok gasi wtedy światła silnika,
     - smugiNaNiebie(c, { r }) → { grupa, pokaz(lista, t, { slad }) }: smugi z `ZjawiskaRoje.smugi` / `nakladka`
       (każda leci w swoim `czas`, tempo 1:1); `slad: true` zostawia słaby ślad (nakładka). Stan = funkcja (lista, t),
     - nakladkaNaNiebie(roj, war, jdNieba): `ZjawiskaRoje.nakladka` z kierunkami przeniesionymi na niebo chwili
       `jdNieba` (obrót wokół bieguna świata, jak zdjęcia składane po gwiazdach) — radianty wszystkich godzin w jednym punkcie.
   Własne ShaderMaterial bez chunków logdepthbuf_* (renderer zjawisk nie ma logarithmicDepthBuffer). Wszystko, co scena
   tworzy (geometrie, materiały, światła), wisi w zwracanej grupie — widok zwalnia to przy wyjściu (`zwolnijPrzebieg`).
   Plik przeglądarkowy (`window.ZjawiskaScenyRoju`); w node `require` zwraca te same funkcje (THREE tylko w środku). */
(function (root) {
  var wNode = typeof module !== 'undefined' && module.exports;
  var Roje = wNode ? require('./roje.js') : root.ZjawiskaRoje;
  var Sky = wNode ? require('../sky-math.js') : root.SkyMath;
  var Eph = wNode ? require('../ephemeris.js') : root.Ephemeris;
  var Rys = wNode ? require('./rysunek.js') : root.ZjawiskaRysunek;

  var RAD = Math.PI / 180;
  var LM_OKA = 6.5;              // zasięg gołego oka pod idealnym niebem (to samo co domyślne lm w ZjawiskaRoje.smugi)
  var R_NIEBA = 228;             // promień sfery gwiazd (wewnątrz kopuły łąki o promieniu 240)

  function zawin360(a) { a %= 360; return a < 0 ? a + 360 : a; }
  function lstDeg(jd, lon) { return zawin360(Eph.gmst(jd) / RAD + lon); }
  function wektor(altAz) { var v = Sky.horizonToLocal(altAz.alt, altAz.az); return [v.x, v.y, v.z]; }
  function doAltAz(v) { return { alt: Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD, az: zawin360(Math.atan2(-v[0], v[2]) / RAD) }; }
  // Rodrigues: v obrócony o k [rad] wokół jednostkowej osi `os`
  function obroc(v, os, k) {
    var c = Math.cos(k), s = Math.sin(k), d = (os[0] * v[0] + os[1] * v[1] + os[2] * v[2]) * (1 - c);
    return [v[0] * c + (os[1] * v[2] - os[2] * v[1]) * s + os[0] * d,
      v[1] * c + (os[2] * v[0] - os[0] * v[2]) * s + os[1] * d,
      v[2] * c + (os[0] * v[1] - os[1] * v[0]) * s + os[2] * d];
  }
  // Kierunek z chwili o czasie gwiazdowym lstZ → ten sam punkt nieba (RA/Dec) przy lstDo: obrót wokół bieguna świata
  // (oś = biegun północny w układzie łąki, alt = szerokość, az = 0) o −(lstDo − lstZ).
  function przeniesKierunek(altAz, lat, lstZ, lstDo) {
    return doAltAz(obroc(wektor(altAz), wektor({ alt: lat, az: 0 }), -(lstDo - lstZ) * RAD));
  }
  function nakladkaNaNiebie(roj, war, jdNieba) {
    var n = Roje.nakladka(roj, war), lstDo = lstDeg(jdNieba, war.lon);
    var smugi = n.smugi.map(function (s) {
      var g = n.poGodzinach[Math.min(n.poGodzinach.length - 1, Math.floor(s.t / 3600))], lz = lstDeg(g.jd, war.lon);
      var p = function (x) { return przeniesKierunek(x, war.lat, lz, lstDo); };
      return { t: s.t, czas: s.czas, mag: s.mag, a: p(s.a), b: p(s.b), radiant: p(s.radiant) };
    });
    return { smugi: smugi, liczba: n.liczba, godziny: n.godziny, poGodzinach: n.poGodzinach };
  }
  // Punkt wielkiego koła z a do b w ułamku u (wektory jednostkowe; slerp).
  function slerp(a, b, u) {
    var d = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), om = Math.acos(d);
    if (om < 1e-9) return a.slice();
    var s = Math.sin(om), wa = Math.sin((1 - u) * om) / s, wb = Math.sin(u * om) / s;
    return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
  }

  /* ---------- niebo z katalogu ---------- */
  var WIERZ_GWIAZD = [
    'attribute float aMag; uniform float uLm; uniform float uDpr; uniform float uJasnosc; varying float vA;',
    'void main(){',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '  float jas = sqrt(pow(10.0, -0.4 * (aMag - 1.0)));',               // względem gwiazdy 1 mag
    '  float widac = 1.0 - smoothstep(uLm - 0.3, uLm + 0.1, aMag);',      // zasięg gwiazdowy: słabsze gasną płynnie
    '  vA = clamp(0.3 + 0.9 * jas, 0.0, 1.0) * widac * uJasnosc;',
    '  gl_PointSize = widac > 0.001 ? (2.2 + 4.2 * min(jas, 1.5)) * uDpr : 0.0;',
    '}'].join('\n');
  var FRAG_GWIAZD = [
    'uniform vec3 uKolor; varying float vA;',
    'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.15, 1.0, r); a *= a;',
    '  if (vA * a < 0.003) discard; gl_FragColor = vec4(uKolor * vA * a, 1.0); }'].join('\n');

  function niebo(c, roj, o) {
    if (!c.dane || !c.dane.niebo) throw new Error('ZjawiskaScenyRoju.niebo: brak katalogu gwiazd w ctx.dane.niebo (pole `dane` definicji zjawiska)');
    if (!roj || !roj.radiant) throw new Error('ZjawiskaScenyRoju.niebo: brak wpisu roju');
    var T = c.THREE, g = new T.Group(), r = o.r || R_NIEBA;
    var gw = Roje.nieboHoryzontu(Roje.gwiazdyKatalogu(c.dane.niebo), { lat: o.lat, lstDeg: lstDeg(o.jd, o.lon), lm: Math.max(o.lm, LM_OKA) });
    var poz = new Float32Array(gw.length * 3), mag = new Float32Array(gw.length);
    gw.forEach(function (s, i) { poz[i * 3] = s.x * r; poz[i * 3 + 1] = s.y * r; poz[i * 3 + 2] = s.z * r; mag[i] = s.m; });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(poz, 3)); geo.setAttribute('aMag', new T.BufferAttribute(mag, 1));
    var uni = { uLm: { value: o.lm }, uDpr: { value: 1 }, uJasnosc: { value: 1 }, uKolor: { value: c.kolor('atrament') } };
    var punkty = new T.Points(geo, new T.ShaderMaterial({ uniforms: uni, vertexShader: WIERZ_GWIAZD, fragmentShader: FRAG_GWIAZD,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    punkty.frustumCulled = false; g.add(punkty);
    var h = Roje.wysokoscRadiantu(roj, o.jd, o.lat, o.lon), rv = wektor(h);
    var radiant = new T.Object3D(); radiant.position.set(rv[0] * r, rv[1] * r, rv[2] * r);
    g.add(radiant);
    var kotwice = {};
    var api = { grupa: g, radiant: radiant,
      // Object3D w miejscu gwiazdy katalogu (etykiety); null, gdy gwiazdy nie ma nad horyzontem
      gwiazda: function (nazwa) {
        if (kotwice[nazwa]) return kotwice[nazwa];
        var s = gw.filter(function (x) { return x.n === nazwa; })[0];
        if (!s) return null;
        var k = new T.Object3D(); k.position.set(s.x * r, s.y * r, s.z * r);
        g.add(k); kotwice[nazwa] = k;
        return k;
      },
      ustaw: function (u) { uni.uLm.value = (u && u.lm != null) ? u.lm : o.lm; },
      jasnosc: function (k) { uni.uJasnosc.value = k; },
      animuj: function () { uni.uDpr.value = c.rozmiar().dpr || 1; } };
    api.ustaw({});
    return api;
  }

  /* ---------- łąka nocą ---------- */
  function lakaNoc(c, o) {
    var T = c.THREE, g = new T.Group(), los = c.generator(o.ziarno || 1957), ks = o.ksiezyc;
    if (!(typeof o.patrzy === 'number' && isFinite(o.patrzy))) throw new Error('ZjawiskaScenyRoju.lakaNoc: patrzy (azymut [°]) ma być liczbą, jest ' + o.patrzy);
    if (ks !== null && !(ks && ks.alt > 0)) throw new Error('ZjawiskaScenyRoju.lakaNoc: Księżyc ma być nad horyzontem (alt > 0) albo null (noc bez Księżyca), jest ' + (ks && ks.alt));
    var A = o.patrzy * RAD, przod = wektor({ alt: 0, az: o.patrzy });
    // niebo nocy: bez poświaty zachodu, jasność tła ustawiana (`tlo`)
    var kopula = Rys.kopulaNieba(c, { r: 240, poswiata: null, barwy: { horyzont: 'granat-tlo', lak: 'granat-tlo', zenit: 'granat-tlo', noc: 'pustka' } });
    var uk = kopula.userData.uniformy, zenit0 = uk.uZenit.value.clone();
    g.add(kopula);
    // światło sceny: Księżyc (kierunkowe z jego kierunku) i słaba poświata nieba
    var swiatlo = null;
    if (ks) {
      var kv = wektor(ks);
      swiatlo = new T.DirectionalLight(c.kolor('atrament').lerp(c.kolor('granat'), 0.45), 1); swiatlo.position.set(kv[0] * 60, kv[1] * 60, kv[2] * 60); g.add(swiatlo);
    }
    var otoczenie = new T.AmbientLight(c.kolor('granat'), 0.14); g.add(otoczenie);
    // szron: grunt (Lambert), las czarny, trawa w kolorze szronu w cieniu źdźbeł — wachlarz przed człowiekiem
    var grunt = new T.Mesh(new T.CircleGeometry(235, 64), Rys.matL(c, 'atrament', {}, 0.62)); grunt.rotation.x = -Math.PI / 2; g.add(grunt);
    g.add(Rys.liniaLasu(c, { r: 150, los: los, material: Rys.mat(c, 'pustka', { side: T.DoubleSide }) }));
    var tra = Rys.trawa(c, { los: los, kierunek: Math.atan2(przod[2], przod[0]), rozrzut: 2.6, n: 1400, material: { color: c.kolor('atrament-2').multiplyScalar(0.3) } });
    g.add(tra.siatka);
    // człowiek twarzą w stronę `patrzy` (prymityw patrzy na −z, czyli az 180°)
    var czlowiek = Rys.czlowiek(c, { material: Rys.matL(c, 'atrament-3', {}, 0.8) });
    czlowiek.rotation.y = Math.PI - A;
    if (o.czlowiek) czlowiek.position.fromArray(o.czlowiek);
    g.add(czlowiek);
    // cień: ciemna plama od stóp w stronę przeciwną do Księżyca, długość = wzrost / tan(wysokość Księżyca)
    var cien = null, mc = null;
    if (ks) {
      var wzrost = new T.Box3().setFromObject(czlowiek).max.y, dl = wzrost / Math.tan(ks.alt * RAD), azC = zawin360(ks.az + 180);
      var kc = wektor({ alt: 0, az: azC });
      mc = Rys.mat(c, 'pustka', { transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      cien = new T.Mesh(new T.CircleGeometry(0.5, 40), mc);
      cien.scale.set(0.44, dl, 1);                               // elipsa 0,22 × dl/2 w płaszczyźnie XY → leży na gruncie
      cien.rotation.order = 'YXZ'; cien.rotation.set(-Math.PI / 2, Math.atan2(kc[0], kc[2]), 0);
      cien.position.set(czlowiek.position.x + kc[0] * dl / 2, 0.006, czlowiek.position.z + kc[2] * dl / 2);
      cien.userData = { dlugosc: dl, wzrost: wzrost, az: azC };
      g.add(cien);
    }
    var api = { grupa: g, czlowiek: czlowiek, cien: cien, wlasneSwiatlo: true,
      // tlo: jasność tła nieba (1 = granat nocy), ksiezyc: udział światła Księżyca 0..1 (bez Księżyca w scenie zawsze 0)
      ustaw: function (u) {
        u = u || {};
        var tlo = u.tlo == null ? 1 : u.tlo, k = ks ? (u.ksiezyc == null ? 1 : u.ksiezyc) : 0;
        uk.uZenit.value.copy(zenit0).multiplyScalar(tlo);
        if (swiatlo) swiatlo.intensity = k;
        otoczenie.intensity = 0.05 + 0.09 * k;
        if (mc) mc.opacity = 0.62 * k;
        czlowiek.visible = u.czlowiek !== false;
      },
      animuj: function (t) { tra.uniformy.uCzas.value = t; } };
    api.ustaw({});
    return api;
  }

  /* ---------- smugi ---------- */
  // Wstęga w przestrzeni ekranu (szerokość w pikselach, niezależna od odległości): każdy odcinek łuku smugi to czworokąt,
  // wierzchołek zna drugi koniec odcinka (aInny, aZn = zwrot), więc kierunek liczy się po rzucie na ekran.
  var WIERZ_SMUG = [
    'attribute vec3 aInny; attribute float aZn; attribute float aBok; attribute float aU; attribute vec3 aSmuga;',
    'uniform vec2 uRozdz; uniform float uSzer; varying float vU; varying vec3 vS;',
    'void main(){',
    '  vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '  vec4 b = projectionMatrix * modelViewMatrix * vec4(aInny, 1.0);',
    '  vU = aU; vS = aSmuga;',
    '  if (a.w <= 0.0 || b.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }',
    '  vec2 pol = uRozdz * 0.5, d = (b.xy / b.w - a.xy / a.w) * pol * aZn; float l = length(d);',
    '  d = l > 1e-5 ? d / l : vec2(1.0, 0.0);',
    '  float w = uSzer * (0.6 + 0.4 * aSmuga.z) * (0.45 + 0.55 * aU);',        // grubsza ku głowie i przy jasnych
    '  a.xy += vec2(-d.y, d.x) * aBok * w * 0.5 / pol * a.w;',
    '  gl_Position = a;',
    '}'].join('\n');
  var FRAG_SMUG = [
    'uniform float uT; uniform float uSlad; uniform vec3 uKolor; varying float vU; varying vec3 vS;',
    'void main(){',
    '  float dt = uT - vS.x; if (dt < 0.0) discard;',
    '  float glowa = clamp(dt / vS.y, 0.0, 1.0); if (vU > glowa + 1e-4) discard;',
    '  float ogon = exp(-(glowa - vU) * 4.0);',                                    // świecący ślad za głową
    '  float wygas = dt > vS.y ? exp(-(dt - vS.y) / 0.2) : 1.0;',                  // po końcu lotu gaśnie w ~0,2 s
    '  float j = vS.z * ogon * wygas * clamp(dt / 0.05, 0.0, 1.0);',
    '  j = max(j, uSlad * (0.08 + 0.2 * vS.z));',                                  // nakładka: słaby ślad zostaje
    '  if (j < 0.004) discard;',
    '  gl_FragColor = vec4(uKolor * j, 1.0); }'].join('\n');
  var ODCINKI = 20;

  function smugiNaNiebie(c, o) {
    var T = c.THREE, g = new T.Group(), r = (o && o.r) || 220, siatki = [];
    var uni = { uT: { value: 0 }, uSlad: { value: 0 }, uKolor: { value: c.kolor('zar').multiplyScalar(1.5) }, uRozdz: { value: new T.Vector2(1, 1) }, uSzer: { value: 2 } };
    var mat = new T.ShaderMaterial({ uniforms: uni, vertexShader: WIERZ_SMUG, fragmentShader: FRAG_SMUG,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    // ta sama skala co gwiazdy nieba: smuga 4 mag świeci jak gwiazda 4 mag
    function jasnoscSmugi(mag) { return Math.min(1, 0.3 + 0.9 * Math.sqrt(Math.pow(10, -0.4 * (mag - 1)))); }
    function zbuduj(lista) {
      var n = lista.length * ODCINKI * 6, P = new Float32Array(n * 3), I = new Float32Array(n * 3), Z = new Float32Array(n), B = new Float32Array(n), U = new Float32Array(n), S = new Float32Array(n * 3), w = 0;
      lista.forEach(function (s) {
        var A = wektor(s.a), Bv = wektor(s.b), sm = [s.t, s.czas, jasnoscSmugi(s.mag)];
        for (var i = 0; i < ODCINKI; i++) {
          var p0 = slerp(A, Bv, i / ODCINKI), p1 = slerp(A, Bv, (i + 1) / ODCINKI);
          // dwa trójkąty: (p0−, p0+, p1−), (p1−, p0+, p1+)
          [[p0, p1, 1, -1, i], [p0, p1, 1, 1, i], [p1, p0, -1, -1, i + 1], [p1, p0, -1, -1, i + 1], [p0, p1, 1, 1, i], [p1, p0, -1, 1, i + 1]].forEach(function (v) {
            P.set([v[0][0] * r, v[0][1] * r, v[0][2] * r], w * 3); I.set([v[1][0] * r, v[1][1] * r, v[1][2] * r], w * 3);
            Z[w] = v[2]; B[w] = v[3]; U[w] = v[4] / ODCINKI; S.set(sm, w * 3); w++;
          });
        }
      });
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('aInny', new T.BufferAttribute(I, 3));
      geo.setAttribute('aZn', new T.BufferAttribute(Z, 1)); geo.setAttribute('aBok', new T.BufferAttribute(B, 1));
      geo.setAttribute('aU', new T.BufferAttribute(U, 1)); geo.setAttribute('aSmuga', new T.BufferAttribute(S, 3));
      var m = new T.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; g.add(m);
      return m;
    }
    return { grupa: g,
      // Rysuje `lista` ([{ t, czas, a, b, mag }], t w czasie sceny) w chwili `t`. Siatka budowana raz na listę (ta sama
      // tablica = ta sama siatka), więc wywołanie co klatkę jest tanie i nie zależy od poprzednich klatek.
      pokaz: function (lista, t, opcje) {
        var cel = null;
        if (lista && lista.length) {
          for (var i = 0; i < siatki.length; i++) if (siatki[i].lista === lista) cel = siatki[i].siatka;
          if (!cel) { cel = zbuduj(lista); siatki.push({ lista: lista, siatka: cel }); }
        }
        siatki.forEach(function (s) { s.siatka.visible = s.siatka === cel; });
        var rz = c.rozmiar(), dpr = rz.dpr || 1;
        uni.uT.value = t; uni.uSlad.value = opcje && opcje.slad ? 1 : 0;
        uni.uRozdz.value.set(Math.max(1, rz.w * dpr), Math.max(1, rz.h * dpr)); uni.uSzer.value = 2.2 * dpr;
      } };
  }

  var API = { niebo: niebo, lakaNoc: lakaNoc, smugiNaNiebie: smugiNaNiebie, nakladkaNaNiebie: nakladkaNaNiebie,
    przeniesKierunek: przeniesKierunek };
  if (wNode) module.exports = API;
  else root.ZjawiskaScenyRoju = API;
})(typeof self !== 'undefined' ? self : this);
