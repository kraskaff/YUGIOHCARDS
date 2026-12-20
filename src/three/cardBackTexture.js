import * as THREE from 'three';

/**
 * Creates a 2D Canvas texture replicating the authentic official Yu-Gi-Oh card back design with logo.
 * @param {HTMLImageElement|null} loadedImg - Optional loaded official card back image
 * @returns {{ texture: THREE.CanvasTexture, updateImage: (img: HTMLImageElement) => void }}
 */
export function createCardBackTexture(loadedImg = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 746;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  if (!ctx) return { texture, updateImage: () => {} };

  const w = 512;
  const h = 746;

  function renderBack(img = null) {
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, 0, 0, w, h);
      return;
    }

    // 1. Outer Dark Border
    ctx.fillStyle = '#0f0a06';
    ctx.fillRect(0, 0, w, h);

    // 2. Main Card Back Frame Body
    ctx.fillStyle = '#26160b';
    ctx.fillRect(14, 14, w - 28, h - 28);

    // Double Inner Orange / Amber Frame Lines (authentic Konami card back style)
    ctx.strokeStyle = '#b86628';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.strokeStyle = '#6e3914';
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // 3. Central Swirling Cosmic Vortex Background
    const swirlX = w / 2;
    const swirlY = h / 2 + 10;
    const bgGrad = ctx.createRadialGradient(swirlX, swirlY, 20, swirlX, swirlY, 290);
    bgGrad.addColorStop(0, '#8c481f');
    bgGrad.addColorStop(0.35, '#542911');
    bgGrad.addColorStop(0.75, '#291409');
    bgGrad.addColorStop(1, '#140a04');

    ctx.fillStyle = bgGrad;
    ctx.fillRect(30, 30, w - 60, h - 60);

    // Swirl Spiral Arms
    ctx.save();
    ctx.translate(swirlX, swirlY);
    ctx.rotate(-Math.PI / 8);
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(230, 138, 46, 0.14)' : 'rgba(245, 197, 66, 0.08)';
      ctx.lineWidth = 4 + (i % 3);
      const rX = 40 + i * 14;
      const rY = 60 + i * 20;
      ctx.ellipse(0, 0, rX, rY, (i * Math.PI) / 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Iconic Spiky Yu-Gi-Oh! Logo Banner
    ctx.save();
    ctx.translate(w / 2, h / 2 - 25);

    // Dark Shadow Box behind logo
    ctx.fillStyle = 'rgba(10, 5, 2, 0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 160, 65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e68a2e';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Spiky Yellow/Gold YU-GI-OH! Text
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Yu-Gi-Oh! Spiky Main Text
    ctx.font = '900 42px "Outfit", sans-serif';
    const logoGrad = ctx.createLinearGradient(-120, -25, 120, 25);
    logoGrad.addColorStop(0, '#fff5c0');
    logoGrad.addColorStop(0.25, '#f5c542');
    logoGrad.addColorStop(0.6, '#eab308');
    logoGrad.addColorStop(1, '#d97706');

    // Red Stroke Outline around Logo
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 7;
    ctx.strokeText('Yu-Gi-Oh!', 0, -8);

    ctx.fillStyle = logoGrad;
    ctx.fillText('Yu-Gi-Oh!', 0, -8);

    // Subtext: "TRADING CARD GAME"
    ctx.shadowBlur = 4;
    ctx.font = '800 13px "Outfit", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.strokeText('TRADING CARD GAME', 0, 24);
    ctx.fillText('TRADING CARD GAME', 0, 24);

    ctx.restore();
  }

  renderBack(loadedImg);
  texture.needsUpdate = true;

  return {
    texture,
    updateImage: (newImg) => {
      renderBack(newImg);
      texture.needsUpdate = true;
    }
  };
}
