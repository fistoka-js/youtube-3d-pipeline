// Engine: chapter tags, the small label at the top of the picture (a short line of capitals).
// Shown only when the storyboard says chapter_tags is true (see kit/README.md, "Chapter tag line"). Moved unchanged from
// the page's chapter tag block.
//  - setStyle(style, caps): sets the CSS position of the tag line from the storyboard's captions block.
//  - create({el, chapters, show}): returns { update(t) }. With show false the line stays hidden and nothing is drawn.
// Format: a plain script in the browser (window.KIT.chapters) and module.exports in Node (the tests).
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.chapters = api; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function setStyle(style, caps) {
    style.setProperty('--tag-top', caps.tag_top_percent + '%');
  }

  function create({ el, chapters, show }) {
    const TAGS = chapters.map(c => [c.start, c.end, c.text]);
    let tagIdx = -2;
    el.classList.toggle('hide', !show);   // hidden with display:none when chapter_tags is false
    function update(t) {
      if (!show) return;                  // hidden: no text, no opacity, nothing to draw
      let idx = -1; for (let i = 0; i < TAGS.length; i++) if (t >= TAGS[i][0] && t < TAGS[i][1]) { idx = i; break; }
      if (idx !== tagIdx) { tagIdx = idx; el.textContent = idx >= 0 ? TAGS[idx][2] : ''; }
      if (idx < 0) { el.style.opacity = 0; return; }
      const [a, b] = TAGS[idx], o = Math.min(1, (t - a) / .3, (b - t) / .25);
      el.style.opacity = Math.max(0, o).toFixed(3);
      el.style.transform = `translateY(${(1 - Math.max(0, Math.min(1, (t - a) / .3))) * -8}px)`;
    }
    return { update };
  }

  return { setStyle, create };
});
