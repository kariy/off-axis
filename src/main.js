import { createScene } from './scene.js';
import { createFaceTracker } from './tracker.js';
import { updateOffAxisProjection } from './projection.js';
import { createFaceMesh } from './faceMesh.js';
import { createHandMesh } from './handMesh.js';

const canvas = document.getElementById('canvas');
const video = document.getElementById('video');
const status = document.getElementById('status');

// Screen physical dimensions (adjust to your monitor)
const SCREEN_WIDTH_CM = 60;
const SCREEN_HEIGHT_CM = 34;

async function init() {
  // Set up Three.js scene
  const { renderer, scene, camera } = createScene(canvas);

  // Start webcam
  status.textContent = 'Starting camera...';
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' }
  });
  video.srcObject = stream;
  await video.play();

  // Initialize face tracker
  status.textContent = 'Loading face tracker...';
  const tracker = await createFaceTracker(video);
  
  // Create face mesh
  const faceMesh = createFaceMesh(scene);
  
  // Create hand mesh
  const handMesh = createHandMesh(scene);
  
  status.textContent = 'Ready! Move your head and hands around.';

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    // Get head position from tracker
    const headPos = tracker.getHeadPosition();
    const landmarks = tracker.getFaceLandmarks();

    if (headPos) {
      // Update projection matrix based on head position
      updateOffAxisProjection(
        camera,
        headPos,
        SCREEN_WIDTH_CM,
        SCREEN_HEIGHT_CM,
        renderer.domElement.width,
        renderer.domElement.height
      );
    }
    
    // Update face mesh with landmarks
    if (landmarks) {
      faceMesh.update(landmarks);
    }
    
    // Update hand mesh with landmarks
    const handsLandmarks = tracker.getHandsLandmarks();
    handMesh.update(handsLandmarks);

    renderer.render(scene, camera);
  }

  // Handle resize
  function onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', onResize);
  onResize();

  animate();
}

init().catch((err) => {
  status.textContent = `Error: ${err.message}`;
  console.error(err);
});
