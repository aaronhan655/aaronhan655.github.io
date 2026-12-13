/* A lit model with a movable sun: three faint rings around the model (x, y, z) and one view ring.
   Drag a ring to swing the light about that axis, or drag the sun itself. Orbit with the empty space. */
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { DRACOLoader } from '../vendor/three/DRACOLoader.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const BASE = new URL('../vendor/draco/', import.meta.url).href;
const draco = new DRACOLoader().setDecoderPath(BASE);
const loader = new GLTFLoader().setDRACOLoader(draco);
const deg = r => Math.round(THREE.MathUtils.radToDeg(r));

function ringPoints(n, a0 = 0, a1 = Math.PI * 2) {
  const p = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; p.push(new THREE.Vector3(Math.cos(t), Math.sin(t), 0)); } return p;
}
/* one ring = a long solid arc, a short dashed arc, and a fat invisible tube for picking */
function makeRing(color, R, opacity, dashedShare = .28, seed = 0) {
  const g = new THREE.Group(), cut = Math.PI * 2 * (1 - dashedShare), off = seed;
  const solid = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPoints(160, off, off + cut)), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  const dashG = new THREE.BufferGeometry().setFromPoints(ringPoints(60, off + cut + .06, off + Math.PI * 2 - .06));
  const dash = new THREE.Line(dashG, new THREE.LineDashedMaterial({ color, transparent: true, opacity: opacity * .9, dashSize: .045, gapSize: .05, depthWrite: false }));
  dash.computeLineDistances();
  [solid, dash].forEach(l => { l.scale.setScalar(R); l.renderOrder = 5; g.add(l); });
  const pick = new THREE.Mesh(new THREE.TorusGeometry(R, R * .055, 6, 96), new THREE.MeshBasicMaterial({ visible: false }));
  g.add(pick);
  g.userData = { lines: [solid, dash], pick, base: opacity };
  return g;
}

function setup(el) {
  if (el._init) return; el._init = true;
  const W = () => el.clientWidth, H = () => el.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.25, devicePixelRatio || 1)); renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .85;
  const camera = new THREE.PerspectiveCamera(30, W() / H(), .1, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .14; controls.enablePan = false; controls.enableZoom = false; controls.rotateSpeed = .8;
  renderer.domElement.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  renderer.domElement.addEventListener('pointerleave', () => { controls.enableZoom = false; });
  const lo = () => {}, hi = () => {};

  const sun = new THREE.DirectionalLight(0xfff4e6, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  scene.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: .28 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const giz = new THREE.Group(); scene.add(giz);
  const lightDir = new THREE.Vector3(-.55, .72, .42).normalize();
  const out = el.parentElement.querySelector('.lt-read');
  let R = 1, center = new THREE.Vector3(), rings = [], viewRing, sunDot, sunLine, ready = false;

  loader.load(el.dataset.glb, gl => {
    const m = gl.scene; m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(m), sph = box.getBoundingSphere(new THREE.Sphere());
    center.copy(sph.center); R = sph.radius;
    scene.add(m);
    ground.position.set(center.x, box.min.y + .001, center.z); ground.scale.setScalar(R * 8);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -R * 1.3; sc.right = sc.top = R * 1.3; sc.near = R * .1; sc.far = R * 6; sc.updateProjectionMatrix();
    /* camera from the model-viewer style orbit "theta phi" */
    const [th, ph] = (el.dataset.orbit || '135deg 60deg').split(/\s+/).map(v => THREE.MathUtils.degToRad(parseFloat(v)));
    const dist = R / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.12;
    camera.position.set(center.x + dist * Math.sin(ph) * Math.sin(th), center.y + dist * Math.cos(ph), center.z + dist * Math.sin(ph) * Math.cos(th));
    controls.target.copy(center); controls.minPolarAngle = .15; controls.maxPolarAngle = Math.PI / 2 - .04; controls.minDistance = dist * .45; controls.maxDistance = dist * 1.6; controls.update();
    /* rings: loose around the model */
    const RR = R * 1.08;
    const X = makeRing(0xd08a84, RR, .42, .3, .6), Y = makeRing(0x92b285, RR, .42, .26, 2.2), Z = makeRing(0x8aa2c8, RR, .42, .32, 4.1);
    X.rotation.y = Math.PI / 2; Y.rotation.x = Math.PI / 2;
    X.userData.axis = new THREE.Vector3(1, 0, 0); Y.userData.axis = new THREE.Vector3(0, 1, 0); Z.userData.axis = new THREE.Vector3(0, 0, 1);
    viewRing = makeRing(0x9a9893, RR * 1.16, .3, .55, 1); viewRing.userData.view = true;
    rings = [X, Y, Z, viewRing]; rings.forEach(r => giz.add(r)); giz.position.copy(center);
    sunDot = new THREE.Mesh(new THREE.SphereGeometry(R * .026, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff4a1c })); sunDot.renderOrder = 6;
    const halo = new THREE.Mesh(new THREE.RingGeometry(R * .044, R * .05, 40), new THREE.MeshBasicMaterial({ color: 0xff4a1c, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false }));
    sunDot.add(halo); sunDot.userData.halo = halo;
    sunLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineDashedMaterial({ color: 0xff4a1c, transparent: true, opacity: .5, dashSize: R * .03, gapSize: R * .035, depthWrite: false }));
    giz.add(sunDot, sunLine);
    ready = true; place(); el.classList.add('on'); kick();
  }, undefined, () => { el.classList.add('err'); });

  function place() {
    const RR = R * 1.08, p = lightDir.clone().multiplyScalar(RR);
    sunDot.position.copy(p);
    const pos = sunLine.geometry.attributes.position; pos.setXYZ(1, p.x, p.y, p.z); pos.needsUpdate = true; sunLine.computeLineDistances();
    sun.position.copy(center).addScaledVector(lightDir, R * 3); sun.target.position.copy(center);
    if (out) { const el2 = Math.asin(THREE.MathUtils.clamp(lightDir.y, -1, 1)), az = (Math.atan2(lightDir.x, lightDir.z) + Math.PI * 2) % (Math.PI * 2); out.textContent = `Light · azimuth ${String(deg(az)).padStart(3, '0')}° · elevation ${String(deg(el2)).padStart(2, '0')}°`; }
  }

  el._lt = { camera, renderer, get sun() { return sunDot; }, get rings() { return rings; } };
  /* picking and dragging */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const toNdc = e => { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); };
  const hitWhat = () => {
    if (!ready) return null;
    if (ray.intersectObject(sunDot, false).length) return { kind: 'sun' };
    const hits = ray.intersectObjects(rings.map(r => r.userData.pick), false);
    if (!hits.length) return null;
    return { kind: 'ring', ring: rings.find(r => r.userData.pick === hits[0].object) };
  };
  let hover = null, drag = null;
  const highlight = h => { rings.forEach(r => r.userData.lines.forEach(l => { l.material.opacity = (h && h.ring === r ? .95 : r.userData.base) * (l.isLineSegments ? 1 : 1); })); sunDot.userData.halo.material.opacity = h && h.kind === 'sun' ? .9 : .45; renderer.domElement.style.cursor = h ? 'grab' : ''; };
  const axisOf = ring => ring.userData.view ? camera.getWorldDirection(new THREE.Vector3()).negate() : ring.userData.axis.clone();
  const onPlane = (axis) => { const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(axis, center), v = new THREE.Vector3(); return ray.ray.intersectPlane(pl, v) ? v.sub(center) : null; };
  renderer.domElement.addEventListener('pointermove', e => {
    toNdc(e);
    if (!drag) { const h = hitWhat(); if ((h && h.ring) !== (hover && hover.ring) || (h && h.kind) !== (hover && hover.kind)) { hover = h; highlight(h); kick(); } return; }
    if (drag.kind === 'sun') {
      const s = new THREE.Sphere(center, R * 1.08), v = new THREE.Vector3();
      if (ray.ray.intersectSphere(s, v)) { lightDir.copy(v.sub(center).normalize()); if (lightDir.y < .03) { lightDir.y = .03; lightDir.normalize(); } place(); kick(); }
      return;
    }
    const v = onPlane(drag.axis);
    let a;
    if (v && drag.v0 && v.lengthSq() > 1e-6) { const c = drag.v0.clone().cross(v); a = Math.atan2(c.dot(drag.axis), drag.v0.dot(v)); drag.v0 = v; }
    else { a = (e.clientX - drag.x) * .01; drag.x = e.clientX; }
    const next = lightDir.clone().applyAxisAngle(drag.axis, a);
    if (next.y > .03) { lightDir.copy(next); place(); kick(); }
  });
  renderer.domElement.addEventListener('pointerdown', e => {
    toNdc(e); const h = hitWhat(); if (!h) return;
    e.stopPropagation(); lo(); controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); renderer.domElement.style.cursor = 'grabbing';
    drag = h.kind === 'sun' ? { kind: 'sun' } : { kind: 'ring', ring: h.ring, axis: axisOf(h.ring), x: e.clientX }; if (drag.axis) drag.v0 = onPlane(drag.axis);
    highlight(h);
  }, true);
  const end = () => { if (!drag) return; hi(); drag = null; controls.enabled = true; highlight(hover); };
  renderer.domElement.addEventListener('pointerup', end); renderer.domElement.addEventListener('pointercancel', end);
  const reset = el.parentElement.querySelector('.lt-reset');
  if (reset) reset.addEventListener('click', e => { e.preventDefault(); lightDir.set(-.55, .72, .42).normalize(); place(); kick(); });

  /* draw only while on screen; the rings drift a little */
  let visible = false, raf = 0, t0 = performance.now();
  const frame = t => {
    raf = 0; if (!visible) return;
    const s = (t - t0) / 1000;
    if (ready) {
      giz.position.set(center.x, center.y + Math.sin(s * .9) * R * .018, center.z);
      rings.forEach((r, k) => { if (r.userData.view) r.quaternion.copy(camera.quaternion); r.scale.setScalar(1 + Math.sin(s * .7 + k * 1.7) * .012); });
      sunDot.userData.halo.quaternion.copy(camera.quaternion);
    }
    controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }, { rootMargin: '120px' }); io.observe(el);
  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); kick(); }); ro.observe(el);
  el._dispose = () => { visible = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); controls.dispose();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); });
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
}

window.TermLight = setup;
document.querySelectorAll('.lt[data-glb]').forEach(setup);
