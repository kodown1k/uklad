'use strict';
/* Rejestr kontrolek paska „Na widoku” — jedyne miejsce, w którym dopisuje się pigułkę. Kontekst mówi, na co patrzy widz;
   pasek pokazuje kontrolki bieżącego kontekstu. Stan pigułki leży tam, gdzie stan przełącznika panelu (`geoShow` w
   solar.js, klucz w polu `stan`), tu nie ma jego kopii. Czysta logika, dual-export (test/kontrolki.test.js); próbkę
   sceny zbiera i pasek rysuje solar.js. */
(function (root) {
  // Odległości kamery od środka Ziemi w promieniach rysowanej Ziemi. 9 = granica pasma, od której solar.js pokazuje nazwy
  // miast i rzek (`band` w updateEduLabels). Zapas 15% przy wyjściu: kamera drgająca na progu nie miga paskiem.
  var ZIEMIA_WEJSCIE = 9, ZAPAS = 1.15;

  var KONTEKSTY = {
    'ziemia-blisko': { nazwa: 'Mapa Ziemi', cel: 'earth', wejscie: ZIEMIA_WEJSCIE, wyjscie: ZIEMIA_WEJSCIE * ZAPAS }
  };

  // `stan` = klucz w geoShow; `ikona` = ścieżka SVG 16×16 (sam obrys)
  var KONTROLKI = [
    { id: 'miasta', etykieta: 'Miasta', kontekst: 'ziemia-blisko', stan: 'cityL', kolor: '#ffe9a8',
      ikona: 'M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z' },
    { id: 'rzeki', etykieta: 'Rzeki i jeziora', kontekst: 'ziemia-blisko', stan: 'waterL', kolor: '#9fd6ff',
      ikona: 'M3 2c6 2-1 5 4 7s2 4 6 5' },
    { id: 'gory', etykieta: 'Góry', kontekst: 'ziemia-blisko', stan: 'mtnL', kolor: '#ffc48a',
      ikona: 'M1.5 13L6.5 4l3 5 1.5-2 3.5 6z' }
  ];

  // probka = { odlegloscZiemi, cel: id ciała | 'moon' | null, skala: 'uklad' | inna, lot, film, zakladka: id | null };
  // poprzedni = wynik poprzedniego wywołania. „Blisko” nie wystarcza: przy focusie na Księżycu Ziemia też jest blisko.
  function kontekst(probka, poprzedni) {
    if (probka.skala !== 'uklad' || probka.lot || probka.film || probka.zakladka) return null;
    for (var id in KONTEKSTY) {
      var k = KONTEKSTY[id], prog = id === poprzedni ? k.wyjscie : k.wejscie;
      if (probka.cel === k.cel && probka.odlegloscZiemi <= prog) return id;
    }
    return null;
  }

  // Sprawdza cały rejestr, nie tylko wpisy tego kontekstu: wadliwy wpis zatrzymuje każdy kontekst, nie tylko swój.
  function widoczne(kontrolki, idKontekstu) {
    kontrolki.forEach(function (k, i) {
      ['id', 'etykieta'].forEach(function (p) { if (!k[p]) throw new Error('rejestr kontrolek: kontrolka ' + i + ' bez pola „' + p + '”'); });
      if (!Object.prototype.hasOwnProperty.call(KONTEKSTY, k.kontekst)) throw new Error('rejestr kontrolek: kontrolka „' + k.id + '” ma nieznany kontekst „' + k.kontekst + '”');
    });
    return kontrolki.filter(function (k) { return k.kontekst === idKontekstu; });
  }

  var api = { KONTEKSTY: KONTEKSTY, KONTROLKI: KONTROLKI, kontekst: kontekst, widoczne: widoczne };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kontrolki = api;
})(typeof self !== 'undefined' ? self : this);
