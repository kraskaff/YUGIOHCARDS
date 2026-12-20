import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { createCardMesh } from './cardMesh.js';
import {
  applyQualityPreset,
  applyRarityPreset,
  getRarityShaderType,
  QUALITY_LEVELS
} from './shaders/holoShaders.js';
import { createCardCanvasTexture } from './fallbackTexture.js';
import { loadCardTexture } from '../api/imageLoader.js';

export class CardSceneManager {
  /**
   * @param {HTMLElement} container - DOM element to mount canvas in
   */
  constructor(container) {
    if (!container) {
      throw new Error('CardSceneManager requires a valid DOM container');
    }
    this.container = container;
    this.scene = new THREE.Scene();

    const width = container.clientWidth || 650;
    const height = container.clientHeight || 620;
    
    // Position camera at z=7.5 so the 3D card fits perfectly inside canvas frame with margins
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    this.camera.position.set(0, 0, 7.5);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      precision: 'highp'
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    if (typeof window !== 'undefined' && window.devicePixelRatio) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }
    
    if (this.container.appendChild) {
      this.container.appendChild(this.renderer.domElement);
    }

    // Lighting setup
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    this.dirLight.position.set(5, 5, 5);
    this.scene.add(this.ambientLight, this.dirLight);

    // Post-processing setup (MSAA 8x + SMAAPass Antialiasing)
    try {
      const gl = this.renderer.getContext();
      const isVitest = typeof process !== 'undefined' && process.env && process.env.VITEST;
      if (gl && typeof gl.getActiveUniform === 'function' && !isVitest) {
        const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? Math.min(window.devicePixelRatio, 2) : 1;
        const renderTarget = new THREE.WebGLRenderTarget(width * dpr, height * dpr, {
          samples: 8, // 8x Hardware Multi-sample Antialiasing
          colorSpace: THREE.SRGBColorSpace
        });

        this.composer = new EffectComposer(this.renderer, renderTarget);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          0.3, // bloom strength
          0.4, // radius
          0.85 // threshold
        );
        this.composer.addPass(this.bloomPass);

        const smaaPass = new SMAAPass(width * dpr, height * dpr);
        this.composer.addPass(smaaPass);
      } else {
        this.composer = null;
      }
    } catch (e) {
      this.composer = null;
    }

    this.currentMesh = null;
    this.textureLoader = new THREE.TextureLoader();
    this.animationFrameId = null;
    this.environmentMode = 'cyber';
    this.qualityLevel = QUALITY_LEVELS.HIGH;
    this._cardLoadToken = 0;
    this._lightPositionView = new THREE.Vector3();

    // Interaction states
    this.isDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };

    this._boundOnPointerDown = this.onPointerDown.bind(this);
    this._boundOnPointerMove = this.onPointerMove.bind(this);
    this._boundOnPointerUp = this.onPointerUp.bind(this);
    this._boundOnResize = this.onResize.bind(this);
    this._boundOnWheel = this.onWheel.bind(this);

    this.setupEvents();
    this.animate();
  }

  setupEvents() {
    if (typeof window === 'undefined') return;

    this.container.addEventListener('pointerdown', this._boundOnPointerDown);
    this.container.addEventListener('wheel', this._boundOnWheel, { passive: false });
    window.addEventListener('pointermove', this._boundOnPointerMove);
    window.addEventListener('pointerup', this._boundOnPointerUp);
    window.addEventListener('resize', this._boundOnResize);
    document.addEventListener('fullscreenchange', this._boundOnResize);
  }

  removeEvents() {
    if (typeof window === 'undefined') return;

    if (this.container) {
      this.container.removeEventListener('pointerdown', this._boundOnPointerDown);
      this.container.removeEventListener('wheel', this._boundOnWheel);
    }
    window.removeEventListener('pointermove', this._boundOnPointerMove);
    window.removeEventListener('pointerup', this._boundOnPointerUp);
    window.removeEventListener('resize', this._boundOnResize);
    document.removeEventListener('fullscreenchange', this._boundOnResize);
  }

  onWheel(e) {
    if (!this.camera) return;
    e.preventDefault();

    // Zoom in / out range: Z distance [2.5 .. 12.0]
    const delta = e.deltaY * 0.004;
    this.camera.position.z = Math.min(12.0, Math.max(2.5, this.camera.position.z + delta));
  }

  onPointerDown(e) {
    this.isDragging = true;
    this.previousMousePosition = { x: e.clientX, y: e.clientY };
  }

  onPointerMove(e) {
    if (!this.currentMesh) return;

    if (this.isDragging) {
      const deltaX = e.clientX - this.previousMousePosition.x;
      const deltaY = e.clientY - this.previousMousePosition.y;

      this.currentMesh.rotation.y += deltaX * 0.01;
      this.currentMesh.rotation.x += deltaY * 0.01;

      this.previousMousePosition = { x: e.clientX, y: e.clientY };
    } else if (this.container.getBoundingClientRect) {
      const rect = this.container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const mouseX = (e.clientX - rect.left) / rect.width - 0.5;
        const mouseY = (e.clientY - rect.top) / rect.height - 0.5;
        
        if (mouseX >= -1 && mouseX <= 1 && mouseY >= -1 && mouseY <= 1) {
          // Allowed hover tilt angle (0.4375 rad)
          this.currentMesh.rotation.y = mouseX * 0.4375;
          this.currentMesh.rotation.x = mouseY * 0.4375;
        }
      }
    }
  }

  onPointerUp() {
    this.isDragging = false;
  }

  onResize() {
    if (!this.container || !this.camera || !this.renderer) return;
    const width = this.container.clientWidth || 650;
    const height = this.container.clientHeight || 620;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
  }

  /**
   * Loads card metadata and displays 3D mesh
   * @param {Object} cardData 
   * @returns {THREE.Mesh} Created card mesh
   */
  loadCard(cardData = {}) {
    const loadToken = ++this._cardLoadToken;
    if (this.currentMesh) {
      this.scene.remove(this.currentMesh);
      if (this.currentMesh.geometry) this.currentMesh.geometry.dispose();
      if (Array.isArray(this.currentMesh.material)) {
        this.currentMesh.material.forEach((mat) => mat.dispose && mat.dispose());
      } else if (this.currentMesh.material) {
        this.currentMesh.material.dispose();
      }
    }

    // 1. Create initial procedural Canvas Texture
    const { texture, updateImage } = createCardCanvasTexture(cardData);
    this.currentMesh = createCardMesh(cardData, texture);
    const targetMesh = this.currentMesh;
    this.scene.add(this.currentMesh);
    this.currentMesh.rotation.set(0, 0, 0);
    if (this.camera) {
      this.camera.position.set(0, 0, 7.5);
    }

    // 2. Load full resolution card image via CORS-safe Blob URL loader
    const imageUrl = cardData?.card_images?.[0]?.image_url || cardData?.card_images?.[0]?.image_url_small || '';
    if (imageUrl) {
      loadCardTexture(this.textureLoader, imageUrl)
        .then((loadedTexture) => {
          if (this._cardLoadToken === loadToken && this.currentMesh === targetMesh && targetMesh.userData.frontMaterial) {
            targetMesh.userData.frontMaterial.uniforms.uCardTexture.value = loadedTexture;
            targetMesh.userData.frontMaterial.needsUpdate = true;
          } else if (loadedTexture?.dispose) {
            loadedTexture.dispose();
          }
        })
        .catch((err) => {
          console.warn('Card image texture load warning, fallback canvas active', err);
        });

      // Also try embedding artwork image into 2D canvas texture
      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (this._cardLoadToken === loadToken && this.currentMesh === targetMesh) updateImage(img);
        };
        img.src = imageUrl;
      }
    }

    // 3. Load official card back image scan (Yugipedia high-res EN card back)
    const cardBackUrl = 'https://ms.yugipedia.com/e/e5/Back-EN.png';
    loadCardTexture(this.textureLoader, cardBackUrl)
      .then((loadedBackTexture) => {
        if (this._cardLoadToken === loadToken && this.currentMesh === targetMesh &&
            typeof targetMesh.userData.updateBackImage === 'function' && loadedBackTexture?.image) {
          targetMesh.userData.updateBackImage(loadedBackTexture.image);
        } else if (loadedBackTexture?.dispose) {
          loadedBackTexture.dispose();
        }
      })
      .catch(() => {
        // Procedural authentic card back texture is active as fallback
      });

    return this.currentMesh;
  }

  /**
   * Override rarity shader effect on active card mesh using Card Uber Shader preset IDs.
   * @param {string|number} rarityType - Rarity name string or RARITY_PRESETS integer
   */
  setRarityOverride(rarityType = 'common') {
    if (!this.currentMesh) return;
    const rarityMode = typeof rarityType === 'number'
      ? rarityType
      : getRarityShaderType(rarityType);

    const mat = this.currentMesh.userData.frontMaterial;
    if (mat?.uniforms) {
      applyRarityPreset(mat, rarityMode);
      applyQualityPreset(mat, this.qualityLevel);
      this.currentMesh.userData.rarityType = mat.userData.rarityMode;
    }
  }

  setQualityLevel(level = QUALITY_LEVELS.HIGH) {
    const numericLevel = typeof level === 'string'
      ? QUALITY_LEVELS[level.toUpperCase()] ?? QUALITY_LEVELS.HIGH
      : Math.max(QUALITY_LEVELS.LOW, Math.min(QUALITY_LEVELS.HIGH, Number(level)));
    this.qualityLevel = numericLevel;
    const material = this.currentMesh?.userData?.frontMaterial;
    if (material?.uniforms) applyQualityPreset(material, numericLevel);
  }

  setDebugMode(mode = 0) {
    const material = this.currentMesh?.userData?.frontMaterial;
    if (material?.uniforms?.uDebugMode) material.uniforms.uDebugMode.value = Number(mode) || 0;
  }

  /**
   * Switch 3D studio environment lighting & background modes (Item 3)
   * @param {'cyber' | 'studio' | 'temple'} mode
   */
  setEnvironmentMode(mode = 'cyber') {
    this.environmentMode = mode;
    if (this.container) {
      this.container.classList.remove('env-cyber', 'env-studio', 'env-temple');
      this.container.classList.add(`env-${mode}`);
    }

    if (mode === 'cyber') {
      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 1.1;
      this.dirLight.color.setHex(0x38bdf8);
      this.dirLight.intensity = 1.4;
      this.dirLight.position.set(5, 5, 5);
      if (this.bloomPass) {
        this.bloomPass.strength = 0.3;
        this.bloomPass.threshold = 0.82;
      }
    } else if (mode === 'studio') {
      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 1.4;
      this.dirLight.color.setHex(0xffffff);
      this.dirLight.intensity = 1.6;
      this.dirLight.position.set(0, 8, 5);
      if (this.bloomPass) {
        this.bloomPass.strength = 0.15;
        this.bloomPass.threshold = 0.9;
      }
    } else if (mode === 'temple') {
      this.ambientLight.color.setHex(0xffeaad);
      this.ambientLight.intensity = 1.2;
      this.dirLight.color.setHex(0xf5c542);
      this.dirLight.intensity = 1.8;
      this.dirLight.position.set(-4, 6, 6);
      if (this.bloomPass) {
        this.bloomPass.strength = 0.45;
        this.bloomPass.threshold = 0.78;
      }
    }
  }

  /**
   * Set live custom shader parameters without introducing time-based animation.
   * @param {Object} params - { intensity, phase, glitter, metallic }
   */
  setCustomShaderUniforms(params = {}) {
    const uniforms = this.currentMesh?.userData?.frontMaterial?.uniforms;
    if (!uniforms) return;

    if (params.intensity !== undefined && uniforms.uFoilIntensity) {
      uniforms.uFoilIntensity.value = Math.max(0, parseFloat(params.intensity));
    }
    if (params.phase !== undefined && uniforms.uSpectrumPhaseOffset) {
      uniforms.uSpectrumPhaseOffset.value = parseFloat(params.phase);
    }
    if (params.glitter !== undefined && uniforms.uSparkleDensity) {
      uniforms.uSparkleDensity.value = Math.max(0, Math.min(1, parseFloat(params.glitter)));
    }
    if (params.metallic !== undefined) {
      const value = Math.max(0, Math.min(1, parseFloat(params.metallic)));
      if (uniforms.uMetallicTextReflectivity) uniforms.uMetallicTextReflectivity.value = value;
      if (uniforms.uBorderMetalReflectivity) uniforms.uBorderMetalReflectivity.value = value;
    }
  }

  updateShaderFrameState() {
    const material = this.currentMesh?.userData?.frontMaterial;
    if (!material?.uniforms || !this.camera || !this.dirLight) return;
    if (material.uniforms.uLightPositionView) {
      this.camera.updateMatrixWorld(true);
      this.dirLight.getWorldPosition(this._lightPositionView);
      this._lightPositionView.applyMatrix4(this.camera.matrixWorldInverse);
      material.uniforms.uLightPositionView.value.copy(this._lightPositionView);
    }
  }

  animate() {
    this.animationFrameId = requestAnimationFrame(() => this.animate());
    this.updateShaderFrameState();

    if (this.composer) {
      this.composer.render();
    } else if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    if (typeof cancelAnimationFrame === 'function' && this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.removeEvents();
    if (this.renderer && this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
