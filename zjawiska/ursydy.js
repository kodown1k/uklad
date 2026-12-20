'use strict';
/* Zjawisko „Ursydy: pył komety, która tędy nie przechodzi” (ukryte do odsłonięcia: wpis rejestru `ukryte: true`).
   Narracja WYŁĄCZNIE ze zdań artykułu Bajarza (docs/superpowers/zrodla/ursydy-artykul.md, 20 grudnia 2026), cięta,
   nic dopisanego: krok o kluczu `k` bierze zdania z sekcji `{#k}` (pilnuje test wierności). Liczby w kadrze (zegar,
   mnożnik czekania, „N smug z M godzin”, smugi na godzinę) liczy kod z `ZjawiskaRoje`, nie autor podpisu.

   Jedno niebo: gwiazdy z katalogu geo/sky-data.json (`dane.niebo` → `ctx.dane.niebo`) w układzie horyzontu Warszawy
   w chwili sceny 22.12.2026 22:10 UTC (23:10 czasu polskiego, noc maksimum). Łąka północna przy pełni: Księżyc za
   plecami widza (z MoonEphem), szron jasny, cień człowieka na północ. Smuga leci w tempie 1:1 (`czas` z
   ZjawiskaRoje.smugi); przyspieszane jest tylko czekanie. Sceny budują `ZjawiskaScenyRoju` z wpisu roju.
   Przekrój atmosfery (kroki „atmosfera” i „ziarenko”): wysokości z ZjawiskaRoje.ATMOSFERA w jednej skali pionowej,
   tory równoległe do radiantu tej chwili; to samo niebo (zestaw `gwiazdy`, w nieskończoności) w moście z łąki,
   z boku przekroju i spod torów, gdzie tory zbiegają się w radiancie.

   Plik dual-export: w node zwraca samą definicję (dane kroków; THREE i DOM tylko w `zestawy`/`zbuduj`); w przeglądarce
   rejestruje się w `Zjawiska`. Hak `?smoke&zjawisko=ursydy&krok=N` pokazuje deterministyczny kadr w chwili `tPogl`. */
(function (root) {
  var wNode = typeof module !== 'undefined' && module.exports;
  var L = wNode ? require('./logika.js') : root.ZjawiskaLogika;
  var Roje = wNode ? require('./roje.js') : root.ZjawiskaRoje;
  var Eph = wNode ? require('../ephemeris.js') : root.Ephemeris;
  var Sky = wNode ? require('../sky-math.js') : root.SkyMath;
  var Ksiezyc = wNode ? require('../moon-ephem.js') : root.MoonEphem;
  // sceny roju: czyste rachunki (przekrój atmosfery) w node i w przeglądarce, budowa scen tylko w przeglądarce
  var SR = wNode ? require('./sceny-roju.js') : root.ZjawiskaScenyRoju;
  function Sceny() { return root.ZjawiskaScenyRoju; }     // tylko w przeglądarce (znacznik po zjawiska/rysunek.js)
  function Rys() { return root.ZjawiskaRysunek; }

  /* =====================================================================
     Miejsce, chwila, warunki (brief zadania 9; liczby nieba z artykułu i z kalendarza w roje.js)
     ===================================================================== */
  var ROJ = 'ursydy';
  var MIEJSCE = { lat: 52.23, lon: 21.01, strefa: 'Europe/Warsaw' };          // łąka pod Warszawą
  var CHWILA = { jd: Eph.julianDate(Date.UTC(2026, 11, 22, 22, 10)), lat: MIEJSCE.lat, lon: MIEJSCE.lon };
  // zasięg gwiazdowy: niebo przy pełni (trzy gwiazdy Małego Wozu), liczenie smug przy tym Księżycu (artykuł
  // {#uproszczenia}: 0,8–1,9 kreski na godzinę), niebo idealne (definicja ZHR)
  var LM = { pelnia: 3.2, przyKsiezycu: 5.0, ciemne: 6.5 };
  var TLO = { pelnia: 1.7, ciemne: 0.45 };                                     // jasność tła nieba (kopuła łąki)
  // ziarna smug wybrane tak, żeby smuga przecinała kadr (sprawdzone na zrzutach smoke)
  var ZIARNA = { laka: 305, klamra: 1867, nakladka: 2359, ciemne: 1182, pelnia: 481, wybuch: 7 };
  var NAKLADKA = { godziny: 4, jd0: Eph.julianDate(Date.UTC(2026, 11, 22, 20, 0)) };   // od 21:00 czasu polskiego
  var ROK_WYBUCHU = 1986;
  // Mnożnik czekania kroku „Ile naprawdę” dobrany tak, żeby pod najgęstszym niebem przypadały ŚREDNIO 3 smugi na sekundę
  // obrazu. To średnia procesu Poissona, nie ograniczenie: w pojedynczej sekundzie bywa ich więcej (smuga to cienka
  // linia, nie duża jasna plama, więc nie miga całym kadrem).
  var SREDNIO_NA_SEKUNDE = 3;
  var OKNO_CZEKANIA = 3 * 3600; // ile nocy [s] przeszukać, czekając na pierwszą widoczną smugę
  var KAMERA = [0, 1.0, -4.2], CZLOWIEK = [1.6, 0, 0];   // statyw za plecami człowieka, niżej niż jego głowa
  var PATRZY = 0;               // azymut kadru łąki [°, SkyMath]: północ, w stronę radiantu nad lasem
  function roj() { return Roje.roj(ROJ); }
  var RADIANT = Roje.wysokoscRadiantu(roj(), CHWILA.jd, CHWILA.lat, CHWILA.lon);
  // Przekrój atmosfery (kroki „atmosfera” i „ziarenko”): obserwator w początku układu, tory wzdłuż radiantu tej chwili.
  var WAR_ATM = { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd };
  var PRZEKROJ = SR.przekrojAtmosfery(roj(), WAR_ATM);
  var KLATKI_NA_SEKUNDE = 60;   // „jednej klatki filmu, jednej sześćdziesiątej sekundy” (artykuł {#ziarenko})
  // tor ok. 32° nad radiantem: smuga 1:1 ma tam 9,4°/s (specyfikacja: 6–11°/s; bliżej radiantu smugi są wolniejsze)
  var TOR_SMUGI = 8, SMUGA_CZAS = 0.9;   // czas lotu smugi 1:1 [s]
  function smugaZiarenka() { return SR.smugaNaTorze(PRZEKROJ, TOR_SMUGI, { v: roj().kalendarz.v, czas: SMUGA_CZAS }); }

  /* =====================================================================
     Rachunki kroków (czyste: bez THREE)
     ===================================================================== */
  function wPrzod(alt, az, d) { var v = Sky.horizonToLocal(alt, az); return [KAMERA[0] + v.x * d, KAMERA[1] + v.y * d, KAMERA[2] + v.z * d]; }
  function statyw(ruch, cel0, cel1, fov) { return { ruch: ruch, tor: [KAMERA.slice(), KAMERA.slice()], cel: [cel0, cel1], fov: fov, czas: 24, komp: [0, 0] }; }
  function forma(n, jedna, kilka, wiele) {
    if (n === 1) return jedna;
    var d = n % 10, s = n % 100;
    return d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele;
  }
  function smug(n) { return n + ' ' + forma(n, 'smuga', 'smugi', 'smug'); }
  var ZEGAR = null;
  function zegar(jd) {
    ZEGAR = ZEGAR || new Intl.DateTimeFormat('pl-PL', { timeZone: MIEJSCE.strefa, hour: '2-digit', minute: '2-digit' });
    return ZEGAR.format(new Date((jd - 2440587.5) * 86400000));
  }
  function radiant() { return { alt: RADIANT.alt, az: RADIANT.az }; }
  // Pierwsza smuga nocy jaśniejsza niż zasięg nieba przy pełni (słabszych przy tym Księżycu nie widać), w tempie
  // smug na godzinę z `widziane` dla warunków łąki.
  function pierwszaWidoczna(ziarno) {
    var r = roj(), lista = Roje.smugi(r, { ziarno: ziarno, tOd: 0, tDo: OKNO_CZEKANIA, radiant: radiant(), lm: LM.przyKsiezycu,
      naGodzine: Roje.widziane(r, { h: RADIANT.alt, lm: LM.przyKsiezycu }) });
    for (var i = 0; i < lista.length; i++) if (lista[i].mag <= LM.pelnia) return lista[i];
    throw new Error('Ursydy: ziarno ' + ziarno + ' nie daje widocznej smugi w ' + OKNO_CZEKANIA + ' s nocy');
  }
  // Rój w noc wybuchu: ten sam wpis z ZHR wybuchu z listy `wybuchy`.
  function rojWybuchu(rok) {
    var r = roj(), w = r.wybuchy.filter(function (x) { return x.rok === rok; })[0];
    if (!w) throw new Error('Ursydy: brak wybuchu z roku ' + rok + ' we wpisie roju');
    return Object.assign({}, r, { kalendarz: Object.assign({}, r.kalendarz, { zhr: w.zhr }) });
  }
  function tempaNiebios() {
    return { ciemne: Roje.widziane(roj(), { h: RADIANT.alt, lm: LM.ciemne }), pelnia: Roje.widziane(roj(), { h: RADIANT.alt, lm: LM.przyKsiezycu }),
      wybuch: Roje.widziane(rojWybuchu(ROK_WYBUCHU), { h: RADIANT.alt, lm: LM.ciemne }) };
  }
  function gladko(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  var WAR_NAKLADKI = { ziarno: ZIARNA.nakladka, godziny: NAKLADKA.godziny, jd0: NAKLADKA.jd0, lat: CHWILA.lat, lon: CHWILA.lon, lm: LM.przyKsiezycu };

  // Liczby kadru — JEDNO źródło dla plakietek i etykiet (i dla testu zgodności z narracją): wszystko z wywołań
  // ZjawiskaRoje; `kadr` = te same wartości zaokrąglone tak, jak pokazuje je obraz.
  function liczbyKadru() {
    var tempa = tempaNiebios(), n = Roje.nakladka(roj(), WAR_NAKLADKI);
    var k = { radiantAlt: RADIANT.alt, naGodzine: tempa, sekundNaSmugeWybuchu: 3600 / tempa.wybuch,
      mnoznikIle: Math.floor(SREDNIO_NA_SEKUNDE * 3600 / tempa.wybuch),
      nakladka: { liczba: n.liczba, godziny: n.godziny, war: Object.assign({}, WAR_NAKLADKI) } };
    var A = Roje.ATMOSFERA;
    k.atmosfera = { samolotKm: A.samolotKm, blyskKm: A.blyskKm.slice(), stacjaKm: A.stacjaKm };
    k.predkosc = roj().kalendarz.v;                                   // km/s, kalendarz IMO
    k.metrowNaKlatke = k.predkosc * 1000 / KLATKI_NA_SEKUNDE;
    k.kadr = { radiantAlt: Math.round(k.radiantAlt), sekundNaSmugeWybuchu: Math.round(k.sekundNaSmugeWybuchu),
      naGodzine: { ciemne: Math.round(tempa.ciemne), pelnia: Math.round(tempa.pelnia), wybuch: Math.round(tempa.wybuch) },
      atmosfera: { samolotKm: Math.round(A.samolotKm), blyskKm: A.blyskKm.map(Math.round), stacjaKm: Math.round(A.stacjaKm) },
      predkosc: Math.round(k.predkosc), metrowNaKlatke: Math.round(k.metrowNaKlatke) };
    return k;
  }
  // Napisy plakietek z liczb kadru (czyste; widok dokłada zegar).
  var NIEBA = { ciemne: 'ciemne niebo', pelnia: 'przy Księżycu', wybuch: 'noc wybuchu jak w ' + ROK_WYBUCHU + ', ciemne niebo' };
  var napisyKadru = {
    skad: function (K) { return smug(K.nakladka.liczba) + ' z ' + K.nakladka.godziny + ' ' + forma(K.nakladka.godziny, 'godziny', 'godzin', 'godzin'); },
    ile: function (K, niebo) {
      return NIEBA[niebo] + '\n' + smug(K.kadr.naGodzine[niebo]) + ' na godzinę' +
        (niebo === 'wybuch' ? ', jedna co ' + K.kadr.sekundNaSmugeWybuchu + ' s' : '') + '\nczekanie przyspieszone ×' + K.mnoznikIle;
    },
    radiant: function (K) { return 'radiant · ' + K.kadr.radiantAlt + '° nad horyzontem'; },
    samolot: function (K) { return 'samolot · ' + K.kadr.atmosfera.samolotKm + ' km'; },
    stacja: function (K) { return 'stacja kosmiczna · ' + K.kadr.atmosfera.stacjaKm + ' km'; },
    pas: function (K) { return 'tu świecą meteory\n' + K.kadr.atmosfera.blyskKm[0] + '–' + K.kadr.atmosfera.blyskKm[1] + ' km nad ziemią'; },
    ziarenko: function (K) { return K.kadr.predkosc + ' km/s · smuga w prawdziwym tempie\nw jednej klatce filmu: ' + K.kadr.metrowNaKlatke + ' m'; }
  };

  /* =====================================================================
     Zestawy (budowane raz, wspólne dla kroków łąki)
     ===================================================================== */
  var zestawy = {
    niebo: function (c) { return Sceny().niebo(c, roj(), { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd, lm: LM.pelnia }); },
    // to samo niebo bez łąki (środek mostu gwiezdnego w filmie i niebo przekroju atmosfery): pełny katalog, bez Księżyca,
    // w nieskończoności (sfera jedzie z kamerą — z boku przekroju i spod torów gwiazdy stoją w tych samych kierunkach)
    // zakotwiczone w statywie łąki: z kamery łąki dokładnie niebo łąki (most bez podwójnych gwiazd), dalej — nieskończoność
    gwiazdy: function (c) { return Sceny().niebo(c, roj(), { lat: CHWILA.lat, lon: CHWILA.lon, jd: CHWILA.jd, lm: LM.ciemne, wNieskonczonosci: { kotwica: KAMERA, zasieg: 2 } }); },
    atmosfera: function (c) { return Sceny().atmosfera(c, roj(), WAR_ATM); },
    lakaNoc: function (c) { return Sceny().lakaNoc(c, { ksiezyc: Ksiezyc.wysokosc(CHWILA.jd, CHWILA.lat, CHWILA.lon), patrzy: PATRZY, czlowiek: CZLOWIEK }); },
    smugi: function (c) { return Sceny().smugiNaNiebie(c, { r: 220 }); }
  };

  /* =====================================================================
     Sceny kroków
     ===================================================================== */
  // Plakietka w prawym dolnym rogu kadru (nad lasem na północnym wschodzie, pod Wielkim Wozem; z dala od człowieka).
  var PLAKIETKA = wPrzod(6, 38, 120);
  function etykietaGwiazdy(n, nazwa, tekst, widac) {      // n = zestaw `niebo`
    return { tekst: widac ? function (t) { return widac(t) ? tekst : ''; } : tekst, cel: n.gwiazda(nazwa), kotwica: 'prawo', klasa: 'm', dx: 4 };
  }
  // Jedna smuga po długim czekaniu: zegar nocy biegnie przyspieszony do chwili smugi (kotwica `smuga`), smuga leci 1:1,
  // dalej czas płynie normalnie. Mnożnik = czas nocy do smugi / czas kroku do kotwicy.
  function jednaSmuga(c, ziarno) {
    var s = pierwszaWidoczna(ziarno), st = { zd: null, klucz: null, lista: null };
    function jdNocy(t) { var tS = st.zd.smuga; return CHWILA.jd + (t < tS ? t * s.t / tS : s.t + (t - tS)) / 86400; }
    return {
      etykiety: [{ poz: PLAKIETKA, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
        if (!st.zd) return '';
        var tS = st.zd.smuga;
        return zegar(jdNocy(t)) + '\n' + (t < tS ? 'czekanie przyspieszone ×' + Math.round(s.t / tS) : 'smuga w prawdziwym tempie');
      } }],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== zd.smuga) { st.klucz = zd.smuga; st.lista = [Object.assign({}, s, { t: zd.smuga })]; }
        z.smugi.pokaz(st.lista, t);
      }
    };
  }
  // Nakładka kilku godzin (krok „skad”): smugi z NAKLADKA.godziny zbierają się w czasie przyspieszonym od kotwicy
  // `nakladka` do `wstecz`, każda leci 1:1 i zostaje słabym śladem; od `wstecz` przedłużenia do radiantu i jego znacznik.
  function zbudujNakladke(c) {
    var T = c.THREE, R0 = Rys(), g = new T.Group(), Rr = c.zestaw('smugi');
    var K = liczbyKadru(), n = Sceny().nakladkaNaNiebie(roj(), K.nakladka.war, CHWILA.jd);
    var ODC = 48, r = 219;
    function wek(a) { var v = Sky.horizonToLocal(a.alt, a.az); return new T.Vector3(v.x, v.y, v.z); }
    var linie = n.smugi.map(function (s) {
      var A = wek(s.a), Rv = wek(s.radiant), pts = [];
      for (var i = 0; i <= ODC; i++) pts.push(A.clone().lerp(Rv, i / ODC).normalize().multiplyScalar(r));
      var l = R0.linia(c, pts, 'zar', { krycie: 0, kreski: [2.4, 1.8], glebia: false }); g.add(l); return l;
    });
    var Rv = wek(RADIANT), e1 = new T.Vector3(0, 1, 0).cross(Rv).normalize(), e2 = Rv.clone().cross(e1), kolo = [];
    for (var k = 0; k <= 72; k++) {
      var f = k / 72 * Math.PI * 2, ro = 2.2 * Math.PI / 180;
      kolo.push(Rv.clone().multiplyScalar(Math.cos(ro)).addScaledVector(e1, Math.sin(ro) * Math.cos(f)).addScaledVector(e2, Math.sin(ro) * Math.sin(f)).multiplyScalar(r));
    }
    var znak = R0.linia(c, kolo, 'zar', { krycie: 0, glebia: false }); g.add(znak);
    var st = { zd: null, klucz: null, lista: null, M: 1, D: 1 };
    function przelicz(zd) {
      st.D = Math.max(1, zd.wstecz - zd.nakladka - 0.8); st.M = K.nakladka.godziny * 3600 / st.D;
      st.lista = n.smugi.map(function (s) { return Object.assign({}, s, { t: zd.nakladka + s.t / st.M }); });
      st.klucz = zd.nakladka + '|' + zd.wstecz;
    }
    function widacRadiant(t) { return st.zd && t >= st.zd.wstecz + 1.4; }
    return { grupa: g,
      etykiety: [
        { poz: PLAKIETKA, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
          if (!st.zd) return '';
          var u = Math.max(0, Math.min(st.D, t - st.zd.nakladka)), ile = st.lista.filter(function (s) { return s.t <= t; }).length;
          var godz = zegar(NAKLADKA.jd0 + u * st.M / 86400);
          if (u < st.D) return godz + '\n' + smug(ile) + ' · czekanie przyspieszone ×' + Math.round(st.M);
          return godz + '\n' + napisyKadru.skad(K);
        } },
        etykietaGwiazdy(c.zestaw('niebo'), 'Kochab', 'Kochab', widacRadiant),
        etykietaGwiazdy(c.zestaw('niebo'), 'Polaris', 'Polarna', widacRadiant),
        { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: function (t) { return widacRadiant(t) ? 'radiant' : ''; } }
      ],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== zd.nakladka + '|' + zd.wstecz) przelicz(zd);
        Rr.pokaz(st.lista, t, { slad: true });
        var p = gladko((t - zd.wstecz) / 2.6);
        linie.forEach(function (l) { l.geometry.setDrawRange(0, Math.ceil(p * (ODC + 1))); l.material.opacity = 0.5 * Math.min(1, p * 4); });
        znak.material.opacity = 0.75 * gladko((t - zd.wstecz - 1.4) / 1.0);
      } };
  }
  // Trzy nieba po kolei (krok „ile”): ciemne, przy pełni, w noc wybuchu — przejścia płynne (1,2 s), ten sam mnożnik
  // czekania pod każdym niebem (pod najgęstszym średnio SREDNIO_NA_SEKUNDE smug na sekundę obrazu), liczby kadru
  // z `liczbyKadru`.
  function zbudujTrzyNieba(c) {
    var K = liczbyKadru(), tempa = K.naGodzine, M = K.mnoznikIle;
    var st = { zd: null, klucz: null, lista: null };
    function odcinek(nazwa, od, doK, lm) {
      return Roje.smugi(roj(), { ziarno: ZIARNA[nazwa], tOd: 0, tDo: (doK - od) * M, naGodzine: tempa[nazwa], radiant: radiant(), lm: lm })
        .map(function (s) { return Object.assign({}, s, { t: od + s.t / M }); });
    }
    function przelicz(zd) {
      st.lista = [].concat(odcinek('ciemne', zd.ciemne, zd.pelnia, LM.ciemne), odcinek('pelnia', zd.pelnia, zd.wybuch, LM.przyKsiezycu),
        odcinek('wybuch', zd.wybuch, zd.wybuch + 40, LM.ciemne));
      st.klucz = [zd.ciemne, zd.pelnia, zd.wybuch].join('|');
    }
    function ciemnosc(t, zd) { var s = function (x) { return gladko(x / 1.2); }; return s(t - zd.ciemne) - s(t - zd.pelnia) + s(t - zd.wybuch); }
    function niebo(t) {
      var zd = st.zd;
      if (!zd || t < zd.ciemne) return null;
      return t < zd.pelnia ? 'ciemne' : (t < zd.wybuch ? 'pelnia' : 'wybuch');
    }
    return {
      etykiety: [
        { poz: PLAKIETKA, kotwica: 'lewo', klasa: 'w', tekst: function (t) {
          var n = niebo(t);
          return n ? napisyKadru.ile(K, n) : '';
        } },
        { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: napisyKadru.radiant(K) }
      ],
      krok: function (t, z, zd) {
        st.zd = zd;
        if (st.klucz !== [zd.ciemne, zd.pelnia, zd.wybuch].join('|')) przelicz(zd);
        var w = ciemnosc(t, zd);
        z.lakaNoc.ustaw({ tlo: TLO.pelnia + (TLO.ciemne - TLO.pelnia) * w, ksiezyc: 1 - w });
        z.niebo.ustaw({ lm: LM.pelnia + (LM.ciemne - LM.pelnia) * w });
        z.smugi.pokaz(st.lista, t);
      } };
  }
  function ustawPelnie(c, z) { z.lakaNoc.ustaw({ tlo: TLO.pelnia }); z.niebo.ustaw({ lm: LM.pelnia }); }

  /* ---------- przekrój atmosfery (kroki „atmosfera” i „ziarenko”) ---------- */
  // Wektory przekroju: Rk = kierunek radiantu (oś torów), Hk = poziomo ku radiantowi, Pk = bok przekroju (kamera z boku
  // stoi po stronie +Pk i ma Hk w prawo kadru), Nk = w poprzek torów (w górę kadru patrzącego w radiant).
  function v3(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function suma() { var o = [0, 0, 0]; for (var i = 0; i < arguments.length; i += 2) o = v3(o, arguments[i], arguments[i + 1]); return o; }
  function jedn(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  var Rk = PRZEKROJ.kierunek, Hk = PRZEKROJ.poziom, Pk = PRZEKROJ.bok, Nk = PRZEKROJ.wpoprzek, GORA = [0, 1, 0];
  var OKO = v3(PRZEKROJ.obserwator, GORA, 0.02);                          // oko obserwatora (100 m nad gruntem w tej skali)
  // Kadr z boku: w pionie od −1/8 do 11/10 wysokości stacji (pod krawędzią gruntu miejsce na podpis, nad stacją na jej
  // etykietę), w poziomie na środku zawartości przekroju; odległość z kąta widzenia przy FOV 40°.
  var BOK_FOV = 40, BOK_PION = [-Roje.ATMOSFERA.stacjaKm / 8, Roje.ATMOSFERA.stacjaKm * 1.1];
  var BOK_SRODEK = v3(v3(PRZEKROJ.obserwator, Hk, (PRZEKROJ.zawartosc[0] + PRZEKROJ.zawartosc[1]) / 2), GORA, PRZEKROJ.naScene((BOK_PION[0] + BOK_PION[1]) / 2));
  var BOK_ODL = PRZEKROJ.naScene((BOK_PION[1] - BOK_PION[0]) / 2) / Math.tan(BOK_FOV / 2 * Math.PI / 180);
  var BOK = v3(BOK_SRODEK, Pk, BOK_ODL);
  var W_RADIANT = v3(OKO, Rk, 100);
  // Smuga kroku „ziarenko” i makro w jej środku (schemat: okruch obok ziarenka piasku).
  var SMUGA = smugaZiarenka(), MAKRO = { r: 0.08 };
  MAKRO.srodek = [(SMUGA.a[0] + SMUGA.b[0]) / 2, (SMUGA.a[1] + SMUGA.b[1]) / 2, (SMUGA.a[2] + SMUGA.b[2]) / 2];
  MAKRO.widok = jedn(v3(MAKRO.srodek, OKO, -1));                         // od obserwatora do okrucha
  MAKRO.obok = jedn([MAKRO.widok[1] * GORA[2] - MAKRO.widok[2] * GORA[1], MAKRO.widok[2] * GORA[0] - MAKRO.widok[0] * GORA[2], MAKRO.widok[0] * GORA[1] - MAKRO.widok[1] * GORA[0]]);   // w prawo kadru
  // z boku toru: składowa widoku prostopadła do torów (ślad okrucha biegnie wtedy w poprzek kadru)
  MAKRO.bok = jedn(v3(MAKRO.widok, Rk, -(MAKRO.widok[0] * Rk[0] + MAKRO.widok[1] * Rk[1] + MAKRO.widok[2] * Rk[2])));
  // Pierwsze ujęcie kończy się, patrząc tam, gdzie patrzy makro (cel wspólny, kamera na tej samej prostej): dojazd
  // w drugie ujęcie jest wtedy czystym najazdem, bez obrotu.
  var Z_OKO = v3(OKO, Rk, -0.4), Z_CEL = v3(MAKRO.srodek, MAKRO.obok, MAKRO.r * 1.6), Z_OS = jedn(v3(Z_CEL, Z_OKO, -1));
  var GORA_MAKRO = jedn(v3(GORA, Z_OS, -Z_OS[1]));                     // „w górę” kadru makro (pion bez składowej wzdłuż osi)
  function blisko(c) {                                                  // 0 = kamera przy torach, 1 = przy okruchu (makro)
    var k = c.kamera.position, d = Math.hypot(k.x - MAKRO.srodek[0], k.y - MAKRO.srodek[1], k.z - MAKRO.srodek[2]);
    return gladko((14 - d) / (14 - 2.5));
  }
  function etykietyNieba(c) {
    var gw = c.zestaw('gwiazdy');
    return [etykietaGwiazdy(gw, 'Kochab', 'Kochab'), etykietaGwiazdy(gw, 'Polaris', 'Polarna'),
      { cel: gw.radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: 'radiant' }];
  }
  function zbudujPrzekroj(c) {
    var K = liczbyKadru(), kw = c.zestaw('atmosfera').kotwice;
    return { etykiety: [
      { cel: kw.samolot, kotwica: 'prawo', klasa: 'w', dx: 10, tekst: napisyKadru.samolot(K) },
      { cel: kw.stacja, kotwica: 'gora', klasa: 'w', tekst: napisyKadru.stacja(K) },
      { cel: kw.pas, kotwica: 'srodek', klasa: 'zar', tekst: napisyKadru.pas(K) },
      { cel: kw.obserwator, kotwica: 'dol', klasa: 'm', dy: 4, tekst: 'ty, na łące' }
    ].concat(etykietyNieba(c)) };
  }
  // Krok „ziarenko”: smuga 1:1 na torze (kotwica `smuga`), potem makro okrucha (drugie ujęcie) i świecące powietrze
  // (kotwica `zar`). Przekrój gaśnie, gdy kamera dojeżdża do okrucha, a makro się pojawia — funkcja położenia kamery
  // w tej klatce (tryb kroków zostaje przy pierwszym ujęciu, więc makro się w nim nie włącza).
  function zbudujZiarenko(c) {
    var K = liczbyKadru(), m = Sceny().makroOkrucha(c, { srodek: MAKRO.srodek, ruch: Rk.map(function (x) { return -x; }), obok: MAKRO.obok, r: MAKRO.r,
      ksiezyc: Ksiezyc.wysokosc(CHWILA.jd, CHWILA.lat, CHWILA.lon) });
    var st = { b: 0, zar: 0, piasek: 1 };
    var PLAK = v3(OKO, jedn(suma(Z_OS, 1, Pk, 0.22, Nk, -0.26)), 60);     // pod smugą, w kadrze od radiantu do toru
    return { grupa: m.grupa, wlasneSwiatlo: true,
      etykiety: [
        { poz: PLAK, kotwica: 'lewo', klasa: 'w', tekst: function () { return st.b > 0.5 ? '' : napisyKadru.ziarenko(K); } },
        { poz: v3(MAKRO.srodek, GORA_MAKRO, -MAKRO.r * 1.9), kotwica: 'dol', klasa: 'w', tekst: function () { return st.b > 0.5 ? 'okruch' : ''; } },
        { poz: v3(v3(MAKRO.srodek, MAKRO.obok, MAKRO.r * 3.2), GORA_MAKRO, -MAKRO.r * 1.6), kotwica: 'dol', klasa: 'w',
          tekst: function () { return st.b > 0.5 && st.piasek > 0.5 ? 'ziarenko piasku' : ''; } },
        { cel: m.powietrze, kotwica: 'gora', klasa: 'zar', tekst: function () { return st.b > 0.5 && st.zar > 0.5 ? 'świecące powietrze' : ''; } }
      ].concat(etykietyNieba(c)),
      krok: function (t, z, zd) {
        st.b = blisko(c);
        st.zar = zd ? gladko((t - zd.zar) / 3.5) : 0;
        st.piasek = 1 - st.zar;
        z.atmosfera.ustaw({ krycie: 1 - st.b });
        z.atmosfera.smuga(SMUGA, zd ? t - zd.smuga : null);
        m.ustaw({ krycie: st.b, zar: st.zar, piasek: st.piasek });
        m.animuj(t);
      } };
  }

  /* =====================================================================
     Kroki
     ===================================================================== */
  var R1 = 'Łąka pod Warszawą · Jedna kreska';
  var R2 = 'Łąka pod Warszawą · Skąd wyleciała';
  var R3 = 'Nad łąką · Sto kilometrów nad tobą';
  var R4 = 'Nad łąką · Jedno ziarenko';
  var R10 = 'Łąka pod Warszawą · Ile naprawdę';
  var R12 = 'Łąka pod Warszawą · Jak spojrzeć samemu';
  var NA_POLNOC = [wPrzod(21, PATRZY, 100), wPrzod(24, PATRZY, 100)];
  var LAKA = ['lakaNoc', 'niebo', 'smugi'];

  var kroki = [
    {
      klucz: 'laka', czesc: R1, tytul: 'Jedna kreska',
      narracja: [
        'Jest noc z 22 na 23 grudnia 2026 roku, kilka minut po jedenastej. Stoisz na łące pod Warszawą, twarzą na północ.',
        'Księżyc, prawie w pełni, świeci ci w plecy, więc szron przed tobą jest jasny, a twój cień leży na trawie i pokazuje dokładnie tam, gdzie patrzysz. Nad czarną linią lasu wisi Mały Wóz, ale niecały.',
        'Przez długie minuty nie dzieje się nic.',
        'I nagle wysoko nad lasem ktoś przeciąga po niebie cienką kreskę światła. Gaśnie, zanim zdążysz ją komuś pokazać.'
      ],
      podpis: 'Łąka pod Warszawą w noc maksimum, gwiazdy z katalogu na swoich miejscach. Kadr poglądowy: czekanie przyspieszone, smuga leci w prawdziwym tempie.',
      przypisy: [5],
      scena: 'laka', strefa: null,
      ujecie: statyw('tilt: statyw na łące, kadr bardzo wolno unosi się nad las', NA_POLNOC[0], NA_POLNOC[1], 49),
      zestawy: LAKA,
      zdarzenia: { smuga: { wers: 5, po: 0.4 } },                 // smuga pod „I nagle … cienką kreskę światła”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: function (c) { return jednaSmuga(c, ZIARNA.laka); }
    },
    {
      klucz: 'skad', czesc: R2, tytul: 'Skąd wyleciała',
      narracja: [
        'Gdybyś miał cierpliwość aparatu, który przez kilka godzin nie zamyka migawki, zebrałbyś na jednym zdjęciu kilka takich kresek. Każda biegnie w inną stronę.',
        'Ale przedłuż je wstecz, a spotkają się w jednym miejscu nieba: tuż przy Kochabie, jaśniejszej z dwóch gwiazd na końcu Małego Wozu.',
        'To miejsce nazywa się radiant. Rój meteorów bierze imię od gwiazdozbioru, w którym leży jego radiant, a Mała Niedźwiedzica to po łacinie Ursa Minor. Stąd Ursydy.',
        'Radiant jest złudzeniem, i to takim, które znasz z ziemi.'
      ],
      podpis: 'Nakładka kilku godzin nocy jak na zdjęciu składanym: każda smuga zostaje słabym śladem, przedłużone wstecz zbiegają się w radiancie. Kadr poglądowy, czekanie przyspieszone; smugi lecą w prawdziwym tempie.',
      przypisy: [1, 9],
      scena: 'laka', strefa: null,
      ujecie: { ruch: 'tilt: z nakładki kadr unosi się w radiant', tor: [KAMERA.slice(), KAMERA.slice()],
        cel: [NA_POLNOC[1], L.mieszaj3(NA_POLNOC[1], wPrzod(RADIANT.alt, RADIANT.az, 100), 0.12), wPrzod(RADIANT.alt, RADIANT.az, 100)], fov: [49, 55], czas: 24, komp: [0, 0] },
      zestawy: LAKA,
      zdarzenia: { nakladka: { wers: 0, po: 0.5 }, wstecz: { wers: 2, po: 1.0 } },   // zbieranie od „Gdybyś miał cierpliwość aparatu”, przedłużenia od „przedłuż je wstecz”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: zbudujNakladke
    },
    {
      klucz: 'atmosfera', czesc: R3, tytul: 'Sto kilometrów nad tobą',
      narracja: [
        'Kreska, którą widziałeś, nie zapaliła się daleko w kosmosie.',
        'Samolot, który mruga na tym samym niebie, leci około 11 kilometrów nad ziemią. Stacja kosmiczna krąży na wysokości około 400 kilometrów. Meteory świecą pomiędzy nimi: od 120 do 80 kilometrów nad ziemią.',
        'Okruchy, które tej nocy wpadają w powietrze, lecą obok siebie, prawie równolegle.',
        'Równoległe tory oglądane wzdłuż zbiegają się w oddali, tak jak szyny kolejowe zbiegają się na horyzoncie, choć nigdzie się nie stykają. Miejsce, w którym „stykają się” tory Ursydów, to właśnie radiant.'
      ],
      podpis: 'Przekrój atmosfery w skali pionowej: grunt, samolot, pas świecenia meteorów i stacja kosmiczna na swoich wysokościach, jedna skala dla wszystkich (znaczki samolotu i stacji powiększone). Tory okruchów równoległe, gwiazdy na swoich miejscach.',
      przypisy: [9, 11, 12],
      scena: 'atmosfera', strefa: null,
      przejscie: 'most',                                          // te same gwiazdy: z kadru w radiant na łące w bok przekroju
      ujecie: { ruch: 'arc: z boku przekroju kamera schodzi pod tory i obraca się w ich oś, w radiant',
        tor: [BOK, v3(BOK, Pk, -8), suma(OKO, 1, Hk, -10, GORA, 8, Pk, 45), OKO],
        cel: [BOK_SRODEK, BOK_SRODEK, v3(OKO, Rk, 30), W_RADIANT], fov: [BOK_FOV, 55], czas: 24, komp: [0, 0], tlo: [0.5, 1] },
      zestawy: ['gwiazdy', 'atmosfera'],
      ustaw: function (c, z) { z.atmosfera.ustaw({}); },
      zbuduj: zbudujPrzekroj
    },
    {
      klucz: 'ziarenko', czesc: R4, tytul: 'Jedno ziarenko',
      narracja: [
        'Wiele meteorów widocznych gołym okiem to drobiny wielkości od ziarenka piasku do małego kamyka.',
        'Taki okruch wpada w powietrze z prędkością 33 kilometrów na sekundę. W czasie jednej klatki filmu, jednej sześćdziesiątej sekundy, przelatuje 550 metrów.',
        'Samego ziarenka nie widzisz.',
        'Widzisz powietrze: okruch wpada w nie tak szybko, że ściska je przed sobą i rozgrzewa, aż zaczyna świecić. Kreska na niebie to ślad rozżarzonego powietrza, który zostaje po ziarenku na ułamek sekundy.',
        'Okruch, który krążył wokół Słońca przez stulecia, kończy drogę w niecałą sekundę.'
      ],
      podpis: 'Tory z przekroju w skali pionowej, smuga leci w prawdziwym tempie. W seansie dochodzi schemat: okruch obok ziarenka piasku i świecące wokół niego powietrze, rozmiary poglądowe.',
      przypisy: [1, 9, 13],
      scena: 'atmosfera', strefa: null,
      // kadr od początku obejmuje radiant (niżej z lewej) i tor smugi (wyżej z prawej): smuga zawsze w kadrze, w filmie i w krokach
      ujecie: { ruch: 'zoom: spod torów kadr wolno zacieśnia się na torze, po którym przeleci smuga (kamera cofa się wzdłuż osi torów)', tor: [OKO, Z_OKO],
        cel: Z_CEL, fov: [55, 50], czas: 14, komp: [0.15, 0.35] },
      // drugie ujęcie: makro okrucha (obok ziarenko piasku), trzecie w jego ruchu — kamera obchodzi okruch z boku toru
      drugieUjecie: { od: { wers: 3, po: 0.2 }, ruch: 'makro: okruch obok ziarenka piasku, potem kamera obchodzi go z boku — świeci powietrze',
        tor: [v3(Z_CEL, Z_OS, -1.3), v3(Z_CEL, Z_OS, -1.15), v3(v3(MAKRO.srodek, Rk, 0.35), jedn(L.mieszaj3(MAKRO.widok, MAKRO.bok, 0.8)), -2.0)],
        cel: [Z_CEL, Z_CEL, v3(MAKRO.srodek, Rk, 0.35)],
        fov: [30, 36], czas: 20, komp: [0, 0] },
      zestawy: ['gwiazdy', 'atmosfera'],
      zdarzenia: { smuga: { wers: 1, po: 0.8 }, zar: { wers: 4, po: 1.0 } },   // smuga pod „wpada w powietrze z prędkością”, żar pod „Widzisz powietrze”
      ustaw: function (c, z) { z.atmosfera.ustaw({}); },
      zbuduj: zbudujZiarenko
    },
    {
      klucz: 'ile', czesc: R10, tytul: 'Ile naprawdę',
      narracja: [
        'W kalendarzach przy Ursydach stoi liczba 10: dziesięć meteorów na godzinę.',
        'Na twojej łące radiant stoi niżej, 41 stopni nad horyzontem. Pod naprawdę ciemnym niebem zobaczyłbyś stąd około 7 kresek na godzinę, a nad ranem, gdy radiant się wzniesie, do 9. Przy Księżycu takim jak tej nocy zostaje mniej więcej jedna. Jedna na godzinę.',
        'A w noc wybuchu, takiego jak w 1986 roku, z tej samej łąki pod ciemnym niebem widziałbyś 80 kresek na godzinę: jedną co 45 sekund.'
      ],
      podpis: 'Ta sama łąka pod trzema niebami: ciemnym, przy pełni i w noc wybuchu; smugi na godzinę policzone wzorem na widoczne meteory. Kadr poglądowy: czekanie przyspieszone tak samo pod każdym niebem.',
      przypisy: [1, 3, 10],
      scena: 'laka', strefa: null,
      ujecie: statyw('pan: statyw, kadr przesuwa się wolno wzdłuż lasu', wPrzod(21, 356, 100), wPrzod(22, 4, 100), 49),
      zestawy: LAKA,
      zdarzenia: { ciemne: { wers: 2, po: 0.3 }, pelnia: { wers: 3, po: 0.3 }, wybuch: { wers: 5, po: 0.3 } },
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: zbudujTrzyNieba
    },
    {
      klucz: 'klamra', czesc: R12, tytul: 'Jak spojrzeć samemu',
      narracja: [
        'Wróć na łąkę. Ta sama północ nad lasem, ten sam niecały Mały Wóz. Teraz wiesz, na co patrzysz.',
        'Znajdź Gwiazdę Polarną, od niej Mały Wóz, a na jego drugim końcu Kochaba.',
        'Księżyc zostaw poza polem widzenia.',
        'I daj sobie czas.',
        'To poczta od komety, która sama nigdy tędy nie przejdzie: okruchy zgubione setki lat temu, doręczane po jednym, w grudniową noc, temu, kto akurat patrzy na północ.'
      ],
      podpis: 'Ta sama łąka i ten sam kadr na północ co na początku. Kadr poglądowy: czekanie przyspieszone, smuga leci w prawdziwym tempie.',
      przypisy: [1, 2],
      scena: 'laka', strefa: null,
      ujecie: statyw('tilt: ten sam statyw, kadr znów wolno unosi się nad las', NA_POLNOC[0], NA_POLNOC[1], 49),
      zestawy: LAKA,
      zdarzenia: { smuga: { wers: 6, po: 5.5 } },                 // smuga pod „doręczane po jednym”
      dzwiek: { wiatr: 1 },
      ustaw: ustawPelnie,
      zbuduj: function (c) {
        var w = jednaSmuga(c, ZIARNA.klamra);
        w.etykiety = w.etykiety.concat([etykietaGwiazdy(c.zestaw('niebo'), 'Polaris', 'Polarna'), etykietaGwiazdy(c.zestaw('niebo'), 'Kochab', 'Kochab'),
          { cel: c.zestaw('niebo').radiant, kotwica: 'lewo', klasa: 'zar', dx: -14, tekst: 'radiant' }]);
        return w;
      }
    }
  ];
  // Kadr smoke (`tPogl`): chwila z kotwicy zdarzenia kroku (smuga w locie, nakładka z przedłużeniami, noc wybuchu).
  var POGL = { laka: ['smuga', 0.3], skad: ['wstecz', 4], ziarenko: ['smuga', 0.45], ile: ['wybuch', 7.7], klamra: ['smuga', 0.3] };
  kroki.forEach(function (k) { var p = POGL[k.klucz]; if (p) k.tPogl = L.zdarzeniaKroku(k)[p[0]] + p[1]; });

  /* =====================================================================
     Źródła (13 pozycji z sekcji „Źródła” artykułu, w tej samej kolejności)
     ===================================================================== */
  function zrodlo(opis, url) { return { opis: opis, linki: [{ tekst: url.replace(/^https:\/\//, '').split('/')[0], url: url }] }; }
  var zrodla = [
    zrodlo('International Meteor Organization, Meteor Shower Calendar 2026', 'https://www.imo.net/files/meteor-shower/cal2026.pdf'),
    zrodlo('International Meteor Organization, Meteor Shower Calendar 2027', 'https://www.imo.net/files/meteor-shower/cal2027.pdf'),
    zrodlo('IMO, słowniczek (definicja ZHR)', 'https://www.imo.net/resources/glossary/'),
    zrodlo('NASA JPL Small-Body Database, kometa 8P/Tuttle', 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=8P'),
    zrodlo('NASA JPL Horizons, położenie komety i Księżyca; odległości policzone z tych danych', 'https://ssd.jpl.nasa.gov/horizons/'),
    zrodlo('IAU Meteor Data Center, rój 015 URS; orbita strumienia: Jenniskens i in. 2016, Icarus 266, 331', 'https://ceresiaumdc.ta3.sk/downloads/lists_shw_data/streamestablisheddata.txt'),
    zrodlo('Jenniskens, Lyytinen i in. 2002, „Dust Trails of 8P/Tuttle and the Unusual Outbursts of the Ursid Shower”, Icarus 159, 197–209', 'https://doi.org/10.1006/icar.2002.6855'),
    zrodlo('Miskotte i in. 2020, „Ursids (URS#015) another outburst in 2020?”, eMeteorNews', 'https://www.emeteornews.net/2020/12/17/ursids-urs015-major-or-minor-shower-another-outburst-in-2020'),
    zrodlo('American Meteor Society, pytania i odpowiedzi o meteorach', 'https://www.amsmeteors.org/faq/'),
    zrodlo('Ryabova i Rendtel 2017, wzór na liczbę widocznych meteorów, MNRAS', 'https://arxiv.org/abs/1712.01516'),
    zrodlo('NASA, „What Is the International Space Station?”', 'https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-the-international-space-station/'),
    zrodlo('Time, „How High Do Planes Fly?”', 'https://time.com/5309905/how-high-do-planes-fly/'),
    zrodlo('NASA, Basics of Space Flight, rozdział 1', 'https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/')
  ];

  var definicja = {
    id: 'ursydy',
    tytul: 'Ursydy: pył komety, która tędy nie przechodzi',
    pochodzenie: 'Na podstawie artykułu „Ursydy: pył komety, która tędy nie przechodzi” (opowiedział Bajarz, 20 grudnia 2026). Liczby pochodzą ze źródeł wymienionych wyżej i z obliczeń, które da się powtórzyć.',
    zrodla: zrodla,
    roj: ROJ,
    dane: { niebo: 'geo/sky-data.json' },
    chwila: CHWILA,
    zestawy: zestawy,
    kroki: kroki,
    liczbyKadru: liczbyKadru,
    napisyKadru: napisyKadru,
    smugaZiarenka: smugaZiarenka
  };

  if (wNode) module.exports = definicja;
  else root.Zjawiska.rejestruj(definicja);
})(typeof self !== 'undefined' ? self : this);
