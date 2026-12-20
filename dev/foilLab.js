// Visual calibration harness. Renders every rarity preset into its own scissored
// tile with identical framing, light and card texture. Not part of the app bundle.
import * as THREE from 'three';
import { createCardCanvasTexture } from '../src/three/fallbackTexture.js';
import { createHoloMaterial, applyRarityPreset, applyQualityPreset } from '../src/three/shaders/holoShaders.js';
import { RARITY_PRESETS, RARITY_PRESET_CONFIGS } from '../src/three/shaders/rarityPresets.js';

const params = new URLSearchParams(location.search);
const only = params.has('only') ? Number(params.get('only')) : null;
const debugMode = Number(params.get('debug') || 0);
const quality = Number(params.get('quality') ?? 2);
const yaw = Number(params.get('yaw') ?? 0.30);
const pitch = Number(params.get('pitch') ?? -0.16);
const lightAz = Number(params.get('lightAz') ?? 0.45);

const ORDER = [
  RARITY_PRESETS.COMMON,
  RARITY_PRESETS.RARE,
  RARITY_PRESETS.SUPER_RARE,
  RARITY_PRESETS.ULTRA_RARE,
  RARITY_PRESETS.LEGACY_SECRET_RARE,
  RARITY_PRESETS.PRISMATIC_SECRET,
  RARITY_PRESETS.SPEED_DUEL_PRISMATIC,
  RARITY_PRESETS.PLATINUM_SECRET,
  RARITY_PRESETS.GOLD_ULTRA,
  RARITY_PRESETS.GOLD_MOVIE_PACK,
  RARITY_PRESETS.STARFOIL,
  RARITY_PRESETS.SHATTERFOIL,
  RARITY_PRESETS.MOSAIC_FOIL,
  RARITY_PRESETS.DUEL_TERMINAL,
  RARITY_PRESETS.PLATINUM_RARE,
  RARITY_PRESETS.COLLECTORS_RARE,
  RARITY_PRESETS.QUARTER_CENTURY_SECRET
];

const tiles = only !== null ? [only] : ORDER;
const cols = only !== null ? 1 : 6;
const rows = Math.ceil(tiles.length / cols);

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, alpha: false, preserveDrawingBuffer: true
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setPixelRatio(1);
renderer.setClearColor(0x14161c, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 0, 8.4);

const { texture } = createCardCanvasTexture({
  name: 'Calibration Target',
  type: 'Effect Monster',
  race: 'Spellcaster',
  desc: 'Reference geometry for foil calibration. No copyrighted artwork is used.',
  atk: 2500, def: 2100, level: 7, attribute: 'LIGHT'
});

const geometry = new THREE.PlaneGeometry(3.5, 3.5 * 1.4576);
const material = createHoloMaterial(texture, RARITY_PRESETS.COMMON);

// Optional real card scan, to check region-mask alignment against a genuine
// layout rather than the procedural placeholder.
const cardUrl = params.get('card');
if (cardUrl) {
  import('../src/api/imageLoader.js').then(({ loadCardTexture }) =>
    loadCardTexture(new THREE.TextureLoader(), cardUrl).then((loaded) => {
      material.uniforms.uCardTexture.value = loaded;
      window.__cardLoaded = true;
    })
  ).catch((error) => console.warn('card load failed', error));
}
material.uniforms.uDebugMode.value = debugMode;
const mesh = new THREE.Mesh(geometry, material);
mesh.rotation.set(pitch, yaw, 0);
scene.add(mesh);

const lightWorld = new THREE.Vector3(Math.sin(lightAz) * 6, 5, 6.5);
const lightView = new THREE.Vector3();

const labels = document.getElementById('labels');
labels.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
labels.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
for (const mode of tiles) {
  const cell = document.createElement('div');
  cell.textContent = RARITY_PRESET_CONFIGS[mode]?.label ?? `mode ${mode}`;
  labels.appendChild(cell);
}

document.getElementById('hud').textContent =
  `quality=${quality} debug=${debugMode} yaw=${yaw} pitch=${pitch} lightAz=${lightAz}`;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
resize();

function render() {
  const w = renderer.domElement.width;
  const h = renderer.domElement.height;
  const tw = Math.floor(w / cols);
  const th = Math.floor(h / rows);

  renderer.setScissorTest(false);
  renderer.clear(true, true, true);
  renderer.setScissorTest(true);

  camera.aspect = tw / th;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  lightView.copy(lightWorld).applyMatrix4(camera.matrixWorldInverse);

  tiles.forEach((mode, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = col * tw;
    const y = h - (row + 1) * th;
    renderer.setViewport(x, y, tw, th);
    renderer.setScissor(x, y, tw, th);

    applyRarityPreset(material, mode);
    applyQualityPreset(material, quality);
    material.uniforms.uDebugMode.value = debugMode;
    material.uniforms.uLightPositionView.value.copy(lightView);
    renderer.render(scene, camera);
  });

  requestAnimationFrame(render);
}
render();

// Persists the current frame (plus label overlay) to dev/captures/<name>.png.
window.captureFrame = async function captureFrame(name = 'frame') {
  const composite = document.createElement('canvas');
  composite.width = renderer.domElement.width;
  composite.height = renderer.domElement.height;
  const ctx = composite.getContext('2d');
  ctx.drawImage(renderer.domElement, 0, 0);
  ctx.font = '13px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  const tw = Math.floor(composite.width / cols);
  const th = Math.floor(composite.height / rows);
  tiles.forEach((mode, index) => {
    const label = RARITY_PRESET_CONFIGS[mode]?.label ?? `mode ${mode}`;
    const x = (index % cols) * tw + 6;
    const y = Math.floor(index / cols) * th + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 3, y - 2, ctx.measureText(label).width + 8, 18);
    ctx.fillStyle = '#e6ecf7';
    ctx.fillText(label, x, y);
  });
  const blob = await new Promise((done) => composite.toBlob(done, 'image/png'));
  const response = await fetch('/__save-frame', {
    method: 'POST',
    headers: { 'x-frame-name': name },
    body: blob
  });
  return response.text();
};
