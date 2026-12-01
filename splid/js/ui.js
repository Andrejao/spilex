/* SPLID – skærmen: bræt, pointtavle, hånd, dialoger og log. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const N = (f) => S.FINFO[f].name;
  const C = (i) => S.cellName(i);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (id) => document.getElementById(id);
  const fg = (f) => (f === 'Y' ? '#1A1A1A' : '#FFFFFF');

  // Stier pr. mulighed: hvad man vælger, i rækkefølge (felter er tal, andre valg er tekst)
  function paths(o) {
    switch (o.k) {
      case 'ATK': return [o.src != null ? [o.t, 'e:' + o.e, o.src] : [o.t, 'e:' + o.e]];
      case 'PLACE': return [[o.c]];
      case 'MOVE': return [o.n === 1 ? [o.a, o.b] : [o.a, o.b, 'n2']];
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
        const target = kind === 'option' ? $('hint') : $('prompt');
        if (target && kind !== 'roundEnd') target.scrollIntoView({ block: kind === 'option' ? 'start' : 'nearest', behavior: 'smooth' });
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
      el.hidden = !t;
      el.textContent = t;
    },

    renderStatus() {
      const g = this.game;
      const k = g.controller(0);
      $('status').textContent = g.result ? 'Spillet er slut' : (g.phase === 'end'
        ? `Runde ${g.round}/${S.ROUNDS} · rundeslut`
        : `Runde ${g.round}/${S.ROUNDS} · omgang ${g.omgang || 1}/${S.HAND / 2}`) + (g.result ? '' : ` · Kronen: ${k ? N(k) : 'ingen'}`);
    },

    renderPlayers() {
      const g = this.game;
      const now = g.roundPoints();
      const crown = g.controller(0);
      $('players').innerHTML = g.seating.map((f) => {
        const p = g.P[f];
        const pos = g.order.indexOf(f) + 1;
        const me = f === this.human;
        return `<div class="player${g.current === f ? ' active' : ''}${me ? ' me' : ''}" style="--c:${S.FINFO[f].color}">
          <div class="pl-head">${S.sym(f, 16, S.FINFO[f].color)}<b>${me ? 'Dig' : N(f)}</b>${crown === f ? '<span class="crown" title="Kontrollerer Kronen">♛</span>' : ''}<span class="pl-pos" title="Plads i turordenen">${pos}.</span></div>
          <div class="pl-score"><span>${p.score}</span><small title="Point du får nu, hvis runden sluttede">+${now[f]}</small></div>
          <div class="pl-stats">
            <span title="Brikker i puljen">${S.icon('POOL', 14)}${p.pool}</span>
            <span title="Blodhævnsmarkører">${S.icon('BH', 14, '#8C1C1C')}${p.markers}</span>
            <span class="pl-cards" title="Kort på hånden">${p.hand.length} kort</span>
            ${p.ally ? `<span title="Allieret med ${N(p.ally)}">${S.icon('LINK', 14)}${S.sym(p.ally, 12, S.FINFO[p.ally].color)}</span>` : ''}
          </div></div>`;
      }).join('');
    },

    boardMarks() {
      const m = { legal: new Set(), sel: new Set() };
      const pd = this.pending;
      if (pd && pd.kind === 'option') {
        const { next } = stepInfo(pd.data.opts, pd.prefix);
        next.forEach((i) => { if (typeof i === 'number') m.legal.add(i); });
        pd.prefix.forEach((i) => { if (typeof i === 'number') m.sel.add(i); });
      }
      return m;
    },

    symShape(f, cx, cy, r, color, stroke) {
      const st = stroke ? ` stroke="${stroke}" stroke-width="1.5"` : '';
      if (f === '*') {
        const pts = [];
        for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r * 1.15, a = -Math.PI / 2 + k * Math.PI / 5; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); }
        return `<polygon points="${pts.join(' ')}" fill="#8A6500"${st}/>`;
      }
      if (f === 'Y') return `<polygon points="${cx},${cy - r} ${cx + r},${cy + r * 0.85} ${cx - r},${cy + r * 0.85}" fill="${color}"${st}/>`;
      if (f === 'B') return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"${st}/>`;
      if (f === 'R') return `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="${color}"${st}/>`;
      return `<path d="M${cx - r * 0.8} ${cy - r * 0.8}L${cx + r * 0.8} ${cy + r * 0.8}M${cx + r * 0.8} ${cy - r * 0.8}L${cx - r * 0.8} ${cy + r * 0.8}" stroke="${color}" stroke-width="${r * 0.7}" stroke-linecap="round"/>`;
    },

    renderBoard() {
      const g = this.game, m = this.boardMarks();
      const last = g.lastCells || new Set();
      let h = '<svg viewBox="0 0 600 600" role="group" aria-label="Spillebræt med 13 felter">';
      for (const [a, b] of S.EDGES) {
        const A = S.FIELDS[a], B = S.FIELDS[b];
        h += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="path-out"/>`;
      }
      for (const [a, b] of S.EDGES) {
        const A = S.FIELDS[a], B = S.FIELDS[b];
        h += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="path-in"/>`;
      }
      for (let i = 0; i < S.NF; i++) {
        const F = S.FIELDS[i];
        const R = F.type === 'krone' ? 68 : F.type === 'citadel' ? 52 : 45;
        const ctl = g.controller(i);
        const cls = ['node', 't-' + (F.type === 'grænse' ? 'graense' : F.type)];
        if (m.legal.has(i)) cls.push('legal');
        if (m.sel.has(i)) cls.push('sel');
        if (last.has(i)) cls.push('last');
        const fill = F.type === 'krone' ? '#F3E6B8' : F.type === 'citadel' ? '#E2DBC9' : '#FFFFFF';
        const stroke = ctl ? S.FINFO[ctl].color : '#1A1A1A';
        let label = `${F.n}, ${F.pts} point, symbol ${F.sym === '*' ? 'alle' : N(F.sym)}`;
        const parts = g.factions.filter((f) => g.cnt(i, f) > 0).map((f) => `${g.cnt(i, f)} ${S.FINFO[f].adj}`);
        label += parts.length ? ', ' + parts.join(', ') : ', tomt';
        h += `<g class="${cls.join(' ')}" data-cell="${i}" role="button" aria-label="${esc(label)}"${m.legal.has(i) ? ' tabindex="0"' : ''}><title>${esc(label)}</title>`;
        h += `<circle cx="${F.x}" cy="${F.y}" r="${R + 5}" class="halo"/>`;
        h += `<circle cx="${F.x}" cy="${F.y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${ctl ? 6 : 3}" class="body"/>`;
        if (F.type === 'hjem') h += `<circle cx="${F.x}" cy="${F.y}" r="${R - 3}" fill="${S.FINFO[F.home].color}" opacity=".2"/>`;
        // symbol og point
        const sy = F.y - R * 0.6;
        h += this.symShape(F.sym, F.x - 12, sy, 9, F.sym === '*' ? '' : S.FINFO[F.sym].color, '#1A1A1A');
        h += `<text x="${F.x + 14}" y="${sy + 5}" class="pt">${F.pts}p</text>`;
        // pladser og brikker
        const cols = F.cap === 6 ? 3 : F.cap === 4 ? 2 : 3, rows = Math.ceil(F.cap / cols);
        const sp = 27, y0 = F.y + 6 - ((rows - 1) * sp) / 2 + (rows === 1 ? 4 : 0);
        const toks = [];
        for (const f of g.factions) for (let k = 0; k < g.cnt(i, f); k++) toks.push(f);
        for (let k = 0; k < F.cap; k++) {
          const r = Math.floor(k / cols), c = k % cols;
          const inRow = Math.min(cols, F.cap - r * cols);
          const cx = F.x + (c - (inRow - 1) / 2) * sp, cy = y0 + r * sp;
          if (toks[k]) {
            const f = toks[k];
            h += `<circle cx="${cx}" cy="${cy}" r="12" fill="${S.FINFO[f].color}" stroke="#1A1A1A" stroke-width="2"/>${this.symShape(f, cx, cy, 5, fg(f))}`;
          } else {
            h += `<circle cx="${cx}" cy="${cy}" r="11" class="slot"/>`;
          }
        }
        h += '</g>';
      }
      h += '</svg>';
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
      el.innerHTML = `<div class="offer-title">${o.paid ? `${N(o.from)} betaler 1 blodhævn og bestemmer, at ${N(o.to)} får det valgte kort` : `${N(o.from)} giver valget til ${N(o.to)}`}</div>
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
      const last = prefix[prefix.length - 1];
      if (kinds.has('ATK')) {
        if (prefix.length === 0) return d.note === 'exchange' ? 'Vælg det felt, du angriber (kun fra felter, hvor du har en brik eller står ved siden af).' : 'Vælg det felt, du vil angribe.';
        if (typeof last === 'string') return 'Vælg, hvilken brik du fjerner, hvis flere fraktioner står her.';
        return 'Vælg, hvilken af dine brikker der rykker ind i feltet.';
      }
      if (kinds.has('ALLY') || kinds.has('BETRAY')) return kinds.has('BETRAY') ? 'Vælg en alliance nedenfor, eller klik på et felt hos din allierede for at forråde og fjerne en brik.' : 'Vælg, hvem du indgår alliance med.';
      if (kinds.has('MOVE')) {
        if (prefix.length === 0) return d.card.type === 'MAN' ? 'Vælg et felt, du flytter brikker fra.' : 'Din pulje er tom. Vælg et felt, du flytter en brik fra.';
        if (prefix.length === 1) return 'Vælg feltet, de skal flyttes til.';
        return 'Vælg, hvor mange brikker du flytter.';
      }
      if (d.note === 'fallback') return 'Intet at angribe. Vælg et felt, hvor du placerer en brik i stedet.';
      return 'Vælg et felt, hvor du placerer en brik.';
    },

    tokenLabel(t, d) {
      if (t === 'n2') return 'Flyt 2 brikker';
      if (typeof t === 'string' && t.startsWith('e:')) { const e = t.slice(2); return `${S.sym(e, 14, S.FINFO[e].color)} Fjern en ${S.FINFO[e].adj} brik`; }
      void d;
      return String(t);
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
      const me = g.P[this.human];
      let h = '';
      switch (pd.kind) {
        case 'turn': {
          const hand = me.hand;
          if (pd.sel.length < 2) {
            h = `<h3>Din tur</h3><p>Vælg 2 kort fra din hånd. En modstander tager det ene, du udfører det andet.</p>`;
          } else if (!pd.opp) {
            h = `<h3>Hvem skal vælge?</h3><p>Den modstander, du udpeger, tager ét af kortene og udfører det først.</p>
              <div class="btns">${g.factions.filter((f) => f !== this.human).map((f) =>
                `<button class="btn" data-act="opp:${f}" style="--c:${S.FINFO[f].color}">${S.sym(f, 14, S.FINFO[f].color)} ${N(f)} (${g.P[f].score} point)</button>`).join('')}</div>`;
          } else {
            const A = hand[pd.sel[0]], B = hand[pd.sel[1]];
            h = `<h3>Hvem bestemmer kortet?</h3><p>Du har ${me.markers} blodhævn. For 1 blodhævn bestemmer du selv, hvilket kort ${N(pd.opp)} får.</p>
              <div class="btns"><button class="btn ghost" data-act="give:none">Lad ${N(pd.opp)} vælge</button>
              <button class="btn" data-act="give:0">${S.icon('BH', 14, '#fff')} ${N(pd.opp)} får ${esc(S.cardLabel(A))}</button>
              <button class="btn" data-act="give:1">${S.icon('BH', 14, '#fff')} ${N(pd.opp)} får ${esc(S.cardLabel(B))}</button></div>`;
          }
          if (pd.sel.length) {
            h += `<ul class="card-help">${pd.sel.map((i) => `<li><b>${esc(S.cardLabel(hand[i]))}:</b> ${esc(S.cardText(hand[i]))}</li>`).join('')}</ul>
              <div class="btns"><button class="btn ghost" data-act="reset">Vælg kort igen</button></div>`;
          }
          break;
        }
        case 'pick':
          h = `<h3>Du skal vælge</h3><p>${N(d.from)} har lagt to kort. Tag ét og udfør det først. ${N(d.from)} udfører det andet.</p>
            <div class="pick">${d.cards.map((c, i) => `<div>${this.cardHTML(c, `data-act="pick:${i}"`, ' big')}<small>${esc(S.cardText(c))}</small></div>`).join('')}</div>`;
          break;
        case 'option': {
          const st = stepInfo(d.opts, pd.prefix);
          const btnOpts = pd.prefix.length ? [] : d.opts.map((o, i) => [o, i]).filter(([o]) => paths(o).length === 0);
          h = `<h3>Du udfører ${esc(S.cardLabel(d.card))}</h3>${d.card.sym ? `<p class="muted">${esc(S.cardText(d.card))}</p>` : ''}
            <p><b>${this.instruction(d, pd.prefix)}</b></p>`;
          if (btnOpts.length) {
            h += `<div class="btns">${btnOpts.map(([o, i]) => o.k === 'ALLY'
              ? `<button class="btn" data-act="opt:${i}">${S.sym(o.g, 14, S.FINFO[o.g].color)} Alliance med ${N(o.g)}</button>`
              : `<button class="btn" data-act="opt:${i}">Forråd ${N(o.g)} (ingen brik at fjerne)</button>`).join('')}</div>`;
          }
          const toks = [...st.next].filter((x) => typeof x === 'string');
          if (toks.length || (st.exact.length && st.next.size)) {
            h += '<div class="btns">';
            if (st.exact.length && st.next.size) h += `<button class="btn" data-act="exact">${st.exact[0].k === 'MOVE' ? 'Flyt 1 brik' : 'Bekræft'}</button>`;
            h += toks.map((t) => `<button class="btn" data-act="tok:${t}">${this.tokenLabel(t, d)}</button>`).join('');
            h += '</div>';
          }
          if (pd.prefix.length) h += `<div class="btns"><button class="btn ghost" data-act="undo">Fortryd</button></div>`;
          break;
        }
        case 'exchange':
          h = `<h3>Blodhævnsveksling</h3><p>Du har ${me.markers} blodhævn. Vil du betale 2 for et ekstra angreb?</p>
            <div class="btns"><button class="btn" data-act="ex:yes">Ja, angrib</button><button class="btn ghost" data-act="ex:no">Nej</button></div>`;
          break;
        case 'roundEnd':
          h = `<p>Runde ${d.round} er slut.</p>`;
          break;
      }
      el.innerHTML = h;
    },

    // ---------- klik ----------
    advance(pd, tok) {
      pd.prefix.push(tok);
      for (;;) {
        const st = stepInfo(pd.data.opts, pd.prefix);
        if (st.exact.length === 1 && !st.next.size) return pd.resolve(st.exact[0]);
        if (!st.exact.length && st.next.size === 1) { pd.prefix.push([...st.next][0]); continue; }
        break;
      }
      this.render();
    },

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
        if (pd.kind === 'turn') {
          if (a === 'reset') { pd.sel = []; pd.opp = null; return this.render(); }
          if (a.startsWith('opp:') && pd.sel.length === 2) {
            pd.opp = a.slice(4);
            if (this.game.P[this.human].markers > 0) return this.render();
            return pd.resolve({ a: pd.sel[0], b: pd.sel[1], opp: pd.opp, give: null });
          }
          if (a.startsWith('give:') && pd.opp) {
            const v = a.slice(5);
            return pd.resolve({ a: pd.sel[0], b: pd.sel[1], opp: pd.opp, give: v === 'none' ? null : Number(v) });
          }
        }
        if (pd.kind === 'pick' && a.startsWith('pick:')) return pd.resolve(Number(a.slice(5)));
        if (pd.kind === 'option') {
          if (a.startsWith('opt:')) return pd.resolve(pd.data.opts[Number(a.slice(4))]);
          if (a === 'undo') { pd.prefix.pop(); while (pd.prefix.length && typeof pd.prefix[pd.prefix.length - 1] === 'string') pd.prefix.pop(); return this.render(); }
          if (a === 'exact') return pd.resolve(stepInfo(pd.data.opts, pd.prefix).exact[0]);
          if (a.startsWith('tok:')) return this.advance(pd, a.slice(4));
        }
        if (pd.kind === 'exchange') return pd.resolve(a === 'ex:yes');
        return;
      }
      if (!pd) return;
      if (cardEl && pd.kind === 'turn') {
        const i = Number(cardEl.dataset.card);
        const at = pd.sel.indexOf(i);
        pd.opp = null;
        if (at >= 0) pd.sel.splice(at, 1);
        else if (pd.sel.length < 2) pd.sel.push(i);
        else pd.sel = [pd.sel[1], i];
        return this.render();
      }
      if (cellEl && pd.kind === 'option') {
        const i = Number(cellEl.dataset.cell);
        const { next } = stepInfo(pd.data.opts, pd.prefix);
        if (!next.has(i)) return;
        this.advance(pd, i);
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
      const crown = d.crown ? `${N(d.crown)} kontrollerer Kronen og starter næste runde.` : 'Ingen kontrollerer Kronen.';
      this.showModal(`<h2>Runde ${d.round} er slut</h2>${this.scoreTable(d.pts)}
        ${last ? '' : `<p>${crown}</p><p>Turorden i runde ${d.round + 1}: ${(d.next || g.order).map(N).join(', ')}.${d.round + 1 === S.ROUNDS ? ' <b>Næste runde giver dobbelt point.</b>' : ''}</p>`}
        <div class="btns"><button class="btn" data-act="continue">${last ? 'Se resultatet' : 'Næste runde'}</button></div>`);
    },

    showGameOver(res) {
      const youWon = res.winners.includes(this.human);
      const title = res.winners.length > 1
        ? `Delt sejr: ${res.winners.map(N).join(' og ')}`
        : youWon ? 'Du vandt' : `${N(res.winners[0])} vandt`;
      const tb = res.tieOnPoints && res.winners.length === 1 ? '<p class="muted">Lige point. Afgjort på flest kontrollerede felter, derefter flest brikker på brættet.</p>' : '';
      this.showModal(`<h2>${title}</h2>${this.scoreTable()}${tb}
        <div class="btns"><button class="btn" data-act="again">Spil igen</button><button class="btn ghost" data-act="setup">Ny opsætning</button></div>`);
    },
  };

  S.UI = UI;
})();
