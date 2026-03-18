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
  uniform float u_power;
  uniform float u_bailout;
  uniform vec3 u_color1;
  uniform vec3 u_color2;
  uniform vec4 u_motion;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  vec2 map(vec3 p) {
      vec3 z = p;
      float dr = 1.0;
      float r = 0.0;
      
      // Dynamic phase shifting of the power parameter
      float power = u_power + sin(u_time * 0.5) * 1.5 + u_motion.z * 5.0 + u_motion.w * 2.0; 
      
      float orbit = 1000.0;
      
      for(int i = 0; i < 12; i++) {
          r = length(z);
          if(r > u_bailout) break;
          
          // Convert to polar coordinates
          float theta = acos(z.z / r);
          float phi = atan(z.y, z.x);
          
          dr = pow(r, power - 1.0) * power * dr + 1.0;
          
          // Scale and rotate
          float zr = pow(r, power);
          theta = theta * power;
          phi = phi * power;
          
          // Convert back to cartesian
          z = zr * vec3(sin(theta)*cos(phi), sin(theta)*sin(phi), cos(theta));
          z += p;
          
          orbit = min(orbit, r);
      }
      return vec2(0.5 * log(r) * r / dr, orbit);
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
          float h = 0.01 + 0.15 * float(i)/4.0;
          float d = map(pos + h * nor).x;
          occ += (h - d) * sca;
          sca *= 0.95;
      }
      return clamp(1.0 - 2.0 * occ, 0.0, 1.0);
  }

  float calcSoftshadow(vec3 ro, vec3 rd, float mint, float tmax) {
      float res = 1.0;
      float t = mint;
      for(int i = 0; i < 24; i++) {
          float h = map(ro + rd * t).x;
          res = min(res, 10.0 * h / t);
          t += clamp(h, 0.01, 0.1);
          if(h < 0.001 || t > tmax) break;
      }
      return clamp(res, 0.0, 1.0);
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      // Dynamic Camera with Motion Input
      float camRadius = 2.5 - u_motion.y * 1.0;
      float camAngle = u_time * 0.2 + (u_motion.x - 0.5) * 4.0;
      vec3 ro = vec3(camRadius * sin(camAngle), 0.5 * sin(u_time * 0.1) + (u_motion.y - 0.5) * 2.0, camRadius * cos(camAngle));
      vec3 ta = vec3(0.0, 0.0, 0.0);
      
      vec3 ww = normalize(ta - ro);
      vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
      vec3 vv = normalize(cross(uu, ww));
      vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.5 * ww);
      
      // Raymarching
      float t = 0.0;
      float max_d = 10.0;
      vec2 res = vec2(0.0);
      
      for(int i = 0; i < 200; i++) {
          vec3 p = ro + rd * t;
          res = map(p);
          if(res.x < 0.001 * t || t > max_d) break;
          t += res.x;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 l1 = normalize(vec3(1.0, 1.0, 1.0));
          vec3 l2 = normalize(vec3(-1.0, -0.5, -1.0));
          vec3 v = -rd;
          
          float diff1 = max(dot(n, l1), 0.0);
          float diff2 = max(dot(n, l2), 0.0);
          
          float ao = calcAO(p, n);
          float shadow = calcSoftshadow(p, l1, 0.01, 3.0);
          
          float fresnel = pow(1.0 - max(dot(n, v), 0.0), 4.0);
          
          // Orbit trap coloring
          vec3 baseColor = mix(u_color1, u_color2, clamp(res.y * 1.5, 0.0, 1.0));
          
          col = baseColor * (diff1 * shadow * 0.8 + diff2 * 0.2) * ao;
          col += vec3(1.0, 0.9, 0.8) * fresnel * ao * 0.5;
          
          // Volumetric glow
          col += u_color1 * (0.1 + u_motion.z * 0.5) * (1.0 - exp(-0.5 * t));
      } else {
          // Background
          col = vec3(0.02, 0.02, 0.03) * (1.0 - length(uv) * 0.5);
      }
      
      // Gamma correction
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface QuantumMandelbulbProps {
  power: number;
  bailout: number;
  color1: string;
  color2: string;
  motion?: MotionData;
}

export default function QuantumMandelbulb({
  power,
  bailout,
  color1,
  color2,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: QuantumMandelbulbProps) {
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
    const uPower = gl.getUniformLocation(program, 'u_power');
    const uBailout = gl.getUniformLocation(program, 'u_bailout');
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
      gl.uniform1f(uPower, power);
      gl.uniform1f(uBailout, bailout);
      gl.uniform3fv(uColor1, hexToRgb(color1));
      gl.uniform3fv(uColor2, hexToRgb(color2));
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [power, bailout, color1, color2, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
