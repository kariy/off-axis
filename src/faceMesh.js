import * as THREE from 'three';

export function createFaceMesh(scene) {
  const geometry = new THREE.BufferGeometry();
  
  // Initialize with empty positions (468 landmarks * 3 components)
  const positions = new Float32Array(468 * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setDrawRange(0, 468);
  
  const material = new THREE.PointsMaterial({
    color: 0x00ffff,
    size: 0.3,
    sizeAttenuation: true
  });
  
  // Use points instead of mesh for reliability
  const points = new THREE.Points(geometry, material);
  points.position.set(0, 0, -15);
  points.scale.set(40, 40, 40);
  scene.add(points);
  
  // Also create line connections for wireframe effect
  const lineGeometry = new THREE.BufferGeometry();
  const linePositions = new Float32Array(468 * 3);
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x00ffff,
    transparent: true,
    opacity: 0.5
  });
  
  const lines = new THREE.LineLoop(geometry, lineMaterial);
  lines.position.set(0, 0, -15);
  lines.scale.set(40, 40, 40);
  scene.add(lines);
  
  // Add point light for glow
  const light = new THREE.PointLight(0x00ffff, 1, 100);
  light.position.set(0, 0, -15);
  scene.add(light);
  
  return {
    update: (landmarks) => {
      if (!landmarks) return;
      
      const positions = geometry.attributes.position.array;
      
      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        // Flip X for mirror, center the face, flip Y
        positions[i * 3] = -(lm.x - 0.5);
        positions[i * 3 + 1] = (lm.y - 0.5);
        positions[i * 3 + 2] = lm.z * 0.5;  // Reduce depth exaggeration
      }
      
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
}
