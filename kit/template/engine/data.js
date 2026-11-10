// Engine: storyboard data. Reads window.STORYBOARD (set by the build or by the renderer and regression tools), checks the
// fields the page needs, and shows the error box when something is missing or has the wrong kind of value.
// Result: window.KIT.data = { ok, problems, sb, META, CAPS, WORDS, DURATION, SHOW_TAGS, CHAPTERS }.
// When ok is false, nothing else starts (core.js checks it). The page never reads a field it did not check here.
(function () {
  'use strict';
  window.KIT = window.KIT || {};

  const SB = window.STORYBOARD || null;
  // Every field the page reads, as a dotted path, with the kind of value it must hold:
  //   number = a finite number, text = a non-empty string, list = a non-empty array.
  // A partial or wrong-typed storyboard gets the message box below, not a raw TypeError.
  const SB_REQUIRED = {
    'meta.title': 'text', 'meta.audio': 'text', 'meta.duration': 'number', 'meta.fps': 'number',
    'meta.canvas.width': 'number', 'meta.canvas.height': 'number',
    'captions.max_words': 'number', 'captions.max_chars': 'number', 'captions.comma_break_min_chars': 'number',
    'captions.active_scale': 'number', 'captions.gap_em': 'number', 'captions.bottom_percent': 'number',
    'captions.tag_top_percent': 'number', 'captions.base_color': 'text', 'captions.active_color': 'text',
    'words': 'list', 'chapters': 'list',
    'sets.A': 'number', 'sets.S': 'number', 'sets.L': 'number', 'sets.T': 'number', 'sets.P': 'number',
  };
  // Every item of those lists needs these fields, of these kinds.
  const SB_ITEMS = {
    words: { text: 'text', start: 'number', end: 'number' },
    chapters: { text: 'text', start: 'number', end: 'number' },
  };
  const KIND_OK = {
    number: v => typeof v === 'number' && Number.isFinite(v),
    text: v => typeof v === 'string' && v.trim() !== '',
    list: v => Array.isArray(v) && v.length > 0,
  };
  const KIND_NAME = { number: 'a number', text: 'text', list: 'a non-empty list' };
  const sbValue = path => path.split('.').reduce((o, k) => (o !== null && typeof o === 'object' ? o[k] : undefined), SB);

  // Returns one message per problem (an empty list = the storyboard is usable).
  function sbProblems() {
    if (SB === null) return ['window.STORYBOARD is missing'];
    const out = [];
    for (const [p, kind] of Object.entries(SB_REQUIRED)) {
      const v = sbValue(p);
      if (v === undefined || v === null) out.push(`"${p}" is missing`);
      else if (!KIND_OK[kind](v)) out.push(`"${p}" has the wrong type (expected ${KIND_NAME[kind]})`);
    }
    for (const [p, spec] of Object.entries(SB_ITEMS)) {
      const list = sbValue(p);
      if (!Array.isArray(list)) continue;  // the list itself is already reported above
      const bad = list.findIndex(it => it === null || typeof it !== 'object' ||
        Object.entries(spec).some(([k, kind]) => !KIND_OK[kind](it[k])));
      if (bad >= 0) out.push(`"${p}[${bad}]" has a missing or wrong-type field (needs text, start and end)`);
    }
    // chapter_tags is optional (left out = false). Only true or false is allowed; null, text and numbers are refused.
    if (SB.chapter_tags !== undefined && typeof SB.chapter_tags !== 'boolean') {
      out.push('"chapter_tags" has the wrong type (expected true or false)');
    }
    // stars is optional (left out = true = the chameleon stars are drawn). Only true or false is allowed.
    if (SB.stars !== undefined && typeof SB.stars !== 'boolean') {
      out.push('"stars" has the wrong type (expected true or false)');
    }
    return out;
  }

  const problems = sbProblems();
  if (problems.length) {
    const box = document.getElementById('msg');
    // No storyboard at all gets one heading; a storyboard that is present but has a bad field gets another.
    const heading = SB === null ? 'No storyboard data loaded.' : 'Storyboard data is invalid.';
    box.innerHTML = '<b>' + heading + '</b><br>' + problems.join('<br>') +
      '<br>Open this page through the kit build (kit/build/chameleon.html) or the renderer (kit/tools/render.cjs --storyboard ...).';
    box.style.display = 'block';
    document.getElementById('center').classList.add('hide');
    window.KIT.data = { ok: false, problems };
    // Stop this script with the same error text the page had before stage 2 (the message box above is what Jacob sees).
    throw new Error('storyboard data missing: ' + problems.join('; '));
  } else {
    window.KIT.data = {
      ok: true,
      problems,
      sb: SB,
      META: SB.meta,
      CAPS: SB.captions,
      WORDS: SB.words.map(w => [w.text, w.start, w.end]),   // [text, start, end], the shape the caption code uses
      DURATION: SB.meta.duration,
      // Chapter tag line switch (top-level chapter_tags). Left out = false = the line is hidden (see README).
      SHOW_TAGS: SB.chapter_tags === true,
      // Star switch (top-level stars). Left out = true = the 1,200 stars are drawn, as before (see README, "Stars").
      STARS: SB.stars !== false,
      CHAPTERS: SB.chapters,
    };
  }
})();
