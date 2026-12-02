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
  const IMG = S.IMG || 'img/';
  S.IMG = IMG;
  // Skjoldform (brikker og pladser). SHIELD_BB er samme form i enheder 0-1.
  const SHIELD_BB = 'M0.02,0.02 H0.98 V0.44 C0.98,0.72 0.78,0.9 0.5,1 C0.22,0.9 0.02,0.72 0.02,0.44 Z';
  const shieldD = (x, y, w, h) => `M${(x + w * 0.02).toFixed(1)},${(y + h * 0.02).toFixed(1)}H${(x + w * 0.98).toFixed(1)}V${(y + h * 0.44).toFixed(1)}`
    + `C${(x + w * 0.98).toFixed(1)},${(y + h * 0.72).toFixed(1)} ${(x + w * 0.78).toFixed(1)},${(y + h * 0.9).toFixed(1)} ${(x + w / 2).toFixed(1)},${(y + h).toFixed(1)}`
    + `C${(x + w * 0.22).toFixed(1)},${(y + h * 0.9).toFixed(1)} ${(x + w * 0.02).toFixed(1)},${(y + h * 0.72).toFixed(1)} ${(x + w * 0.02).toFixed(1)},${(y + h * 0.44).toFixed(1)}Z`;

  const View = {
    esc, fg, _n: 0, IMG,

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
          const F = S.FIELDS[i], R = radius(F) + 14, Rb = radius(F) + 16;
          x0 = Math.min(x0, F.x - R); x1 = Math.max(x1, F.x + R); y0 = Math.min(y0, F.y - R); y1 = Math.max(y1, F.y + Rb);
        }
        vb = `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
      }
      const uid = 'b' + (++View._n) + '-';
      let h = `<svg viewBox="${vb}" role="${o.interactive ? 'group' : 'img'}" aria-label="${esc(o.aria || 'Spillebræt med 13 felter')}">`
        + `<defs><clipPath id="${uid}sh" clipPathUnits="objectBoundingBox"><path d="${SHIELD_BB}"/></clipPath></defs>`;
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
        let label = `${F.n}, ${F.pts} point, symbol ${F.sym === '*' ? 'alle' : N(F.sym)}`;
        const parts = g.factions.filter((f) => g.cnt(i, f) > 0).map((f) => `${g.cnt(i, f)} ${S.FINFO[f].adj}`);
        label += parts.length ? ', ' + parts.join(', ') : ', tomt';
        if (o.interactive) h += `<g class="${cls.join(' ')}" data-cell="${i}" role="button" aria-label="${esc(label)}"${legal.has(i) ? ' tabindex="0"' : ''}>`;
        else h += `<g class="${cls.join(' ')}">`;
        h += `<title>${esc(label)}</title><circle cx="${F.x}" cy="${F.y}" r="${R + 5}" class="halo"/>`;
        const cid = `${uid}c${i}`;
        const toks = [];
        for (const f of g.factions) for (let k = 0; k < g.cnt(i, f); k++) toks.push(f);
        const crossAt = new Set();
        for (const c of (o.cross || [])) if (c.cell === i) crossAt.add(toks.indexOf(c.f));
        const spots = [];
        if (F.type === 'krone') {
          // Kongeparret i midten, en guldring med 6 pladser rundt om
          const rin = R - 28, big = rin / 0.46;
          h += `<clipPath id="${cid}"><circle cx="${F.x}" cy="${F.y}" r="${rin}"/></clipPath>`;
          h += `<circle cx="${F.x}" cy="${F.y}" r="${R - 14}" class="gold-ring"/><circle cx="${F.x}" cy="${F.y}" r="${R - 3}" class="gold-line"/><circle cx="${F.x}" cy="${F.y}" r="${rin + 3}" class="gold-line"/>`;
          h += `<image href="${IMG}field-krone.webp" x="${F.x - big}" y="${F.y - big - 4}" width="${2 * big}" height="${2 * big}" clip-path="url(#${cid})" preserveAspectRatio="xMidYMid slice"/>`;
          h += `<circle cx="${F.x}" cy="${F.y}" r="${rin}" class="ink-ring"/>`;
          for (let k = 0; k < F.cap; k++) { const a = (k * 60) * Math.PI / 180; spots.push([F.x + (R - 14) * Math.cos(a), F.y + (R - 14) * Math.sin(a), 20]); }
        } else {
          const art = F.type === 'grænse' ? 'graense' : F.type;
          h += `<clipPath id="${cid}"><circle cx="${F.x}" cy="${F.y}" r="${R}"/></clipPath>`;
          h += `<image href="${IMG}field-${art}.webp" x="${F.x - R}" y="${F.y - R}" width="${2 * R}" height="${2 * R}" clip-path="url(#${cid})" preserveAspectRatio="xMidYMid slice"/>`;
          h += `<rect x="${F.x - R}" y="${F.y + R * 0.12}" width="${2 * R}" height="${R}" class="plate" clip-path="url(#${cid})"/>`;
          const w = F.cap === 4 ? 19 : 21, sp = F.cap === 4 ? 22 : 26, cy = F.y + R * 0.5;
          for (let k = 0; k < F.cap; k++) spots.push([F.x + (k - (F.cap - 1) / 2) * sp, cy, w]);
          if (F.type === 'hjem') h += `<image href="${IMG}arms-${F.home}.webp" x="${F.x - 9}" y="${F.y - R - 7}" width="18" height="21" preserveAspectRatio="xMidYMid meet" class="home-arms"/>`;
        }
        h += `<circle cx="${F.x}" cy="${F.y}" r="${R}" fill="none" stroke="${ctl ? S.FINFO[ctl].color : '#4A3520'}" stroke-width="${ctl ? 6 : 2.5}" class="body"/>`;
        spots.forEach(([cx, cy, w], k) => {
          const hh = w * 1.16, x = cx - w / 2, y = cy - hh / 2;
          if (toks[k]) {
            const f = toks[k];
            h += `<image href="${IMG}piece-${f}.webp" x="${x}" y="${y}" width="${w}" height="${hh}" clip-path="url(#${uid}sh)" preserveAspectRatio="none"/>`
              + `<path d="${shieldD(x, y, w, hh)}" class="piece-edge"/><path d="${shieldD(x, y, w, hh)}" class="piece-col" stroke="${S.FINFO[f].color}"/>`;
            if (crossAt.has(k)) h += `<path d="M${cx - 14} ${cy - 14}L${cx + 14} ${cy + 14}M${cx + 14} ${cy - 14}L${cx - 14} ${cy + 14}" class="xmark"/>`;
          } else {
            h += `<path d="${shieldD(x, y, w, hh)}" class="slot"/>`;
          }
        });
        // Banner under feltet: symbolet, der aktiverer feltet, og pointtallet
        const bw = F.type === 'krone' ? 62 : 54, by = F.y + R + 1;
        h += `<path d="M${F.x - bw / 2 - 7} ${by - 7}L${F.x - bw / 2} ${by - 10}H${F.x + bw / 2}L${F.x + bw / 2 + 7} ${by - 7}L${F.x + bw / 2} ${by + 1}L${F.x + bw / 2} ${by + 10}H${F.x - bw / 2}L${F.x - bw / 2} ${by + 1}Z" class="banner"/>`;
        h += this.symShape(F.sym, F.x - 11, by, 6.5, F.sym === '*' ? '' : S.FINFO[F.sym].color, '#1A1A1A');
        h += `<text x="${F.x + 8}" y="${by + 6}" text-anchor="middle" class="pt">${F.pts}</text>`;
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
        <span class="card-band">${f ? S.sym(f, 13, fg(f)) : ''}<span>${f ? N(f) : 'Blodhævn'}</span></span>
        <span class="card-art"><img src="${IMG}motif-${card.type}.webp" alt="" loading="lazy">${f ? `<img class="card-arms" src="${IMG}arms-${f}.webp" alt="">` : ''}</span>
        <span class="card-name">${card.type === 'ALLY' ? 'Alliance&shy;stød' : S.TYPES[card.type]}</span></button>`;
    },
    arms(f, size) { return `<img class="arms" src="${IMG}arms-${f}.webp" alt="" width="${size}" height="${Math.round(size * 1.17)}">`; },
  };

  S.View = View;
})();
