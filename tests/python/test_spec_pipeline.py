import copy
import json
import unittest
from pathlib import Path

import make_spec
import validate_spec


ROOT = Path(__file__).resolve().parents[2]


class MergePipelineTests(unittest.TestCase):
    def test_duplicate_rarity_merges_missing_data_and_reports_conflicts(self):
        more_complete = {
            "rarity_id": "sample",
            "display_name": "Sample",
            "classification_status": "inferred",
            "confidence": 0.60,
            "reference_segments": [{"name": "base"}],
            "nested": {"base_only": 1, "conflict": "base"},
            "extra_a": 1,
            "extra_b": 2,
        }
        observed_fragment = {
            "rarity_id": "sample",
            "classification_status": "observed",
            "confidence": 0.95,
            "reference_segments": [{"name": "incoming"}],
            "nested": {"incoming_only": 2, "conflict": "incoming"},
        }

        merged, duplicates, conflicts = make_spec.deduplicate_rarities(
            [more_complete, observed_fragment]
        )

        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]["classification_status"], "observed")
        self.assertEqual(merged[0]["confidence"], 0.60)
        self.assertEqual(len(merged[0]["reference_segments"]), 2)
        self.assertEqual(merged[0]["nested"]["base_only"], 1)
        self.assertEqual(merged[0]["nested"]["incoming_only"], 2)
        self.assertEqual(duplicates[0]["rarity_id"], "sample")
        self.assertTrue(any(item["path"].endswith("confidence") for item in conflicts))
        self.assertTrue(any(item["path"].endswith("nested.conflict") for item in conflicts))

    def test_isotropic_normalization_removes_active_tangent_dependencies_but_preserves_source(self):
        rarity = {
            "rarity_id": "super_rare",
            "display_name": "Super Rare",
            "classification_status": "observed",
            "confidence": 0.9,
            "preliminary": True,
            "reference_segments": [],
            "material_components": [],
            "affected_regions": {"security_hologram": 0.0},
            "enabled_layers": {},
            "angular_response": {
                "primary_dependencies": ["dot(V, T)", "dot(N, V)"],
                "secondary_dependencies": ["dot(H, T)", "dot(N, L)"],
                "tangent_dependent": True,
                "bitangent_dependent": True,
                "response_description": "Spectrum LUT follows dot(V,T).",
            },
            "pattern": {"randomized_per_frame": False},
            "normalized_parameters": {"anisotropy": 0.4},
            "scalar_parameters": {"randomized_per_frame": False},
            "required_textures": [],
            "quality_overrides": {},
            "implementation_notes": [],
            "anti_aliasing_notes": [],
            "validation_frames": [],
            "uncertainties": [],
            "additional_capture_requests": [],
        }

        normalized = make_spec.normalize_rarity(rarity, [])
        angular = normalized["angular_response"]
        active = angular["primary_dependencies"] + angular["secondary_dependencies"]

        self.assertNotIn("dot(V, T)", active)
        self.assertNotIn("dot(H, T)", active)
        self.assertEqual(
            set(normalized["source_directional_dependencies_unconfirmed"]),
            {"dot(V, T)", "dot(H, T)"},
        )
        self.assertEqual(
            normalized["source_directional_response_description_unconfirmed"],
            "Spectrum LUT follows dot(V,T).",
        )

    def test_anisotropy_quality_toggle_remains_independent(self):
        quality = make_spec.normalize_quality_overrides({
            "low": {
                "directional_pattern": True,
                "enable_anisotropy": False,
            }
        })
        toggles = quality["low"]["enabled_layer_overrides"]
        self.assertIs(toggles["directional_pattern"], True)
        self.assertIs(toggles["anisotropy"], False)


class SemanticMutationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = json.loads(
            (ROOT / "yugioh_rarity_shader_spec.json").read_text(encoding="utf-8")
        )

    def test_validator_rejects_dangling_texture_inventory_reference(self):
        mutated = copy.deepcopy(self.spec)
        mutated["texture_inventory"].pop("tex_mask_qc_watermark")
        errors = validate_spec.semantic_errors(mutated)
        self.assertTrue(any("INVENTORY_REFERENCE" in error for error in errors), errors)

    def test_validator_rejects_rgba_mapping_on_r8_texture(self):
        mutated = copy.deepcopy(self.spec)
        rarity = next(
            item for item in mutated["rarities"]
            if item["rarity_id"] == "shatterfoil_rare"
        )
        texture = next(
            item for item in rarity["required_textures"]
            if item["texture_id"] == "tex_pattern_shatterfoil"
        )
        texture["format_recommendation"] = "R8"
        errors = validate_spec.semantic_errors(mutated)
        self.assertTrue(any("RGBA8" in error for error in errors), errors)

    def test_validator_rejects_active_tangent_dependency_for_isotropic_preset(self):
        mutated = copy.deepcopy(self.spec)
        rarity = next(
            item for item in mutated["rarities"]
            if item["rarity_id"] == "super_rare"
        )
        rarity["angular_response"]["primary_dependencies"].append("dot(V, T)")
        errors = validate_spec.semantic_errors(mutated)
        self.assertTrue(any("ISOTROPIC" in error and "dependency" in error for error in errors), errors)


if __name__ == "__main__":
    unittest.main()
