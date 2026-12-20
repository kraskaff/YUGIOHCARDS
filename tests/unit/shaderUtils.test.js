import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  createHoloMaterial,
  createProceduralPatternTexture,
  getRarityShaderType,
  applyRarityPreset,
  applyQualityPreset,
  RARITY_PRESETS,
  RARITY_LABELS,
  DEBUG_MODES,
  QUALITY_LEVELS
} from '../../src/three/shaders/holoShaders.js';
import {
  RARITY_PRESET_CONFIGS,
  SPEC_RARITY_IDS
} from '../../src/three/shaders/rarityPresets.js';
import { createCardMesh } from '../../src/three/cardMesh.js';

const EXPECTED_SPEC_IDS = [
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
];

function materialFor(rarity) {
  return createHoloMaterial(new THREE.Texture(), rarity);
}

describe('Card Foil Shader — normalized modular architecture', () => {
  describe('preset catalog', () => {
    it('contains every normalized rarity exactly once', () => {
      expect([...SPEC_RARITY_IDS].sort()).toEqual([...EXPECTED_SPEC_IDS].sort());
      expect(new Set(SPEC_RARITY_IDS).size).toBe(SPEC_RARITY_IDS.length);

      const runtimeSpecIds = Object.values(RARITY_PRESET_CONFIGS)
        .map((preset) => preset.rarityId)
        .filter((rarityId) => EXPECTED_SPEC_IDS.includes(rarityId));
      expect(runtimeSpecIds.sort()).toEqual([...EXPECTED_SPEC_IDS].sort());
    });

    it('keeps presets as data separate from GLSL and exposes labels', () => {
      for (const [mode, preset] of Object.entries(RARITY_PRESET_CONFIGS)) {
        expect(preset).toMatchObject({
          mode: Number(mode),
          label: expect.any(String),
          preliminary: expect.any(Boolean),
          layers: expect.any(Object),
          parameters: expect.any(Object),
          qualityOverrides: {
            low: { enabledLayerOverrides: expect.any(Object), parameterOverrides: expect.any(Object) },
            medium: { enabledLayerOverrides: expect.any(Object), parameterOverrides: expect.any(Object) },
            high: { enabledLayerOverrides: expect.any(Object), parameterOverrides: expect.any(Object) }
          }
        });
        expect(RARITY_LABELS[mode]).toBe(preset.label);
      }
    });

    it('maps API rarity names to normalized modes and falls back safely', () => {
      expect(getRarityShaderType('Rare')).toBe(RARITY_PRESETS.RARE);
      expect(getRarityShaderType('Super Rare')).toBe(RARITY_PRESETS.SUPER_RARE);
      expect(getRarityShaderType('Ultra Rare')).toBe(RARITY_PRESETS.ULTRA_RARE);
      expect(getRarityShaderType('Prismatic Secret Rare')).toBe(RARITY_PRESETS.PRISMATIC_SECRET);
      expect(getRarityShaderType('Speed Duel Prismatic Secret Rare')).toBe(RARITY_PRESETS.SPEED_DUEL_PRISMATIC);
      expect(getRarityShaderType('Platinum Secret Rare')).toBe(RARITY_PRESETS.PLATINUM_SECRET);
      expect(getRarityShaderType('Gold Ultra Rare')).toBe(RARITY_PRESETS.GOLD_ULTRA);
      expect(getRarityShaderType('Gold Movie Pack')).toBe(RARITY_PRESETS.GOLD_MOVIE_PACK);
      expect(getRarityShaderType('Starfoil')).toBe(RARITY_PRESETS.STARFOIL);
      expect(getRarityShaderType('Shatterfoil')).toBe(RARITY_PRESETS.SHATTERFOIL);
      expect(getRarityShaderType('Mosaic Rare')).toBe(RARITY_PRESETS.MOSAIC_FOIL);
      expect(getRarityShaderType('Duel Terminal')).toBe(RARITY_PRESETS.DUEL_TERMINAL);
      expect(getRarityShaderType('Platinum Rare')).toBe(RARITY_PRESETS.PLATINUM_RARE);
      expect(getRarityShaderType("Collector's Rare")).toBe(RARITY_PRESETS.COLLECTORS_RARE);
      expect(getRarityShaderType('Quarter Century Secret Rare')).toBe(RARITY_PRESETS.QUARTER_CENTURY_SECRET);
      expect(getRarityShaderType('')).toBe(RARITY_PRESETS.COMMON);
      expect(getRarityShaderType(null)).toBe(RARITY_PRESETS.COMMON);
    });

    it('routes every gold-family rarity to a gold preset, never the silver title', () => {
      for (const rarity of ['Gold Rare', 'Premium Gold Rare', 'Ghost/Gold Rare', 'Gold Secret Rare', 'Maximum Gold']) {
        expect(getRarityShaderType(rarity)).toBe(RARITY_PRESETS.GOLD_ULTRA);
      }
      expect(getRarityShaderType('Gold Movie Pack')).toBe(RARITY_PRESETS.GOLD_MOVIE_PACK);
      expect(getRarityShaderType('Gold Ultra Rare')).toBe(RARITY_PRESETS.GOLD_ULTRA);
    });

    it('routes Ultimate Rare to the emboss preset rather than the generic Rare', () => {
      expect(getRarityShaderType('Ultimate Rare')).toBe(RARITY_PRESETS.COLLECTORS_RARE);
      expect(getRarityShaderType('Ultimate Rare')).not.toBe(RARITY_PRESETS.RARE);
    });

    it('does not invent a foil title for plain Parallel Rare, but keeps Ultra/Super ones', () => {
      expect(getRarityShaderType('Normal Parallel Rare')).toBe(RARITY_PRESETS.COMMON);
      expect(getRarityShaderType('Parallel Rare')).toBe(RARITY_PRESETS.COMMON);
      expect(getRarityShaderType('Ultra Parallel Rare')).toBe(RARITY_PRESETS.ULTRA_RARE);
      expect(getRarityShaderType('Super Parallel Rare')).toBe(RARITY_PRESETS.SUPER_RARE);
      // Duel Terminal parallel printings keep the dot pattern.
      expect(getRarityShaderType('Duel Terminal Normal Parallel Rare')).toBe(RARITY_PRESETS.DUEL_TERMINAL);
      expect(getRarityShaderType('Duel Terminal Ultra Parallel Rare')).toBe(RARITY_PRESETS.DUEL_TERMINAL);
    });

    it('keeps the specific treatments ahead of the generic rare fallback', () => {
      // Regression guard: these all contain "rare" and must not reach the
      // bottom rule. A reordering bug here is invisible except on real cards.
      const mustNotBeGenericRare = [
        'Ultimate Rare', 'Gold Rare', 'Premium Gold Rare', 'Platinum Rare',
        'Mosaic Rare', 'Starfoil Rare', 'Shatterfoil Rare', "Collector's Rare",
        'Prismatic Secret Rare', 'Quarter Century Secret Rare'
      ];
      for (const rarity of mustNotBeGenericRare) {
        expect(getRarityShaderType(rarity)).not.toBe(RARITY_PRESETS.RARE);
      }
    });
  });

  describe('single shader and stable coordinate-space effects', () => {
    it('creates one ShaderMaterial with packed region masks and independent technical maps', () => {
      const texture = new THREE.Texture();
      const material = createHoloMaterial(texture, 'Prismatic Secret Rare');

      expect(material).toBeInstanceOf(THREE.ShaderMaterial);
      expect(material.uniforms.uCardTexture.value).toBe(texture);
      for (const uniform of [
        'uRegionMask0', 'uRegionMask1', 'uPatternTexture', 'uNormalHeightTexture',
        'uFullSurfaceExclusionTexture', 'uWatermarkTexture'
      ]) {
        expect(material.uniforms[uniform]).toBeDefined();
      }
      expect(material.fragmentShader).toContain('R: artwork, G: name, B: artwork border, A: outer border');
      expect(material.fragmentShader).toContain('R: background, G: text box, B: full surface, A: security hologram');
    });

    it('contains view, light, Fresnel, diffraction, pattern, sparkle, emboss and parallax layers', () => {
      const material = materialFor('Quarter Century Secret Rare');
      for (const token of [
        'uViewReflectionIntensity', 'uLightReflectionIntensity', 'uFresnelIntensity',
        'uEnableDiffraction', 'uEnableDirectionalPattern', 'uEnableFullSurfacePattern',
        'uEnableSparkles', 'uEnableEmboss', 'uEnableParallax'
      ]) {
        expect(material.fragmentShader).toContain(token);
        expect(material.uniforms[token]).toBeDefined();
      }
    });

    it('uses deterministic UV/object data and has no time-driven random or Math.random pattern generation', () => {
      const material = materialFor('Quarter Century Secret Rare');
      expect(material.uniforms.uTime).toBeUndefined();
      expect(material.fragmentShader).not.toMatch(/uniform\s+float\s+uTime/);
      expect(material.fragmentShader).not.toMatch(/time\s*[-+*/]/i);
      expect(material.fragmentShader).toContain('floor(uv * uSparkleCellCount)');
      expect(material.fragmentShader).toContain('permanentCellNormal');
      expect(createProceduralPatternTexture.toString()).not.toContain('Math.random');
    });

    it('keeps Prismatic horizontal, vertical, and junction terms independent', () => {
      const material = materialFor('Prismatic Secret Rare');
      expect(material.uniforms.uHorizontalComponentIntensity).toBeDefined();
      expect(material.uniforms.uVerticalComponentIntensity).toBeDefined();
      expect(material.uniforms.uJunctionBoost).toBeDefined();
      expect(material.fragmentShader).toContain('prismaticHorizontal');
      expect(material.fragmentShader).toContain('prismaticVertical');
      expect(material.fragmentShader).toContain('prismaticJunction');
      expect(material.fragmentShader).not.toMatch(/max\s*\(\s*prismaticHorizontal\s*,\s*prismaticVertical/);
    });

    it('has independent foil, metallic text, border metal, silver and gold parameter blocks', () => {
      const material = materialFor('Gold Ultra Rare');
      for (const prefix of ['uFoil', 'uMetallicText', 'uBorderMetal', 'uSilverFoil', 'uGoldFoil']) {
        for (const suffix of ['Color', 'Reflectivity', 'Roughness', 'Opacity']) {
          expect(material.uniforms[`${prefix}${suffix}`]).toBeDefined();
        }
      }
    });

    it('exposes debug views for every mask and major layer', () => {
      expect(Object.keys(DEBUG_MODES).length).toBeGreaterThanOrEqual(16);
      const material = materialFor('Common');
      expect(material.uniforms.uDebugMode.value).toBe(DEBUG_MODES.FINAL_COMPOSITE);
    });
  });

  describe('preset and quality application', () => {
    it('applies the complete rarity preset, not only uRarityMode', () => {
      const material = materialFor('Common');
      applyRarityPreset(material, 'Quarter Century Secret Rare');

      expect(material.uniforms.uRarityMode.value).toBe(RARITY_PRESETS.QUARTER_CENTURY_SECRET);
      expect(material.uniforms.uEnableSparkles.value).toBe(true);
      expect(material.uniforms.uEnableDirectionalPattern.value).toBe(true);
      expect(material.uniforms.uFullSurfaceCoverage.value).toBe(1.0);
      expect(material.uniforms.uWatermarkIntensity.value).toBeGreaterThan(0);
      expect(material.userData.rarityId).toBe('quarter_century_secret_rare');
    });

    it('uses an isotropic baseline for Super, Ultra, and Gold Ultra', () => {
      for (const rarity of ['Super Rare', 'Ultra Rare', 'Gold Ultra Rare']) {
        const material = materialFor(rarity);
        expect(material.uniforms.uAnisotropy.value).toBe(0.0);
        expect(material.uniforms.uEnableDirectionalPattern.value).toBe(false);
      }
    });

    it('enables Collector height/parallax only on High quality', () => {
      const material = materialFor("Collector's Rare");
      applyQualityPreset(material, QUALITY_LEVELS.LOW);
      expect(material.uniforms.uEnableParallax.value).toBe(false);
      expect(material.uniforms.uHeightScale.value).toBe(0.0);

      applyQualityPreset(material, QUALITY_LEVELS.MEDIUM);
      expect(material.uniforms.uEnableParallax.value).toBe(false);
      expect(material.uniforms.uHeightScale.value).toBe(0.0);

      applyQualityPreset(material, QUALITY_LEVELS.HIGH);
      expect(material.uniforms.uEnableParallax.value).toBe(true);
      expect(material.uniforms.uHeightScale.value).toBeGreaterThan(0.0);
    });

    it('keeps Platinum as an independent silver layer with full-surface exclusion', () => {
      const material = materialFor('Platinum Rare');
      expect(material.uniforms.uEnableSilverFoil.value).toBe(true);
      expect(material.uniforms.uUseFullSurfaceExclusion.value).toBe(true);
      expect(material.uniforms.uEnableDiffraction.value).toBe(false);
      expect(material.uniforms.uSilverFoilOpacity.value).toBeGreaterThan(0);
    });
  });

  describe('card mesh integration', () => {
    it('creates front/side/back material groups without a computeTangents error', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const cardData = { id: 1, name: 'Dark Magician', rarity: 'Prismatic Secret Rare' };
      const mesh = createCardMesh(cardData, new THREE.Texture());

      expect(mesh).toBeInstanceOf(THREE.Mesh);
      expect(Array.isArray(mesh.material)).toBe(true);
      expect(mesh.material[0]).toBeInstanceOf(THREE.ShaderMaterial);
      expect(mesh.geometry.groups).toHaveLength(3);
      expect(errorSpy).not.toHaveBeenCalledWith(expect.stringContaining('computeTangents() failed'));
      errorSpy.mockRestore();
    });
  });
});
