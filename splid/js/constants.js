/* SPLID – konstanter: bræt, fraktioner, kort og ikoner */
(function () {
  'use strict';
  const S = (globalThis.SPLID = globalThis.SPLID || {});

  // ---------- Bræt: 13 felter forbundet af stier ----------
  // Rækkefølge med uret fra nordvest: Gul, Blå, Grøn, Rød
  S.FACTIONS = ['Y', 'B', 'G', 'R'];
  const NEXT = { Y: 'B', B: 'G', G: 'R', R: 'Y' };
  const OPP = { Y: 'G', B: 'R', G: 'Y', R: 'B' };
  const T = { krone: 'Kronen', citadel: 'Citadel', hjem: 'Hjem', grænse: 'Grænse' };
  S.CROWN_PTS = 4; S.CROWN_CAP = 6;
  S.CITADEL_POINTS = 3; S.CITADEL_CAP = 4;
  S.HOME_PTS = 1; S.HOME_CAP = 3;
  S.BORDER_POINTS = 2; S.BORDER_CAP = 3;
  S.FIELDS = [
    { n: 'Kronen', sym: '*', pts: S.CROWN_PTS, cap: S.CROWN_CAP, type: 'krone', x: 300, y: 300 },
    { n: 'Citadel NV', sym: NEXT.Y, pts: S.CITADEL_POINTS, cap: S.CITADEL_CAP, type: 'citadel', home: 'Y', x: 185, y: 185 },
    { n: 'Citadel NØ', sym: NEXT.B, pts: S.CITADEL_POINTS, cap: S.CITADEL_CAP, type: 'citadel', home: 'B', x: 415, y: 185 },
    { n: 'Citadel SØ', sym: NEXT.G, pts: S.CITADEL_POINTS, cap: S.CITADEL_CAP, type: 'citadel', home: 'G', x: 415, y: 415 },
    { n: 'Citadel SV', sym: NEXT.R, pts: S.CITADEL_POINTS, cap: S.CITADEL_CAP, type: 'citadel', home: 'R', x: 185, y: 415 },
    { n: 'Hjem Gul', sym: 'Y', pts: S.HOME_PTS, cap: S.HOME_CAP, type: 'hjem', home: 'Y', x: 62, y: 62 },
    { n: 'Hjem Blå', sym: 'B', pts: S.HOME_PTS, cap: S.HOME_CAP, type: 'hjem', home: 'B', x: 538, y: 62 },
    { n: 'Hjem Grøn', sym: 'G', pts: S.HOME_PTS, cap: S.HOME_CAP, type: 'hjem', home: 'G', x: 538, y: 538 },
    { n: 'Hjem Rød', sym: 'R', pts: S.HOME_PTS, cap: S.HOME_CAP, type: 'hjem', home: 'R', x: 62, y: 538 },
    { n: 'Grænse N', sym: OPP.Y, pts: S.BORDER_POINTS, cap: S.BORDER_CAP, type: 'grænse', x: 300, y: 62 },
    { n: 'Grænse Ø', sym: OPP.B, pts: S.BORDER_POINTS, cap: S.BORDER_CAP, type: 'grænse', x: 538, y: 300 },
    { n: 'Grænse S', sym: OPP.G, pts: S.BORDER_POINTS, cap: S.BORDER_CAP, type: 'grænse', x: 300, y: 538 },
    { n: 'Grænse V', sym: OPP.R, pts: S.BORDER_POINTS, cap: S.BORDER_CAP, type: 'grænse', x: 62, y: 300 },
  ];
  S.EDGES = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 9], [0, 10], [0, 11], [0, 12],
    [5, 1], [5, 9], [9, 2],
    [6, 2], [6, 10], [10, 3],
    [7, 3], [7, 11], [11, 4],
    [8, 4], [8, 12], [12, 1],
  ];
  S.NF = S.FIELDS.length;
  S.NB = S.FIELDS.map(() => []);
  for (const [a, b] of S.EDGES) { S.NB[a].push(b); S.NB[b].push(a); }
  S.HOME = { Y: 5, B: 6, G: 7, R: 8 };
  S.OWNCIT = { Y: 1, B: 2, G: 3, R: 4 };
  S.cellName = (i) => S.FIELDS[i].n;
  S.cellKind = (i) => S.FIELDS[i].type;
  void T;

  S.FINFO = {
    Y: { name: 'Gul', adj: 'gul', color: '#D59A1E', dark: '#8A6500' },
    B: { name: 'Blå', adj: 'blå', color: '#2C64A8', dark: '#1A447A' },
    G: { name: 'Grøn', adj: 'grøn', color: '#2F7F5E', dark: '#1F5F3B' },
    R: { name: 'Rød', adj: 'rød', color: '#B5372B', dark: '#8C241F' },
  };

  S.TYPES = { ATK: 'Angreb', FORT: 'Befæst', MAN: 'Manøvre', ALLY: 'Alliancestød' };
  // Kort pr. fraktion: 2 angreb, 3 befæst, 2 manøvre, 1 alliancestød
  S.DECK_MIX = { ATK: 2, FORT: 3, MAN: 2, ALLY: 1 };
  S.DECK = [];
  for (const f of S.FACTIONS) {
    for (const t of Object.keys(S.DECK_MIX)) for (let k = 0; k < S.DECK_MIX[t]; k++) S.DECK.push({ sym: f, type: t });
  }
  S.HAND = 8;

  S.PIECES = 8;
  S.MARKERS = 20;
  S.ROUNDS = 4;
  S.CROWN_BONUS = 0; // Kronen giver kun første tur i næste runde
  S.LAST_ROUND_MULT = 2;
  S.roundMult = (round) => (round === S.ROUNDS ? S.LAST_ROUND_MULT : 1);

  // ---------- SVG ----------
  const ICON = {
    ATK: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/><path d="M3 19l2 2"/>',
    FORT: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 7v10"/><path d="M8 11h8"/>',
    MAN: '<path d="M7 4L3 8l4 4"/><path d="M3 8h18"/><path d="M17 12l4 4-4 4"/><path d="M21 16H3"/>',
    ALLY: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
    BH: '<path d="M12 2.7l5.7 5.7a8 8 0 1 1-11.3 0z"/>',
    POOL: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    LINK: '<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><path d="M8 12h8"/>',
  };
  S.icon = (k, size, color, sw) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color || 'currentColor'}" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

  S.sym = (f, size, color) => {
    let s;
    if (f === 'Y') s = `<polygon points="12,3 22,20 2,20" fill="${color}"/>`;
    else if (f === 'B') s = `<circle cx="12" cy="12" r="9.5" fill="${color}"/>`;
    else if (f === 'R') s = `<rect x="3" y="3" width="18" height="18" fill="${color}"/>`;
    else s = `<path d="M4.5 4.5L19.5 19.5M19.5 4.5L4.5 19.5" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
  };

  S.cardText = (card) => {
    const a = S.FINFO[card.sym].name;
    switch (card.type) {
      case 'ATK': return `Vælg et felt med symbolet ${a} (Kronen tæller altid), hvor en anden spiller har brikker, og hvor du har en brik eller står ved siden af. Fjern 1 af hans brikker (han får 1 blodhævn), og du får 1 point. Står du ikke selv i feltet, rykker en brik ind fra nabofeltet. Intet mål: Befæst.`;
      case 'FORT': return `Placer 1 brik fra din pulje i et ledigt felt med symbolet ${a} (Kronen tæller altid), hvor du har en brik eller står ved siden af. Er din pulje tom: flyt 1 brik et felt.`;
      case 'MAN': return `Flyt op til 2 af dine brikker fra ét felt til et nabofelt med plads. Feltet, du flytter fra eller til, skal have symbolet ${a} (Kronen tæller altid).`;
      default: return `Indgå alliance med ${a} (har du selv kortets symbol: valgfri modstander), eller forråd din allierede: fjern 1 af hans brikker, få 1 point og afslut alliancen.`;
    }
  };
})();
