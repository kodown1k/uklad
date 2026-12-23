'use strict';
/* Lektor filmu sceny („Ursydy: lot”): cienka warstwa nad odtwarzaczem geologia/lektor.js — dane nagrań w jednym
   terminie i kotwice głosu względem zegara filmu. Dual-export: node (testy) i przeglądarka (window.LektorFilmu).
   Bez DOM (poza domyślnym loaderem skryptu) i bez THREE.

     LektorFilmu.trzebaKotwicy(ctxChwili, ctxTeraz) → true, gdy |różnica| > 0,1 s albo ctxChwili === null.
     LektorFilmu.dane({ baza, wersy, limitMs, zaladuj?, pobierz?, GeologiaLektor? }) → Promise<{ baza, czasyJson,
       czasy } | null>; nigdy się nie odrzuca; brak = null i jedno console.warn('film: lektor niedostępny (…)').
       czasy = { [id]: czas_s } tylko aktualnych nagrań.
     LektorFilmu.utworz({ ctx, wyjscie, dane, GeologiaLektor?, ZjawiskaLogika? }) → { przygotuj(ids), klatka(t, wersy),
       kotwicz(t), pauza(wl), cisza(wl), stan() → { stan, grajace, roznica, kotwice, poziom }, zwolnij() };
       t = chwila filmu [s], wersy = [{ id, start, koniec }] w czasie filmu. */
(function (root) {
  var SKRYPT = 'geologia/lektor.js';
  var LIMIT_MS = 4000;
  var UDZIAL_PIERWSZEJ = 0.625;   // pierwsza próba czasy.json: 5/8 czasu, który został (ponowienie: reszta)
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

  function dane(o) {
    var etap = SKRYPT;
    return new Promise(function (ok, zle) {
      var limit = o.limitMs > 0 ? o.limitMs : LIMIT_MS, termin = Date.now() + limit;
      var zegar = setTimeout(function () { zle(new Error(etap + ': brak odpowiedzi')); }, limit);
      var gotowy = function () {
        var g = o.GeologiaLektor || root.GeologiaLektor;
        return g && g.pobierzCzasy && g.aktualne ? g : null;
      };
      Promise.resolve().then(function () {
        return gotowy() ? null : (o.zaladuj || znacznik)(SKRYPT);
      }).then(function () {
        var G = gotowy();
        if (!G) throw new Error(SKRYPT + ' nie wystawił GeologiaLektor');
        etap = 'czasy.json';
        var zostalo = termin - Date.now();
        if (!(zostalo > 1)) throw new Error('czasy.json: brak czasu po wczytaniu odtwarzacza');
        return G.pobierzCzasy({
          adres: o.baza + 'czasy.json', fetch: o.pobierz,
          limit_ms: zostalo * UDZIAL_PIERWSZEJ, limitPonowienia_ms: zostalo * (1 - UDZIAL_PIERWSZEJ)
        }).then(function (cz) { return { baza: o.baza, czasyJson: cz, czasy: G.aktualne(o.wersy, cz) }; });
      }).then(
        function (w) { clearTimeout(zegar); ok(w); },
        function (e) { clearTimeout(zegar); zle(e); }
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
