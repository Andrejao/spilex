/* SPLID – opstart, indstillinger og nyt spil */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const UI = S.UI;
  const $ = (id) => document.getElementById(id);
  const SPEED = { fast: 300, normal: 900, slow: 1600 };
  const KEY = 'splid-settings';

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function saveSettings(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ingen lagring */ }
  }

  function readForm() {
    const form = $('setup-form');
    const val = (name) => (form.querySelector(`[name="${name}"]:checked`) || {}).value;
    return { faction: val('faction') || 'random', opponents: Number(val('opponents') || 3), level: val('level') || 'normal', speed: val('speed') || 'normal' };
  }
  function writeForm(s) {
    const form = $('setup-form');
    for (const [k, v] of Object.entries(s)) {
      const el = form.querySelector(`[name="${k}"][value="${v}"]`);
      if (el) el.checked = true;
    }
  }

  let lastSettings = null;

  function startGame(cfg) {
    lastSettings = cfg;
    saveSettings(cfg);
    UI.detach();
    const human = cfg.faction === 'random' ? S.FACTIONS[Math.floor(Math.random() * 4)] : cfg.faction;
    let factions = S.FACTIONS.slice();
    if (cfg.opponents === 2) {
      const others = factions.filter((f) => f !== human);
      const drop = others[Math.floor(Math.random() * others.length)];
      factions = factions.filter((f) => f !== drop);
    }
    const controllers = factions.map((f) => (f === human ? new S.HumanController(UI) : new S.AIController(cfg.level)));
    const game = new S.Game(factions, controllers, { delay: SPEED[cfg.speed] || 900 });
    $('setup').hidden = true;
    $('game').hidden = false;
    UI.attach(game, human);
    game.play().catch((e) => {
      console.error(e);
      UI.showModal(`<h2>Der opstod en fejl</h2><p>${String(e.message || e)}</p><div class="btns"><button class="btn" data-act="setup">Tilbage</button></div>`);
    });
  }

  function showSetup() {
    UI.detach();
    $('game').hidden = true;
    $('setup').hidden = false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    writeForm(Object.assign({ faction: 'random', opponents: 3, level: 'normal', speed: 'normal' }, loadSettings()));
    $('setup-form').addEventListener('submit', (e) => { e.preventDefault(); startGame(readForm()); });
    $('btn-new').addEventListener('click', () => {
      if (!UI.game || UI.game.result || confirm('Afbryd spillet og start forfra?')) showSetup();
    });
    document.addEventListener('click', (e) => UI.handleClick(e));
    UI.onAgain = () => startGame(lastSettings || readForm());
    UI.onSetup = showSetup;
  });
})();
