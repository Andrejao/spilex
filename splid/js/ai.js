/* SPLID – computerspillere.
   Grådig heuristik: regner hvert lovligt træk igennem på en kopi af spillet
   og vælger det, der giver den bedste forventede slutstilling. */
(function () {
  'use strict';
  const S = globalThis.SPLID;

  const LEVELS = {
    easy: { eps: 0.4, defCancel: 0.5 },
    normal: { eps: 0.08, defCancel: 1 },
    hard: { eps: 0, defCancel: 1 },
  };

  class AIController {
    constructor(level, rng) {
      this.isHuman = false;
      this.cfg = LEVELS[level] || LEVELS.normal;
      this.rng = rng || Math.random;
    }

    pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
    noise() { return this.rng() * 1e-3; }

    // Værdi af en stilling set fra fraktion f
    value(s, f) {
      const base = s.basePoints();
      const left = (S.ROUNDS - s.round) + S.LAST_ROUND_MULT;
      let mine = 0, max = -Infinity, sum = 0, n = 0;
      for (const g in s.P) {
        const proj = s.P[g].score + base[g] * left;
        if (g === f) mine = proj;
        else { max = Math.max(max, proj); sum += proj; n++; }
      }
      const mw = s.phase === 'play' ? 1.0 : 0.05;
      let v = mine - 0.5 * max - 0.5 * (sum / n) + mw * s.P[f].markers;
      if (s.P[f].ally) v += 0.3;
      return v;
    }

    bestExec(s, x, card) {
      const { opts } = S.getOptions(s, x, card);
      if (!opts.length) return s;
      let best = null, bv = -Infinity;
      for (const o of opts) {
        const c = s.clone();
        S.applySync(c, x, o, card.sym, true);
        const v = this.value(c, x) + this.noise();
        if (v > bv) { bv = v; best = c; }
      }
      return best;
    }

    async chooseOption(s, f, card, opts, note) {
      if (this.rng() < this.cfg.eps) return this.pick(opts);
      const cancellable = note !== 'exchange';
      let best = opts[0], bv = -Infinity;
      for (const o of opts) {
        const c = s.clone();
        S.applySync(c, f, o, card.sym, cancellable);
        const v = this.value(c, f) + this.noise();
        if (v > bv) { bv = v; best = o; }
      }
      return best;
    }

    async chooseCard(s, g, pair) {
      if (this.rng() < this.cfg.eps) return Math.floor(this.rng() * 2);
      const v0 = this.value(this.bestExec(s, g, pair[0]), g);
      const v1 = this.value(this.bestExec(s, g, pair[1]), g);
      return v0 >= v1 ? 0 : 1;
    }

    async chooseTurn(s, f) {
      const hand = s.P[f].hand;
      const opps = s.factions.filter((g) => g !== f);
      if (this.rng() < this.cfg.eps) {
        const a = Math.floor(this.rng() * hand.length);
        let b = Math.floor(this.rng() * (hand.length - 1));
        if (b >= a) b++;
        return { a, b, opp: this.pick(opps) };
      }
      const base = this.value(s, f);
      const cache = new Map();
      const res = (x, c) => {
        const k = x + '|' + c.sym + c.type;
        if (!cache.has(k)) cache.set(k, this.bestExec(s, x, c));
        return cache.get(k);
      };
      let best = { a: 0, b: 1, opp: opps[0] }, bv = -Infinity;
      for (let a = 0; a < hand.length; a++) {
        for (let b = a + 1; b < hand.length; b++) {
          const ca = hand[a], cb = hand[b];
          for (const o of opps) {
            const va = this.value(res(o, ca), o), vb = this.value(res(o, cb), o);
            const [taken, kept] = va >= vb ? [ca, cb] : [cb, ca];
            const v = (this.value(res(o, taken), f) - base) + (this.value(res(f, kept), f) - base) + this.noise();
            if (v > bv) { bv = v; best = { a, b, opp: o }; }
          }
        }
      }
      return best;
    }

    async react(s, g, f, t, ch) {
      if (ch.cancel) {
        if (g === ch.defender) {
          if (this.rng() < this.cfg.defCancel) return 'cancel';
        } else if (s.P[g].markers >= 2) {
          const pts = s.basePoints();
          const proj = {};
          for (const x in s.P) proj[x] = s.P[x].score + pts[x];
          const top = Math.max(...Object.values(proj));
          if (proj[f] === top && proj[f] > proj[g]) return 'cancel';
        }
      }
      if (ch.support.length && s.P[g].ally === ch.defender && S.CITADELS.has(t)) {
        const sup = ch.support.filter((x) => !S.CITADELS.has(x));
        if (sup.length) return { support: sup[0] };
      }
      return null;
    }

    async exchange(s, f, opts) {
      const base = this.value(s, f);
      for (const o of opts) {
        const c = s.clone();
        c.P[f].markers -= 2; c.supply += 2;
        S.applySync(c, f, o, null, false);
        if (this.value(c, f) > base) return true;
      }
      return false;
    }
  }

  S.AIController = AIController;
})();
