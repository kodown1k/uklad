'use strict';
/* Rejestr filmów dla karty „Filmy” w widoku Układu — jedyne miejsce, w którym dopisuje się film sceny. Film sceny startuje
   z adresu (`?<zapytanie>`, warunki startu w solar.js), film zjawiska z hasha (ZjawiskaLogika.budujHashFilmu); zjawisk tu
   się nie wpisuje, lista bierze je z zjawiska/rejestr.js. Dual-export: `pozycje` testowana w node
   (test/filmy-rejestr.test.js, w tym zgodność z filmy/index.html i solar.js), w przeglądarce rysuje listę karty. */
(function (root) {
  var FILMY = [
    { id: 'voyager', tytul: 'Voyager 1 na granicy jednego dnia świetlnego', zapytanie: 'film' },
    { id: 'mrugniecie', tytul: 'Mrugnięcie — V-G-R z Ziemi do Voyagera 1', zapytanie: 'mrugniecie' }
  ];

  function wymagaj(wpis, pola, co) {
    pola.forEach(function (p) { if (!wpis || !wpis[p]) throw new Error('rejestr filmów: ' + co + ' bez pola „' + p + '”'); });
  }
  // → [{ rodzaj: 'scena' | 'zjawisko', id, tytul, href }]; brak pola we wpisie = wyjątek (nie zgadujemy etykiety)
  function pozycje(filmy, rejestrZjawisk, logika) {
    return filmy.map(function (f, i) {
      wymagaj(f, ['id', 'tytul', 'zapytanie'], 'film sceny ' + i);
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

  var api = { FILMY: FILMY, pozycje: pozycje, rysuj: rysuj };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.FilmyRejestr = api;
  var ul = root.document && root.document.getElementById('filmyLista');
  if (ul) rysuj(root.document, ul, pozycje(FILMY, root.ZjawiskaRejestr, root.ZjawiskaLogika));
})(typeof self !== 'undefined' ? self : this);
