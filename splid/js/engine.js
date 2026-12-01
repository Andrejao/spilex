/* SPLID – regelmotor og spillets gang.
   Alle regler ligger her. Funktionerne virker både på det rigtige spil
   og på kopier, som computerspillerne bruger til at regne frem. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const NB = S.NB;

  const N = (f) => S.FINFO[f].name;
  const C = (i) => S.cellName(i);
  const cardLabel = (card) => (card.sym ? `${N(card.sym)} ${S.TYPES[card.type]}` : `Blodhævns-${S.TYPES[card.type].toLowerCase()}`);
  S.cardLabel = cardLabel;

  class AbortGame extends Error {}
  S.AbortGame = AbortGame;

  // ---------- Spiltilstand ----------
  class Game {
    constructor(factions, controllers, opts) {
      opts = opts || {};
      this.rng = opts.rng || Math.random;
      this.factions = factions.slice();
      this.seating = factions.slice(); // fast siddeorden med uret
      this.board = new Array(16).fill(null); // null eller {f, n}
      this.P = {};
      factions.forEach((f, i) => {
        this.P[f] = { f, pool: S.PIECES - 2, markers: 0, ally: null, score: 0, hand: [], ctrl: controllers[i] };
        for (const c of S.START[f]) this.board[c] = { f, n: 1 };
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
    }

    clone() {
      const c = Object.create(Game.prototype);
      c.rng = this.rng;
      c.factions = this.factions;
      c.seating = this.seating;
      c.board = this.board.slice(); // celler er uforanderlige objekter
      c.P = {};
      for (const f in this.P) c.P[f] = Object.assign({}, this.P[f]);
      c.supply = this.supply;
      c.round = this.round;
      c.phase = this.phase;
      c.order = this.order;
      c.sim = true;
      c.listeners = [];
      c.lastCells = null;
      return c;
    }

    on(fn) { this.listeners.push(fn); }
    emit(type, data) {
      if (this.sim) return;
      for (const fn of this.listeners) fn(type, data || {});
    }
    log(msg, f) { this.emit('log', { msg, f }); }
    mark(i) { if (this.lastCells) this.lastCells.add(i); }
    owner(i) { const c = this.board[i]; return c ? c.f : null; }
    cellsOf(f) { const r = []; for (let i = 0; i < 16; i++) if (this.board[i] && this.board[i].f === f) r.push(i); return r; }
    giveMarker(f) { if (this.supply > 0) { this.supply--; this.P[f].markers++; } }

    basePoints() {
      const pts = {};
      for (const f in this.P) pts[f] = 0;
      for (let i = 0; i < 16; i++) {
        const c = this.board[i];
        if (c && c.f in pts) pts[c.f] += (S.CITADELS.has(i) ? S.CITADEL_POINTS : 1) + (c.n === 2 ? 1 : 0);
      }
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
          for (const c of this.board) if (c && c.f === f) on += c.n;
          if (on + p.pool !== S.PIECES || p.pool < 0) throw new Error('Brikantal brudt for ' + f);
          if (p.ally && this.P[p.ally].ally !== f) throw new Error('Asymmetrisk alliance');
          markers += p.markers;
        }
        if (markers !== S.MARKERS) throw new Error('Markørantal brudt');
        for (const c of this.board) if (c && (c.n < 1 || c.n > 2)) throw new Error('Ulovlig stak');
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
        for (let r = 1; r <= S.ROUNDS; r++) {
          this.round = r;
          this.deal();
          this.log(`Runde ${r} begynder. Turorden: ${this.order.map(N).join(', ')}.`);
          this.emit('round', { round: r });
          for (let o = 0; o < 4; o++) {
            this.omgang = o + 1;
            for (const f of this.order.slice()) await this.takeTurn(f);
          }
          await this.endOfRound();
        }
        this.result = this.finalRanking();
        this.current = null;
        this.emit('update');
        this.emit('gameOver', this.result);
        return this.result;
      } catch (e) {
        if (e instanceof AbortGame) return null;
        throw e;
      }
    }

    deal() {
      const deck = S.DECK.slice();
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      this.order.forEach((f, i) => { this.P[f].hand = deck.slice(i * 8, i * 8 + 8); });
      this.emit('update');
    }

    async takeTurn(f) {
      if (this.aborted) throw new AbortGame();
      this.current = f;
      this.offer = null;
      this.lastCells = new Set();
      this.emit('update');
      const p = this.P[f];
      const choice = await p.ctrl.chooseTurn(this, f);
      if (this.aborted) throw new AbortGame();
      const ca = p.hand[choice.a], cb = p.hand[choice.b];
      const opp = choice.opp;
      p.hand = p.hand.filter((_, i) => i !== choice.a && i !== choice.b);
      this.offer = { from: f, to: opp, cards: [ca, cb], taken: null };
      this.log(`${N(f)} lægger ${cardLabel(ca)} og ${cardLabel(cb)} og udpeger ${N(opp)}.`, f);
      this.emit('update');
      await this.pause();
      const pick = await this.P[opp].ctrl.chooseCard(this, opp, [ca, cb], f);
      if (this.aborted) throw new AbortGame();
      const oc = pick === 0 ? ca : cb, mc = pick === 0 ? cb : ca;
      this.offer.taken = pick;
      this.log(`${N(opp)} tager ${cardLabel(oc)}.`, opp);
      this.emit('update');
      await this.pause();
      await this.execute(opp, oc);
      await this.execute(f, mc);
      this.offer = null;
      this.emit('update');
    }

    async execute(f, card) {
      const { opts, note } = getOptions(this, f, card);
      this.log(`${N(f)} udfører ${cardLabel(card)}.`, f);
      if (note === 'fallback') this.log('Intet lovligt mål: Befæst i stedet.', f);
      if (!opts.length) {
        this.log('Ingen effekt.', f);
        this.emit('update');
        await this.pause();
        return;
      }
      this.emit('update');
      const opt = await this.P[f].ctrl.chooseOption(this, f, card, opts, note);
      if (this.aborted) throw new AbortGame();
      await this.applyReal(f, opt, card.sym, true);
    }

    async applyReal(f, opt, sym, cancellable) {
      this.lastCells = new Set();
      if (opt.k === 'ATK') {
        const d = this.owner(opt.t);
        this.mark(opt.t);
        this.log(`${N(f)} angriber ${C(opt.t)} (${N(d)}).`, f);
        this.emit('attack', { f, t: opt.t });
        this.emit('update');
        const r = await this.reactions(f, opt.t, cancellable);
        if (!r) {
          resolveAttack(this, f, opt.t, opt.src);
          const c = this.board[opt.t];
          this.log(c && c.f === f ? `${C(opt.t)} er erobret.` : c ? `${C(opt.t)} mister en brik.` : `${C(opt.t)} står tomt.`, f);
        }
      } else {
        this.log(describe(this, f, opt), f);
        applySync(this, f, opt, sym, cancellable);
      }
      this.check();
      this.emit('update');
      await this.pause();
    }

    async reactions(f, t, cancellable) {
      const n = this.seating.length, k = this.seating.indexOf(f);
      for (let j = 1; j < n; j++) {
        const g = this.seating[(k + j) % n];
        const ch = reactionChoices(this, g, f, t, cancellable);
        if (!ch.cancel && !ch.support.length) continue;
        const ans = await this.P[g].ctrl.react(this, g, f, t, ch);
        if (this.aborted) throw new AbortGame();
        if (ans === 'cancel' && ch.cancel) {
          this.P[g].markers--;
          this.supply++;
          this.log(`${N(g)} annullerer angrebet og betaler 1 blodhævn.`, g);
          return 'cancel';
        }
        if (ans && ans.support != null && ch.support.includes(ans.support)) {
          removePiece(this, ans.support);
          this.P[g].pool++;
          this.giveMarker(g);
          this.mark(ans.support);
          this.log(`${N(g)} giver nabostøtte fra ${C(ans.support)} og tager slaget.`, g);
          return 'support';
        }
      }
      return null;
    }

    async endOfRound() {
      this.phase = 'end';
      this.current = null;
      this.offer = null;
      this.log(`Rundeslut ${this.round}: blodhævnsveksling.`);
      this.emit('update');
      for (const f of this.order.slice()) {
        const p = this.P[f];
        if (p.markers < 2) continue;
        const opts = attackOptions(this, f, null);
        if (!opts.length) continue;
        this.current = f;
        this.emit('update');
        const yes = await p.ctrl.exchange(this, f, opts);
        if (this.aborted) throw new AbortGame();
        if (!yes) continue;
        p.markers -= 2;
        this.supply += 2;
        this.log(`${N(f)} veksler 2 blodhævn til et angreb.`, f);
        const card = { sym: null, type: 'ATK' };
        const opt = await p.ctrl.chooseOption(this, f, card, opts, 'exchange');
        if (this.aborted) throw new AbortGame();
        await this.applyReal(f, opt, null, false);
      }
      this.current = null;
      const pts = this.roundPoints();
      for (const f in this.P) this.P[f].score += pts[f];
      const mult = S.roundMult(this.round);
      this.log(`Point i runde ${this.round}${mult > 1 ? ' (dobbelt)' : ''}: ` + this.order.map((f) => `${N(f)} +${pts[f]}`).join(', ') + '.');
      // ny turorden
      const prev = this.order;
      const groups = new Map();
      for (const f of prev) {
        const sc = this.P[f].score;
        if (!groups.has(sc)) groups.set(sc, []);
        groups.get(sc).push(f);
      }
      const scores = [...groups.keys()].sort((a, b) => b - a);
      let next = [];
      for (const sc of scores) {
        const g = groups.get(sc);
        next = next.concat(g.length > 1 ? g.slice().reverse() : g);
      }
      this.order = next;
      this.phase = 'play';
      this.emit('update');
      this.emit('roundEnd', { round: this.round, pts, last: this.round === S.ROUNDS });
      for (const f of this.factions) {
        const ctrl = this.P[f].ctrl;
        if (ctrl.roundEnd) await ctrl.roundEnd(this, { round: this.round, pts });
        if (this.aborted) throw new AbortGame();
      }
    }

    finalRanking() {
      const key = (f) => {
        let cit = 0, forts = 0;
        for (let i = 0; i < 16; i++) {
          const c = this.board[i];
          if (!c || c.f !== f) continue;
          if (S.CITADELS.has(i)) cit++;
          if (c.n === 2) forts++;
        }
        return [this.P[f].score, cit, forts, this.P[f].markers];
      };
      const cmp = (a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < 4; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i]; return 0; };
      const ranking = this.factions.slice().sort(cmp);
      const winners = ranking.filter((f) => cmp(f, ranking[0]) === 0);
      const tieOnPoints = ranking.filter((f) => this.P[f].score === this.P[ranking[0]].score).length > 1;
      return { ranking, winners, tieOnPoints, keys: Object.fromEntries(this.factions.map((f) => [f, key(f)])) };
    }
  }

  // ---------- Brikker ----------
  function addPiece(s, i, f) {
    const c = s.board[i];
    if (!c) s.board[i] = { f, n: 1 };
    else {
      if (c.f !== f || c.n !== 1) throw new Error('Ulovlig placering på ' + C(i));
      s.board[i] = { f, n: 2 };
    }
    s.mark(i);
  }
  function removePiece(s, i) {
    const c = s.board[i];
    s.board[i] = c.n === 2 ? { f: c.f, n: 1 } : null;
    s.mark(i);
    return c.f;
  }

  // ---------- Muligheder ----------
  function attackOptions(s, f, sym) {
    const ally = s.P[f].ally, pool = s.P[f].pool, res = [];
    for (let t = 0; t < 16; t++) {
      const c = s.board[t];
      if (!c || c.f === f || c.f === ally) continue;
      let ok = false;
      for (const n of NB[t]) {
        const d = s.board[n];
        if (d && (d.f === f || (sym && d.f === sym))) { ok = true; break; }
      }
      if (!ok) continue;
      if (pool > 0 || c.n === 2) { res.push({ k: 'ATK', t, src: null }); continue; }
      const movers = NB[t].filter((n) => s.board[n] && s.board[n].f === f);
      if (movers.length) for (const m of movers) res.push({ k: 'ATK', t, src: m });
      else res.push({ k: 'ATK', t, src: null });
    }
    return res;
  }

  function placeTargets(s, f, sym) {
    const res = [];
    for (let i = 0; i < 16; i++) {
      const c = s.board[i];
      if (!c) {
        if (NB[i].some((n) => s.board[n] && (s.board[n].f === f || s.board[n].f === sym))) res.push(i);
      } else if (c.f === f && c.n === 1) res.push(i);
    }
    return res;
  }

  function fortOptions(s, f, sym) {
    const p = s.P[f], mine = s.cellsOf(f);
    if (p.pool > 0) {
      if (!mine.length) {
        const r = [];
        for (let i = 0; i < 16; i++) if (!S.CITADELS.has(i) && !s.board[i]) r.push({ k: 'PLACE', c: i });
        return r;
      }
      return placeTargets(s, f, sym).map((c) => ({ k: 'PLACE', c }));
    }
    const res = [];
    const lc = s.lastCells; s.lastCells = null;
    for (const src of mine) {
      const saved = s.board[src];
      removePiece(s, src);
      for (const i of placeTargets(s, f, sym)) if (i !== src) res.push({ k: 'MOVE', a: src, b: i });
      s.board[src] = saved;
    }
    s.lastCells = lc;
    return res;
  }

  function manOptions(s, f, sym) {
    const ok = (x) => x === f || x === sym;
    const res = [];
    for (let i = 0; i < 16; i++) {
      const c = s.board[i];
      if (c && c.n === 1 && ok(c.f)) for (const n of NB[i]) if (!s.board[n]) res.push({ k: 'MOVE', a: i, b: n });
    }
    for (let i = 0; i < 16; i++) {
      const a = s.board[i];
      if (!a || a.n !== 1) continue;
      for (const n of NB[i]) {
        if (n <= i) continue;
        const b = s.board[n];
        if (b && b.n === 1 && a.f !== b.f && (ok(a.f) || ok(b.f))) res.push({ k: 'SWAP', a: i, b: n });
      }
    }
    if (res.length) return { opts: res, note: null };
    const forts = s.cellsOf(f).filter((i) => s.board[i].n === 2);
    const fb = [];
    for (const i of forts) for (const n of NB[i]) if (!s.board[n]) fb.push({ k: 'MOVE', a: i, b: n });
    if (fb.length) return { opts: fb, note: 'split' };
    if (s.P[f].pool > 0) {
      const r = [];
      for (let i = 0; i < 16; i++) if (!s.board[i]) r.push({ k: 'PLACE', c: i });
      return { opts: r, note: 'anywhere' };
    }
    return { opts: [], note: null };
  }

  function allyOptions(s, f, sym) {
    const p = s.P[f];
    const others = s.factions.filter((g) => g !== f);
    const targets = sym in s.P && sym !== f ? [sym] : others;
    const res = targets.filter((g) => g !== p.ally).map((g) => ({ k: 'ALLY', g }));
    if (p.ally) {
      const cells = s.cellsOf(p.ally);
      if (cells.length) for (const c of cells) res.push({ k: 'BETRAY', g: p.ally, c });
      else res.push({ k: 'BETRAY', g: p.ally, c: null });
    }
    return res;
  }

  function getOptions(s, f, card) {
    const sym = card.sym;
    switch (card.type) {
      case 'ATK': {
        const o = attackOptions(s, f, sym);
        if (o.length) return { opts: o, note: null };
        return { opts: fortOptions(s, f, sym), note: 'fallback' };
      }
      case 'FORT': return { opts: fortOptions(s, f, sym), note: null };
      case 'MAN': return manOptions(s, f, sym);
      default: return { opts: allyOptions(s, f, sym), note: null };
    }
  }

  function reactionChoices(s, g, f, t, cancellable) {
    const d = s.owner(t);
    const support = g !== f && g !== d && s.board[t].n === 1
      ? NB[t].filter((n) => s.board[n] && s.board[n].f === g && s.board[n].n === 1)
      : [];
    return { cancel: !!cancellable && s.P[g].markers > 0, support, defender: d, attacker: f };
  }

  // ---------- Udførelse ----------
  function resolveAttack(s, f, t, src) {
    const d = s.owner(t);
    removePiece(s, t);
    s.P[d].pool++;
    s.giveMarker(d);
    if (!s.board[t]) {
      if (s.P[f].pool > 0) { s.P[f].pool--; addPiece(s, t, f); }
      else if (src != null && s.board[src] && s.board[src].f === f) { removePiece(s, src); addPiece(s, t, f); }
    }
  }

  function applySync(s, f, opt, sym, cancellable) {
    switch (opt.k) {
      case 'ATK': {
        const d = s.owner(opt.t);
        if (s.sim && cancellable !== false && s.P[d].markers > 0) return; // forventet annullering
        resolveAttack(s, f, opt.t, opt.src);
        return;
      }
      case 'PLACE':
        s.P[f].pool--; addPiece(s, opt.c, f); return;
      case 'MOVE': {
        const mover = removePiece(s, opt.a); addPiece(s, opt.b, mover); return;
      }
      case 'SWAP': {
        const a = s.board[opt.a], b = s.board[opt.b];
        s.board[opt.a] = b; s.board[opt.b] = a; s.mark(opt.a); s.mark(opt.b); return;
      }
      case 'ALLY': {
        const g = opt.g;
        for (const x of [f, g]) {
          const old = s.P[x].ally;
          if (old) { s.P[old].ally = null; s.P[x].ally = null; }
        }
        s.P[f].ally = g; s.P[g].ally = f;
        return;
      }
      case 'BETRAY': {
        const a = opt.g;
        s.P[f].ally = null; s.P[a].ally = null;
        if (opt.c != null) { removePiece(s, opt.c); s.P[a].pool++; s.giveMarker(a); }
        return;
      }
    }
  }

  function describe(s, f, o) {
    switch (o.k) {
      case 'PLACE': return `${N(f)} placerer en brik på ${C(o.c)}${s.board[o.c] ? ' (fort)' : ''}.`;
      case 'MOVE': return `${N(f)} flytter ${N(s.owner(o.a))}s brik fra ${C(o.a)} til ${C(o.b)}.`;
      case 'SWAP': return `${N(f)} bytter brikkerne på ${C(o.a)} og ${C(o.b)}.`;
      case 'ALLY': return `${N(f)} indgår alliance med ${N(o.g)}.`;
      case 'BETRAY': return `${N(f)} forråder ${N(o.g)}` + (o.c != null ? ` og fjerner en brik på ${C(o.c)}.` : '.');
      default: return '';
    }
  }

  Object.assign(S, {
    Game, getOptions, attackOptions, fortOptions, manOptions, allyOptions,
    applySync, resolveAttack, reactionChoices, describe,
  });
})();
