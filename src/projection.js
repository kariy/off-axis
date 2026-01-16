import * as THREE from 'three';

/**
 * Updates the camera's projection matrix for off-axis (asymmetric frustum) projection.
 * This creates the "window into another world" illusion.
 *
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ x: number, y: number, z: number }} headPos - Head position in cm relative to screen center
 * @param {number} screenWidthCm - Physical screen width in cm
 * @param {number} screenHeightCm - Physical screen height in cm
 */
export function updateOffAxisProjection(
  camera,
  headPos,
  screenWidthCm,
  screenHeightCm
) {
  // Convert cm to Three.js units (1 unit = 1 cm)
  const eyeX = headPos.x;
  const eyeY = headPos.y;
  const eyeZ = headPos.z;

  // Screen bounds (screen is at z=0, centered at origin)
  const halfWidth = screenWidthCm / 2;
  const halfHeight = screenHeightCm / 2;

  // Near and far planes
  const near = 1;
  const far = 1000;

  // Calculate frustum edges at the near plane
  // Using similar triangles: nearEdge / near = screenEdge / eyeZ
  const scale = near / eyeZ;

  const left = (-halfWidth - eyeX) * scale;
  const right = (halfWidth - eyeX) * scale;
  const bottom = (-halfHeight - eyeY) * scale;
  const top = (halfHeight - eyeY) * scale;

  // Set the custom projection matrix
  camera.projectionMatrix.makePerspective(left, right, bottom, top, near, far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  // Position camera at eye position
  camera.position.set(eyeX, eyeY, eyeZ);
  camera.lookAt(0, 0, -100);
}
