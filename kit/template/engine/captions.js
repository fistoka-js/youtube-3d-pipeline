// Engine: captions. Groups the storyboard's words into caption lines and highlights the spoken word.
// Moved unchanged from the page's CAPTIONS block (the grouping rules and the 0.08 s word transition are in the CSS).
//  - setStyle(style, caps): sets the caption CSS variables (position, gap, colours, active size) from the captions block.
//  - buildChunks(words, caps): the caption lines. words: [[text, start, end], ...]; caps: the storyboard's captions block.
//  - create({el, chunks, duration}): returns { update(t) }, which shows the right line and highlights the current word.
// Format: a plain script in the browser (window.KIT.captions) and module.exports in Node (the tests).
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.captions = api; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // Sets the caption CSS variables (position, gap, colours, active scale) from the storyboard's captions block.
  function setStyle(style, CAPS) {
    style.setProperty('--cap-bottom', CAPS.bottom_percent + '%');
    style.setProperty('--cap-gap-em', String(CAPS.gap_em));
    style.setProperty('--cap-base-color', CAPS.base_color);
    style.setProperty('--cap-active-color', CAPS.active_color);
    style.setProperty('--cap-active-scale', String(CAPS.active_scale));
  }

  function buildChunks(WORDS, CAPS) {
    const CHUNKS = [];
    let cur = [], chars = 0;
    const flush = () => { if (cur.length) { CHUNKS.push({ words: cur, start: cur[0][1], end: cur[cur.length - 1][2] }); cur = []; chars = 0; } };
    WORDS.forEach((w, i) => {
      const len = w[0].length;
      if (cur.length && (chars + 1 + len > CAPS.max_chars || cur.length >= CAPS.max_words)) flush();
      w.idx = i; cur.push(w); chars += (chars ? 1 : 0) + len;
      if (/[.?!:]$/.test(w[0]) || (/,$/.test(w[0]) && chars >= CAPS.comma_break_min_chars)) flush();
    });
    flush();
    return CHUNKS;
  }

  function create({ el, chunks, duration }) {
    let chunkIdx = -2, spans = [], wordIdx = -2;
    function update(t) {
      let ci = -1; for (let i = chunks.length - 1; i >= 0; i--) if (t >= chunks[i].start - .04) { ci = i; break; }
      if (ci >= 0 && t > chunks[ci].end + .7 && !(ci === chunks.length - 1 && t < duration + .6)) ci = -1;
      if (ci !== chunkIdx) {
        chunkIdx = ci; wordIdx = -2; el.innerHTML = ''; spans = [];
        if (ci >= 0) {
          const line = document.createElement('span'); line.className = 'line';
          chunks[ci].words.forEach(w => { const s = document.createElement('span'); s.className = 'w'; s.textContent = w[0]; line.appendChild(s); spans.push(s); });
          el.appendChild(line);
        }
      }
      if (ci < 0) return;
      const ws = chunks[ci].words; let cw = -1;
      for (let i = 0; i < ws.length; i++) if (t >= ws[i][1]) cw = i;
      if (cw !== wordIdx) { wordIdx = cw; spans.forEach((s, i) => { s.className = 'w' + (i < cw ? ' past' : i === cw ? ' on' : ''); }); }
    }
    return { update };
  }

  return { setStyle, buildChunks, create };
});
