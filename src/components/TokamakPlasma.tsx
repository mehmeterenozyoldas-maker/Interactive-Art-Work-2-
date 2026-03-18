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
  uniform float u_twist;
  uniform float u_energy;
  uniform vec3 u_colorCore;
  uniform vec3 u_colorPlasma;
  uniform vec4 u_motion;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                     mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                     mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  vec3 potential(vec3 p) {
      vec3 n = vec3(0.0);
      float amp = 1.0;
      float freq = u_twist + u_motion.x * 2.0;
      for(int i = 0; i < 3; i++) {
          n.x += noise(p * freq + vec3(u_time * 0.5, 0.0, 0.0)) * amp;
          n.y += noise(p * freq + vec3(12.34, u_time * 0.5, 0.0)) * amp;
          n.z += noise(p * freq + vec3(0.0, 56.78, u_time * 0.5)) * amp;
          amp *= 0.5;
          freq *= 2.0;
      }
      return n;
  }

  vec3 curl(vec3 p) {
      float e = 0.05;
      vec3 dx = vec3(e, 0.0, 0.0);
      vec3 dy = vec3(0.0, e, 0.0);
      vec3 dz = vec3(0.0, 0.0, e);
      float x = potential(p + dy).z - potential(p - dy).z - potential(p + dz).y + potential(p - dz).y;
      float y = potential(p + dz).x - potential(p - dz).x - potential(p + dx).z + potential(p - dx).z;
      float z = potential(p + dx).y - potential(p - dx).y - potential(p + dy).x + potential(p - dy).x;
      return vec3(x, y, z) / (2.0 * e);
  }

  float map(vec3 p, out float curlMag) {
      vec3 c = curl(p);
      curlMag = length(c);
      
      // Torus SDF
      vec2 q = vec2(length(p.xz) - 1.5, p.y);
      float d = length(q) - 0.5;
      
      // Displace surface by curl magnitude to make it look like turbulent plasma
      d -= curlMag * (u_energy + u_motion.z * 2.0 + u_motion.w * 3.0) * 0.3;
      
      return d * 0.5; // Reduce step size for safety with displacement
  }

  vec3 calcNormal(vec3 p) {
      float dummy;
      vec2 e = vec2(0.01, 0.0);
      return normalize(vec3(
          map(p + e.xyy, dummy) - map(p - e.xyy, dummy),
          map(p + e.yxy, dummy) - map(p - e.yxy, dummy),
          map(p + e.yyx, dummy) - map(p - e.yyx, dummy)
      ));
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      vec3 ro = vec3(0.0, 2.0 + (u_motion.y - 0.5) * 2.0, 4.0);
      vec3 target = vec3(0.0, 0.0, 0.0);
      vec3 ww = normalize(target - ro);
      vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
      vec3 vv = normalize(cross(uu, ww));
      vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.5 * ww);
      
      // Rotate camera
      ro.xz *= rot(u_time * 0.2 + (u_motion.x - 0.5) * 2.0);
      rd.xz *= rot(u_time * 0.2 + (u_motion.x - 0.5) * 2.0);
      
      float t = 0.0;
      float max_d = 10.0;
      vec3 col = vec3(0.0);
      
      float curlMag = 0.0;
      float d = 0.0;
      
      for(int i = 0; i < 100; i++) {
          vec3 p = ro + rd * t;
          d = map(p, curlMag);
          if(d < 0.001 || t > max_d) break;
          t += d;
      }
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 l = normalize(vec3(1.0, 2.0, 3.0));
          vec3 v = -rd;
          
          // Lighting
          float diff = max(dot(n, l), 0.0);
          float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          
          // Base color mixed with plasma color based on curl magnitude
          vec3 baseColor = mix(u_colorCore, u_colorPlasma, smoothstep(0.0, 2.0, curlMag));
          
          col = baseColor * (diff * 0.5 + 0.5);
          col += u_colorPlasma * fresnel * 2.0 * (u_energy + u_motion.z); // Glowing edges
          col += u_colorPlasma * pow(curlMag, 2.0) * (u_energy + u_motion.z) * 0.5; // Emissive plasma pockets
      } else {
          // Background glow
          col = u_colorPlasma * (0.05 + u_motion.z * 0.2) * (1.0 - length(uv));
      }
      
      // Tonemapping
      col = col / (1.0 + col);
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface TokamakPlasmaProps {
  twist: number;
  energy: number;
  colorCore: string;
  colorPlasma: string;
  motion?: MotionData;
}

export default function TokamakPlasma({
  twist,
  energy,
  colorCore,
  colorPlasma,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: TokamakPlasmaProps) {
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
    const uTwist = gl.getUniformLocation(program, 'u_twist');
    const uEnergy = gl.getUniformLocation(program, 'u_energy');
    const uColorCore = gl.getUniformLocation(program, 'u_colorCore');
    const uColorPlasma = gl.getUniformLocation(program, 'u_colorPlasma');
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
      gl.uniform1f(uTwist, twist);
      gl.uniform1f(uEnergy, energy);
      gl.uniform3fv(uColorCore, hexToRgb(colorCore));
      gl.uniform3fv(uColorPlasma, hexToRgb(colorPlasma));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [twist, energy, colorCore, colorPlasma, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
