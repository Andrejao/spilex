/* SPLID – regelmotor og spillets gang.
   Alle regler ligger her. Funktionerne virker både på det rigtige spil
   og på kopier, som computerspillerne bruger til at regne frem. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const FIELDS = S.FIELDS, NF = S.NF, NB = S.NB;
  const FI = { Y: 0, B: 1, G: 2, R: 3 };
  S.FI = FI;

  const N = (f) => S.FINFO[f].name;
  const C = (i) => S.cellName(i);
  const cardLabel = (card) => (card.sym ? `${N(card.sym)} ${S.TYPES[card.type]}` : 'Blodhævns-angreb');
  S.cardLabel = cardLabel;

  class AbortGame extends Error {}
  S.AbortGame = AbortGame;

  // Et felt passer til et kortsymbol, når symbolet er det samme, eller når feltet er Kronen
  const match = (i, sym) => sym == null || FIELDS[i].sym === '*' || FIELDS[i].sym === sym;
  S.matchSym = match;

  // ---------- Muligheder (rene funktioner) ----------
  function attackOptions(s, f, sym) {
    const ally = s.P[f].ally, res = [];
    for (let i = 0; i < NF; i++) {
      if (!match(i, sym) || !s.near(i, f)) continue;
      for (const e of s.factions) {
        if (e === f || e === ally || s.cnt(i, e) === 0) continue;
        if (s.cnt(i, f) > 0) res.push({ k: 'ATK', t: i, e, src: null });
        else for (const n of NB[i]) if (s.cnt(n, f) > 0) res.push({ k: 'ATK', t: i, e, src: n });
      }
    }
    return res;
  }
  function fortOptions(s, f, sym) {
    const p = s.P[f], res = [];
    if (p.pool > 0) {
      if (!s.present(f).length) {
        for (let i = 0; i < NF; i++) {
          if (FIELDS[i].type !== 'krone' && FIELDS[i].type !== 'citadel' && s.total(i) < FIELDS[i].cap) res.push({ k: 'PLACE', c: i });
        }
        return res;
      }
      for (let i = 0; i < NF; i++) if (match(i, sym) && s.total(i) < FIELDS[i].cap && s.near(i, f)) res.push({ k: 'PLACE', c: i });
      return res;
    }
    for (let i = 0; i < NF; i++) {
      if (!match(i, sym) || s.total(i) >= FIELDS[i].cap) continue;
      for (const n of NB[i]) if (s.cnt(n, f) > 0) res.push({ k: 'MOVE', a: n, b: i, n: 1 });
    }
    return res;
  }
  function manOptions(s, f, sym) {
    const res = [];
    for (let a = 0; a < NF; a++) {
      const have = s.cnt(a, f);
      if (!have) continue;
      for (const b of NB[a]) {
        if (!match(a, sym) && !match(b, sym)) continue;
        const room = FIELDS[b].cap - s.total(b);
        for (let n = 1; n <= Math.min(2, have, room); n++) res.push({ k: 'MOVE', a, b, n });
      }
    }
    return res;
  }
  function allyOptions(s, f, sym) {
    const p = s.P[f];
    const targets = sym in s.P && sym !== f ? [sym] : s.factions.filter((g) => g !== f);
    const res = targets.filter((g) => g !== p.ally).map((g) => ({ k: 'ALLY', g }));
    if (p.ally) {
      const cells = s.present(p.ally);
      if (cells.length) for (const c of cells) res.push({ k: 'BETRAY', g: p.ally, c });
      else res.push({ k: 'BETRAY', g: p.ally, c: null });
    }
    return res;
  }
  function getOptions(s, f, card) {
    switch (card.type) {
      case 'ATK': {
        const o = attackOptions(s, f, card.sym);
        return o.length ? { opts: o, note: null } : { opts: fortOptions(s, f, card.sym), note: 'fallback' };
      }
      case 'FORT': return { opts: fortOptions(s, f, card.sym), note: null };
      case 'MAN': return { opts: manOptions(s, f, card.sym), note: null };
      default: return { opts: allyOptions(s, f, card.sym), note: null };
    }
  }
  // Udfører en mulighed på tilstanden (virker på kopier og på det rigtige spil)
  function apply(s, f, o) {
    switch (o.k) {
      case 'ATK':
        s.add(o.t, o.e, -1); s.P[o.e].pool++; s.giveMarker(o.e); s.P[f].score += 1;
        if (o.src != null) { s.add(o.src, f, -1); s.add(o.t, f, 1); }
        return;
      case 'PLACE': s.P[f].pool--; s.add(o.c, f, 1); return;
      case 'MOVE': s.add(o.a, f, -o.n); s.add(o.b, f, o.n); return;
      case 'ALLY':
        for (const x of [f, o.g]) { const old = s.P[x].ally; if (old) { s.P[old].ally = null; s.P[x].ally = null; } }
        s.P[f].ally = o.g; s.P[o.g].ally = f; return;
      case 'BETRAY':
        s.P[f].ally = null; s.P[o.g].ally = null;
        if (o.c != null) { s.add(o.c, o.g, -1); s.P[o.g].pool++; s.giveMarker(o.g); s.P[f].score += 1; }
        return;
    }
  }
  S.attackOptions = attackOptions;
  S.getOptions = getOptions;
  S.apply = apply;

  function describe(f, o, card) {
    const me = N(f);
    switch (o.k) {
      case 'ATK': return `${me} angriber ${C(o.t)} og fjerner en ${S.FINFO[o.e].adj} brik (+1 point).`;
      case 'PLACE': return `${me} placerer en brik i ${C(o.c)}.`;
      case 'MOVE': return `${me} flytter ${o.n} ${o.n === 1 ? 'brik' : 'brikker'} fra ${C(o.a)} til ${C(o.b)}.`;
      case 'ALLY': return `${me} indgår alliance med ${N(o.g)}.`;
      default: return o.c != null ? `${me} forråder ${N(o.g)} i ${C(o.c)} (+1 point).` : `${me} forråder ${N(o.g)}.`;
    }
    void card;
  }

  // ---------- Spiltilstand ----------
  class Game {
    constructor(factions, controllers, opts) {
      opts = opts || {};
      this.rng = opts.rng || Math.random;
      this.factions = factions.slice();
      this.seating = factions.slice();
      this.board = new Int8Array(NF * 4);
      this.P = {};
      factions.forEach((f, i) => {
        this.P[f] = { f, pool: S.PIECES - 3, markers: 0, ally: null, score: 0, hand: [], ctrl: controllers[i] };
        this.board[S.HOME[f] * 4 + FI[f]] = 2;
        this.board[S.OWNCIT[f] * 4 + FI[f]] = 1;
      });
      this.supply = S.MARKERS;
      this.round = 1;
      this.omgang = 0;
      this.phase = 'play';
      this.sim = false;
      const k = Math.floor(this.rng() * factions.length);
      this.order = this.seating.slice(k).concat(this.seating.slice(0, k));
      this.listeners = [];
      this.delay = opts.delay || 0;
      this.aborted = false;
      this.current = null;
      this.offer = null;
      this.lastCells = new Set();
      this.strict = !!opts.strict;
      this.result = null;
      this.crownHolder = null;
    }

    clone() {
      const c = Object.create(Game.prototype);
      c.rng = this.rng; c.factions = this.factions; c.seating = this.seating;
      c.board = this.board.slice();
      c.P = {};
      for (const f in this.P) c.P[f] = Object.assign({}, this.P[f]);
      c.supply = this.supply; c.round = this.round; c.phase = this.phase; c.order = this.order;
      c.sim = true; c.listeners = []; c.lastCells = null;
      return c;
    }

    on(fn) { this.listeners.push(fn); }
    emit(type, data) { if (this.sim) return; for (const fn of this.listeners) fn(type, data || {}); }
    log(msg, f) { this.emit('log', { msg, f }); }
    mark(i) { if (this.lastCells) this.lastCells.add(i); }

    cnt(i, f) { return this.board[i * 4 + FI[f]]; }
    add(i, f, n) { this.board[i * 4 + FI[f]] += n; }
    total(i) { const b = i * 4; return this.board[b] + this.board[b + 1] + this.board[b + 2] + this.board[b + 3]; }
    controller(i) {
      let best = null, bv = 0, tie = false;
      for (const f of this.factions) {
        const v = this.cnt(i, f);
        if (v > bv) { bv = v; best = f; tie = false; } else if (v === bv && v > 0) tie = true;
      }
      return tie ? null : best;
    }
    present(f) { const r = []; for (let i = 0; i < NF; i++) if (this.cnt(i, f) > 0) r.push(i); return r; }
    near(i, f) {
      if (this.cnt(i, f) > 0) return true;
      for (const n of NB[i]) if (this.cnt(n, f) > 0) return true;
      return false;
    }
    onBoard(f) { let n = 0; for (let i = 0; i < NF; i++) n += this.cnt(i, f); return n; }
    giveMarker(f) { if (this.supply > 0) { this.supply--; this.P[f].markers++; } }

    basePoints() {
      const pts = {};
      for (const f in this.P) pts[f] = 0;
      for (let i = 0; i < NF; i++) { const c = this.controller(i); if (c) pts[c] += FIELDS[i].pts; }
      return pts;
    }
    roundPoints() {
      const m = S.roundMult(this.round), pts = this.basePoints();
      for (const f in pts) pts[f] *= m;
      return pts;
    }

    check() {
      try {
        let markers = this.supply;
        for (const f in this.P) {
          const p = this.P[f];
          let on = 0;
          for (let i = 0; i < NF; i++) { const v = this.cnt(i, f); if (v < 0) throw new Error('Negativ brik'); on += v; }
          if (on + p.pool !== S.PIECES || p.pool < 0) throw new Error('Brikantal brudt for ' + f);
          if (p.ally && this.P[p.ally].ally !== f) throw new Error('Asymmetrisk alliance');
          markers += p.markers;
        }
        for (let i = 0; i < NF; i++) if (this.total(i) > FIELDS[i].cap) throw new Error('Kapacitet brudt i ' + C(i));
        if (markers !== S.MARKERS) throw new Error('Markørantal brudt');
      } catch (e) {
        if (this.strict) throw e;
        console.error('SPLID:', e);
      }
    }

    async pause(ms) {
      if (this.aborted) throw new AbortGame();
      const d = ms == null ? this.delay : ms;
      if (d > 0) await new Promise((r) => setTimeout(r, d));
      if (this.aborted) throw new AbortGame();
    }

    // ---------- Spillets gang ----------
    async play() {
      try {
        for (let r = 1; r <= S.ROUNDS; r++) await this.playRound(r);
        this.current = null;
        this.result = this.finalRanking();
        this.log('Spillet er slut.');
        this.emit('update');
        this.emit('gameOver', this.result);
      } catch (e) {
        if (!(e instanceof AbortGame)) throw e;
      }
    }

    async playRound(r) {
      this.round = r; this.phase = 'play';
      this.emit('log', { msg: `Runde ${r}${r === S.ROUNDS ? ' (dobbelt point)' : ''}. Turorden: ${this.order.map(N).join(', ')}.` });
      const deck = S.DECK.slice();
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      this.order.forEach((f, i) => { this.P[f].hand = deck.slice(i * S.HAND, (i + 1) * S.HAND); });
      for (let o = 0; o < S.HAND / 2; o++) {
        this.omgang = o + 1;
        for (const f of this.order.slice()) await this.takeTurn(f);
      }
      await this.endOfRound();
    }

    async takeTurn(f) {
      this.current = f; this.offer = null; this.lastCells = new Set();
      this.emit('update');
      const p = this.P[f];
      const ch = await p.ctrl.chooseTurn(this, f);
      if (this.aborted) throw new AbortGame();
      const ca = p.hand[ch.a], cb = p.hand[ch.b], opp = ch.opp;
      p.hand = p.hand.filter((_, i) => i !== ch.a && i !== ch.b);
      let paid = false;
      if (ch.give != null && p.markers > 0) { p.markers--; this.supply++; paid = true; }
      this.offer = { from: f, to: opp, cards: [ca, cb], taken: null, paid };
      this.log(paid
        ? `${N(f)} lægger ${cardLabel(ca)} og ${cardLabel(cb)} til ${N(opp)} og betaler 1 blodhævn for selv at bestemme kortet.`
        : `${N(f)} lægger ${cardLabel(ca)} og ${cardLabel(cb)} til ${N(opp)}, som vælger.`, f);
      this.emit('update');
      if (!p.ctrl.isHuman) await this.pause(this.delay * 0.6);
      let pick;
      if (paid) pick = ch.give;
      else pick = await this.P[opp].ctrl.chooseCard(this, opp, [ca, cb], f);
      if (this.aborted) throw new AbortGame();
      this.offer.taken = pick;
      this.emit('update');
      await this.pause(this.P[opp].ctrl.isHuman ? 250 : this.delay * 0.6);
      const mine = pick === 0 ? cb : ca, theirs = pick === 0 ? ca : cb;
      this.offer = null;
      await this.execute(opp, theirs, f);
      await this.execute(f, mine, f);
      this.check();
    }

    async execute(f, card, from) {
      this.current = f;
      this.emit('update');
      const { opts, note } = getOptions(this, f, card);
      if (!opts.length) {
        this.log(`${N(f)} kan ikke bruge ${cardLabel(card)}. Kortet har ingen virkning.`, f);
        this.emit('update');
        return;
      }
      if (note === 'fallback') this.log(`${N(f)} har intet mål for ${cardLabel(card)} og befæster i stedet.`, f);
      const opt = await this.P[f].ctrl.chooseOption(this, f, card, opts, note);
      if (this.aborted) throw new AbortGame();
      this.lastCells = new Set();
      apply(this, f, opt);
      if (opt.k === 'ATK') { this.mark(opt.t); if (opt.src != null) this.mark(opt.src); }
      if (opt.k === 'PLACE') this.mark(opt.c);
      if (opt.k === 'MOVE') { this.mark(opt.a); this.mark(opt.b); }
      if (opt.k === 'BETRAY' && opt.c != null) this.mark(opt.c);
      this.log(describe(f, opt, card) + (from && from !== f ? ` (kort fra ${N(from)})` : ''), f);
      this.check();
      this.emit('update');
      await this.pause(this.P[f].ctrl.isHuman ? 350 : this.delay);
    }

    async endOfRound() {
      this.phase = 'end'; this.current = null; this.offer = null;
      this.emit('update');
      for (const f of this.order.slice()) {
        const p = this.P[f];
        if (p.markers < 2) continue;
        const opts = attackOptions(this, f, null);
        if (!opts.length) continue;
        this.current = f; this.emit('update');
        const yes = await p.ctrl.exchange(this, f, opts);
        if (this.aborted) throw new AbortGame();
        if (!yes) continue;
        p.markers -= 2; this.supply += 2;
        const opt = await p.ctrl.chooseOption(this, f, { sym: null, type: 'ATK' }, opts, 'exchange');
        if (this.aborted) throw new AbortGame();
        this.lastCells = new Set();
        apply(this, f, opt);
        this.mark(opt.t); if (opt.src != null) this.mark(opt.src);
        this.log(`${describe(f, opt)} Betalt med 2 blodhævn.`, f);
        this.check();
        this.emit('update');
        await this.pause(p.ctrl.isHuman ? 350 : this.delay);
      }
      this.current = null;
      const pts = this.roundPoints();
      for (const f in this.P) this.P[f].score += pts[f];
      const k = this.controller(0);
      if (k) this.P[k].score += S.CROWN_BONUS;
      this.crownHolder = k;
      this.log(`Rundeslut ${this.round}: ` + this.factions.map((f) => `${N(f)} +${pts[f] + (f === k ? S.CROWN_BONUS : 0)}`).join(', ') + '.');
      // ny turorden: Kronens indehaver først, resten efter point (lighed: omvendt af forrige)
      const prev = this.order;
      const rest = prev.filter((f) => f !== k);
      rest.sort((a, b) => (this.P[b].score - this.P[a].score) || (prev.indexOf(b) - prev.indexOf(a)));
      const info = { round: this.round, pts, crown: k };
      const nextOrder = k ? [k].concat(rest) : rest;
      this.emit('update');
      this.emit('roundEnd', info);
      for (const f of this.factions) {
        if (this.P[f].ctrl.isHuman && this.round <= S.ROUNDS) {
          info.next = nextOrder;
          await this.P[f].ctrl.roundEnd(this, info);
          if (this.aborted) throw new AbortGame();
        }
      }
      this.order = nextOrder;
      this.phase = 'play';
    }

    // Slutstilling: point, derefter flest kontrollerede felter, derefter flest brikker på brættet
    finalRanking() {
      const key = (f) => {
        let fields = 0;
        for (let i = 0; i < NF; i++) if (this.controller(i) === f) fields++;
        return [this.P[f].score, fields, this.onBoard(f)];
      };
      const keys = {};
      this.factions.forEach((f) => { keys[f] = key(f); });
      const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (keys[b][i] !== keys[a][i]) return keys[b][i] - keys[a][i]; return 0; };
      const ranking = this.factions.slice().sort(cmp);
      const winners = ranking.filter((f) => cmp(f, ranking[0]) === 0);
      const tiedOnPoints = ranking.filter((f) => keys[f][0] === keys[ranking[0]][0]).length > 1;
      return { ranking, winners, tieOnPoints: tiedOnPoints, keys };
    }
  }

  S.Game = Game;
})();
