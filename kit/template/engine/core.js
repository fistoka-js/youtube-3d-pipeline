// Engine: core. Starts the page: loads three.js, makes the renderer, scene and camera, builds the chameleon scene,
// the captions and the chapter tags, and runs the player (audio clock, play button, keyboard, scrubbing).
//  - window.__renderAt(t) draws the frame at time t (seconds). The renderer and the regression tools use it for frame grabs.
//  - Without __renderAt the page draws from the audio clock, as before.
// Order of start-up is the same as the page had before the split: data check, three.js, renderer, scene, captions, tags.
// Format: a plain script that sets window.KIT.core. It runs KIT.core.boot() once, from the page's last script tag.
(function () {
  'use strict';
  window.KIT = window.KIT || {};
  const K = window.KIT;
  const $ = id => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => K.math.clamp(x, a, b);

  function showMsg(html) { const msg = $('msg'); msg.innerHTML = html; msg.style.display = 'block'; }

  // Loads three.js from the text the build (or the tools) put in window.KIT_THREE_SOURCE. Chrome refuses to import a
  // module file opened from disk, so the text becomes a Blob address and is imported from there. No internet is needed.
  function loadThree() {
    if (typeof window.KIT_THREE_SOURCE !== 'string') return Promise.reject(new Error('window.KIT_THREE_SOURCE is missing'));
    const url = URL.createObjectURL(new Blob([window.KIT_THREE_SOURCE], { type: 'text/javascript' }));
    return import(url).finally(() => URL.revokeObjectURL(url));
  }

  // The renderer, with the settings of the approved page (ACES tone mapping, exposure .78, one device pixel per pixel).
  function makeRenderer(THREE, canvas, W, H) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .78;
    return renderer;
  }

  function threeFailed(err) {
    const reason = String(err && err.message ? err.message : err);
    const detail = reason.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    showMsg('three.js could not be loaded, so the picture cannot start. Rebuild the page with kit/tools/build.cjs and reload.<br>Detail: ' + detail);
    // Stop with the same error text the page had before stage 2 (the message box above is what Jacob sees). Thrown, not
    // only logged, so the page reports it as a page error, as the old page did.
    throw new Error('three.js failed to load: ' + reason);
  }

  function boot() {
    const D = K.data;
    if (!D || !D.ok) return;                  // the error box is already shown by data.js
    document.title = D.META.title;
    K.chapters.setStyle(document.documentElement.style, D.CAPS);
    K.captions.setStyle(document.documentElement.style, D.CAPS);
    // The audio sits next to the storyboard (renderer and regression set window.STORYBOARD_BASE_URL) or next to this page (kit build).
    $('voice').src = new URL(D.META.audio, window.STORYBOARD_BASE_URL || document.baseURI).href;
    loadThree().then(THREE => start(THREE, D), threeFailed);
  }

  function start(THREE, D) {
    const { META, CAPS, WORDS, DURATION } = D;
    const W = META.canvas.width, H = META.canvas.height;
    const canvas = $('gl');
    canvas.width = W; canvas.height = H;
    const renderer = makeRenderer(THREE, canvas, W, H);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1a14);
    // The fog is not made here: the lights make it (engine/lights.js build), from the storyboard's lights "fog" (default 24 to 70).
    const cam = new THREE.PerspectiveCamera(54, W / H, 0.1, 300);

    // One set of sprite helpers (and one icon cache) for the whole page, as the page had before the split.
    const sprites = K.assets.sprites(THREE);
    // The set positions (x in the world) come from the storyboard's "sets". Three things read them: the camera, the stars in the
    // legacy scene (sets.P), and the timeline.
    const sets = D.sb.sets;
    // The storyboard's number tracks (its "tracks" section) are defined before any scene is built, so a scene that reads one
    // (meter_gadget, the physics colour) finds it whatever the order of the scenes. A bad section stops the page with a message.
    try {
      K.tracks.defineAll(D.sb.tracks, D.sb.words);
    } catch (err) {
      const reason = String(err && err.message ? err.message : err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      showMsg('<b>Storyboard tracks are invalid.</b><br>' + reason);
      throw err;
    }
    // The lights (engine/lights.js) come from the storyboard's "lights" section. They are made before the legacy scene, so they are
    // the first objects in the scene, as before. A bad section, or a physics track that is not defined, stops the page with a message.
    let lights;
    try {
      lights = K.lights.build(THREE, scene, D.sb.lights, D.sb.words);
    } catch (err) {
      const reason = String(err && err.message ? err.message : err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      showMsg('<b>Storyboard lights are invalid.</b><br>' + reason);
      throw err;
    }
    // The camera (engine/camera.js) comes from the storyboard's "camera" section. It places the camera each frame, before the
    // lights (which follow its target). A bad section stops the page with a message.
    let camera;
    try {
      camera = K.camera.build(THREE, cam, D.sb.camera, { words: D.sb.words, sets, duration: DURATION, W, H });
    } catch (err) {
      const reason = String(err && err.message ? err.message : err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      showMsg('<b>Storyboard camera is invalid.</b><br>' + reason);
      throw err;
    }
    try {
      K.scenes.chameleon(THREE, { scene, sprites, sets, stars: D.STARS });
    } catch (err) {
      const reason = String(err && err.message ? err.message : err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      // Not always a data problem: any failure while the legacy scene is built is shown with its own message (for example the missing track).
      showMsg('<b>The scene could not be built.</b><br>' + reason);
      throw err;
    }
    // A material a scene module shares with a later one (the antenna's metal, used by the prop lid). Filled in list order.
    const materials = {};
    // Values a scene publishes for a later one (the lattice's spacing, for the light_rays beams). Filled in list order.
    const shared = {};
    // The storyboard's scene list (stage 2): each scene is built by its scene module and shown in its own time window.
    let timeline;
    try {
      timeline = K.timeline.build(D.sb.scenes || [], { THREE, scene, words: D.sb.words, sprites, materials, shared, sets });
    } catch (err) {
      const reason = String(err && err.message ? err.message : err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      showMsg('<b>Scene data is invalid.</b><br>' + reason);
      throw err;
    }
    const captions = K.captions.create({ el: $('cap'), chunks: K.captions.buildChunks(WORDS, CAPS), duration: DURATION });
    const chapters = K.chapters.create({ el: $('tag'), chapters: D.CHAPTERS, show: D.SHOW_TAGS });

    // The camera's path ends at its last key (the storyboard's camera section), so the page draws no later time.
    function draw(t) {
      t = clamp(t, 0, camera.end);
      lights.update(t, camera.update(t));
      timeline.update(t);
      renderer.render(scene, cam);
      chapters.update(t);
      captions.update(t);
      $('fill').style.width = (clamp(t / DURATION) * 100).toFixed(2) + '%';
    }
    let forceT = null;
    window.__renderAt = t => { forceT = t; draw(t); };            // debugging / frame grabs only

    // ---- player: everything above is a pure function of the audio clock ----
    const stageEl = $('stage'), audio = $('voice'), playBtn = $('play'), playLabel = $('playlabel'), msg = $('msg');
    let lastAT = -1, lastPerf = 0;
    function clockTime() {
      const cur = audio.currentTime, now = performance.now();
      if (cur !== lastAT) { lastAT = cur; lastPerf = now; }
      if (!audio.paused && !audio.ended && !audio.seeking) {      // smooth between audio clock ticks, never drifting from it
        const est = lastAT + (now - lastPerf) / 1000 * audio.playbackRate;
        return Math.abs(est - cur) < .12 ? est : cur;
      }
      return cur;
    }
    function loop() { if (forceT === null) draw(clockTime()); requestAnimationFrame(loop); }

    function sizeText() {
      const w = stageEl.clientWidth;
      $('cap').style.fontSize = (w * .068).toFixed(1) + 'px';
      $('tag').style.fontSize = (w * .031).toFixed(1) + 'px';
      playLabel.style.fontSize = (w * .035).toFixed(1) + 'px';
      msg.style.fontSize = (w * .032).toFixed(1) + 'px';
    }
    addEventListener('resize', sizeText); sizeText();

    const restartBtn = $('restart');
    function setUI() {
      const playing = !audio.paused && !audio.ended;
      $('center').classList.toggle('hide', playing);
      restartBtn.classList.toggle('hide', audio.currentTime < .2 && !playing);
      playLabel.textContent = audio.ended ? 'Replay' : (audio.currentTime > .2 ? 'Resume' : 'Play');
    }
    function startPlay() {
      if (audio.ended || audio.currentTime >= DURATION - .05) audio.currentTime = 0;
      audio.play().catch(err => showMsg('The browser blocked audio playback: ' + err.message));
    }
    function restart() { audio.currentTime = 0; startPlay(); }
    playBtn.addEventListener('click', e => { e.stopPropagation(); startPlay(); });
    restartBtn.addEventListener('click', e => { e.stopPropagation(); restart(); });
    $('gl').addEventListener('click', () => { if (audio.paused) startPlay(); else audio.pause(); });
    addEventListener('keydown', e => {
      if (e.code === 'Space') { e.preventDefault(); audio.paused ? startPlay() : audio.pause(); }
      else if (e.key === 'r' || e.key === 'R') restart();
      else if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 2);
      else if (e.key === 'ArrowRight') audio.currentTime = Math.min(DURATION, audio.currentTime + 2);
    });
    ['play', 'pause', 'ended', 'seeked', 'loadedmetadata'].forEach(ev => audio.addEventListener(ev, setUI));
    audio.addEventListener('error', () => showMsg(
      '<b>voice.mp3 could not be loaded.</b><br>If you opened this file straight from disk and your browser blocks it, run this in the folder ' +
      'that contains index.html:<br><code>python -m http.server 8000</code><br>then open <code>http://localhost:8000/index.html</code>.'));

    const bar = $('bar'); let scrubbing = false;
    const scrubTo = e => { const r = bar.getBoundingClientRect(); audio.currentTime = clamp((e.clientX - r.left) / r.width) * DURATION; };
    bar.addEventListener('pointerdown', e => { scrubbing = true; bar.setPointerCapture(e.pointerId); scrubTo(e); e.stopPropagation(); });
    bar.addEventListener('pointermove', e => { if (scrubbing) scrubTo(e); });
    bar.addEventListener('pointerup', () => { scrubbing = false; });

    playBtn.disabled = false; playLabel.textContent = 'Play'; setUI();
    draw(0);
    requestAnimationFrame(loop);
  }

  K.core = { boot, makeRenderer, loadThree };
})();
