import * as THREE from 'three';

const blobCache = new Map();

/**
 * Safely fetches a remote image URL and converts it into a WebGL-compatible Blob URL.
 * Bypasses browser cross-origin WebGL texture taint restrictions.
 * 
 * @param {string} imageUrl 
 * @returns {Promise<string>} Blob URL or original URL
 */
export async function getSafeImageBlobUrl(imageUrl) {
  if (!imageUrl) return '';
  if (blobCache.has(imageUrl)) {
    return blobCache.get(imageUrl);
  }

  // Proxies to bypass missing Access-Control-Allow-Origin headers on remote CDNs
  const proxies = [
    (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    (url) => `https://proxy.cors.sh/${url}`
  ];

  // Try direct fetch first
  try {
    const res = await fetch(imageUrl);
    if (res.ok) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      blobCache.set(imageUrl, blobUrl);
      return blobUrl;
    }
  } catch (err) {
    // Direct fetch blocked by CORS mode in browser
  }

  // Try CORS proxies sequentially
  for (const proxyFn of proxies) {
    try {
      const proxyUrl = proxyFn(imageUrl);
      const res = await fetch(proxyUrl);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        blobCache.set(imageUrl, blobUrl);
        return blobUrl;
      }
    } catch (e) {
      // Continue to next proxy
    }
  }

  return imageUrl;
}

/**
 * Loads a THREE.Texture safely for WebGL rendering
 * @param {THREE.TextureLoader} loader 
 * @param {string} imageUrl 
 * @returns {Promise<THREE.Texture>}
 */
export async function loadCardTexture(loader, imageUrl) {
  const safeUrl = await getSafeImageBlobUrl(imageUrl);
  return new Promise((resolve, reject) => {
    loader.load(
      safeUrl,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => {
        reject(err);
      }
    );
  });
}
