import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const VIEWS = {
  overview: { eye: [3.35, 2.25, 3.55], target: [0.0, 0.08, 0.0], note: 'Reconstructed container port digital twin (~1 km RTK footprint, normalized to viewer scale).' },
  stacks:   { eye: [-1.45, 1.15, 1.75], target: [-0.15, 0.1, 0.15], note: 'Close oblique view over stacked shipping containers and narrow between-stack corridors.' },
  patrol:   { eye: [2.25, 0.95, -1.65], target: [-0.25, 0.1, 0.2], note: 'Low-altitude drone patrol perspective matching oblique Matrice 4TD monitoring runs.' },
  apron:    { eye: [-3.2, 1.65, -2.0], target: [0.35, 0.08, 0.2], note: 'Open concrete aprons and yard roads used as SAFE hard-negative zones during training.' },
  ortho:    { eye: [0.0, 7.2, 0.06], target: [0.0, 0.0, 0.0], note: 'Top-down nadir perspective aligned with the container-yard hazard heightmap.' },
};

const stage = document.getElementById('stage');
const wrap = document.getElementById('canvas-wrap');
const loadingEl = document.getElementById('loading');
const statusEl = document.getElementById('status');
const orbitBtn = document.getElementById('orbit-toggle');
const resetBtn = document.getElementById('reset-view');
const zoomInBtn = document.getElementById('zoom-in');
const zoomOutBtn = document.getElementById('zoom-out');
const viewBtns = Array.from(document.querySelectorAll('#view-buttons button[data-view]'));

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#f3f6f9', 5.8, 12.2);

const camera = new THREE.PerspectiveCamera(42, 1, 0.04, 150);
camera.position.set(...VIEWS.overview.eye);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.7;
controls.maxDistance = 12.5;
controls.maxPolarAngle = Math.PI * 0.485;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;
controls.target.set(...VIEWS.overview.target);

// Subtle fallback lights in case any material is non-unlit
scene.add(new THREE.AmbientLight(0xffffff, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(8, 14, 6);
scene.add(sun);

let animGoal = null;

function flyTo(key) {
  const v = VIEWS[key];
  if (!v) return;
  animGoal = {
    eye: new THREE.Vector3(...v.eye),
    target: new THREE.Vector3(...v.target),
    t: 0,
    startEye: camera.position.clone(),
    startTarget: controls.target.clone(),
  };
  viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === key)));
  statusEl.textContent = v.note;
}

function setAutoOrbit(on) {
  controls.autoRotate = on;
  orbitBtn.setAttribute('aria-pressed', String(on));
}

function resize() {
  const w = stage.clientWidth || 800;
  const h = stage.clientHeight || 480;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
resize();
new ResizeObserver(resize).observe(stage);

controls.addEventListener('start', () => {
  stage.classList.add('used');
  animGoal = null;
  if (controls.autoRotate) setAutoOrbit(false);
});

orbitBtn.addEventListener('click', () => setAutoOrbit(!controls.autoRotate));
resetBtn.addEventListener('click', () => {
  setAutoOrbit(true);
  flyTo('overview');
});
zoomInBtn.addEventListener('click', () => {
  animGoal = null;
  const dir = camera.position.clone().sub(controls.target);
  const next = Math.max(controls.minDistance, dir.length() * 0.8);
  dir.setLength(next);
  camera.position.copy(controls.target).add(dir);
});
zoomOutBtn.addEventListener('click', () => {
  animGoal = null;
  const dir = camera.position.clone().sub(controls.target);
  const next = Math.min(controls.maxDistance, dir.length() * 1.25);
  dir.setLength(next);
  camera.position.copy(controls.target).add(dir);
});
viewBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    setAutoOrbit(false);
    flyTo(btn.dataset.view);
  });
});

const loader = new GLTFLoader();
loader.load(
  new URL('./assets/port-reconstructed.glb', import.meta.url).href,
  (gltf) => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxSpan = Math.max(size.x, size.z, 1e-6);
    const normScale = 12.0 / maxSpan;

    const pivot = new THREE.Group();
    root.position.set(-center.x * normScale, -box.min.y * normScale, -center.z * normScale);
    root.scale.multiplyScalar(normScale);
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material.side = THREE.DoubleSide;
      }
    });
    pivot.add(root);
    scene.add(pivot);

    stage.classList.add('live');
    [orbitBtn, resetBtn, zoomInBtn, zoomOutBtn, ...viewBtns].forEach((b) => { b.disabled = false; });
    statusEl.textContent = VIEWS.overview.note;
  },
  (xhr) => {
    if (xhr.total > 0) {
      const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
      loadingEl.textContent = `Loading 3D port model (${pct}%)...`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    loadingEl.textContent = '3D model unavailable in this browser.';
    statusEl.textContent = 'WebGL 3D view could not initialize; static renders are shown below.';
  }
);

function animate() {
  requestAnimationFrame(animate);
  if (animGoal) {
    animGoal.t = Math.min(1, animGoal.t + 0.055);
    const e = 1 - Math.pow(1 - animGoal.t, 3);
    camera.position.lerpVectors(animGoal.startEye, animGoal.eye, e);
    controls.target.lerpVectors(animGoal.startTarget, animGoal.target, e);
    if (animGoal.t >= 1) animGoal = null;
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
