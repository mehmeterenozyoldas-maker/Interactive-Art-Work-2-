import { useState, useEffect, useRef } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export interface MotionData {
  x: number;
  y: number;
  z: number;
  amount: number;
}

export function useMotionTracking() {
  const [motion, setMotion] = useState<MotionData>({ x: 0.5, y: 0.5, z: 0.5, amount: 0 });
  const [isActive, setIsActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const requestRef = useRef<number>();
  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const isInitializingRef = useRef(false);

  const initFaceLandmarker = async () => {
    if (faceLandmarkerRef.current || isInitializingRef.current) return;
    isInitializingRef.current = true;
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
      );
      faceLandmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
          delegate: "GPU"
        },
        outputFaceBlendshapes: true,
        runningMode: "VIDEO",
        numFaces: 1
      });
    } catch (err) {
      console.error("Failed to initialize FaceLandmarker:", err);
    } finally {
      isInitializingRef.current = false;
    }
  };

  const startTracking = async () => {
    try {
      await initFaceLandmarker();
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480, facingMode: 'user' } 
      });
      
      if (!videoRef.current) {
        videoRef.current = document.createElement('video');
        videoRef.current.width = 640;
        videoRef.current.height = 480;
        videoRef.current.autoplay = true;
        videoRef.current.muted = true;
        videoRef.current.playsInline = true;
      }
      
      videoRef.current.srcObject = stream;
      await new Promise((resolve) => {
        if (!videoRef.current) return;
        videoRef.current.onloadedmetadata = () => {
          resolve(null);
        };
      });
      await videoRef.current.play();

      setIsActive(true);
    } catch (err) {
      console.error("Error accessing webcam:", err);
      setIsActive(false);
    }
  };

  const stopTracking = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
    setIsActive(false);
    setMotion({ x: 0.5, y: 0.5, z: 0.5, amount: 0 });
  };

  useEffect(() => {
    if (!isActive || !videoRef.current || !faceLandmarkerRef.current) return;

    let currentMotion = { x: 0.5, y: 0.5, z: 0.5, amount: 0 };
    let lastVideoTime = -1;

    const processFrame = () => {
      if (!videoRef.current || !isActive || !faceLandmarkerRef.current) return;

      const video = videoRef.current;
      const startTimeMs = performance.now();

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const results = faceLandmarkerRef.current.detectForVideo(video, startTimeMs);

        if (results.faceLandmarks && results.faceLandmarks.length > 0) {
          const landmarks = results.faceLandmarks[0];
          
          // Nose tip for X and Y (mirrored X)
          const nose = landmarks[1];
          const targetX = 1.0 - nose.x; // Mirror
          const targetY = nose.y;

          // Distance between eyes for Z (depth)
          const leftEye = landmarks[33];
          const rightEye = landmarks[263];
          const eyeDistance = Math.sqrt(Math.pow(leftEye.x - rightEye.x, 2) + Math.pow(leftEye.y - rightEye.y, 2));
          // Normalize depth (typical eye distance is around 0.15 to 0.25 in normalized coords)
          // Map 0.1 (far) to 0.3 (close) -> 0 to 1
          const targetZ = Math.max(0, Math.min(1, (eyeDistance - 0.1) * 5.0));

          // Mouth openness for Amount (expression)
          const upperLip = landmarks[13];
          const lowerLip = landmarks[14];
          const mouthOpenness = Math.sqrt(Math.pow(upperLip.x - lowerLip.x, 2) + Math.pow(upperLip.y - lowerLip.y, 2));
          // Normalize mouth openness (0.01 closed, 0.1 open) -> 0 to 1
          const targetAmount = Math.max(0, Math.min(1, (mouthOpenness - 0.01) * 10.0));

          // Smooth interpolation
          currentMotion = {
            x: currentMotion.x + (targetX - currentMotion.x) * 0.15,
            y: currentMotion.y + (targetY - currentMotion.y) * 0.15,
            z: currentMotion.z + (targetZ - currentMotion.z) * 0.15,
            amount: currentMotion.amount + (targetAmount - currentMotion.amount) * 0.2
          };
          
          setMotion({ ...currentMotion });
        }
      }

      requestRef.current = requestAnimationFrame(processFrame);
    };

    requestRef.current = requestAnimationFrame(processFrame);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isActive]);

  return { motion, isActive, startTracking, stopTracking };
}
