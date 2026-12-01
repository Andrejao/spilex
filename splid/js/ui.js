/* SPLID – skærmen: bræt, pointtavle, hånd, dialoger og log. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const N = (f) => S.FINFO[f].name;
  const C = (i) => S.cellName(i);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (id) => document.getElementById(id);
  const fg = (f) => (f === 'Y' ? '#1A1A1A' : '#FFFFFF');

  // Stier pr. mulighed: hvilke felter man klikker på, i rækkefølge
  function paths(o) {
    switch (o.k) {
      case 'ATK': return [o.src != null ? [o.t, o.src] : [o.t]];
      case 'PLACE': return [[o.c]];
      case 'MOVE': return [[o.a, o.b]];
      case 'SWAP': return [[o.a, o.b], [o.b, o.a]];
      case 'BETRAY': return o.c != null ? [[o.c]] : [];
      default: return [];
    }
  }
  function stepInfo(opts, prefix) {
    const next = new Set(), exact = [];
    for (const o of opts) {
      for (const p of paths(o)) {
        if (p.length < prefix.length) continue;
        let ok = true;
        for (let i = 0; i < prefix.length; i++) if (p[i] !== prefix[i]) { ok = false; break; }
        if (!ok) continue;
        if (p.length === prefix.length) exact.push(o);
        else next.add(p[prefix.length]);
      }
    }
    return { next, exact };
  }

  const UI = {
    game: null,
    human: null,
    pending: null,
    onAgain: null,
    onSetup: null,

    attach(game, human) {
      this.game = game;
      this.human = human;
      this.pending = null;
      $('log').innerHTML = '';
      this.hideModal();
      game.on((t, d) => { if (game === this.game) this.onEvent(t, d); });
      this.render();
    },

    detach() {
      if (this.game) this.game.aborted = true;
      this.game = null;
      this.pending = null;
      this.hideModal();
    },

    onEvent(t, d) {
      if (t === 'log') this.addLog(d);
      else if (t === 'gameOver') { this.render(); this.showGameOver(d); }
      else this.render();
    },

    ask(kind, data) {
      return new Promise((resolve) => {
        const game = this.game;
        this.pending = {
          kind, data, sel: [], prefix: [],
          resolve: (v) => {
            if (this.game !== game) return;
            this.pending = null;
            this.hideModal();
            resolve(v);
            this.render();
          },
        };
        if (kind === 'roundEnd') this.showRoundEnd(data);
        this.render();
        const target = kind === 'option' || kind === 'react' ? $('hint') : $('prompt');
        if (target && kind !== 'roundEnd') target.scrollIntoView({ block: kind === 'option' || kind === 'react' ? 'start' : 'nearest', behavior: 'smooth' });
      });
    },

    // ---------- tegning ----------
    render() {
      if (!this.game) return;
      this.renderStatus();
      this.renderPlayers();
      this.renderBoard();
      this.renderOffer();
      this.renderPrompt();
      this.renderHint();
      this.renderHand();
    },

    renderHint() {
      const pd = this.pending, el = $('hint');
      let t = '';
      if (pd && pd.kind === 'option') t = this.instruction(pd.data, pd.prefix);
      else if (pd && pd.kind === 'react') t = `${N(pd.data.f)} angriber ${C(pd.data.t)}. Vælg din reaktion nedenfor.`;
      el.hidden = !t;
      el.textContent = t;
    },

    renderStatus() {
      const g = this.game;
      $('status').textContent = g.result ? 'Spillet er slut' : g.phase === 'end'
        ? `Runde ${g.round}/${S.ROUNDS} · rundeslut`
        : `Runde ${g.round}/${S.ROUNDS} · omgang ${g.omgang || 1}/4`;
    },

    renderPlayers() {
      const g = this.game;
      const now = g.basePoints();
      const mult = S.roundMult(g.round);
      $('players').innerHTML = g.seating.map((f) => {
        const p = g.P[f];
        const pos = g.order.indexOf(f) + 1;
        const me = f === this.human;
        return `<div class="player${g.current === f ? ' active' : ''}${me ? ' me' : ''}" style="--c:${S.FINFO[f].color}">
          <div class="pl-head">${S.sym(f, 16, S.FINFO[f].color)}<b>${me ? 'Dig' : N(f)}</b><span class="pl-pos" title="Plads i turordenen">${pos}.</span></div>
          <div class="pl-score"><span>${p.score}</span><small title="Point du får nu, hvis runden sluttede">+${now[f] * mult}</small></div>
          <div class="pl-stats">
            <span title="Brikker i puljen">${S.icon('POOL', 14)}${p.pool}</span>
            <span title="Blodhævnsmarkører">${S.icon('BH', 14, '#8C1C1C')}${p.markers}</span>
            <span class="pl-cards" title="Kort på hånden">${p.hand.length} kort</span>
            ${p.ally ? `<span title="Allieret med ${N(p.ally)}">${S.icon('LINK', 14)}${S.sym(p.ally, 12, S.FINFO[p.ally].color)}</span>` : ''}
          </div></div>`;
      }).join('');
    },

    boardMarks() {
      const m = { legal: new Set(), sel: new Set(), target: new Set() };
      const pd = this.pending;
      if (!pd) return m;
      if (pd.kind === 'option') {
        const { next } = stepInfo(pd.data.opts, pd.prefix);
        next.forEach((i) => m.legal.add(i));
        pd.prefix.forEach((i) => m.sel.add(i));
      } else if (pd.kind === 'react') {
        m.target.add(pd.data.t);
        pd.data.ch.support.forEach((i) => m.legal.add(i));
      }
      return m;
    },

    renderBoard() {
      const g = this.game, m = this.boardMarks();
      const last = g.lastCells || new Set();
      let h = '';
      for (let i = 0; i < 16; i++) {
        const c = g.board[i];
        const kind = S.cellKind(i);
        const pts = S.CITADELS.has(i) ? S.CITADEL_POINTS : 1;
        const cls = ['cell', 'k-' + (kind === 'grænse' ? 'graense' : kind)];
        if (m.legal.has(i)) cls.push('legal');
        if (m.sel.has(i)) cls.push('sel');
        if (m.target.has(i)) cls.push('target');
        if (last.has(i)) cls.push('last');
        let pieces = '';
        if (c) {
          const tok = `<span class="token" style="background:${S.FINFO[c.f].color}">${S.sym(c.f, 22, fg(c.f))}</span>`;
          pieces = `<span class="stack n${c.n}">${tok}${c.n === 2 ? tok : ''}</span>`;
        }
        const label = `${C(i)}, ${kind}, ${pts} point` + (c ? `, ${N(c.f)} ${c.n === 2 ? 'fort' : 'enkeltbrik'}` : ', tomt');
        h += `<button class="${cls.join(' ')}" data-cell="${i}" aria-label="${label}"${m.legal.has(i) ? '' : ' tabindex="-1"'}>
          <span class="coord">${C(i)}</span><span class="pts">${pts}</span>${pieces}</button>`;
      }
      $('board').innerHTML = h;
    },

    cardHTML(card, attrs, extra) {
      const f = card.sym;
      const col = f ? S.FINFO[f].color : '#5A1414';
      return `<button class="card${extra || ''}" style="--c:${col};--fg:${f ? fg(f) : '#FFF'}" ${attrs || ''} title="${esc(f ? S.cardText(card) : '')}">
        <span class="card-band">${f ? S.sym(f, 14, f ? fg(f) : '#FFF') : ''}<span>${f ? N(f) : 'Blodhævn'}</span></span>
        <span class="card-icon">${S.icon(card.type, 30, '#1A1A1A', 1.8)}</span>
        <span class="card-name">${card.type === 'ALLY' ? 'Alliance&shy;stød' : S.TYPES[card.type]}</span></button>`;
    },

    renderOffer() {
      const o = this.game.offer, el = $('offer');
      if (!o) { el.innerHTML = ''; el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = `<div class="offer-title">${N(o.from)} giver valget til ${N(o.to)}</div>
        <div class="offer-cards">${o.cards.map((c, i) => `<div class="offer-slot">${this.cardHTML(c, 'disabled', o.taken === i ? ' taken' : '')}
        <small>${o.taken == null ? '' : o.taken === i ? N(o.to) : N(o.from)}</small></div>`).join('')}</div>`;
    },

    renderHand() {
      const g = this.game, pd = this.pending;
      const hand = g.P[this.human].hand;
      const active = pd && pd.kind === 'turn';
      $('hand-title').textContent = `Dine kort (${hand.length})`;
      $('hand').innerHTML = hand.map((c, i) => this.cardHTML(c, `data-card="${i}"${active ? '' : ' disabled'}`, active && pd.sel.includes(i) ? ' selected' : '')).join('')
        || '<p class="muted hand-empty">Ingen kort tilbage i denne runde.</p>';
    },

    instruction(d, prefix) {
      const kinds = new Set(d.opts.map((o) => o.k));
      if (prefix.length === 0) {
        if (d.note === 'exchange') return 'Vælg det felt, du angriber (kun fra dine egne brikker).';
        if (kinds.has('ATK')) return 'Vælg det felt, du vil angribe.';
        if (d.note === 'split') return 'Intet lovligt træk. Vælg et af dine forter, og flyt en brik ud.';
        if (d.note === 'anywhere') return 'Intet lovligt træk. Placer en brik fra din pulje på et valgfrit tomt felt.';
        if (kinds.has('ALLY') || kinds.has('BETRAY')) return kinds.has('BETRAY') ? 'Vælg en alliance, eller klik på et felt hos din allierede for at forråde og fjerne en brik.' : 'Vælg, hvem du indgår alliance med.';
        if (kinds.has('SWAP') || (kinds.has('MOVE') && d.card.type === 'MAN')) return 'Vælg en enkeltbrik, du vil flytte eller bytte.';
        if (kinds.has('MOVE')) return 'Din pulje er tom. Vælg en af dine brikker, du vil flytte.';
        return 'Vælg et felt, hvor du placerer en brik.';
      }
      if (kinds.has('ATK')) return 'Feltet bliver tomt, og din pulje er tom. Vælg den brik, der rykker ind.';
      if (kinds.has('SWAP')) return 'Vælg et tomt nabofelt for at flytte, eller en nabobrik for at bytte.';
      return 'Vælg, hvor brikken skal hen.';
    },

    renderPrompt() {
      const g = this.game, pd = this.pending, el = $('prompt');
      el.className = 'prompt' + (pd ? ' your-turn' : '');
      if (g.result) { el.innerHTML = '<p>Spillet er slut.</p>'; return; }
      if (!pd) {
        el.innerHTML = g.current && g.current !== this.human
          ? `<p><span class="dot" style="background:${S.FINFO[g.current].color}"></span>${N(g.current)} er i gang …</p>`
          : '<p>Venter …</p>';
        return;
      }
      const d = pd.data;
      let h = '';
      switch (pd.kind) {
        case 'turn': {
          if (pd.sel.length < 2) {
            h = `<h3>Din tur</h3><p>Vælg 2 kort fra din hånd. En modstander tager det ene, du udfører det andet.</p>`;
          } else {
            h = `<h3>Hvem skal vælge?</h3><p>Den modstander, du udpeger, tager ét af kortene og udfører det først.</p>
              <div class="btns">${g.factions.filter((f) => f !== this.human).map((f) =>
                `<button class="btn" data-act="opp:${f}" style="--c:${S.FINFO[f].color}">${S.sym(f, 14, S.FINFO[f].color)} ${N(f)} (${g.P[f].score} point)</button>`).join('')}</div>`;
          }
          if (pd.sel.length) {
            const hand = g.P[this.human].hand;
            h += `<ul class="card-help">${pd.sel.map((i) => `<li><b>${esc(S.cardLabel(hand[i]))}:</b> ${esc(S.cardText(hand[i]))}</li>`).join('')}</ul>
              <div class="btns"><button class="btn ghost" data-act="reset">Vælg kort igen</button></div>`;
          }
          break;
        }
        case 'pick':
          h = `<h3>Du skal vælge</h3><p>${N(d.from)} har lagt to kort. Tag ét. ${N(d.from)} udfører det andet bagefter.</p>
            <div class="pick">${d.cards.map((c, i) => `<div>${this.cardHTML(c, `data-act="pick:${i}"`, ' big')}<small>${esc(S.cardText(c))}</small></div>`).join('')}</div>`;
          break;
        case 'option': {
          const btnOpts = d.opts.map((o, i) => [o, i]).filter(([o]) => paths(o).length === 0);
          h = `<h3>Du udfører ${esc(S.cardLabel(d.card))}</h3>${d.card.sym ? `<p class="muted">${esc(S.cardText(d.card))}</p>` : ''}
            <p><b>${this.instruction(d, pd.prefix)}</b></p>`;
          if (btnOpts.length) {
            h += `<div class="btns">${btnOpts.map(([o, i]) => o.k === 'ALLY'
              ? `<button class="btn" data-act="opt:${i}">${S.sym(o.g, 14, S.FINFO[o.g].color)} Alliance med ${N(o.g)}</button>`
              : `<button class="btn" data-act="opt:${i}">Forråd ${N(o.g)} (ingen brik at fjerne)</button>`).join('')}</div>`;
          }
          if (pd.prefix.length) h += `<div class="btns"><button class="btn ghost" data-act="undo">Fortryd</button></div>`;
          break;
        }
        case 'react': {
          const ch = d.ch;
          const mine = ch.defender === this.human;
          h = `<h3>Angreb</h3><p>${N(d.f)} angriber ${C(d.t)}${mine ? ', dit felt' : ` (${N(ch.defender)})`}.</p><div class="btns">`;
          if (ch.cancel) h += `<button class="btn" data-act="react:cancel">Annuller (betal 1 af dine ${g.P[this.human].markers} blodhævn)</button>`;
          ch.support.forEach((c) => { h += `<button class="btn" data-act="react:sup:${c}">Nabostøtte fra ${C(c)}</button>`; });
          h += `<button class="btn ghost" data-act="react:none">Gør ingenting</button></div>`;
          if (ch.support.length) h += `<p class="muted">Nabostøtte: din brik tager slaget og går tilbage i din pulje. Du får 1 blodhævn.</p>`;
          break;
        }
        case 'exchange':
          h = `<h3>Blodhævnsveksling</h3><p>Du har ${g.P[this.human].markers} blodhævn. Vil du betale 2 for et angreb, der ikke kan annulleres?</p>
            <div class="btns"><button class="btn" data-act="ex:yes">Ja, angrib</button><button class="btn ghost" data-act="ex:no">Nej</button></div>`;
          break;
        case 'roundEnd':
          h = `<p>Runde ${d.round} er slut.</p>`;
          break;
      }
      el.innerHTML = h;
    },

    // ---------- klik ----------
    handleClick(e) {
      const pd = this.pending;
      const cellEl = e.target.closest('[data-cell]');
      const cardEl = e.target.closest('[data-card]');
      const actEl = e.target.closest('[data-act]');
      if (actEl) {
        const a = actEl.dataset.act;
        if (a === 'again') { this.onAgain && this.onAgain(); return; }
        if (a === 'setup') { this.onSetup && this.onSetup(); return; }
        if (!pd) return;
        if (a === 'continue' && pd.kind === 'roundEnd') return pd.resolve(true);
        if (pd.kind === 'turn' && a === 'reset') { pd.sel = []; return this.render(); }
        if (pd.kind === 'turn' && a.startsWith('opp:') && pd.sel.length === 2) {
          return pd.resolve({ a: pd.sel[0], b: pd.sel[1], opp: a.slice(4) });
        }
        if (pd.kind === 'pick' && a.startsWith('pick:')) return pd.resolve(Number(a.slice(5)));
        if (pd.kind === 'option' && a.startsWith('opt:')) return pd.resolve(pd.data.opts[Number(a.slice(4))]);
        if (pd.kind === 'option' && a === 'undo') { pd.prefix.pop(); return this.render(); }
        if (pd.kind === 'react') {
          if (a === 'react:cancel') return pd.resolve('cancel');
          if (a === 'react:none') return pd.resolve(null);
          if (a.startsWith('react:sup:')) return pd.resolve({ support: Number(a.slice(10)) });
        }
        if (pd.kind === 'exchange') return pd.resolve(a === 'ex:yes');
        return;
      }
      if (!pd) return;
      if (cardEl && pd.kind === 'turn') {
        const i = Number(cardEl.dataset.card);
        const at = pd.sel.indexOf(i);
        if (at >= 0) pd.sel.splice(at, 1);
        else if (pd.sel.length < 2) pd.sel.push(i);
        else pd.sel = [pd.sel[1], i];
        return this.render();
      }
      if (cellEl) {
        const i = Number(cellEl.dataset.cell);
        if (pd.kind === 'react') {
          if (pd.data.ch.support.includes(i)) pd.resolve({ support: i });
          return;
        }
        if (pd.kind !== 'option') return;
        const { next } = stepInfo(pd.data.opts, pd.prefix);
        if (!next.has(i)) return;
        pd.prefix.push(i);
        const st = stepInfo(pd.data.opts, pd.prefix);
        if (st.exact.length && !st.next.size) return pd.resolve(st.exact[0]);
        this.render();
      }
    },

    // ---------- log og dialoger ----------
    addLog(d) {
      const li = document.createElement('li');
      const col = d.f ? S.FINFO[d.f].color : '#888';
      li.innerHTML = `<span class="dot" style="background:${col}"></span>${esc(d.msg)}`;
      const log = $('log');
      log.prepend(li);
      while (log.children.length > 120) log.lastChild.remove();
    },

    showModal(html) {
      $('modal-box').innerHTML = html;
      $('modal').hidden = false;
      const b = $('modal-box').querySelector('button');
      if (b) b.focus();
    },
    hideModal() { const m = $('modal'); if (m) m.hidden = true; },

    scoreTable(extra) {
      const g = this.game;
      const rows = g.factions.slice().sort((a, b) => g.P[b].score - g.P[a].score);
      return `<table class="score-table"><thead><tr><th>Fraktion</th>${extra ? '<th>Runde</th>' : ''}<th>I alt</th></tr></thead><tbody>
        ${rows.map((f) => `<tr><td>${S.sym(f, 14, S.FINFO[f].color)} ${N(f)}${f === this.human ? ' (dig)' : ''}</td>${extra ? `<td>+${extra[f]}</td>` : ''}<td><b>${g.P[f].score}</b></td></tr>`).join('')}
        </tbody></table>`;
    },

    showRoundEnd(d) {
      const g = this.game;
      const last = d.round === S.ROUNDS;
      this.showModal(`<h2>Runde ${d.round} er slut</h2>${this.scoreTable(d.pts)}
        ${last ? '' : `<p>Turorden i runde ${d.round + 1}: ${g.order.map(N).join(', ')}.${d.round + 1 === S.ROUNDS ? ' <b>Næste runde giver dobbelt point.</b>' : ''}</p>`}
        <div class="btns"><button class="btn" data-act="continue">${last ? 'Se resultatet' : 'Næste runde'}</button></div>`);
    },

    showGameOver(res) {
      const g = this.game;
      const youWon = res.winners.includes(this.human);
      const title = res.winners.length > 1
        ? `Delt sejr: ${res.winners.map(N).join(' og ')}`
        : youWon ? 'Du vandt' : `${N(res.winners[0])} vandt`;
      const tb = res.tieOnPoints && res.winners.length === 1 ? '<p class="muted">Pointlighed, afgjort på citadeller, forter eller blodhævn.</p>' : '';
      this.showModal(`<h2>${title}</h2>${this.scoreTable()}${tb}
        <div class="btns"><button class="btn" data-act="again">Spil igen</button><button class="btn ghost" data-act="setup">Ny opsætning</button></div>`);
      void g;
    },
  };

  S.UI = UI;
})();
