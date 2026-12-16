import React, { useLayoutEffect, useRef } from "react";

export interface FisheyeCameraPose {
  scale: number;
  rotateX: number; // degrees: positive tilts top away from camera
  rotateY: number; // degrees: positive tilts right side away from camera
  rotateZ: number; // degrees: positive rotates clockwise visually
  panX: number; // normalized [-1..1]
  panY: number; // normalized [-1..1]
}

export interface FisheyeMoireCanvasProps {
  width: number;
  height: number;
  sourceCanvas: HTMLCanvasElement | null;
  sourceVersion: number;
  pose: FisheyeCameraPose;
  fisheyeK1: number;
  fisheyeK2: number;
  moireIntensity: number;
  scanlineDensity: number;
  vignetteStrength: number;
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform float u_scale;
uniform vec3 u_rot; // radians: x, y, z (intuitive visual signs)
uniform vec2 u_pan;
uniform float u_k1;
uniform float u_k2;
uniform float u_moire;
uniform float u_scanDensity;
uniform float u_vignette;

mat3 rotX(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1.0, 0.0, 0.0,  0.0, c, -s,  0.0, s, c);
}
mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, s,  0.0, 1.0, 0.0,  -s, 0.0, c);
}
mat3 rotZ(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, -s, 0.0,  s, c, 0.0,  0.0, 0.0, 1.0);
}

vec4 samplePhone(vec2 screenUv, mat3 R, float aspect, out vec2 outPhoneUv) {
  // Centered screen coordinates with Y pointing DOWN to match 2D canvas
  vec2 p = vec2((screenUv.x - 0.5) * aspect, (0.5 - screenUv.y)) * 2.0;

  // Convex fisheye / barrel distortion
  float r2 = dot(p, p);
  float dist = 1.0 + u_k1 * r2 + u_k2 * r2 * r2;
  vec2 pLens = p * dist;

  // 3D perspective ray-plane intersection
  float focal = 2.05;
  vec3 rayDir = normalize(vec3(pLens.x, pLens.y, focal));
  vec3 rayOrigin = vec3(0.0, 0.0, -focal / max(0.2, u_scale));

  vec3 planeCenter = vec3(u_pan.x * aspect * 2.0, u_pan.y * 2.0, 0.0);
  vec3 normal = R * vec3(0.0, 0.0, 1.0);
  vec3 uAxis = R * vec3(1.0, 0.0, 0.0);
  vec3 vAxis = R * vec3(0.0, 1.0, 0.0);

  float denom = dot(rayDir, normal);
  if (abs(denom) < 0.0001) {
    outPhoneUv = vec2(-1.0);
    return vec4(0.0, 0.0, 0.0, 1.0);
  }
  float t = dot(planeCenter - rayOrigin, normal) / denom;
  if (t <= 0.0) {
    outPhoneUv = vec2(-1.0);
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  vec3 hit = rayOrigin + rayDir * t - planeCenter;
  float lx = dot(hit, uAxis);
  float ly = dot(hit, vAxis);

  // Map local plane coordinates into the 1400x1428 bleed-padded source texture
  // (1400 / 1080 = 1.2963 bleed ratio)
  float bleed = 1.2963;
  vec2 phoneUv = vec2(lx / (2.0 * aspect * bleed) + 0.5, ly / (2.0 * bleed) + 0.5);
  outPhoneUv = phoneUv;

  if (phoneUv.x < 0.0 || phoneUv.x > 1.0 || phoneUv.y < 0.0 || phoneUv.y > 1.0) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  return texture2D(u_tex, phoneUv);
}

void main() {
  float aspect = u_res.x / u_res.y;
  // Positive rotateY pushes right side away (left closer/larger); negative Z rotates clockwise visually
  mat3 R = rotZ(-u_rot.z) * rotY(u_rot.y) * rotX(u_rot.x);

  // 2x2 rotated-grid supersampling for razor-sharp CJK typography under barrel warp
  vec2 px = 1.0 / u_res;
  vec2 puv0, puv1, puv2, puv3;
  vec4 c0 = samplePhone(v_uv + vec2(-0.28, -0.22) * px, R, aspect, puv0);
  vec4 c1 = samplePhone(v_uv + vec2( 0.28, -0.22) * px, R, aspect, puv1);
  vec4 c2 = samplePhone(v_uv + vec2(-0.22,  0.28) * px, R, aspect, puv2);
  vec4 c3 = samplePhone(v_uv + vec2( 0.22,  0.28) * px, R, aspect, puv3);
  vec3 color = (c0.rgb + c1.rgb + c2.rgb + c3.rgb) * 0.25;
  vec2 phoneUv = (puv0 + puv1 + puv2 + puv3) * 0.25;

  // Screen-filming Moiré interference + fine OLED horizontal scanlines
  float screenY = 1.0 - v_uv.y;
  float finePhase = screenY * u_scanDensity * 6.2831853 + sin(v_uv.x * 6.5 + 0.3) * 0.85;
  float fineScan = 0.5 + 0.5 * cos(finePhase);

  // Beat interference between perspective-tilted phone pixel rows and camera sensor scan rows
  float phoneRows = phoneUv.y * (u_scanDensity * 1.18);
  float sensorRows = screenY * (u_scanDensity * 0.94);
  float beatPrimary = 0.5 + 0.5 * cos((phoneRows - sensorRows) * 6.2831853 + sin(phoneUv.x * 5.8) * 1.45);

  // Subtle radial interference bands across high-luminance elements (avatar, bubble, highlight)
  float radial = length((v_uv - 0.5) * vec2(aspect, 1.0));
  float beatRadial = 0.5 + 0.5 * cos(radial * 88.0 - phoneUv.y * 46.0);

  // Subtle horizontal subpixel weave
  float subCol = 0.5 + 0.5 * cos(phoneUv.x * u_scanDensity * 2.3 * 6.2831853);

  float moireDarken =
    0.46 * (1.0 - fineScan) +
    0.34 * (1.0 - beatPrimary) +
    0.14 * (1.0 - beatRadial) +
    0.06 * (1.0 - subCol);

  color *= (1.0 - u_moire * moireDarken);

  // Elliptical optical lens vignette
  vec2 vigCoord = (v_uv - vec2(0.50, 0.50)) * vec2(1.16, 1.08);
  float vigDist = length(vigCoord);
  float vigMask = 1.0 - u_vignette * smoothstep(0.30, 0.92, vigDist);
  color *= clamp(vigMask, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

interface GlResources {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  texture: WebGLTexture;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

function initWebGL(canvas: HTMLCanvasElement): GlResources | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  });
  if (!gl) return null;

  const compile = (type: number, src: string): WebGLShader | null => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null;
  }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const posLoc = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const uniformNames = [
    "u_tex",
    "u_res",
    "u_scale",
    "u_rot",
    "u_pan",
    "u_k1",
    "u_k2",
    "u_moire",
    "u_scanDensity",
    "u_vignette",
  ];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  return { gl, program, texture, uniforms };
}

/**
 * Deterministic CPU fallback in case WebGL is unavailable in an environment.
 */
function renderSoftwareFallback(
  outCanvas: HTMLCanvasElement,
  srcCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  scale: number,
  rotateX: number,
  rotateY: number,
  rotateZ: number,
  panX: number,
  panY: number,
  fisheyeK1: number,
  fisheyeK2: number,
  moireIntensity: number,
  scanlineDensity: number,
  vignetteStrength: number
) {
  const ctx = outCanvas.getContext("2d");
  const srcCtx = srcCanvas.getContext("2d");
  if (!ctx || !srcCtx) return;

  const srcW = srcCanvas.width;
  const srcH = srcCanvas.height;
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;
  const outImg = ctx.createImageData(width, height);
  const dst = outImg.data;

  const aspect = width / height;
  const rx = (rotateX * Math.PI) / 180;
  const ry = (rotateY * Math.PI) / 180;
  const rz = (-rotateZ * Math.PI) / 180;

  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  // R = Rz(-rotZ) * Ry(rotY) * Rx(rotX)
  const r00 = cz * cy, r01 = cz * sy * sx - sz * cx, r02 = cz * sy * cx + sz * sx;
  const r10 = sz * cy, r11 = sz * sy * sx + cz * cx, r12 = sz * sy * cx - cz * sx;
  const r20 = -sy,     r21 = cy * sx,                r22 = cy * cx;

  const focal = 2.05;
  const bleed = 1.2963;
  const oz = -focal / Math.max(0.2, scale);
  const pcx = panX * aspect * 2.0;
  const pcy = panY * 2.0;
  const TWO_PI = Math.PI * 2;

  for (let y = 0; y < height; y++) {
    const syNorm = (y + 0.5) / height;
    const py = (syNorm - 0.5) * 2.0;
    for (let x = 0; x < width; x++) {
      const sxNorm = (x + 0.5) / width;
      const px = (sxNorm - 0.5) * aspect * 2.0;

      const r2 = px * px + py * py;
      const dist = 1.0 + fisheyeK1 * r2 + fisheyeK2 * r2 * r2;
      const lxRay = px * dist;
      const lyRay = py * dist;
      const invLen = 1 / Math.hypot(lxRay, lyRay, focal);
      const dx = lxRay * invLen;
      const dy = lyRay * invLen;
      const dz = focal * invLen;

      const denom = dx * r02 + dy * r12 + dz * r22;
      let r = 0, g = 0, b = 0;
      let puvX = 0, puvY = 0;

      if (Math.abs(denom) > 1e-4) {
        const t = (pcx * r02 + pcy * r12 - oz * r22) / denom;
        if (t > 0) {
          const hx = dx * t - pcx;
          const hy = dy * t - pcy;
          const hz = oz + dz * t;
          const locX = hx * r00 + hy * r10 + hz * r20;
          const locY = hx * r01 + hy * r11 + hz * r21;
          puvX = locX / (2.0 * aspect * bleed) + 0.5;
          puvY = locY / (2.0 * bleed) + 0.5;

          if (puvX >= 0 && puvX <= 1 && puvY >= 0 && puvY <= 1) {
            const fx = puvX * (srcW - 1);
            const fy = puvY * (srcH - 1);
            const x0 = Math.floor(fx);
            const y0 = Math.floor(fy);
            const x1 = Math.min(srcW - 1, x0 + 1);
            const y1 = Math.min(srcH - 1, y0 + 1);
            const tx = fx - x0;
            const ty = fy - y0;
            const i00 = (y0 * srcW + x0) * 4;
            const i10 = (y0 * srcW + x1) * 4;
            const i01 = (y1 * srcW + x0) * 4;
            const i11 = (y1 * srcW + x1) * 4;
            const w00 = (1 - tx) * (1 - ty);
            const w10 = tx * (1 - ty);
            const w01 = (1 - tx) * ty;
            const w11 = tx * ty;
            r = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
            g = srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11;
            b = srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11;
          }
        }
      }

      const fineScan =
        0.5 + 0.5 * Math.cos(syNorm * scanlineDensity * TWO_PI + Math.sin(sxNorm * 6.5 + 0.3) * 0.85);
      const beatPrimary =
        0.5 +
        0.5 *
          Math.cos(
            (puvY * scanlineDensity * 1.18 - syNorm * scanlineDensity * 0.94) * TWO_PI +
              Math.sin(puvX * 5.8) * 1.45
          );
      const radial = Math.hypot((sxNorm - 0.5) * aspect, syNorm - 0.5);
      const beatRadial = 0.5 + 0.5 * Math.cos(radial * 88.0 - puvY * 46.0);
      const moireDarken =
        0.48 * (1 - fineScan) + 0.36 * (1 - beatPrimary) + 0.16 * (1 - beatRadial);

      const vx = (sxNorm - 0.5) * 1.16;
      const vy = (syNorm - 0.5) * 1.08;
      const vd = Math.hypot(vx, vy);
      const vt = Math.max(0, Math.min(1, (vd - 0.3) / (0.92 - 0.3)));
      const smooth = vt * vt * (3 - 2 * vt);
      const vigMask = Math.max(0, Math.min(1, 1 - vignetteStrength * smooth));
      const gain = (1 - moireIntensity * moireDarken) * vigMask;

      const outIdx = (y * width + x) * 4;
      dst[outIdx] = Math.round(r * gain);
      dst[outIdx + 1] = Math.round(g * gain);
      dst[outIdx + 2] = Math.round(b * gain);
      dst[outIdx + 3] = 255;
    }
  }
  ctx.putImageData(outImg, 0, 0);
}

export const FisheyeMoireCanvas: React.FC<FisheyeMoireCanvasProps> = ({
  width,
  height,
  sourceCanvas,
  sourceVersion,
  pose,
  fisheyeK1,
  fisheyeK2,
  moireIntensity,
  scanlineDensity,
  vignetteStrength,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<GlResources | null>(null);
  const glAttemptedRef = useRef(false);

  const { scale, rotateX, rotateY, rotateZ, panX, panY } = pose;

  useLayoutEffect(() => {
    const outCanvas = canvasRef.current;
    if (!outCanvas || !sourceCanvas) return;

    if (!glAttemptedRef.current) {
      glAttemptedRef.current = true;
      glRef.current = initWebGL(outCanvas);
    }

    const resources = glRef.current;
    if (!resources) {
      renderSoftwareFallback(
        outCanvas,
        sourceCanvas,
        width,
        height,
        scale,
        rotateX,
        rotateY,
        rotateZ,
        panX,
        panY,
        fisheyeK1,
        fisheyeK2,
        moireIntensity,
        scanlineDensity,
        vignetteStrength
      );
      return;
    }

    const { gl, program, texture, uniforms } = resources;
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

    const deg2rad = Math.PI / 180;
    gl.uniform1i(uniforms.u_tex, 0);
    gl.uniform2f(uniforms.u_res, width, height);
    gl.uniform1f(uniforms.u_scale, scale);
    gl.uniform3f(
      uniforms.u_rot,
      rotateX * deg2rad,
      rotateY * deg2rad,
      rotateZ * deg2rad
    );
    gl.uniform2f(uniforms.u_pan, panX, panY);
    gl.uniform1f(uniforms.u_k1, fisheyeK1);
    gl.uniform1f(uniforms.u_k2, fisheyeK2);
    gl.uniform1f(uniforms.u_moire, moireIntensity);
    gl.uniform1f(uniforms.u_scanDensity, scanlineDensity);
    gl.uniform1f(uniforms.u_vignette, vignetteStrength);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [
    width,
    height,
    sourceCanvas,
    sourceVersion,
    scale,
    rotateX,
    rotateY,
    rotateZ,
    panX,
    panY,
    fisheyeK1,
    fisheyeK2,
    moireIntensity,
    scanlineDensity,
    vignetteStrength,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        width,
        height,
        display: "block",
      }}
    />
  );
};
