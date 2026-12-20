import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Electron Configuration and Packaging', () => {
  const rootDir = process.cwd();

  it('should have package.json configured with main entry and electron dependency', () => {
    const pkgPath = path.join(rootDir, 'package.json');
    expect(fs.existsSync(pkgPath)).toBe(true);

    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    expect(pkg.main).toBe('electron/main.js');
    expect(pkg.devDependencies).toBeDefined();
    expect(pkg.devDependencies.electron).toBeDefined();
  });

  it('should have electron/main.js with required window size and title', () => {
    const mainPath = path.join(rootDir, 'electron/main.js');
    expect(fs.existsSync(mainPath)).toBe(true);

    const content = fs.readFileSync(mainPath, 'utf8');
    expect(content).toContain('1360');
    expect(content).toContain('900');
    expect(content).toContain('Yu-Gi-Oh! 3D Card Vault');
    expect(content).toContain('http://localhost:5173');
    expect(content).toContain('dist/index.html');
  });

  it('should have Windows launcher script Launch-YuGiOh-3D.bat in root', () => {
    const batPath = path.join(rootDir, 'Launch-YuGiOh-3D.bat');
    expect(fs.existsSync(batPath)).toBe(true);

    const content = fs.readFileSync(batPath, 'utf8');
    expect(content).toContain('electron');
  });

  it('should have vite.config.js configured with relative base path ./', () => {
    const viteConfigPath = path.join(rootDir, 'vite.config.js');
    expect(fs.existsSync(viteConfigPath)).toBe(true);

    const content = fs.readFileSync(viteConfigPath, 'utf8');
    expect(content).toContain("base: './'");
  });
});
