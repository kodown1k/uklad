'use strict';
/* Sceny roju meteorów — budowane Z WPISU ROJU (`ZjawiskaRoje.roj(id)`), bez danych konkretnego roju w kodzie:
   radiant, tempo, jasności i daty przychodzą z wpisu albo z parametrów, więc następny rój bierze te sceny bez zmian.
     - niebo(c, roj, { lat, lon, jd, lm, r?, wNieskonczonosci?, calaSfera? }) → { grupa, gwiazda(nazwa), radiant, ustaw({ lm }), jasnosc(k), animuj }:
       gwiazdy katalogu (`ctx.dane.niebo` = geo/sky-data.json) w układzie horyzontu obserwatora w chwili `jd`
       (+y zenit, +z północ, +x zachód — SkyMath.horizonToLocal); `lm` = zasięg gwiazdowy (uniform, płynnie zmienny);
       `wNieskonczonosci: { kotwica?, zasieg? }` = sfera co klatkę w miejscu kamery (gwiazdy i radiant w swoich kierunkach
       z każdego miejsca sceny — przekrój atmosfery ma setki jednostek), a przy kamerze w `kotwica` (oko łąki) tam, gdzie
       niebo łąki (`srodekNieba`: przenikanie w moście nie podwaja gwiazd); `calaSfera: true` = także gwiazdy pod
       horyzontem (scena orbit patrzy w każdą stronę),
     - lakaNoc(c, { patrzy, ksiezyc, czlowiek? }) → { grupa, czlowiek, cien, wlasneSwiatlo, animuj(t), ustaw({ tlo, ksiezyc, czlowiek }) }
       (poświata nieba wokół Księżyca: poswiataNieba(kąt [°]) × udział Księżyca):
       łąka z kierunkiem patrzenia `patrzy` (azymut [°] jak w SkyMath, wymagany): człowiek stoi twarzą w tę stronę,
       wachlarz trawy leży przed nim. `ksiezyc: { alt, az }` (nad horyzontem) = materiały `matL` w świetle
       kierunkowym z kierunku Księżyca, cień człowieka to ciemna plama długości wzrost / tan(alt) w kierunku
       przeciwnym do Księżyca; `ksiezyc: null` = noc bez Księżyca (bez jego światła i bez cienia). Scena ma własne
       światło (`wlasneSwiatlo: true`): widok gasi wtedy światła silnika,
     - tarczaKsiezyca(c, { alt, az, oswietlenie, slonce, r?, powiekszenie? }) → { grupa, tarcza, poswiata, kierunek }: tarcza
       Księżyca z PARAMETRÓW (kierunek nad horyzontem, faza z oświetlenia, jasny brzeg ku Słońcu) i jej słaba poświata;
       wywołujący wiesza grupę w scenie łąki (światło i cień daje `lakaNoc` z tym samym kierunkiem),
     - smugiNaNiebie(c, { r }) → { grupa, pokaz(lista, t, { slad }) }: smugi z `ZjawiskaRoje.smugi` / `nakladka`
       (każda leci w swoim `czas`, tempo 1:1); `slad: true` zostawia słaby ślad (nakładka). Stan = funkcja (lista, t),
     - nakladkaNaNiebie(roj, war, jdNieba): `ZjawiskaRoje.nakladka` z kierunkami przeniesionymi na niebo chwili
       `jdNieba` (obrót wokół bieguna świata, jak zdjęcia składane po gwiazdach) — radianty wszystkich godzin w jednym punkcie,
     - skalaPionowa(kmNaJednostke) → y(km), przekrojAtmosfery(roj, { lat, lon, jd }, o?), smugaNaTorze(przekroj, nr, { v, czas }):
       czyste rachunki przekroju atmosfery (jedna stała skali, wysokości z `ZjawiskaRoje.ATMOSFERA`, tory równoległe
       do radiantu chwili i miejsca, smuga 1:1 = droga v · czas),
     - atmosfera(c, roj, { lat, lon, jd }, o?) → { grupa, tory, przekroj, kotwice, ustaw({ krycie, grunt }), smuga(s, dt), animuj }:
       przekrój w scenie (grunt, pas świecenia, samolot, stacja, obserwator, tory); `grunt` = krycie gruntu, pasa
       świecenia, ich linii i znaczka obserwatora (płaszczyzna przekroju przy oku), osobno od reszty,
     - makroOkrucha(c, { srodek, ruch, obok, r, ksiezyc? }) → { grupa, okruch, piasek, powietrze, wlasneSwiatlo, ustaw({ krycie, zar, piasek }), animuj(t) }:
       schemat okrucha obok ziarenka piasku i świecącego wokół niego powietrza,
     - geometriaOrbit(roj, { lat, lon, jd }) → czyste rachunki sceny orbit: skala 1 AU = SKALA_ORBIT jednostek, początek
       układu w ŚRODKU ZIEMI w chwili `jd` (precyzja float32 przy kamerze tuż nad Ziemią), ekliptyka J2000 obrócona
       macierzą ZjawiskaRoje.eklDoLokalnego(lat, lst) — gwiazdy i radiant stoją w scenie orbit tam, gdzie na łące;
       Słońce, ciało w `pozycjaCiala`, łamane orbit (ciało z `elementyDoPositionAt` + Ephemeris.sampleOrbit, Ziemia
       i planeta rezonansu z Ephemeris.REAL_PLANETS — ta ostatnia tylko, gdy wpis ma grupę `rezonans`, id z jej pola
       `planeta` —, strumień z jego elementów), punkt orbity ciała najbliższy Ziemi
       (`odlegloscOdOrbity`), promień strugi = `szerokoscStrugi` / 2, droga Ziemi w oknie aktywności (`oknoRoku`),
     - orbity(c, roj, { lat, lon, jd }) → { grupa, geometria, ziemia, slonce, cialo, najblizej, struga, slady, kotwice,
       wlasneSwiatlo, ustaw(o), animuj(t) }: scena orbit z `geometriaOrbit` (Ziemia w skali z dniem i nocą od Słońca,
       znaczniki stałej wielkości ekranowej tam, gdzie ciało w skali jest mniejsze niż ok. 2 px, orbity jako wstęgi
       w pikselach, odcinek do najbliższego punktu orbity ciała, orbita Księżyca w skali, struga jako cząstki o gęstości
       malejącej od osi w rurze o średnicy strugi, łuk drogi Ziemi przy strudze, pasma pyłu między orbitą ciała a strugą).
       `ustaw(o)` = pełny stan.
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
    var gw = Roje.nieboHoryzontu(Roje.gwiazdyKatalogu(c.dane.niebo), { lat: o.lat, lstDeg: lstDeg(o.jd, o.lon), lm: Math.max(o.lm, LM_OKA), podHoryzontem: o.calaSfera === true });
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
  // Poświata nieba od Księżyca (lakaNoc): dwa składniki gaussowskie od kąta do tarczy [°] i ich jasność względna
  // (przy pełnym udziale Księżyca). Ta sama funkcja w JS (poswiataNieba, test) i w shaderze półsfery.
  var POSWIATA_NIEBA = { blisko: 0.18, sigma1: 10, daleko: 0.45, sigma2: 24 };
  function poswiataNieba(katDeg) {
    var P = POSWIATA_NIEBA, k2 = katDeg * katDeg;
    return P.blisko * Math.exp(-k2 / (2 * P.sigma1 * P.sigma1)) + P.daleko * Math.exp(-k2 / (2 * P.sigma2 * P.sigma2));
  }
  function lakaNoc(c, o) {
    var T = c.THREE, g = new T.Group(), los = c.generator(o.ziarno || 1957), ks = o.ksiezyc;
    if (!(typeof o.patrzy === 'number' && isFinite(o.patrzy))) throw new Error('ZjawiskaScenyRoju.lakaNoc: patrzy (azymut [°]) ma być liczbą, jest ' + o.patrzy);
    if (ks !== null && !(ks && ks.alt > 0)) throw new Error('ZjawiskaScenyRoju.lakaNoc: Księżyc ma być nad horyzontem (alt > 0) albo null (noc bez Księżyca), jest ' + (ks && ks.alt));
    var A = o.patrzy * RAD, przod = wektor({ alt: 0, az: o.patrzy });
    // niebo nocy: bez poświaty zachodu, jasność tła ustawiana (`tlo`)
    var kopula = Rys.kopulaNieba(c, { r: 240, poswiata: null, barwy: { horyzont: 'granat-tlo', lak: 'granat-tlo', zenit: 'granat-tlo', noc: 'pustka' } });
    var uk = kopula.userData.uniformy, zenit0 = uk.uZenit.value.clone();
    g.add(kopula);
    // poświata nieba wokół Księżyca (przy pełni niebo jest najjaśniejsze przy tarczy): addytywna półsfera tuż przed
    // kopułą, jasność gaussowsko od kąta do Księżyca — za plecami (kadr na północ, ok. 90° od tarczy) prawie zero
    var nieboKs = null;
    if (ks) {
      var kvN = wektor(ks);
      nieboKs = new T.Mesh(new T.SphereGeometry(239, 48, 32), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { uKolor: { value: c.kolor('granat') }, uKs: { value: new T.Vector3(kvN[0], kvN[1], kvN[2]) }, uSila: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: ['uniform vec3 uKolor; uniform vec3 uKs; uniform float uSila; varying vec3 vP;',
          'void main(){ vec3 d = normalize(vP); float th = acos(clamp(dot(d, uKs), -1.0, 1.0)) * ' + (1 / RAD).toFixed(6) + ';',   // [°]
          '  float j = uSila * (' + POSWIATA_NIEBA.blisko.toFixed(4) + ' * exp(-th * th / ' + (2 * POSWIATA_NIEBA.sigma1 * POSWIATA_NIEBA.sigma1).toFixed(4) + ')',
          '    + ' + POSWIATA_NIEBA.daleko.toFixed(4) + ' * exp(-th * th / ' + (2 * POSWIATA_NIEBA.sigma2 * POSWIATA_NIEBA.sigma2).toFixed(4) + '));',
          '  if (j < 0.002) discard; gl_FragColor = vec4(uKolor * j, 1.0); }'].join('\n') }));
      nieboKs.renderOrder = -1; g.add(nieboKs);
    }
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
        if (nieboKs) { nieboKs.material.uniforms.uSila.value = k; nieboKs.visible = k > 0.001; }
        otoczenie.intensity = 0.05 + 0.09 * k;
        if (mc) mc.opacity = 0.62 * k;
        czlowiek.visible = u.czlowiek !== false;
      },
      animuj: function (t) { tra.uniformy.uCzas.value = t; } };
    api.ustaw({});
    return api;
  }

  /* ---------- tarcza Księżyca ---------- */
  // tarczaKsiezyca(c, { alt, az, oswietlenie, slonce, r?, powiekszenie? }) → { grupa, tarcza, poswiata, kierunek }:
  // tarcza na niebie w kierunku { alt, az } (nad horyzontem), w odległości r od środka łąki (domyślnie tuż przed sferą
  // gwiazd, które zasłania), o średnicy kątowej SREDNICA_KSIEZYCA · powiekszenie (domyślnie 1 = w skali). Faza z
  // `oswietlenie` (0..1, oświetlona część tarczy: kąt fazowy i, cos i = 2 · oswietlenie − 1), jasny brzeg zwrócony ku
  // `slonce` ({ alt, az }, także pod horyzontem). Obok słaba poświata (sprite addytywny) — bez prześwietlenia kadru.
  var SREDNICA_KSIEZYCA = 0.52;  // średnica kątowa tarczy Księżyca widziana z Ziemi [°] (od 0,49 do 0,56)
  var R_TARCZY = R_NIEBA - 2;
  var WIERZ_TARCZY = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var FRAG_TARCZY = [
    'uniform vec3 uKolor; uniform vec3 uSlonce; varying vec2 vP;',
    'void main(){ float r2 = dot(vP, vP); if (r2 > 1.0) discard;',
    '  vec3 n = vec3(vP, sqrt(1.0 - r2));',                                  // półkula zwrócona do obserwatora (+z)
    '  float l = smoothstep(-0.04, 0.04, dot(n, uSlonce));',                 // terminator
    // pociemnienie brzegu; krawędź tnie discard w połowie dawnego wygaszenia (wygaszenie do czerni dawało na jasnej
    // poświacie nieba ciemne piksele na obwodzie tarczy)
    '  float j = l * (0.74 + 0.26 * n.z); if (sqrt(r2) > 0.965 || j < 0.004) discard;',
    '  gl_FragColor = vec4(uKolor * j, 1.0); }'].join('\n');
  function tarczaKsiezyca(c, o) {
    var nazwa = 'ZjawiskaScenyRoju.tarczaKsiezyca: ';
    function liczbaS(v) { return typeof v === 'number' && isFinite(v); }
    if (!(o && liczbaS(o.alt) && o.alt > 0 && liczbaS(o.az))) throw new Error(nazwa + 'alt, az ma być kierunkiem nad horyzontem, jest ' + JSON.stringify(o && { alt: o.alt, az: o.az }));
    if (!(liczbaS(o.oswietlenie) && o.oswietlenie >= 0 && o.oswietlenie <= 1)) throw new Error(nazwa + 'oswietlenie ma być liczbą 0..1, jest ' + o.oswietlenie);
    if (!(o.slonce && liczbaS(o.slonce.alt) && liczbaS(o.slonce.az))) throw new Error(nazwa + 'slonce ma być kierunkiem { alt, az }, jest ' + JSON.stringify(o.slonce));
    var r = o.r != null ? o.r : R_TARCZY, pow = o.powiekszenie != null ? o.powiekszenie : 1;
    if (!(liczbaS(r) && r > 0 && liczbaS(pow) && pow > 0)) throw new Error(nazwa + 'r i powiekszenie mają być dodatnie, są ' + r + ', ' + pow);
    var T = c.THREE, g = new T.Group(), kv = wektor(o), promien = r * Math.tan(SREDNICA_KSIEZYCA * pow / 2 * RAD);
    var uni = { uKolor: { value: c.kolor('atrament') }, uSlonce: { value: new T.Vector3(0, 0, 1) } };
    var tarcza = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: uni, vertexShader: WIERZ_TARCZY, fragmentShader: FRAG_TARCZY }));
    tarcza.position.set(kv[0] * r, kv[1] * r, kv[2] * r); tarcza.scale.setScalar(promien);
    tarcza.lookAt(0, 0, 0);                                      // +z tarczy ku obserwatorowi w środku łąki
    tarcza.updateMatrixWorld(true);
    // kierunek ku Słońcu w układzie tarczy: rzut na płaszczyznę tarczy wskazuje jasny brzeg, faza z oświetlenia
    var sv = wektor(o.slonce), sl = new T.Vector3(sv[0], sv[1], sv[2]).applyQuaternion(tarcza.quaternion.clone().invert());
    var bok = Math.hypot(sl.x, sl.y) || 1, ci = 2 * o.oswietlenie - 1, si = Math.sqrt(Math.max(0, 1 - ci * ci));
    uni.uSlonce.value.set(si * sl.x / bok, si * sl.y / bok, ci);
    g.add(tarcza);
    var pw = Rys.poswiata(c, 'atrament', promien * 42, 0.22);      // promień ×3 względem 14 średnic: poświata „sprawcy” (recenzja kinowa r1, P8)
    pw.position.set(kv[0] * (r + 1), kv[1] * (r + 1), kv[2] * (r + 1));
    g.add(pw);
    return { grupa: g, tarcza: tarcza, poswiata: pw, kierunek: kv };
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

  // atmosfera(c, roj, war, o?) → { grupa, tory, przekroj, kotwice, ustaw({ krycie, grunt }), smuga(s, dt), animuj(t) }:
  // przekrój `przekrojAtmosfery` w scenie. W płaszczyźnie przekroju: grunt (pas pod y = 0), pas świecenia, znaczki
  // samolotu i stacji (powiększone — w skali są tylko ich wysokości) i obserwator; w przestrzeni: tory (świecący
  // odcinek + gasnące przedłużenie w górę). Płaszczyzna zawiera kierunek radiantu, więc z miejsca obserwatora patrzącego
  // w radiant widać ją tylko z krawędzi — a kamera w niej, kołysana oddechem, widzi ją jako klin, który zalewa kadr:
  // grunt, pas świecenia, ich linie i znaczek obserwatora mają więc osobne krycie `grunt` (wywołujący gasi je, zanim
  // kamera zejdzie pod tory). `ustaw({ krycie, grunt })` = pełny stan (krycie całości, krycie płaszczyzny przekroju — domyślnie 1 —,
  // smuga schowana); `smuga(s, dt)` = smuga ze `smugaNaTorze` dt sekund po starcie (dt < 0 albo null: schowana).
  // Kotwice etykiet: samolot, stacja, pas, obserwator.
  function atmosfera(c, roj, war, o) {
    var T = c.THREE, g = new T.Group(), p = przekrojAtmosfery(roj, war, o), y = p.naScene;
    var mats = [];                     // [materiał, krycie bazowe, obiekt płaszczyzny przekroju (krycie `grunt`) albo null]
    function zMat(m, k, ob) { mats.push([m, k, ob || null]); return m; }
    var uniWstegi = { uRozdz: { value: new T.Vector2(1, 1) } };
    function matWstegi(kolor, szer) {
      var u = { uRozdz: uniWstegi.uRozdz, uSzer: { value: szer }, uKolor: { value: c.kolor(kolor) }, uKrycie: { value: 1 }, uT: { value: -1 }, uCzas: { value: 0 } };
      return new T.ShaderMaterial({ uniforms: u, vertexShader: WIERZ_WSTEGI, fragmentShader: FRAG_WSTEGI, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    }
    var x0 = p.zakres[0], x1 = p.zakres[1];
    function pl(h, Y) { return dodaj(dodaj(p.obserwator, p.poziom, h), [0, 1, 0], Y); }
    function linia(punkty, kolor, krycie, kreski, plaszczyzna) {
      var l = Rys.linia(c, punkty.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }), kolor, { krycie: krycie, kreski: kreski, glebia: false });
      zMat(l.material, krycie, plaszczyzna ? l : null); g.add(l); return l;
    }
    // grunt: pas pod powierzchnią w płaszczyźnie przekroju, krawędź = powierzchnia Ziemi (0 km)
    function wPlaszczyznie(siatka, krycie) { zMat(siatka.material, krycie, siatka); g.add(siatka); return siatka; }
    wPlaszczyznie(new T.Mesh(czworokat(T, pl(x0, -p.grunt), pl(x1, -p.grunt), pl(x1, 0), pl(x0, 0)), Rys.mat(c, 'zloto-tlo', { side: T.DoubleSide, transparent: true })), 1);
    linia([pl(x0, 0), pl(x1, 0)], 'atrament-3', 0.8, null, true);
    // pas świecenia meteorów: blyskKm[0]–blyskKm[1]
    wPlaszczyznie(new T.Mesh(czworokat(T, pl(x0, p.pas[0]), pl(x1, p.pas[0]), pl(x1, p.pas[1]), pl(x0, p.pas[1])),
      Rys.mat(c, 'zar', { side: T.DoubleSide, transparent: true, opacity: 0.07, depthWrite: false, blending: T.AdditiveBlending })), 0.07);
    linia([pl(x0, p.pas[0]), pl(x1, p.pas[0])], 'zar', 0.3, [1.2, 1.0], true);
    linia([pl(x0, p.pas[1]), pl(x1, p.pas[1])], 'zar', 0.3, [1.2, 1.0], true);
    // znaczki w płaszczyźnie przekroju (rozmiar umowny, wysokość w skali)
    function znak(punkty, kolor, plaszczyzna) {   // trójkąty w układzie (poziom, pion) wokół środka
      var poz = [];
      punkty.forEach(function (q) { var v = dodaj(dodaj([0, 0, 0], p.poziom, q[0]), [0, 1, 0], q[1]); poz.push(v[0], v[1], v[2]); });
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(poz), 3));
      var m = new T.Mesh(geo, Rys.mat(c, kolor, { side: T.DoubleSide, transparent: true }));
      zMat(m.material, 1, plaszczyzna ? m : null);
      return m;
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
    // znaczek obserwatora stoi w płaszczyźnie przekroju tuż przy oku (kamera spod torów jest w nim): gaśnie z gruntem
    var obserwator = znak([[-0.05 * s, 0], [0.05 * s, 0], [0, 0.35 * s]], 'zloto', true);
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
        var kg = (u && u.grunt != null) ? Math.max(0, Math.min(1, u.grunt)) : 1;
        mats.forEach(function (mk) {
          var k = mk[1] * krycie * (mk[2] ? kg : 1);
          if (mk[0].uniforms) mk[0].uniforms.uKrycie.value = k; else mk[0].opacity = k;
          if (mk[2]) mk[2].visible = krycie * kg > 0.001;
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

  /* ---------- orbity: czyste rachunki (node i przeglądarka) ---------- */
  var SKALA_ORBIT = 10;            // 1 AU = 10 jednostek sceny orbit
  var AU_KM = 149597870.7;         // jednostka astronomiczna [km] (definicja IAU 2012)
  var R_ZIEMI_KM = 6371;           // średni promień Ziemi [km]
  var R_SLONCA_KM = 695700;        // promień Słońca [km] (nominalny IAU 2015)
  var KSIEZYC_KM = 384400;         // średnia odległość Ziemia–Księżyc [km]
  var LUK_KATA_AU = 2;             // promień łuku kąta nachylenia przy węźle [AU] (rysunek, nie dana)
  var LUK_ZIEMI_DEG = 40;          // połowa łuku drogi Ziemi przy strudze [°] (rysunek, nie dana)
  var ROK_DNI = 365.25636;         // rok gwiazdowy [dni]: łuk drogi Ziemi w dniach ruchu średniego
  function planeta(id) {
    for (var i = 0; i < Eph.REAL_PLANETS.length; i++) if (Eph.REAL_PLANETS[i].id === id) return Eph.REAL_PLANETS[i];
    throw new Error('ZjawiskaScenyRoju.geometriaOrbit: brak planety ' + id + ' w Ephemeris.REAL_PLANETS');
  }
  function liczbaSk(v) { return typeof v === 'number' && isFinite(v); }
  // Okno aktywności roku maksimum, które obejmuje chwilę `jd` (rok chwili i sąsiednie — okno przez Nowy Rok).
  function oknoChwili(roj, jd) {
    var r0 = new Date((jd - 2440587.5) * 86400000).getUTCFullYear();
    for (var r = r0 - 1; r <= r0 + 1; r++) { var o = Roje.oknoRoku(roj, r); if (jd >= o.od && jd <= o.do) return { rok: r, okno: o }; }
    throw new Error('ZjawiskaScenyRoju.geometriaOrbit: chwila jd ' + jd + ' leży poza oknem aktywności roju ' + roj.id);
  }
  function punktElementow(orb, nu) {   // AU, ekliptyka J2000 (ten sam wzór co ZjawiskaRoje.odlegloscOdOrbity)
    return Eph.orbitalToEcliptic(orb.a, orb.e, orb.i * RAD, orb.wezel * RAD, orb.argPeri * RAD, nu * RAD);
  }
  // Elementy pośrednie między orbitą ciała (f = 0) a orbitą strumienia (f = 1): schemat pasm pyłu, które zsuwają się
  // z orbity ciała ku strudze (kąty krótszą drogą).
  function elementyPosrednie(a, b, f) {
    function kat(x, y) { var d = ((y - x) % 360 + 540) % 360 - 180; return zawin360(x + d * f); }
    return { a: a.a + (b.a - a.a) * f, e: a.e + (b.e - a.e) * f, i: a.i + (b.i - a.i) * f, wezel: kat(a.wezel, b.wezel), argPeri: kat(a.argPeri, b.argPeri) };
  }
  function geometriaOrbit(roj, war) {
    if (!roj || !roj.cialo || !roj.strumien) throw new Error('ZjawiskaScenyRoju.geometriaOrbit: brak wpisu roju (cialo, strumien)');
    ['lat', 'lon', 'jd'].forEach(function (k) {
      if (!war || !liczbaSk(war[k])) throw new Error('ZjawiskaScenyRoju.geometriaOrbit: ' + k + ' ma być liczbą skończoną, jest ' + (war && war[k]));
    });
    var lst = lstDeg(war.jd, war.lon), M = Roje.eklDoLokalnego(war.lat, lst), k = SKALA_ORBIT, Z = planeta('earth');
    var P = roj.rezonans ? planeta(roj.rezonans.planeta) : null;     // planeta rezonansu tylko z danych roju (bez grupy: brak)
    var z0 = Eph.positionAt(Z, war.jd);
    function obrocEkl(v) { return [M[0] * v.x + M[1] * v.y + M[2] * v.z, M[3] * v.x + M[4] * v.y + M[5] * v.z, M[6] * v.x + M[7] * v.y + M[8] * v.z]; }
    // punkt heliocentryczny [AU, ekliptyka] → scena (Ziemia chwili `jd` w początku układu)
    function naScene(q) { var v = obrocEkl({ x: q.x - z0.x, y: q.y - z0.y, z: q.z - z0.z }); return [v[0] * k, v[1] * k, v[2] * k]; }
    // kierunek RA/Dec → jednostkowy wektor sceny (SkyMath daje scenę y-up: ekliptyczne y = jej z, z = jej y)
    function naKierunek(rd) { var e = Sky.raDecToSceneDir(rd.ra, rd.dec); return obrocEkl({ x: e.x, y: e.z, z: e.y }); }
    var oc = roj.cialo.orbita, os = roj.strumien.orbita, el = Roje.elementyDoPositionAt(oc);
    var orbitaStrumienia = [];
    for (var nu = 0; nu <= 360; nu += 0.5) orbitaStrumienia.push(naScene(punktElementow(os, nu)));
    var nb = Roje.odlegloscOdOrbity(oc, war.jd), ns = Roje.odlegloscOdOrbity(os, war.jd), ok = oknoChwili(roj, war.jd);
    var szer = Roje.szerokoscStrugi(roj, ok.rok);
    function ziemiaW(jd) { return naScene(Eph.positionAt(Z, jd)); }
    var O = oc.wezel * RAD, I = oc.i * RAD;
    return { skala: k, M: M, lst: lst, ziemia: [0, 0, 0], promienZiemi: R_ZIEMI_KM / AU_KM * k, promienSlonca: R_SLONCA_KM / AU_KM * k,
      ksiezyc: KSIEZYC_KM / AU_KM * k, naScene: naScene, naKierunek: naKierunek, ziemiaW: ziemiaW,
      slonce: naScene({ x: 0, y: 0, z: 0 }), cialo: naScene(Roje.pozycjaCiala(roj, war.jd)),
      orbitaCiala: Eph.sampleOrbit(el, war.jd, 720).map(naScene), orbitaZiemi: Eph.sampleOrbit(Z, war.jd, 360).map(naScene),
      planetaRezonansu: P ? { id: P.id, pozycja: naScene(Eph.positionAt(P, war.jd)), orbita: Eph.sampleOrbit(P, war.jd, 360).map(naScene) } : null,
      orbitaStrumienia: orbitaStrumienia,
      peryhelium: naScene(punktElementow(oc, 0)), aphelium: naScene(punktElementow(oc, 180)),
      najblizej: naScene(punktElementow(oc, nb.nu)), najblizejAU: nb.au, nuNajblizej: nb.nu,
      strugaNajblizej: naScene(punktElementow(os, ns.nu)), nuStrugi: ns.nu, strugaPromien: szer / 2 * k, szerokoscStrugiAU: szer,
      rok: ok.rok, okno: ok.okno, wejscie: ziemiaW(ok.okno.od), wyjscie: ziemiaW(ok.okno.do),
      normalnaEkliptyki: obrocEkl({ x: 0, y: 0, z: 1 }), normalnaCiala: obrocEkl({ x: Math.sin(I) * Math.sin(O), y: -Math.sin(I) * Math.cos(O), z: Math.cos(I) }),
      liniaWezlow: obrocEkl({ x: Math.cos(O), y: Math.sin(O), z: 0 }),
      punktCiala: function (nu) { return naScene(punktElementow(oc, nu)); },
      punktStrumienia: function (nu) { return naScene(punktElementow(os, nu)); },
      // pasmo pyłu w ułamku f drogi od orbity ciała (0) do strugi (1), łamana po anomalii prawdziwej
      pasmo: function (f, n) { var e = elementyPosrednie(oc, os, f), out = []; for (var j = 0; j <= n; j++) out.push(naScene(punktElementow(e, j / n * 360))); return out; } };
  }

  /* ---------- orbity: scena ---------- */
  // Łamana jako wstęga stałej szerokości w pikselach (ten sam rzut co WIERZ_WSTEGI), barwa jednolita.
  var FRAG_LAMANEJ = 'uniform vec3 uKolor; uniform float uKrycie; void main(){ if (uKrycie < 0.004) discard; gl_FragColor = vec4(uKolor * uKrycie, 1.0); }';
  function zapiszLamana(geo, pkt) {
    var n = (pkt.length - 1) * 6, P = geo.attributes.position.array, I = geo.attributes.aInny.array, w = 0;
    for (var i = 0; i < pkt.length - 1; i++) {
      var p0 = pkt[i], p1 = pkt[i + 1];
      [[p0, p1], [p0, p1], [p1, p0], [p1, p0], [p0, p1], [p1, p0]].forEach(function (v) { P.set(v[0], w * 3); I.set(v[1], w * 3); w++; });
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.aInny.needsUpdate = true;
    return n;
  }
  function geometriaLamanej(T, pkt) {
    var n = (pkt.length - 1) * 6, Z = new Float32Array(n), B = new Float32Array(n), U = new Float32Array(n);
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aInny', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (var i = 0, w = 0; i < pkt.length - 1; i++) [[1, -1], [1, 1], [-1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(function (v) { Z[w] = v[0]; B[w] = v[1]; w++; });
    geo.setAttribute('aZn', new T.BufferAttribute(Z, 1)); geo.setAttribute('aBok', new T.BufferAttribute(B, 1)); geo.setAttribute('aU', new T.BufferAttribute(U, 1));
    zapiszLamana(geo, pkt);
    return geo;
  }
  // Znacznik stałej wielkości ekranowej. `uPromien` > 0: promień ciała w skali [jednostki] — znacznik gaśnie, gdy ciało
  // w kadrze ma ŚREDNICĘ większą niż `uProg` px (wtedy widać jego kulę; wygaszanie od 0,6 · uProg); 0 = znacznik zawsze.
  var WIERZ_ZNACZNIKA = [
    'uniform float uDpr; uniform float uRozmiar; uniform float uPromien; uniform float uWys; uniform float uProg; varying float vA;',
    'void main(){',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;',
    '  float px = uPromien > 0.0 ? uPromien * projectionMatrix[1][1] * uWys * 0.5 / max(-mv.z, 1e-12) : 0.0;',
    '  vA = 1.0 - smoothstep(uProg * 0.6 * uDpr, uProg * uDpr, 2.0 * px);',                // 2 · promień = średnica [px]
    '  gl_PointSize = uRozmiar * uDpr;',
    '}'].join('\n');
  var FRAG_ZNACZNIKA = [
    'uniform vec3 uKolor; uniform float uKrycie; uniform float uMiekki; varying float vA;',
    'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0;',
    '  float a = (uMiekki > 0.5 ? pow(max(0.0, 1.0 - r), 2.2) : 1.0 - smoothstep(0.55, 1.0, r)) * vA * uKrycie;',
    '  if (a < 0.004) discard; gl_FragColor = vec4(uKolor * a, 1.0); }'].join('\n');
  // Ziemia: dzień i noc od kierunku Słońca, poświata brzegu (atmosfera) — własny shader, niezależny od świateł sceny.
  var WIERZ_ZIEMI = 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  var FRAG_ZIEMI = [
    'uniform vec3 uSlonce; uniform vec3 uDzien; uniform vec3 uNoc; uniform vec3 uAtm; varying vec3 vN; varying vec3 vW;',
    'void main(){ vec3 n = normalize(vN); float l = dot(n, uSlonce);',
    '  vec3 c = mix(uNoc, uDzien * (0.45 + 0.55 * max(l, 0.0)), smoothstep(-0.06, 0.2, l));',
    '  float f = pow(1.0 - max(dot(n, normalize(cameraPosition - vW)), 0.0), 3.0);',
    '  c += uAtm * f * (0.35 + 0.65 * smoothstep(-0.25, 0.3, l));',
    '  gl_FragColor = vec4(c, 1.0); }'].join('\n');

  function orbity(c, roj, war) {
    var T = c.THREE, g = new T.Group(), G = geometriaOrbit(roj, war);
    var uRozdz = { value: new T.Vector2(1, 1) }, wstegi = [], znaczniki = [];
    function wstega(pkt, kolor, szer, krycie) {
      var u = { uRozdz: uRozdz, uSzer: { value: szer }, uKolor: { value: c.kolor(kolor) }, uKrycie: { value: krycie } };
      var m = new T.Mesh(geometriaLamanej(T, pkt), new T.ShaderMaterial({ uniforms: u, vertexShader: WIERZ_WSTEGI, fragmentShader: FRAG_LAMANEJ,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      m.frustumCulled = false; m.userData = { szer: szer, baza: krycie }; wstegi.push(m);
      return m;
    }
    function ustawWstege(m, k) { m.material.uniforms.uKrycie.value = m.userData.baza * k; m.visible = k > 0.001; }
    function znacznik(kolor, rozmiar, promien, o) {
      o = o || {};
      var u = { uDpr: { value: 1 }, uRozmiar: { value: rozmiar }, uPromien: { value: promien || 0 }, uWys: { value: 1 }, uProg: { value: 2 },
        uKolor: { value: c.kolor(kolor) }, uKrycie: { value: o.krycie == null ? 1 : o.krycie }, uMiekki: { value: o.miekki ? 1 : 0 } };
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3));
      var p = new T.Points(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: WIERZ_ZNACZNIKA, fragmentShader: FRAG_ZNACZNIKA,
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
      p.frustumCulled = false; p.renderOrder = 5; p.userData.baza = u.uKrycie.value; znaczniki.push(p);
      return p;
    }
    function kotwica(rodzic, v) { var o3 = new T.Object3D(); o3.position.fromArray(v); rodzic.add(o3); return o3; }
    function dodaj(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
    function odejmij(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    var kotwice = {};

    // orbity (Ziemia, ciało, strumień; planeta rezonansu niżej)
    var lOrbZiemi = wstega(G.orbitaZiemi, 'granat', 1.6, 0.75), lOrbCiala = wstega(G.orbitaCiala, 'zloto', 1.8, 0.9);
    var lOrbStrumienia = wstega(G.orbitaStrumienia, 'zar', 1.4, 0.55);
    [lOrbZiemi, lOrbCiala, lOrbStrumienia].forEach(function (m) { g.add(m); });
    // Słońce: kula w skali (świecąca) i znacznik z poświatą
    var gS = new T.Group(); gS.position.fromArray(G.slonce); g.add(gS);
    var kulaS = new T.Mesh(new T.SphereGeometry(G.promienSlonca, 48, 32), Rys.mat(c, 'zar')); gS.add(kulaS);
    var barwaS = kulaS.material.color.clone();
    var zS = znacznik('zar', 9, G.promienSlonca), zS2 = znacznik('zloto', 34, G.promienSlonca, { krycie: 0.35, miekki: true }); gS.add(zS); gS.add(zS2);
    kotwice.slonce = kotwica(gS, [0, 0, 0]);
    // ciało macierzyste: znacznik (jądro w skali jest niewidoczne), bez warkocza
    var gC = new T.Group(); gC.position.fromArray(G.cialo); g.add(gC);
    var zC = znacznik('atrament-2', 6, 0); gC.add(zC); kotwice.cialo = kotwica(gC, [0, 0, 0]);
    kotwice.peryhelium = kotwica(g, G.peryhelium); kotwice.aphelium = kotwica(g, G.aphelium);
    // planeta rezonansu (gdy wpis ją ma): orbita i znacznik
    var gJ = null, zJ = null, lOrbPlanety = null;
    if (G.planetaRezonansu) {
      lOrbPlanety = wstega(G.planetaRezonansu.orbita, 'atrament-3', 1.2, 0.45); g.add(lOrbPlanety);
      gJ = new T.Group(); gJ.position.fromArray(G.planetaRezonansu.pozycja); g.add(gJ);
      zJ = znacznik('atrament', 7, 0); gJ.add(zJ); kotwice.planeta = kotwica(gJ, [0, 0, 0]);
    }
    // Ziemia: kula w skali (powiększenie ustawiane), znacznik, orbita Księżyca w skali
    var gZ = new T.Group(); g.add(gZ);
    var kulaZ = new T.Mesh(new T.SphereGeometry(G.promienZiemi, 160, 120), new T.ShaderMaterial({
      uniforms: { uSlonce: { value: new T.Vector3() }, uDzien: { value: c.kolor('granat').multiplyScalar(0.62) }, uNoc: { value: c.kolor('granat-tlo').multiplyScalar(0.9) },
        uAtm: { value: c.kolor('granat').multiplyScalar(0.55) } }, vertexShader: WIERZ_ZIEMI, fragmentShader: FRAG_ZIEMI }));
    gZ.add(kulaZ);
    var zZ = znacznik('granat', 7, G.promienZiemi); gZ.add(zZ);
    var kolo = []; for (var i = 0; i <= 128; i++) { var f = i / 128 * Math.PI * 2; kolo.push(new T.Vector3(Math.cos(f), 0, Math.sin(f))); }
    // orbita Księżyca: okrąg o promieniu KSIEZYC_KM w płaszczyźnie ekliptyki (nachylenie 5° pominięte)
    var ne = new T.Vector3().fromArray(G.normalnaEkliptyki), ksiez = Rys.linia(c, kolo, 'atrament-2', { krycie: 0.7, glebia: false });
    ksiez.scale.setScalar(G.ksiezyc); ksiez.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ne); gZ.add(ksiez);
    kotwice.ziemia = kotwica(gZ, [0, 0, 0]);
    kotwice.ksiezyc = kotwica(gZ, dodaj([0, 0, 0], G.liniaWezlow, G.ksiezyc));
    // odcinek Ziemia → najbliższy punkt orbity ciała (z kreskami na końcach)
    var gN = new T.Group(); g.add(gN);
    var lN = wstega([G.ziemia, G.najblizej], 'zar', 2.2, 1); gN.add(lN);
    var zN = znacznik('zar', 5, 0); zN.position.fromArray(G.najblizej); gN.add(zN);
    kotwice.najblizej = kotwica(gN, dodaj(G.ziemia, odejmij(G.najblizej, G.ziemia), 0.5));
    kotwice.punktNajblizej = kotwica(gN, G.najblizej);
    // kąt nachylenia przy węźle bliższym Ziemi: łuk od płaszczyzny ekliptyki do płaszczyzny orbity ciała
    var gK = new T.Group(); g.add(gK);
    (function () {
      var wz = [G.punktCiala(360 - oc().argPeri), G.punktCiala(180 - oc().argPeri)], b = wz[0];      // węzły (ν = −ω i 180° − ω)
      var odZ = [Math.hypot.apply(null, odejmij(wz[0], G.ziemia)), Math.hypot.apply(null, odejmij(wz[1], G.ziemia))];
      if (odZ[1] < odZ[0]) b = wz[1];
      var n = new T.Vector3().fromArray(G.liniaWezlow), e1 = new T.Vector3().crossVectors(ne, n).normalize();
      var nc = new T.Vector3().fromArray(G.normalnaCiala), e2 = new T.Vector3().crossVectors(nc, n).normalize();
      if (e2.dot(e1) < 0) e2.negate();
      var R = LUK_KATA_AU * G.skala, luk = [];
      var kat = e1.angleTo(e2);
      for (var j = 0; j <= 40; j++) { var q = e1.clone().applyAxisAngle(n, (e1.clone().cross(e2).dot(n) > 0 ? 1 : -1) * kat * j / 40); luk.push(dodaj(b, q.toArray(), R)); }
      gK.add(wstega([b, dodaj(b, e1.toArray(), R * 1.35)], 'granat', 1.4, 0.8));
      gK.add(wstega([b, dodaj(b, e2.toArray(), R * 1.35)], 'zloto', 1.4, 0.9));
      gK.add(wstega(luk, 'atrament', 1.4, 0.8));
      kotwice.kat = kotwica(gK, luk[20]);
      kotwice.wezel = kotwica(gK, b);
    })();
    function oc() { return roj.cialo.orbita; }
    // struga: cząstki w rurze o średnicy szerokoscStrugi, gęstość (rozkład Gaussa w przekroju) maleje od osi; obręcze
    // i brzegi rury; gęstsze pasmo przy osi (umowne). Przekrój: e1 = „w poprzek” w płaszczyźnie osi strugi i drogi Ziemi
    // (tam Ziemia ją przecina), e2 = prostopadle do tej płaszczyzny.
    var gR = new T.Group(); g.add(gR);
    var los = c.generator(roj.id.length * 7919 + 15), R0 = G.strugaPromien, ZAKRES = 20, nuS = G.nuStrugi;
    var vZ = new T.Vector3().fromArray(odejmij(G.ziemiaW(G.okno.maks + 0.01), G.ziemiaW(G.okno.maks - 0.01))).normalize();
    function bazaPrzekroju(nu) {
      var a = G.punktStrumienia(nu - 0.05), b = G.punktStrumienia(nu + 0.05), t = new T.Vector3().fromArray(odejmij(b, a)).normalize();
      var e1 = vZ.clone().addScaledVector(t, -vZ.dot(t)).normalize(), e2 = new T.Vector3().crossVectors(t, e1).normalize();
      return { s: new T.Vector3().fromArray(G.punktStrumienia(nu)), t: t, e1: e1, e2: e2 };
    }
    function chmura(n, sigma, przes, rozmiar, kolor, krycie) {
      var P = new Float32Array(n * 3);
      for (var j = 0; j < n; j++) {
        var nu = nuS + (los() * 2 - 1) * ZAKRES, b = bazaPrzekroju(nu), cut = 1 - Math.exp(-R0 * R0 / (2 * sigma * sigma));
        var r = sigma * Math.sqrt(-2 * Math.log(1 - los() * cut)), f = los() * Math.PI * 2;
        var v = b.s.clone().addScaledVector(b.e1, r * Math.cos(f) + przes).addScaledVector(b.e2, r * Math.sin(f));
        P[j * 3] = v.x; P[j * 3 + 1] = v.y; P[j * 3 + 2] = v.z;
      }
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3));
      var u = { uDpr: { value: 1 }, uRozmiar: { value: rozmiar }, uPromien: { value: 0 }, uWys: { value: 1 }, uProg: { value: 2 },
        uKolor: { value: c.kolor(kolor) }, uKrycie: { value: krycie }, uMiekki: { value: 0 } };
      var p = new T.Points(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: WIERZ_ZNACZNIKA, fragmentShader: FRAG_ZNACZNIKA,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      p.frustumCulled = false; p.userData.baza = krycie; znaczniki.push(p);
      return p;
    }
    var pyl = chmura(6000, R0 / 2, 0, 2.2, 'zar', 0.5), pasmoPylu = chmura(1500, R0 / 16, R0 * 0.22, 2.4, 'zloto', 0.95);
    gR.add(pyl); gR.add(pasmoPylu);
    var obrecze = [];
    var brzegi = [[], []];
    for (var d2 = -ZAKRES; d2 <= ZAKRES + 1e-9; d2 += 0.5) {
      var bb = bazaPrzekroju(nuS + d2);
      brzegi[0].push(bb.s.clone().addScaledVector(bb.e1, R0).toArray()); brzegi[1].push(bb.s.clone().addScaledVector(bb.e1, -R0).toArray());
    }
    brzegi = brzegi.map(function (b) { var m = wstega(b, 'zar', 1.1, 0.35); gR.add(m); return m; });
    for (var d = -ZAKRES; d <= ZAKRES + 1e-9; d += 5) {
      var b0 = bazaPrzekroju(nuS + d), okr = [];
      for (var j2 = 0; j2 <= 72; j2++) { var fi = j2 / 72 * Math.PI * 2; okr.push(b0.s.clone().addScaledVector(b0.e1, R0 * Math.cos(fi)).addScaledVector(b0.e2, R0 * Math.sin(fi)).toArray()); }
      var ob = wstega(okr, 'zar', 1.1, 0.22); gR.add(ob); obrecze.push(ob);
    }
    var bS = bazaPrzekroju(nuS);
    var bP = bazaPrzekroju(nuS - ZAKRES * 0.3);                       // odcinek „w poprzek” obok miejsca przejścia Ziemi
    kotwice.strugaPoprzek = kotwica(gR, bP.s.clone().addScaledVector(bP.e1, -R0).toArray());
    var bA = bazaPrzekroju(nuS + ZAKRES * 0.35);
    kotwice.pasmo = kotwica(gR, bA.s.clone().addScaledVector(bA.e1, R0 * 0.22).toArray());
    var lPoprzek = wstega([bP.s.clone().addScaledVector(bP.e1, -R0).toArray(), bP.s.clone().addScaledVector(bP.e1, R0).toArray()], 'atrament', 1.4, 0.8); gR.add(lPoprzek);
    // droga Ziemi w oknie aktywności (od wejścia do wyjścia ze strugi)
    var drogaPkt = []; for (var j3 = 0; j3 <= 60; j3++) drogaPkt.push(G.ziemiaW(G.okno.od + (G.okno.do - G.okno.od) * j3 / 60));
    var lDroga = wstega(drogaPkt, 'granat', 2.6, 1); gR.add(lDroga);
    // łuk drogi Ziemi ±LUK_ZIEMI_DEG (długości heliocentrycznej, w dniach ruchu średniego) wokół maksimum — droga Ziemi
    // przy strudze bez dalszej strony orbity
    var lukPkt = [], dLuk = LUK_ZIEMI_DEG / 360 * ROK_DNI;
    for (var j4 = 0; j4 <= 80; j4++) lukPkt.push(G.ziemiaW(G.okno.maks - dLuk + 2 * dLuk * j4 / 80));
    var lLukZiemi = wstega(lukPkt, 'granat', 1.6, 0.75); g.add(lLukZiemi);
    kotwice.strugaWejscie = kotwica(gR, G.wejscie); kotwice.strugaWyjscie = kotwica(gR, G.wyjscie);
    kotwice.strugaDroga = kotwica(gR, drogaPkt[15]);
    // pasma pyłu (schemat): łamane między orbitą ciała a strugą, odsłaniane kolejno, i pasmo, które się zsuwa
    var gP = new T.Group(); g.add(gP);
    var PASMA = 6, pasma = [];
    for (var k = 0; k < PASMA; k++) { var m = wstega(G.pasmo((k + 1) / (PASMA + 1) * 0.55, 720), 'atrament-2', 1.2, 0.5); gP.add(m); pasma.push(m); }
    var lZsuw = wstega(G.pasmo(0, 720), 'zar', 2, 1); gP.add(lZsuw);
    kotwice.zsuw = kotwica(gP, dodaj(G.najblizej, odejmij(G.strugaNajblizej, G.najblizej), 0.5));   // droga zsuwania: od orbity ciała ku strudze

    var stan = {};
    var api = { grupa: g, geometria: G, kotwice: kotwice, wlasneSwiatlo: true,
      ziemia: { grupa: gZ, kula: kulaZ, znacznik: zZ, ksiezyc: ksiez, orbita: lOrbZiemi, luk: lLukZiemi }, slonce: { grupa: gS, kula: kulaS }, cialo: { grupa: gC, znacznik: zC },
      najblizej: { grupa: gN, odcinek: lN }, struga: { grupa: gR, pyl: pyl, pasmo: pasmoPylu, droga: lDroga }, slady: { grupa: gP, pasma: pasma, zsuw: lZsuw },
      // Pełny stan sceny (idempotentny): orbity: krycie orbit Ziemi i ciała (0..1), cialoOrbita: dodatkowo orbity ciała,
      // znaczniki: Słońca i ciała, slonce: dodatkowo Słońca (kula i znaczniki; domyślnie 1), planeta (rezonansu), strumien,
      // odcinek, kat, struga, ksiezyc, lukZiemi (łuk drogi Ziemi ±LUK_ZIEMI_DEG wokół maksimum): krycie grup (domyślnie
      // orbity i znaczniki 1, reszta 0); powiekszenie (≥ 1): skala kuli Ziemi; jd: chwila położenia Ziemi (domyślnie
      // chwila sceny); slady: { odkryte 0..1, zsuw 0..1, zsuwKrycie? } albo null (bez pasm pyłu).
      ustaw: function (o) {
        o = o || {};
        function k(v, dom) { return v == null ? dom : Math.max(0, Math.min(1, v)); }
        var ko = k(o.orbity, 1);
        ustawWstege(lOrbZiemi, ko); ustawWstege(lOrbCiala, ko * k(o.cialoOrbita, 1));
        if (gJ) { ustawWstege(lOrbPlanety, k(o.planeta, 0)); gJ.visible = k(o.planeta, 0) > 0.001; zJ.material.uniforms.uKrycie.value = k(o.planeta, 0); }
        ustawWstege(lOrbStrumienia, k(o.strumien, 0));
        var kS = k(o.slonce, 1);                                       // dodatkowe krycie Słońca (kula i znaczniki)
        [zS, zS2, zC].forEach(function (z) { z.material.uniforms.uKrycie.value = z.userData.baza * k(o.znaczniki, 1) * (z === zC ? 1 : kS); });   // znacznik Ziemi gaśnie sam, gdy widać jej kulę
        kulaS.material.color.copy(barwaS).multiplyScalar(kS);
        ustawWstege(lLukZiemi, k(o.lukZiemi, 0));
        var kn = k(o.odcinek, 0); gN.visible = kn > 0.001; ustawWstege(lN, kn); zN.material.uniforms.uKrycie.value = kn;
        var kk = k(o.kat, 0); gK.visible = kk > 0.001; gK.children.forEach(function (m) { if (m.material) ustawWstege(m, kk); });
        var ks = k(o.struga, 0); gR.visible = ks > 0.001;
        pyl.material.uniforms.uKrycie.value = pyl.userData.baza * ks; pasmoPylu.material.uniforms.uKrycie.value = pasmoPylu.userData.baza * ks;
        obrecze.concat(brzegi).forEach(function (m) { ustawWstege(m, ks); }); ustawWstege(lPoprzek, ks); ustawWstege(lDroga, ks);
        ksiez.visible = k(o.ksiezyc, 0) > 0.001; ksiez.material.opacity = 0.7 * k(o.ksiezyc, 0);
        var pw = o.powiekszenie == null ? 1 : o.powiekszenie;
        if (!(pw >= 1)) throw new Error('ZjawiskaScenyRoju.orbity: powiekszenie ma być liczbą ≥ 1, jest ' + o.powiekszenie);
        kulaZ.scale.setScalar(pw); zZ.material.uniforms.uPromien.value = G.promienZiemi * pw;
        gZ.position.fromArray(o.jd == null ? G.ziemia : G.ziemiaW(o.jd));
        var sl = new T.Vector3().fromArray(odejmij(G.slonce, gZ.position.toArray())).normalize(); kulaZ.material.uniforms.uSlonce.value.copy(sl);
        var sd = o.slady || null; gP.visible = !!sd;
        if (sd) {
          pasma.forEach(function (m, j) { ustawWstege(m, Math.max(0, Math.min(1, (sd.odkryte * PASMA - j)))); });
          var z = sd.zsuw == null ? 0 : Math.max(0, Math.min(1, sd.zsuw));
          if (stan.zsuw !== z) { zapiszLamana(lZsuw.geometry, G.pasmo(z, 720)); stan.zsuw = z; }
          ustawWstege(lZsuw, sd.zsuwKrycie == null ? 1 : sd.zsuwKrycie);
        }
      },
      animuj: function () {
        var rz = c.rozmiar(), dpr = rz.dpr || 1;
        uRozdz.value.set(Math.max(1, rz.w * dpr), Math.max(1, rz.h * dpr));
        wstegi.forEach(function (m) { m.material.uniforms.uSzer.value = m.userData.szer * dpr; });
        znaczniki.forEach(function (p) { p.material.uniforms.uDpr.value = dpr; p.material.uniforms.uWys.value = Math.max(1, rz.h * dpr); });
      } };
    api.ustaw({});
    return api;
  }

  var API = { niebo: niebo, lakaNoc: lakaNoc, smugiNaNiebie: smugiNaNiebie, nakladkaNaNiebie: nakladkaNaNiebie,
    przeniesKierunek: przeniesKierunek, srodekNieba: srodekNieba, skalaPionowa: skalaPionowa, przekrojAtmosfery: przekrojAtmosfery,
    smugaNaTorze: smugaNaTorze, atmosfera: atmosfera, makroOkrucha: makroOkrucha, KM_NA_JEDNOSTKE: KM_NA_JEDNOSTKE,
    geometriaOrbit: geometriaOrbit, orbity: orbity, SKALA_ORBIT: SKALA_ORBIT, tarczaKsiezyca: tarczaKsiezyca, SREDNICA_KSIEZYCA: SREDNICA_KSIEZYCA,
    poswiataNieba: poswiataNieba };
  if (wNode) module.exports = API;
  else root.ZjawiskaScenyRoju = API;
})(typeof self !== 'undefined' ? self : this);
