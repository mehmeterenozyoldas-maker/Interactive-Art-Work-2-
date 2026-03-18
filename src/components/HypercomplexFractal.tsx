import React, { useRef, useEffect } from 'react';
import { MotionData } from '../hooks/useMotionTracking';

const vertexShaderSource = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const fragmentShaderSource = `
  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_scale;
  uniform float u_minRadius2;
  uniform float u_fixedRadius2;
  uniform vec3 u_color;
  uniform vec4 u_motion;

  mat2 rot(float a) { 
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c); 
  }

  // Box folding for Mandelbox
  void boxFold(inout vec3 z, vec3 r) {
      z = clamp(z, -r, r) * 2.0 - z;
  }

  // Spherical folding with non-linear inversion
  void sphereFold(inout vec3 z, inout float dz) {
      float r2 = dot(z, z);
      if (r2 < u_minRadius2) {
          float temp = (u_fixedRadius2 / u_minRadius2);
          z *= temp;
          dz *= temp;
      } else if (r2 < u_fixedRadius2) {
          float temp = (u_fixedRadius2 / r2);
          z *= temp;
          dz *= temp;
      }
  }

  // Mandelbox Distance Estimator
  float map(vec3 z) {
      vec3 offset = z;
      float dz = 1.0;
      
      for (int n = 0; n < 14; n++) {
          boxFold(z, vec3(1.0));
          sphereFold(z, dz);
          
          z = (u_scale + u_motion.z * 0.5 + u_motion.w * 0.5) * z + offset;
          dz = dz * abs(u_scale + u_motion.z * 0.5 + u_motion.w * 0.5) + 1.0;
      }
      return length(z) / abs(dz);
  }

  vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.001, 0.0);
      return normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
      ));
  }

  // Soft shadow calculation via raymarching
  float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
      float res = 1.0;
      float t = mint;
      for(int i = 0; i < 40; i++) {
          float h = map(ro + rd * t);
          res = min(res, k * h / t);
          t += clamp(h, 0.01, 0.2);
          if(h < 0.0001 || t > maxt) break;
      }
      return clamp(res, 0.0, 1.0);
  }

  // Cosine based palette for iridescence
  vec3 palette( in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d ) {
      return a + b * cos( 6.28318 * (c * t + d) );
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      // Dynamic camera path
      vec3 ro = vec3(0.0, (u_motion.y - 0.5) * 4.0, 10.0 - sin(u_time * 0.2) * 4.0 - u_motion.z * 2.0);
      ro.xz *= rot(u_time * 0.15 + (u_motion.x - 0.5) * 2.0);
      ro.yz *= rot(sin(u_time * 0.1) * 0.5 + (u_motion.y - 0.5) * 1.0);
      
      vec3 rd = normalize(vec3(uv, -1.0));
      rd.xz *= rot(u_time * 0.15 + (u_motion.x - 0.5) * 2.0);
      rd.yz *= rot(sin(u_time * 0.1) * 0.5 + (u_motion.y - 0.5) * 1.0);
      
      float t = 0.0;
      float max_d = 25.0;
      int steps = 0;
      
      for(int i = 0; i < 200; i++) {
          vec3 p = ro + rd * t;
          float d = map(p);
          if(d < 0.0005 || t > max_d) { 
              steps = i; 
              break; 
          }
          t += d;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          
          // Dual lighting setup
          vec3 light1 = normalize(vec3(1.0, 2.0, 1.0));
          vec3 light2 = normalize(vec3(-2.0, -1.0, -1.0));
          
          float dif1 = max(dot(n, light1), 0.0);
          float dif2 = max(dot(n, light2), 0.0) * 0.3;
          
          // High-quality soft shadows
          float shadow = softShadow(p, light1, 0.05, 5.0, 16.0);
          dif1 *= shadow;
          
          // Deep Ambient Occlusion
          float ao = 1.0 - float(steps) / 200.0;
          ao = pow(ao, 2.0);
          
          // Iridescent thin-film interference coloring
          vec3 a = vec3(0.5, 0.5, 0.5);
          vec3 b = vec3(0.5, 0.5, 0.5);
          vec3 c = vec3(1.0, 1.0, 1.0);
          vec3 d_pal = vec3(0.263, 0.416, 0.557);
          
          // Color driven by spatial frequency and view angle
          float iridT = length(p) * 0.15 + dot(n, -rd) * 0.5 - u_time * 0.1;
          vec3 iridescence = palette(iridT, a, b, c, d_pal);
          
          // Combine lighting and materials
          vec3 baseCol = mix(u_color, iridescence, 0.6);
          col = baseCol * (dif1 + dif2) * ao;
          
          // Add ambient glow
          col += vec3(0.05, 0.07, 0.1) * ao;
      }
      
      // Depth fog
      col = mix(col, vec3(0.02, 0.01, 0.03), smoothstep(8.0, max_d, t));
      
      // Post-processing
      col = col / (1.0 + col); // Reinhard tone mapping
      col = pow(col, vec3(1.0/2.2)); // Gamma
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface HypercomplexFractalProps {
  scale: number;
  minRadius2: number;
  fixedRadius2: number;
  color: string;
  motion?: MotionData;
}

export default function HypercomplexFractal({
  scale,
  minRadius2,
  fixedRadius2,
  color,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: HypercomplexFractalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl');
    if (!gl) return;

    const compileShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, vertexShaderSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1, -1,  1,
      -1,  1,  1, -1,  1,  1
    ]), gl.STATIC_DRAW);

    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uScale = gl.getUniformLocation(program, 'u_scale');
    const uMinRadius2 = gl.getUniformLocation(program, 'u_minRadius2');
    const uFixedRadius2 = gl.getUniformLocation(program, 'u_fixedRadius2');
    const uColor = gl.getUniformLocation(program, 'u_color');
    const uMotion = gl.getUniformLocation(program, 'u_motion');

    const hexToRgb = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      return [r, g, b];
    };

    let animationFrameId: number;
    let startTime = performance.now();

    const render = (time: number) => {
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, (time - startTime) * 0.001);
      gl.uniform1f(uScale, scale);
      gl.uniform1f(uMinRadius2, minRadius2);
      gl.uniform1f(uFixedRadius2, fixedRadius2);
      gl.uniform3fv(uColor, hexToRgb(color));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [scale, minRadius2, fixedRadius2, color, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
