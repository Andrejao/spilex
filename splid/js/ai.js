/* SPLID – computerspillerne.
   Hvert lovligt træk regnes igennem på en kopi af spillet. Computeren vælger
   det, der giver den bedste forventede slutstilling i forhold til de andre. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const NF = S.NF;
  const EPS = { easy: 0.75, normal: 0.3, hard: 0 };

  class AIController {
    constructor(level, rng) {
      this.eps = EPS[level] != null ? EPS[level] : EPS.normal;
      this.rng = rng || Math.random;
      this.isHuman = false;
    }

    pick(a) { return a[Math.floor(this.rng() * a.length)]; }

    // Forventet slutstilling set fra f: egne point minus modstanderne
    value(s, f) {
      const base = s.basePoints();
      const left = (S.ROUNDS - s.round) + 2;
      const crownsLeft = S.ROUNDS - s.round + 1;
      const k = s.controller(0);
      let mine = 0, max = -Infinity, sum = 0, n = 0;
      for (const g in s.P) {
        let on = 0;
        for (let i = 0; i < NF; i++) on += s.cnt(i, g);
        const proj = s.P[g].score + base[g] * left + (k === g ? S.CROWN_BONUS * crownsLeft : 0) + 0.25 * on;
        if (g === f) mine = proj; else { max = Math.max(max, proj); sum += proj; n++; }
      }
      const mw = s.phase === 'play' ? 0.8 : 0.05;
      return mine - 0.5 * max - 0.5 * (sum / n) + mw * s.P[f].markers + (s.P[f].ally ? 0.3 : 0);
    }

    bestExec(s, x, card) {
      const { opts } = S.getOptions(s, x, card);
      if (!opts.length) return s;
      let best = s, bv = -Infinity;
      for (const o of opts) {
        const c = s.clone(); S.apply(c, x, o);
        const v = this.value(c, x) + this.rng() * 1e-3;
        if (v > bv) { bv = v; best = c; }
      }
      return best;
    }

    chooseOption(s, f, card, opts) {
      if (this.rng() < this.eps) return this.pick(opts);
      let best = opts[0], bv = -Infinity;
      for (const o of opts) {
        const c = s.clone(); S.apply(c, f, o);
        const v = this.value(c, f) + this.rng() * 1e-3;
        if (v > bv) { bv = v; best = o; }
      }
      return best;
    }

    // Modstanderen vælger, hvilket af to kort der tages
    chooseCard(s, g, pair) {
      if (this.rng() < this.eps) return Math.floor(this.rng() * 2);
      return this.value(this.bestExec(s, g, pair[0]), g) >= this.value(this.bestExec(s, g, pair[1]), g) ? 0 : 1;
    }

    chooseTurn(s, f) {
      const hand = s.P[f].hand, opps = s.factions.filter((g) => g !== f);
      if (this.rng() < this.eps) {
        const a = Math.floor(this.rng() * hand.length);
        let b = Math.floor(this.rng() * (hand.length - 1)); if (b >= a) b++;
        return { a, b, opp: this.pick(opps), give: s.P[f].markers > 0 && this.rng() < 0.2 ? Math.floor(this.rng() * 2) : null };
      }
      const base = this.value(s, f), cache = new Map();
      const res = (x, c) => { const k = x + c.sym + c.type; if (!cache.has(k)) cache.set(k, this.bestExec(s, x, c)); return cache.get(k); };
      const canPay = s.P[f].markers > 0;
      let best = null, bv = -Infinity;
      for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) for (const o of opps) {
        const ca = hand[a], cb = hand[b];
        const va = this.value(res(o, ca), o), vb = this.value(res(o, cb), o);
        const [tk, kp] = va >= vb ? [ca, cb] : [cb, ca];
        const v = (this.value(res(o, tk), f) - base) + (this.value(res(f, kp), f) - base) + this.rng() * 1e-3;
        if (v > bv) { bv = v; best = { a, b, opp: o, give: null }; }
        if (canPay) {
          for (const give of [0, 1]) {
            const t2 = give === 0 ? ca : cb, k2 = give === 0 ? cb : ca;
            const v2 = (this.value(res(o, t2), f) - base) + (this.value(res(f, k2), f) - base) - 0.8 + this.rng() * 1e-3;
            if (v2 > bv) { bv = v2; best = { a, b, opp: o, give }; }
          }
        }
      }
      return best;
    }

    exchange(s, f, opts) {
      const base = this.value(s, f);
      for (const o of opts) {
        const c = s.clone(); c.P[f].markers -= 2; c.supply += 2; S.apply(c, f, o);
        if (this.value(c, f) > base) return true;
      }
      return false;
    }
  }

  S.AIController = AIController;
})();
