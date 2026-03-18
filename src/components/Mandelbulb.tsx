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
  uniform float u_power;
  uniform float u_rotation;
  uniform vec3 u_color;

  mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
  }

  vec2 map(vec3 pos) {
      vec3 z = pos;
      float dr = 1.0;
      float r = 0.0;
      float orbitTrap = 1e20;
      
      for (int i = 0; i < 15; i++) {
          r = length(z);
          if (r > 2.0) break;
          
          // Orbit trap based on distance to origin/axes
          orbitTrap = min(orbitTrap, abs(z.x) + abs(z.y) + abs(z.z));
          
          // Convert to polar coordinates
          float theta = acos(z.z / r);
          float phi = atan(z.y, z.x);
          
          // Scale and rotate
          dr = pow(r, u_power - 1.0) * u_power * dr + 1.0;
          float zr = pow(r, u_power);
          theta = theta * u_power;
          phi = phi * u_power;
          
          // Convert back to cartesian
          z = zr * vec3(sin(theta) * cos(phi), sin(phi) * sin(theta), cos(theta));
          z += pos;
      }
      return vec2(0.5 * log(r) * r / dr, orbitTrap);
  }

  vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.001, 0.0);
      return normalize(vec3(
          map(p + e.xyy).x - map(p - e.xyy).x,
          map(p + e.yxy).x - map(p - e.yxy).x,
          map(p + e.yyx).x - map(p - e.yyx).x
      ));
  }

  void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
      
      vec3 ro = vec3(0.0, 0.0, 2.8);
      
      // Camera rotation
      ro.xz *= rot(u_time * u_rotation);
      ro.yz *= rot(sin(u_time * u_rotation * 0.5) * 0.5);
      
      vec3 rd = normalize(vec3(uv, -1.0));
      rd.xz *= rot(u_time * u_rotation);
      rd.yz *= rot(sin(u_time * u_rotation * 0.5) * 0.5);
      
      float t = 0.0;
      float max_d = 6.0;
      float trap = 0.0;
      int steps = 0;
      
      for(int i = 0; i < 120; i++) {
          vec3 p = ro + rd * t;
          vec2 res = map(p);
          float d = res.x;
          if(d < 0.001 || t > max_d) {
              trap = res.y;
              break;
          }
          t += d;
          steps = i;
      }
      
      vec3 col = vec3(0.0);
      
      if(t < max_d) {
          vec3 p = ro + rd * t;
          vec3 n = calcNormal(p);
          vec3 light = normalize(vec3(1.0, 1.0, 1.0));
          float dif = max(dot(n, light), 0.0);
          
          // Orbit trap coloring
          vec3 baseCol = mix(vec3(0.05, 0.0, 0.1), u_color, smoothstep(0.0, 1.5, trap));
          
          // Specular highlight
          vec3 viewDir = normalize(ro - p);
          vec3 reflectDir = reflect(-light, n);
          float spec = pow(max(dot(viewDir, reflectDir), 0.0), 32.0);
          
          col = baseCol * (dif + 0.1) + vec3(spec * 0.5);
          
          // Ambient occlusion based on iteration count
          float ao = 1.0 - float(steps) / 120.0;
          col *= ao;
      }
      
      // Background gradient
      vec3 bg = mix(vec3(0.0, 0.0, 0.05), vec3(0.0), length(uv));
      col = mix(col, bg, smoothstep(2.0, max_d, t));
      
      // Gamma correction
      col = pow(col, vec3(1.0/2.2));
      
      gl_FragColor = vec4(col, 1.0);
  }
`;

interface MandelbulbProps {
  power: number;
  rotationSpeed: number;
  color: string;
}

export default function Mandelbulb({
  power,
  rotationSpeed,
  color
}: MandelbulbProps) {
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
    const uPower = gl.getUniformLocation(program, 'u_power');
    const uRotation = gl.getUniformLocation(program, 'u_rotation');
    const uColor = gl.getUniformLocation(program, 'u_color');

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
      gl.uniform1f(uRotation, rotationSpeed);
      gl.uniform3fv(uColor, hexToRgb(color));

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameId);
  }, [power, rotationSpeed, color]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
