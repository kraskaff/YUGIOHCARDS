// Runtime preset data derived from yugioh_rarity_shader_spec.json.
// Approximate values remain preliminary until calibrated against the referenced frames.

export const RARITY_PRESETS = Object.freeze({
  COMMON: 0,
  RARE: 1,
  SUPER_RARE: 2,
  ULTRA_RARE: 3,
  LEGACY_SECRET_RARE: 6,
  SECRET_RARE: 6,
  PRISMATIC_SECRET: 7,
  SPEED_DUEL_PRISMATIC: 8,
  PLATINUM_SECRET: 9,
  GOLD_ULTRA: 10,
  GOLD_MOVIE_PACK: 11,
  STARFOIL: 12,
  SHATTERFOIL: 13,
  MOSAIC_FOIL: 14,
  DUEL_TERMINAL: 15,
  PLATINUM_RARE: 16,
  COLLECTORS_RARE: 17,
  QUARTER_CENTURY_SECRET: 21
});

export const PATTERN_MODES = Object.freeze({
  NONE: 0,
  DIAGONAL: 1,
  PRISMATIC_GRID: 2,
  STARFOIL: 3,
  SHATTERFOIL_RGBA: 4,
  MOSAIC_RGBA: 5,
  DUEL_TERMINAL: 6
});

export const SPEC_RARITY_IDS = Object.freeze([
  'rare',
  'super_rare',
  'ultra_rare',
  'prismatic_secret_rare',
  'speed_duel_prismatic_secret_rare',
  'platinum_secret_rare',
  'gold_ultra_rare',
  'gold_movie_pack',
  'starfoil_rare',
  'shatterfoil_rare',
  'mosaic_rare',
  'duel_terminal',
  'platinum_rare',
  'collectors_rare',
  'quarter_century_secret_rare'
]);

const QUALITY_BASE = Object.freeze({
  low: {
    enabledLayerOverrides: { normalMap: false, microNormal: false, parallax: false, sparkles: false },
    parameterOverrides: { heightScale: 0.0, normalStrength: 0.0, microNormalStrength: 0.0 }
  },
  medium: {
    enabledLayerOverrides: { parallax: false },
    parameterOverrides: { heightScale: 0.0 }
  },
  high: {
    enabledLayerOverrides: {},
    parameterOverrides: {}
  }
});

const BASE_LAYERS = Object.freeze({
  dielectric: true,
  foil: false,
  diffraction: false,
  directionalPattern: false,
  fullSurfacePattern: false,
  sparkles: false,
  emboss: false,
  normalMap: false,
  microNormal: false,
  parallax: false,
  clearCoat: true,
  metallicText: false,
  borderMetal: false,
  silverFoil: false,
  goldFoil: false,
  securityHologram: true
});

const BASE_PARAMETERS = Object.freeze({
  artworkCoverage: 0.0,
  nameCoverage: 0.0,
  artworkBorderCoverage: 0.0,
  outerBorderCoverage: 0.0,
  backgroundCoverage: 0.0,
  textBoxCoverage: 0.0,
  fullSurfaceCoverage: 0.0,
  foilColor: [0.9, 0.92, 1.0],
  foilReflectivity: 0.0,
  foilRoughness: 0.35,
  foilOpacity: 0.0,
  dielectricSpecular: 0.5,
  clearCoatIntensity: 0.3,
  clearCoatRoughness: 0.4,
  rainbowIntensity: 0.0,
  rainbowSaturation: 0.0,
  diffractionFrequency: 6.0,
  spectrumPhaseOffset: 0.0,
  envIntensity: 0.35,
  foilAbsorb: 0.0,
  baseArtVisibility: 1.0,
  baseArtDarkening: 0.0,
  baseArtDesaturation: 0.0,
  frontalWhitening: 0.0,
  viewReflectionIntensity: 0.5,
  lightReflectionIntensity: 1.0,
  fresnelIntensity: 0.2,
  anisotropy: 0.0,
  optionalDirectionalPhase: 0.0,
  patternMode: PATTERN_MODES.NONE,
  patternFrequency: 1.0,
  patternOpacity: 0.0,
  patternContrast: 0.0,
  patternRotationRadians: 0.0,
  horizontalComponentIntensity: 0.0,
  verticalComponentIntensity: 0.0,
  junctionBoost: 0.0,
  sparkleDensity: 0.0,
  sparkleSharpness: 0.0,
  sparkleCellCount: 160.0,
  artworkEmbossStrength: 0.0,
  artworkHeightScale: 0.0,
  artworkNormalStrength: 0.0,
  artworkMicroNormalStrength: 0.0,
  borderEmbossStrength: 0.0,
  borderHeightScale: 0.0,
  borderNormalStrength: 0.0,
  borderMicroNormalStrength: 0.0,
  embossStrength: 0.0,
  normalStrength: 0.0,
  microNormalStrength: 0.0,
  heightScale: 0.0,
  normalTileScale: 1.0,
  microNormalTileScale: 30.0,
  watermarkIntensity: 0.0,
  useFullSurfaceExclusion: false,
  silverFoilMaskMode: 0,
  goldFoilMaskMode: 0
});

const BASE_METAL = Object.freeze({
  color: [0.9, 0.92, 1.0],
  reflectivity: 0.0,
  roughness: 0.3,
  opacity: 0.0
});

function qualityOverrides(overrides = {}) {
  const result = {};
  for (const tier of ['low', 'medium', 'high']) {
    result[tier] = {
      enabledLayerOverrides: {
        ...QUALITY_BASE[tier].enabledLayerOverrides,
        ...(overrides[tier]?.enabledLayerOverrides || {})
      },
      parameterOverrides: {
        ...QUALITY_BASE[tier].parameterOverrides,
        ...(overrides[tier]?.parameterOverrides || {})
      }
    };
  }
  return result;
}

function definePreset({
  mode,
  rarityId,
  label,
  preliminary = true,
  specBacked = true,
  layers = {},
  parameters = {},
  metallicText = {},
  borderMetal = {},
  silverFoil = {},
  goldFoil = {},
  quality = {}
}) {
  return {
    mode,
    rarityId,
    label,
    preliminary,
    specBacked,
    randomizedPerFrame: false,
    timeBasedRandom: false,
    layers: { ...BASE_LAYERS, ...layers },
    parameters: { ...BASE_PARAMETERS, ...parameters },
    metallicText: { ...BASE_METAL, ...metallicText },
    borderMetal: { ...BASE_METAL, ...borderMetal },
    silverFoil: { ...BASE_METAL, ...silverFoil },
    goldFoil: { ...BASE_METAL, ...goldFoil },
    qualityOverrides: qualityOverrides(quality)
  };
}

const GOLD = [1.0, 0.68, 0.20];
const PALE_GOLD = [1.0, 0.78, 0.34];
const SILVER = [0.86, 0.9, 0.98];
const PLATINUM = [0.72, 0.78, 0.88];

export const RARITY_PRESET_CONFIGS = Object.freeze({
  [RARITY_PRESETS.COMMON]: definePreset({
    mode: RARITY_PRESETS.COMMON,
    rarityId: 'common_baseline',
    label: 'Common',
    preliminary: false,
    specBacked: false
  }),

  [RARITY_PRESETS.RARE]: definePreset({
    mode: RARITY_PRESETS.RARE,
    rarityId: 'rare',
    label: 'Rare (Silver Foil Title)',
    preliminary: false,
    layers: { metallicText: true, silverFoil: true },
    parameters: { nameCoverage: 1.0 },
    metallicText: { color: SILVER, reflectivity: 0.82, roughness: 0.24, opacity: 0.9 },
    silverFoil: { color: SILVER, reflectivity: 0.0, roughness: 0.3, opacity: 0.0 }
  }),

  [RARITY_PRESETS.SUPER_RARE]: definePreset({
    mode: RARITY_PRESETS.SUPER_RARE,
    rarityId: 'super_rare',
    label: 'Super Rare (Artwork Rainbow Foil)',
    layers: { foil: true, diffraction: true },
    parameters: {
      artworkCoverage: 1.0,
      foilReflectivity: 0.68,
      foilRoughness: 0.19,
      foilOpacity: 0.55,
      rainbowIntensity: 0.55,
      rainbowSaturation: 0.75,
      diffractionFrequency: 5.0,
      envIntensity: 0.50,
      foilAbsorb: 0.10,
      viewReflectionIntensity: 0.70,
      lightReflectionIntensity: 1.0,
      fresnelIntensity: 0.60,
      anisotropy: 0.0
    }
  }),

  [RARITY_PRESETS.ULTRA_RARE]: definePreset({
    mode: RARITY_PRESETS.ULTRA_RARE,
    rarityId: 'ultra_rare',
    label: 'Ultra Rare (Gold Title + Rainbow Artwork)',
    layers: { foil: true, diffraction: true, metallicText: true, goldFoil: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      foilReflectivity: 0.70,
      foilRoughness: 0.19,
      foilOpacity: 0.58,
      rainbowIntensity: 0.58,
      rainbowSaturation: 0.75,
      diffractionFrequency: 5.0,
      envIntensity: 0.50,
      foilAbsorb: 0.10,
      viewReflectionIntensity: 0.70,
      lightReflectionIntensity: 1.0,
      fresnelIntensity: 0.60,
      anisotropy: 0.0
    },
    metallicText: { color: GOLD, reflectivity: 0.86, roughness: 0.2, opacity: 0.95 },
    goldFoil: { color: GOLD, reflectivity: 0.75, roughness: 0.2, opacity: 0.85 }
  }),

  [RARITY_PRESETS.LEGACY_SECRET_RARE]: definePreset({
    mode: RARITY_PRESETS.LEGACY_SECRET_RARE,
    rarityId: 'legacy_secret_rare_uncalibrated',
    label: 'Secret Rare (Uncalibrated Legacy Fallback)',
    preliminary: true,
    specBacked: false,
    layers: { foil: true, diffraction: true, directionalPattern: true, metallicText: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      foilReflectivity: 0.85,
      foilRoughness: 0.18,
      foilOpacity: 0.58,
      rainbowIntensity: 0.68,
      rainbowSaturation: 0.85,
      diffractionFrequency: 8.0,
      envIntensity: 0.55,
      foilAbsorb: 0.12,
      anisotropy: 0.50,
      patternMode: PATTERN_MODES.DIAGONAL,
      patternFrequency: 30.0,
      patternOpacity: 0.80,
      patternContrast: 0.80,
      patternRotationRadians: -0.7853981634
    },
    metallicText: { color: SILVER, reflectivity: 0.86, roughness: 0.16, opacity: 0.95 }
  }),

  [RARITY_PRESETS.PRISMATIC_SECRET]: definePreset({
    mode: RARITY_PRESETS.PRISMATIC_SECRET,
    rarityId: 'prismatic_secret_rare',
    label: 'Prismatic Secret Rare (Independent Cross Grid)',
    layers: { foil: true, diffraction: true, directionalPattern: true, metallicText: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      foilReflectivity: 0.88,
      foilRoughness: 0.16,
      foilOpacity: 0.60,
      dielectricSpecular: 0.2,
      clearCoatIntensity: 0.35,
      clearCoatRoughness: 0.10,
      rainbowIntensity: 0.72,
      rainbowSaturation: 0.90,
      diffractionFrequency: 9.0,
      envIntensity: 0.55,
      foilAbsorb: 0.14,
      baseArtDarkening: 0.06,
      viewReflectionIntensity: 0.80,
      lightReflectionIntensity: 1.0,
      fresnelIntensity: 0.70,
      anisotropy: 0.35,
      patternMode: PATTERN_MODES.PRISMATIC_GRID,
      patternFrequency: 34.0,
      patternOpacity: 0.85,
      patternContrast: 0.80,
      horizontalComponentIntensity: 0.70,
      verticalComponentIntensity: 0.70,
      junctionBoost: 0.50,
      spectrumPhaseOffset: 0.25
    },
    metallicText: { color: SILVER, reflectivity: 0.88, roughness: 0.14, opacity: 0.95 }
  }),

  [RARITY_PRESETS.SPEED_DUEL_PRISMATIC]: definePreset({
    mode: RARITY_PRESETS.SPEED_DUEL_PRISMATIC,
    rarityId: 'speed_duel_prismatic_secret_rare',
    label: 'Speed Duel Prismatic Secret Rare',
    layers: { foil: true, diffraction: true, directionalPattern: true, metallicText: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      textBoxCoverage: 1.0,
      foilReflectivity: 0.88,
      foilRoughness: 0.16,
      foilOpacity: 0.60,
      dielectricSpecular: 0.2,
      clearCoatIntensity: 0.35,
      clearCoatRoughness: 0.10,
      rainbowIntensity: 0.55,
      rainbowSaturation: 0.90,
      diffractionFrequency: 9.0,
      envIntensity: 0.55,
      foilAbsorb: 0.14,
      baseArtDarkening: 0.06,
      viewReflectionIntensity: 0.80,
      fresnelIntensity: 0.70,
      anisotropy: 0.35,
      patternMode: PATTERN_MODES.PRISMATIC_GRID,
      patternFrequency: 34.0,
      patternOpacity: 0.85,
      patternContrast: 0.80,
      horizontalComponentIntensity: 0.70,
      verticalComponentIntensity: 0.70,
      junctionBoost: 0.50,
      watermarkIntensity: 0.30,
      spectrumPhaseOffset: 0.25
    },
    metallicText: { color: SILVER, reflectivity: 0.88, roughness: 0.14, opacity: 0.95 }
  }),

  [RARITY_PRESETS.PLATINUM_SECRET]: definePreset({
    mode: RARITY_PRESETS.PLATINUM_SECRET,
    rarityId: 'platinum_secret_rare',
    label: 'Platinum Secret Rare',
    layers: {
      foil: true,
      diffraction: true,
      directionalPattern: true,
      metallicText: true,
      borderMetal: true,
      silverFoil: true
    },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      foilReflectivity: 0.88,
      foilRoughness: 0.18,
      foilOpacity: 0.58,
      rainbowIntensity: 0.70,
      rainbowSaturation: 0.85,
      diffractionFrequency: 8.0,
      envIntensity: 0.55,
      foilAbsorb: 0.12,
      baseArtDarkening: 0.06,
      viewReflectionIntensity: 0.75,
      fresnelIntensity: 0.70,
      anisotropy: 0.55,
      patternMode: PATTERN_MODES.DIAGONAL,
      patternFrequency: 30.0,
      patternOpacity: 0.80,
      patternContrast: 0.80,
      patternRotationRadians: -0.7853981634,
      silverFoilMaskMode: 2
    },
    metallicText: { color: SILVER, reflectivity: 0.9, roughness: 0.14, opacity: 0.95 },
    borderMetal: { color: PLATINUM, reflectivity: 0.9, roughness: 0.15, opacity: 0.9 },
    silverFoil: { color: PLATINUM, reflectivity: 0.9, roughness: 0.15, opacity: 0.9 }
  }),

  [RARITY_PRESETS.GOLD_ULTRA]: definePreset({
    mode: RARITY_PRESETS.GOLD_ULTRA,
    rarityId: 'gold_ultra_rare',
    label: 'Gold Ultra Rare',
    layers: { foil: true, diffraction: true, metallicText: true, borderMetal: true, goldFoil: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      foilReflectivity: 0.75,
      foilRoughness: 0.20,
      foilOpacity: 0.55,
      rainbowIntensity: 0.50,
      rainbowSaturation: 0.72,
      diffractionFrequency: 5.0,
      envIntensity: 0.50,
      foilAbsorb: 0.10,
      viewReflectionIntensity: 0.70,
      fresnelIntensity: 0.60,
      anisotropy: 0.0,
      goldFoilMaskMode: 2
    },
    metallicText: { color: GOLD, reflectivity: 0.86, roughness: 0.2, opacity: 0.95 },
    borderMetal: { color: GOLD, reflectivity: 0.82, roughness: 0.22, opacity: 0.92 },
    goldFoil: { color: GOLD, reflectivity: 0.8, roughness: 0.2, opacity: 0.9 }
  }),

  [RARITY_PRESETS.GOLD_MOVIE_PACK]: definePreset({
    mode: RARITY_PRESETS.GOLD_MOVIE_PACK,
    rarityId: 'gold_movie_pack',
    label: 'Gold Movie Pack',
    layers: {
      foil: true,
      diffraction: true,
      directionalPattern: true,
      metallicText: true,
      borderMetal: true,
      goldFoil: true
    },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      foilReflectivity: 0.88,
      foilRoughness: 0.20,
      foilOpacity: 0.58,
      rainbowIntensity: 0.68,
      rainbowSaturation: 0.80,
      diffractionFrequency: 8.0,
      envIntensity: 0.55,
      foilAbsorb: 0.12,
      baseArtDarkening: 0.06,
      viewReflectionIntensity: 0.75,
      fresnelIntensity: 0.70,
      anisotropy: 0.55,
      patternMode: PATTERN_MODES.DIAGONAL,
      patternFrequency: 30.0,
      patternOpacity: 0.80,
      patternContrast: 0.80,
      patternRotationRadians: -0.7853981634,
      goldFoilMaskMode: 2
    },
    metallicText: { color: PALE_GOLD, reflectivity: 0.9, roughness: 0.16, opacity: 0.95 },
    borderMetal: { color: GOLD, reflectivity: 0.9, roughness: 0.15, opacity: 0.92 },
    goldFoil: { color: GOLD, reflectivity: 0.9, roughness: 0.15, opacity: 0.9 }
  }),

  [RARITY_PRESETS.STARFOIL]: definePreset({
    mode: RARITY_PRESETS.STARFOIL,
    rarityId: 'starfoil_rare',
    label: 'Starfoil Rare',
    layers: { foil: true, diffraction: true, fullSurfacePattern: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.70,
      foilRoughness: 0.20,
      foilOpacity: 0.45,
      rainbowIntensity: 0.60,
      rainbowSaturation: 0.78,
      diffractionFrequency: 6.0,
      envIntensity: 0.45,
      foilAbsorb: 0.07,
      fresnelIntensity: 0.60,
      patternMode: PATTERN_MODES.STARFOIL,
      patternFrequency: 13.0,
      patternOpacity: 0.85,
      patternContrast: 0.85
    }
  }),

  [RARITY_PRESETS.SHATTERFOIL]: definePreset({
    mode: RARITY_PRESETS.SHATTERFOIL,
    rarityId: 'shatterfoil_rare',
    label: 'Shatterfoil Rare (RGBA Pattern)',
    layers: { foil: true, diffraction: true, fullSurfacePattern: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.78,
      foilRoughness: 0.17,
      foilOpacity: 0.50,
      rainbowIntensity: 0.65,
      rainbowSaturation: 0.82,
      diffractionFrequency: 7.0,
      envIntensity: 0.50,
      foilAbsorb: 0.09,
      fresnelIntensity: 0.60,
      patternMode: PATTERN_MODES.SHATTERFOIL_RGBA,
      patternFrequency: 12.0,
      patternOpacity: 0.85,
      patternContrast: 0.75
    }
  }),

  [RARITY_PRESETS.MOSAIC_FOIL]: definePreset({
    mode: RARITY_PRESETS.MOSAIC_FOIL,
    rarityId: 'mosaic_rare',
    label: 'Mosaic Rare (RGBA Pattern)',
    layers: { foil: true, diffraction: true, fullSurfacePattern: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.72,
      foilRoughness: 0.20,
      foilOpacity: 0.45,
      rainbowIntensity: 0.62,
      rainbowSaturation: 0.78,
      diffractionFrequency: 6.5,
      envIntensity: 0.45,
      foilAbsorb: 0.08,
      fresnelIntensity: 0.60,
      patternMode: PATTERN_MODES.MOSAIC_RGBA,
      patternFrequency: 20.0,
      patternOpacity: 0.85,
      patternContrast: 0.75
    }
  }),

  [RARITY_PRESETS.DUEL_TERMINAL]: definePreset({
    mode: RARITY_PRESETS.DUEL_TERMINAL,
    rarityId: 'duel_terminal',
    label: 'Duel Terminal (R8 Dot Pattern)',
    layers: { foil: true, diffraction: true, fullSurfacePattern: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.68,
      foilRoughness: 0.22,
      foilOpacity: 0.42,
      rainbowIntensity: 0.58,
      rainbowSaturation: 0.76,
      diffractionFrequency: 6.0,
      envIntensity: 0.45,
      foilAbsorb: 0.07,
      fresnelIntensity: 0.60,
      patternMode: PATTERN_MODES.DUEL_TERMINAL,
      patternFrequency: 26.0,
      patternOpacity: 0.85,
      patternContrast: 0.80
    }
  }),

  [RARITY_PRESETS.PLATINUM_RARE]: definePreset({
    mode: RARITY_PRESETS.PLATINUM_RARE,
    rarityId: 'platinum_rare',
    label: 'Platinum Rare (Independent Silver Layer)',
    layers: { foil: true, silverFoil: true },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.0,
      foilOpacity: 0.0,
      rainbowIntensity: 0.0,
      envIntensity: 0.55,
      foilAbsorb: 0.30,
      baseArtDarkening: 0.10,
      baseArtDesaturation: 0.35,
      viewReflectionIntensity: 0.60,
      fresnelIntensity: 0.80,
      useFullSurfaceExclusion: true,
      silverFoilMaskMode: 3
    },
    silverFoil: { color: PLATINUM, reflectivity: 0.95, roughness: 0.18, opacity: 0.85 }
  }),

  [RARITY_PRESETS.COLLECTORS_RARE]: definePreset({
    mode: RARITY_PRESETS.COLLECTORS_RARE,
    rarityId: 'collectors_rare',
    label: "Collector's Rare (Artwork + Border Emboss)",
    layers: {
      foil: true,
      diffraction: true,
      emboss: true,
      normalMap: true,
      microNormal: true,
      metallicText: true,
      borderMetal: true
    },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      foilReflectivity: 0.82,
      foilRoughness: 0.22,
      foilOpacity: 0.52,
      rainbowIntensity: 0.62,
      rainbowSaturation: 0.75,
      diffractionFrequency: 7.0,
      envIntensity: 0.50,
      foilAbsorb: 0.12,
      baseArtDarkening: 0.08,
      baseArtDesaturation: 0.08,
      viewReflectionIntensity: 0.70,
      fresnelIntensity: 0.70,
      anisotropy: 0.15,
      artworkEmbossStrength: 1.0,
      artworkHeightScale: 0.02,
      artworkNormalStrength: 0.65,
      artworkMicroNormalStrength: 0.30,
      borderEmbossStrength: 1.0,
      borderHeightScale: 0.02,
      borderNormalStrength: 0.65,
      borderMicroNormalStrength: 0.30,
      embossStrength: 1.0,
      normalStrength: 1.0,
      microNormalStrength: 0.30,
      normalTileScale: 2.0,
      microNormalTileScale: 30.0
    },
    metallicText: { color: SILVER, reflectivity: 0.84, roughness: 0.24, opacity: 0.9 },
    borderMetal: { color: SILVER, reflectivity: 0.82, roughness: 0.28, opacity: 0.72 },
    quality: {
      low: {
        enabledLayerOverrides: { emboss: false, normalMap: false, microNormal: false, parallax: false },
        parameterOverrides: { heightScale: 0.0 }
      },
      medium: {
        enabledLayerOverrides: { emboss: true, normalMap: true, microNormal: false, parallax: false },
        parameterOverrides: { heightScale: 0.0 }
      },
      high: {
        enabledLayerOverrides: { emboss: true, normalMap: true, microNormal: true, parallax: true },
        parameterOverrides: { heightScale: 0.03 }
      }
    }
  }),

  [RARITY_PRESETS.QUARTER_CENTURY_SECRET]: definePreset({
    mode: RARITY_PRESETS.QUARTER_CENTURY_SECRET,
    rarityId: 'quarter_century_secret_rare',
    label: 'Quarter Century Secret Rare',
    layers: {
      foil: true,
      diffraction: true,
      directionalPattern: true,
      sparkles: true,
      metallicText: true
    },
    parameters: {
      artworkCoverage: 1.0,
      nameCoverage: 1.0,
      artworkBorderCoverage: 1.0,
      outerBorderCoverage: 1.0,
      backgroundCoverage: 1.0,
      textBoxCoverage: 1.0,
      fullSurfaceCoverage: 1.0,
      foilReflectivity: 0.90,
      foilRoughness: 0.15,
      foilOpacity: 0.55,
      dielectricSpecular: 0.2,
      clearCoatIntensity: 0.45,
      clearCoatRoughness: 0.06,
      rainbowIntensity: 0.70,
      rainbowSaturation: 0.88,
      diffractionFrequency: 10.0,
      envIntensity: 0.55,
      foilAbsorb: 0.12,
      frontalWhitening: 0.06,
      viewReflectionIntensity: 0.85,
      fresnelIntensity: 0.70,
      anisotropy: 0.30,
      patternMode: PATTERN_MODES.PRISMATIC_GRID,
      patternFrequency: 55.0,
      patternOpacity: 0.55,
      patternContrast: 0.65,
      horizontalComponentIntensity: 0.70,
      verticalComponentIntensity: 0.70,
      junctionBoost: 0.60,
      sparkleDensity: 0.55,
      sparkleSharpness: 0.85,
      sparkleCellCount: 420.0,
      spectrumPhaseOffset: 0.5,
      watermarkIntensity: 0.35
    },
    metallicText: { color: SILVER, reflectivity: 0.9, roughness: 0.12, opacity: 0.95 },
    quality: {
      low: {
        enabledLayerOverrides: { sparkles: false },
        parameterOverrides: { patternFrequency: 30.0 }
      },
      medium: {
        enabledLayerOverrides: { sparkles: true },
        parameterOverrides: { sparkleCellCount: 240.0, patternFrequency: 42.0 }
      },
      high: {
        enabledLayerOverrides: { sparkles: true },
        parameterOverrides: { sparkleCellCount: 420.0, patternFrequency: 55.0 }
      }
    }
  })
});

export const RARITY_LABELS = Object.freeze(
  Object.fromEntries(Object.entries(RARITY_PRESET_CONFIGS).map(([mode, preset]) => [mode, preset.label]))
);

export function getPresetConfig(mode) {
  return RARITY_PRESET_CONFIGS[mode] || RARITY_PRESET_CONFIGS[RARITY_PRESETS.COMMON];
}
