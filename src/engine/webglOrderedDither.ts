import { DitherAlgorithmId, PipelineConfig } from '../types/media';
import { paletteToFlatRgb } from './palettes';

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  // Flip Y so canvas upload matches top-left pixel coordinates cleanly
  v_texCoord = vec2((a_position.x + 1.0) * 0.5, 1.0 - (a_position.y + 1.0) * 0.5);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_image;
uniform sampler2D u_weightMap;
uniform vec2 u_resolution;
uniform int u_algorithm; // 0=none, 1=bayer2, 2=bayer4, 3=bayer8, 4=halftone, 5=scanlineH, 6=scanlineV
uniform float u_brightness; // -1..1
uniform float u_contrast;   // contrast factor
uniform float u_threshold;  // -0.5..0.5
uniform float u_strength;   // 0..1.5
uniform int u_grayscale;
uniform int u_applyPalette;
uniform int u_paletteSize;
uniform vec3 u_palette[32];

uniform int u_hasWeightMap;
uniform int u_weightMode; // 0=threshold, 1=scale-bias
uniform float u_weightStrength;
uniform int u_weightInvert;

in vec2 v_texCoord;
out vec4 outColor;

float bayer2(ivec2 p) {
  int x = p.x & 1;
  int y = p.y & 1;
  int idx = x + y * 2;
  if (idx == 0) return 0.0 / 4.0;
  if (idx == 1) return 2.0 / 4.0;
  if (idx == 2) return 3.0 / 4.0;
  return 1.0 / 4.0;
}

float bayer4(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return m[y * 4 + x] / 16.0;
}

float bayer8(ivec2 p) {
  ivec2 hi = (p >> 2) & 1;
  ivec2 mid = (p >> 1) & 1;
  ivec2 lo = p & 1;
  float b2_0 = bayer2(lo);
  float b2_1 = bayer2(mid);
  float b2_2 = bayer2(hi);
  return (b2_0 * 16.0 + b2_1 * 4.0 + b2_2) / 16.0;
}

float halftoneDot(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  const float h[16] = float[16](
    12.0,  5.0,  6.0, 13.0,
     4.0,  0.0,  1.0,  7.0,
    11.0,  3.0,  2.0,  8.0,
    15.0, 10.0,  9.0, 14.0
  );
  return h[y * 4 + x] / 16.0;
}

float scanlineH(ivec2 p) {
  int y = p.y & 3;
  if (y == 0) return 0.125;
  if (y == 1) return 0.625;
  if (y == 2) return 0.875;
  return 0.375;
}

float scanlineV(ivec2 p) {
  int x = p.x & 3;
  if (x == 0) return 0.125;
  if (x == 1) return 0.625;
  if (x == 2) return 0.875;
  return 0.375;
}

vec3 findNearestPaletteColor(vec3 c) {
  float bestDist = 1e9;
  vec3 bestCol = u_palette[0];
  for (int i = 0; i < 32; i++) {
    if (i >= u_paletteSize) break;
    vec3 diff = c - u_palette[i];
    float dist = diff.r * diff.r * 0.299 + diff.g * diff.g * 0.587 + diff.b * diff.b * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      bestCol = u_palette[i];
    }
  }
  return bestCol;
}

void main() {
  vec4 texel = texture(u_image, v_texCoord);
  if (texel.a < (8.0 / 255.0)) {
    outColor = vec4(0.0);
    return;
  }
  vec3 rgb = texel.rgb;

  float effStrength = u_strength;
  float weightThreshBias = 0.0;
  if (u_hasWeightMap == 1) {
    vec3 wTex = texture(u_weightMap, v_texCoord).rgb;
    float wVal = dot(wTex, vec3(0.299, 0.587, 0.114));
    if (u_weightInvert == 1) wVal = 1.0 - wVal;
    float wSigned = (wVal - 0.5) * 2.0;
    if (u_weightMode == 0) {
      weightThreshBias = wSigned * 0.28 * u_weightStrength;
    } else {
      effStrength = clamp(u_strength * (1.0 + wSigned * 0.85 * u_weightStrength), 0.05, 2.0);
    }
  }

  rgb += vec3(u_brightness);
  rgb = (rgb - 0.5) * u_contrast + 0.5;
  rgb += vec3(u_threshold + weightThreshBias);

  if (u_grayscale == 1) {
    float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
    rgb = vec3(luma);
  }

  rgb = clamp(rgb, 0.0, 1.0);

  if (u_algorithm == 0) {
    if (u_applyPalette == 1) {
      rgb = findNearestPaletteColor(rgb);
    }
    outColor = vec4(rgb, texel.a);
    return;
  }

  ivec2 px = ivec2(int(floor(gl_FragCoord.x)), max(0, int(u_resolution.y) - 1 - int(floor(gl_FragCoord.y))));
  float matrixVal = 0.5;
  if (u_algorithm == 1) matrixVal = bayer2(px);
  else if (u_algorithm == 2) matrixVal = bayer4(px);
  else if (u_algorithm == 3) matrixVal = bayer8(px);
  else if (u_algorithm == 4) matrixVal = halftoneDot(px);
  else if (u_algorithm == 5) matrixVal = scanlineH(px);
  else if (u_algorithm == 6) matrixVal = scanlineV(px);

  float spread = (matrixVal - 0.46875) * (0.45 * effStrength);
  vec3 dithered = clamp(rgb + vec3(spread), 0.0, 1.0);

  if (u_applyPalette == 1) {
    dithered = findNearestPaletteColor(dithered);
  } else {
    dithered = floor(dithered * 3.0 + 0.5) / 3.0;
  }

  outColor = vec4(dithered, texel.a);
}
`;

function algorithmToInt(id: DitherAlgorithmId): number {
  switch (id) {
    case 'bayer-2x2':
      return 1;
    case 'bayer-4x4':
      return 2;
    case 'bayer-8x8':
      return 3;
    case 'halftone':
      return 4;
    case 'scanline-h':
      return 5;
    case 'scanline-v':
      return 6;
    default:
      return 0;
  }
}

/**
 * GPU WebGL2 Ordered Dithering renderer with optional Weight/Depth Map modulation.
 */
export class WebGLOrderedDither {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private weightTexture: WebGLTexture | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private initialized = false;
  private supported = true;
  private contextLost = false;

  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private paletteVec = new Float32Array(32 * 3);
  private lastPaletteKey = '';
  private lastPaletteCount = 0;

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.initialized = false;
    this.program = null;
    this.texture = null;
    this.weightTexture = null;
    this.vao = null;
    this.vbo = null;
    this.uniforms = {};
    this.lastPaletteKey = '';
  };

  private init(): boolean {
    if (this.contextLost) return false;
    if (this.initialized) {
      if (this.gl && this.gl.isContextLost()) {
        this.contextLost = true;
        return false;
      }
      return this.supported;
    }
    this.initialized = true;

    const canvas = this.canvas ?? document.createElement('canvas');
    if (!this.canvas) {
      canvas.width = 1;
      canvas.height = 1;
      canvas.addEventListener('webglcontextlost', this.handleContextLost);
      canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    }
    const gl = canvas.getContext('webgl2', {
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      antialias: false,
    });

    if (!gl || gl.isContextLost()) {
      this.supported = false;
      return false;
    }

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      this.supported = false;
      return false;
    }

    const program = gl.createProgram();
    if (!program) {
      this.supported = false;
      return false;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      this.supported = false;
      return false;
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const weightTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, weightTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([128, 128, 128, 255])
    );

    this.canvas = canvas;
    this.gl = gl;
    this.program = program;
    this.texture = texture;
    this.weightTexture = weightTexture;
    this.vao = vao;
    this.vbo = vbo;

    const names = [
      'u_image',
      'u_weightMap',
      'u_resolution',
      'u_algorithm',
      'u_brightness',
      'u_contrast',
      'u_threshold',
      'u_strength',
      'u_grayscale',
      'u_applyPalette',
      'u_paletteSize',
      'u_palette',
      'u_hasWeightMap',
      'u_weightMode',
      'u_weightStrength',
      'u_weightInvert',
    ];
    for (const name of names) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    return true;
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    src: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  public isAvailable(): boolean {
    return this.init();
  }

  public render(
    source: TexImageSource,
    width: number,
    height: number,
    config: PipelineConfig,
    weightSource?: TexImageSource | null
  ): HTMLCanvasElement | null {
    if (
      !this.init() ||
      !this.gl ||
      !this.canvas ||
      !this.program ||
      !this.texture ||
      !this.weightTexture
    ) {
      return null;
    }

    const gl = this.gl;
    if (gl.isContextLost() || this.contextLost) {
      this.contextLost = true;
      return null;
    }
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    const hasWeight = Boolean(config.weightMap?.enabled && weightSource);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.weightTexture);
    if (hasWeight && weightSource) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, weightSource);
    }

    gl.uniform1i(this.uniforms.u_image, 0);
    gl.uniform1i(this.uniforms.u_weightMap, 1);
    gl.uniform2f(this.uniforms.u_resolution, width, height);
    gl.uniform1i(this.uniforms.u_algorithm, algorithmToInt(config.ditherAlgorithm));
    gl.uniform1f(this.uniforms.u_brightness, (config.brightness / 50) * 0.25);

    const contrastVal = (config.contrast / 50) * 100;
    const contrastFactor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));
    gl.uniform1f(this.uniforms.u_contrast, contrastFactor);
    gl.uniform1f(this.uniforms.u_threshold, (config.threshold / 64) * 0.25);
    gl.uniform1f(this.uniforms.u_strength, config.ditherStrength);
    gl.uniform1i(this.uniforms.u_grayscale, config.grayscale ? 1 : 0);

    gl.uniform1i(this.uniforms.u_hasWeightMap, hasWeight ? 1 : 0);
    gl.uniform1i(
      this.uniforms.u_weightMode,
      config.weightMap?.mode === 'scale-bias' ? 1 : 0
    );
    gl.uniform1f(this.uniforms.u_weightStrength, config.weightMap?.strength ?? 0.6);
    gl.uniform1i(this.uniforms.u_weightInvert, config.weightMap?.invert ? 1 : 0);

    const applyPalette = config.paletteId !== 'none' && config.paletteColors.length > 0;
    gl.uniform1i(this.uniforms.u_applyPalette, applyPalette ? 1 : 0);

    const paletteKey = config.paletteColors.join('|');
    if (paletteKey !== this.lastPaletteKey) {
      this.lastPaletteKey = paletteKey;
      const flatRgb = paletteToFlatRgb(config.paletteColors);
      const count = Math.min(32, Math.floor(flatRgb.length / 3));
      this.lastPaletteCount = count;
      this.paletteVec.fill(0);
      for (let i = 0; i < count * 3; i++) {
        this.paletteVec[i] = flatRgb[i] / 255;
      }
    }
    gl.uniform1i(this.uniforms.u_paletteSize, this.lastPaletteCount);
    gl.uniform3fv(this.uniforms.u_palette, this.paletteVec);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    return this.canvas;
  }

  public releaseBuffers(): void {
    if (this.canvas) {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
  }

  public dispose(): void {
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.weightTexture) this.gl.deleteTexture(this.weightTexture);
      if (this.vbo) this.gl.deleteBuffer(this.vbo);
      if (this.vao) this.gl.deleteVertexArray(this.vao);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
    this.gl = null;
    this.canvas = null;
    this.program = null;
    this.texture = null;
    this.weightTexture = null;
    this.vao = null;
    this.vbo = null;
    this.uniforms = {};
    this.lastPaletteKey = '';
    this.lastPaletteCount = 0;
    this.initialized = false;
    this.supported = true;
    this.contextLost = false;
  }
}

export function applyCpuOrderedDither(
  imageData: ImageData,
  config: PipelineConfig,
  weightLuma?: Uint8Array | null
): void {
  const { width, height, data } = imageData;
  const alg = algorithmToInt(config.ditherAlgorithm);
  const brightOffset = (config.brightness / 50) * 64;
  const thresholdOffset = (config.threshold / 64) * 64;
  const contrastVal = (config.contrast / 50) * 100;
  const contrastFactor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));
  const applyPalette = config.paletteId !== 'none' && config.paletteColors.length > 0;
  const pal = applyPalette ? paletteToFlatRgb(config.paletteColors) : null;
  const palLen = pal ? pal.length / 3 : 0;

  const hasWeight = Boolean(config.weightMap?.enabled && weightLuma && weightLuma.length >= width * height);
  const weightMode = config.weightMap?.mode ?? 'threshold';
  const weightStrength = config.weightMap?.strength ?? 0.6;
  const weightInvert = Boolean(config.weightMap?.invert);

  const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const halftone = [12, 5, 6, 13, 4, 0, 1, 7, 11, 3, 2, 8, 15, 10, 9, 14];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pPos = y * width + x;
      const idx = pPos * 4;
      if (data[idx + 3] < 8) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      let localThreshBias = 0;
      let localStrength = config.ditherStrength;
      if (hasWeight && weightLuma) {
        let w = weightLuma[pPos] / 255;
        if (weightInvert) w = 1 - w;
        const wSigned = (w - 0.5) * 2;
        if (weightMode === 'threshold') {
          localThreshBias = wSigned * 72 * weightStrength;
        } else {
          localStrength = Math.max(0.05, Math.min(2, localStrength * (1 + wSigned * 0.85 * weightStrength)));
        }
      }

      let r = data[idx] + brightOffset;
      let g = data[idx + 1] + brightOffset;
      let b = data[idx + 2] + brightOffset;

      r = contrastFactor * (r - 128) + 128 + thresholdOffset + localThreshBias;
      g = contrastFactor * (g - 128) + 128 + thresholdOffset + localThreshBias;
      b = contrastFactor * (b - 128) + 128 + thresholdOffset + localThreshBias;

      if (config.grayscale) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = l;
        g = l;
        b = l;
      }

      if (alg > 0) {
        const px = x;
        const py = y;
        let mVal = 0.5;
        if (alg === 1) {
          mVal = [0, 2, 3, 1][(py & 1) * 2 + (px & 1)] / 4;
        } else if (alg === 2) {
          mVal = bayer4[(py & 3) * 4 + (px & 3)] / 16;
        } else if (alg === 3) {
          const b2 = [0, 2, 3, 1];
          const lo = b2[(py & 1) * 2 + (px & 1)] / 4;
          const mid = b2[((py >> 1) & 1) * 2 + ((px >> 1) & 1)] / 4;
          const hi = b2[((py >> 2) & 1) * 2 + ((px >> 2) & 1)] / 4;
          mVal = (lo * 16 + mid * 4 + hi) / 16;
        } else if (alg === 4) {
          mVal = halftone[(py & 3) * 4 + (px & 3)] / 16;
        } else if (alg === 5) {
          mVal = [0.125, 0.625, 0.875, 0.375][py & 3];
        } else {
          mVal = [0.125, 0.625, 0.875, 0.375][px & 3];
        }
        const spread = (mVal - 0.46875) * (115 * localStrength);
        r += spread;
        g += spread;
        b += spread;
      }

      r = r < 0 ? 0 : r > 255 ? 255 : r;
      g = g < 0 ? 0 : g > 255 ? 255 : g;
      b = b < 0 ? 0 : b > 255 ? 255 : b;

      if (pal && palLen > 0) {
        let bestDist = 1e12;
        let br = r,
          bg = g,
          bb = b;
        for (let p = 0; p < palLen; p++) {
          const pr = pal[p * 3];
          const pg = pal[p * 3 + 1];
          const pb = pal[p * 3 + 2];
          const dr = r - pr;
          const dg = g - pg;
          const db = b - pb;
          const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
          if (dist < bestDist) {
            bestDist = dist;
            br = pr;
            bg = pg;
            bb = pb;
          }
        }
        r = br;
        g = bg;
        b = bb;
      } else if (alg > 0) {
        r = Math.round(Math.round((r / 255) * 3) * (255 / 3));
        g = Math.round(Math.round((g / 255) * 3) * (255 / 3));
        b = Math.round(Math.round((b / 255) * 3) * (255 / 3));
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
    }
  }
}
