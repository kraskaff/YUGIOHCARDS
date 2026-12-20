import * as THREE from 'three';
import { createHoloMaterial, getRarityShaderType } from './shaders/holoShaders.js';
import { createCardBackTexture } from './cardBackTexture.js';

/**
 * Creates a 3D Yu-Gi-Oh card slab mesh with custom holographic front shader material,
 * cardboard edge material, and dark card back material.
 *
 * @param {Object} cardData - Card object metadata (must contain rarity or rarity_name)
 * @param {THREE.Texture} texture - Loaded front card image texture
 * @returns {THREE.Mesh} 3D Box Mesh representing the card slab
 */
/**
 * Generates a 3D card slab geometry with authentic rounded corners and smooth beveled edges,
 * with separate material groups for Front (+Z), Sides, and Back (-Z).
 */
function createRoundedCardGeometry(width, height, thickness, radius = 0.14) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const w = width;
  const h = height;
  const r = radius;

  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const extrudeSettings = {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    curveSegments: 12
  };

  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.center();
  geom.computeVertexNormals();

  const indexAttr = geom.index;
  const posAttr = geom.attributes.position;
  const normalAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;

  // 1. Separate UVs for front (+Z) and back (-Z)
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);

    if (pz > thickness * 0.1) {
      // Front face (+Z)
      const u = (px + width / 2) / width;
      const v = (py + height / 2) / height;
      uvAttr.setXY(i, u, v);
    } else if (pz < -thickness * 0.1) {
      // Back face (-Z): inverted X to prevent mirroring when rotated 180deg
      const u = (width / 2 - px) / width;
      const v = (py + height / 2) / height;
      uvAttr.setXY(i, u, v);
    }
  }
  uvAttr.needsUpdate = true;

  // 2. Classify triangle face indices into Front (0), Side (1), Back (2)
  const count = indexAttr ? indexAttr.count : posAttr.count;
  const frontIndices = [];
  const sideIndices = [];
  const backIndices = [];

  const getVertexIndex = (idx) => indexAttr ? indexAttr.getX(idx) : idx;

  for (let i = 0; i < count; i += 3) {
    const i1 = getVertexIndex(i);
    const i2 = getVertexIndex(i + 1);
    const i3 = getVertexIndex(i + 2);
    const avgNormalZ = (normalAttr.getZ(i1) + normalAttr.getZ(i2) + normalAttr.getZ(i3)) / 3;

    if (avgNormalZ > 0.75) {
      frontIndices.push(i1, i2, i3);
    } else if (avgNormalZ < -0.75) {
      backIndices.push(i1, i2, i3);
    } else {
      sideIndices.push(i1, i2, i3);
    }
  }

  // Re-index geometry and assign material groups
  const newIndices = [...frontIndices, ...sideIndices, ...backIndices];
  geom.setIndex(newIndices);
  geom.clearGroups();

  let start = 0;
  if (frontIndices.length > 0) {
    geom.addGroup(start, frontIndices.length, 0); // Material 0: Front
    start += frontIndices.length;
  }
  if (sideIndices.length > 0) {
    geom.addGroup(start, sideIndices.length, 1); // Material 1: Side
    start += sideIndices.length;
  }
  if (backIndices.length > 0) {
    geom.addGroup(start, backIndices.length, 2); // Material 2: Back
    start += backIndices.length;
  }

  return geom;
}

/**
 * Creates a 3D Yu-Gi-Oh card slab mesh with custom holographic front shader material,
 * cardboard edge material, and dark card back material.
 *
 * @param {Object} cardData - Card object metadata (must contain rarity or rarity_name)
 * @param {THREE.Texture} texture - Loaded front card image texture
 * @returns {THREE.Mesh} 3D Box Mesh representing the card slab
 */
export function createCardMesh(cardData = {}, texture) {
  // Standard Yu-Gi-Oh card ratio: ~86mm height x 59mm width (aspect ratio 1.4576)
  const width = 3.5;
  const height = 3.5 * 1.4576;
  const thickness = 0.08;

  const geometry = createRoundedCardGeometry(width, height, thickness, 0.14);

  const setRarity = Array.isArray(cardData.card_sets) && cardData.card_sets[0] ? cardData.card_sets[0].set_rarity : '';
  const rawRarity = cardData.rarity || cardData.rarity_name || setRarity || 'Common';
  const rarityType = getRarityShaderType(rawRarity);

  const frontMaterial = createHoloMaterial(texture, rarityType);
  const sideMaterial = new THREE.MeshStandardMaterial({ color: 0xd4b886, roughness: 0.8 }); // Cardboard edge
  const { texture: backTexture, updateImage: updateBackImage } = createCardBackTexture();
  const backMaterial = new THREE.MeshStandardMaterial({ map: backTexture, roughness: 0.45, metalness: 0.1 }); // Classic Yu-Gi-Oh card back with logo

  const materials = [
    frontMaterial, // Material 0: Front face (+Z)
    sideMaterial,  // Material 1: Beveled sides
    backMaterial   // Material 2: Official Yu-Gi-Oh Card Back texture (-Z)
  ];

  const mesh = new THREE.Mesh(geometry, materials);
  mesh.userData = {
    cardData,
    rarityType,
    frontMaterial,
    updateBackImage
  };

  return mesh;
}
