import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import { CardSceneManager } from '../../src/three/cardScene.js';
import { DEBUG_MODES, QUALITY_LEVELS, RARITY_PRESETS } from '../../src/three/shaders/holoShaders.js';

describe('CardSceneManager 3D Interaction Engine', () => {
  let container;
  let sceneManager;

  beforeEach(() => {
    container = document.createElement('div');
    Object.defineProperty(container, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(container, 'clientHeight', { value: 600, configurable: true });
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (sceneManager) {
      sceneManager.dispose();
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('should initialize Three.js scene, camera, renderer, and lights', () => {
    sceneManager = new CardSceneManager(container);

    expect(sceneManager.scene).toBeInstanceOf(THREE.Scene);
    expect(sceneManager.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(sceneManager.camera.position.z).toBe(7.5);
    expect(sceneManager.container.contains(sceneManager.renderer.domElement)).toBe(true);
  });

  it('should load card data and create 3D mesh in scene with numeric rarity mode', () => {
    sceneManager = new CardSceneManager(container);
    const mockCard = {
      id: 89631139,
      name: 'Blue-Eyes White Dragon',
      rarity: 'Ultra Rare',
      card_images: [{ image_url: 'https://images.ygoprodeck.com/images/cards/89631139.jpg' }]
    };

    const mesh = sceneManager.loadCard(mockCard);

    expect(mesh).toBeDefined();
    expect(sceneManager.currentMesh).toBe(mesh);
    expect(sceneManager.scene.children).toContain(mesh);
    // rarityType is now numeric in Card Uber Shader
    expect(mesh.userData.rarityType).toBe(RARITY_PRESETS.ULTRA_RARE);
    expect(mesh.userData.frontMaterial.uniforms.uRarityMode.value).toBe(RARITY_PRESETS.ULTRA_RARE);
  });

  it('should override card rarity shader uniform with setRarityOverride', () => {
    sceneManager = new CardSceneManager(container);
    const mockCard = {
      id: 46986414,
      name: 'Dark Magician',
      rarity: 'Common'
    };

    sceneManager.loadCard(mockCard);
    expect(sceneManager.currentMesh.userData.rarityType).toBe(RARITY_PRESETS.COMMON);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uRarityMode.value).toBe(RARITY_PRESETS.COMMON);

    // Override to Secret Rare by name string
    sceneManager.setRarityOverride('Secret Rare');
    expect(sceneManager.currentMesh.userData.rarityType).toBe(RARITY_PRESETS.SECRET_RARE);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uRarityMode.value).toBe(RARITY_PRESETS.SECRET_RARE);

    // Override applies the complete Quarter Century preset, not only its integer ID.
    sceneManager.setRarityOverride('Quarter Century Secret Rare');
    expect(sceneManager.currentMesh.userData.rarityType).toBe(RARITY_PRESETS.QUARTER_CENTURY_SECRET);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uEnableSparkles.value).toBe(true);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uFullSurfaceCoverage.value).toBe(1.0);
    expect(sceneManager.currentMesh.userData.frontMaterial.userData.rarityId).toBe('quarter_century_secret_rare');
  });

  it('should expose quality and debug controls through the scene manager', () => {
    sceneManager = new CardSceneManager(container);
    sceneManager.loadCard({ id: 1, name: 'Collector', rarity: "Collector's Rare" });

    sceneManager.setQualityLevel(QUALITY_LEVELS.LOW);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uQualityLevel.value).toBe(QUALITY_LEVELS.LOW);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uEnableParallax.value).toBe(false);

    sceneManager.setQualityLevel(QUALITY_LEVELS.HIGH);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uEnableParallax.value).toBe(true);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uHeightScale.value).toBeGreaterThan(0);

    sceneManager.setDebugMode(DEBUG_MODES.MASK_FULL_SURFACE);
    expect(sceneManager.currentMesh.userData.frontMaterial.uniforms.uDebugMode.value).toBe(DEBUG_MODES.MASK_FULL_SURFACE);
  });

  it('should dispose previous card mesh when loading a new card', () => {
    sceneManager = new CardSceneManager(container);
    const firstCard = { id: 1, name: 'Card 1', rarity: 'Common' };
    const secondCard = { id: 2, name: 'Card 2', rarity: 'Secret Rare' };

    const mesh1 = sceneManager.loadCard(firstCard);
    expect(sceneManager.scene.children).toContain(mesh1);

    const mesh2 = sceneManager.loadCard(secondCard);
    expect(sceneManager.scene.children).not.toContain(mesh1);
    expect(sceneManager.scene.children).toContain(mesh2);
    expect(sceneManager.currentMesh).toBe(mesh2);
  });

  it('should handle pointer drag interaction to rotate mesh', () => {
    sceneManager = new CardSceneManager(container);
    const mockCard = { id: 1, name: 'Card 1', rarity: 'Common' };
    sceneManager.loadCard(mockCard);

    const initialRotX = sceneManager.currentMesh.rotation.x;
    const initialRotY = sceneManager.currentMesh.rotation.y;

    const downEvent = new PointerEvent('pointerdown', { clientX: 100, clientY: 100 });
    container.dispatchEvent(downEvent);
    expect(sceneManager.isDragging).toBe(true);

    const moveEvent = new PointerEvent('pointermove', { clientX: 150, clientY: 120 });
    window.dispatchEvent(moveEvent);

    expect(sceneManager.currentMesh.rotation.y).toBeGreaterThan(initialRotY);
    expect(sceneManager.currentMesh.rotation.x).toBeGreaterThan(initialRotX);

    window.dispatchEvent(new PointerEvent('pointerup'));
    expect(sceneManager.isDragging).toBe(false);
  });

  it('should keep random effects time-independent and upload the light in view space', () => {
    sceneManager = new CardSceneManager(container);
    const mockCard = { id: 1, name: 'Card 1', rarity: 'Secret Rare' };
    sceneManager.loadCard(mockCard);

    const material = sceneManager.currentMesh.userData.frontMaterial;
    expect(material.uniforms.uTime).toBeUndefined();

    sceneManager.camera.updateMatrixWorld(true);
    sceneManager.updateShaderFrameState();
    const expected = sceneManager.dirLight.position.clone().applyMatrix4(sceneManager.camera.matrixWorldInverse);
    expect(material.uniforms.uLightPositionView.value.distanceTo(expected)).toBeLessThan(1e-6);
  });
});
