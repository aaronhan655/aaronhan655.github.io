/* A scene with its light baked in Cycles: static surfaces show albedo x baked light (no live lights on them),
   figures keep the scene's own lamps. Orbit to look into the cut-away. */
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/DRACOLoader.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const draco = new DRACOLoader().setDecoderPath(new URL('../vendor/draco/', import.meta.url).href);
const loader = new GLTFLoader().setDRACOLoader(draco);
const texLoader = new THREE.TextureLoader();

function setup(el) {
  const cfg = JSON.parse(el.dataset.bake || '{}');           /* { maps: [url...], gain: n, exposure: n, orbit: "theta phi", fill: n } */
  const W = () => el.clientWidth, H = () => el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = cfg.exposure || 1;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = cfg.fill ?? .08;
  const camera = new THREE.PerspectiveCamera(32, W() / H(), .05, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false; controls.rotateSpeed = .6;
  renderer.domElement.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  renderer.domElement.addEventListener('pointerleave', () => { controls.enableZoom = false; });
  el._bk = { scene, camera, renderer, controls };

  /* full mode: each map already holds Cycles' diffuse result with the scene's colour management applied */
  const full = cfg.mode === 'full';
  if (full) { renderer.toneMapping = THREE.NoToneMapping; scene.environmentIntensity = cfg.fill ?? 0; }
  const maps = (cfg.maps || []).map(u => { const t = texLoader.load(u, () => kick()); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.channel = 1; t.anisotropy = 8; return t; });
  const gain = (cfg.gain || 1) * Math.PI;
  loader.load(el.dataset.glb, gl => {
    const m = gl.scene, drop = [];
    m.traverse(o => {
      if (o.isLight) { if (full) drop.push(o); else if (o.intensity) o.intensity *= cfg.lamp ?? 1; }
      if (!o.isMesh) return;
      const lm = o.userData.lm ?? (o.parent && o.parent.userData.lm);
      if (lm === undefined || !maps[lm]) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map(s => {
        const glow = s.emissive && (s.emissive.r + s.emissive.g + s.emissive.b) * (s.emissiveIntensity ?? 1) > .05;
        if (glow) return s;                                  /* flames and lit glass keep their own glow */
        return full ? baked(s, maps[lm]) : basic(s, maps[lm]);
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    drop.forEach(o => o.parent && o.parent.remove(o));
    function basic(s, lmTex) {
      return new THREE.MeshBasicMaterial({ name: s.name, map: s.map || null, color: s.color ? s.color.clone() : 0xffffff, lightMap: lmTex, lightMapIntensity: gain,
        transparent: s.transparent, opacity: s.opacity, alphaTest: s.alphaTest, side: s.side });
    }
    function baked(s, tex) {
      const cut = (s.alphaTest > 0 || s.transparent) && s.map;
      const b = new THREE.MeshBasicMaterial({ name: s.name, map: tex, color: new THREE.Color(cfg.bright || 1, cfg.bright || 1, cfg.bright || 1), side: s.side, transparent: s.transparent, opacity: s.opacity, alphaTest: s.alphaTest, depthWrite: !s.transparent || s.depthWrite });
      if (cut) {                                             /* keep cut-outs: the original texture's alpha, on the first uv set */
        const a = s.map.clone(); a.channel = 0; a.needsUpdate = true; b.alphaMap = a;
        b.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).a;\n#endif'); };
        b.customProgramCacheKey = () => 'bk-alpha';
      }
      return b;
    }
    const box = new THREE.Box3().setFromObject(m), sph = box.getBoundingSphere(new THREE.Sphere());
    scene.add(m);
    const [th, ph] = (cfg.orbit || '0deg 70deg').split(/\s+/).map(v => THREE.MathUtils.degToRad(parseFloat(v)));
    const c = sph.center, dist = sph.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (cfg.dist || .82);
    camera.position.set(c.x + dist * Math.sin(ph) * Math.sin(th), c.y + dist * Math.cos(ph), c.z + dist * Math.sin(ph) * Math.cos(th));
    controls.target.copy(c); controls.minDistance = dist * .3; controls.maxDistance = dist * 1.5; controls.maxPolarAngle = Math.PI * .56; controls.update();
    el.classList.add('on'); kick();
  }, undefined, () => el.classList.add('err'));

  let visible = false, raf = 0, moving = 0;
  controls.addEventListener('change', () => { moving = 30; kick(); });
  const frame = () => { raf = 0; if (!visible) return; controls.update(); renderer.render(scene, camera); if (moving-- > 0) raf = requestAnimationFrame(frame); };
  const kick = () => { moving = Math.max(moving, 2); if (!raf && visible) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }, { rootMargin: '120px' }).observe(el);
  new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); kick(); }).observe(el);
}
document.querySelectorAll('.bk[data-glb]').forEach(setup);
