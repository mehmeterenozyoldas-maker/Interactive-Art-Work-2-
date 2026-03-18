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
  uniform float u_w;
  uniform float u_morphSpeed;
  uniform vec3 u_color;
  uniform vec4 u_motion;

  mat2 rot(float a) { 
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c); 
  }

  // Quaternion multiplication
  vec4 qmul(vec4 a, vec4 b) {
      return vec4(
          a.x*b.x - a.y*b.y - a.z*b.z - a.w*b.w,
          a.x*b.y + a.y*b.x + a.z*b.w - a.w*b.z,
          a.x*b.z - a.y*b.w + a.z*b.x + a.w*b.y,
          a.x*b.w + a.y*b.z - a.z*b.y + a.w*b.x
      );
  }

  // Distance estimator for 4D Quaternion Julia set
  float map(vec3 p) {
      vec4 z = vec4(p, u_w + u_motion.z * 0.5 + u_motion.w * 0.5);
      
      // Animated 4D constant C
      float t = u_time * u_morphSpeed;
      vec4 c = vec4(
          sin(t * 0.45) * 0.5 + (u_motion.x - 0.5) * 0.2,
          cos(t * 0.32) * 0.5 + (u_motion.y - 0.5) * 0.2,
          sin(t * 0.71) * 0.5,
          cos(t * 0.58) * 0.5
      );
      
      float dz = 1.0;
      float r = 0.0;
      
      for(int i = 0; i < 12; i++) {
          r = length(z);
          if(r > 4.0) break;
          
          // Derivative chain rule for distance estimation
          // dz = 2 * |z| * dz
          dz = 2.0 * r * dz;
          
          // z = z^2 + c (in 4D quaternion space)
          z = qmul(z, z) + c;
      }
      
      return 0.5 * log(r) * r / dz;
  }

  vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.001, 0.0);
      return normalize(vec3(
          map(p + e.xyy) - map(p - e.xyy),
          map(p + e.yxy) - map(p - e.yxy),
          map(p + e.yyx) - map(p - e.yyx)
      ));
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      vec3 ro = vec3(0.0, (u_motion.y - 0.5) * 2.0, 3.0 - u_motion.z * 1.0);
      ro.xz *= rot(u_time * 0.2 + (u_motion.x - 0.5) * 2.0);
      ro.yz *= rot(sin(u_time * 0.15) * 0.5);
      
      vec3 rd = normalize(vec3(uv, -1.0));
      rd.xz *= rot(u_time * 0.2 + (u_motion.x - 0.5) * 2.0);
      rd.yz *= rot(sin(u_time * 0.15) * 0.5);
      
      float t = 0.0;
      float max_d = 8.0;
      int steps = 0;
      
      for(int i = 0; i < 150; i++) {
          vec3 p = ro + rd * t;
          float d = map(p);
          if(d < 0.001 || t > max_d) { 
              steps = i; 
              break; 
          }
          t += d;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 light = normalize(vec3(1.0, 1.0, 1.0));
          
          float dif = max(dot(n, light), 0.0);
          float ao = 1.0 - float(steps) / 150.0;
          
          // Subsurface scattering approximation
          float sss = smoothstep(0.0, 1.0, map(p + light * 0.2) * 5.0);
          
          vec3 baseCol = mix(u_color * 0.2, u_color, sss);
          col = baseCol * dif * ao + vec3(0.05, 0.1, 0.15) * ao;
          
          // Specular highlight
          vec3 h = normalize(light - rd);
          float spec = pow(max(dot(n, h), 0.0), 32.0);
          col += vec3(spec) * u_color * ao;
      }
      
      // Depth fog
      col = mix(col, vec3(0.01, 0.01, 0.02), smoothstep(3.0, max_d, t));
      
      // Gamma correction
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface QuaternionJuliaProps {
  wSlice: number;
  morphSpeed: number;
  color: string;
  motion?: MotionData;
}

export default function QuaternionJulia({
  wSlice,
  morphSpeed,
  color,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: QuaternionJuliaProps) {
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
    const uW = gl.getUniformLocation(program, 'u_w');
    const uMorphSpeed = gl.getUniformLocation(program, 'u_morphSpeed');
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
      gl.uniform1f(uW, wSlice);
      gl.uniform1f(uMorphSpeed, morphSpeed);
      gl.uniform3fv(uColor, hexToRgb(color));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [wSlice, morphSpeed, color, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
