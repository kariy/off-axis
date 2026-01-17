import * as THREE from 'three';

// Finger landmark indices: [base, knuckle1, knuckle2, tip]
const FINGERS = {
  thumb:  [0, 1, 2, 3, 4],
  index:  [0, 5, 6, 7, 8],
  middle: [0, 9, 10, 11, 12],
  ring:   [0, 13, 14, 15, 16],
  pinky:  [0, 17, 18, 19, 20]
};

// Finger radii profiles (from base to tip)
const FINGER_RADII = {
  thumb:  [0.035, 0.032, 0.028, 0.025, 0.028],
  index:  [0.032, 0.026, 0.022, 0.020, 0.022],
  middle: [0.032, 0.027, 0.024, 0.021, 0.024],
  ring:   [0.030, 0.024, 0.021, 0.018, 0.021],
  pinky:  [0.026, 0.020, 0.017, 0.015, 0.018]
};

// Knuckle indices for palm construction
const PALM_KNUCKLES = [5, 9, 13, 17];

// Forearm settings
const FOREARM_LENGTH = 0.22; // Length of forearm segment
const FOREARM_RADII = [0.055, 0.050, 0.045, 0.040, 0.038]; // Tapers from elbow to wrist

function createSmoothFingerGeometry(tubularSegments = 32, radialSegments = 12) {
  // Create a template geometry that will be morphed per-frame
  // Start with a unit-length tube along Z axis
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0.25),
    new THREE.Vector3(0, 0, 0.5),
    new THREE.Vector3(0, 0, 0.75),
    new THREE.Vector3(0, 0, 1)
  ]);

  return new THREE.TubeGeometry(path, tubularSegments, 0.015, radialSegments, false);
}

function createFingertipGeometry(radius = 0.015, segments = 12) {
  // Hemisphere for fingertip
  return new THREE.SphereGeometry(radius, segments, segments, 0, Math.PI * 2, 0, Math.PI / 2);
}

function createPalmGeometry() {
  // Create a more detailed palm mesh
  // Will be updated dynamically based on landmarks
  const geometry = new THREE.BufferGeometry();

  // Palm is made of triangles connecting wrist to knuckles
  // Plus triangles filling the space between knuckles
  // Total: 8 triangles for a smooth palm
  const positions = new Float32Array(8 * 3 * 3); // 8 triangles, 3 vertices each, 3 components
  const normals = new Float32Array(8 * 3 * 3);

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

  return geometry;
}

function updateFingerMesh(mesh, landmarks, fingerIndices, radii, toVec) {
  if (!mesh.geometry.attributes.position) return;

  const positions = mesh.geometry.attributes.position.array;
  const tubularSegments = 16;
  const radialSegments = 8;

  // Get landmark positions
  const points = fingerIndices.map(i => toVec(landmarks[i]));

  // Create smooth curve through finger joints
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.3);

  // Generate tube geometry manually for better control
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  let vertexIndex = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const point = curve.getPointAt(t);

    // Interpolate radius along the finger
    const segmentIndex = Math.min(Math.floor(t * (radii.length - 1)), radii.length - 2);
    const segmentT = (t * (radii.length - 1)) - segmentIndex;
    const radius = THREE.MathUtils.lerp(radii[segmentIndex], radii[segmentIndex + 1], segmentT);

    // Slight bulge at knuckles
    const knuckleBulge = Math.sin(t * Math.PI * 4) * 0.002;
    const finalRadius = radius + knuckleBulge;

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);

      const x = point.x + finalRadius * (cos * normal.x + sin * binormal.x);
      const y = point.y + finalRadius * (cos * normal.y + sin * binormal.y);
      const z = point.z + finalRadius * (cos * normal.z + sin * binormal.z);

      positions[vertexIndex++] = x;
      positions[vertexIndex++] = y;
      positions[vertexIndex++] = z;
    }
  }

  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function createForearmGeometry() {
  const tubularSegments = 12;
  const radialSegments = 8;

  const geometry = new THREE.BufferGeometry();
  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = [];

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = a + radialSegments + 1;
      const c = a + 1;
      const d = b + 1;

      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(indices);

  return geometry;
}

function updateForearmMesh(mesh, landmarks, toVec) {
  if (!mesh.geometry.attributes.position) return;

  const positions = mesh.geometry.attributes.position.array;
  const tubularSegments = 12;
  const radialSegments = 8;

  // Get wrist position
  const wrist = toVec(landmarks[0]);

  // Calculate hand direction (from wrist toward middle finger base)
  const middleBase = toVec(landmarks[9]);
  const handDirection = new THREE.Vector3().subVectors(middleBase, wrist).normalize();

  // Forearm extends opposite to hand direction
  const forearmDirection = handDirection.clone().negate();

  // Calculate forearm end point (elbow area)
  const forearmEnd = wrist.clone().add(forearmDirection.clone().multiplyScalar(FOREARM_LENGTH));

  // Create points along forearm
  const forearmPoints = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const point = new THREE.Vector3().lerpVectors(forearmEnd, wrist, t);
    forearmPoints.push(point);
  }

  // Create smooth curve through forearm
  const curve = new THREE.CatmullRomCurve3(forearmPoints, false, 'catmullrom', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  let vertexIndex = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const point = curve.getPointAt(t);

    // Interpolate radius along the forearm
    const segmentIndex = Math.min(Math.floor(t * (FOREARM_RADII.length - 1)), FOREARM_RADII.length - 2);
    const segmentT = (t * (FOREARM_RADII.length - 1)) - segmentIndex;
    const radius = THREE.MathUtils.lerp(FOREARM_RADII[segmentIndex], FOREARM_RADII[segmentIndex + 1], segmentT);

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);

      const x = point.x + radius * (cos * normal.x + sin * binormal.x);
      const y = point.y + radius * (cos * normal.y + sin * binormal.y);
      const z = point.z + radius * (cos * normal.z + sin * binormal.z);

      positions[vertexIndex++] = x;
      positions[vertexIndex++] = y;
      positions[vertexIndex++] = z;
    }
  }

  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

function updatePalmMesh(mesh, landmarks, toVec) {
  const positions = mesh.geometry.attributes.position.array;

  const wrist = toVec(landmarks[0]);
  const knuckles = PALM_KNUCKLES.map(i => toVec(landmarks[i]));

  // Calculate palm center for better triangulation
  const palmCenter = new THREE.Vector3();
  palmCenter.add(wrist);
  knuckles.forEach(k => palmCenter.add(k));
  palmCenter.divideScalar(5);

  // Offset palm center slightly forward (toward fingers)
  const forward = new THREE.Vector3().subVectors(knuckles[1], wrist).normalize();
  palmCenter.add(forward.multiplyScalar(0.02));

  let idx = 0;

  // Create triangles from wrist to palm center
  for (let i = 0; i < 2; i++) {
    // Wrist -> knuckle[i] -> palmCenter
    positions[idx++] = wrist.x;
    positions[idx++] = wrist.y;
    positions[idx++] = wrist.z;

    positions[idx++] = knuckles[i].x;
    positions[idx++] = knuckles[i].y;
    positions[idx++] = knuckles[i].z;

    positions[idx++] = palmCenter.x;
    positions[idx++] = palmCenter.y;
    positions[idx++] = palmCenter.z;
  }

  // Triangles from palm center to knuckles
  for (let i = 0; i < knuckles.length - 1; i++) {
    positions[idx++] = palmCenter.x;
    positions[idx++] = palmCenter.y;
    positions[idx++] = palmCenter.z;

    positions[idx++] = knuckles[i].x;
    positions[idx++] = knuckles[i].y;
    positions[idx++] = knuckles[i].z;

    positions[idx++] = knuckles[i + 1].x;
    positions[idx++] = knuckles[i + 1].y;
    positions[idx++] = knuckles[i + 1].z;
  }

  // Wrist side triangles
  positions[idx++] = wrist.x;
  positions[idx++] = wrist.y;
  positions[idx++] = wrist.z;

  positions[idx++] = palmCenter.x;
  positions[idx++] = palmCenter.y;
  positions[idx++] = palmCenter.z;

  positions[idx++] = knuckles[2].x;
  positions[idx++] = knuckles[2].y;
  positions[idx++] = knuckles[2].z;

  positions[idx++] = wrist.x;
  positions[idx++] = wrist.y;
  positions[idx++] = wrist.z;

  positions[idx++] = knuckles[2].x;
  positions[idx++] = knuckles[2].y;
  positions[idx++] = knuckles[2].z;

  positions[idx++] = knuckles[3].x;
  positions[idx++] = knuckles[3].y;
  positions[idx++] = knuckles[3].z;

  // Close the thumb side
  positions[idx++] = wrist.x;
  positions[idx++] = wrist.y;
  positions[idx++] = wrist.z;

  positions[idx++] = knuckles[3].x;
  positions[idx++] = knuckles[3].y;
  positions[idx++] = knuckles[3].z;

  positions[idx++] = palmCenter.x;
  positions[idx++] = palmCenter.y;
  positions[idx++] = palmCenter.z;

  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export function createHandMesh(scene) {
  const maxHands = 2;

  const handsGroup = new THREE.Group();
  handsGroup.position.set(0, 0, -5);
  handsGroup.scale.set(40, 40, 40);
  scene.add(handsGroup);

  // White material for hands
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide
  });

  // Slightly different material for fingertips
  const tipMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.5
  });

  // Create hand meshes
  const hands = [];
  const fingerNames = ['thumb', 'index', 'middle', 'ring', 'pinky'];

  for (let h = 0; h < maxHands; h++) {
    const hand = {
      fingers: {},
      fingertips: {},
      palm: null,
      forearm: null
    };

    // Create finger tubes (reduced segments for performance)
    for (const name of fingerNames) {
      const tubularSegments = 16;
      const radialSegments = 8;

      // Create tube geometry with proper vertex count
      const fingerGeometry = new THREE.BufferGeometry();
      const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
      const positions = new Float32Array(vertexCount * 3);
      const normals = new Float32Array(vertexCount * 3);
      const indices = [];

      // Generate indices for tube
      for (let i = 0; i < tubularSegments; i++) {
        for (let j = 0; j < radialSegments; j++) {
          const a = i * (radialSegments + 1) + j;
          const b = a + radialSegments + 1;
          const c = a + 1;
          const d = b + 1;

          indices.push(a, b, c);
          indices.push(b, d, c);
        }
      }

      fingerGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      fingerGeometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      fingerGeometry.setIndex(indices);

      const fingerMesh = new THREE.Mesh(fingerGeometry, skinMaterial);
      fingerMesh.visible = false;
      handsGroup.add(fingerMesh);
      hand.fingers[name] = fingerMesh;

      // Create fingertip cap (reduced segments for performance)
      const tipGeometry = new THREE.SphereGeometry(FINGER_RADII[name][4], 6, 6);
      const tipMesh = new THREE.Mesh(tipGeometry, tipMaterial);
      tipMesh.visible = false;
      handsGroup.add(tipMesh);
      hand.fingertips[name] = tipMesh;
    }

    // Create palm
    const palmGeometry = createPalmGeometry();
    const palmMesh = new THREE.Mesh(palmGeometry, skinMaterial);
    palmMesh.visible = false;
    handsGroup.add(palmMesh);
    hand.palm = palmMesh;

    // Create back of palm (for double-sided visibility)
    const palmBackGeometry = createPalmGeometry();
    const palmBackMesh = new THREE.Mesh(palmBackGeometry, skinMaterial);
    palmBackMesh.visible = false;
    handsGroup.add(palmBackMesh);
    hand.palmBack = palmBackMesh;

    // Create forearm
    const forearmGeometry = createForearmGeometry();
    const forearmMesh = new THREE.Mesh(forearmGeometry, skinMaterial);
    forearmMesh.visible = false;
    handsGroup.add(forearmMesh);
    hand.forearm = forearmMesh;

    hands.push(hand);
  }

  // Add lights for the hands
  const light1 = new THREE.PointLight(0xffffff, 1.0, 2);
  light1.position.set(0, 0.3, 0.2);
  handsGroup.add(light1);

  const light2 = new THREE.PointLight(0xffffff, 0.5, 2);
  light2.position.set(0, -0.2, 0.3);
  handsGroup.add(light2);

  return {
    update: (handsLandmarks) => {
      // Hide all
      hands.forEach(hand => {
        Object.values(hand.fingers).forEach(f => f.visible = false);
        Object.values(hand.fingertips).forEach(t => t.visible = false);
        hand.palm.visible = false;
        hand.palmBack.visible = false;
        hand.forearm.visible = false;
      });

      if (!handsLandmarks) return;

      for (let h = 0; h < handsLandmarks.length && h < maxHands; h++) {
        const landmarks = handsLandmarks[h];
        const hand = hands[h];

        // Helper to convert landmark to Vector3
        const toVec = (lm) => new THREE.Vector3(
          -(lm.x - 0.5),
          (lm.y - 0.5),
          lm.z * 0.5
        );

        // Update each finger
        for (const name of fingerNames) {
          const fingerMesh = hand.fingers[name];
          const fingerIndices = FINGERS[name];
          const radii = FINGER_RADII[name];

          updateFingerMesh(fingerMesh, landmarks, fingerIndices, radii, toVec);
          fingerMesh.visible = true;

          // Update fingertip position
          const tipLandmark = landmarks[fingerIndices[fingerIndices.length - 1]];
          const tipPos = toVec(tipLandmark);

          // Get direction from second-to-last to last joint for tip orientation
          const prevLandmark = landmarks[fingerIndices[fingerIndices.length - 2]];
          const prevPos = toVec(prevLandmark);
          const tipDirection = new THREE.Vector3().subVectors(tipPos, prevPos).normalize();

          // Position tip slightly beyond the last joint
          const tipMesh = hand.fingertips[name];
          tipMesh.position.copy(tipPos).add(tipDirection.multiplyScalar(radii[4] * 0.5));
          tipMesh.visible = true;
        }

        // Update palm
        updatePalmMesh(hand.palm, landmarks, toVec);
        hand.palm.visible = true;

        // Update back of palm (offset slightly)
        updatePalmMesh(hand.palmBack, landmarks, toVec);
        hand.palmBack.visible = true;

        // Update forearm
        updateForearmMesh(hand.forearm, landmarks, toVec);
        hand.forearm.visible = true;
      }
    }
  };
}
