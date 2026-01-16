import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Creates an abstract geometric box scene that the viewer is inside of.
 */
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0f);

  const camera = new THREE.PerspectiveCamera(60, 1, 1, 1000);

  // Create the geometric box room
  createRoom(scene);

  // Face mesh will be added from main.js

  // Add floating geometric objects
  createFloatingObjects(scene);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
  scene.add(ambientLight);

  const pointLight1 = new THREE.PointLight(0x00ffff, 1, 500);
  pointLight1.position.set(0, 0, -100);
  scene.add(pointLight1);

  const pointLight2 = new THREE.PointLight(0xff00ff, 0.8, 500);
  pointLight2.position.set(-50, 30, -150);
  scene.add(pointLight2);

  const pointLight3 = new THREE.PointLight(0xffff00, 0.6, 500);
  pointLight3.position.set(50, -20, -200);
  scene.add(pointLight3);

  // Animate floating objects
  const floatingObjects = scene.children.filter((c) => c.userData.floating);

  function animateScene() {
    const time = performance.now() * 0.001;

    floatingObjects.forEach((obj, i) => {
      obj.rotation.x = time * 0.3 * (i % 2 ? 1 : -1);
      obj.rotation.y = time * 0.2 * (i % 3 ? 1 : -1);
      obj.position.y += Math.sin(time + i) * 0.02;
    });

    requestAnimationFrame(animateScene);
  }

  animateScene();

  return { renderer, scene, camera };
}

function createRectGrid(width, height, divisions, color) {
  const geometry = new THREE.BufferGeometry();
  const vertices = [];

  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const stepX = width / divisions;
  const stepY = height / divisions;

  // Vertical lines
  for (let i = 0; i <= divisions; i++) {
    const x = -halfWidth + i * stepX;
    vertices.push(x, -halfHeight, 0);
    vertices.push(x, halfHeight, 0);
  }

  // Horizontal lines
  for (let i = 0; i <= divisions; i++) {
    const y = -halfHeight + i * stepY;
    vertices.push(-halfWidth, y, 0);
    vertices.push(halfWidth, y, 0);
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.LineBasicMaterial({ color });
  return new THREE.LineSegments(geometry, material);
}

function createRoom(scene) {
  const roomSize = 300;
  const roomDepth = 400;

  // Create wireframe box for the room
  const roomGeometry = new THREE.BoxGeometry(roomSize, roomSize, roomDepth);
  const edges = new THREE.EdgesGeometry(roomGeometry);
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x00ffff,
    transparent: true,
    opacity: 0.3
  });
  const roomWireframe = new THREE.LineSegments(edges, lineMaterial);
  roomWireframe.position.z = -roomDepth / 2;
  scene.add(roomWireframe);

  const gridColor = 0xffff00;
  const gridColorDim = 0x444400;

  // Back wall grid
  const backGrid = new THREE.GridHelper(roomSize, 20, gridColor, gridColorDim);
  backGrid.rotation.x = Math.PI / 2;
  backGrid.position.z = -roomDepth;
  scene.add(backGrid);

  // Floor grid (rectangular)
  const floorGrid = createRectGrid(roomSize, roomDepth, 20, gridColor);
  floorGrid.rotation.x = -Math.PI / 2;
  floorGrid.position.y = -roomSize / 2;
  floorGrid.position.z = -roomDepth / 2;
  scene.add(floorGrid);

  // Ceiling grid (rectangular)
  const ceilingGrid = createRectGrid(roomSize, roomDepth, 20, gridColor);
  ceilingGrid.rotation.x = -Math.PI / 2;
  ceilingGrid.position.y = roomSize / 2;
  ceilingGrid.position.z = -roomDepth / 2;
  scene.add(ceilingGrid);

  // Left wall grid (rectangular)
  const leftGrid = createRectGrid(roomDepth, roomSize, 20, gridColor);
  leftGrid.rotation.y = Math.PI / 2;
  leftGrid.position.x = -roomSize / 2;
  leftGrid.position.z = -roomDepth / 2;
  scene.add(leftGrid);

  // Right wall grid (rectangular)
  const rightGrid = createRectGrid(roomDepth, roomSize, 20, gridColor);
  rightGrid.rotation.y = Math.PI / 2;
  rightGrid.position.x = roomSize / 2;
  rightGrid.position.z = -roomDepth / 2;
  scene.add(rightGrid);
}

function createCenterObject(scene) {
  const loader = new GLTFLoader();
  
  // Load a human head model
  loader.load(
    'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/LeePerrySmith/LeePerrySmith.glb',
    (gltf) => {
      const head = gltf.scene.children[0];
      
      // Create wireframe material
      const wireMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        wireframe: true
      });
      
      head.material = wireMaterial;
      head.scale.set(3, 3, 3);
      head.position.set(0, -5, -150);
      head.rotation.y = Math.PI;
      
      scene.add(head);
      
      // Add a point light for glow effect
      const innerLight = new THREE.PointLight(0x00ffff, 1, 200);
      innerLight.position.set(0, 0, -150);
      scene.add(innerLight);
    },
    undefined,
    (error) => {
      console.error('Error loading head model:', error);
      // Fallback to icosahedron if model fails to load
      const geometry = new THREE.IcosahedronGeometry(40, 1);
      const material = new THREE.MeshBasicMaterial({ color: 0x00ffff, wireframe: true });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(0, 0, -150);
      scene.add(mesh);
    }
  );
}

function createFloatingObjects(scene) {
  const geometries = [
    new THREE.OctahedronGeometry(15),
    new THREE.TetrahedronGeometry(12),
    new THREE.IcosahedronGeometry(10),
    new THREE.TorusGeometry(8, 3, 8, 16),
    new THREE.DodecahedronGeometry(10)
  ];

  const materials = [
    new THREE.MeshPhongMaterial({
      color: 0x00ffff,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    }),
    new THREE.MeshPhongMaterial({
      color: 0xff00ff,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    }),
    new THREE.MeshPhongMaterial({
      color: 0xffff00,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    }),
    new THREE.MeshPhongMaterial({
      color: 0x00ff00,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    }),
    new THREE.MeshPhongMaterial({
      color: 0xff6600,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    })
  ];

  // Scatter objects throughout the room
  for (let i = 0; i < 15; i++) {
    const geom = geometries[i % geometries.length];
    const mat = materials[i % materials.length];
    const mesh = new THREE.Mesh(geom, mat);

    mesh.position.set(
      (Math.random() - 0.5) * 200,
      (Math.random() - 0.5) * 200,
      -50 - Math.random() * 300
    );

    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );

    mesh.userData.floating = true;
    scene.add(mesh);
  }
}
