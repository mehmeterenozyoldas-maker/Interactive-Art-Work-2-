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
  uniform float u_folding;
  uniform float u_complexity;
  uniform vec3 u_color1;
  uniform vec3 u_color2;
  uniform vec4 u_motion;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  vec4 map(vec3 p) {
      float scale = 1.0;
      vec3 orb = vec3(1000.0);
      
      for(int i = 0; i < 8; i++) {
          p = -1.0 + 2.0 * fract(0.5 * p + 0.5);
          
          p.xz *= rot(u_time * 0.05 + u_motion.x * 2.0);
          p.yz *= rot(u_time * 0.03 + u_motion.y * 2.0);
          
          float r2 = dot(p,p);
          orb = min(orb, vec3(abs(p.x), abs(p.y), abs(p.z)));
          
          float k = (u_folding + u_motion.z + u_motion.w * 0.5) / r2;
          p *= k;
          scale *= k;
      }
      
      float d = 0.25 * length(p) / scale;
      return vec4(d, orb);
  }

  vec3 calcNormal(vec3 p) {
      const float h = 0.001;
      const vec2 k = vec2(1,-1);
      return normalize( k.xyy*map( p + k.xyy*h ).x + 
                        k.yyx*map( p + k.yyx*h ).x + 
                        k.yxy*map( p + k.yxy*h ).x + 
                        k.xxx*map( p + k.xxx*h ).x );
  }

  float calcAO(vec3 pos, vec3 nor) {
      float occ = 0.0;
      float sca = 1.0;
      for(int i = 0; i < 5; i++) {
          float h = 0.01 + 0.12 * float(i)/4.0;
          float d = map(pos + h * nor).x;
          occ += (h - d) * sca;
          sca *= 0.95;
      }
      return clamp(1.0 - 3.0 * occ, 0.0, 1.0);
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      float camRadius = 1.5 + sin(u_time * 0.1) * 0.5 - u_motion.y * 0.5;
      float camAngle = u_time * 0.2 + (u_motion.x - 0.5) * 2.0;
      vec3 ro = vec3(camRadius * sin(camAngle), (u_motion.y - 0.5) * 1.0, camRadius * cos(camAngle));
      vec3 ta = vec3(0.0, 0.0, 0.0);
      
      vec3 ww = normalize(ta - ro);
      vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
      vec3 vv = normalize(cross(uu, ww));
      vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.5 * ww);
      
      float t = 0.0;
      float max_d = 10.0;
      vec4 res = vec4(0.0);
      
      for(int i = 0; i < 150; i++) {
          vec3 p = ro + rd * t;
          res = map(p);
          if(res.x < 0.001 * t || t > max_d) break;
          t += res.x;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 l = normalize(vec3(1.0, 0.8, 0.6));
          vec3 v = -rd;
          
          float diff = max(dot(n, l), 0.0);
          float ao = calcAO(p, n);
          float fresnel = pow(1.0 - max(dot(n, v), 0.0), 5.0);
          
          vec3 orbitColor = mix(u_color1, u_color2, clamp(res.y * u_complexity, 0.0, 1.0));
          orbitColor = mix(orbitColor, vec3(1.0), clamp(res.z * u_complexity, 0.0, 1.0));
          
          col = orbitColor * diff * ao;
          col += vec3(1.0) * fresnel * ao * 0.5;
          
          col = mix(col, vec3(0.05, 0.05, 0.08), 1.0 - exp(-0.2 * t));
      } else {
          col = vec3(0.05, 0.05, 0.08);
      }
      
      col = pow(col, vec3(1.0/2.2));
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface ApollonianGasketProps {
  folding: number;
  complexity: number;
  color1: string;
  color2: string;
  motion?: MotionData;
}

export default function ApollonianGasket({
  folding,
  complexity,
  color1,
  color2,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: ApollonianGasketProps) {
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
    const uFolding = gl.getUniformLocation(program, 'u_folding');
    const uComplexity = gl.getUniformLocation(program, 'u_complexity');
    const uColor1 = gl.getUniformLocation(program, 'u_color1');
    const uColor2 = gl.getUniformLocation(program, 'u_color2');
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
      gl.uniform1f(uFolding, folding);
      gl.uniform1f(uComplexity, complexity);
      gl.uniform3fv(uColor1, hexToRgb(color1));
      gl.uniform3fv(uColor2, hexToRgb(color2));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [folding, complexity, color1, color2, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
