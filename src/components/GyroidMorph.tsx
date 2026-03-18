import React, { useRef, useEffect } from 'react';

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
  uniform float u_thickness;
  uniform float u_speed;
  uniform vec3 u_color1;
  uniform vec3 u_color2;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  float sdGyroid(vec3 p) {
      p *= u_scale;
      float g = abs(dot(sin(p), cos(p.zxy))) / u_scale;
      return g - u_thickness;
  }

  float map(vec3 p) {
      p.xy *= rot(u_time * u_speed * 0.2);
      p.xz *= rot(u_time * u_speed * 0.1);
      return sdGyroid(p);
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
      
      vec3 ro = vec3(0.0, 0.0, 3.0);
      vec3 rd = normalize(vec3(uv, -1.0));
      
      float t = 0.0;
      float max_d = 10.0;
      int steps = 0;
      
      for(int i = 0; i < 100; i++) {
          vec3 p = ro + rd * t;
          float d = map(p);
          if(d < 0.001 || t > max_d) break;
          t += d * 0.5; // Step size reduction for safety with distorted SDFs
          steps = i;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 light = normalize(vec3(1.0, 1.0, 2.0));
          float dif = max(dot(n, light), 0.0);
          float amb = 0.2;
          
          // Color based on normals and position
          vec3 baseCol = mix(u_color1, u_color2, sin(p.z * 2.0 + p.x + u_time) * 0.5 + 0.5);
          
          // Add some rim lighting
          float rim = 1.0 - max(dot(n, -rd), 0.0);
          rim = smoothstep(0.6, 1.0, rim);
          
          col = baseCol * (dif + amb) + vec3(rim * 0.5);
          
          // Fake AO based on steps
          float ao = 1.0 - float(steps) / 100.0;
          col *= ao;
      }
      
      // Fog
      col = mix(col, vec3(0.02, 0.02, 0.03), smoothstep(1.0, max_d, t));
      
      // Gamma correction
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface GyroidMorphProps {
  scale: number;
  thickness: number;
  speed: number;
  color1: string;
  color2: string;
}

export default function GyroidMorph({
  scale,
  thickness,
  speed,
  color1,
  color2
}: GyroidMorphProps) {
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
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return;
    }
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
    const uThickness = gl.getUniformLocation(program, 'u_thickness');
    const uSpeed = gl.getUniformLocation(program, 'u_speed');
    const uColor1 = gl.getUniformLocation(program, 'u_color1');
    const uColor2 = gl.getUniformLocation(program, 'u_color2');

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
      gl.uniform1f(uThickness, thickness);
      gl.uniform1f(uSpeed, speed);
      gl.uniform3fv(uColor1, hexToRgb(color1));
      gl.uniform3fv(uColor2, hexToRgb(color2));

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [scale, thickness, speed, color1, color2]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
