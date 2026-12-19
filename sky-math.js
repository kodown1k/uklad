/* ============================================================
   sky-math.js — transformacja współrzędnych nieba do układu sceny.
   Równikowe J2000 (RA/Dec) → ekliptyczne (obrót o −ε wokół X) → scena (y-up).
   Czysta matematyka (bez DOM/THREE). UMD jak ephemeris.js.
   ============================================================ */
(function (root) {
  'use strict';
  var DEG = Math.PI / 180;
  var EPS = 23.43928 * DEG;          // nachylenie ekliptyki (J2000)

  // RA[°], Dec[°] → wektor jednostkowy w układzie sceny (y-up jak eclToScene).
  function raDecToSceneDir(raDeg, decDeg){
    var ra = raDeg * DEG, dec = decDeg * DEG;
    // równikowy wektor jednostkowy
    var ex = Math.cos(dec) * Math.cos(ra);
    var ey = Math.cos(dec) * Math.sin(ra);
    var ez = Math.sin(dec);
    // obrót o −ε wokół osi X (równikowy → ekliptyczny)
    var ax = ex;
    var ay = ey * Math.cos(EPS) + ez * Math.sin(EPS);
    var az = -ey * Math.sin(EPS) + ez * Math.cos(EPS);
    // mapowanie sceny y-up (ekliptyczne z → scena y, ekliptyczne y → scena z) — jak eclToScene
    return { x: ax, y: az, z: ay };
  }

  // RA/Dec [°], szerokość obserwatora [°], czas gwiazdowy lokalny [°] → wysokość i azymut [°].
  // Azymut od północy przez wschód, 0–360.
  function raDecToHorizon(raDeg, decDeg, latDeg, lstDeg){
    var H = (lstDeg - raDeg) * DEG, dec = decDeg * DEG, lat = latDeg * DEG;
    var sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
    sinAlt = Math.max(-1, Math.min(1, sinAlt));
    var alt = Math.asin(sinAlt);
    // azymut od północy: atan2(−cosδ·sinH, sinδ·cosφ − cosδ·sinφ·cosH)
    var az = Math.atan2(-Math.cos(dec) * Math.sin(H),
      Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H)) / DEG;
    az = ((az % 360) + 360) % 360;
    return { alt: alt / DEG, az: az };
  }

  // wysokość/azymut [°] → wektor jednostkowy układu łąki: +y zenit, +z północ, +x zachód.
  function horizonToLocal(altDeg, azDeg){
    var a = altDeg * DEG, z = azDeg * DEG;
    return { x: -Math.cos(a) * Math.sin(z), y: Math.sin(a), z: Math.cos(a) * Math.cos(z) };
  }

  var api = { raDecToSceneDir: raDecToSceneDir, raDecToHorizon: raDecToHorizon, horizonToLocal: horizonToLocal, EPS: EPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SkyMath = api;
})(typeof self !== 'undefined' ? self : this);
