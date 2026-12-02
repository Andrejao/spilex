/* SPLID – fælles tegning af bræt, brikker og kort.
   Bruges både af spillet (ui.js) og af reglerne (regler.html), så grafikken
   er ens begge steder. Funktionerne læser kun spiltilstanden. */
(function () {
  'use strict';
  const S = globalThis.SPLID;
  const N = (f) => S.FINFO[f].name;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fg = (f) => (f === 'Y' ? '#1A1A1A' : '#FFFFFF');
  const radius = (F) => (F.type === 'krone' ? 68 : F.type === 'citadel' ? 52 : 45);

  const View = {
    esc, fg,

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

    // Tegner brættet. Valg (alle valgfri):
    //  legal, sel, last: mængder af felter, der fremhæves
    //  interactive: felterne kan klikkes (spillet)
    //  cells: tegn kun disse felter. edges: tegn stier (standard ja)
    //  crop: liste af felter, som udsnittet zoomer ind på
    //  arrows: [{a, b, kind: 'atk' | 'move', label}]
    //  tags: {felt: tekst}: nummererede mærker
    //  cross: [{cell, f}]: rødt kryds på en brik af fraktionen f i feltet
    //  aria: beskrivelse
    boardSVG(g, o) {
      o = o || {};
      const legal = o.legal || new Set(), sel = o.sel || new Set(), last = o.last || new Set();
      const cells = o.cells || S.FIELDS.map((_, i) => i);
      const show = new Set(cells);
      let vb = '0 0 600 600';
      if (o.crop) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const i of o.crop) {
          const F = S.FIELDS[i], R = radius(F) + 14;
          x0 = Math.min(x0, F.x - R); x1 = Math.max(x1, F.x + R); y0 = Math.min(y0, F.y - R); y1 = Math.max(y1, F.y + R);
        }
        vb = `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
      }
      let h = `<svg viewBox="${vb}" role="${o.interactive ? 'group' : 'img'}" aria-label="${esc(o.aria || 'Spillebræt med 13 felter')}">`;
      if (o.edges !== false) {
        for (const cls of ['path-out', 'path-in']) {
          for (const [a, b] of S.EDGES) {
            if (!show.has(a) || !show.has(b)) continue;
            const A = S.FIELDS[a], B = S.FIELDS[b];
            h += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="${cls}"/>`;
          }
        }
      }
      for (const i of cells) {
        const F = S.FIELDS[i], R = radius(F);
        const ctl = g.controller(i);
        const cls = ['node', 't-' + (F.type === 'grænse' ? 'graense' : F.type)];
        if (legal.has(i)) cls.push('legal');
        if (sel.has(i)) cls.push('sel');
        if (last.has(i)) cls.push('last');
        const fill = F.type === 'krone' ? '#F3E6B8' : F.type === 'citadel' ? '#E2DBC9' : '#FFFFFF';
        const stroke = ctl ? S.FINFO[ctl].color : '#1A1A1A';
        let label = `${F.n}, ${F.pts} point, symbol ${F.sym === '*' ? 'alle' : N(F.sym)}`;
        const parts = g.factions.filter((f) => g.cnt(i, f) > 0).map((f) => `${g.cnt(i, f)} ${S.FINFO[f].adj}`);
        label += parts.length ? ', ' + parts.join(', ') : ', tomt';
        if (o.interactive) h += `<g class="${cls.join(' ')}" data-cell="${i}" role="button" aria-label="${esc(label)}"${legal.has(i) ? ' tabindex="0"' : ''}>`;
        else h += `<g class="${cls.join(' ')}">`;
        h += `<title>${esc(label)}</title><circle cx="${F.x}" cy="${F.y}" r="${R + 5}" class="halo"/>`;
        h += `<circle cx="${F.x}" cy="${F.y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${ctl ? 6 : 3}" class="body"/>`;
        if (F.type === 'hjem') h += `<circle cx="${F.x}" cy="${F.y}" r="${R - 3}" fill="${S.FINFO[F.home].color}" opacity=".2"/>`;
        const sy = F.y - R * 0.6;
        h += this.symShape(F.sym, F.x - 12, sy, 9, F.sym === '*' ? '' : S.FINFO[F.sym].color, '#1A1A1A');
        h += `<text x="${F.x + 14}" y="${sy + 5}" class="pt">${F.pts}p</text>`;
        const cols = F.cap === 6 ? 3 : F.cap === 4 ? 2 : 3, rows = Math.ceil(F.cap / cols);
        const sp = 27, y0 = F.y + 6 - ((rows - 1) * sp) / 2 + (rows === 1 ? 4 : 0);
        const toks = [];
        for (const f of g.factions) for (let k = 0; k < g.cnt(i, f); k++) toks.push(f);
        const crossAt = new Set();
        for (const c of (o.cross || [])) if (c.cell === i) crossAt.add(toks.indexOf(c.f));
        for (let k = 0; k < F.cap; k++) {
          const r = Math.floor(k / cols), c = k % cols;
          const inRow = Math.min(cols, F.cap - r * cols);
          const cx = F.x + (c - (inRow - 1) / 2) * sp, cy = y0 + r * sp;
          if (toks[k]) {
            const f = toks[k];
            h += `<circle cx="${cx}" cy="${cy}" r="12" fill="${S.FINFO[f].color}" stroke="#1A1A1A" stroke-width="2"/>${this.symShape(f, cx, cy, 5, fg(f))}`;
            if (crossAt.has(k)) h += `<path d="M${cx - 15} ${cy - 15}L${cx + 15} ${cy + 15}M${cx + 15} ${cy - 15}L${cx - 15} ${cy + 15}" class="xmark"/>`;
          } else {
            h += `<circle cx="${cx}" cy="${cy}" r="11" class="slot"/>`;
          }
        }
        h += '</g>';
      }
      for (const ar of (o.arrows || [])) {
        const A = S.FIELDS[ar.a], B = S.FIELDS[ar.b];
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const x1 = A.x + ux * (radius(A) + 8), y1 = A.y + uy * (radius(A) + 8);
        const x2 = B.x - ux * (radius(B) + 8), y2 = B.y - uy * (radius(B) + 8);
        const hx = x2 - ux * 18, hy = y2 - uy * 18, px = -uy * 11, py = ux * 11;
        const head = `${x2},${y2} ${hx + px},${hy + py} ${hx - px},${hy - py}`;
        h += `<g class="arrow ${ar.kind || 'move'}"><line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" class="a-out"/><polygon points="${head}" class="a-out-h"/>`
          + `<line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}" class="a-in"/><polygon points="${head}" class="a-in-h"/>`;
        if (ar.label) h += `<circle cx="${(x1 + x2) / 2}" cy="${(y1 + y2) / 2}" r="13" class="a-lab"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + 6}" text-anchor="middle" class="a-txt">${esc(ar.label)}</text>`;
        h += '</g>';
      }
      for (const [i, txt] of Object.entries(o.tags || {})) {
        const F = S.FIELDS[i], R = radius(F);
        const tx = F.x + R * 0.98, ty = F.y - R * 0.98;
        h += `<g class="tag"><circle cx="${tx}" cy="${ty}" r="15"/><text x="${tx}" y="${ty + 6}" text-anchor="middle">${esc(txt)}</text></g>`;
      }
      return h + '</svg>';
    },

    cardHTML(card, attrs, extra) {
      const f = card.sym;
      const col = f ? S.FINFO[f].color : '#5A1414';
      return `<button class="card${extra || ''}" style="--c:${col};--fg:${f ? fg(f) : '#FFF'}" ${attrs || ''} title="${esc(f ? S.cardText(card) : '')}">
        <span class="card-band">${f ? S.sym(f, 14, fg(f)) : ''}<span>${f ? N(f) : 'Blodhævn'}</span></span>
        <span class="card-icon">${S.icon(card.type, 30, '#1A1A1A', 1.8)}</span>
        <span class="card-name">${card.type === 'ALLY' ? 'Alliance&shy;stød' : S.TYPES[card.type]}</span></button>`;
    },
  };

  S.View = View;
})();
