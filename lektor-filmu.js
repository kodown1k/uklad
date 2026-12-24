'use strict';
/* Lektor filmu sceny („Ursydy: lot”): cienka warstwa nad odtwarzaczem geologia/lektor.js — dane nagrań w jednym
   terminie i kotwice głosu względem zegara filmu. Dual-export: node (testy) i przeglądarka (window.LektorFilmu).
   Bez DOM (poza domyślnym loaderem skryptu) i bez THREE.

     LektorFilmu.trzebaKotwicy(ctxChwili, ctxTeraz) → true, gdy |różnica| > 0,1 s albo ctxChwili === null.
     LektorFilmu.dane({ baza, wersy, limitMs, zaladuj?, pobierz?, GeologiaLektor? }) → Promise<{ baza, czasyJson,
       czasy } | null>; nigdy się nie odrzuca; brak (także zero aktualnych nagrań) = null i jedno
       console.warn('film: lektor niedostępny (…)'). czasy = { [id]: czas_s } tylko aktualnych nagrań; część
       nieaktualnych = jedno ostrzeżenie z ich liczbą. limitMs liczy tylko czas wolnego wątku: blokada go nie zjada.
     LektorFilmu.utworz({ ctx, wyjscie, dane, GeologiaLektor?, ZjawiskaLogika? }) → { przygotuj(ids), klatka(t, wersy),
       kotwicz(t), pauza(wl), cisza(wl), stan() → { stan, grajace, roznica, kotwice, poziom }, zwolnij() };
       t = chwila filmu [s], wersy = [{ id, start, koniec }] w czasie filmu. */
(function (root) {
  var SKRYPT = 'geologia/lektor.js';
  var LIMIT_MS = 4000;
  var UDZIAL_PIERWSZEJ = 0.625;   // pierwsza próba czasy.json: 5/8 czasu, który został (ponowienie: reszta)
  var TAKT_MS = 20;               // co tyle sprawdzamy, ile limitu zostało
  var BEZ_LIMITU_MS = 3600000;
  var LASKI = 3;                  // tyle blokad pod koniec limitu może go przedłużyć (wątek zajęty bez przerwy też ma koniec)
  var PROG = 0.1;                 // [s] rozjazd głosu i filmu, od którego stawiamy nową kotwicę

  function trzebaKotwicy(ctxChwili, ctxTeraz) {
    return ctxChwili === null || Math.abs(ctxChwili - ctxTeraz) > PROG;
  }

  // domyślny loader: znacznik <script> (albo ten, który wstawiła już Geologia / widok zjawisk)
  function znacznik(src) {
    return new Promise(function (ok, zle) {
      var s = root.document.querySelector('script[src="' + src + '"]'), nowy = !s;
      if (nowy) { s = root.document.createElement('script'); s.src = src; }
      s.addEventListener('load', function () { ok(); });
      s.addEventListener('error', function () {
        if (nowy) s.remove();      // martwy znacznik zatrzymałby następną próbę do limitu czasu
        zle(new Error('nie udało się wczytać ' + src));
      });
      if (nowy) root.document.head.appendChild(s);
    });
  }

  // Znacznik, który po terminie nadal nie wystawił odtwarzacza, mógł paść, zanim zaczęliśmy słuchać: jego zdarzenie już
  // nie nadejdzie. Usunięty z DOM pozwala następnej próbie wstawić nowy (pobieranie w toku i tak się dokończy).
  function usunMartwy(src) {
    var s = root.document && root.document.querySelector('script[src="' + src + '"]');
    if (s) s.remove();
  }

  // Tylko nagrania zgodne z tekstem i głosem; wers z wpisem, ale bez zgodnego nagrania, idzie w tempie tekstu.
  function wybierz(G, wersy, cz) {
    var czasy = G.aktualne(wersy, cz), ile = Object.keys(czasy).length;
    var stare = (wersy || []).filter(function (w) { return !!cz.wersy[w.id] && !(w.id in czasy); }).length;
    if (!ile) throw new Error('czasy.json: ' + (stare ? 'wszystkie nagrania nieaktualne (' + stare + ')' : 'brak nagrań tego filmu'));
    if (stare) console.warn('film: lektor — nieaktualne nagrania ' + stare + ' wersów (idą w tempie tekstu, bez głosu)');
    return czasy;
  }

  // Limit liczący czas, w którym strona mogła obsłużyć odpowiedź. Budowa sceny blokuje wątek na sekundy, a zwykły
  // setTimeout stałby wtedy w kolejce przed odpowiedzią, która dawno przyszła. Dlatego odliczamy taktami: takt dłuższy
  // niż `maks` to blokada i liczy się jak `maks`, a po niej zostaje jeszcze co najmniej `maks` na zaległe zdarzenia.
  // `maks` jest wspólne dla całości i dla pierwszej próby: liczone z limitu każdej z nich dawałoby obu tyle samo długich
  // taktów, więc przy dławionych zegarach (karta w tle) kończyłyby się razem i ponowienie nigdy by nie ruszyło.
  function dlugiTakt(limit) { return Math.max(2 * TAKT_MS, limit / 16); }
  function budzet(limit, maks, minal) {
    var zostalo = limit, laski = LASKI, od = Date.now(), zegar = 0;
    function takt() {
      var teraz = Date.now(), d = Math.max(0, teraz - od);
      od = teraz;
      zostalo -= Math.min(d, maks);
      if (d > maks && zostalo < maks && laski > 0) { laski--; zostalo = maks; }
      if (zostalo <= 0) minal(); else nastepny();
    }
    function nastepny() { zegar = setTimeout(takt, Math.min(TAKT_MS, zostalo)); }
    nastepny();
    return { maks: maks, zostalo: function () { return Math.max(0, zostalo); }, koniec: function () { clearTimeout(zegar); } };
  }

  // fetch dla GeologiaLektor.pobierzCzasy: ono pilnuje kolejności prób, a czas pierwszej (razem z odczytem treści) liczy
  // nasz budżet; ponowienie kończy budżet całości (`przerwij`). → { fetch, przerwij }
  function pobieranie(pobierz, calosc) {
    var pierwsza = true, zamkniete = false, przerwij = function () {};
    return {
      przerwij: function () { zamkniete = true; przerwij(); },
      fetch: function (adres, op) {
        if (zamkniete) return Promise.reject(new Error('brak odpowiedzi'));   // po terminie całości bez ponowienia
        var ac = typeof AbortController === 'function' ? new AbortController() : null, b = null, stop;
        var termin = new Promise(function (_, zle) {
          stop = function () { if (b) b.koniec(); zle(new Error('brak odpowiedzi')); if (ac) ac.abort(); };
        });
        termin.then(null, function () { /* obsługuje wyścig; tu tylko bez nieobsłużonego odrzucenia */ });
        przerwij = stop;
        if (pierwsza) b = budzet(calosc.zostalo() * UDZIAL_PIERWSZEJ, calosc.maks, stop);
        pierwsza = false;
        var wyscig = function (p) { return Promise.race([p, termin]); };
        var gotowe = function () { if (b) b.koniec(); };
        var opcje = { credentials: op.credentials, cache: op.cache, signal: ac ? ac.signal : undefined };
        return wyscig(Promise.resolve().then(function () { return pobierz(adres, opcje); })).then(function (r) {
          return { ok: r.ok, status: r.status, json: function () {
            return wyscig(r.json()).then(function (j) { gotowe(); return j; }, function (e) { gotowe(); throw e; });
          } };
        }).then(function (r) { if (!r.ok) gotowe(); return r; }, function (e) { gotowe(); throw e; });
      }
    };
  }

  function dane(o) {
    var etap = SKRYPT;
    return new Promise(function (ok, zle) {
      var limit = o.limitMs > 0 ? o.limitMs : LIMIT_MS, pobierane = null;
      var poTerminie = false;
      var zegar = budzet(limit, dlugiTakt(limit), function () {
        poTerminie = true;
        if (pobierane) pobierane.przerwij();
        if (!o.zaladuj && !gotowy()) usunMartwy(SKRYPT);
        zle(new Error(etap + ': brak odpowiedzi'));
      });
      var gotowy = function () {
        var g = o.GeologiaLektor || root.GeologiaLektor;
        return g && g.pobierzCzasy && g.aktualne ? g : null;
      };
      Promise.resolve().then(function () {
        return gotowy() ? null : (o.zaladuj || znacznik)(SKRYPT);
      }).then(function () {
        if (poTerminie) return null;
        var G = gotowy();
        if (!G) throw new Error(SKRYPT + ' nie wystawił GeologiaLektor');
        etap = 'czasy.json';
        pobierane = pobieranie(o.pobierz || function (u, op) { return root.fetch(u, op); }, zegar);
        return G.pobierzCzasy({
          adres: o.baza + 'czasy.json', fetch: pobierane.fetch,
          limit_ms: BEZ_LIMITU_MS, limitPonowienia_ms: BEZ_LIMITU_MS     // jego zegar jest ścienny; próby kończy nasz budżet
        }).then(function (cz) { return poTerminie ? null : { baza: o.baza, czasyJson: cz, czasy: wybierz(G, o.wersy, cz) }; });
      }).then(
        function (w) { zegar.koniec(); ok(w); },
        function (e) { zegar.koniec(); zle(e); }
      );
    }).then(null, function (e) {
      console.warn('film: lektor niedostępny (' + (e && e.powod ? e.powod + ': ' : '') + (e && e.message || e) + ')');
      return null;
    });
  }

  function utworz(o) {
    var ctx = o.ctx, wyjscie = o.wyjscie, d = o.dane;
    var G = o.GeologiaLektor || root.GeologiaLektor;
    var Z = o.ZjawiskaLogika || root.ZjawiskaLogika;
    var odtw = G.utworz(Z.adresyNagran(d.baza, d.czasyJson), d.czasyJson, ctx, { wyjscie: wyjscie });
    var kotwice = 0, wymus = true, pauzowany = false, roznica = null, analiza = null, zwolniony = false;

    // odtwarzacz zna cały czasy.json — nieaktualnego nagrania nie wolno mu podać
    function aktualny(id) { return d.czasy[id] > 0; }
    function gra() { return !pauzowany && !!ctx && ctx.state === 'running'; }
    // odtwarzacz wiąże kotwicę z currentTime + WYPRZEDZENIE, zegar filmu z currentTime — stąd + WYPRZEDZENIE
    function zakotwicz(t) {
      wymus = false;
      kotwice++;
      odtw.kotwicz(t + G.WYPRZEDZENIE);
    }
    // RMS na wyjściu głosu (jak poziomLektora w zjawiska/dzwiek.js); analizator podpinany przy pierwszym odczycie
    function poziom() {
      if (zwolniony || !ctx || !ctx.createAnalyser || !wyjscie) return null;
      if (!analiza) {
        var a = ctx.createAnalyser();
        wyjscie.connect(a);
        analiza = { a: a, buf: new Float32Array(a.fftSize) };
      }
      var s = 0;
      analiza.a.getFloatTimeDomainData(analiza.buf);
      for (var i = 0; i < analiza.buf.length; i++) s += analiza.buf[i] * analiza.buf[i];
      return Math.sqrt(s / analiza.buf.length);
    }

    return {
      przygotuj: function (ids) {
        return zwolniony ? Promise.resolve([]) : odtw.przygotuj((ids || []).filter(aktualny));
      },
      klatka: function (t, wersy) {
        if (zwolniony) return;
        if (!gra()) { wymus = true; roznica = null; return; }
        if (wymus || trzebaKotwicy(odtw.ctxChwili(t), ctx.currentTime)) zakotwicz(t);
        odtw.planuj((wersy || []).filter(function (w) { return aktualny(w.id); }), 1);
        var c = odtw.ctxChwili(t);
        roznica = c === null ? null : c - ctx.currentTime;
      },
      kotwicz: function (t) {
        if (zwolniony) return;
        roznica = null;
        if (gra()) zakotwicz(t);
        else { wymus = true; odtw.zatrzymaj(); }   // kotwicę postawi pierwsza klatka, w której dźwięk gra
      },
      pauza: function (wl) {
        if (zwolniony) return;
        pauzowany = !!wl;
        wymus = true;
        roznica = null;
        var p = pauzowany ? odtw.pauza() : odtw.wznow();
        if (p && p.then) p.then(null, function () { /* kontekst zamknięty — nie ma czego wznawiać */ });
      },
      cisza: function (wl) { if (!zwolniony) odtw.cisza(wl); },
      stan: function () {
        if (zwolniony) return { stan: 'brak', grajace: 0, roznica: null, kotwice: kotwice, poziom: null };
        return { stan: odtw.stan(), grajace: odtw.grajace(), roznica: roznica, kotwice: kotwice, poziom: poziom() };
      },
      zwolnij: function () {
        if (zwolniony) return;
        zwolniony = true;
        if (analiza) { try { wyjscie.disconnect(analiza.a); } catch (_) { /* już odpięty */ } }
        odtw.zwolnij();
      }
    };
  }

  var api = { trzebaKotwicy: trzebaKotwicy, dane: dane, utworz: utworz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LektorFilmu = api;
})(typeof window !== 'undefined' ? window : globalThis);
