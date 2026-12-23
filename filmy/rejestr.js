'use strict';
/* Rejestr filmów — jedyne miejsce, w którym dopisuje się film sceny, i jedyne źródło warunku startu z adresu. Film sceny
   startuje z `?<zapytanie>` albo aliasu (`zAdresu`; solar.js i licznik.js), film zjawiska z hasha
   (ZjawiskaLogika.budujHashFilmu); zjawisk tu się nie wpisuje, lista karty „Filmy” bierze je z zjawiska/rejestr.js.
   Wpis `ukryte: true` startuje z adresu, ale nie ma go na liście. Dual-export: testowany w node
   (test/filmy-rejestr.test.js, w tym zgodność z filmy/index.html i solar.js), w przeglądarce rysuje listę karty. */
(function (root) {
  var FILMY = [
    { id: 'voyager', tytul: 'Voyager 1 na granicy jednego dnia świetlnego', zapytanie: 'film', aliasy: ['kino'] },
    { id: 'mrugniecie', tytul: 'Mrugnięcie — V-G-R z Ziemi do Voyagera 1', zapytanie: 'mrugniecie' }
  ];

  function wymagaj(wpis, pola, co) {
    pola.forEach(function (p) { if (!wpis || !wpis[p]) throw new Error('rejestr filmów: ' + co + ' bez pola „' + p + '”' + (wpis && wpis.id ? ' (id: ' + wpis.id + ')' : '')); });
  }
  function widoczne(filmy) { return filmy.filter(function (f) { return !f.ukryte; }); }

  // → wpis filmu, który startuje z tego adresu, albo null. `zjawisko=` i `geologia=` to haki smoke filmów tamtych widoków.
  function zAdresu(search, filmy) {
    if (/[?&](zjawisko|geologia)=/.test(search)) return null;
    return (filmy || FILMY).find(function (f) {
      // wpis bez `zapytanie` nie startuje (nie rzucamy: solar.js woła to przy wczytaniu); błąd zgłasza `pozycje`
      return !!f.zapytanie && [f.zapytanie].concat(f.aliasy || []).some(function (n) { return new RegExp('[?&]' + n + '\\b').test(search); });
    }) || null;
  }

  // → [{ rodzaj: 'scena' | 'zjawisko', id, tytul, href }]; brak pola we wpisie = wyjątek (nie zgadujemy etykiety)
  function pozycje(filmy, rejestrZjawisk, logika) {
    filmy.forEach(function (f, i) { wymagaj(f, ['id', 'tytul', 'zapytanie'], 'film sceny ' + i); });   // także ukryte
    return widoczne(filmy).map(function (f) {
      return { rodzaj: 'scena', id: f.id, tytul: f.tytul, href: '?' + f.zapytanie };
    }).concat(logika.widoczneZjawiska(rejestrZjawisk).map(function (z, i) {
      wymagaj(z, ['id', 'tytul'], 'zjawisko ' + i);
      return { rodzaj: 'zjawisko', id: z.id, tytul: z.tytul, href: logika.budujHashFilmu(z.id) };
    }));
  }

  function rysuj(doc, ul, lista) {
    lista.forEach(function (p) {
      var li = doc.createElement('li'), a = doc.createElement('a');
      a.href = p.href; a.textContent = p.tytul; a.title = p.tytul;
      li.appendChild(a); ul.appendChild(li);
    });
  }

  var api = { FILMY: FILMY, widoczne: widoczne, zAdresu: zAdresu, pozycje: pozycje, rysuj: rysuj };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.FilmyRejestr = api;
  // lista dopiero po wczytaniu strony: rejestr stoi przed solar.js, a ZjawiskaRejestr i ZjawiskaLogika ładują się po nim
  if (root.document) root.document.addEventListener('DOMContentLoaded', function () {
    var ul = root.document.getElementById('filmyLista');
    if (ul) rysuj(root.document, ul, pozycje(FILMY, root.ZjawiskaRejestr, root.ZjawiskaLogika));
  });
})(typeof self !== 'undefined' ? self : this);
