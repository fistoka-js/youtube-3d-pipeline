// Assets: a glowing stylised sun (stage 3, sky-blue video). Used by the spectrum_split scene, and meant for path_compare too.
// It is a second, separate sun: character_pair keeps its own sun, so the chameleon video does not change.
// Format: a plain script. It sets window.KIT.assets.sun = { makeSun }, and module.exports in Node (the tests).
// makeSun(THREE, opts) returns { group, update(t, strength), dispose() }:
//   opts.radius   the core's radius in scene units (default 1)
//   opts.core     the core's colour as a number (default 0xfff6e0, a warm white)
//   opts.glow     the colour of the halo and the rays as a number (default 0xffc65a, a warm yellow)
//   update(t, strength): t in seconds (the rays turn slowly with t), strength from 0 (hidden) to 1 (full size and glow).
//   The state is a function of t and strength only. dispose() frees every geometry and material it made.
// The parts: a core sphere (an unlit shader, so it is bright whatever the lights, with a soft limb: near its outline it turns
// toward the glow colour and fades out, so it melts into the halo with no hard edge), a soft halo (a square whose glow falls
// to zero at its edge) and a ring of soft rays (a second square: soft spokes that fade out toward their tips and toward the
// core). Both squares are added on top (additive) and face +z (the camera's side).
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.KIT = root.KIT || {}; root.KIT.assets = root.KIT.assets || {}; root.KIT.assets.sun = api; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // INTERNAL look: the halo's size (from its middle to its edge, in radii; so it is twice that across) and strength; the rays'
  // size (measured the same way), count, sharpness, strength and turn (radians per second); the core's segments and its limb
  // (d is the distance from the middle of the disc as the camera sees it, in radii: 0 in the middle, 1 at the outline; the
  // core turns toward the glow colour from LIMB_WARM and fades out from LIMB_FADE, both smoothly to the outline); below
  // SHOW_ABOVE the sun is hidden.
  const HALO_SIZE = 4.2, HALO_STRENGTH = .9;
  const RAY_SIZE = 3.4, RAY_COUNT = 12, RAY_SHARP = 6, RAY_STRENGTH = .55, RAY_SPIN = .12;
  const CORE_WIDE = 32, CORE_TALL = 24, LIMB_WARM = .7, LIMB_FADE = .8, SHOW_ABOVE = .01;
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

  function makeSun(THREE, opts = {}) {
    const radius = opts.radius === undefined ? 1 : opts.radius;
    const coreColour = opts.core === undefined ? 0xfff6e0 : opts.core;
    const glowColour = opts.glow === undefined ? 0xffc65a : opts.glow;
    const made = [];
    const keep = x => { made.push(x); return x; };
    const group = new THREE.Group();
    group.name = 'sun';

    // The core: drawn after the halo and rays and blended over them, so where it fades out the halo shows through. It writes
    // no depth, so glows drawn later behind the sun are not cut off at its outline.
    const core = new THREE.Mesh(keep(new THREE.SphereGeometry(radius, CORE_WIDE, CORE_TALL)), keep(new THREE.ShaderMaterial({
      uniforms: { uCore: { value: new THREE.Color(coreColour) }, uGlow: { value: new THREE.Color(glowColour) } },
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0);\n' +
        'vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uCore, uGlow; varying vec3 vN, vV;\n' +
        'void main() { float f = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); float d = sqrt(1.0 - f * f);\n' +
        `gl_FragColor = vec4(mix(uCore, uGlow, smoothstep(${LIMB_WARM.toFixed(2)}, 1.0, d)), 1.0 - smoothstep(${LIMB_FADE.toFixed(2)}, 1.0, d));\n` +
        '#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, toneMapped: false,
    })));
    core.name = 'sun-core';
    core.renderOrder = 2;

    // r is the distance from the square's middle (0) to the middle of its edge (1). Both glows are zero from r = 1 outwards.
    const halo = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * radius * HALO_SIZE, 2 * radius * HALO_SIZE)), keep(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(glowColour) }, uStrength: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;\n' +
        'void main() { float r = min(1.0, length(vUv - 0.5) * 2.0); float a = pow(1.0 - r, 2.6);\n' +
        'gl_FragColor = vec4(uColor, a * uStrength);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })));
    halo.name = 'sun-halo';
    // The rays: soft spokes. cos(angle * count) raised to a power makes narrow spokes; they fade in just outside the core
    // (inner, about the core's edge) and fade out toward the square's edge, so no spoke has a hard end.
    const inner = 1 / RAY_SIZE;
    const rays = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * radius * RAY_SIZE, 2 * radius * RAY_SIZE)), keep(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(glowColour) }, uStrength: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;\n' +
        'void main() { vec2 p = vUv - 0.5; float r = min(1.0, length(p) * 2.0); float ang = atan(p.y, p.x);\n' +
        `float spoke = pow(max(0.0, cos(ang * ${RAY_COUNT}.0)), ${RAY_SHARP}.0);\n` +
        `float along = smoothstep(${(inner * .8).toFixed(4)}, ${(inner * 1.3).toFixed(4)}, r) * pow(1.0 - r, 1.6);\n` +
        'gl_FragColor = vec4(uColor, spoke * along * uStrength);\n#include <colorspace_fragment>\n}',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })));
    rays.name = 'sun-rays';
    rays.position.z = -.01;
    halo.position.z = -.02;
    group.add(halo, rays, core);

    function update(t, strength) {
      const s = Math.min(1, Math.max(0, strength));
      group.visible = s > SHOW_ABOVE;
      group.scale.setScalar(Math.max(s, 1e-3));
      halo.material.uniforms.uStrength.value = HALO_STRENGTH * s;
      rays.material.uniforms.uStrength.value = RAY_STRENGTH * s;
      rays.rotation.z = t * RAY_SPIN;
    }
    update(0, 0);

    return { group, update, dispose() { for (const x of made) x.dispose(); } };
  }

  return { makeSun, RAY_SPIN };
});
