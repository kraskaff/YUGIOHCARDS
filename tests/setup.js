// tests/setup.js
// Mock WebGL context and browser APIs for Three.js in jsdom testing environment

if (typeof globalThis.PointerEvent === 'undefined' && typeof MouseEvent !== 'undefined') {
  globalThis.PointerEvent = class PointerEvent extends MouseEvent {
    constructor(type, eventInitDict = {}) {
      super(type, eventInitDict);
      this._clientX = eventInitDict.clientX || 0;
      this._clientY = eventInitDict.clientY || 0;
    }
    get clientX() { return this._clientX; }
    get clientY() { return this._clientY; }
  };
}

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = function (contextType) {
    if (contextType === 'webgl' || contextType === 'webgl2' || contextType === 'experimental-webgl') {
      const gl = {
        canvas: this,
        VERSION: 0x1F02,
        VENDOR: 0x1F00,
        RENDERER: 0x1F01,
        SHADING_LANGUAGE_VERSION: 0x8B8C,
        MAX_TEXTURE_SIZE: 0x8871,
        MAX_CUBE_MAP_TEXTURE_SIZE: 0x8869,
        MAX_VERTEX_ATTRIBS: 0x8869,
        MAX_VERTEX_UNIFORM_VECTORS: 0x8dfb,
        MAX_VARYING_VECTORS: 0x8dfc,
        MAX_COMBINED_TEXTURE_IMAGE_UNITS: 0x8b4d,
        MAX_VERTEX_TEXTURE_IMAGE_UNITS: 0x8b4c,
        MAX_TEXTURE_IMAGE_UNITS: 0x8872,
        MAX_FRAGMENT_UNIFORM_VECTORS: 0x8dfd,
        MAX_RENDERBUFFER_SIZE: 0x84e8,
        TEXTURE_2D: 0x0DE1,
        TEXTURE_3D: 0x806F,
        TEXTURE_2D_ARRAY: 0x8C1A,
        RGBA: 0x1908,
        UNSIGNED_BYTE: 0x1401,

        getContextAttributes: () => ({
          alpha: true,
          antialias: true,
          depth: true,
          stencil: true,
          premultipliedAlpha: true,
          preserveDrawingBuffer: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false
        }),
        isContextLost: () => false,

        getExtension: (name) => {
          if (name === 'WEBGL_depth_texture') return {};
          if (name === 'OES_texture_float') return {};
          if (name === 'OES_texture_half_float') return {};
          if (name === 'OES_element_index_uint') return {};
          if (name === 'ANGLE_instanced_arrays') return { drawArraysInstancedANGLE: () => {}, drawElementsInstancedANGLE: () => {} };
          return null;
        },
        getParameter: (p) => {
          if (p === 0x1F02) return 'WebGL 2.0 (Mock Context)';
          if (p === 0x1F00) return 'Mock Vendor';
          if (p === 0x1F01) return 'Mock Renderer';
          if (p === 0x8B8C) return 'WebGL GLSL ES 3.00';
          if (p === 0x8871) return 4096;
          if (p === 0x8869) return 4096;
          if (p === 0x8872 || p === 0x8b4d || p === 0x8b4c) return 16;
          if (p === 0x884f || p === 0x84e8) return 4096;
          if (p === 0x8dfb || p === 0x8dfc || p === 0x8dfd) return 1024;
          return 'WebGL 2.0';
        },
        getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
        createTexture: () => ({}),
        createShader: () => ({}),
        getShaderParameter: () => true,
        getShaderInfoLog: () => '',
        createProgram: () => ({}),
        getProgramParameter: () => true,
        getProgramInfoLog: () => '',
        createBuffer: () => ({}),
        getAttribLocation: () => 0,
        getUniformLocation: () => ({}),
        createRenderbuffer: () => ({}),
        createFramebuffer: () => ({}),
        checkFramebufferStatus: () => 0x8CD5
      };

      const dummyFn = () => {};
      return new Proxy(gl, {
        get(target, prop) {
          if (prop in target) {
            return target[prop];
          }
          return dummyFn;
        }
      });
    }
    return null;
  };
}
