'use strict';
/* Sceny roju meteorów — budowane Z WPISU ROJU (`ZjawiskaRoje.roj(id)`), bez danych konkretnego roju w kodzie:
   radiant, tempo, jasności i daty przychodzą z wpisu albo z parametrów, więc następny rój bierze te sceny bez zmian.
     - niebo(c, roj, { lat, lon, jd, lm, r?, wNieskonczonosci? }) → { grupa, gwiazda(nazwa), radiant, ustaw({ lm }), jasnosc(k), animuj }:
       gwiazdy katalogu (`ctx.dane.niebo` = geo/sky-data.json) w układzie horyzontu obserwatora w chwili `jd`
       (+y zenit, +z północ, +x zachód — SkyMath.horizonToLocal); `lm` = zasięg gwiazdowy (uniform, płynnie zmienny);
       `wNieskonczonosci: { kotwica?, zasieg? }` = sfera co klatkę w miejscu kamery (gwiazdy i radiant w swoich kierunkach
       z każdego miejsca sceny — przekrój atmosfery ma setki jednostek), a przy kamerze w `kotwica` (oko łąki) tam, gdzie
       niebo łąki (`srodekNieba`: przenikanie w moście nie podwaja gwiazd),
     - lakaNoc(c, { patrzy, ksiezyc, czlowiek? }) → { grupa, czlowiek, cien, wlasneSwiatlo, animuj(t), ustaw({ tlo, ksiezyc, czlowiek }) }:
       łąka z kierunkiem patrzenia `patrzy` (azymut [°] jak w SkyMath, wymagany): człowiek stoi twarzą w tę stronę,
       wachlarz trawy leży przed nim. `ksiezyc: { alt, az }` (nad horyzontem) = materiały `matL` w świetle
       kierunkowym z kierunku Księżyca, cień człowieka to ciemna plama długości wzrost / tan(alt) w kierunku
       przeciwnym do Księżyca; `ksiezyc: null` = noc bez Księżyca (bez jego światła i bez cienia). Scena ma własne
       światło (`wlasneSwiatlo: true`): widok gasi wtedy światła silnika,
     - smugiNaNiebie(c, { r }) → { grupa, pokaz(lista, t, { slad }) }: smugi z `ZjawiskaRoje.smugi` / `nakladka`
       (każda leci w swoim `czas`, tempo 1:1); `slad: true` zostawia słaby ślad (nakładka). Stan = funkcja (lista, t),
     - nakladkaNaNiebie(roj, war, jdNieba): `ZjawiskaRoje.nakladka` z kierunkami przeniesionymi na niebo chwili
       `jdNieba` (obrót wokół bieguna świata, jak zdjęcia składane po gwiazdach) — radianty wszystkich godzin w jednym punkcie,
     - skalaPionowa(kmNaJednostke) → y(km), przekrojAtmosfery(roj, { lat, lon, jd }, o?), smugaNaTorze(przekroj, nr, { v, czas }):
       czyste rachunki przekroju atmosfery (jedna stała skali, wysokości z `ZjawiskaRoje.ATMOSFERA`, tory równoległe
       do radiantu chwili i miejsca, smuga 1:1 = droga v · czas),
     - atmosfera(c, roj, { lat, lon, jd }, o?) → { grupa, tory, przekroj, kotwice, ustaw({ krycie }), smuga(s, dt), animuj }:
       przekrój w scenie (grunt, pas świecenia, samolot, stacja, obserwator, tory),
     - makroOkrucha(c, { srodek, ruch, obok, r, ksiezyc? }) → { grupa, okruch, piasek, powietrze, wlasneSwiatlo, ustaw({ krycie, zar, piasek }), animuj(t) }:
       schemat okrucha obok ziarenka piasku i świecącego wokół niego powietrza.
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
      animuj: function () {
        uni.uDpr.value = c.rozmiar().dpr || 1;
        if (o.wNieskonczonosci) {                                     // niebo jedzie z kamerą: kierunki bez paralaksy
          var w = o.wNieskonczonosci, k = c.kamera.position;
          g.position.fromArray(srodekNieba([k.x, k.y, k.z], w.kotwica || null, w.zasieg || 2));
        }
      } };
    api.ustaw({});
    return api;
  }

  // Środek sfery nieba „w nieskończoności” zakotwiczonego w oku łąki: kamera w kotwicy → (0,0,0) (dokładnie tam, gdzie
  // niebo łąki, więc przenikanie łąki w samo niebo nie podwaja gwiazd), dalej niż `zasieg` od kotwicy → w kamerze (czysta
  // nieskończoność); pomiędzy gładko. Bez kotwicy zawsze w kamerze.
  function srodekNieba(kamera, kotwica, zasieg) {
    if (!kotwica) return kamera.slice();
    if (!(zasieg > 0)) throw new Error('ZjawiskaScenyRoju.srodekNieba: zasieg ma być dodatni, jest ' + zasieg);
    var d = Math.hypot(kamera[0] - kotwica[0], kamera[1] - kotwica[1], kamera[2] - kotwica[2]), x = Math.min(1, d / zasieg);
    var f = 1 - x * x * (3 - 2 * x);
    return [kamera[0] - kotwica[0] * f, kamera[1] - kotwica[1] * f, kamera[2] - kotwica[2] * f];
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

  /* ---------- przekrój atmosfery: czyste rachunki (node i przeglądarka) ---------- */
  var KM_NA_JEDNOSTKE = 5;                    // JEDNA stała skali przekroju: 1 jednostka sceny = 5 km, w pionie i w poziomie
  var ZLOTY = Math.PI * (3 - Math.sqrt(5));   // kąt złoty: tory rozłożone równo w przekroju wiązki
  var PRZEKROJ = { tory: 13, rozrzutKm: 70, przedluzenieKm: 300, samolotPoziomoKm: -160, stacjaPoziomoKm: -260,
    zapasKm: 600, gruntKm: 80 };
  function dodaj(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function iloczyn(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  // Wysokość [km] → współrzędna sceny; ta sama funkcja dla samolotu, świecenia i stacji (skala liniowa).
  function skalaPionowa(kmNaJednostke) {
    if (!(typeof kmNaJednostke === 'number' && isFinite(kmNaJednostke) && kmNaJednostke > 0)) {
      throw new Error('ZjawiskaScenyRoju.skalaPionowa: kmNaJednostke ma być liczbą dodatnią, jest ' + kmNaJednostke);
    }
    return function (km) { return km / kmNaJednostke; };
  }
  // Punkt toru (prosta przez `przes` wzdłuż `kier`) na wysokości Y sceny.
  function naWysokosci(przes, kier, Y) { return dodaj(przes, kier, (Y - przes[1]) / kier[1]); }
  // Przekrój: pionowa płaszczyzna przez obserwatora i azymut radiantu (`poziom` = poziomo w stronę radiantu, +y w górę),
  // `bok` = jej normalna (kamera patrząca z boku w −bok ma `poziom` w prawo kadru). Tory = proste RÓWNOLEGŁE do kierunku
  // radiantu chwili i miejsca (`war` = { lat, lon, jd }), przesunięte w poprzek wiązki (kąt złoty, promień `rozrzutKm`);
  // świecą od blyskKm[1] do blyskKm[0], `przedluzenie` = ten sam tor wyżej (droga okrucha, zanim wpadł w powietrze).
  // Samolot i stacja leżą w płaszczyźnie przekroju, `samolotPoziomoKm` / `stacjaPoziomoKm` od obserwatora wzdłuż `poziom`.
  // Wszystkie odległości przez jedną skalę `naScene` (kmNaJednostke).
  function przekrojAtmosfery(roj, war, o) {
    if (!roj || !roj.radiant) throw new Error('ZjawiskaScenyRoju.przekrojAtmosfery: brak wpisu roju');
    o = Object.assign({}, PRZEKROJ, o || {});
    var atm = o.atmosfera || Roje.ATMOSFERA, k = o.kmNaJednostke != null ? o.kmNaJednostke : KM_NA_JEDNOSTKE, y = skalaPionowa(k);
    var h = Roje.wysokoscRadiantu(roj, war.jd, war.lat, war.lon);
    if (!(h.alt > 0)) throw new Error('ZjawiskaScenyRoju.przekrojAtmosfery: radiant pod horyzontem (wysokość ' + h.alt + '°) — torów nie widać z tego miejsca');
    var R = wektor(h), H = wektor({ alt: 0, az: h.az }), G = [0, 1, 0], P = norm(iloczyn(H, G));
    var N = norm(iloczyn(P, R));             // w płaszczyźnie przekroju, prostopadle do torów (w górę kadru patrzącego w radiant)
    var O = (o.obserwator || [0, 0, 0]).slice(), rr = y(o.rozrzutKm);
    var gora = y(atm.blyskKm[1]), dol = y(atm.blyskKm[0]), konc = y(o.przedluzenieKm), tory = [];
    for (var i = 0; i < o.tory; i++) {
      var r = rr * Math.sqrt((i + 0.5) / o.tory), f = i * ZLOTY, przes = dodaj(dodaj(O, N, r * Math.cos(f)), P, r * Math.sin(f));
      tory.push({ przes: przes, swiecenie: [naWysokosci(przes, R, gora), naWysokosci(przes, R, dol)],
        przedluzenie: [naWysokosci(przes, R, konc), naWysokosci(przes, R, gora)] });
    }
    function wPlaszczyznie(hKm, Y) { return dodaj(dodaj(O, H, y(hKm)), G, Y); }
    var samolot = wPlaszczyznie(o.samolotPoziomoKm, y(atm.samolotKm)), stacja = wPlaszczyznie(o.stacjaPoziomoKm, y(atm.stacjaKm));
    // zasięg poziomy z geometrii (przy niskim radiancie przedłużenie sięga przedluzenieKm / tan(alt) od obserwatora):
    // `zawartosc` = od skrajnego do skrajnego punktu przekroju wzdłuż `poziom`, `zakres` (grunt, pas) = zawartość ± zapasKm
    var xs = [O, samolot, stacja];
    tory.forEach(function (t) { xs.push(t.swiecenie[0], t.swiecenie[1], t.przedluzenie[0]); });
    xs = xs.map(function (q) { return q[0] * H[0] + q[1] * H[1] + q[2] * H[2]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    return { kmNaJednostke: k, naScene: y, radiant: { alt: h.alt, az: h.az }, kierunek: R, poziom: H, bok: P, wpoprzek: N,
      obserwator: O, tory: tory, pas: [dol, gora], przedluzenie: konc, grunt: y(o.gruntKm),
      zawartosc: [x0, x1], zakres: [x0 - y(o.zapasKm), x1 + y(o.zapasKm)],
      samolot: samolot, stacja: stacja,
      punkt: function (hKm, yKm) { return wPlaszczyznie(hKm, y(yKm)); } };
  }
  // Jedna smuga na torze `nr` w tempie 1:1: droga = v · czas [km], w środku pasa świecenia toru; a = początek (wyżej), b = koniec.
  function smugaNaTorze(p, nr, o) {
    var t = p.tory[nr];
    if (!t) throw new Error('ZjawiskaScenyRoju.smugaNaTorze: nie ma toru ' + nr + ' (jest ' + p.tory.length + ')');
    if (!(o.v > 0 && o.czas > 0)) throw new Error('ZjawiskaScenyRoju.smugaNaTorze: v i czas mają być dodatnie');
    var droga = o.v * o.czas, L = droga / p.kmNaJednostke, A = t.swiecenie[0], B = t.swiecenie[1];
    var S = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], a = dodaj(S, p.kierunek, L / 2), b = dodaj(S, p.kierunek, -L / 2);
    if (a[1] > p.pas[1] + 1e-9 || b[1] < p.pas[0] - 1e-9) throw new Error('ZjawiskaScenyRoju.smugaNaTorze: smuga ' + droga + ' km nie mieści się w pasie świecenia');
    return { tor: nr, a: a, b: b, czas: o.czas, drogaKm: droga };
  }

  /* ---------- przekrój atmosfery: scena ---------- */
  // Wstęga 3D o szerokości w pikselach ekranu (jak smugi na niebie, ale między punktami sceny): odcinki [A, B] dzielone
  // na ODC_WSTEGI części; aU = 0 w A, 1 w B. `uCzas` > 0 = smuga (głowa biegnie od A do B w uCzas sekund, ogon za nią),
  // `uCzas` = 0 = tor stały (najjaśniejszy w środku pasa).
  var WIERZ_WSTEGI = [
    'attribute vec3 aInny; attribute float aZn; attribute float aBok; attribute float aU;',
    'uniform vec2 uRozdz; uniform float uSzer; varying float vU;',
    'void main(){',
    '  vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '  vec4 b = projectionMatrix * modelViewMatrix * vec4(aInny, 1.0);',
    '  vU = aU;',
    '  if (a.w <= 0.0 || b.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }',
    '  vec2 pol = uRozdz * 0.5, d = (b.xy / b.w - a.xy / a.w) * pol * aZn; float l = length(d);',
    '  d = l > 1e-5 ? d / l : vec2(1.0, 0.0);',
    '  a.xy += vec2(-d.y, d.x) * aBok * uSzer * 0.5 / pol * a.w;',
    '  gl_Position = a;',
    '}'].join('\n');
  var FRAG_WSTEGI = [
    'uniform vec3 uKolor; uniform float uKrycie; uniform float uT; uniform float uCzas; varying float vU;',
    'void main(){',
    '  float j;',
    '  if (uCzas > 0.0) {',
    '    if (uT < 0.0) discard;',
    '    float glowa = clamp(uT / uCzas, 0.0, 1.0); if (vU > glowa + 1e-4) discard;',
    '    j = exp(-(glowa - vU) * 4.0) * (uT > uCzas ? exp(-(uT - uCzas) / 0.2) : 1.0) * clamp(uT / 0.05, 0.0, 1.0);',
    '  } else j = 0.3 + 0.7 * pow(sin(3.14159265 * vU), 0.6);',
    '  j *= uKrycie; if (j < 0.004) discard;',
    '  gl_FragColor = vec4(uKolor * j, 1.0); }'].join('\n');
  var ODC_WSTEGI = 12;
  function geometriaWstegi(T, pary) {
    var n = pary.length * ODC_WSTEGI * 6, P = new Float32Array(n * 3), I = new Float32Array(n * 3), Z = new Float32Array(n), B = new Float32Array(n), U = new Float32Array(n), w = 0;
    function lerp(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
    pary.forEach(function (ab) {
      for (var i = 0; i < ODC_WSTEGI; i++) {
        var p0 = lerp(ab[0], ab[1], i / ODC_WSTEGI), p1 = lerp(ab[0], ab[1], (i + 1) / ODC_WSTEGI);
        [[p0, p1, 1, -1, i], [p0, p1, 1, 1, i], [p1, p0, -1, -1, i + 1], [p1, p0, -1, -1, i + 1], [p0, p1, 1, 1, i], [p1, p0, -1, 1, i + 1]].forEach(function (v) {
          P.set(v[0], w * 3); I.set(v[1], w * 3); Z[w] = v[2]; B[w] = v[3]; U[w] = v[4] / ODC_WSTEGI; w++;
        });
      }
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('aInny', new T.BufferAttribute(I, 3));
    geo.setAttribute('aZn', new T.BufferAttribute(Z, 1)); geo.setAttribute('aBok', new T.BufferAttribute(B, 1)); geo.setAttribute('aU', new T.BufferAttribute(U, 1));
    return geo;
  }
  function czworokat(T, a, b, c2, d) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(a.concat(b, c2, d)), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }

  // atmosfera(c, roj, war, o?) → { grupa, tory, przekroj, kotwice, ustaw({ krycie }), smuga(s, dt), animuj(t) }:
  // przekrój `przekrojAtmosfery` w scenie. W płaszczyźnie przekroju: grunt (pas pod y = 0), pas świecenia, znaczki
  // samolotu i stacji (powiększone — w skali są tylko ich wysokości) i obserwator; w przestrzeni: tory (świecący
  // odcinek + gasnące przedłużenie w górę). Płaszczyzna zawiera kierunek radiantu, więc z miejsca obserwatora patrzącego
  // w radiant znika (widać ją z krawędzi), a zostają tory zbiegające się w radiancie. `ustaw({ krycie })` = pełny stan
  // (krycie całości, smuga schowana); `smuga(s, dt)` = smuga ze `smugaNaTorze` dt sekund po starcie (dt < 0 albo null:
  // schowana). Kotwice etykiet: samolot, stacja, pas, obserwator.
  function atmosfera(c, roj, war, o) {
    var T = c.THREE, g = new T.Group(), p = przekrojAtmosfery(roj, war, o), y = p.naScene;
    var mats = [];                     // [materiał, krycie bazowe]
    function zMat(m, k) { mats.push([m, k]); return m; }
    var uniWstegi = { uRozdz: { value: new T.Vector2(1, 1) } };
    function matWstegi(kolor, szer) {
      var u = { uRozdz: uniWstegi.uRozdz, uSzer: { value: szer }, uKolor: { value: c.kolor(kolor) }, uKrycie: { value: 1 }, uT: { value: -1 }, uCzas: { value: 0 } };
      return new T.ShaderMaterial({ uniforms: u, vertexShader: WIERZ_WSTEGI, fragmentShader: FRAG_WSTEGI, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    }
    var x0 = p.zakres[0], x1 = p.zakres[1];
    function pl(h, Y) { return dodaj(dodaj(p.obserwator, p.poziom, h), [0, 1, 0], Y); }
    function linia(punkty, kolor, krycie, kreski) {
      var l = Rys.linia(c, punkty.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }), kolor, { krycie: krycie, kreski: kreski, glebia: false });
      zMat(l.material, krycie); g.add(l); return l;
    }
    // grunt: pas pod powierzchnią w płaszczyźnie przekroju, krawędź = powierzchnia Ziemi (0 km)
    var grunt = new T.Mesh(czworokat(T, pl(x0, -p.grunt), pl(x1, -p.grunt), pl(x1, 0), pl(x0, 0)), zMat(Rys.mat(c, 'zloto-tlo', { side: T.DoubleSide, transparent: true }), 1));
    g.add(grunt);
    linia([pl(x0, 0), pl(x1, 0)], 'atrament-3', 0.8);
    // pas świecenia meteorów: blyskKm[0]–blyskKm[1]
    var pas = new T.Mesh(czworokat(T, pl(x0, p.pas[0]), pl(x1, p.pas[0]), pl(x1, p.pas[1]), pl(x0, p.pas[1])),
      zMat(Rys.mat(c, 'zar', { side: T.DoubleSide, transparent: true, opacity: 0.07, depthWrite: false, blending: T.AdditiveBlending }), 0.07));
    g.add(pas);
    linia([pl(x0, p.pas[0]), pl(x1, p.pas[0])], 'zar', 0.3, [1.2, 1.0]);
    linia([pl(x0, p.pas[1]), pl(x1, p.pas[1])], 'zar', 0.3, [1.2, 1.0]);
    // znaczki w płaszczyźnie przekroju (rozmiar umowny, wysokość w skali)
    function znak(punkty, kolor) {               // trójkąty w układzie (poziom, pion) wokół środka
      var poz = [];
      punkty.forEach(function (q) { var v = dodaj(dodaj([0, 0, 0], p.poziom, q[0]), [0, 1, 0], q[1]); poz.push(v[0], v[1], v[2]); });
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(poz), 3));
      return new T.Mesh(geo, zMat(Rys.mat(c, kolor, { side: T.DoubleSide, transparent: true }), 1));
    }
    var s = y(12);                                  // rozmiar znaczka [jednostki]
    var samolot = znak([[-0.55 * s, 0], [0.55 * s, 0.06 * s], [0.55 * s, -0.06 * s], [0.05 * s, 0], [-0.2 * s, 0.42 * s], [-0.05 * s, 0],
      [0.05 * s, 0], [-0.2 * s, -0.42 * s], [-0.05 * s, 0], [-0.55 * s, 0], [-0.68 * s, 0.22 * s], [-0.45 * s, 0]], 'atrament');
    samolot.position.fromArray(p.samolot); g.add(samolot);
    var stacja = znak([[-0.12 * s, -0.1 * s], [0.12 * s, -0.1 * s], [0.12 * s, 0.1 * s], [-0.12 * s, -0.1 * s], [0.12 * s, 0.1 * s], [-0.12 * s, 0.1 * s],
      [-0.75 * s, -0.04 * s], [-0.18 * s, -0.04 * s], [-0.18 * s, 0.04 * s], [-0.75 * s, -0.04 * s], [-0.18 * s, 0.04 * s], [-0.75 * s, 0.04 * s],
      [0.18 * s, -0.04 * s], [0.75 * s, -0.04 * s], [0.75 * s, 0.04 * s], [0.18 * s, -0.04 * s], [0.75 * s, 0.04 * s], [0.18 * s, 0.04 * s],
      [-0.7 * s, -0.3 * s], [-0.45 * s, -0.3 * s], [-0.45 * s, 0.3 * s], [-0.7 * s, -0.3 * s], [-0.45 * s, 0.3 * s], [-0.7 * s, 0.3 * s],
      [0.45 * s, -0.3 * s], [0.7 * s, -0.3 * s], [0.7 * s, 0.3 * s], [0.45 * s, -0.3 * s], [0.7 * s, 0.3 * s], [0.45 * s, 0.3 * s]], 'granat');
    stacja.position.fromArray(p.stacja); g.add(stacja);
    var obserwator = znak([[-0.05 * s, 0], [0.05 * s, 0], [0, 0.35 * s]], 'zloto');
    obserwator.position.fromArray(p.obserwator); g.add(obserwator);
    // tory: świecący odcinek (wstęga) i przedłużenie w górę, gasnące ku końcowi (addytywnie: czerń = przezroczystość)
    var tory = new T.Mesh(geometriaWstegi(T, p.tory.map(function (t) { return t.swiecenie; })), matWstegi('zar', 2.4));
    tory.frustumCulled = false; zMat(tory.material, 0.85); g.add(tory);
    var kp = [], kk = [], kz = c.kolor('zar');
    p.tory.forEach(function (t) {
      kp.push.apply(kp, t.przedluzenie[0].concat(t.przedluzenie[1]));
      kk.push(0, 0, 0, kz.r * 0.5, kz.g * 0.5, kz.b * 0.5);
    });
    var gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(new Float32Array(kp), 3)); gp.setAttribute('color', new T.BufferAttribute(new Float32Array(kk), 3));
    var przedl = new T.LineSegments(gp, zMat(new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 1));
    g.add(przedl);
    // smuga (jedna naraz): wstęga budowana raz na obiekt `smugaNaTorze`, pamięć kluczowana TOŻSAMOŚCIĄ obiektu —
    // wołać ze stałym obiektem; nowy obiekt w każdej klatce dokładałby siatkę co klatkę i pamięć rosłaby bez końca
    var smugi = [];
    function siatkaSmugi(sm) {
      for (var i = 0; i < smugi.length; i++) if (smugi[i].sm === sm) return smugi[i].m;
      var m = new T.Mesh(geometriaWstegi(T, [[sm.a, sm.b]]), matWstegi('zar', 3.2));
      m.material.uniforms.uCzas.value = sm.czas; m.material.uniforms.uKolor.value.multiplyScalar(1.5);
      m.frustumCulled = false; m.visible = false; g.add(m); smugi.push({ sm: sm, m: m });
      return m;
    }
    function kotwica(v) { var o3 = new T.Object3D(); o3.position.fromArray(v); g.add(o3); return o3; }
    var kotwice = { samolot: kotwica(p.samolot), stacja: kotwica(dodaj(p.stacja, [0, 1, 0], 0.4 * s)),
      pas: kotwica(pl(p.zawartosc[0] - y(25), (p.pas[0] + p.pas[1]) / 2)), obserwator: kotwica(p.obserwator) };
    var krycie = 1;
    var api = { grupa: g, tory: p.tory, przekroj: p, kotwice: kotwice,
      ustaw: function (u) {
        krycie = (u && u.krycie != null) ? Math.max(0, Math.min(1, u.krycie)) : 1;
        mats.forEach(function (mk) {
          if (mk[0].uniforms) mk[0].uniforms.uKrycie.value = mk[1] * krycie; else mk[0].opacity = mk[1] * krycie;
        });
        g.visible = krycie > 0.001;
        smugi.forEach(function (x) { x.m.visible = false; });
      },
      smuga: function (sm, dt) {
        var m = siatkaSmugi(sm);
        smugi.forEach(function (x) { x.m.visible = false; });
        m.visible = dt != null && dt >= 0 && dt < sm.czas + 1.5;
        m.material.uniforms.uT.value = dt == null ? -1 : dt;
        m.material.uniforms.uKrycie.value = krycie;
      },
      animuj: function () {
        var rz = c.rozmiar(), dpr = rz.dpr || 1;
        uniWstegi.uRozdz.value.set(Math.max(1, rz.w * dpr), Math.max(1, rz.h * dpr));
        tory.material.uniforms.uSzer.value = 2.4 * dpr;
        smugi.forEach(function (x) { x.m.material.uniforms.uSzer.value = 3.2 * dpr; });
      } };
    api.ustaw({});
    return api;
  }

  /* ---------- makro okrucha ---------- */
  // makroOkrucha(c, { srodek, ruch, obok, r, ksiezyc? }) → { grupa, okruch, piasek, powietrze, wlasneSwiatlo, ustaw({ krycie, zar, piasek }), animuj(t) }:
  // schemat (rozmiary poglądowe): okruch (nieregularna bryła promienia `r`) lecący w kierunku `ruch`, obok niego
  // (`obok`) ziarenko piasku; powietrze płynie wzdłuż okrucha (punkty, funkcja czasu), a przy `zar` > 0 świeci przed nim
  // (czapa ściśniętego powietrza) i za nim (ślad). Światło: Księżyc z kierunku `ksiezyc` ({ alt, az }), słaba poświata
  // nieba i ciepłe światło żaru. `ustaw` = pełny stan (krycie całości, zar 0..1, krycie ziarenka piasku).
  var WIERZ_POWIETRZA = [
    'attribute float aFaza; attribute vec2 aKolo;',
    'uniform float uT; uniform float uDl; uniform float uR; uniform float uZar; uniform float uDpr; uniform vec3 uS; uniform vec3 uRuch; uniform vec3 uX; uniform vec3 uY;',
    'varying float vA; varying float vZ;',
    'void main(){',
    '  float q = mod(aFaza * uDl + uT * uR * 9.0, uDl) - 0.3 * uDl;',            // wzdłuż −ruch: od przodu (q < 0) ku tyłowi
    '  float blisko = exp(-q * q / (uR * uR * 6.0));',
    '  vec2 k = aKolo * uR * (1.0 + 1.6 * blisko);',                              // powietrze rozchyla się przy okruchu
    '  vec3 p = uS - uRuch * q + uX * k.x + uY * k.y;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
    '  float brzeg = smoothstep(-0.3 * uDl, -0.18 * uDl, q) * (1.0 - smoothstep(0.55 * uDl, 0.7 * uDl, q));',
    '  float rr = length(aKolo);',
    '  vZ = uZar * exp(-rr * rr * 1.2) * (q > -uR * 1.5 ? exp(-max(q, 0.0) / (uDl * 0.35)) : 0.0);',
    '  vA = brzeg * (0.35 + 0.65 * vZ);',
    '  gl_PointSize = (1.6 + 2.6 * vZ) * uDpr;',
    '}'].join('\n');
  var FRAG_POWIETRZA = [
    'uniform vec3 uZimne; uniform vec3 uCieple; uniform float uKrycie; varying float vA; varying float vZ;',
    'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, r)) * vA * uKrycie;',
    '  if (a < 0.004) discard; gl_FragColor = vec4(mix(uZimne, uCieple, clamp(vZ * 1.4, 0.0, 1.0)) * a, 1.0); }'].join('\n');
  function makroOkrucha(c, o) {
    var T = c.THREE, g = new T.Group(), r = o.r, S = new T.Vector3().fromArray(o.srodek);
    var ruch = new T.Vector3().fromArray(o.ruch).normalize(), obok = new T.Vector3().fromArray(o.obok).normalize();
    var mats = [];
    function zMat(m, k) { mats.push([m, k]); return m; }
    // bryła o nierównej powierzchni (deterministycznie z kierunku wierzchołka — bez losowania)
    function bryla(rr, nier, faza) {
      var geo = new T.IcosahedronGeometry(rr, 3), pa = geo.attributes.position, v = new T.Vector3();
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).normalize();
        var d = 1 + nier * (Math.sin(v.x * 5.1 + faza) * Math.sin(v.y * 4.3 + 2 * faza) + 0.6 * Math.sin(v.z * 7.7 + v.x * 3.1 + faza));
        pa.setXYZ(i, v.x * rr * d, v.y * rr * d, v.z * rr * d);
      }
      geo.computeVertexNormals();
      return geo;
    }
    var okruch = new T.Mesh(bryla(r, 0.15, 0.7), zMat(Rys.matL(c, 'atrament-3', { transparent: true }, 0.55), 1));
    okruch.position.copy(S); g.add(okruch);
    var mPiasek = Rys.matL(c, 'zloto', { transparent: true }, 0.8);
    var piasek = new T.Mesh(bryla(r * 0.8, 0.1, 2.3), mPiasek);
    piasek.position.copy(S).addScaledVector(obok, r * 3.2); g.add(piasek);
    // światło: Księżyc, poświata nieba, żar
    var ks = null;
    if (o.ksiezyc) {
      var kv = wektor(o.ksiezyc);
      ks = new T.DirectionalLight(c.kolor('atrament'), 0.9); ks.position.set(S.x + kv[0], S.y + kv[1], S.z + kv[2]);
      ks.target.position.copy(S); g.add(ks); g.add(ks.target);
    }
    var otoczenie = new T.AmbientLight(c.kolor('granat'), 0.22); g.add(otoczenie);
    var cieplo = new T.PointLight(c.kolor('zar'), 0, r * 8, 2); cieplo.position.copy(S).addScaledVector(ruch, r * 1.8); g.add(cieplo);
    // świecące powietrze: czapa przed okruchem i ślad za nim (poświaty addytywne, gęsto — ciągła smuga, nie paciorki)
    var swiecenie = [];
    var czapa = Rys.poswiata(c, 'zar', r * 4.2, 0); czapa.position.copy(S).addScaledVector(ruch, r * 1.15); g.add(czapa); swiecenie.push([czapa, 0.42]);
    for (var i = 0; i < 32; i++) {
      var sp = Rys.poswiata(c, 'zar', r * (3.6 - i * 0.07), 0);
      sp.position.copy(S).addScaledVector(ruch, -r * (0.9 + i * 0.7)); g.add(sp); swiecenie.push([sp, 0.16 * Math.exp(-i / 14)]);
    }
    // powietrze: punkty płynące wzdłuż okrucha (w jego układzie powietrze leci do tyłu)
    var NP = 420, faza = new Float32Array(NP), kolo = new Float32Array(NP * 2), los = c.generator(o.ziarno || 33);
    for (var j = 0; j < NP; j++) {
      faza[j] = los(); var rk = 0.3 + 3.2 * Math.sqrt(los()), fk = los() * Math.PI * 2;
      kolo[j * 2] = rk * Math.cos(fk); kolo[j * 2 + 1] = rk * Math.sin(fk);
    }
    var gpw = new T.BufferGeometry();
    gpw.setAttribute('position', new T.BufferAttribute(new Float32Array(NP * 3), 3));
    gpw.setAttribute('aFaza', new T.BufferAttribute(faza, 1)); gpw.setAttribute('aKolo', new T.BufferAttribute(kolo, 2));
    var ox = new T.Vector3().crossVectors(ruch, obok).normalize(), oy = new T.Vector3().crossVectors(ruch, ox).normalize();
    var uniP = { uT: { value: 0 }, uDl: { value: r * 26 }, uR: { value: r }, uZar: { value: 0 }, uDpr: { value: 1 }, uS: { value: S.clone() },
      uRuch: { value: ruch.clone() }, uX: { value: ox }, uY: { value: oy }, uZimne: { value: c.kolor('atrament-3').multiplyScalar(0.5) },
      uCieple: { value: c.kolor('zar') }, uKrycie: { value: 1 } };
    var powietrzePkt = new T.Points(gpw, new T.ShaderMaterial({ uniforms: uniP, vertexShader: WIERZ_POWIETRZA, fragmentShader: FRAG_POWIETRZA,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    powietrzePkt.frustumCulled = false; g.add(powietrzePkt);
    var powietrze = new T.Object3D(); powietrze.position.copy(S).addScaledVector(ruch, -r * 9).addScaledVector(ox, r * 2.5); g.add(powietrze);
    var api = { grupa: g, okruch: okruch, piasek: piasek, powietrze: powietrze, wlasneSwiatlo: true,
      ustaw: function (u) {
        u = u || {};
        var k = u.krycie == null ? 1 : Math.max(0, Math.min(1, u.krycie)), z = u.zar == null ? 0 : Math.max(0, Math.min(1, u.zar));
        var kp = u.piasek == null ? 1 : Math.max(0, Math.min(1, u.piasek));
        mats.forEach(function (mk) { mk[0].opacity = mk[1] * k; });
        mPiasek.opacity = k * kp; piasek.visible = k * kp > 0.001;
        swiecenie.forEach(function (sw) { sw[0].material.opacity = sw[1] * z * k; sw[0].visible = z * k > 0.001; });
        cieplo.intensity = 0.9 * z * k;
        uniP.uZar.value = z; uniP.uKrycie.value = k;
        g.visible = k > 0.001;
      },
      animuj: function (t) { uniP.uT.value = t; uniP.uDpr.value = c.rozmiar().dpr || 1; } };
    api.ustaw({});
    return api;
  }

  var API = { niebo: niebo, lakaNoc: lakaNoc, smugiNaNiebie: smugiNaNiebie, nakladkaNaNiebie: nakladkaNaNiebie,
    przeniesKierunek: przeniesKierunek, srodekNieba: srodekNieba, skalaPionowa: skalaPionowa, przekrojAtmosfery: przekrojAtmosfery,
    smugaNaTorze: smugaNaTorze, atmosfera: atmosfera, makroOkrucha: makroOkrucha, KM_NA_JEDNOSTKE: KM_NA_JEDNOSTKE };
  if (wNode) module.exports = API;
  else root.ZjawiskaScenyRoju = API;
})(typeof self !== 'undefined' ? self : this);
