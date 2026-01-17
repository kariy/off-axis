import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import Delaunator from 'delaunator';

// Face outline connections only (face oval, eyes, eyebrows, nose, lips)
const FACE_CONNECTIONS = [
  // Face oval
  [10, 338], [338, 297], [297, 332], [332, 284], [284, 251], [251, 389], [389, 356],
  [356, 454], [454, 323], [323, 361], [361, 288], [288, 397], [397, 365], [365, 379],
  [379, 378], [378, 400], [400, 377], [377, 152], [152, 148], [148, 176], [176, 149],
  [149, 150], [150, 136], [136, 172], [172, 58], [58, 132], [132, 93], [93, 234],
  [234, 127], [127, 162], [162, 21], [21, 54], [54, 103], [103, 67], [67, 109], [109, 10],
  // Left eyebrow
  [66, 105], [105, 63], [63, 70], [70, 46], [46, 53], [53, 52], [52, 65],
  // Right eyebrow
  [296, 334], [334, 293], [293, 300], [300, 276], [276, 283], [283, 282], [282, 295],
  // Left eye
  [33, 7], [7, 163], [163, 144], [144, 145], [145, 153], [153, 154], [154, 155],
  [155, 133], [133, 173], [173, 157], [157, 158], [158, 159], [159, 160], [160, 161],
  [161, 246], [246, 33],
  // Right eye
  [263, 249], [249, 390], [390, 373], [373, 374], [374, 380], [380, 381], [381, 382],
  [382, 362], [362, 398], [398, 384], [384, 385], [385, 386], [386, 387], [387, 388],
  [388, 466], [466, 263],
  // Nose
  [168, 6], [6, 197], [197, 195], [195, 5], [5, 4], [4, 1], [1, 19],
  [19, 94], [94, 2], [2, 164], [164, 0], [0, 11], [11, 12], [12, 13], [13, 14],
  [14, 15], [15, 16], [16, 17], [17, 18], [18, 200], [200, 199], [199, 175], [175, 152],
  // Lips outer
  [61, 146], [146, 91], [91, 181], [181, 84], [84, 17], [17, 314], [314, 405],
  [405, 321], [321, 375], [375, 291], [291, 61],
  // Lips inner
  [78, 95], [95, 88], [88, 178], [178, 87], [87, 14], [14, 317], [317, 402],
  [402, 318], [318, 324], [324, 308], [308, 78]
];

// Will be computed using Delaunay triangulation
let trianglesComputed = false;

export function createFaceMesh(scene, video) {
  // Create video texture
  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.format = THREE.RGBAFormat;

  // Create geometry for textured face mesh
  const meshGeometry = new THREE.BufferGeometry();
  const meshPositions = new Float32Array(468 * 3);
  const meshUvs = new Float32Array(468 * 2);
  meshGeometry.setAttribute('position', new THREE.BufferAttribute(meshPositions, 3));
  meshGeometry.setAttribute('uv', new THREE.BufferAttribute(meshUvs, 2));

  // Material with video texture
  const meshMaterial = new THREE.MeshBasicMaterial({
    map: videoTexture,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1.0
  });

  const faceMesh = new THREE.Mesh(meshGeometry, meshMaterial);
  faceMesh.position.set(0, 0, -5);
  faceMesh.scale.set(40, 40, 40);
  scene.add(faceMesh);

  // Create geometry for face points (overlay)
  const pointsGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(468 * 3);
  pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Solid points for face surface visualization
  const pointsMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.035,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.8,
    depthTest: false
  });

  const points = new THREE.Points(pointsGeometry, pointsMaterial);
  points.position.set(0, 0, -5);
  points.scale.set(40, 40, 40);
  points.renderOrder = 1;
  scene.add(points);

  // Create thick line segments for face wireframe using Line2
  const lineGeometry = new LineGeometry();
  const initialPositions = new Array(FACE_CONNECTIONS.length * 2 * 3).fill(0);
  lineGeometry.setPositions(initialPositions);

  const lineMaterial = new LineMaterial({
    color: 0xffffff,
    linewidth: 1,
    resolution: new THREE.Vector2(window.innerWidth, window.innerHeight),
    transparent: true,
    opacity: 0.8,
    depthTest: false
  });

  const lines = new Line2(lineGeometry, lineMaterial);
  lines.position.set(0, 0, -5);
  lines.scale.set(40, 40, 40);
  lines.computeLineDistances();
  lines.renderOrder = 2;
  scene.add(lines);

  // Update resolution on window resize
  window.addEventListener('resize', () => {
    lineMaterial.resolution.set(window.innerWidth, window.innerHeight);
  });

  // Add point light
  const light = new THREE.PointLight(0xffffff, 1, 100);
  light.position.set(0, 0, -15);
  scene.add(light);

  return {
    update: (landmarks) => {
      if (!landmarks) return;

      // Compute Delaunay triangulation on first frame
      if (!trianglesComputed) {
        // Create 2D points array for Delaunay (using x, y coordinates)
        const points2D = [];
        for (let i = 0; i < landmarks.length; i++) {
          points2D.push(landmarks[i].x, landmarks[i].y);
        }

        // Compute Delaunay triangulation
        const delaunay = new Delaunator(points2D);
        meshGeometry.setIndex(Array.from(delaunay.triangles));
        trianglesComputed = true;
      }

      // Update mesh positions and UVs
      const meshPos = meshGeometry.attributes.position.array;
      const meshUv = meshGeometry.attributes.uv.array;

      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        // 3D position
        meshPos[i * 3] = -(lm.x - 0.5);
        meshPos[i * 3 + 1] = (lm.y - 0.5);
        meshPos[i * 3 + 2] = lm.z * 0.5;

        // UV coordinates (flip X to match mirrored webcam)
        meshUv[i * 2] = 1 - lm.x;
        meshUv[i * 2 + 1] = 1 - lm.y;
      }
      meshGeometry.attributes.position.needsUpdate = true;
      meshGeometry.attributes.uv.needsUpdate = true;

      // Update point positions
      const pointPositions = pointsGeometry.attributes.position.array;
      for (let i = 0; i < landmarks.length; i++) {
        const lm = landmarks[i];
        pointPositions[i * 3] = -(lm.x - 0.5);
        pointPositions[i * 3 + 1] = (lm.y - 0.5);
        pointPositions[i * 3 + 2] = lm.z * 0.5;
      }
      pointsGeometry.attributes.position.needsUpdate = true;

      // Update line positions
      const linePositions = [];
      for (let i = 0; i < FACE_CONNECTIONS.length; i++) {
        const [a, b] = FACE_CONNECTIONS[i];
        const lmA = landmarks[a];
        const lmB = landmarks[b];

        linePositions.push(
          -(lmA.x - 0.5), (lmA.y - 0.5), lmA.z * 0.5,
          -(lmB.x - 0.5), (lmB.y - 0.5), lmB.z * 0.5
        );
      }
      lineGeometry.setPositions(linePositions);
    }
  };
}
