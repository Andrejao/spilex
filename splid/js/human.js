/* SPLID – menneskelig spiller. Hver beslutning sendes videre til skærmen,
   som svarer, når spilleren har klikket. */
(function () {
  'use strict';
  const S = globalThis.SPLID;

  class HumanController {
    constructor(ui) {
      this.ui = ui;
      this.isHuman = true;
    }
    chooseTurn(s, f) { return this.ui.ask('turn', { f }); }
    chooseCard(s, g, pair, from) { return this.ui.ask('pick', { cards: pair, from }); }
    chooseOption(s, f, card, opts, note) { return this.ui.ask('option', { f, card, opts, note }); }
    react(s, g, f, t, ch) { return this.ui.ask('react', { g, f, t, ch }); }
    exchange(s, f, opts) { return this.ui.ask('exchange', { f, opts }); }
    roundEnd(s, info) { return this.ui.ask('roundEnd', info); }
  }

  S.HumanController = HumanController;
})();
