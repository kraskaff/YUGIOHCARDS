import * as THREE from 'three';

/**
 * Creates a procedural 2D Canvas texture representing a Yu-Gi-Oh card layout.
 * Draws card details and embeds artwork image (or fallback illustration) cleanly.
 * 
 * @param {Object} cardData 
 * @param {HTMLImageElement|null} loadedImage 
 * @returns {{ texture: THREE.CanvasTexture, updateImage: (img: HTMLImageElement) => void }}
 */
export function createCardCanvasTexture(cardData = {}, loadedImage = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 746; // Standard card aspect ratio
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  if (!ctx) {
    return { texture, updateImage: () => {} };
  }

  const name = cardData.name || 'Yu-Gi-Oh! Card';
  const type = (cardData.type || 'Normal Monster').toLowerCase();
  const desc = cardData.desc || '';
  const atk = cardData.atk !== undefined ? cardData.atk : '?';
  const def = cardData.def !== undefined ? cardData.def : '?';
  const level = cardData.level || cardData.rank || 0;
  const attribute = cardData.attribute || (type.includes('spell') ? 'SPELL' : type.includes('trap') ? 'TRAP' : 'DARK');

  // Frame colors
  let frameColor = '#cbb06d'; // Normal monster (yellow)
  let headerColor = '#ded09f';

  if (type.includes('spell')) {
    frameColor = '#1d7a75'; // Spell (teal)
    headerColor = '#2ba8a2';
  } else if (type.includes('trap')) {
    frameColor = '#bc1a52'; // Trap (magenta)
    headerColor = '#e62e70';
  } else if (type.includes('effect')) {
    frameColor = '#b85b24'; // Effect monster (orange/brown)
    headerColor = '#d97436';
  } else if (type.includes('synchro')) {
    frameColor = '#d6d6d6'; // Synchro (white)
    headerColor = '#f0f0f0';
  } else if (type.includes('fusion')) {
    frameColor = '#7b3e8c'; // Fusion (purple)
    headerColor = '#9b54b0';
  } else if (type.includes('ritual')) {
    frameColor = '#3b6cb8'; // Ritual (blue)
    headerColor = '#5089e0';
  }

  const artX = 60;
  const artY = 125;
  const artW = 392;
  const artH = 392;

  function renderCard(img = null) {
    // 1. Outer Border
    ctx.fillStyle = '#0f0e0c';
    ctx.fillRect(0, 0, 512, 746);

    // 2. Card Frame Body
    ctx.fillStyle = frameColor;
    ctx.fillRect(20, 20, 472, 706);

    // Inner border lines
    ctx.strokeStyle = '#2b2416';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 698);

    // 3. Card Title Box
    ctx.fillStyle = headerColor;
    ctx.fillRect(36, 36, 440, 54);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 440, 54);

    // Title Text
    ctx.fillStyle = '#111';
    ctx.font = 'bold 22px "Outfit", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.length > 22 ? name.substring(0, 20) + '...' : name, 46, 63);

    // Attribute Badge (Top Right)
    ctx.fillStyle = '#f5c542';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`[${attribute}]`, 410, 63);

    // 4. Level / Rank Stars
    if (level > 0 && !type.includes('spell') && !type.includes('trap')) {
      const starStr = '★ '.repeat(Math.min(level, 12));
      ctx.fillStyle = '#ff3300';
      ctx.font = '18px sans-serif';
      ctx.fillText(starStr, 40, 106);
    }

    // 5. Artwork Box Frame (Center)
    ctx.fillStyle = '#1a1d26';
    ctx.fillRect(artX, artY, artW, artH);

    if (img && img.complete && img.naturalWidth > 0) {
      // Draw loaded card artwork or full card scan inside art box
      ctx.drawImage(img, artX, artY, artW, artH);
    } else {
      // Artwork Placeholder Gradient & Emblem
      const grad = ctx.createLinearGradient(artX, artY, artX + artW, artY + artH);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.5, '#334155');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(artX + 4, artY + 4, artW - 8, artH - 8);

      ctx.fillStyle = 'rgba(245, 197, 66, 0.25)';
      ctx.beginPath();
      ctx.arc(artX + artW / 2, artY + artH / 2, 60, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5c542';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YU-GI-OH!', artX + artW / 2, artY + artH / 2 + 8);
      ctx.textAlign = 'left';
    }

    ctx.strokeStyle = '#d4b886';
    ctx.lineWidth = 5;
    ctx.strokeRect(artX, artY, artW, artH);

    // 6. Text Box (Bottom)
    const boxY = 530;
    const boxH = 180;
    ctx.fillStyle = '#f7eed3';
    ctx.fillRect(36, boxY, 440, boxH);
    ctx.strokeStyle = '#4a3b22';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, boxY, 440, boxH);

    // Type & Description
    ctx.fillStyle = '#111';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`[${cardData.race || 'Monster'} / ${cardData.type || 'Normal'}]`, 48, boxY + 25);

    ctx.font = '13px sans-serif';
    const descWords = desc.substring(0, 110) + (desc.length > 110 ? '...' : '');
    ctx.fillText(descWords, 48, boxY + 50, 416);

    // ATK / DEF (if Monster)
    if (!type.includes('spell') && !type.includes('trap')) {
      ctx.fillStyle = '#000';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`ATK/ ${atk}   DEF/ ${def}`, 290, boxY + boxH - 20);
    }
  }

  renderCard(loadedImage);
  texture.needsUpdate = true;

  return {
    texture,
    updateImage: (newImg) => {
      renderCard(newImg);
      texture.needsUpdate = true;
    }
  };
}
