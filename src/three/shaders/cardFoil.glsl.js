// GLSL source for the modular Card Foil Shader.
//
// Model: printed card stock with a metallised relief layer underneath the ink.
// Every iridescent term is gated by a specular lobe, so foil is only visible
// near the reflection direction and sweeps as the card, camera or light moves.
// Nothing is painted on unconditionally, and the printed base always survives.

export const VERTEX_SHADER = `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vTangentView;
  varying vec3 vBitangentView;
  varying vec3 vPositionView;

  void main() {
    vUv = uv;

    // The card is a flat slab, so a UV-aligned tangent frame is exact and stable:
    // the foil pattern stays welded to the cardboard under any rotation.
    vec3 objectNormal = normalize(normal);
    vec3 objectTangent = abs(objectNormal.z) > 0.5
      ? vec3(1.0, 0.0, 0.0)
      : normalize(cross(vec3(0.0, 0.0, 1.0), objectNormal));
    vec3 objectBitangent = normalize(cross(objectNormal, objectTangent));

    vNormalView = normalize(normalMatrix * objectNormal);
    vTangentView = normalize(normalMatrix * objectTangent);
    vBitangentView = normalize(normalMatrix * objectBitangent);

    vec4 positionView = modelViewMatrix * vec4(position, 1.0);
    vPositionView = positionView.xyz;
    gl_Position = projectionMatrix * positionView;
  }
`;

export const FRAGMENT_SHADER = `
  precision highp float;
  precision highp int;

  uniform sampler2D uCardTexture;
  uniform sampler2D uRegionMask0; // R: artwork, G: name, B: artwork border, A: outer border
  uniform sampler2D uRegionMask1; // R: background, G: text box, B: full surface, A: security hologram
  uniform sampler2D uPatternTexture; // R: coverage, G: local orientation, B: spectrum phase, A: intensity variation
  uniform sampler2D uNormalHeightTexture; // RG: tangent normal, B: micro roughness, A: authored height
  uniform sampler2D uFullSurfaceExclusionTexture;
  uniform sampler2D uWatermarkTexture;

  uniform int uRarityMode;
  uniform int uPatternMode;
  uniform int uQualityLevel;
  uniform int uDebugMode;
  uniform int uSilverFoilMaskMode;
  uniform int uGoldFoilMaskMode;
  uniform vec3 uLightPositionView;

  uniform float uFoilIntensity;
  uniform vec3 uFoilColor;
  uniform float uFoilReflectivity;
  uniform float uFoilRoughness;
  uniform float uFoilOpacity;

  uniform vec3 uMetallicTextColor;
  uniform float uMetallicTextReflectivity;
  uniform float uMetallicTextRoughness;
  uniform float uMetallicTextOpacity;
  uniform vec3 uBorderMetalColor;
  uniform float uBorderMetalReflectivity;
  uniform float uBorderMetalRoughness;
  uniform float uBorderMetalOpacity;
  uniform vec3 uSilverFoilColor;
  uniform float uSilverFoilReflectivity;
  uniform float uSilverFoilRoughness;
  uniform float uSilverFoilOpacity;
  uniform vec3 uGoldFoilColor;
  uniform float uGoldFoilReflectivity;
  uniform float uGoldFoilRoughness;
  uniform float uGoldFoilOpacity;

  uniform float uArtworkCoverage;
  uniform float uNameCoverage;
  uniform float uArtworkBorderCoverage;
  uniform float uOuterBorderCoverage;
  uniform float uBackgroundCoverage;
  uniform float uTextBoxCoverage;
  uniform float uFullSurfaceCoverage;

  uniform float uDielectricSpecular;
  uniform float uClearCoatIntensity;
  uniform float uClearCoatRoughness;
  uniform float uRainbowIntensity;
  uniform float uRainbowSaturation;
  uniform float uDiffractionFrequency;
  uniform float uSpectrumPhaseOffset;
  uniform float uEnvIntensity;
  uniform float uFoilAbsorb;
  uniform float uBaseArtVisibility;
  uniform float uBaseArtDarkening;
  uniform float uBaseArtDesaturation;
  uniform float uFrontalWhitening;
  uniform float uViewReflectionIntensity;
  uniform float uLightReflectionIntensity;
  uniform float uFresnelIntensity;
  uniform float uAnisotropy;
  uniform float uOptionalDirectionalPhase;
  uniform float uPatternFrequency;
  uniform float uPatternOpacity;
  uniform float uPatternContrast;
  uniform float uPatternRotationRadians;
  uniform float uHorizontalComponentIntensity;
  uniform float uVerticalComponentIntensity;
  uniform float uJunctionBoost;
  uniform float uSparkleDensity;
  uniform float uSparkleSharpness;
  uniform float uSparkleCellCount;
  uniform float uArtworkEmbossStrength;
  uniform float uArtworkHeightScale;
  uniform float uArtworkNormalStrength;
  uniform float uArtworkMicroNormalStrength;
  uniform float uBorderEmbossStrength;
  uniform float uBorderHeightScale;
  uniform float uBorderNormalStrength;
  uniform float uBorderMicroNormalStrength;
  uniform float uEmbossStrength;
  uniform float uNormalStrength;
  uniform float uMicroNormalStrength;
  uniform float uHeightScale;
  uniform float uNormalTileScale;
  uniform float uMicroNormalTileScale;
  uniform float uWatermarkIntensity;

  uniform bool uEnableDielectric;
  uniform bool uEnableFoil;
  uniform bool uEnableDiffraction;
  uniform bool uEnableDirectionalPattern;
  uniform bool uEnableFullSurfacePattern;
  uniform bool uEnableSparkles;
  uniform bool uEnableEmboss;
  uniform bool uEnableNormalMap;
  uniform bool uEnableMicroNormal;
  uniform bool uEnableParallax;
  uniform bool uEnableClearCoat;
  uniform bool uEnableMetallicText;
  uniform bool uEnableBorderMetal;
  uniform bool uEnableSilverFoil;
  uniform bool uEnableGoldFoil;
  uniform bool uEnableSecurityHologram;
  uniform bool uUseFullSurfaceExclusion;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vTangentView;
  varying vec3 vBitangentView;
  varying vec3 vPositionView;

  const float PI = 3.14159265359;
  const float TAU = 6.28318530718;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Spectral ramp used for every diffraction term. Saturation 0 collapses it to
  // neutral white so a preset can ask for plain metal instead of rainbow.
  vec3 rainbowSpectrum(float phase, float saturation) {
    vec3 color = 0.5 + 0.5 * cos(TAU * (phase + vec3(0.0, 0.333333, 0.666667)));
    float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luminance), color, clamp(saturation, 0.0, 1.0));
  }

  vec3 fresnelSchlick(vec3 f0, float cosTheta) {
    float f = pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
    return f0 + (1.0 - f0) * f;
  }

  float distributionGGX(float ndh, float roughness) {
    float a = max(roughness * roughness, 0.002);
    float a2 = a * a;
    float d = ndh * ndh * (a2 - 1.0) + 1.0;
    return a2 / max(PI * d * d, 1e-6);
  }

  // Anisotropic lobe for presets whose directional brushing is confirmed.
  // Isotropic presets pass anisotropy 0 and fall back to the expression above.
  float distributionGGXAnisotropic(float ndh, float hdt, float hdb, float roughness, float anisotropy) {
    float a = max(roughness * roughness, 0.002);
    float aspect = sqrt(1.0 - clamp(anisotropy, 0.0, 0.95) * 0.9);
    float ax = max(a / aspect, 0.002);
    float ay = max(a * aspect, 0.002);
    float d = (hdt * hdt) / (ax * ax) + (hdb * hdb) / (ay * ay) + ndh * ndh;
    return 1.0 / max(PI * ax * ay * d * d, 1e-6);
  }

  float visibilitySmith(float ndv, float ndl, float roughness) {
    float k = roughness * roughness * 0.5;
    float gv = ndv * (1.0 - k) + k;
    float gl = ndl * (1.0 - k) + k;
    return 0.25 / max(gv * gl, 1e-4);
  }

  // Radiance of the single practical light. The normalized GGX peak reaches the
  // hundreds for a smooth surface, so it is compressed rather than clamped: a
  // hard clamp flattens the lobe into a plateau that washes the whole card,
  // while this keeps the falloff shape and only saturates the very centre.
  const float DIRECT_LIGHT_RADIANCE = 0.32;
  const float DIRECT_LOBE_KNEE = 0.35;

  float compressLobe(float lobe) {
    float scaled = lobe * DIRECT_LIGHT_RADIANCE;
    return scaled / (1.0 + scaled * DIRECT_LOBE_KNEE);
  }

  float specularLobe(float ndh, float ndl, float ndv, float roughness) {
    float clampedRoughness = clamp(roughness, 0.03, 1.0);
    return compressLobe(distributionGGX(ndh, clampedRoughness)
      * visibilitySmith(ndv, ndl, clampedRoughness) * ndl);
  }

  // mat3(viewMatrix) is orthonormal, so its transpose maps view space back to
  // world space. The analytic environment therefore stays fixed in the room
  // while the card turns, which is what makes the metal read as metal.
  vec3 viewDirectionToWorld(vec3 direction) {
    return vec3(
      dot(viewMatrix[0].xyz, direction),
      dot(viewMatrix[1].xyz, direction),
      dot(viewMatrix[2].xyz, direction)
    );
  }

  // Cheap analytic studio: graded surround plus two soft boxes whose tightness
  // follows roughness. Replaces a cubemap without any dependent texture reads.
  vec3 environmentRadiance(vec3 direction, float roughness) {
    float up = direction.y;
    vec3 ceiling = mix(vec3(0.30, 0.33, 0.40), vec3(0.62, 0.62, 0.60), smoothstep(0.0, 0.8, up));
    vec3 ground = mix(vec3(0.09, 0.09, 0.11), vec3(0.26, 0.26, 0.28), smoothstep(-1.0, 0.0, up));
    vec3 surround = mix(ground, ceiling, smoothstep(-0.25, 0.30, up));

    // A dim room with two soft boxes. Kept deliberately dark: a metal reflecting
    // a bright uniform surround reads as flat white paint, not as foil.
    float sharpness = mix(55.0, 3.0, clamp(roughness, 0.0, 1.0));
    float keyLobe = pow(max(dot(direction, normalize(vec3(0.30, 0.72, 0.62))), 0.0), sharpness);
    float fillLobe = pow(max(dot(direction, normalize(vec3(-0.65, 0.30, 0.70))), 0.0), sharpness * 0.5);
    return surround
      + vec3(1.00, 0.97, 0.92) * keyLobe * 0.85
      + vec3(0.80, 0.88, 1.00) * fillLobe * 0.30;
  }

  // Shared response for the independent metal blocks (title, border, silver,
  // gold). Each keeps its own colour, reflectivity, roughness and opacity, so a
  // single foil reflectivity never has to describe both art and frame.
  vec3 metalResponse(vec3 color, float reflectivity, float roughness,
                     float ndh, float ndl, float ndv, float vdh, vec3 reflectWorld) {
    float clampedRoughness = clamp(roughness, 0.03, 1.0);
    vec3 f0 = mix(vec3(0.04), color, clamp(reflectivity, 0.0, 1.0));
    vec3 fresnel = fresnelSchlick(f0, vdh);
    float lobe = specularLobe(ndh, ndl, ndv, clampedRoughness);
    vec3 env = environmentRadiance(reflectWorld, clampedRoughness) * uEnvIntensity;
    return (env + vec3(lobe)) * fresnel * color;
  }

  vec3 permanentCellNormal(vec2 cell) {
    float azimuth = hash21(cell + vec2(17.0, 41.0)) * TAU;
    float slope = mix(0.04, 0.32, hash21(cell + vec2(73.0, 11.0)));
    return normalize(vec3(cos(azimuth) * slope, sin(azimuth) * slope, 1.0));
  }

  float antiAliasedLine(float coordinate, float frequency) {
    float scaled = coordinate * frequency;
    float centered = abs(fract(scaled) - 0.5);
    float aa = max(fwidth(scaled), 0.001);
    float halfWidth = 0.16;
    return 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, centered);
  }

  float starPattern(vec2 uv, float frequency) {
    vec2 local = fract(uv * vec2(frequency * 0.72, frequency)) - 0.5;
    float radius = length(local);
    float angle = atan(local.y, local.x);
    float boundary = 0.16 + 0.07 * cos(angle * 5.0);
    float aa = max(fwidth(radius), 0.002);
    return 1.0 - smoothstep(boundary - aa, boundary + aa, radius);
  }

  float dotPattern(vec2 uv, float frequency) {
    vec2 local = fract(uv * vec2(frequency * 0.72, frequency)) - 0.5;
    float radius = length(local);
    float aa = max(fwidth(radius), 0.002);
    return 1.0 - smoothstep(0.18 - aa, 0.18 + aa, radius);
  }

  vec2 rotateUv(vec2 uv, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    vec2 p = uv - 0.5;
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  }

  // Fades a repeating feature out as its period approaches one pixel, which
  // removes moire without needing a mip chain for procedural geometry.
  float featureFade(vec2 uv, float frequency) {
    float cellsPerPixel = length(fwidth(uv * max(frequency, 0.0001)));
    return 1.0 - smoothstep(0.30, 0.85, cellsPerPixel);
  }

  vec2 parallaxUv(vec2 uv, vec3 viewTangent, float regionHeightScale) {
    if (!uEnableParallax || uQualityLevel < 2 || regionHeightScale <= 0.00001) return uv;
    float height = texture2D(uNormalHeightTexture, uv * uNormalTileScale).a - 0.5;
    float denominator = max(abs(viewTangent.z), 0.25);
    return clamp(uv - (viewTangent.xy / denominator) * height * regionHeightScale, vec2(0.001), vec2(0.999));
  }

  void main() {
    vec3 baseNormal = normalize(vNormalView);
    vec3 tangent = normalize(vTangentView);
    vec3 bitangent = normalize(vBitangentView);
    vec3 viewDir = normalize(-vPositionView);
    vec3 lightDir = normalize(uLightPositionView - vPositionView);
    vec3 viewTangent = vec3(dot(viewDir, tangent), dot(viewDir, bitangent), dot(viewDir, baseNormal));

    vec4 initialMask0 = texture2D(uRegionMask0, vUv);
    float initialArtwork = initialMask0.r * uArtworkCoverage;
    float initialBorders = max(initialMask0.b * uArtworkBorderCoverage, initialMask0.a * uOuterBorderCoverage);
    float regionHeightScale = initialArtwork * uArtworkHeightScale + initialBorders * uBorderHeightScale;
    regionHeightScale = max(regionHeightScale, uHeightScale * max(initialArtwork, initialBorders));
    vec2 uv = parallaxUv(vUv, viewTangent, regionHeightScale);

    vec4 baseSample = texture2D(uCardTexture, uv);
    vec4 region0 = texture2D(uRegionMask0, uv);
    vec4 region1 = texture2D(uRegionMask1, uv);
    float maskArtwork = region0.r * uArtworkCoverage;
    float maskName = region0.g * uNameCoverage;
    float maskArtworkBorder = region0.b * uArtworkBorderCoverage;
    float maskOuterBorder = region0.a * uOuterBorderCoverage;
    float maskBackground = region1.r * uBackgroundCoverage;
    float maskTextBox = region1.g * uTextBoxCoverage;
    float maskFullSurface = region1.b * uFullSurfaceCoverage;
    float maskSecurityHologram = region1.a;
    float borderMask = max(maskArtworkBorder, maskOuterBorder);
    float foilMask = max(maskFullSurface, max(max(maskArtwork, maskName), max(borderMask, max(maskBackground, maskTextBox))));
    foilMask *= 1.0 - maskSecurityHologram;

    // ---- surface normal ----------------------------------------------------
    vec3 normal = baseNormal;
    vec4 normalHeight = texture2D(uNormalHeightTexture, uv * uNormalTileScale);
    float artNormalStrength = maskArtwork * uArtworkNormalStrength;
    float borderNormalStrength = borderMask * uBorderNormalStrength;
    float regionalNormalStrength = max(artNormalStrength, borderNormalStrength) * uNormalStrength;
    if ((uEnableNormalMap || uEnableEmboss) && uQualityLevel > 0 && regionalNormalStrength > 0.0001) {
      vec3 normalTangent = normalize(vec3(normalHeight.rg * 2.0 - 1.0, 1.0));
      normalTangent.xy *= regionalNormalStrength * uEmbossStrength;
      normal = normalize(mat3(tangent, bitangent, baseNormal) * normalize(normalTangent));
    }

    vec2 microCell = floor(uv * max(uMicroNormalTileScale, 1.0));
    if (uEnableMicroNormal && uQualityLevel > 1 && uMicroNormalStrength > 0.0001) {
      vec3 microTangent = permanentCellNormal(microCell);
      float regionalMicro = max(maskArtwork * uArtworkMicroNormalStrength, borderMask * uBorderMicroNormalStrength);
      float microFade = featureFade(uv, max(uMicroNormalTileScale, 1.0));
      normal = normalize(mix(normal, mat3(tangent, bitangent, baseNormal) * microTangent,
        regionalMicro * uMicroNormalStrength * microFade));
    }

    // ---- angular basis -----------------------------------------------------
    vec3 halfVector = normalize(lightDir + viewDir);
    float ndv = clamp(dot(normal, viewDir), 1e-4, 1.0);
    float ndl = clamp(dot(normal, lightDir), 0.0, 1.0);
    float ndh = clamp(dot(normal, halfVector), 0.0, 1.0);
    float vdh = clamp(dot(viewDir, halfVector), 0.0, 1.0);
    float hdt = dot(halfVector, tangent);
    float hdb = dot(halfVector, bitangent);
    vec3 reflectWorld = normalize(viewDirectionToWorld(reflect(-viewDir, normal)));

    // ---- pattern -----------------------------------------------------------
    // A pattern never paints colour. It modulates local coverage, grating
    // orientation and spectral phase, so it only shows inside the highlight.
    float prismaticHorizontal = 0.0;
    float prismaticVertical = 0.0;
    float prismaticJunction = 0.0;
    float patternMask = 0.0;
    float patternPhase = 0.0;
    float patternGratingAngle = uPatternRotationRadians + uOptionalDirectionalPhase;
    float patternRoughnessScale = 1.0;
    bool patternActive = uEnableDirectionalPattern || uEnableFullSurfacePattern;

    if (patternActive) {
      float fade = featureFade(uv, uPatternFrequency);
      if (uPatternMode == 1) {
        vec2 rotated = rotateUv(uv, uPatternRotationRadians);
        patternMask = antiAliasedLine(rotated.x, uPatternFrequency);
        patternPhase = rotated.y * 0.35;
      } else if (uPatternMode == 2) {
        // Independent horizontal, vertical and junction responses.
        prismaticHorizontal = antiAliasedLine(uv.y, uPatternFrequency) * uHorizontalComponentIntensity;
        prismaticVertical = antiAliasedLine(uv.x, uPatternFrequency) * uVerticalComponentIntensity;
        prismaticJunction = prismaticHorizontal * prismaticVertical * uJunctionBoost;
        patternMask = clamp(prismaticHorizontal + prismaticVertical + prismaticJunction, 0.0, 1.0);
        patternPhase = prismaticJunction * 0.35;
        // Crossed gratings: the dominant axis steers the local grating vector.
        patternGratingAngle += mix(0.0, 1.5707963, step(prismaticHorizontal, prismaticVertical));
      } else if (uPatternMode == 3) {
        // Stars share one grating axis with a small per-cell spread; a full
        // random angle per cell would read as confetti instead of foil.
        patternMask = starPattern(uv, uPatternFrequency);
        patternPhase = hash21(floor(uv * uPatternFrequency)) * 0.35;
        patternGratingAngle += (hash21(floor(uv * uPatternFrequency) + vec2(5.0, 9.0)) - 0.5) * 0.9;
      } else if (uPatternMode == 4 || uPatternMode == 5) {
        vec4 patternData = texture2D(uPatternTexture, uv * max(uPatternFrequency / 10.0, 1.0));
        patternMask = patternData.r * patternData.a;
        patternPhase = patternData.b;
        patternGratingAngle += patternData.g * TAU;
      } else if (uPatternMode == 6) {
        patternMask = dotPattern(uv, uPatternFrequency);
        patternPhase = hash21(floor(uv * uPatternFrequency)) * 0.30;
        patternGratingAngle += (hash21(floor(uv * uPatternFrequency) + vec2(3.0, 7.0)) - 0.5) * 0.7;
      }
      patternMask = pow(clamp(patternMask, 0.0, 1.0), mix(1.0, 0.45, uPatternContrast)) * uPatternOpacity * fade;
      // Patterned facets are smoother than the surrounding matte foil.
      patternRoughnessScale = mix(1.0, 0.55, patternMask);
    }

    // ---- foil specular -----------------------------------------------------
    float foilRoughness = clamp(uFoilRoughness * patternRoughnessScale, 0.03, 1.0);
    vec3 f0 = mix(vec3(0.04), uFoilColor, clamp(uFoilReflectivity, 0.0, 1.0));
    vec3 fresnel = fresnelSchlick(f0, vdh);
    float fresnelView = pow(1.0 - ndv, 5.0);

    float distribution = uAnisotropy > 0.0001
      ? distributionGGXAnisotropic(ndh, hdt, hdb, foilRoughness, uAnisotropy)
      : distributionGGX(ndh, foilRoughness);
    float directLobe = compressLobe(distribution * visibilitySmith(ndv, ndl, foilRoughness) * ndl)
      * uLightReflectionIntensity;

    vec3 envColor = environmentRadiance(reflectWorld, foilRoughness);
    vec3 envLobe = envColor * uEnvIntensity * (uViewReflectionIntensity + uFresnelIntensity * fresnelView);

    // Single scalar that says "how strongly is this pixel reflecting right now".
    // Every iridescent term below is multiplied by it, so nothing is painted on.
    float specularWeight = clamp(directLobe + dot(envLobe, vec3(0.3333)), 0.0, 8.0);
    float patternGain = mix(1.0, 1.0 + 0.8 * patternMask, float(patternActive));

    // ---- diffraction -------------------------------------------------------
    // Grating phase from the half-vector projected onto the local grating
    // direction. Because H depends on both view and light, the spectrum sweeps
    // across the card as either moves, instead of sitting still in UV space.
    vec3 spectralTint = vec3(1.0);
    float spectrumPhase = 0.0;
    if (uEnableDiffraction) {
      vec2 gratingDirection = vec2(cos(patternGratingAngle), sin(patternGratingAngle));
      float gratingProjection = dot(vec2(hdt, hdb), gratingDirection);
      spectrumPhase = gratingProjection * uDiffractionFrequency
        + (1.0 - ndv) * uDiffractionFrequency * 0.35
        + patternPhase
        + uSpectrumPhaseOffset;
      vec3 spectrum = rainbowSpectrum(spectrumPhase, uRainbowSaturation);
      // A grating redistributes the reflected energy across wavelengths, it does
      // not create light. So the spectrum tints the reflection instead of being
      // summed on top of it; x2 keeps the mean of the ramp near unity.
      spectralTint = mix(vec3(1.0), spectrum * 2.0, clamp(uRainbowIntensity, 0.0, 1.0));
    }

    // The metallised layer sits UNDER the printed ink, so light reaching it is
    // filtered by the ink on the way in and again on the way out. Without this
    // the reflection floats on top as a flat wash and dark artwork disappears;
    // with it, dark ink stays dark and the sheen lives in the lighter areas.
    vec3 inkTransmission = mix(vec3(1.0), 0.22 + 0.78 * baseSample.rgb, clamp(uBaseArtVisibility, 0.0, 1.0));

    // The one metal reflection term. Everything else scales it.
    vec3 specularEnergy = (envLobe + vec3(directLobe)) * fresnel * uFoilColor * inkTransmission;
    vec3 diffractionLayer = specularEnergy * max(spectralTint - 1.0, 0.0) * foilMask * uFoilOpacity;

    // Off-specular scatter: a real grating spreads a little coloured light at
    // every angle. Without it the foil switches off entirely once the highlight
    // moves away and the card becomes indistinguishable from a Common.
    vec3 scatterLayer = rainbowSpectrum(spectrumPhase, uRainbowSaturation)
      * uRainbowIntensity * 0.30 * inkTransmission * uFoilColor;

    vec3 foilReflectionLayer = vec3(0.0);
    if (uEnableFoil) {
      foilReflectionLayer = (specularEnergy * spectralTint + scatterLayer) * patternGain * foilMask * uFoilOpacity;
    }

    // ---- sparkles ----------------------------------------------------------
    vec3 sparkleLayer = vec3(0.0);
    if (uEnableSparkles && uQualityLevel > 0 && uSparkleDensity > 0.0) {
      vec2 sparkleCell = floor(uv * uSparkleCellCount);
      float occupied = step(1.0 - uSparkleDensity, hash21(sparkleCell + vec2(3.0, 29.0)));
      vec3 cellNormalTangent = permanentCellNormal(sparkleCell);
      vec3 halfTangent = normalize(vec3(dot(halfVector, tangent), dot(halfVector, bitangent), dot(halfVector, baseNormal)));
      float alignment = clamp(dot(cellNormalTangent, halfTangent), 0.0, 1.0);
      float sparklePower = mix(60.0, 900.0, uSparkleSharpness);
      float sparkleFade = featureFade(uv, uSparkleCellCount);
      float sparkle = pow(alignment, sparklePower) * occupied * sparkleFade;
      vec3 sparkleSpectrum = rainbowSpectrum(hash21(sparkleCell + vec2(61.0, 7.0)) + spectrumPhase * 0.25 + uSpectrumPhaseOffset, uRainbowSaturation);
      sparkleLayer = sparkleSpectrum * sparkle * (0.35 + specularWeight) * foilMask;
    }

    // ---- independent metal blocks -----------------------------------------
    float exclusion = uUseFullSurfaceExclusion ? texture2D(uFullSurfaceExclusionTexture, uv).r : 0.0;
    float titleMask = region0.g * uNameCoverage * (1.0 - maskSecurityHologram);
    float fullMetalMask = region1.b * (1.0 - exclusion) * (1.0 - maskSecurityHologram);
    float silverMask = uSilverFoilMaskMode == 1 ? titleMask : (uSilverFoilMaskMode == 2 ? borderMask : (uSilverFoilMaskMode == 3 ? fullMetalMask : 0.0));
    float goldMask = uGoldFoilMaskMode == 1 ? titleMask : (uGoldFoilMaskMode == 2 ? borderMask : (uGoldFoilMaskMode == 3 ? fullMetalMask : 0.0));

    vec3 metallicRegionsLayer = vec3(0.0);
    if (uEnableMetallicText) {
      metallicRegionsLayer += metalResponse(uMetallicTextColor, uMetallicTextReflectivity, uMetallicTextRoughness,
        ndh, ndl, ndv, vdh, reflectWorld) * uMetallicTextOpacity * titleMask;
    }
    if (uEnableBorderMetal) {
      metallicRegionsLayer += metalResponse(uBorderMetalColor, uBorderMetalReflectivity, uBorderMetalRoughness,
        ndh, ndl, ndv, vdh, reflectWorld) * uBorderMetalOpacity * borderMask;
    }
    // A metal block stamped over a title or border replaces the ink and is not
    // filtered by it. A full-surface metal layer lies under the print, so it is.
    vec3 fullSurfaceInk = mix(vec3(1.0), inkTransmission, 0.75);
    if (uEnableSilverFoil) {
      vec3 silverResponse = metalResponse(uSilverFoilColor, uSilverFoilReflectivity, uSilverFoilRoughness,
        ndh, ndl, ndv, vdh, reflectWorld) * uSilverFoilOpacity * silverMask;
      metallicRegionsLayer += uSilverFoilMaskMode == 3 ? silverResponse * fullSurfaceInk : silverResponse;
    }
    if (uEnableGoldFoil) {
      vec3 goldResponse = metalResponse(uGoldFoilColor, uGoldFoilReflectivity, uGoldFoilRoughness,
        ndh, ndl, ndv, vdh, reflectWorld) * uGoldFoilOpacity * goldMask;
      metallicRegionsLayer += uGoldFoilMaskMode == 3 ? goldResponse * fullSurfaceInk : goldResponse;
    }

    // ---- printed base ------------------------------------------------------
    // The ink sits on top of the metallised layer, so it is never replaced.
    // Absorption only dims it slightly where foil is present.
    vec3 adjustedBase = baseSample.rgb;
    float baseLuma = dot(adjustedBase, vec3(0.2126, 0.7152, 0.0722));
    adjustedBase = mix(adjustedBase, vec3(baseLuma), uBaseArtDesaturation * foilMask);
    adjustedBase *= 1.0 - uBaseArtDarkening * foilMask;
    adjustedBase *= 1.0 - clamp(uFoilAbsorb, 0.0, 1.0) * foilMask;
    adjustedBase = mix(adjustedBase, vec3(1.0), uFrontalWhitening * fresnelView * foilMask);

    // Paper sheen and varnish are dielectric: a weak, narrow highlight that must
    // never wash out the print the way an unbounded additive term would.
    vec3 dielectricLayer = vec3(0.0);
    if (uEnableDielectric) {
      float coatRough = 0.34;
      dielectricLayer = vec3(specularLobe(ndh, ndl, ndv, coatRough) * uDielectricSpecular * 0.10);
    }

    vec3 clearCoatLayer = vec3(0.0);
    if (uEnableClearCoat) {
      float coatRough = clamp(uClearCoatRoughness, 0.02, 1.0);
      float coatFresnel = 0.04 + 0.96 * fresnelView;
      clearCoatLayer = vec3(specularLobe(ndh, ndl, ndv, coatRough) * uClearCoatIntensity * 0.14
        + dot(environmentRadiance(reflectWorld, coatRough), vec3(0.3333)) * coatFresnel * uClearCoatIntensity * 0.12);
    }

    // ---- separate common layers -------------------------------------------
    float watermarkMask = texture2D(uWatermarkTexture, uv).r;
    vec3 watermarkLayer = rainbowSpectrum(spectrumPhase * 0.5 + uv.x * 0.3 + uSpectrumPhaseOffset, uRainbowSaturation)
      * watermarkMask * uWatermarkIntensity * (0.15 + specularWeight * 0.8);

    vec3 securityLayer = vec3(0.0);
    if (uEnableSecurityHologram) {
      float securityPhase = dot(vec2(hdt, hdb), vec2(0.7071, 0.7071)) * 9.0 + uv.x * 2.0 + uv.y * 3.0;
      vec3 securitySpectrum = rainbowSpectrum(securityPhase, 0.85);
      float securityLobe = distributionGGX(ndh, 0.22) * visibilitySmith(ndv, ndl, 0.22) * ndl;
      securityLayer = securitySpectrum * maskSecurityHologram * (0.10 + securityLobe + fresnelView * 0.4) * 0.55;
    }

    // ---- composite ---------------------------------------------------------
    // diffractionLayer is already contained in foilReflectionLayer; it is kept
    // as a separate expression only so the debug view can isolate it.
    vec3 foilEnergy = (foilReflectionLayer + sparkleLayer) * uFoilIntensity;
    vec3 finalColor = adjustedBase;
    finalColor += dielectricLayer + clearCoatLayer;
    finalColor += foilEnergy;
    finalColor += metallicRegionsLayer * uFoilIntensity;
    finalColor += watermarkLayer + securityLayer;

    vec3 outputColor = max(finalColor, vec3(0.0));
    if (uDebugMode == 1) outputColor = vec3(region0.r);
    else if (uDebugMode == 2) outputColor = vec3(region0.g);
    else if (uDebugMode == 3) outputColor = vec3(region0.b);
    else if (uDebugMode == 4) outputColor = vec3(region0.a);
    else if (uDebugMode == 5) outputColor = vec3(region1.r);
    else if (uDebugMode == 6) outputColor = vec3(region1.g);
    else if (uDebugMode == 7) outputColor = vec3(region1.b);
    else if (uDebugMode == 8) outputColor = vec3(region1.a);
    else if (uDebugMode == 9) outputColor = envLobe;
    else if (uDebugMode == 10) outputColor = vec3(directLobe);
    else if (uDebugMode == 11) outputColor = vec3(fresnelView * uFresnelIntensity);
    else if (uDebugMode == 12) outputColor = diffractionLayer;
    else if (uDebugMode == 13) outputColor = vec3(patternMask);
    else if (uDebugMode == 14) outputColor = sparkleLayer;
    else if (uDebugMode == 15) outputColor = normal * 0.5 + 0.5;
    else if (uDebugMode == 16) outputColor = metallicRegionsLayer;
    else if (uDebugMode == 17) outputColor = watermarkLayer;

    gl_FragColor = vec4(outputColor, baseSample.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
