'use strict';
/* Rejestr zjawisk naukowych. Nowe zjawisko = jeden wpis tutaj + jeden plik `skrypt`
   (plik woła `Zjawiska.rejestruj(definicja)`; widok ładuje go leniwie przy pierwszym wyborze).
   Kod widoku (`zjawiska/widok.js`) nie wymaga zmian. */
(function (root) {
  var REJESTR = [
    {
      id: 'silnik-grawitacyjny',
      tytul: 'Kosmiczny silnik grawitacyjny',
      opis: 'Jak wirująca czarna dziura może oddać część energii swojego obrotu — i jak latem 2026 roku ten sam mechanizm odtworzono na laboratoryjnym stole, w pierścieniu wielkości monety.',
      skrypt: 'zjawiska/silnik-grawitacyjny.js'
    },
    {
      id: 'satelity',
      tytul: 'Rodzaje sztucznych satelitów Ziemi',
      opis: 'Dlaczego satelita to kamień, który spada i ciągle chybia — i jak wysokość orbity rozstrzyga o wszystkim: od parteru, który sam się sprząta, po półkę Clarke\'a, na której satelity stoją.',
      skrypt: 'zjawiska/satelity.js'
    },
    {
      id: 'ursydy',
      tytul: 'Ursydy: pył komety, która tędy nie przechodzi',
      opis: 'Co roku tuż przed Wigilią Ziemia wpada w pył komety, której droga wcale nie krzyżuje się z naszą.',
      skrypt: 'zjawiska/ursydy.js',
      ukryte: true            // do odsłonięcia: działa po id (#zjawisko=ursydy), bez karty na listach
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = REJESTR;
  else root.ZjawiskaRejestr = REJESTR;
})(typeof self !== 'undefined' ? self : this);
