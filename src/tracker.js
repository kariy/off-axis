import { FaceLandmarker, HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export async function createFaceTracker(video) {
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
  );

  const faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate: 'GPU'
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: true
  });

  const handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate: 'GPU'
    },
    runningMode: 'VIDEO',
    numHands: 2
  });

  let headPosition = null;
  let faceLandmarks = null;
  let handsLandmarks = null;

  // Estimate distance from face width (average face width ~15cm)
  const AVERAGE_FACE_WIDTH_CM = 15;

  function update() {
    const timestamp = performance.now();
    const faceResults = faceLandmarker.detectForVideo(video, timestamp);
    const handResults = handLandmarker.detectForVideo(video, timestamp);

    // Process hand landmarks
    if (handResults.landmarks && handResults.landmarks.length > 0) {
      handsLandmarks = handResults.landmarks;
    } else {
      handsLandmarks = null;
    }

    if (faceResults.faceLandmarks && faceResults.faceLandmarks.length > 0) {
      const landmarks = faceResults.faceLandmarks[0];
      faceLandmarks = landmarks;

      // Get eye positions (landmarks 33 = right eye inner, 263 = left eye inner)
      // and nose tip (landmark 1) for stable center point
      const leftEye = landmarks[263];
      const rightEye = landmarks[33];

      // Calculate center between eyes
      const centerX = (leftEye.x + rightEye.x) / 2;
      const centerY = (leftEye.y + rightEye.y) / 2;

      // Estimate depth from inter-eye distance
      // Larger face in frame = closer to camera
      const eyeDistance = Math.sqrt(
        Math.pow(leftEye.x - rightEye.x, 2) + Math.pow(leftEye.y - rightEye.y, 2)
      );

      // Map to approximate cm (calibrated for ~60cm viewing distance)
      // eyeDistance of ~0.15 normalized ≈ 60cm away
      const depthCm = (0.15 / eyeDistance) * 60;

      // Convert normalized coords to cm offset from screen center
      // Flip X because webcam is mirrored
      const xCm = -(centerX - 0.5) * 60;
      const yCm = -(centerY - 0.5) * 34;

      headPosition = {
        x: xCm,
        y: yCm,      // React to up/down movement
        z: 25        // Lock Z - fixed viewing distance
      };
    }

    requestAnimationFrame(update);
  }

  update();

  return {
    getHeadPosition: () => headPosition,
    getFaceLandmarks: () => faceLandmarks,
    getHandsLandmarks: () => handsLandmarks
  };
}
