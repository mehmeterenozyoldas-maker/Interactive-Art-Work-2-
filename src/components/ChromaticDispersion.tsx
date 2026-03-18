import React, { useRef, useEffect } from 'react';
import { MotionData } from '../hooks/useMotionTracking';

const vertexShaderSource = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const fragmentShaderSource = `
  precision mediump float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_shapeHeight;
  uniform float u_sliceWidth;
  uniform float u_sliceSpacing;
  uniform vec3 u_lightColor;
  uniform vec3 u_bgColor;
  uniform int u_invertColors;
  uniform vec4 u_motion;

  // Function to calculate intensity for a given offset
  float getIntensity(vec2 st, float offset) {
    vec2 p = st;
    p.x += offset;
    
    // Slicing logic
    float period = u_sliceWidth + u_sliceSpacing;
    // Shift slicing over time
    float slicePos = mod(p.x - u_time * 0.2, period);
    float activeSegment = step(slicePos, u_sliceWidth);
    
    // Pill shape (horizontal, soft Y falloff)
    float yDist = abs(p.y);
    float falloff = smoothstep(u_shapeHeight, 0.0, yDist);
    
    // X falloff for pill ends
    float xDist = abs(p.x);
    float xFalloff = smoothstep(1.8, 0.2, xDist);
    
    return falloff * xFalloff * activeSegment;
  }

  void main() {
    vec2 st = gl_FragCoord.xy / u_resolution.xy;
    st = st * 2.0 - 1.0;
    st.x *= u_resolution.x / u_resolution.y;
    
    // Apply motion to coordinates
    st.x += (u_motion.x - 0.5) * 2.0;
    st.y -= (u_motion.y - 0.5) * 2.0;

    // Chromatic offsets
    float rOffset = 0.03 * sin(u_time * 1.5) + u_motion.z * 0.1;
    float gOffset = 0.0;
    float bOffset = -0.03 * sin(u_time * 1.5) - u_motion.z * 0.1;
    
    // Expression (mouth openness) adds extra glitch
    rOffset += u_motion.w * 0.05 * sin(u_time * 10.0);
    bOffset -= u_motion.w * 0.05 * sin(u_time * 10.0);

    float r = getIntensity(st, rOffset);
    float g = getIntensity(st, gOffset);
    float b = getIntensity(st, bOffset);

    vec3 color = vec3(r, g, b) * u_lightColor;
    
    // Background blending
    float alpha = max(r, max(g, b));
    vec3 finalColor = mix(u_bgColor, color, alpha);
    
    if (u_invertColors == 1) {
      finalColor = 1.0 - finalColor;
    }

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

interface ChromaticDispersionProps {
  shapeHeight: number;
  sliceWidth: number;
  sliceSpacing: number;
  lightColor: string;
  bgColor: string;
  invertColors: boolean;
  motion?: MotionData;
}

export default function ChromaticDispersion({
  shapeHeight,
  sliceWidth,
  sliceSpacing,
  lightColor,
  bgColor,
  invertColors,
  motion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 }
}: ChromaticDispersionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl');
    if (!gl) return;

    // Compile shaders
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

    // Fullscreen quad
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1,  1, -1, -1,  1,
      -1,  1,  1, -1,  1,  1
    ]), gl.STATIC_DRAW);

    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    // Uniform locations
    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uShapeHeight = gl.getUniformLocation(program, 'u_shapeHeight');
    const uSliceWidth = gl.getUniformLocation(program, 'u_sliceWidth');
    const uSliceSpacing = gl.getUniformLocation(program, 'u_sliceSpacing');
    const uLightColor = gl.getUniformLocation(program, 'u_lightColor');
    const uBgColor = gl.getUniformLocation(program, 'u_bgColor');
    const uInvertColors = gl.getUniformLocation(program, 'u_invertColors');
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
      // Handle resizing
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, (time - startTime) * 0.001);
      gl.uniform1f(uShapeHeight, shapeHeight);
      gl.uniform1f(uSliceWidth, sliceWidth);
      gl.uniform1f(uSliceSpacing, sliceSpacing);
      gl.uniform3fv(uLightColor, hexToRgb(lightColor));
      gl.uniform3fv(uBgColor, hexToRgb(bgColor));
      gl.uniform1i(uInvertColors, invertColors ? 1 : 0);
      gl.uniform4f(uMotion, motion.x, motion.y, motion.z, motion.amount);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => cancelAnimationFrame(animationFrameId);
  }, [shapeHeight, sliceWidth, sliceSpacing, lightColor, bgColor, invertColors, motion]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
