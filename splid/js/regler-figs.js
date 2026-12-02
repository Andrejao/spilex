/* SPLID – illustrationer og eksempler til regelsiden.
   Alt er tegnet med spillets egen tegnekode (view.js), og alle eksempler
   er regnet ud af spillets egen regelmotor (engine.js). Eksemplerne kan
   derfor ikke vise noget, som spillet ikke selv vil gøre. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const V = S.View;
  const FI = S.FI;
  const N = (f) => S.FINFO[f].name;
  const col = (f) => S.FINFO[f].color;

  // ---------- hjælpere ----------
  // Bygger en spilsituation. b: {felt: {fraktion: antal}}. Pulje og markører regnes ud.
  function scene(b, o) {
    o = o || {};
    const g = new S.Game(S.FACTIONS, [{}, {}, {}, {}], { rng: () => 0.5 });
    g.board.fill(0);
    for (const [c, m] of Object.entries(b || {})) for (const [f, n] of Object.entries(m)) g.board[Number(c) * 4 + FI[f]] = n;
    let markers = 0;
    for (const f of S.FACTIONS) {
      const p = g.P[f];
      p.pool = (o.pool && o.pool[f] != null) ? o.pool[f] : S.PIECES - g.onBoard(f);
      p.markers = (o.markers && o.markers[f]) || 0;
      p.score = (o.score && o.score[f]) || 0;
      p.ally = null;
      markers += p.markers;
    }
    g.supply = S.MARKERS - markers;
    for (const [a, c] of (o.ally || [])) { g.P[a].ally = c; g.P[c].ally = a; }
    return g;
  }
  // Finder en lovlig mulighed med motoren. Findes den ikke, er eksemplet forkert.
  function pick(g, f, card, pred) {
    const { opts } = S.getOptions(g, f, card);
    const o = opts.find(pred);
    if (!o) throw new Error('Eksempel ugyldigt: ' + S.cardLabel(card));
    return o;
  }
  function after(g, f, o) { const a = g.clone(); S.apply(a, f, o); return a; }

  const chip = (f, text) => `<span class="chip" style="--c:${col(f)}">${S.sym(f, 13, col(f))}<span>${text}</span></span>`;
  const pill = (icon, text, color) => `<span class="chip plain">${icon ? S.icon(icon, 15, color || '#1A1A1A') : ''}<span>${text}</span></span>`;
  const card = (c, extra) => V.cardHTML(c, 'disabled tabindex="-1"', ' fig-card' + (extra || ''));
  const board = (g, o) => `<div class="fb">${V.boardSVG(g, o)}</div>`;
  const step = (n, html, cap) => `<div class="fs">${n ? `<div class="fs-n">${n}</div>` : ''}${html}${cap ? `<p class="fs-cap">${cap}</p>` : ''}</div>`;
  const row = (steps, arrows) => `<div class="fig-row${arrows === false ? ' no-arrows' : ''}">${steps.join(arrows === false ? '' : '<div class="fig-next" aria-hidden="true"></div>')}</div>`;
  const title = (t) => `<div class="fig-title">${t}</div>`;
  const chips = (html) => `<div class="chips">${html}</div>`;
  const nb = (i) => S.cellName(i);

  const FIGS = {};

  // ---------- 2. Brættet ----------
  FIGS.overview = () => {
    const g = scene({});
    return title('Brættet') + `<div class="fig-wide">${board(g, { tags: { 0: '1', 1: '2', 9: '3', 5: '4' }, aria: 'Tomt bræt med fire typer felter: Kronen, citadel, grænse og hjem' })}
      <ol class="key">
        <li><b>1 Kronen.</b> Midten. 4 point, 6 pladser. Stjernen betyder, at alle kort virker her.</li>
        <li><b>2 Citadel.</b> 3 point, 4 pladser. Har symbolet fra fraktionen ved siden af hjemmet.</li>
        <li><b>3 Grænse.</b> 2 point, 3 pladser. Har symbolet fra den modsatte fraktion.</li>
        <li><b>4 Hjem.</b> 1 point, 3 pladser. Har fraktionens eget symbol og farve.</li>
        <li><b>Stregerne</b> er stierne. Felter forbundet med en streg er naboer.</li>
        <li><b>De stiplede cirkler</b> er pladser til brikker.</li>
      </ol></div>`;
  };

  FIGS.neighbors = () => {
    const g = scene({});
    const a = new Set(S.NB[0]), b = new Set(S.NB[5]);
    return title('Nabofelter: felterne med lilla ring ligger ved siden af det valgte felt') + row([
      step('', board(g, { sel: new Set([0]), legal: a, aria: 'Kronen er markeret, og dens 8 nabofelter har lilla ring' }), 'Kronen har 8 nabofelter.'),
      step('', board(g, { sel: new Set([5]), legal: b, aria: 'Hjem Gul er markeret, og dets 2 nabofelter har lilla ring' }), 'Et hjemfelt har 2 nabofelter.'),
    ], false);
  };

  FIGS.control = () => {
    const mk = (m) => scene({ 0: m });
    const one = (m, cap) => step('', board(mk(m), { cells: [0], edges: false, crop: [0], aria: cap }), cap);
    return title('Kontrol: ringen viser, hvem der kontrollerer feltet') + row([
      one({ Y: 2, B: 1 }, 'Gul 2, Blå 1: Gul kontrollerer. Ringen er gul.'),
      one({ Y: 1, B: 1 }, 'Gul 1, Blå 1: lige. Ingen kontrollerer. Ringen er sort.'),
      one({ Y: 2, B: 2, R: 1 }, 'Gul 2, Blå 2, Rød 1: Gul og Blå står lige højest. Ingen kontrollerer.'),
    ], false);
  };

  FIGS.symbols = () => {
    const g = scene({});
    const cells = (f) => new Set(S.FIELDS.map((_, i) => i).filter((i) => S.matchSym(i, f)));
    const one = (f) => step('', `<div class="center">${card({ sym: f, type: 'FORT' })}</div>` + board(g, { legal: cells(f), aria: `Felter, hvor et ${S.FINFO[f].adj} kort virker` }),
      `Et ${S.FINFO[f].adj} kort ${S.sym(f, 12, col(f))} virker kun på felterne med lilla ring: de ${S.FINFO[f].adj}e symboler og Kronen.`);
    return title('Symboler: hvor virker et kort?') + row([one('Y'), one('B')], false);
  };

  // ---------- 3. Opstilling ----------
  FIGS.setup = () => {
    const b = {};
    for (const f of S.FACTIONS) { b[S.HOME[f]] = { [f]: 2 }; b[S.OWNCIT[f]] = { [f]: 1 }; }
    const g = scene(b);
    return title('Opstilling: 2 brikker i hjemmet og 1 i citadellet') + `<div class="fig-wide">${board(g, { aria: 'Brættet ved spillets start' })}
      <div class="key">
        ${S.FACTIONS.map((f) => `<p>${chip(f, N(f))} 2 i hjem, 1 i citadel, ${g.P[f].pool} i puljen</p>`).join('')}
        <p class="muted">Hver spiller har 8 brikker: 3 på brættet og 5 i puljen. Puljen ligger ved siden af brættet.</p>
      </div></div>`;
  };

  // ---------- 4. Spillets gang ----------
  FIGS.turn = () => {
    const A = { sym: 'Y', type: 'ATK' }, Bc = { sym: 'R', type: 'FORT' };
    const rest = [{ sym: 'B', type: 'MAN' }, { sym: 'G', type: 'FORT' }];
    return title('Din tur i tre trin') + row([
      step('1', `<div class="cards">${card(rest[0])}${card(A, ' selected')}${card(rest[1])}${card(Bc, ' selected')}</div>`, 'Vælg 2 kort fra din hånd. Her: Gul Angreb og Rød Befæst.'),
      step('2', `<div class="cards">${card(A, ' offer')}${card(Bc, ' offer')}</div>${chips(chip('B', 'Udpeget: Blå'))}`, 'Udpeg en modstander. Her: Blå.'),
      step('3', `<div class="cards">${card(Bc, ' taken')}${card(A)}</div>${chips(chip('B', 'Blå tager Rød Befæst') + chip('Y', 'Du får Gul Angreb'))}`, 'Blå tager ét kort og udfører det først. Derefter udfører du det andet.'),
    ]);
  };

  FIGS.fullturn = () => {
    const g0 = scene({ 0: { Y: 2, B: 1 }, 5: { Y: 2 }, 6: { B: 2 }, 2: { B: 1 } });
    const bcard = { sym: 'R', type: 'FORT' }, ycard = { sym: 'Y', type: 'ATK' };
    const o1 = pick(g0, 'B', bcard, (o) => o.k === 'PLACE' && o.c === 10);
    const g1 = after(g0, 'B', o1);
    const o2 = pick(g1, 'Y', ycard, (o) => o.k === 'ATK' && o.t === 0 && o.e === 'B' && o.src == null);
    const g2 = after(g1, 'Y', o2);
    const crop = [0, 10, 2, 5], cells = crop;
    return title('Eksempel: en hel tur') + `<p class="fig-lead">Gul lægger ${chip('Y', 'Gul Angreb')} og ${chip('R', 'Rød Befæst')} og udpeger Blå.</p>` + row([
      step('Start', board(g0, { cells, crop, aria: 'Start: Gul 2 og Blå 1 på Kronen' }), 'Gul har 2 brikker på Kronen. Blå har 1.'),
      step('1', board(g1, { cells, crop, last: new Set([10]), aria: 'Blå har placeret en brik i Grænse Ø' }) + `<div class="center">${card(bcard, ' taken')}</div>`, 'Blå tager Rød Befæst og placerer en brik i Grænse Ø: Kronen er nabofelt til Blå, og Grænse Ø har Rødt symbol.'),
      step('2', board(g2, { cells, crop, last: new Set([0]), aria: 'Gul har angrebet Kronen' }) + `<div class="center">${card(ycard)}</div>`, `Gul udfører Gul Angreb på Kronen og fjerner Blås brik der. ${chips(pill('', 'Gul +1 point') + pill('BH', 'Blå +1 blodhævn', '#8C1C1C'))}`),
    ]);
  };

  // ---------- 5. Kort ----------
  FIGS.attack1 = () => {
    const g0 = scene({ 0: { Y: 2, B: 2 } });
    const c = { sym: 'Y', type: 'ATK' };
    const o = pick(g0, 'Y', c, (x) => x.k === 'ATK' && x.t === 0 && x.e === 'B' && x.src == null);
    const g1 = after(g0, 'Y', o);
    return title('Angreb: du har en brik i feltet') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0], edges: false, crop: [0], cross: [{ cell: 0, f: 'B' }], aria: 'Kronen: Gul 2, Blå 2. En blå brik er krydset ud' }), 'Gul spiller Gul Angreb. Kronen passer til alle kort, og Gul har en brik her. Gul fjerner en blå brik.'),
      step('Efter', board(g1, { cells: [0], edges: false, crop: [0], last: new Set([0]), aria: 'Kronen: Gul 2, Blå 1' }), chips(pill('', 'Gul +1 point') + pill('POOL', 'Blås brik tilbage i puljen') + pill('BH', 'Blå +1 blodhævn', '#8C1C1C'))),
    ]);
  };

  FIGS.attack2 = () => {
    const g0 = scene({ 2: { B: 1 }, 0: { R: 2 }, 6: { B: 2 } });
    const c = { sym: 'G', type: 'ATK' };
    const o = pick(g0, 'R', c, (x) => x.k === 'ATK' && x.t === 2 && x.e === 'B' && x.src === 0);
    const g1 = after(g0, 'R', o);
    const crop = [0, 2];
    return title('Angreb: du står ved siden af og rykker ind') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0, 2], crop, sel: new Set([2]), cross: [{ cell: 2, f: 'B' }], arrows: [{ a: 0, b: 2, kind: 'atk' }], aria: 'Rød har 2 brikker på Kronen og angriber Citadel NØ, hvor Blå har 1' }), 'Rød spiller Grøn Angreb. Citadel NØ har grønt symbol. Rød har ingen brik der, men står på Kronen ved siden af. Rød fjerner Blås brik og rykker en brik ind.'),
      step('Efter', board(g1, { cells: [0, 2], crop, last: new Set([0, 2]), aria: 'Rød har nu 1 brik på Kronen og 1 i Citadel NØ' }), chips(pill('', 'Rød +1 point') + pill('BH', 'Blå +1 blodhævn', '#8C1C1C')) + '<p class="fs-cap">Citadel NØ er nu tomt for Blå. Rød kontrollerer det.</p>'),
    ]);
  };

  FIGS.fort1 = () => {
    const g0 = scene({ 0: { Y: 1 } });
    const c = { sym: 'Y', type: 'FORT' };
    const legal = new Set(S.getOptions(g0, 'Y', c).opts.filter((o) => o.k === 'PLACE').map((o) => o.c));
    const o = pick(g0, 'Y', c, (x) => x.k === 'PLACE' && x.c === 11);
    const g1 = after(g0, 'Y', o);
    const crop = [0, 4, 11];
    return title('Befæst: placer en brik fra puljen') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0, 4, 11], crop, legal, sel: new Set([11]), aria: 'Gul kan placere på felter med lilla ring' }), 'Gul spiller Gul Befæst. Brikken må placeres på et felt med gult symbol (eller Kronen), hvor Gul har en brik eller står ved siden af. De lilla ringe viser mulighederne. Gul vælger Grænse S.'),
      step('Efter', board(g1, { cells: [0, 4, 11], crop, last: new Set([11]), aria: 'Gul har en brik i Grænse S' }), chips(pill('POOL', `Gul pulje: ${g0.P.Y.pool} til ${g1.P.Y.pool}`))),
    ]);
  };

  FIGS.fort2 = () => {
    const g0 = scene({ 0: { Y: 3 }, 5: { Y: 3 }, 1: { Y: 2 } });
    const c = { sym: 'Y', type: 'FORT' };
    const o = pick(g0, 'Y', c, (x) => x.k === 'MOVE' && x.a === 0 && x.b === 11 && x.n === 1);
    const g1 = after(g0, 'Y', o);
    const crop = [0, 11];
    return title('Befæst med tom pulje: flyt en brik') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0, 11], crop, arrows: [{ a: 0, b: 11, kind: 'move' }], aria: 'Gul flytter en brik fra Kronen til Grænse S' }) + chips(pill('POOL', 'Gul pulje: 0')), 'Gul har alle 8 brikker på brættet. I stedet for at placere flytter Gul en brik et felt: fra Kronen til Grænse S, som har gult symbol.'),
      step('Efter', board(g1, { cells: [0, 11], crop, last: new Set([0, 11]), aria: 'Kronen har nu 2 gule brikker og Grænse S 1' })),
    ]);
  };

  FIGS.manoeuvre = () => {
    const g0 = scene({ 6: { B: 2 }, 2: { B: 1 } });
    const c = { sym: 'B', type: 'MAN' };
    const o = pick(g0, 'B', c, (x) => x.k === 'MOVE' && x.a === 6 && x.b === 2 && x.n === 2);
    const g1 = after(g0, 'B', o);
    const crop = [6, 2];
    return title('Manøvre: flyt op til 2 brikker') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [6, 2], crop, arrows: [{ a: 6, b: 2, kind: 'move', label: '2' }], aria: 'Blå flytter 2 brikker fra Hjem Blå til Citadel NØ' }), 'Blå spiller Blå Manøvre og flytter 2 brikker fra Hjem Blå til Citadel NØ. Hjem Blå har blåt symbol, så flytningen er lovlig. Det er nok, at ét af de to felter har kortets symbol.'),
      step('Efter', board(g1, { cells: [6, 2], crop, last: new Set([6, 2]), aria: 'Citadel NØ har 3 blå brikker' }), '<p class="fs-cap">Der skal være plads. Citadel NØ har 4 pladser, så 3 brikker er i orden.</p>'),
    ]);
  };

  FIGS.alliance = () => {
    const g0 = scene({ 0: { Y: 2, B: 1 } });
    const c = { sym: 'B', type: 'ALLY' };
    const o = pick(g0, 'Y', c, (x) => x.k === 'ALLY' && x.g === 'B');
    const g1 = after(g0, 'Y', o);
    const tg = (g) => new Set(S.attackOptions(g, 'Y', null).map((x) => x.t));
    return title('Alliancestød: indgå alliance') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0], edges: false, crop: [0], legal: tg(g0), aria: 'Gul kan angribe Blå på Kronen' }), 'Gul spiller Blå Alliancestød. Før alliancen kan Gul angribe Blås brik på Kronen (lilla ring).'),
      step('Efter', board(g1, { cells: [0], edges: false, crop: [0], legal: tg(g1), aria: 'Gul kan ikke længere angribe Blå' }) + chips(chip('Y', 'Gul') + `<span class="chip plain">${S.icon('LINK', 18)}</span>` + chip('B', 'Blå')), 'Nu er Gul og Blå allierede. Gul kan ikke angribe Blå, og Blå kan ikke angribe Gul. Ingen ring: der er intet at angribe.'),
    ]);
  };

  FIGS.betray = () => {
    const g0 = scene({ 0: { Y: 2, B: 1 } }, { ally: [['Y', 'B']] });
    const c = { sym: 'G', type: 'ALLY' };
    const o = pick(g0, 'Y', c, (x) => x.k === 'BETRAY' && x.g === 'B' && x.c === 0);
    const g1 = after(g0, 'Y', o);
    return title('Alliancestød: forræderi') + row([
      step('Før', `<div class="center">${card(c)}</div>` + board(g0, { cells: [0], edges: false, crop: [0], cross: [{ cell: 0, f: 'B' }], aria: 'Gul er allieret med Blå og forråder dem på Kronen' }) + chips(chip('Y', 'Gul') + `<span class="chip plain">${S.icon('LINK', 18)}</span>` + chip('B', 'Blå')), 'Gul og Blå er allierede. Gul spiller et Alliancestød og vælger forræderi: en blå brik på Kronen fjernes.'),
      step('Efter', board(g1, { cells: [0], edges: false, crop: [0], last: new Set([0]), aria: 'Alliancen er brudt' }) + chips(pill('', 'Gul +1 point') + pill('BH', 'Blå +1 blodhævn', '#8C1C1C') + pill('', 'Alliancen er slut')), 'Alliancen er afsluttet. Kortets eget symbol er ligegyldigt ved forræderi.'),
    ]);
  };

  // ---------- 6. Blodhævn ----------
  FIGS.blood = () => {
    const A = { sym: 'Y', type: 'ATK' }, Bc = { sym: 'R', type: 'FORT' };
    const g = scene({ 0: { B: 1, Y: 2 }, 2: { B: 2, G: 1 }, 6: { B: 2 }, 10: { G: 1 } }, { markers: { B: 2 } });
    const legal = new Set(S.attackOptions(g, 'B', null).map((x) => x.t));
    return title('Blodhævn: markører og hvad de bruges til') + row([
      step('1 Få', chips(pill('BH', 'Blå +1 blodhævn', '#8C1C1C')) , 'Hver gang en af dine brikker fjernes af et angreb eller forræderi, får du 1 markør.'),
      step('2 Vælg kort', `<div class="cards">${card(A, ' offer')}${card(Bc, ' offer')}</div>${chips(pill('BH', 'Betal 1', '#8C1C1C') + chip('B', 'Blå får Rød Befæst'))}`, 'I din tur: betal 1 markør, så vælger du selv, hvilket af de to kort modstanderen får.'),
      step('3 Veksl', board(g, { cells: [0, 2, 6, 10], crop: [0, 2, 6, 10], legal, aria: 'Blå kan angribe de felter, der har lilla ring' }), 'Ved rundeslut: betal 2 markører for et angreb. Blå har 2 og kan angribe felterne med lilla ring (felter, hvor Blå har en brik eller står ved siden af). Kortets symbol er ligegyldigt.'),
    ]);
  };

  // ---------- 7. Rundeslut ----------
  const mid = () => scene({
    0: { Y: 2, B: 1 }, 1: { Y: 1 }, 2: { B: 2, G: 1 }, 3: { G: 2 }, 4: { R: 1, Y: 1 },
    5: { Y: 2 }, 6: { B: 1 }, 7: { G: 2 }, 8: { R: 2 }, 10: { B: 1, G: 1 }, 11: { R: 1 }, 12: { R: 2 },
  });

  FIGS.score = () => {
    const g = mid();
    const rows = S.FACTIONS.map((f) => {
      const fs = S.FIELDS.map((F, i) => [F, i]).filter(([, i]) => g.controller(i) === f);
      const sum = fs.reduce((a, [F]) => a + F.pts, 0);
      return `<tr><td>${chip(f, N(f))}</td><td>${fs.map(([F]) => `${F.n} (${F.pts})`).join(', ') || 'ingen'}</td><td>${sum}</td><td>${sum * 2}</td></tr>`;
    }).join('');
    return title('Point ved rundeslut') + `<div class="fig-wide">${board(g, { tags: { 4: '=', 10: '=' }, aria: 'Et bræt midt i spillet. Citadel SV og Grænse Ø står lige, så ingen får point for dem' })}
      <div class="key"><p>Kun felter med en ring i en fraktions farve giver point. <b>=</b> betyder, at fraktionerne står lige højt, så ingen får point.</p>
      <table class="mini"><thead><tr><th>Fraktion</th><th>Kontrollerer (point)</th><th>Runde 1–3</th><th>Runde 4</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };

  FIGS.order = () => {
    const prev = ['G', 'R', 'Y', 'B'];
    const sc = { Y: 10, B: 8, G: 6, R: 6 };
    const k = 'B';
    const rest = prev.filter((f) => f !== k).sort((a, b) => (sc[b] - sc[a]) || (prev.indexOf(b) - prev.indexOf(a)));
    const next = [k].concat(rest);
    const list = (arr, hl) => `<div class="order">${arr.map((f, i) => `<span class="ord">${i + 1}</span>${chip(f, N(f) + (sc[f] != null && hl ? ` (${sc[f]})` : ''))}`).join('')}</div>`;
    return title('Turorden i næste runde') + row([
      step('Runden før', list(prev, false), 'Turorden i runden, der lige er slut.'),
      step('Efter rundeslut', `<p class="fs-sc">Point: ${S.FACTIONS.map((f) => chip(f, `${sc[f]}`)).join(' ')}</p><p class="fs-sc">Blå kontrollerer Kronen.</p>`, 'Kronens indhaver starter. Resten følger efter point.'),
      step('Næste runde', list(next, true), 'Blå først (Kronen), derefter Gul (10). Grøn og Rød har 6 hver: omvendt af før. Grøn stod før Rød, så Rød går før Grøn.'),
    ]);
  };

  // ---------- 8. Slutning ----------
  FIGS.final = () => {
    const g = mid();
    g.P.Y.score = 38; g.P.B.score = 38; g.P.G.score = 31; g.P.R.score = 29;
    const res = g.finalRanking();
    const rowsHtml = res.ranking.map((f, i) => {
      const k = res.keys[f];
      return `<tr class="${res.winners.includes(f) ? 'win' : ''}"><td>${i + 1}.</td><td>${chip(f, N(f))}</td><td>${k[0]}</td><td>${k[1]}</td><td>${k[2]}</td></tr>`;
    }).join('');
    return title('Slutstilling og lige point') + `<table class="mini wide"><thead><tr><th></th><th>Fraktion</th><th>Point</th><th>Kontrollerede felter</th><th>Brikker på brættet</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <p class="fig-cap">Gul og Blå har 38 point. Gul kontrollerer 3 felter, Blå 2 (se brættet ovenfor). Gul vinder.</p>`;
  };

  S.FIGS = FIGS;

  // ---------- indsæt på siden ----------
  function render() {
    document.querySelectorAll('[data-fig]').forEach((el) => {
      const id = el.dataset.fig;
      try {
        el.innerHTML = FIGS[id]();
        el.classList.add('fig');
      } catch (e) {
        el.innerHTML = '';
        console.error('Figur ' + id + ': ' + e.message);
      }
    });
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
  }
})();
