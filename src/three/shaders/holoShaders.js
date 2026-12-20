import * as THREE from 'three';
import { VERTEX_SHADER, FRAGMENT_SHADER } from './cardFoil.glsl.js';
import {
  RARITY_PRESETS,
  RARITY_LABELS,
  RARITY_PRESET_CONFIGS,
  PATTERN_MODES,
  getPresetConfig
} from './rarityPresets.js';

export { RARITY_PRESETS, RARITY_LABELS, RARITY_PRESET_CONFIGS, PATTERN_MODES };

export const QUALITY_LEVELS = Object.freeze({ LOW: 0, MEDIUM: 1, HIGH: 2 });
const QUALITY_NAMES = Object.freeze({ 0: 'low', 1: 'medium', 2: 'high' });

export const DEBUG_MODES = Object.freeze({
  FINAL_COMPOSITE: 0,
  MASK_ARTWORK: 1,
  MASK_NAME: 2,
  MASK_ARTWORK_BORDER: 3,
  MASK_OUTER_BORDER: 4,
  MASK_BACKGROUND: 5,
  MASK_TEXT_BOX: 6,
  MASK_FULL_SURFACE: 7,
  MASK_SECURITY_HOLOGRAM: 8,
  LAYER_VIEW_REFLECTION: 9,
  LAYER_LIGHT_REFLECTION: 10,
  LAYER_FRESNEL: 11,
  LAYER_DIFFRACTION: 12,
  LAYER_PATTERN: 13,
  LAYER_SPARKLES: 14,
  LAYER_NORMALS: 15,
  LAYER_METALLIC_REGIONS: 16,
  LAYER_WATERMARK: 17
});

export const DEBUG_MODE_LABELS = Object.freeze({
  [DEBUG_MODES.FINAL_COMPOSITE]: 'Final Composite',
  [DEBUG_MODES.MASK_ARTWORK]: 'Mask: Artwork',
  [DEBUG_MODES.MASK_NAME]: 'Mask: Name',
  [DEBUG_MODES.MASK_ARTWORK_BORDER]: 'Mask: Artwork Border',
  [DEBUG_MODES.MASK_OUTER_BORDER]: 'Mask: Outer Border',
  [DEBUG_MODES.MASK_BACKGROUND]: 'Mask: Background',
  [DEBUG_MODES.MASK_TEXT_BOX]: 'Mask: Text Box',
  [DEBUG_MODES.MASK_FULL_SURFACE]: 'Mask: Full Surface',
  [DEBUG_MODES.MASK_SECURITY_HOLOGRAM]: 'Mask: Security Hologram',
  [DEBUG_MODES.LAYER_VIEW_REFLECTION]: 'Layer: View Reflection',
  [DEBUG_MODES.LAYER_LIGHT_REFLECTION]: 'Layer: Light Reflection',
  [DEBUG_MODES.LAYER_FRESNEL]: 'Layer: Fresnel',
  [DEBUG_MODES.LAYER_DIFFRACTION]: 'Layer: Diffraction',
  [DEBUG_MODES.LAYER_PATTERN]: 'Layer: Pattern',
  [DEBUG_MODES.LAYER_SPARKLES]: 'Layer: Stable Sparkles',
  [DEBUG_MODES.LAYER_NORMALS]: 'Layer: Emboss Normals',
  [DEBUG_MODES.LAYER_METALLIC_REGIONS]: 'Layer: Metallic Regions',
  [DEBUG_MODES.LAYER_WATERMARK]: 'Layer: Watermark'
});

/**
 * Maps API/display rarity strings to runtime preset IDs.
 *
 * Order matters: the generic `rare` test at the bottom matches almost every
 * printed rarity name, so each specific treatment has to be tested before it.
 * Anything that reaches the bottom rule renders as a plain silver-title Rare,
 * which is why misordering here shows up as gold cards rendering silver.
 */
export function getRarityShaderType(rarityName = '') {
  if (!rarityName || typeof rarityName !== 'string') return RARITY_PRESETS.COMMON;
  const rarity = rarityName.toLowerCase();

  if (rarity.includes('quarter') && rarity.includes('century')) return RARITY_PRESETS.QUARTER_CENTURY_SECRET;
  if (rarity.includes('speed duel') && rarity.includes('prismatic')) return RARITY_PRESETS.SPEED_DUEL_PRISMATIC;
  if (rarity.includes('platinum') && rarity.includes('secret')) return RARITY_PRESETS.PLATINUM_SECRET;
  if (rarity.includes('prismatic')) return RARITY_PRESETS.PRISMATIC_SECRET;
  if (rarity.includes('collector')) return RARITY_PRESETS.COLLECTORS_RARE;

  // Ultimate Rare is a relief/emboss treatment, not a plain foil title. The
  // emboss preset is the closest available match; its title is silver where the
  // physical card is gold, pending a dedicated calibrated preset.
  if (rarity.includes('ultimate')) return RARITY_PRESETS.COLLECTORS_RARE;

  // Every gold-family rarity must reach a gold preset. Tested before `secret`
  // and before the generic rules so Gold Rare, Premium Gold Rare, Ghost/Gold
  // Rare and Gold Secret Rare stop falling through to the silver title.
  if (rarity.includes('gold') && rarity.includes('movie')) return RARITY_PRESETS.GOLD_MOVIE_PACK;
  if (rarity.includes('gold')) return RARITY_PRESETS.GOLD_ULTRA;

  if (rarity.includes('shatter')) return RARITY_PRESETS.SHATTERFOIL;
  if (rarity.includes('mosaic')) return RARITY_PRESETS.MOSAIC_FOIL;
  if (rarity.includes('starfoil') || rarity.includes('star foil')) return RARITY_PRESETS.STARFOIL;
  if (rarity.includes('duel terminal') || rarity.includes('dual terminal') || rarity.includes('terminal')) return RARITY_PRESETS.DUEL_TERMINAL;
  if (rarity.includes('platinum')) return RARITY_PRESETS.PLATINUM_RARE;
  if (rarity.includes('secret')) return RARITY_PRESETS.LEGACY_SECRET_RARE;

  // Parallel Rare is a full-surface foil over an otherwise normal card. Ultra
  // and Super Parallel keep their title treatment below; a plain/Normal
  // Parallel Rare has no foil title at all, so a silver one would be invented.
  if (rarity.includes('parallel') && !rarity.includes('ultra') && !rarity.includes('super')) {
    return RARITY_PRESETS.COMMON;
  }

  if (rarity.includes('ultra')) return RARITY_PRESETS.ULTRA_RARE;
  if (rarity.includes('super')) return RARITY_PRESETS.SUPER_RARE;
  if (rarity.includes('rare')) return RARITY_PRESETS.RARE;
  return RARITY_PRESETS.COMMON;
}

function makeDataTexture(data, width, height, colorSpace = THREE.NoColorSpace) {
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createSolidTechnicalTexture(r = 0, g = 0, b = 0, a = 255) {
  return makeDataTexture(new Uint8Array([r, g, b, a]), 1, 1);
}

function deterministicHash(x, y, salt = 0) {
  let value = Math.imul((x + 1) ^ (salt * 374761393), 668265263);
  value = Math.imul(value ^ (y + 1), 2246822519);
  value ^= value >>> 13;
  value = Math.imul(value, 3266489917);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

/**
 * Two packed technical textures:
 * mask0 = R artwork, G name, B artwork border, A outer border.
 * mask1 = R background, G text box, B full surface, A security hologram.
 */
export function createProceduralRegionMaskTextures(width = 512, height = 746) {
  const mask0 = new Uint8Array(width * height * 4);
  const mask1 = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const py = (height - 1 - y) / height;
    for (let x = 0; x < width; x += 1) {
      const px = x / width;
      const index = (y * width + x) * 4;

      const artwork = px >= 0.117 && px <= 0.883 && py >= 0.168 && py <= 0.693;
      const name = px >= 0.070 && px <= 0.930 && py >= 0.048 && py <= 0.122;
      const artworkBorderOuter = px >= 0.105 && px <= 0.895 && py >= 0.157 && py <= 0.704;
      const artworkBorderInner = px >= 0.117 && px <= 0.883 && py >= 0.168 && py <= 0.693;
      const artworkBorder = artworkBorderOuter && !artworkBorderInner;
      const outerBorder = px >= 0.039 && px <= 0.961 && py >= 0.027 && py <= 0.973 &&
        (px <= 0.065 || px >= 0.935 || py <= 0.052 || py >= 0.948);
      const textBox = px >= 0.070 && px <= 0.930 && py >= 0.710 && py <= 0.952;
      const fullSurface = px >= 0.039 && px <= 0.961 && py >= 0.027 && py <= 0.973;
      const security = px >= 0.855 && px <= 0.925 && py >= 0.920 && py <= 0.966;
      const background = fullSurface && !artwork && !name && !textBox && !artworkBorder && !outerBorder;

      mask0[index] = artwork ? 255 : 0;
      mask0[index + 1] = name ? 255 : 0;
      mask0[index + 2] = artworkBorder ? 255 : 0;
      mask0[index + 3] = outerBorder ? 255 : 0;
      mask1[index] = background ? 255 : 0;
      mask1[index + 1] = textBox ? 255 : 0;
      mask1[index + 2] = fullSurface ? 255 : 0;
      mask1[index + 3] = security ? 255 : 0;
    }
  }

  return {
    regionMask0: makeDataTexture(mask0, width, height),
    regionMask1: makeDataTexture(mask1, width, height)
  };
}

/**
 * Permanent RGBA pattern data. R=coverage, G=local orientation,
 * B=spectrum phase, A=intensity variation. No per-frame or per-load random.
 *
 * `shatter` builds seamless Voronoi shards (each facet keeps its own grating
 * orientation, so the spectrum breaks along the cracks). `mosaic` builds a fine
 * tile grid. Both are deterministic technical fallbacks, not measurements of a
 * physical card; authored maps should replace them during calibration.
 *
 * @param {number} size
 * @param {'shatter'|'mosaic'} style
 */
export function createProceduralPatternTexture(size = 256, style = 'shatter') {
  const data = new Uint8Array(size * size * 4);
  const cellCount = style === 'mosaic' ? 32 : 11;
  const cellSize = size / cellCount;

  const seedFor = (cellX, cellY) => {
    const wrappedX = ((cellX % cellCount) + cellCount) % cellCount;
    const wrappedY = ((cellY % cellCount) + cellCount) % cellCount;
    return {
      wrappedX,
      wrappedY,
      x: (cellX + 0.15 + 0.7 * deterministicHash(wrappedX, wrappedY, 11)) * cellSize,
      y: (cellY + 0.15 + 0.7 * deterministicHash(wrappedX, wrappedY, 12)) * cellSize
    };
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const baseCellX = Math.floor(x / cellSize);
      const baseCellY = Math.floor(y / cellSize);

      let nearest = Infinity;
      let second = Infinity;
      let ownerX = baseCellX;
      let ownerY = baseCellY;

      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const seed = seedFor(baseCellX + ox, baseCellY + oy);
          const distance = Math.hypot(x - seed.x, y - seed.y);
          if (distance < nearest) {
            second = nearest;
            nearest = distance;
            ownerX = seed.wrappedX;
            ownerY = seed.wrappedY;
          } else if (distance < second) {
            second = distance;
          }
        }
      }

      // Distance to the facet edge, normalized so crack width is scale-independent.
      const edgeDistance = (second - nearest) / cellSize;
      const crackWidth = style === 'mosaic' ? 0.10 : 0.07;
      const coverage = Math.min(1, Math.max(0, edgeDistance / crackWidth));

      const orientation = deterministicHash(ownerX, ownerY, 1);
      const phase = deterministicHash(ownerX, ownerY, 2);
      const intensity = 0.55 + deterministicHash(ownerX, ownerY, 3) * 0.45;

      data[index] = Math.round(coverage * 255);
      data[index + 1] = Math.round(orientation * 255);
      data[index + 2] = Math.round(phase * 255);
      data[index + 3] = Math.round(intensity * 255);
    }
  }
  const texture = makeDataTexture(data, size, size);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Smooth deterministic relief fallback. RG hold the tangent-space normal derived
 * from central differences of the height field in A; B holds micro roughness.
 * Per-texel white noise would read as sparkle dirt rather than embossing, so the
 * height field is band-limited value noise instead.
 */
export function createProceduralNormalHeightTexture(size = 128) {
  const gridSize = 8;
  const smoothStep = (t) => t * t * (3 - 2 * t);
  const heightAt = (x, y) => {
    const gx = (x / size) * gridSize;
    const gy = (y / size) * gridSize;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = smoothStep(gx - x0);
    const fy = smoothStep(gy - y0);
    const wrap = (v) => ((v % gridSize) + gridSize) % gridSize;
    const corner = (cx, cy) => deterministicHash(wrap(cx), wrap(cy), 5);
    const top = corner(x0, y0) * (1 - fx) + corner(x0 + 1, y0) * fx;
    const bottom = corner(x0, y0 + 1) * (1 - fx) + corner(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      heights[y * size + x] = heightAt(x, y);
    }
  }

  const sample = (x, y) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * 0.5;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * 0.5;
      const height = heights[y * size + x];
      data[index] = Math.round(Math.max(0, Math.min(255, 128 - dx * 255)));
      data[index + 1] = Math.round(Math.max(0, Math.min(255, 128 - dy * 255)));
      data[index + 2] = 255;
      data[index + 3] = Math.round(height * 255);
    }
  }
  return makeDataTexture(data, size, size);
}

export function createProceduralExclusionTexture(width = 128, height = 186) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const px = x / width;
      const py = y / height;
      const excluded = px >= 0.85 && px <= 0.93 && py >= 0.915 && py <= 0.97;
      const value = excluded ? 255 : 0;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return makeDataTexture(data, width, height);
}

export function createProceduralWatermarkTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const nx = x / size - 0.5;
      const ny = y / size - 0.5;
      const ring = Math.abs(Math.hypot(nx, ny) - 0.22) < 0.018;
      const cross = (Math.abs(nx) < 0.012 && Math.abs(ny) < 0.26) ||
        (Math.abs(ny) < 0.012 && Math.abs(nx) < 0.26);
      const value = ring || cross ? 255 : 0;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return makeDataTexture(data, size, size);
}

let sharedTextures = null;
function getSharedTextures() {
  if (!sharedTextures) {
    const regionMasks = createProceduralRegionMaskTextures();
    const patternShatter = createProceduralPatternTexture(256, 'shatter');
    sharedTextures = {
      ...regionMasks,
      patternShatter,
      patternMosaic: createProceduralPatternTexture(256, 'mosaic'),
      pattern: patternShatter,
      normalHeight: createProceduralNormalHeightTexture(),
      exclusion: createProceduralExclusionTexture(),
      watermark: createProceduralWatermarkTexture()
    };
  }
  return sharedTextures;
}

const LAYER_UNIFORMS = Object.freeze({
  dielectric: 'uEnableDielectric',
  foil: 'uEnableFoil',
  diffraction: 'uEnableDiffraction',
  directionalPattern: 'uEnableDirectionalPattern',
  fullSurfacePattern: 'uEnableFullSurfacePattern',
  sparkles: 'uEnableSparkles',
  emboss: 'uEnableEmboss',
  normalMap: 'uEnableNormalMap',
  microNormal: 'uEnableMicroNormal',
  parallax: 'uEnableParallax',
  clearCoat: 'uEnableClearCoat',
  metallicText: 'uEnableMetallicText',
  borderMetal: 'uEnableBorderMetal',
  silverFoil: 'uEnableSilverFoil',
  goldFoil: 'uEnableGoldFoil',
  securityHologram: 'uEnableSecurityHologram'
});

const PARAMETER_UNIFORMS = Object.freeze({
  artworkCoverage: 'uArtworkCoverage',
  nameCoverage: 'uNameCoverage',
  artworkBorderCoverage: 'uArtworkBorderCoverage',
  outerBorderCoverage: 'uOuterBorderCoverage',
  backgroundCoverage: 'uBackgroundCoverage',
  textBoxCoverage: 'uTextBoxCoverage',
  fullSurfaceCoverage: 'uFullSurfaceCoverage',
  foilColor: 'uFoilColor',
  foilReflectivity: 'uFoilReflectivity',
  foilRoughness: 'uFoilRoughness',
  foilOpacity: 'uFoilOpacity',
  dielectricSpecular: 'uDielectricSpecular',
  clearCoatIntensity: 'uClearCoatIntensity',
  clearCoatRoughness: 'uClearCoatRoughness',
  rainbowIntensity: 'uRainbowIntensity',
  rainbowSaturation: 'uRainbowSaturation',
  diffractionFrequency: 'uDiffractionFrequency',
  spectrumPhaseOffset: 'uSpectrumPhaseOffset',
  envIntensity: 'uEnvIntensity',
  foilAbsorb: 'uFoilAbsorb',
  baseArtVisibility: 'uBaseArtVisibility',
  baseArtDarkening: 'uBaseArtDarkening',
  baseArtDesaturation: 'uBaseArtDesaturation',
  frontalWhitening: 'uFrontalWhitening',
  viewReflectionIntensity: 'uViewReflectionIntensity',
  lightReflectionIntensity: 'uLightReflectionIntensity',
  fresnelIntensity: 'uFresnelIntensity',
  anisotropy: 'uAnisotropy',
  optionalDirectionalPhase: 'uOptionalDirectionalPhase',
  patternMode: 'uPatternMode',
  patternFrequency: 'uPatternFrequency',
  patternOpacity: 'uPatternOpacity',
  patternContrast: 'uPatternContrast',
  patternRotationRadians: 'uPatternRotationRadians',
  horizontalComponentIntensity: 'uHorizontalComponentIntensity',
  verticalComponentIntensity: 'uVerticalComponentIntensity',
  junctionBoost: 'uJunctionBoost',
  sparkleDensity: 'uSparkleDensity',
  sparkleSharpness: 'uSparkleSharpness',
  sparkleCellCount: 'uSparkleCellCount',
  artworkEmbossStrength: 'uArtworkEmbossStrength',
  artworkHeightScale: 'uArtworkHeightScale',
  artworkNormalStrength: 'uArtworkNormalStrength',
  artworkMicroNormalStrength: 'uArtworkMicroNormalStrength',
  borderEmbossStrength: 'uBorderEmbossStrength',
  borderHeightScale: 'uBorderHeightScale',
  borderNormalStrength: 'uBorderNormalStrength',
  borderMicroNormalStrength: 'uBorderMicroNormalStrength',
  embossStrength: 'uEmbossStrength',
  normalStrength: 'uNormalStrength',
  microNormalStrength: 'uMicroNormalStrength',
  heightScale: 'uHeightScale',
  normalTileScale: 'uNormalTileScale',
  microNormalTileScale: 'uMicroNormalTileScale',
  watermarkIntensity: 'uWatermarkIntensity',
  useFullSurfaceExclusion: 'uUseFullSurfaceExclusion',
  silverFoilMaskMode: 'uSilverFoilMaskMode',
  goldFoilMaskMode: 'uGoldFoilMaskMode'
});

function assignUniform(material, name, value) {
  const uniform = material?.uniforms?.[name];
  if (!uniform) return;
  if (uniform.value?.isVector3 && Array.isArray(value)) {
    uniform.value.set(value[0], value[1], value[2]);
  } else {
    uniform.value = value;
  }
}

function applyPresetBase(material, preset) {
  assignUniform(material, 'uRarityMode', preset.mode);
  for (const [layer, enabled] of Object.entries(preset.layers)) {
    assignUniform(material, LAYER_UNIFORMS[layer], enabled);
  }
  for (const [parameter, value] of Object.entries(preset.parameters)) {
    assignUniform(material, PARAMETER_UNIFORMS[parameter], value);
  }

  // Shatterfoil and Mosaic read different permanent RGBA maps through the same
  // sampler, so the preset's pattern mode selects which one is bound.
  if (!material.userData?.patternTextureOverride) {
    const shared = getSharedTextures();
    assignUniform(material, 'uPatternTexture', preset.parameters.patternMode === PATTERN_MODES.MOSAIC_RGBA
      ? shared.patternMosaic
      : shared.patternShatter);
  }

  for (const [prefix, block] of [
    ['uMetallicText', preset.metallicText],
    ['uBorderMetal', preset.borderMetal],
    ['uSilverFoil', preset.silverFoil],
    ['uGoldFoil', preset.goldFoil]
  ]) {
    assignUniform(material, `${prefix}Color`, block.color);
    assignUniform(material, `${prefix}Reflectivity`, block.reflectivity);
    assignUniform(material, `${prefix}Roughness`, block.roughness);
    assignUniform(material, `${prefix}Opacity`, block.opacity);
  }
}

export function applyQualityPreset(material, quality = QUALITY_LEVELS.HIGH) {
  if (!material?.uniforms) return;
  const numericQuality = typeof quality === 'string'
    ? QUALITY_LEVELS[quality.toUpperCase()] ?? QUALITY_LEVELS.HIGH
    : Math.max(QUALITY_LEVELS.LOW, Math.min(QUALITY_LEVELS.HIGH, Number(quality)));
  const preset = getPresetConfig(material.userData?.rarityMode ?? material.uniforms.uRarityMode.value);
  const qualityName = QUALITY_NAMES[numericQuality];
  const overrides = preset.qualityOverrides[qualityName];

  applyPresetBase(material, preset);
  for (const [layer, enabled] of Object.entries(overrides.enabledLayerOverrides)) {
    assignUniform(material, LAYER_UNIFORMS[layer], enabled);
  }
  for (const [parameter, value] of Object.entries(overrides.parameterOverrides)) {
    assignUniform(material, PARAMETER_UNIFORMS[parameter], value);
  }
  assignUniform(material, 'uQualityLevel', numericQuality);
  material.userData.qualityLevel = numericQuality;
}

export function applyRarityPreset(material, rarityType) {
  if (!material?.uniforms) return;
  const mode = typeof rarityType === 'number' ? rarityType : getRarityShaderType(rarityType);
  const preset = getPresetConfig(mode);
  material.userData.rarityMode = preset.mode;
  material.userData.rarityId = preset.rarityId;
  material.userData.preliminary = preset.preliminary;
  const quality = material.userData.qualityLevel ?? QUALITY_LEVELS.HIGH;
  applyPresetBase(material, preset);
  applyQualityPreset(material, quality);
}

export function createHoloMaterial(texture, rarityType = 'Common', options = {}) {
  const shared = getSharedTextures();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCardTexture: { value: texture || createSolidTechnicalTexture(128, 128, 128, 255) },
      uRegionMask0: { value: options.regionMask0 || shared.regionMask0 },
      uRegionMask1: { value: options.regionMask1 || shared.regionMask1 },
      uPatternTexture: { value: options.patternTexture || shared.pattern },
      uNormalHeightTexture: { value: options.normalHeightTexture || shared.normalHeight },
      uFullSurfaceExclusionTexture: { value: options.fullSurfaceExclusionTexture || shared.exclusion },
      uWatermarkTexture: { value: options.watermarkTexture || shared.watermark },

      uRarityMode: { value: RARITY_PRESETS.COMMON },
      uPatternMode: { value: PATTERN_MODES.NONE },
      uQualityLevel: { value: QUALITY_LEVELS.HIGH },
      uDebugMode: { value: DEBUG_MODES.FINAL_COMPOSITE },
      uSilverFoilMaskMode: { value: 0 },
      uGoldFoilMaskMode: { value: 0 },
      uLightPositionView: { value: new THREE.Vector3(5.0, 5.0, 5.0) },

      uFoilIntensity: { value: 1.0 },
      uFoilColor: { value: new THREE.Vector3(0.9, 0.92, 1.0) },
      uFoilReflectivity: { value: 0.0 },
      uFoilRoughness: { value: 0.35 },
      uFoilOpacity: { value: 0.0 },
      uMetallicTextColor: { value: new THREE.Vector3(0.9, 0.92, 1.0) },
      uMetallicTextReflectivity: { value: 0.0 },
      uMetallicTextRoughness: { value: 0.3 },
      uMetallicTextOpacity: { value: 0.0 },
      uBorderMetalColor: { value: new THREE.Vector3(0.9, 0.92, 1.0) },
      uBorderMetalReflectivity: { value: 0.0 },
      uBorderMetalRoughness: { value: 0.3 },
      uBorderMetalOpacity: { value: 0.0 },
      uSilverFoilColor: { value: new THREE.Vector3(0.86, 0.9, 0.98) },
      uSilverFoilReflectivity: { value: 0.0 },
      uSilverFoilRoughness: { value: 0.3 },
      uSilverFoilOpacity: { value: 0.0 },
      uGoldFoilColor: { value: new THREE.Vector3(1.0, 0.68, 0.2) },
      uGoldFoilReflectivity: { value: 0.0 },
      uGoldFoilRoughness: { value: 0.3 },
      uGoldFoilOpacity: { value: 0.0 },

      uArtworkCoverage: { value: 0.0 },
      uNameCoverage: { value: 0.0 },
      uArtworkBorderCoverage: { value: 0.0 },
      uOuterBorderCoverage: { value: 0.0 },
      uBackgroundCoverage: { value: 0.0 },
      uTextBoxCoverage: { value: 0.0 },
      uFullSurfaceCoverage: { value: 0.0 },
      uDielectricSpecular: { value: 0.5 },
      uClearCoatIntensity: { value: 0.3 },
      uClearCoatRoughness: { value: 0.4 },
      uRainbowIntensity: { value: 0.0 },
      uRainbowSaturation: { value: 0.0 },
      uDiffractionFrequency: { value: 3.0 },
      uSpectrumPhaseOffset: { value: 0.0 },
      uEnvIntensity: { value: 0.35 },
      uFoilAbsorb: { value: 0.0 },
      uBaseArtVisibility: { value: 1.0 },
      uBaseArtDarkening: { value: 0.0 },
      uBaseArtDesaturation: { value: 0.0 },
      uFrontalWhitening: { value: 0.0 },
      uViewReflectionIntensity: { value: 0.5 },
      uLightReflectionIntensity: { value: 1.0 },
      uFresnelIntensity: { value: 0.2 },
      uAnisotropy: { value: 0.0 },
      uOptionalDirectionalPhase: { value: 0.0 },
      uPatternFrequency: { value: 1.0 },
      uPatternOpacity: { value: 0.0 },
      uPatternContrast: { value: 0.0 },
      uPatternRotationRadians: { value: 0.0 },
      uHorizontalComponentIntensity: { value: 0.0 },
      uVerticalComponentIntensity: { value: 0.0 },
      uJunctionBoost: { value: 0.0 },
      uSparkleDensity: { value: 0.0 },
      uSparkleSharpness: { value: 0.0 },
      uSparkleCellCount: { value: 160.0 },
      uArtworkEmbossStrength: { value: 0.0 },
      uArtworkHeightScale: { value: 0.0 },
      uArtworkNormalStrength: { value: 0.0 },
      uArtworkMicroNormalStrength: { value: 0.0 },
      uBorderEmbossStrength: { value: 0.0 },
      uBorderHeightScale: { value: 0.0 },
      uBorderNormalStrength: { value: 0.0 },
      uBorderMicroNormalStrength: { value: 0.0 },
      uEmbossStrength: { value: 0.0 },
      uNormalStrength: { value: 0.0 },
      uMicroNormalStrength: { value: 0.0 },
      uHeightScale: { value: 0.0 },
      uNormalTileScale: { value: 1.0 },
      uMicroNormalTileScale: { value: 30.0 },
      uWatermarkIntensity: { value: 0.0 },

      uEnableDielectric: { value: true },
      uEnableFoil: { value: false },
      uEnableDiffraction: { value: false },
      uEnableDirectionalPattern: { value: false },
      uEnableFullSurfacePattern: { value: false },
      uEnableSparkles: { value: false },
      uEnableEmboss: { value: false },
      uEnableNormalMap: { value: false },
      uEnableMicroNormal: { value: false },
      uEnableParallax: { value: false },
      uEnableClearCoat: { value: true },
      uEnableMetallicText: { value: false },
      uEnableBorderMetal: { value: false },
      uEnableSilverFoil: { value: false },
      uEnableGoldFoil: { value: false },
      uEnableSecurityHologram: { value: true },
      uUseFullSurfaceExclusion: { value: false }
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.FrontSide,
    transparent: false,
    toneMapped: true
  });

  material.userData.qualityLevel = options.qualityLevel ?? QUALITY_LEVELS.HIGH;
  material.userData.patternTextureOverride = Boolean(options.patternTexture);
  applyRarityPreset(material, rarityType);
  return material;
}
