// Assets: textures and sprites used by the scene modules and the legacy chameleon scene (icons, glow, the flat sprite helpers).
// Moved unchanged from the chameleon scene's helper block (stage 2, group A), so every picture stays the same.
// Format: a plain script. It sets window.KIT.assets. sprites(THREE) gives the helpers for one three.js module:
//   canvasTex(w, h, draw)      a canvas texture drawn by the function draw(context, w, h)
//   iconTex(kind)              one icon texture: 'q' (question mark), 'x', 'heart', 'sun', 'bolt' or 'glow'
//   makeSprite(kind, color, size, additive)   a hidden sprite with that icon, colour and size
//   setSprite(sprite, opacity, pop)           sets its opacity and its size multiplier (and hides it below 0.01)
// See kit/README.md, "How the page is put together".
(function () {
  'use strict';
  window.KIT = window.KIT || {};
  const PI = Math.PI;

  function sprites(THREE) {
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); draw(x, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    }
    function iconTex(kind) {
      return canvasTex(256, 256, (x) => {
        x.translate(128, 128); x.lineCap = 'round'; x.lineJoin = 'round';
        x.fillStyle = '#fff'; x.strokeStyle = '#fff';
        if (kind === 'q') {
          x.font = '900 210px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 12);
        } else if (kind === 'x') {
          x.lineWidth = 22; x.beginPath(); x.arc(0, 0, 100, 0, PI * 2); x.stroke();
          x.beginPath(); x.moveTo(-70, -70); x.lineTo(70, 70); x.stroke();
        } else if (kind === 'heart') {
          x.beginPath(); x.moveTo(0, 90);
          x.bezierCurveTo(-130, 0, -90, -100, 0, -40);
          x.bezierCurveTo(90, -100, 130, 0, 0, 90); x.fill();
        } else if (kind === 'sun') {
          x.beginPath(); x.arc(0, 0, 52, 0, PI * 2); x.fill(); x.lineWidth = 16;
          for (let i = 0; i < 8; i++) { const a = i * PI / 4; x.beginPath();
            x.moveTo(Math.cos(a) * 78, Math.sin(a) * 78); x.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); x.stroke(); }
        } else if (kind === 'bolt') {
          x.beginPath(); x.moveTo(20, -120); x.lineTo(-60, 10); x.lineTo(-5, 10); x.lineTo(-25, 120);
          x.lineTo(65, -22); x.lineTo(8, -22); x.closePath(); x.fill();
        } else if (kind === 'glow') {
          const g = x.createRadialGradient(0, 0, 0, 0, 0, 125);
          g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
        }
      });
    }
    const iconCache = {};
    function makeSprite(kind, color, size, additive = false) {
      iconCache[kind] = iconCache[kind] || iconTex(kind);
      const m = new THREE.SpriteMaterial({ map: iconCache[kind], color, transparent: true, depthTest: false, depthWrite: false, opacity: 0,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m); s.scale.setScalar(size); s.renderOrder = 20; s.userData.size = size; s.visible = false; return s;
    }
    function setSprite(s, opacity, pop = 1) {      // opacity + scale multiplier
      s.visible = opacity > 0.01; s.material.opacity = opacity; s.scale.setScalar(s.userData.size * pop);
    }
    return { canvasTex, iconTex, makeSprite, setSprite };
  }

  window.KIT.assets = { sprites };
})();
