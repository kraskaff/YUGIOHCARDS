#!/usr/bin/env python
"""Validate yugioh_rarity_shader_spec.json against Schema and semantic rules."""

from __future__ import annotations

import json
import math
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Iterable

BASE_DIR = Path(__file__).resolve().parent
SPEC_PATH = BASE_DIR / "yugioh_rarity_shader_spec.json"
SCHEMA_PATH = BASE_DIR / "normalized_schema.json"

ROOT_KEYS = (
    "analysis_scope",
    "timeline",
    "shared_shader_architecture",
    "rarities",
    "texture_inventory",
    "rarity_layer_matrix",
    "validation_plan",
    "coding_agent_questions",
)
STATIC_FULL_SURFACE = {"starfoil_rare", "shatterfoil_rare", "mosaic_rare", "duel_terminal"}
ISOTROPIC_BASELINES = {"super_rare", "ultra_rare", "gold_ultra_rare"}
PRISMATIC = {"prismatic_secret_rare", "speed_duel_prismatic_secret_rare", "quarter_century_secret_rare"}
SPATIAL_MARKERS = ("hash(", "texture_pattern", "pattern texture", "uv mask", "normal_map")
TANGENT_DEPENDENCY_MARKERS = (
    "dot(v,t)", "dot(h,t)", "dot(l,t)", "dot(n,t)",
    "dot(v,b)", "dot(h,b)", "dot(l,b)", "dot(n,b)",
    "tangent", "bitangent",
)
METAL_BLOCKS = (
    "metallic_text_parameters",
    "border_metal_parameters",
    "silver_foil_parameters",
    "gold_foil_parameters",
)
METAL_FIELDS = ("color_linear", "reflectivity", "roughness", "opacity", "preliminary")
EMBOSS_FIELDS = ("emboss_strength", "height_scale", "normal_strength", "micro_normal_strength")


def json_path(parts: Iterable[Any]) -> str:
    result = "$"
    for part in parts:
        if isinstance(part, int):
            result += f"[{part}]"
        else:
            result += f".{part}"
    return result


def load_json(path: Path, errors: list[str]) -> Any:
    try:
        with path.open("r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        errors.append(f"FILE: missing `{path}`")
    except json.JSONDecodeError as exc:
        errors.append(f"JSON: `{path.name}` line {exc.lineno}, column {exc.colno}: {exc.msg}")
    except OSError as exc:
        errors.append(f"FILE: cannot read `{path}`: {exc}")
    return None


def is_base_color_texture(texture_id: str) -> bool:
    token = texture_id.lower()
    return token == "tex_albedo" or "base_color" in token or token.endswith("_albedo")


def is_tangent_dependency(value: Any) -> bool:
    compact = str(value).lower().replace(" ", "")
    return any(marker in compact for marker in TANGENT_DEPENDENCY_MARKERS)


def walk(value: Any, path: tuple[Any, ...] = ()):
    yield path, value
    if isinstance(value, dict):
        for key, child in value.items():
            yield from walk(child, path + (key,))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from walk(child, path + (index,))


def schema_errors(spec: Any, schema: Any) -> list[str]:
    try:
        import jsonschema
    except ImportError:
        return ["SCHEMA: Python package `jsonschema` is required; install it instead of skipping Schema validation"]

    try:
        validator_cls = jsonschema.validators.validator_for(schema)
        validator_cls.check_schema(schema)
        validator = validator_cls(schema)
    except Exception as exc:
        return [f"SCHEMA: invalid normalized_schema.json: {exc}"]

    messages = []
    for error in sorted(validator.iter_errors(spec), key=lambda item: list(item.absolute_path)):
        messages.append(f"SCHEMA {json_path(error.absolute_path)}: {error.message}")
    return messages


def validate_texture(texture: dict[str, Any], context: str, errors: list[str]) -> None:
    texture_id = str(texture.get("texture_id", ""))
    expected = "sRGB" if is_base_color_texture(texture_id) else "Linear"
    if texture.get("color_space") != expected:
        errors.append(f"TEXTURE {context}.{texture_id}: color_space must be {expected}, got {texture.get('color_space')!r}")
    if texture.get("mipmaps") is True:
        has_explicit_lod = bool(texture.get("explicit_lod") or texture.get("explicit_gradients") or texture.get("lod_strategy"))
        if texture.get("filter_mode") != "Trilinear" and not has_explicit_lod:
            errors.append(
                f"TEXTURE {context}.{texture_id}: mipmaps=true requires filter_mode='Trilinear' or explicit LOD/gradients"
            )


def find_rarity(rarities_by_id: dict[str, dict[str, Any]], rarity_id: str, errors: list[str]) -> dict[str, Any] | None:
    rarity = rarities_by_id.get(rarity_id)
    if rarity is None:
        errors.append(f"RARITY: mandatory normalized preset `{rarity_id}` is missing")
    return rarity


def semantic_errors(spec: dict[str, Any]) -> list[str]:
    errors: list[str] = []

    for key in ROOT_KEYS:
        if key not in spec:
            errors.append(f"ROOT: missing required field `{key}`")

    rarities = spec.get("rarities", [])
    if not isinstance(rarities, list):
        return errors + ["ROOT: `rarities` must be an array"]

    ids = [rarity.get("rarity_id") for rarity in rarities if isinstance(rarity, dict)]
    counts = Counter(ids)
    duplicates = sorted(str(rarity_id) for rarity_id, count in counts.items() if count > 1)
    if duplicates:
        errors.append(f"RARITY: duplicate rarity_id values: {', '.join(duplicates)}")

    covered = spec.get("analysis_scope", {}).get("covered_rarities", [])
    missing_objects = sorted(set(covered) - set(ids))
    missing_coverage = sorted(set(ids) - set(covered))
    if missing_objects:
        errors.append(f"COVERAGE: covered_rarities without objects: {', '.join(missing_objects)}")
    if missing_coverage:
        errors.append(f"COVERAGE: rarity objects absent from covered_rarities: {', '.join(missing_coverage)}")
    if len(covered) != len(ids):
        errors.append(f"COVERAGE: covered_rarities count {len(covered)} != rarities count {len(ids)}")
    declared_total = spec.get("analysis_scope", {}).get("total_rarities_count")
    if declared_total != len(ids):
        errors.append(f"COVERAGE: total_rarities_count={declared_total!r}, expected {len(ids)}")

    rarities_by_id = {rarity.get("rarity_id"): rarity for rarity in rarities if isinstance(rarity, dict)}
    inventory = spec.get("texture_inventory", {})
    if not isinstance(inventory, dict):
        errors.append("INVENTORY: texture_inventory must be an object")
        inventory = {}

    for index, rarity in enumerate(rarities):
        if not isinstance(rarity, dict):
            errors.append(f"RARITY $[{index}]: must be an object")
            continue
        rarity_id = str(rarity.get("rarity_id", f"index_{index}"))
        context = f"rarities[{rarity_id}]"

        if rarity.get("affected_regions", {}).get("security_hologram") != 0.0:
            errors.append(f"HOLOGRAM {context}: affected_regions.security_hologram must be 0.0")
        if rarity.get("enabled_layers", {}).get("security_hologram") is not False:
            errors.append(f"HOLOGRAM {context}: security hologram must be disabled in rarity preset and rendered as common layer")

        normalized = rarity.get("normalized_parameters", {})
        if isinstance(normalized, dict):
            for name, value in normalized.items():
                if value is None:
                    continue
                if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(float(value)):
                    errors.append(f"NORMALIZED {context}.{name}: expected finite number or null, got {value!r}")
                elif not 0.0 <= float(value) <= 1.0:
                    errors.append(f"NORMALIZED {context}.{name}: {value} is outside [0, 1]")

        for path, value in walk(rarity):
            if path and path[-1] == "randomized_per_frame" and value is not False:
                errors.append(f"RANDOM {context}{json_path(path)[1:]}: randomized_per_frame must be false")
            if path and path[-1] == "time_based_random" and value is not False:
                errors.append(f"RANDOM {context}{json_path(path)[1:]}: time_based_random must be false")

        angular = rarity.get("angular_response", {})
        for dependency_field in ("primary_dependencies", "secondary_dependencies"):
            for dependency in angular.get(dependency_field, []):
                lowered = str(dependency).lower()
                if any(marker in lowered for marker in SPATIAL_MARKERS):
                    errors.append(
                        f"DEPENDENCY {context}.angular_response.{dependency_field}: spatial dependency {dependency!r} must be in spatial_dependencies"
                    )

        for block_name in METAL_BLOCKS:
            block = rarity.get(block_name)
            if not isinstance(block, dict):
                errors.append(f"METAL {context}: missing object `{block_name}`")
                continue
            missing = [field for field in METAL_FIELDS if field not in block]
            if missing:
                errors.append(f"METAL {context}.{block_name}: missing fields {', '.join(missing)}")

        for texture in rarity.get("required_textures", []):
            if isinstance(texture, dict):
                validate_texture(texture, context, errors)
                texture_id = str(texture.get("texture_id", ""))
                inventory_entry = inventory.get(texture_id)
                if not isinstance(inventory_entry, dict):
                    errors.append(
                        f"INVENTORY_REFERENCE {context}: required texture `{texture_id}` is absent from texture_inventory"
                    )
                else:
                    if rarity_id not in inventory_entry.get("used_by", []):
                        errors.append(
                            f"INVENTORY_REFERENCE {context}: `{texture_id}` does not list `{rarity_id}` in used_by"
                        )
                    if texture.get("required") is True and rarity_id not in inventory_entry.get("required_by", []):
                        errors.append(
                            f"INVENTORY_REFERENCE {context}: required `{texture_id}` does not list `{rarity_id}` in required_by"
                        )
                    if texture not in inventory_entry.get("definitions", []):
                        errors.append(
                            f"INVENTORY_REFERENCE {context}: exact `{texture_id}` definition is not preserved in texture_inventory"
                        )

        quality = rarity.get("quality_overrides", {})
        if set(quality) != {"low", "medium", "high"}:
            errors.append(f"QUALITY {context}: quality_overrides must contain exactly low, medium, high")
        for tier in ("low", "medium", "high"):
            tier_value = quality.get(tier, {})
            if not isinstance(tier_value, dict) or set(tier_value) != {"enabled_layer_overrides", "parameter_overrides"}:
                errors.append(
                    f"QUALITY {context}.{tier}: expected exactly enabled_layer_overrides and parameter_overrides"
                )

    common_hologram = spec.get("shared_shader_architecture", {}).get("common_layers", {}).get("security_hologram", {})
    if common_hologram.get("separate_from_rarity_presets") is not True:
        errors.append("HOLOGRAM: shared common security_hologram layer is missing or not separate")
    random_arch = spec.get("shared_shader_architecture", {}).get("randomization", {})
    if random_arch.get("randomized_per_frame") is not False or random_arch.get("time_based_random") is not False:
        errors.append("RANDOM: shared architecture must disable per-frame and time-based random")

    for rarity_id in STATIC_FULL_SURFACE:
        rarity = find_rarity(rarities_by_id, rarity_id, errors)
        if rarity is None:
            continue
        layers = rarity.get("enabled_layers", {})
        if layers.get("full_surface_pattern") is not True:
            errors.append(f"PATTERN {rarity_id}: full_surface_pattern must be true")
        if layers.get("directional_pattern") is not False:
            errors.append(f"PATTERN {rarity_id}: directional_pattern must be false without confirmed anisotropy")

    for rarity_id in ISOTROPIC_BASELINES:
        rarity = find_rarity(rarities_by_id, rarity_id, errors)
        if rarity is None:
            continue
        angular = rarity.get("angular_response", {})
        if angular.get("tangent_dependent") is not False or angular.get("bitangent_dependent") is not False:
            errors.append(f"ISOTROPIC {rarity_id}: tangent_dependent and bitangent_dependent must be false")
        if rarity.get("normalized_parameters", {}).get("anisotropy") != 0.0:
            errors.append(f"ISOTROPIC {rarity_id}: normalized_parameters.anisotropy must be 0.0")
        if rarity.get("optional_directional_phase", {}).get("enabled") is not False:
            errors.append(f"ISOTROPIC {rarity_id}: optional directional phase must default to disabled")
        active_dependencies = angular.get("primary_dependencies", []) + angular.get("secondary_dependencies", [])
        offending = [dependency for dependency in active_dependencies if is_tangent_dependency(dependency)]
        if offending:
            errors.append(
                f"ISOTROPIC {rarity_id}: active tangent dependency is forbidden in isotropic baseline: {offending!r}"
            )

    for rarity_id in PRISMATIC:
        rarity = find_rarity(rarities_by_id, rarity_id, errors)
        if rarity is None:
            continue
        components = rarity.get("prismatic_components", {})
        if not all(component in components for component in ("horizontal", "vertical", "junctions")):
            errors.append(f"PRISMATIC {rarity_id}: independent horizontal, vertical, and junctions components are required")
        if components.get("combination_rule") != "independent_components_not_max_only":
            errors.append(f"PRISMATIC {rarity_id}: components must not be reduced to max(horizontal, vertical)")

    qc = find_rarity(rarities_by_id, "quarter_century_secret_rare", errors)
    if qc is not None:
        affected = qc.get("affected_regions", {})
        if affected.get("full_surface") == 1.0 and affected.get("text_box") != 1.0:
            errors.append("QUARTER_CENTURY: text_box must be 1.0 when full_surface is 1.0")
        qc_params = qc.get("quarter_century_parameters", {})
        for field in (
            "horizontal_component_intensity", "vertical_component_intensity", "junction_boost",
            "angular_dependencies", "deterministic_uv_seed",
            "permanent_pseudo_random_micro_normal_per_sparkle_cell", "randomized_per_frame", "watermark_mask",
        ):
            if field not in qc_params:
                errors.append(f"QUARTER_CENTURY: missing quarter_century_parameters.{field}")
        if qc_params.get("watermark_mask") != "tex_mask_qc_watermark":
            errors.append("QUARTER_CENTURY: watermark must use tex_mask_qc_watermark")
        if qc_params.get("deterministic_uv_seed") is not True:
            errors.append("QUARTER_CENTURY: deterministic UV seed must be enabled")
        if qc_params.get("permanent_pseudo_random_micro_normal_per_sparkle_cell") is not True:
            errors.append("QUARTER_CENTURY: permanent per-cell pseudo-random micro-normal must be enabled")
        if qc_params.get("randomized_per_frame") is not False:
            errors.append("QUARTER_CENTURY: randomized_per_frame must be false")
        if not any(texture.get("texture_id") == "tex_mask_qc_watermark" for texture in qc.get("required_textures", [])):
            errors.append("QUARTER_CENTURY: tex_mask_qc_watermark required texture is missing")

    collectors = find_rarity(rarities_by_id, "collectors_rare", errors)
    if collectors is not None:
        for block_name in ("artwork_emboss", "border_emboss"):
            block = collectors.get(block_name, {})
            missing = [field for field in EMBOSS_FIELDS if field not in block]
            if missing:
                errors.append(f"COLLECTORS_RARE: {block_name} missing fields {', '.join(missing)}")
        quality = collectors.get("quality_overrides", {})
        for tier in ("low", "medium"):
            if quality.get(tier, {}).get("enabled_layer_overrides", {}).get("parallax") is not False:
                errors.append(f"COLLECTORS_RARE: parallax/height-map use must be disabled in {tier}")
            if quality.get(tier, {}).get("parameter_overrides", {}).get("height_scale") != 0.0:
                errors.append(f"COLLECTORS_RARE: height_scale must be 0.0 in {tier}")
        if quality.get("high", {}).get("enabled_layer_overrides", {}).get("parallax") is not True:
            errors.append("COLLECTORS_RARE: High must enable parallax/height-map use")
        height_texture = next((t for t in collectors.get("required_textures", []) if t.get("texture_id") == "tex_height_map"), None)
        if not height_texture or height_texture.get("required_for_quality_levels") != ["high"]:
            errors.append("COLLECTORS_RARE: tex_height_map must be marked required_for_quality_levels=['high']")
        if height_texture and height_texture.get("source_derivation") != "manually_authored_not_albedo_luminance":
            errors.append("COLLECTORS_RARE: height/normal relief must not be treated as exact albedo-luminance derivation")

    platinum = find_rarity(rarities_by_id, "platinum_rare", errors)
    if platinum is not None:
        if platinum.get("enabled_layers", {}).get("silver_foil_layer") is not True:
            errors.append("PLATINUM_RARE: independent silver_foil_layer must be enabled")
        composite = platinum.get("platinum_composite", {})
        if composite.get("full_surface_exclusion_mask") != "tex_mask_platinum_exclusion":
            errors.append("PLATINUM_RARE: full-surface exclusion mask is missing")
        if composite.get("metallic_on_source_albedo") is not False:
            errors.append("PLATINUM_RARE: source albedo must not be implemented as simple Metallic=1")
        if composite.get("artistic_overlay_required") is not False:
            errors.append("PLATINUM_RARE: artistic Overlay must not be mandatory")

    expected_channels = {"R": "coverage", "G": "local_orientation", "B": "spectrum_phase", "A": "intensity_variation"}
    for rarity_id, texture_id in (
        ("shatterfoil_rare", "tex_pattern_shatterfoil"),
        ("mosaic_rare", "tex_pattern_mosaic"),
    ):
        rarity = rarities_by_id.get(rarity_id, {})
        texture = next((t for t in rarity.get("required_textures", []) if t.get("texture_id") == texture_id), None)
        if texture is None:
            errors.append(f"PATTERN {rarity_id}: missing {texture_id}")
        elif texture.get("channel_mapping") != expected_channels:
            errors.append(f"PATTERN {rarity_id}: RGBA channel mapping must be R coverage/G orientation/B phase/A variation")
        elif texture.get("format_recommendation") != "RGBA8":
            errors.append(f"PATTERN {rarity_id}: RGBA channel mapping requires format_recommendation='RGBA8'")

    for rarity_id in ("starfoil_rare", "duel_terminal"):
        rarity = rarities_by_id.get(rarity_id, {})
        texture = next((t for t in rarity.get("required_textures", []) if str(t.get("texture_id", "")).startswith("tex_pattern_")), None)
        if texture is None or texture.get("format_recommendation") != "R8":
            errors.append(f"PATTERN {rarity_id}: expected simple R8 pattern mask")

    for texture_id, entry in inventory.items():
        expected = "sRGB" if is_base_color_texture(texture_id) else "Linear"
        if entry.get("color_space") != expected:
            errors.append(f"INVENTORY {texture_id}: color_space must be {expected}")
        for definition in entry.get("definitions", []):
            if isinstance(definition, dict):
                validate_texture(definition, f"texture_inventory[{texture_id}]", errors)

    matrix = spec.get("rarity_layer_matrix", {})
    if set(matrix) != set(ids):
        errors.append("LAYER_MATRIX: keys must exactly match rarity_id values")
    else:
        for rarity_id, rarity in rarities_by_id.items():
            if matrix.get(rarity_id) != rarity.get("enabled_layers"):
                errors.append(f"LAYER_MATRIX {rarity_id}: entry differs from rarity.enabled_layers")

    return errors


def main() -> int:
    errors: list[str] = []
    spec = load_json(SPEC_PATH, errors)
    schema = load_json(SCHEMA_PATH, errors)
    if errors:
        for error in errors:
            print(f"ERROR: {error}")
        return 1

    errors.extend(schema_errors(spec, schema))
    if isinstance(spec, dict):
        errors.extend(semantic_errors(spec))
    else:
        errors.append("ROOT: specification must be a JSON object")

    if errors:
        print(f"VALIDATION FAILED: {len(errors)} error(s)")
        for index, error in enumerate(errors, start=1):
            print(f"  {index:02d}. {error}")
        return 1

    rarity_count = len(spec.get("rarities", []))
    print(f"[OK] JSON Schema: {SCHEMA_PATH.name}")
    print(f"[OK] Required root sections: {len(ROOT_KEYS)}")
    print(f"[OK] Unique rarity_id values: {rarity_count}")
    print("[OK] covered_rarities parity")
    print("[OK] normalized_parameters ranges: 0..1 or null")
    print("[OK] randomized_per_frame=false and time_based_random=false")
    print("[OK] texture color spaces and mipmap filtering")
    print("[OK] mandatory rarity-specific normalizations")
    print("VALIDATION PASSED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
