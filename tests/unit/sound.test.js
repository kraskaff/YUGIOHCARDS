import { describe, it, expect } from 'vitest';
import { SoundManager, soundManager } from '../../src/audio/soundManager.js';

describe('SoundManager Web Audio API Engine', () => {
  it('should initialize with default volume and unmuted state', () => {
    const sm = new SoundManager();
    expect(sm.muted).toBe(false);
    expect(sm.volume).toBe(0.25);
  });

  it('should toggle mute state cleanly', () => {
    const sm = new SoundManager();
    expect(sm.toggleMute()).toBe(true);
    expect(sm.muted).toBe(true);
    expect(sm.toggleMute()).toBe(false);
    expect(sm.muted).toBe(false);
  });

  it('should execute playCardFlip, playFoilShimmer, playUIClick without throwing errors in headless environment', () => {
    expect(() => {
      soundManager.playCardFlip();
      soundManager.playFoilShimmer();
      soundManager.playUIClick();
    }).not.toThrow();
  });
});
