#!/usr/bin/env python
"""Extract, merge, normalize, and report Yu-Gi-Oh! rarity observations.

The source files may contain multiple adjacent JSON documents. A source root object is
used when present. If no source root exists, the required root architecture is rebuilt
from the user's normalization contract and explicitly marked as reconstructed.
"""

from __future__ import annotations

import copy
import csv
import json
from collections import Counter, OrderedDict
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = BASE_DIR / "docs"
SPEC_PATH = BASE_DIR / "yugioh_rarity_shader_spec.json"
REPORT_PATH = BASE_DIR / "merge_validation_report.md"
CSV_PATH = BASE_DIR / "rarity_coverage.csv"

ROOT_KEYS = {
    "analysis_scope",
    "timeline",
    "shared_shader_architecture",
    "rarities",
    "texture_inventory",
    "rarity_layer_matrix",
    "validation_plan",
    "coding_agent_questions",
}

SOURCE_REQUIRED_RARITY_FIELDS = (
    "rarity_id",
    "display_name",
    "classification_status",
    "confidence",
    "preliminary",
    "reference_segments",
    "material_components",
    "affected_regions",
    "enabled_layers",
    "angular_response",
    "pattern",
    "normalized_parameters",
    "scalar_parameters",
    "required_textures",
    "quality_overrides",
    "implementation_notes",
    "anti_aliasing_notes",
    "validation_frames",
    "uncertainties",
    "additional_capture_requests",
)

STATIC_FULL_SURFACE_PATTERNS = {
    "starfoil_rare",
    "shatterfoil_rare",
    "mosaic_rare",
    "duel_terminal",
}
ISOTROPIC_SMOOTH_BASELINES = {"super_rare", "ultra_rare", "gold_ultra_rare"}
PRISMATIC_RARITIES = {
    "prismatic_secret_rare",
    "speed_duel_prismatic_secret_rare",
    "quarter_century_secret_rare",
}
SPATIAL_MARKERS = ("hash(", "texture_pattern", "pattern texture", "uv mask", "normal_map")
QUALITY_TIERS = ("low", "medium", "high")

LAYER_TOGGLE_ALIASES = {
    "enable_diffraction": "diffraction",
    "directional_pattern": "directional_pattern",
    "enable_anisotropy": "anisotropy",
    "enable_sparkles": "sparkles",
    "sparkles": "sparkles",
    "emboss": "emboss",
    "normal_mapping": "normal_mapping",
    "micro_normal": "micro_normal",
    "parallax": "parallax",
    "clear_coat": "clear_coat",
}

TANGENT_DEPENDENCY_MARKERS = (
    "dot(v,t)", "dot(h,t)", "dot(l,t)", "dot(n,t)",
    "dot(v,b)", "dot(h,b)", "dot(l,b)", "dot(n,b)",
    "tangent", "bitangent",
)


def discover_source_files() -> list[Path]:
    return sorted(p for p in DOCS_DIR.rglob("*.txt") if p.is_file())


def extract_json_documents(path: Path) -> list[Any]:
    text = path.read_text(encoding="utf-8-sig")
    decoder = json.JSONDecoder()
    documents: list[Any] = []
    cursor = 0
    while cursor < len(text):
        starts = [pos for pos in (text.find("{", cursor), text.find("[", cursor)) if pos >= 0]
        if not starts:
            break
        start = min(starts)
        try:
            value, end = decoder.raw_decode(text, start)
        except json.JSONDecodeError:
            cursor = start + 1
            continue
        documents.append(value)
        cursor = end
    return documents


def non_null_leaf_count(value: Any) -> int:
    if value is None or value == "" or value == [] or value == {}:
        return 0
    if isinstance(value, dict):
        return sum(non_null_leaf_count(v) for v in value.values())
    if isinstance(value, list):
        return sum(non_null_leaf_count(v) for v in value)
    return 1


def canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, ensure_ascii=False)


def is_tangent_dependency(value: Any) -> bool:
    compact = str(value).lower().replace(" ", "")
    return any(marker in compact for marker in TANGENT_DEPENDENCY_MARKERS)


def merge_lists(base: list[Any], incoming: list[Any]) -> list[Any]:
    result = copy.deepcopy(base)
    seen = {canonical(item) for item in result}
    for item in incoming:
        key = canonical(item)
        if key not in seen:
            result.append(copy.deepcopy(item))
            seen.add(key)
    return result


def merge_missing_and_report(
    base: Any,
    incoming: Any,
    path: str,
    conflicts: list[dict[str, Any]],
) -> Any:
    if base is None or base == "" or base == [] or base == {}:
        return copy.deepcopy(incoming)
    if incoming is None or incoming == "" or incoming == [] or incoming == {}:
        return base

    if isinstance(base, dict) and isinstance(incoming, dict):
        for key, incoming_value in incoming.items():
            child_path = f"{path}.{key}" if path else key
            if key not in base:
                base[key] = copy.deepcopy(incoming_value)
            else:
                base[key] = merge_missing_and_report(base[key], incoming_value, child_path, conflicts)
        return base

    if isinstance(base, list) and isinstance(incoming, list):
        return merge_lists(base, incoming)

    if base == incoming:
        return base

    # Never replace an observed classification with inferred data.
    if path.endswith("classification_status") or path.endswith(".status"):
        if base == "observed" or incoming == "observed":
            chosen = "observed"
            conflicts.append({"path": path, "kept": chosen, "other": incoming if chosen == base else base,
                              "resolution": "observed status preserved over inferred"})
            return chosen

    # Keep the more-complete record's confidence. Do not take max() implicitly.
    resolution = "kept value from more-complete base object; no confidence escalation"
    conflicts.append({"path": path, "kept": copy.deepcopy(base), "other": copy.deepcopy(incoming),
                      "resolution": resolution})
    return base


def deduplicate_rarities(raw_entries: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    grouped: OrderedDict[str, list[dict[str, Any]]] = OrderedDict()
    for entry in raw_entries:
        grouped.setdefault(str(entry.get("rarity_id", "")), []).append(entry)

    merged: list[dict[str, Any]] = []
    duplicate_report: list[dict[str, Any]] = []
    all_conflicts: list[dict[str, Any]] = []

    for rarity_id, entries in grouped.items():
        ranked = sorted(entries, key=non_null_leaf_count, reverse=True)
        base = copy.deepcopy(ranked[0])
        rarity_conflicts: list[dict[str, Any]] = []
        for incoming in ranked[1:]:
            base = merge_missing_and_report(base, incoming, rarity_id, rarity_conflicts)
        if len(entries) > 1:
            duplicate_report.append({
                "rarity_id": rarity_id,
                "count": len(entries),
                "completeness_scores": [non_null_leaf_count(item) for item in entries],
                "conflict_count": len(rarity_conflicts),
            })
        all_conflicts.extend({"rarity_id": rarity_id, **item} for item in rarity_conflicts)
        merged.append(base)

    return merged, duplicate_report, all_conflicts


def is_base_color_texture(texture_id: str) -> bool:
    token = texture_id.lower()
    return token == "tex_albedo" or "base_color" in token or token.endswith("_albedo")


def normalize_texture(texture: dict[str, Any], fixes: list[str], rarity_id: str) -> dict[str, Any]:
    result = copy.deepcopy(texture)
    texture_id = str(result.get("texture_id", ""))
    expected_space = "sRGB" if is_base_color_texture(texture_id) else "Linear"
    if result.get("color_space") != expected_space:
        fixes.append(f"{rarity_id}: {texture_id}.color_space -> {expected_space}")
        result["color_space"] = expected_space
    if result.get("mipmaps") is True:
        explicit_lod = bool(result.get("explicit_lod") or result.get("explicit_gradients") or result.get("lod_strategy"))
        if result.get("filter_mode") != "Trilinear" and not explicit_lod:
            fixes.append(f"{rarity_id}: {texture_id}.filter_mode -> Trilinear (mipmaps=true)")
            result["filter_mode"] = "Trilinear"
    return result


def empty_metal_block(applicable: bool, color_family: str | None = None) -> dict[str, Any]:
    return {
        "applicable": applicable,
        "color_family": color_family,
        "color_linear": None,
        "reflectivity": None,
        "roughness": None,
        "opacity": None,
        "preliminary": True,
    }


def seeded_metal_block(rarity: dict[str, Any], applicable: bool, color_family: str | None) -> dict[str, Any]:
    block = empty_metal_block(applicable, color_family)
    if applicable:
        params = rarity.get("normalized_parameters", {})
        block["reflectivity"] = params.get("foil_reflectivity")
        block["roughness"] = params.get("foil_roughness")
        block["opacity"] = params.get("foil_opacity")
    return block


def component_notes(rarity: dict[str, Any], component_name: str) -> str:
    notes = []
    for component in rarity.get("material_components", []):
        if component.get("component") == component_name:
            notes.append(str(component.get("notes", "")))
    return " ".join(notes).lower()


def normalize_quality_overrides(original: Any) -> dict[str, Any]:
    result = {
        tier: {"enabled_layer_overrides": {}, "parameter_overrides": {}}
        for tier in QUALITY_TIERS
    }
    if not isinstance(original, dict):
        return result
    for tier in QUALITY_TIERS:
        tier_value = original.get(tier, {})
        if not isinstance(tier_value, dict):
            continue
        # Already-normalized input remains valid and is copied.
        if "enabled_layer_overrides" in tier_value or "parameter_overrides" in tier_value:
            result[tier]["enabled_layer_overrides"].update(copy.deepcopy(tier_value.get("enabled_layer_overrides", {})))
            result[tier]["parameter_overrides"].update(copy.deepcopy(tier_value.get("parameter_overrides", {})))
        for key, value in tier_value.items():
            if key in {"enabled_layer_overrides", "parameter_overrides"}:
                continue
            if key in LAYER_TOGGLE_ALIASES:
                result[tier]["enabled_layer_overrides"][LAYER_TOGGLE_ALIASES[key]] = bool(value)
            elif isinstance(value, bool):
                result[tier]["enabled_layer_overrides"][key] = value
            else:
                result[tier]["parameter_overrides"][key] = copy.deepcopy(value)
    return result


def add_or_replace_texture(textures: list[dict[str, Any]], texture: dict[str, Any]) -> None:
    for index, existing in enumerate(textures):
        if existing.get("texture_id") == texture.get("texture_id"):
            merged = copy.deepcopy(existing)
            merged.update(copy.deepcopy(texture))
            textures[index] = merged
            return
    textures.append(copy.deepcopy(texture))


def normalize_rarity(rarity: dict[str, Any], fixes: list[str]) -> dict[str, Any]:
    result = copy.deepcopy(rarity)
    rarity_id = result["rarity_id"]

    # Preserve all source fields. Missing fields are explicit and remain auditable.
    for field in SOURCE_REQUIRED_RARITY_FIELDS:
        if field not in result:
            result[field] = [] if field.endswith("s") or field in {
                "reference_segments", "material_components", "required_textures", "quality_overrides",
                "implementation_notes", "anti_aliasing_notes", "validation_frames",
                "uncertainties", "additional_capture_requests",
            } else None

    affected = result.setdefault("affected_regions", {})
    if affected.get("security_hologram") != 0.0:
        fixes.append(f"{rarity_id}: affected_regions.security_hologram -> 0.0; moved to common layer")
    affected["security_hologram"] = 0.0

    angular = result.setdefault("angular_response", {})
    spatial = list(result.get("spatial_dependencies") or [])
    for dependency_field in ("primary_dependencies", "secondary_dependencies"):
        angular_values = list(angular.get(dependency_field) or [])
        kept = []
        for dependency in angular_values:
            lowered = str(dependency).lower()
            if any(marker in lowered for marker in SPATIAL_MARKERS):
                if dependency not in spatial:
                    spatial.append(dependency)
                fixes.append(f"{rarity_id}: moved {dependency!r} from angular_response.{dependency_field} to spatial_dependencies")
            else:
                kept.append(dependency)
        angular[dependency_field] = kept
    result["spatial_dependencies"] = spatial

    pattern = result.setdefault("pattern", {})
    if pattern.get("randomized_per_frame") is not False:
        fixes.append(f"{rarity_id}: pattern.randomized_per_frame -> false")
    pattern["randomized_per_frame"] = False
    pattern.setdefault("fixed_in_uv", True)

    scalar = result.setdefault("scalar_parameters", {})
    scalar["randomized_per_frame"] = False
    result["randomization"] = {
        "randomized_per_frame": False,
        "time_based_random": False,
        "seed_space": "UV",
    }

    layers = result.setdefault("enabled_layers", {})
    layers.setdefault("full_surface_pattern", False)
    layers.setdefault("silver_foil_layer", False)
    layers.setdefault("gold_foil_layer", False)
    layers.setdefault("security_hologram", False)

    if rarity_id in STATIC_FULL_SURFACE_PATTERNS:
        layers["full_surface_pattern"] = True
        if layers.get("directional_pattern"):
            fixes.append(f"{rarity_id}: static geometry moved from directional_pattern to full_surface_pattern")
        layers["directional_pattern"] = False

    if rarity_id in ISOTROPIC_SMOOTH_BASELINES:
        unconfirmed_directional = list(result.get("source_directional_dependencies_unconfirmed") or [])
        for dependency_field in ("primary_dependencies", "secondary_dependencies"):
            retained = []
            for dependency in angular.get(dependency_field, []):
                if is_tangent_dependency(dependency):
                    if dependency not in unconfirmed_directional:
                        unconfirmed_directional.append(copy.deepcopy(dependency))
                    fixes.append(
                        f"{rarity_id}: moved unconfirmed tangent dependency {dependency!r} "
                        "out of active isotropic angular response"
                    )
                else:
                    retained.append(dependency)
            angular[dependency_field] = retained
        if unconfirmed_directional:
            result["source_directional_dependencies_unconfirmed"] = unconfirmed_directional

        response_description = angular.get("response_description")
        if response_description and is_tangent_dependency(response_description):
            result["source_directional_response_description_unconfirmed"] = response_description
            angular["response_description"] = (
                "Isotropic smooth-foil baseline using view, light, normal, and half-vector terms; "
                "source tangent-direction wording is retained separately as unconfirmed."
            )
            fixes.append(f"{rarity_id}: preserved source tangent response description as unconfirmed")

        uncertainty = (
            "Source tangent-direction terms are retained as unconfirmed provenance and disabled "
            "in the isotropic baseline."
        )
        if unconfirmed_directional and uncertainty not in result.setdefault("uncertainties", []):
            result["uncertainties"].append(uncertainty)

        angular["tangent_dependent"] = False
        angular["bitangent_dependent"] = False
        result.setdefault("normalized_parameters", {})["anisotropy"] = 0.0
        result["optional_directional_phase"] = {
            "enabled": False,
            "phase_offset": None,
            "preliminary": True,
        }
        fixes.append(f"{rarity_id}: isotropic smooth-foil baseline enforced")

    metallic_text_notes = component_notes(result, "metallic_text")
    metallic_notes = component_notes(result, "metallic_foil")
    has_metallic_text = bool(metallic_text_notes)
    has_border_metal = "border" in metallic_notes or rarity_id in {"platinum_secret_rare", "gold_ultra_rare", "gold_movie_pack"}
    silver_layer = "silver" in (metallic_text_notes + " " + metallic_notes) or rarity_id in {"rare", "platinum_secret_rare", "platinum_rare"}
    gold_layer = "gold" in (metallic_text_notes + " " + metallic_notes) or rarity_id in {"ultra_rare", "gold_ultra_rare", "gold_movie_pack"}

    result["metallic_text_parameters"] = seeded_metal_block(
        result, has_metallic_text, "gold" if "gold" in metallic_text_notes else "silver" if "silver" in metallic_text_notes else None
    )
    result["border_metal_parameters"] = seeded_metal_block(
        result, has_border_metal, "gold" if "gold" in metallic_notes or rarity_id.startswith("gold_") else "silver"
    )
    result["silver_foil_parameters"] = seeded_metal_block(result, silver_layer, "silver")
    result["gold_foil_parameters"] = seeded_metal_block(result, gold_layer, "gold")
    layers["silver_foil_layer"] = silver_layer
    layers["gold_foil_layer"] = gold_layer

    if rarity_id in PRISMATIC_RARITIES:
        result["prismatic_components"] = {
            "horizontal": {"intensity": None, "preliminary": True},
            "vertical": {"intensity": None, "preliminary": True},
            "junctions": {"intensity": None, "boost": None, "preliminary": True},
            "combination_rule": "independent_components_not_max_only",
        }

    textures = [normalize_texture(texture, fixes, rarity_id) for texture in result.get("required_textures", [])]

    if rarity_id == "quarter_century_secret_rare":
        if affected.get("full_surface") == 1.0 and affected.get("text_box") != 1.0:
            fixes.append(f"{rarity_id}: affected_regions.text_box -> 1.0 because full_surface=1.0")
            affected["text_box"] = 1.0
        add_or_replace_texture(textures, normalize_texture({
            "texture_id": "tex_mask_qc_watermark",
            "purpose": "Separate Quarter Century watermark mask; does not redefine text-box coverage",
            "required": True,
            "format_recommendation": "R8",
            "color_space": "Linear",
            "bit_depth": 8,
            "mipmaps": True,
            "wrap_mode": "Clamp",
            "filter_mode": "Trilinear",
            "auto_generated": False,
            "manual_authoring_required": True,
        }, fixes, rarity_id))
        for dependency in ("deterministic UV seed", "permanent pseudo-random micro-normal per sparkle cell"):
            if dependency not in spatial:
                spatial.append(dependency)
        result["quarter_century_parameters"] = {
            "horizontal_component_intensity": None,
            "vertical_component_intensity": None,
            "junction_boost": None,
            "angular_dependencies": angular.get("primary_dependencies", []) + angular.get("secondary_dependencies", []),
            "deterministic_uv_seed": True,
            "permanent_pseudo_random_micro_normal_per_sparkle_cell": True,
            "randomized_per_frame": False,
            "watermark_mask": "tex_mask_qc_watermark",
            "preliminary": True,
        }

    if rarity_id == "collectors_rare":
        normalized = result.get("normalized_parameters", {})
        height = result.get("scalar_parameters", {}).get("height_scale")
        shared_emboss = {
            "emboss_strength": normalized.get("emboss_mask_strength"),
            "height_scale": height,
            "normal_strength": normalized.get("normal_strength"),
            "micro_normal_strength": normalized.get("micro_normal_strength"),
            "preliminary": True,
        }
        result["artwork_emboss"] = copy.deepcopy(shared_emboss)
        result["border_emboss"] = copy.deepcopy(shared_emboss)
        result.setdefault("uncertainties", []).append(
            "The source supplied one shared emboss baseline; independent artwork/border calibration is still required."
        )
        quality = normalize_quality_overrides(result.get("quality_overrides"))
        quality["low"]["enabled_layer_overrides"]["parallax"] = False
        quality["medium"]["enabled_layer_overrides"]["parallax"] = False
        quality["high"]["enabled_layer_overrides"]["parallax"] = True
        quality["low"]["parameter_overrides"]["height_scale"] = 0.0
        quality["medium"]["parameter_overrides"]["height_scale"] = 0.0
        quality["high"]["parameter_overrides"]["height_scale"] = height
        result["quality_overrides"] = quality
        for texture in textures:
            if texture.get("texture_id") == "tex_height_map":
                texture["required"] = False
                texture["required_for_quality_levels"] = ["high"]
                texture["source_derivation"] = "manually_authored_not_albedo_luminance"

    if rarity_id == "platinum_rare":
        layers["silver_foil_layer"] = True
        add_or_replace_texture(textures, normalize_texture({
            "texture_id": "tex_mask_platinum_exclusion",
            "purpose": "Excludes security hologram and any manually verified non-foil regions from the full-surface silver layer",
            "required": True,
            "format_recommendation": "R8",
            "color_space": "Linear",
            "bit_depth": 8,
            "mipmaps": True,
            "wrap_mode": "Clamp",
            "filter_mode": "Trilinear",
            "auto_generated": False,
            "manual_authoring_required": True,
        }, fixes, rarity_id))
        result["platinum_composite"] = {
            "silver_layer": "independent_full_surface_layer",
            "full_surface_exclusion_mask": "tex_mask_platinum_exclusion",
            "metallic_on_source_albedo": False,
            "artistic_overlay_required": False,
            "base_color_composite": "physically_based_tinted_transmittance",
            "preliminary": True,
        }

    if rarity_id in {"shatterfoil_rare", "mosaic_rare"}:
        target_id = "tex_pattern_shatterfoil" if rarity_id == "shatterfoil_rare" else "tex_pattern_mosaic"
        for texture in textures:
            if texture.get("texture_id") == target_id:
                texture["format_recommendation"] = "RGBA8"
                texture["channel_mapping"] = {
                    "R": "coverage",
                    "G": "local_orientation",
                    "B": "spectrum_phase",
                    "A": "intensity_variation",
                }
                texture["permanent_per_element_data"] = [
                    "local_orientation", "spectrum_phase", "intensity_variation"
                ]
    elif rarity_id in {"starfoil_rare", "duel_terminal"}:
        for texture in textures:
            if str(texture.get("texture_id", "")).startswith("tex_pattern_"):
                texture["format_recommendation"] = "R8"
                texture["channel_mapping"] = {"R": "coverage"}

    result["required_textures"] = textures
    if rarity_id != "collectors_rare":
        result["quality_overrides"] = normalize_quality_overrides(result.get("quality_overrides"))

    return result


def build_texture_inventory(rarities: list[dict[str, Any]]) -> dict[str, Any]:
    inventory: dict[str, Any] = OrderedDict()
    for rarity in rarities:
        rarity_id = rarity["rarity_id"]
        for texture in rarity.get("required_textures", []):
            texture_id = texture["texture_id"]
            entry = inventory.setdefault(texture_id, {
                "texture_id": texture_id,
                "color_space": texture.get("color_space"),
                "used_by": [],
                "required_by": [],
                "definitions": [],
            })
            if rarity_id not in entry["used_by"]:
                entry["used_by"].append(rarity_id)
            if texture.get("required") and rarity_id not in entry["required_by"]:
                entry["required_by"].append(rarity_id)
            if canonical(texture) not in {canonical(item) for item in entry["definitions"]}:
                entry["definitions"].append(copy.deepcopy(texture))
    return inventory


def build_timeline(rarities: list[dict[str, Any]]) -> list[dict[str, Any]]:
    timeline = []
    for rarity in rarities:
        for segment in rarity.get("reference_segments", []):
            timeline.append({
                "rarity_id": rarity["rarity_id"],
                "display_name": rarity["display_name"],
                **copy.deepcopy(segment),
            })
    return timeline


def reference_bounds(rarity: dict[str, Any]) -> tuple[str, str]:
    refs = rarity.get("reference_segments", [])
    if not refs:
        return "", ""
    return str(refs[0].get("start", "")), str(refs[-1].get("end", ""))


def write_coverage_csv(rarities: list[dict[str, Any]]) -> None:
    with CSV_PATH.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow([
            "rarity_id", "display_name", "confidence", "preliminary", "reference_start",
            "reference_end", "active_layers", "required_textures", "uncertainty_count",
        ])
        for rarity in rarities:
            start, end = reference_bounds(rarity)
            writer.writerow([
                rarity["rarity_id"],
                rarity["display_name"],
                rarity["confidence"],
                str(rarity["preliminary"]).lower(),
                start,
                end,
                ";".join(key for key, enabled in rarity.get("enabled_layers", {}).items() if enabled is True),
                ";".join(texture["texture_id"] for texture in rarity.get("required_textures", []) if texture.get("required")),
                len(rarity.get("uncertainties", [])),
            ])


def build_report(
    source_files: list[Path],
    document_counts: dict[str, int],
    raw_count: int,
    rarities: list[dict[str, Any]],
    root_found: bool,
    duplicates: list[dict[str, Any]],
    conflicts: list[dict[str, Any]],
    fixes: list[str],
) -> str:
    lines = [
        "# Merge & Validation Report — Yu-Gi-Oh! Rarity Shader Spec",
        "",
        "## Source inventory",
        f"- Source text files: **{len(source_files)}**",
        f"- Top-level JSON documents: **{sum(document_counts.values())}**",
        f"- Extracted rarity objects before deduplication: **{raw_count}**",
        f"- Unique `rarity_id` values after deduplication: **{len(rarities)}**",
        f"- Source root object with all required sections: **{'found' if root_found else 'not found'}**",
    ]
    if not root_found:
        lines.append("- The required root architecture was reconstructed from the explicit user contract and is marked `analysis_scope.root_source_status = reconstructed_missing_in_sources`; it is not presented as an analyzer observation.")
    lines.extend(["", "### Files and extracted document counts"])
    for path in source_files:
        rel = path.relative_to(BASE_DIR).as_posix()
        lines.append(f"- `{rel}` — {document_counts[rel]} JSON documents")

    lines.extend(["", "## Rarity coverage", ""])
    for rarity in rarities:
        lines.append(f"- `{rarity['rarity_id']}` — {rarity['display_name']} (confidence={rarity['confidence']}, preliminary={str(rarity['preliminary']).lower()})")

    lines.extend(["", "## Duplicates"])
    if duplicates:
        for duplicate in duplicates:
            lines.append(f"- `{duplicate['rarity_id']}`: {duplicate['count']} objects; completeness={duplicate['completeness_scores']}; conflicts={duplicate['conflict_count']}")
    else:
        lines.append("- No duplicate `rarity_id` values were present.")

    lines.extend(["", "## Conflict report"])
    if conflicts:
        for conflict in conflicts:
            lines.append(f"- `{conflict['rarity_id']}` `{conflict['path']}`: kept `{canonical(conflict['kept'])}`, other `{canonical(conflict['other'])}` — {conflict['resolution']}")
    else:
        lines.append("- No duplicate-object field conflicts were present.")

    lines.extend(["", "## Corrected inconsistencies", ""])
    if fixes:
        lines.extend(f"- {fix}" for fix in fixes)
    else:
        lines.append("- None.")

    lines.extend(["", "## Fields requiring manual visual verification", ""])
    for rarity in rarities:
        manual = []
        if rarity.get("preliminary"):
            manual.append("preset remains preliminary")
        if rarity.get("uncertainties"):
            manual.append(f"{len(rarity['uncertainties'])} uncertainty item(s)")
        null_blocks = []
        for block_name in ("metallic_text_parameters", "border_metal_parameters", "silver_foil_parameters", "gold_foil_parameters"):
            block = rarity.get(block_name, {})
            if block.get("applicable") and block.get("color_linear") is None:
                null_blocks.append(f"{block_name}.color_linear")
        if null_blocks:
            manual.append("manual linear color calibration: " + ", ".join(null_blocks))
        if manual:
            lines.append(f"- `{rarity['rarity_id']}`: " + "; ".join(manual))
            for uncertainty in rarity.get("uncertainties", []):
                lines.append(f"  - {uncertainty}")

    lines.extend([
        "",
        "## Validation command",
        "",
        "```bash",
        "python validate_spec.py",
        "```",
        "",
        "The command output and exit code are authoritative; this report does not silently convert validation failures into a pass.",
    ])
    return "\n".join(lines) + "\n"


def main() -> int:
    source_files = discover_source_files()
    if not source_files:
        raise SystemExit("No source .txt files found under docs/")

    all_documents: list[tuple[Path, int, Any]] = []
    document_counts: dict[str, int] = {}
    for source_path in source_files:
        documents = extract_json_documents(source_path)
        rel = source_path.relative_to(BASE_DIR).as_posix()
        document_counts[rel] = len(documents)
        all_documents.extend((source_path, index, document) for index, document in enumerate(documents, start=1))

    roots = [document for _, _, document in all_documents if isinstance(document, dict) and ROOT_KEYS <= set(document)]
    source_root = copy.deepcopy(roots[0]) if roots else None
    raw_rarities: list[dict[str, Any]] = []
    provenance: dict[int, dict[str, Any]] = {}

    for source_path, document_index, document in all_documents:
        candidates: list[Any] = []
        if isinstance(document, list):
            candidates = document
        elif isinstance(document, dict) and isinstance(document.get("rarities"), list):
            candidates = document["rarities"]
        for candidate in candidates:
            if isinstance(candidate, dict) and "rarity_id" in candidate:
                raw_rarities.append(copy.deepcopy(candidate))
                provenance[id(raw_rarities[-1])] = {
                    "source_file": source_path.relative_to(BASE_DIR).as_posix(),
                    "json_document_index": document_index,
                }

    merged, duplicates, conflicts = deduplicate_rarities(raw_rarities)
    fixes: list[str] = []
    normalized = [normalize_rarity(rarity, fixes) for rarity in merged]
    rarity_ids = [rarity["rarity_id"] for rarity in normalized]

    if source_root is None:
        root: dict[str, Any] = {}
    else:
        root = source_root

    root["analysis_scope"] = {
        **copy.deepcopy(root.get("analysis_scope", {})),
        "covered_rarities": rarity_ids,
        "total_rarities_count": len(rarity_ids),
        "input_files": [path.relative_to(BASE_DIR).as_posix() for path in source_files],
        "source_json_document_count": sum(document_counts.values()),
        "root_source_status": "found" if source_root is not None else "reconstructed_missing_in_sources",
        "scope_description": "Normalized physical-card visual observations for a modular Yu-Gi-Oh! card foil shader.",
        "target_engine": "WebGL 2 / Three.js",
    }
    root["timeline"] = copy.deepcopy(root.get("timeline")) if source_root is not None else build_timeline(normalized)
    root["shared_shader_architecture"] = {
        **copy.deepcopy(root.get("shared_shader_architecture", {})),
        "architecture_status": "source" if source_root is not None else "reconstructed_from_user_requirements",
        "one_modular_shader": True,
        "coordinate_spaces": {
            "pattern": "UV_or_tangent_space",
            "sparkle_seed": "UV_or_object_space",
            "screen_space_random": False,
        },
        "color_spaces": {"base_color_textures": "sRGB", "technical_textures": "Linear", "working_space": "Linear"},
        "layer_order": [
            "printed_base", "dielectric_specular", "silver_foil_layer", "gold_foil_layer",
            "foil_reflection", "full_surface_pattern", "directional_pattern", "diffraction",
            "sparkles", "emboss", "parallax", "clear_coat", "security_hologram",
        ],
        "common_layers": {
            "security_hologram": {
                "separate_from_rarity_presets": True,
                "affected_regions": {"security_hologram": 1.0},
                "texture_mask": "tex_mask_security_hologram",
                "preliminary": True,
            }
        },
        "randomization": {"randomized_per_frame": False, "time_based_random": False},
        "quality_tiers": ["low", "medium", "high"],
        "debug_views": [
            "final_composite", "mask_artwork", "mask_name", "mask_border", "mask_background",
            "mask_full_surface", "layer_view_reflection", "layer_light_reflection", "layer_fresnel",
            "layer_diffraction", "layer_pattern", "layer_sparkles", "layer_emboss", "layer_metallic_regions",
        ],
    }
    root["rarities"] = normalized
    root["texture_inventory"] = build_texture_inventory(normalized)
    root["rarity_layer_matrix"] = {
        rarity["rarity_id"]: copy.deepcopy(rarity.get("enabled_layers", {})) for rarity in normalized
    }
    root["validation_plan"] = {
        "schema": "normalized_schema.json",
        "validator": "validate_spec.py",
        "checks": [
            "root sections and required rarity fields", "unique rarity_id", "covered_rarities parity",
            "normalized parameter ranges", "stable randomization", "texture color spaces",
            "mipmap filtering", "mandatory rarity-specific normalizations",
        ],
        "visual_reference_priority": "video_and_still_frames_override_approximate_initial_parameters",
    }
    root["coding_agent_questions"] = copy.deepcopy(root.get("coding_agent_questions", []))
    if source_root is None:
        root["coding_agent_questions"] = [
            "What are the exact calibrated linear colors and roughness values for each independent metallic region?",
            "Which source frames or flat scans will provide authored Shatterfoil and Mosaic RGBA pattern data?",
            "What are the calibrated horizontal, vertical, and junction intensities for Prismatic and Quarter Century presets?",
            "Which manually authored height maps are approved for Collector's Rare High quality?",
        ]
    root["merge_metadata"] = {
        "source_file_count": len(source_files),
        "json_document_count": sum(document_counts.values()),
        "extracted_rarity_object_count": len(raw_rarities),
        "unique_rarity_count": len(normalized),
        "duplicate_rarity_ids": [item["rarity_id"] for item in duplicates],
        "conflicts": conflicts,
    }

    SPEC_PATH.write_text(json.dumps(root, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_coverage_csv(normalized)
    REPORT_PATH.write_text(build_report(
        source_files, document_counts, len(raw_rarities), normalized,
        source_root is not None, duplicates, conflicts, fixes,
    ), encoding="utf-8")

    print(f"Source files: {len(source_files)}")
    print(f"JSON documents: {sum(document_counts.values())}")
    print(f"Extracted rarity objects: {len(raw_rarities)}")
    print(f"Unique rarity IDs: {len(normalized)}")
    print(f"Duplicate rarity IDs: {len(duplicates)}")
    print(f"Conflicts: {len(conflicts)}")
    print(f"Source root: {'found' if source_root is not None else 'not found; reconstructed root marked explicitly'}")
    print(f"Wrote: {SPEC_PATH.name}, {REPORT_PATH.name}, {CSV_PATH.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
