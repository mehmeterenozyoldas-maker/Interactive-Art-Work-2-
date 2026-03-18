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
  uniform float u_distortion;
  uniform float u_thickness;
  uniform vec3 u_colorCore;
  uniform vec3 u_colorOuter;
  uniform vec4 u_motion;

  mat2 rot(float a) { 
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c); 
  }

  // Multi-octave domain-warped Gyroid (Quantum Foam approximation)
  float map(vec3 p) {
      float d = 0.0;
      float amp = 1.0;
      float freq = u_scale;
      
      for(int i = 0; i < 6; i++) {
          // Complex 4D-like rotation
          p.xy *= rot(u_time * 0.05 + float(i) + u_motion.x * 2.0);
          p.yz *= rot(u_time * 0.07 - float(i) + u_motion.y * 2.0);
          p.zx *= rot(u_time * 0.03 + float(i) * 0.5);
          
          // Base gyroid equation
          float g = dot(sin(p * freq), cos(p.zxy * freq));
          d += abs(g) * amp;
          
          // Domain distortion (feeding the function back into itself)
          p += g * (u_distortion + u_motion.z * 0.5 + u_motion.w * 0.5) * amp;
          
          amp *= 0.5;
          freq *= 2.0;
      }
      
      // Smooth distance bound
      return (d - u_thickness) * 0.25; 
  }

  vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.002, 0.0);
      return normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
      ));
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      vec3 ro = vec3(0.0, (u_motion.y - 0.5) * 2.0, 3.5 - u_motion.z * 1.0);
      vec3 rd = normalize(vec3(uv, -1.0));
      
      // Rotate camera based on motion
      rd.xz *= rot((u_motion.x - 0.5) * 1.0);
      rd.yz *= rot((u_motion.y - 0.5) * 1.0);
      
      float t = 0.0;
      float max_d = 12.0;
      int steps = 0;
      float min_dist = 100.0;
      
      // Raymarching loop
      for(int i = 0; i < 150; i++) {
          vec3 p = ro + rd * t;
          float d = map(p);
          min_dist = min(min_dist, d); // Track closest approach for glow
          
          if(abs(d) < 0.001 || t > max_d) { 
              steps = i; 
              break; 
          }
          t += d;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 v = -rd;
          
          // Subsurface scattering approximation (sampling inside the volume)
          float sss = clamp(map(p - n * 0.4) * 3.0, 0.0, 1.0);
          
          // Fresnel effect for edge highlighting
          float fresnel = pow(1.0 - max(dot(n, v), 0.0), 4.0);
          
          // Directional lighting
          vec3 lightDir = normalize(vec3(sin(u_time), 1.0, cos(u_time)));
          float diff = max(dot(n, lightDir), 0.0);
          
          // Material blending
          vec3 albedo = mix(u_colorCore, u_colorOuter, sss);
          col = albedo * (diff + 0.1) + fresnel * u_colorOuter * 1.5;
          
          // Ambient Occlusion based on step count
          float ao = 1.0 - float(steps) / 150.0;
          col *= pow(ao, 1.5);
      } else {
          // Volumetric glow based on closest approach to the SDF
          float glow = exp(-min_dist * 8.0);
          col += u_colorCore * glow * 0.8;
      }
      
      // Deep space fog
      col = mix(col, vec3(0.005, 0.005, 0.01), smoothstep(6.0, max_d, t));
      
      // Filmic tone mapping & Gamma correction
      col = col / (1.0 + col);
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface QuantumFoamProps {
  scale: number;
  distortion: number;
  thickness: number;
  colorCore: string;
  colorOuter: string;
  motion?: MotionData;
}

export default function QuantumFoam({
  scale,
  distortion,
  thickness,
  colorCore,
  colorOuter,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: QuantumFoamProps) {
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
    const uDistortion = gl.getUniformLocation(program, 'u_distortion');
    const uThickness = gl.getUniformLocation(program, 'u_thickness');
    const uColorCore = gl.getUniformLocation(program, 'u_colorCore');
    const uColorOuter = gl.getUniformLocation(program, 'u_colorOuter');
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
      gl.uniform1f(uDistortion, distortion);
      gl.uniform1f(uThickness, thickness);
      gl.uniform3fv(uColorCore, hexToRgb(colorCore));
      gl.uniform3fv(uColorOuter, hexToRgb(colorOuter));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [scale, distortion, thickness, colorCore, colorOuter, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
