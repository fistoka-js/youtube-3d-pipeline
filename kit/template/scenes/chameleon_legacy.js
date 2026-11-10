// Scene: what is left of the chameleon video's own scene code. It holds the stars only. The camera is engine/camera.js (the
// storyboard's "camera" section), the lights are engine/lights.js, and the wavelength track is the storyboard's "tracks" section,
// defined before any scene is built. Sets A, L, P, S and T and the icons were moved into scene modules that the storyboard
// drives (see the list below). The renderer is made by engine/core.js.
// Stage 2, group A: the paint can, dye flask, X marks and atom (set T) are now scenes/prop_bust.js, driven by the storyboard's
// "scenes" list. Stage 2, group B: the antenna and its glow (the rest of set T) are now scenes/meter_gadget.js. Stage 2, group C:
// the x and question icons of set A are now scenes/interaction.js. Stage 2, group D: the chameleon on its branch (set A, its
// backdrop, leaves and finale) is now scenes/character_stage.js, and the chameleon model is assets/chameleon.js. Stage 2, group E:
// the skin slabs (set S) are now scenes/layer_stack.js. Stage 2, group F: the two small chameleons, hearts, bolts, sun and grey
// pictures (set P) are now scenes/character_pair.js. Stage 2, group H: the lattice (set L) and the light going in and out are now
// scenes/lattice.js and scenes/light_rays.js. Stage 2, camera group: the camera path and its shake are engine/camera.js.
// The stars are the last part of this file. They are not yet a scene module; a later group moves them. They are static (nothing
// about them changes with time), so this scene has no update step.
// Format: a plain script. It sets window.KIT.scenes.chameleon(THREE, env), called once by engine/core.js.
(function () {
  'use strict';
  const KIT = window.KIT;
  const { hash } = KIT.math;

  KIT.scenes = KIT.scenes || {};
  KIT.scenes.chameleon = function (THREE, env) {
    const { scene } = env;

// Texture helper (iconTex, used by the stars): assets/sprites.js, shared with the scene modules.
const { iconTex } = env.sprites;

/* =====================================================================
   SETS  (each narration beat has its own 3D set, placed far apart on X
   so the camera can fly between them; the x positions are the storyboard's "sets")
   ===================================================================== */

/* drifting dust / stars across the whole flight path (the spread reaches set P, read from the storyboard's "sets").
   Drawn unless the storyboard's top-level "stars" is false (env.stars is false then; left out, it is undefined and they are drawn). */
if (env.stars !== false) {
  const N = 1200, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    p[i * 3] = -15 + hash(i) * (env.sets.P + 45); p[i * 3 + 1] = (hash(i + 500) - .5) * 18; p[i * 3 + 2] = -18 + hash(i + 900) * 22;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xa9bcd0, size: .14, map: iconTex('glow'), alphaTest: .02, depthWrite: false, transparent: true, opacity: .7, sizeAttenuation: true })));
}
  };
})();
