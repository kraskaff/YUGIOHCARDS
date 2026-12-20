# Merge & Validation Report — Yu-Gi-Oh! Rarity Shader Spec

## Source inventory
- Source text files: **1**
- Top-level JSON documents: **4**
- Extracted rarity objects before deduplication: **15**
- Unique `rarity_id` values after deduplication: **15**
- Source root object with all required sections: **not found**
- The required root architecture was reconstructed from the explicit user contract and is marked `analysis_scope.root_source_status = reconstructed_missing_in_sources`; it is not presented as an analyzer observation.

### Files and extracted document counts
- `docs/data.txt` — 4 JSON documents

## Rarity coverage

- `rare` — Rare (confidence=1.0, preliminary=false)
- `super_rare` — Super Rare (confidence=0.95, preliminary=true)
- `ultra_rare` — Ultra Rare (confidence=0.95, preliminary=true)
- `prismatic_secret_rare` — Prismatic Secret Rare (confidence=0.95, preliminary=true)
- `speed_duel_prismatic_secret_rare` — Speed Duel Prismatic Secret Rare (confidence=0.95, preliminary=true)
- `platinum_secret_rare` — Platinum Secret Rare (confidence=0.9, preliminary=true)
- `gold_ultra_rare` — Gold Ultra Rare (confidence=0.95, preliminary=true)
- `gold_movie_pack` — Gold Movie Pack (confidence=0.9, preliminary=true)
- `starfoil_rare` — Starfoil Rare (confidence=0.9, preliminary=true)
- `shatterfoil_rare` — Shatterfoil Rare (confidence=0.9, preliminary=true)
- `mosaic_rare` — Mosaic Rare (confidence=0.9, preliminary=true)
- `duel_terminal` — Duel Terminal (confidence=0.9, preliminary=true)
- `platinum_rare` — Platinum Rare (confidence=0.95, preliminary=true)
- `collectors_rare` — Collector's Rare (confidence=0.9, preliminary=true)
- `quarter_century_secret_rare` — Quarter Century Secret Rare (confidence=0.95, preliminary=true)

## Duplicates
- No duplicate `rarity_id` values were present.

## Conflict report
- No duplicate-object field conflicts were present.

## Corrected inconsistencies

- rare: affected_regions.security_hologram -> 0.0; moved to common layer
- super_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- super_rare: moved unconfirmed tangent dependency 'dot(V, T)' out of active isotropic angular response
- super_rare: preserved source tangent response description as unconfirmed
- super_rare: isotropic smooth-foil baseline enforced
- super_rare: tex_spectrum_lut.color_space -> Linear
- ultra_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- ultra_rare: moved unconfirmed tangent dependency 'dot(V, T)' out of active isotropic angular response
- ultra_rare: isotropic smooth-foil baseline enforced
- ultra_rare: tex_spectrum_lut.color_space -> Linear
- prismatic_secret_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- prismatic_secret_rare: tex_spectrum_lut.color_space -> Linear
- speed_duel_prismatic_secret_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- speed_duel_prismatic_secret_rare: tex_mask_art_name.filter_mode -> Trilinear (mipmaps=true)
- speed_duel_prismatic_secret_rare: tex_mask_watermark.filter_mode -> Trilinear (mipmaps=true)
- platinum_secret_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- platinum_secret_rare: tex_mask_art.filter_mode -> Trilinear (mipmaps=true)
- platinum_secret_rare: tex_mask_borders.filter_mode -> Trilinear (mipmaps=true)
- gold_ultra_rare: affected_regions.security_hologram -> 0.0; moved to common layer
- gold_ultra_rare: moved unconfirmed tangent dependency 'dot(V, T)' out of active isotropic angular response
- gold_ultra_rare: isotropic smooth-foil baseline enforced
- gold_ultra_rare: tex_mask_art.filter_mode -> Trilinear (mipmaps=true)
- gold_ultra_rare: tex_mask_gold_elements.filter_mode -> Trilinear (mipmaps=true)
- gold_movie_pack: affected_regions.security_hologram -> 0.0; moved to common layer
- gold_movie_pack: tex_mask_art.filter_mode -> Trilinear (mipmaps=true)
- gold_movie_pack: tex_mask_gold_elements.filter_mode -> Trilinear (mipmaps=true)
- starfoil_rare: moved 'texture_pattern' from angular_response.primary_dependencies to spatial_dependencies
- starfoil_rare: static geometry moved from directional_pattern to full_surface_pattern
- shatterfoil_rare: moved 'texture_pattern' from angular_response.primary_dependencies to spatial_dependencies
- shatterfoil_rare: static geometry moved from directional_pattern to full_surface_pattern
- mosaic_rare: moved 'texture_pattern' from angular_response.primary_dependencies to spatial_dependencies
- mosaic_rare: static geometry moved from directional_pattern to full_surface_pattern
- duel_terminal: moved 'texture_pattern' from angular_response.primary_dependencies to spatial_dependencies
- duel_terminal: static geometry moved from directional_pattern to full_surface_pattern
- collectors_rare: moved 'normal_map' from angular_response.primary_dependencies to spatial_dependencies
- collectors_rare: tex_mask_art.filter_mode -> Trilinear (mipmaps=true)
- collectors_rare: tex_mask_borders.filter_mode -> Trilinear (mipmaps=true)
- collectors_rare: tex_height_map.filter_mode -> Trilinear (mipmaps=true)
- quarter_century_secret_rare: moved 'hash(UV)' from angular_response.primary_dependencies to spatial_dependencies
- quarter_century_secret_rare: tex_mask_qc_watermark.filter_mode -> Trilinear (mipmaps=true)
- quarter_century_secret_rare: affected_regions.text_box -> 1.0 because full_surface=1.0

## Fields requiring manual visual verification

- `rare`: 1 uncertainty item(s); manual linear color calibration: metallic_text_parameters.color_linear, silver_foil_parameters.color_linear
  - Whether the silver foil has any microscopic directional brushing. Assuming perfectly smooth isotropic for now based on video.
- `super_rare`: preset remains preliminary; 2 uncertainty item(s)
  - The exact physical mechanism of the foil. It is assumed to be a fine, non-directional diffraction grating, hence the low anisotropy value.
  - Source tangent-direction terms are retained as unconfirmed provenance and disabled in the isotropic baseline.
- `ultra_rare`: preset remains preliminary; 2 uncertainty item(s); manual linear color calibration: metallic_text_parameters.color_linear, gold_foil_parameters.color_linear
  - Exact RGB value of the gold foil. It can vary slightly between print runs.
  - Source tangent-direction terms are retained as unconfirmed provenance and disabled in the isotropic baseline.
- `prismatic_secret_rare`: preset remains preliminary; 1 uncertainty item(s); manual linear color calibration: metallic_text_parameters.color_linear
  - Are the horizontal and vertical lines perfectly equal in intensity? Assuming yes for the baseline implementation.
- `speed_duel_prismatic_secret_rare`: preset remains preliminary; 1 uncertainty item(s)
  - Does the watermark have a different groove orientation than the main art? Assumed identical for now.
- `platinum_secret_rare`: preset remains preliminary; 1 uncertainty item(s); manual linear color calibration: border_metal_parameters.color_linear, silver_foil_parameters.color_linear
  - Does the diagonal pattern bleed slightly into the silver borders? Assuming strict separation based on video.
- `gold_ultra_rare`: preset remains preliminary; 2 uncertainty item(s); manual linear color calibration: border_metal_parameters.color_linear, gold_foil_parameters.color_linear
  - Are the stars and attribute perfectly flat, or do they have micro-embossing? Assumed flat.
  - Source tangent-direction terms are retained as unconfirmed provenance and disabled in the isotropic baseline.
- `gold_movie_pack`: preset remains preliminary; 1 uncertainty item(s); manual linear color calibration: border_metal_parameters.color_linear, gold_foil_parameters.color_linear
  - Does the diagonal pattern overlap the gold borders? Assumed no based on video.
- `starfoil_rare`: preset remains preliminary; 1 uncertainty item(s)
  - Exact scale and density of the stars. Marked as preliminary.
- `shatterfoil_rare`: preset remains preliminary; 1 uncertainty item(s)
  - Exact scale of the shards. Marked as preliminary.
- `mosaic_rare`: preset remains preliminary; 1 uncertainty item(s)
  - Exact scale of the squares. Marked as preliminary.
- `duel_terminal`: preset remains preliminary; 1 uncertainty item(s)
  - Exact scale of the dots. Marked as preliminary.
- `platinum_rare`: preset remains preliminary; 1 uncertainty item(s); manual linear color calibration: silver_foil_parameters.color_linear
  - Are there subtle differences in roughness or reflectivity between the artwork, borders, and text box? Assumed uniform based on video.
- `collectors_rare`: preset remains preliminary; 2 uncertainty item(s)
  - Does the rainbow effect exist in the recesses of the emboss, or only on the raised portions? Assumed on both, modulated by the normal map.
  - The source supplied one shared emboss baseline; independent artwork/border calibration is still required.
- `quarter_century_secret_rare`: preset remains preliminary; 1 uncertainty item(s)
  - Are there any other differences between Starlight and QC besides the watermark? Assumed no based on current observation.

## Validation command

```bash
python validate_spec.py
```

The command output and exit code are authoritative; this report does not silently convert validation failures into a pass.
