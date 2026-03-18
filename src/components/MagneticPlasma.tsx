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
  uniform float u_vorticityScale;
  uniform float u_turbulence;
  uniform float u_flowSpeed;
  uniform vec3 u_color;
  uniform vec4 u_motion;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  // 3D Hash
  float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  // 3D Value Noise
  float noise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                     mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                     mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  // Vector potential field (Fractional Brownian Motion of noise)
  vec3 potential(vec3 p) {
      vec3 n = vec3(0.0);
      float amp = 1.0;
      float freq = u_vorticityScale + u_motion.z * 2.0 + u_motion.w * 5.0; // Mouth openness increases turbulence
      for(int i = 0; i < 4; i++) {
          // Offset each axis so they are uncorrelated
          n.x += noise(p * freq + vec3(u_time * u_flowSpeed, 0.0, 0.0)) * amp;
          n.y += noise(p * freq + vec3(12.34, u_time * u_flowSpeed, 0.0)) * amp;
          n.z += noise(p * freq + vec3(0.0, 56.78, u_time * u_flowSpeed)) * amp;
          amp *= u_turbulence;
          freq *= 2.0;
      }
      return n;
  }

  // Curl of the potential field (∇ × A)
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

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      vec3 ro = vec3(0.0, 0.0, 3.0 - u_motion.y * 1.0);
      ro.xz *= rot(u_time * 0.1 + (u_motion.x - 0.5) * 2.0);
      ro.yz *= rot(sin(u_time * 0.05) * 0.2 + (u_motion.y - 0.5) * 1.0);
      
      vec3 rd = normalize(vec3(uv, -1.0));
      rd.xz *= rot(u_time * 0.1 + (u_motion.x - 0.5) * 2.0);
      rd.yz *= rot(sin(u_time * 0.05) * 0.2 + (u_motion.y - 0.5) * 1.0);
      
      float t = 0.0;
      float max_d = 6.0;
      vec3 col = vec3(0.0);
      
      // Volumetric integration of the curl field magnitude
      float dt = 0.04;
      for(int i = 0; i < 150; i++) {
          vec3 p = ro + rd * t;
          if(t > max_d) break;
          
          vec3 c = curl(p);
          float mag = length(c);
          
          // Highlight areas of high vorticity (magnetic flux tubes / plasma filaments)
          float density = smoothstep(0.4, 1.5, mag);
          
          if (density > 0.0) {
              // Color based on curl direction to show vector flow
              vec3 dirColor = normalize(abs(c)) * 0.5 + 0.5;
              vec3 finalColor = mix(u_color, dirColor, 0.5);
              
              // Accumulate glowing plasma
              col += finalColor * density * 0.08 * (1.0 - t/max_d);
          }
          
          t += dt;
      }
      
      // Post-processing
      col = col / (1.0 + col);
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface MagneticPlasmaProps {
  vorticityScale: number;
  turbulence: number;
  flowSpeed: number;
  color: string;
  motion?: MotionData;
}

export default function MagneticPlasma({
  vorticityScale,
  turbulence,
  flowSpeed,
  color,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: MagneticPlasmaProps) {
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
    const uVorticityScale = gl.getUniformLocation(program, 'u_vorticityScale');
    const uTurbulence = gl.getUniformLocation(program, 'u_turbulence');
    const uFlowSpeed = gl.getUniformLocation(program, 'u_flowSpeed');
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
      gl.uniform1f(uVorticityScale, vorticityScale);
      gl.uniform1f(uTurbulence, turbulence);
      gl.uniform1f(uFlowSpeed, flowSpeed);
      gl.uniform3fv(uColor, hexToRgb(color));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [vorticityScale, turbulence, flowSpeed, color, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
