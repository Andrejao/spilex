/* SPLID – konstanter: bræt, fraktioner, kort og ikoner */
(function () {
  'use strict';
  const S = (globalThis.SPLID = globalThis.SPLID || {});

  S.FACTIONS = ['Y', 'B', 'R', 'G'];
  S.FINFO = {
    Y: { name: 'Gul', adj: 'gul', color: '#D29A00', dark: '#8A6500' },
    B: { name: 'Blå', adj: 'blå', color: '#2563B0', dark: '#1A447A' },
    R: { name: 'Rød', adj: 'rød', color: '#C8352E', dark: '#8C241F' },
    G: { name: 'Grøn', adj: 'grøn', color: '#2E8B57', dark: '#1F5F3B' },
  };
  // Startfelter: hjørne og citadel diagonalt ved siden af
  S.START = { Y: [0, 5], B: [3, 6], R: [12, 9], G: [15, 10] };

  S.CORNERS = new Set([0, 3, 12, 15]);
  S.CITADELS = new Set([5, 6, 9, 10]);
  S.NB = [];
  for (let i = 0; i < 16; i++) {
    const r = i >> 2, c = i & 3, n = [];
    if (r > 0) n.push(i - 4);
    if (r < 3) n.push(i + 4);
    if (c > 0) n.push(i - 1);
    if (c < 3) n.push(i + 1);
    S.NB.push(n);
  }
  S.cellName = (i) => 'ABCD'[i >> 2] + ((i & 3) + 1);
  S.cellKind = (i) => (S.CITADELS.has(i) ? 'citadel' : S.CORNERS.has(i) ? 'bastion' : 'grænse');

  S.TYPES = { ATK: 'Angreb', FORT: 'Befæst', MAN: 'Manøvre', ALLY: 'Alliancestød' };
  S.DECK = [];
  for (const f of S.FACTIONS) {
    for (const t of ['ATK', 'ATK', 'ATK', 'FORT', 'FORT', 'MAN', 'MAN', 'ALLY']) {
      S.DECK.push({ sym: f, type: t });
    }
  }

  S.PIECES = 6;
  S.MARKERS = 20;
  S.ROUNDS = 4;
  S.TRACK = 52; // pointspor 0–51
  S.CITADEL_POINTS = 3;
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
    const a = S.FINFO[card.sym].adj;
    switch (card.type) {
      case 'ATK': return `Angrib et felt, som en anden spiller kontrollerer, ved siden af din brik eller en ${a} brik. Fjern 1 brik. Blev feltet tomt: placer din brik. Intet mål: Befæst.`;
      case 'FORT': return `Placer 1 brik fra din pulje på dit eget enkeltfelt (fort) eller på et tomt felt ved siden af din brik eller en ${a} brik.`;
      case 'MAN': return `Flyt 1 enkeltbrik (din eller ${a}) til et tomt nabofelt, eller byt 2 enkeltbrikker på nabofelter (mindst én din eller ${a}).`;
      default: return `Indgå alliance med ${S.FINFO[card.sym].name} (eget symbol eller ubrugt fraktion: valgfri modstander), eller begå forræderi mod din allierede.`;
    }
  };
})();
