import * as THREE from "three";

const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: true,
  powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.05));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x03080f, 0.03);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 0.8, 11);

const clock = new THREE.Clock();
const pointer = new THREE.Vector2();
const rayTarget = new THREE.Vector3();
let targetBoost = 0;
let boost = 0;
let calm = false;
let frameCount = 0;
let fpsTime = performance.now();
let activeScene = 0;
let blendedScene = 0;

const coreStatus = document.querySelector("#coreStatus");
const fpsReadout = document.querySelector("#fpsReadout");
const sceneName = document.querySelector("#sceneName");
const progressBar = document.querySelector(".chapter-progress i");
const chapters = [...document.querySelectorAll("[data-scene]")];
const dialLinks = [...document.querySelectorAll(".scene-dial a")];

const scenePresets = [
  {
    name: "Car Entry",
    fog: "#05070d",
    a: "#43f5ff",
    b: "#ff4b8d",
    c: "#ffc35a",
    z: 9.8,
    y: 0.45,
    scale: 1,
    particleSpeed: 2.2,
    ringSpread: 1,
    tunnel: 1,
    debris: 1
  },
  {
    name: "Runway Gate",
    fog: "#050718",
    a: "#6effff",
    b: "#ff3d9a",
    c: "#75ffaf",
    z: 8.5,
    y: 0.25,
    scale: 1.2,
    particleSpeed: 5.2,
    ringSpread: 1.45,
    tunnel: 1.7,
    debris: 1.6
  },
  {
    name: "Sky Climb",
    fog: "#102746",
    a: "#8bdcff",
    b: "#ffc35a",
    c: "#ffffff",
    z: 11.2,
    y: 1.4,
    scale: 1.08,
    particleSpeed: 2.6,
    ringSpread: 0.9,
    tunnel: 0.85,
    debris: 0.75
  },
  {
    name: "Space Arrival",
    fog: "#020812",
    a: "#85a7ff",
    b: "#43f5ff",
    c: "#ffffff",
    z: 13.5,
    y: 1.25,
    scale: 0.82,
    particleSpeed: 1.35,
    ringSpread: 1.95,
    tunnel: 0.72,
    debris: 0.7
  },
  {
    name: "Aura Field",
    fog: "#09050f",
    a: "#ffffff",
    b: "#43f5ff",
    c: "#ff4b8d",
    z: 7.6,
    y: 0,
    scale: 1.55,
    particleSpeed: 8,
    ringSpread: 2.35,
    tunnel: 2.4,
    debris: 2.6
  }
];

if (window.location.hash === "#sequence") {
  history.replaceState(null, "", "#chapter-1");
}

if (window.location.hash === "#systems") {
  history.replaceState(null, "", "#chapter-3");
}

const palette = {
  cyan: new THREE.Color("#43f5ff"),
  rose: new THREE.Color("#ff4b8d"),
  amber: new THREE.Color("#ffc35a"),
  green: new THREE.Color("#75ffaf")
};

const world = new THREE.Group();
const portalGroup = new THREE.Group();
const tunnelGroup = new THREE.Group();
const shardGroup = new THREE.Group();
const beamGroup = new THREE.Group();
const launchBayGroup = new THREE.Group();
const forgeGroup = new THREE.Group();
const orbitGroup = new THREE.Group();
const crystalGroup = new THREE.Group();
world.add(launchBayGroup, portalGroup, tunnelGroup, shardGroup, beamGroup, forgeGroup, orbitGroup, crystalGroup);
scene.add(world);

const nebulaUniforms = {
  uTime: { value: 0 },
  uColorA: { value: new THREE.Color(scenePresets[0].a) },
  uColorB: { value: new THREE.Color(scenePresets[0].b) },
  uIntensity: { value: 0.9 }
};

const nebula = new THREE.Mesh(
  new THREE.SphereGeometry(82, 28, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: nebulaUniforms,
    vertexShader: `
      varying vec3 vPos;
      varying vec2 vUv;
      void main() {
        vPos = position;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vPos;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }

      void main() {
        vec2 p = vUv * 6.0;
        float n = noise(p + uTime * 0.035) + 0.5 * noise(p * 2.2 - uTime * 0.05);
        float core = smoothstep(0.18, 0.9, n);
        vec3 color = mix(uColorA, uColorB, vUv.x + sin(uTime * 0.12) * 0.18);
        float vignette = smoothstep(0.85, 0.22, distance(vUv, vec2(0.5)));
        gl_FragColor = vec4(color * core * uIntensity, (0.18 + core * 0.38) * vignette);
      }
    `
  })
);
scene.add(nebula);

function makeEmissiveMaterial(color, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.2,
    metalness: 0.55,
    roughness: 0.2,
    transparent: true,
    opacity
  });
}

function makeBasicGlow(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
}

function markBaseOpacity(object) {
  object.traverse(child => {
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach(material => {
        material.transparent = true;
        material.userData.baseOpacity = material.opacity;
      });
    }
  });
}

function setGroupOpacity(group, opacity) {
  if (Math.abs((group.userData.lastOpacity ?? -1) - opacity) < 0.012) {
    group.visible = opacity > 0.015;
    return;
  }
  group.userData.lastOpacity = opacity;
  group.visible = opacity > 0.015;
  group.traverse(child => {
    if (!child.material) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach(material => {
      material.opacity = (material.userData.baseOpacity ?? 1) * opacity;
    });
  });
}

function sceneWeight(index) {
  const weight = Math.max(0, 1 - Math.abs(blendedScene - index));
  return weight * weight * weight;
}

function buildLaunchBay() {
  const roadMaterial = new THREE.MeshStandardMaterial({
    color: "#080b12",
    emissive: "#102a3d",
    emissiveIntensity: 0.55,
    metalness: 0.3,
    roughness: 0.38,
    transparent: true,
    opacity: 0.96
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 42, 1, 1), roadMaterial);
  road.rotation.x = -Math.PI * 0.5;
  road.position.set(0, -2.72, -11);
  launchBayGroup.add(road);

  const floorMaterial = makeBasicGlow("#43f5ff", 0.38);
  for (let i = -8; i <= 8; i += 1) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 34), floorMaterial.clone());
    line.position.set(i * 0.8, -2.7, -10);
    launchBayGroup.add(line);
  }
  for (let i = 0; i < 20; i += 1) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(14, 0.018, 0.025), floorMaterial.clone());
    line.position.set(0, -2.68, -26 + i * 1.55);
    launchBayGroup.add(line);
  }
  for (let i = 0; i < 13; i += 1) {
    const height = 1.6 + Math.random() * 3.4;
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.28, height, 0.42), makeEmissiveMaterial(i % 2 ? "#43f5ff" : "#75ffaf", 0.86));
    const right = left.clone();
    left.position.set(-5.8 - Math.random() * 1.2, -1.8 + height * 0.5, -4 - i * 2.1);
    right.position.set(5.8 + Math.random() * 1.2, -1.8 + height * 0.5, -4 - i * 2.1);
    launchBayGroup.add(left, right);
  }

  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 4.25), makeEmissiveMaterial("#0b1119", 0.96));
  body.position.y = -1.95;
  body.material.emissive = new THREE.Color("#15364d");
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.35), makeEmissiveMaterial("#43f5ff", 0.5));
  cabin.position.set(0, -1.55, -0.35);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.28, 1.35, 4), makeEmissiveMaterial("#101823", 0.9));
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, -1.95, -2.72);
  car.add(body, cabin, nose);
  for (const x of [-1.12, 1.12]) {
    for (const z of [-1.38, 1.32]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 10, 22), makeEmissiveMaterial("#05080d", 0.94));
      wheel.rotation.y = Math.PI * 0.5;
      wheel.position.set(x, -2.18, z);
      car.add(wheel);
    }
  }
  for (const x of [-0.62, 0.62]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.08), makeBasicGlow("#eaffff", 0.9));
    headlight.position.set(x, -1.88, -3.42);
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.18, 7.4, 10), makeBasicGlow("#43f5ff", 0.22));
    trail.rotation.x = Math.PI * 0.5;
    trail.position.set(x, -1.88, -7.2);
    car.add(headlight, trail);
  }
  car.position.set(0.25, 0, -4.6);
  car.rotation.y = -0.08;
  launchBayGroup.add(car);

  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(48, 14), makeBasicGlow("#121b2b", 0.62));
  horizon.position.set(0, 2.4, -28);
  launchBayGroup.add(horizon);
  markBaseOpacity(launchBayGroup);
}

function buildForge() {
  const skyUniforms = {
    uTime: { value: 0 },
    uColorA: { value: new THREE.Color("#8bdcff") },
    uColorB: { value: new THREE.Color("#ffc35a") }
  };
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 26, 22, 10),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin((p.x + uTime * 0.35) * 0.28) * 0.32 + cos((p.y - uTime * 0.18) * 0.46) * 0.24;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float clouds = sin(vUv.x * 22.0 + uTime * 0.35) * sin(vUv.y * 12.0 - uTime * 0.22);
          float glow = smoothstep(-0.2, 0.92, clouds);
          vec3 color = mix(uColorA * 0.45, uColorB * 1.15, smoothstep(0.45, 1.0, vUv.y));
          color = mix(color, vec3(1.0), glow * 0.42);
          gl_FragColor = vec4(color, 0.32 + glow * 0.2);
        }
      `
    })
  );
  skyPlane.rotation.x = -Math.PI * 0.5;
  skyPlane.position.set(0, -2.4, -12);
  forgeGroup.add(skyPlane);

  const cloudMaterial = makeEmissiveMaterial("#dff8ff", 0.54);
  cloudMaterial.roughness = 0.82;
  for (let i = 0; i < 18; i += 1) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(0.7 + Math.random() * 1.4, 10, 6), cloudMaterial.clone());
    cloud.scale.set(1.9 + Math.random() * 2.6, 0.22 + Math.random() * 0.22, 0.56 + Math.random());
    cloud.position.set((Math.random() - 0.5) * 24, -1.8 + Math.random() * 5.4, -4 - Math.random() * 24);
    forgeGroup.add(cloud);
  }
  for (let i = 0; i < 7; i += 1) {
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.12, 10 + Math.random() * 8, 8), makeBasicGlow(i % 2 ? "#8bdcff" : "#ffffff", 0.32));
    trail.position.set((Math.random() - 0.5) * 16, -0.5 + Math.random() * 3.6, -5 - Math.random() * 18);
    trail.rotation.z = (Math.random() - 0.5) * 0.4;
    forgeGroup.add(trail);
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 20), makeBasicGlow("#ffc35a", 0.78));
  sun.position.set(-6.8, 4.2, -16);
  forgeGroup.add(sun);
  forgeGroup.userData.lavaUniforms = skyUniforms;
  markBaseOpacity(forgeGroup);
}

function buildOrbit() {
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 30, 18),
    new THREE.MeshStandardMaterial({
      color: "#17345f",
      emissive: "#43f5ff",
      emissiveIntensity: 0.42,
      metalness: 0.1,
      roughness: 0.55,
      transparent: true,
      opacity: 1
    })
  );
  planet.position.set(2.6, -0.25, -7.4);
  orbitGroup.add(planet);
  for (let i = 0; i < 5; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3 + i * 0.42, 0.012, 8, 180), makeBasicGlow(i % 2 ? "#85a7ff" : "#43f5ff", 0.44));
    ring.position.copy(planet.position);
    ring.rotation.set(Math.PI * 0.55, 0.22 + i * 0.06, 0.1);
    orbitGroup.add(ring);
  }
  for (let i = 0; i < 12; i += 1) {
    const sat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.16), makeEmissiveMaterial("#ffffff", 0.8));
    sat.userData.angle = (i / 18) * Math.PI * 2;
    sat.userData.radius = 4.1 + Math.random() * 3.4;
    sat.position.z = -7;
    orbitGroup.add(sat);
  }
  markBaseOpacity(orbitGroup);
}

function buildCrystals() {
  for (let i = 0; i < 24; i += 1) {
    const height = 0.9 + Math.random() * 3.2;
    const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.25 + Math.random() * 0.2, height, 5), makeEmissiveMaterial(i % 2 ? "#ffffff" : "#43f5ff", 0.72));
    const angle = (i / 36) * Math.PI * 2;
    const radius = 1.5 + Math.random() * 6.2;
    crystal.position.set(Math.cos(angle) * radius, -2.2 + height * 0.5, -6 + Math.sin(angle) * radius);
    crystal.rotation.set(Math.random() * 0.2, angle, Math.random() * 0.3);
    crystal.userData.pulse = Math.random() * Math.PI * 2;
    crystalGroup.add(crystal);
  }
  for (let i = 0; i < 10; i += 1) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 12, 8), makeBasicGlow(i % 2 ? "#ff4b8d" : "#43f5ff", 0.38));
    pillar.position.set((Math.random() - 0.5) * 12, 2, -4 - Math.random() * 10);
    crystalGroup.add(pillar);
  }
  markBaseOpacity(crystalGroup);
}

buildLaunchBay();
buildForge();
buildOrbit();
buildCrystals();

function makeRing(radius, tube, color, z, segments = 160) {
  const geometry = new THREE.TorusGeometry(radius, tube, 18, segments);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.85,
    metalness: 0.62,
    roughness: 0.14
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = z;
  mesh.userData.baseRadius = radius;
  mesh.userData.baseZ = z;
  portalGroup.add(mesh);
  return mesh;
}

const rings = [
  makeRing(3.45, 0.036, palette.cyan, -2.2),
  makeRing(2.78, 0.024, palette.rose, -1.58),
  makeRing(2.12, 0.019, palette.amber, -0.96),
  makeRing(1.48, 0.015, palette.green, -0.38),
  makeRing(4.18, 0.012, palette.cyan, -3.05),
  makeRing(4.92, 0.01, palette.rose, -3.92)
];

const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.2, 5),
  new THREE.MeshStandardMaterial({
    color: "#dffeff",
    emissive: "#43f5ff",
    emissiveIntensity: 1.8,
    metalness: 0.32,
    roughness: 0.06,
    transparent: true,
    opacity: 0.9,
    wireframe: true
  })
);
portalGroup.add(core);

const innerCore = new THREE.Mesh(
  new THREE.DodecahedronGeometry(0.68, 1),
  new THREE.MeshStandardMaterial({
    color: "#ffffff",
    emissive: "#ffc35a",
    emissiveIntensity: 2.2,
    metalness: 0.12,
    roughness: 0.18,
    transparent: true,
    opacity: 0.56
  })
);
portalGroup.add(innerCore);

for (let i = 0; i < 18; i += 1) {
  const geometry = new THREE.TorusGeometry(4.15 + i * 0.05, 0.011, 8, 84);
  const material = new THREE.MeshBasicMaterial({
    color: i % 3 === 0 ? palette.cyan : i % 3 === 1 ? palette.rose : palette.amber,
    transparent: true,
    opacity: 0.07 + (i % 5) * 0.016,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ring = new THREE.Mesh(geometry, material);
  ring.position.z = -i * 1.2 - 3.5;
  ring.rotation.z = i * 0.16;
  ring.userData.baseOpacity = material.opacity;
  tunnelGroup.add(ring);
}

for (let i = 0; i < 16; i += 1) {
  const geometry = new THREE.CylinderGeometry(0.012, 0.012, 7 + Math.random() * 8, 6);
  const material = new THREE.MeshBasicMaterial({
    color: i % 2 ? palette.cyan : palette.rose,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const beam = new THREE.Mesh(geometry, material);
  const angle = (i / 16) * Math.PI * 2;
  const radius = 3.8 + Math.random() * 4.8;
  beam.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.62, -12 - Math.random() * 24);
  beam.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, angle);
  beam.userData = { angle, radius, speed: 0.2 + Math.random() * 0.6 };
  beamGroup.add(beam);
}

const particleCount = 720;
const particleGeometry = new THREE.BufferGeometry();
const positions = new Float32Array(particleCount * 3);
const colors = new Float32Array(particleCount * 3);
const seeds = new Float32Array(particleCount);

for (let i = 0; i < particleCount; i += 1) {
  const i3 = i * 3;
  const radius = 2.5 + Math.random() * 22;
  const angle = Math.random() * Math.PI * 2;
  positions[i3] = Math.cos(angle) * radius;
  positions[i3 + 1] = (Math.random() - 0.5) * 13;
  positions[i3 + 2] = -Math.random() * 86 + 14;
  seeds[i] = Math.random();

  const color = [palette.cyan, palette.rose, palette.amber, palette.green][Math.floor(Math.random() * 4)];
  colors[i3] = color.r;
  colors[i3 + 1] = color.g;
  colors[i3 + 2] = color.b;
}

particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
particleGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

const particles = new THREE.Points(
  particleGeometry,
  new THREE.PointsMaterial({
    size: 0.058,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
);
scene.add(particles);

for (let i = 0; i < 36; i += 1) {
  const shape = i % 4 === 0 ? new THREE.OctahedronGeometry(0.08 + Math.random() * 0.16, 0) : new THREE.ConeGeometry(Math.random() * 0.08 + 0.03, Math.random() * 0.9 + 0.25, 3);
  const material = new THREE.MeshStandardMaterial({
    color: i % 3 === 0 ? "#43f5ff" : i % 3 === 1 ? "#ffc35a" : "#ff4b8d",
    emissive: i % 2 ? "#43f5ff" : "#ff4b8d",
    emissiveIntensity: 0.75,
    metalness: 0.9,
    roughness: 0.2
  });
  const shard = new THREE.Mesh(shape, material);
  shard.position.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 10, -Math.random() * 48 + 8);
  shard.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  shard.userData = {
    spin: new THREE.Vector3(Math.random() * 0.9, Math.random() * 1.1, Math.random() * 0.8),
    drift: Math.random() * 0.6 + 0.35
  };
  shardGroup.add(shard);
}

markBaseOpacity(portalGroup);
markBaseOpacity(tunnelGroup);
markBaseOpacity(beamGroup);
markBaseOpacity(shardGroup);

const ambient = new THREE.AmbientLight(0x8fb8ff, 0.42);
scene.add(ambient);

const keyLight = new THREE.PointLight(0x43f5ff, 110, 36);
keyLight.position.set(-3.4, 2.6, 4.6);
scene.add(keyLight);

const rimLight = new THREE.PointLight(0xff4b8d, 76, 32);
rimLight.position.set(4.4, -2.2, 3.8);
scene.add(rimLight);

const pulseLight = new THREE.PointLight(0xffc35a, 56, 26);
scene.add(pulseLight);

function mixColor(key, offset = 0) {
  const from = scenePresets[Math.max(0, Math.min(scenePresets.length - 1, Math.floor(blendedScene + offset)))];
  const to = scenePresets[Math.max(0, Math.min(scenePresets.length - 1, Math.ceil(blendedScene + offset)))];
  const t = THREE.MathUtils.smoothstep(blendedScene % 1, 0, 1);
  return new THREE.Color(from[key]).lerp(new THREE.Color(to[key]), t);
}

function currentPresetValue(key) {
  const from = scenePresets[Math.floor(blendedScene)];
  const to = scenePresets[Math.ceil(blendedScene)];
  const t = THREE.MathUtils.smoothstep(blendedScene % 1, 0, 1);
  return THREE.MathUtils.lerp(from[key], to[key], t);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function updatePointer(event) {
  pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
}

function updateActiveScene() {
  const pageMax = Math.max(document.body.scrollHeight - window.innerHeight, 1);
  const progress = window.scrollY / pageMax;
  const rawScene = progress * (scenePresets.length - 1);
  activeScene = Math.round(rawScene);
  progressBar.style.setProperty("--progress", `${progress * 100}%`);
  sceneName.textContent = scenePresets[activeScene].name;
  dialLinks.forEach((link, index) => link.style.background = index === activeScene ? "var(--cyan)" : "rgba(255,255,255,0.12)");
}

function scrollToHashTarget() {
  const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
  if (!target) return;
  const top = target.getBoundingClientRect().top + window.scrollY;
  document.documentElement.scrollTop = top;
  document.body.scrollTop = top;
  window.scrollTo(0, top);
  if (target.dataset.scene) {
    activeScene = Number(target.dataset.scene);
    blendedScene = activeScene;
    sceneName.textContent = scenePresets[activeScene].name;
  }
  updateActiveScene();
}

function animateParticles(delta, preset, colorA, colorB, colorC) {
  const position = particleGeometry.attributes.position;
  const color = particleGeometry.attributes.color;
  const speed = (preset.particleSpeed + boost * 9) * delta;

  for (let i = 0; i < particleCount; i += 1) {
    const i3 = i * 3;
    const swirl = seeds[i] * Math.PI * 2 + clock.elapsedTime * (0.08 + preset.tunnel * 0.04);
    position.array[i3] += Math.sin(swirl) * 0.004 * preset.tunnel;
    position.array[i3 + 1] += Math.cos(swirl * 0.8) * 0.003 * preset.tunnel;
    position.array[i3 + 2] += speed * (0.55 + seeds[i]);

    if (position.array[i3 + 2] > 16) {
      const radius = 3 + Math.random() * 24;
      const angle = Math.random() * Math.PI * 2;
      position.array[i3] = Math.cos(angle) * radius;
      position.array[i3 + 1] = (Math.random() - 0.5) * 13;
      position.array[i3 + 2] = -86 - Math.random() * 20;
    }

    const chosen = seeds[i] < 0.34 ? colorA : seeds[i] < 0.68 ? colorB : colorC;
    color.array[i3] += (chosen.r - color.array[i3]) * 0.025;
    color.array[i3 + 1] += (chosen.g - color.array[i3 + 1]) * 0.025;
    color.array[i3 + 2] += (chosen.b - color.array[i3 + 2]) * 0.025;
  }

  position.needsUpdate = true;
  color.needsUpdate = true;
}

function animate() {
  const elapsed = clock.getElapsedTime();
  const delta = Math.min(clock.getDelta(), 0.034);
  const pageMax = Math.max(document.body.scrollHeight - window.innerHeight, 1);
  const scrollProgress = window.scrollY / pageMax;
  const targetScene = scrollProgress * (scenePresets.length - 1);

  blendedScene += (targetScene - blendedScene) * 0.075;
  boost += (targetBoost - boost) * 0.055;
  targetBoost *= 0.984;

  const motionScale = calm ? 0.25 : 1;
  const preset = {
    z: currentPresetValue("z"),
    y: currentPresetValue("y"),
    scale: currentPresetValue("scale"),
    particleSpeed: currentPresetValue("particleSpeed"),
    ringSpread: currentPresetValue("ringSpread"),
    tunnel: currentPresetValue("tunnel"),
    debris: currentPresetValue("debris")
  };
  const colorA = mixColor("a");
  const colorB = mixColor("b");
  const colorC = mixColor("c");
  const fogColor = mixColor("fog");
  const launchWeight = sceneWeight(0);
  const portalWeight = Math.max(sceneWeight(1), sceneWeight(4) * 0.28);
  const forgeWeight = sceneWeight(2);
  const orbitWeight = sceneWeight(3);
  const crystalWeight = sceneWeight(4);
  const debrisWeight = Math.max(portalWeight, forgeWeight * 0.85, orbitWeight * 0.35, crystalWeight);

  scene.fog.color.lerp(fogColor, 0.05);
  keyLight.color.lerp(colorA, 0.08);
  rimLight.color.lerp(colorB, 0.08);
  pulseLight.color.lerp(colorC, 0.08);
  nebulaUniforms.uTime.value = elapsed;
  nebulaUniforms.uColorA.value.lerp(colorA, 0.04);
  nebulaUniforms.uColorB.value.lerp(colorB, 0.04);
  nebulaUniforms.uIntensity.value = 0.8 + preset.tunnel * 0.28 + boost * 0.28;

  setGroupOpacity(launchBayGroup, launchWeight);
  setGroupOpacity(portalGroup, portalWeight);
  setGroupOpacity(tunnelGroup, portalWeight);
  setGroupOpacity(beamGroup, Math.max(portalWeight * 0.85, crystalWeight * 0.95));
  setGroupOpacity(shardGroup, debrisWeight);
  setGroupOpacity(forgeGroup, forgeWeight);
  setGroupOpacity(orbitGroup, orbitWeight);
  setGroupOpacity(crystalGroup, crystalWeight);

  world.rotation.y = pointer.x * 0.09 + Math.sin(elapsed * 0.18) * 0.05;
  world.rotation.x = -pointer.y * 0.055;
  launchBayGroup.children.forEach((object, index) => {
    if (object.geometry?.type === "PlaneGeometry") return;
    object.position.z += delta * (0.55 + boost * 1.2) * motionScale;
    if (object.position.z > 8) object.position.z -= 34;
    object.rotation.y += Math.sin(elapsed + index) * 0.0007 * motionScale;
  });

  portalGroup.scale.setScalar(preset.scale + boost * 0.08);
  portalGroup.rotation.z = elapsed * 0.1 * motionScale + blendedScene * 0.32;
  portalGroup.rotation.x = pointer.y * 0.12 - scrollProgress * 0.36;
  portalGroup.position.y = Math.sin(elapsed * 0.55) * 0.18 - scrollProgress * 0.8;

  rings.forEach((ring, index) => {
    const color = index % 3 === 0 ? colorA : index % 3 === 1 ? colorB : colorC;
    ring.material.color.lerp(color, 0.07);
    ring.material.emissive.lerp(color, 0.07);
    ring.material.emissiveIntensity = 1.4 + Math.sin(elapsed * 2.4 + index) * 0.52 + boost * 1.8 + preset.tunnel * 0.24;
    ring.rotation.z += (0.003 + index * 0.0019 + boost * 0.018) * motionScale * preset.tunnel;
    ring.rotation.y = Math.sin(elapsed * 0.42 + index) * 0.1;
    const spread = preset.ringSpread + Math.sin(elapsed * 0.65 + index) * 0.035;
    ring.scale.setScalar(spread);
    ring.position.z = ring.userData.baseZ * (0.9 + preset.ringSpread * 0.22);
  });

  core.rotation.x += (0.008 + boost * 0.014) * motionScale;
  core.rotation.y += (0.011 + boost * 0.016) * motionScale;
  core.scale.setScalar(1 + Math.sin(elapsed * 2.8) * 0.045 + boost * 0.18 + preset.tunnel * 0.08);
  core.material.emissive.lerp(colorA, 0.08);
  core.material.emissiveIntensity = 1.7 + Math.sin(elapsed * 3.2) * 0.45 + boost * 1.5;
  innerCore.rotation.y -= 0.018 * motionScale;
  innerCore.rotation.z += 0.012 * motionScale;
  innerCore.material.emissive.lerp(colorC, 0.08);
  innerCore.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.08 + boost * 0.22);

  tunnelGroup.children.forEach((ring, index) => {
    ring.position.z += (0.035 + boost * 0.18) * motionScale * preset.tunnel;
    ring.rotation.z += (index % 2 ? 0.0014 : -0.0011) * motionScale * preset.tunnel;
    ring.material.color.lerp(index % 2 ? colorA : colorB, 0.04);
    ring.material.opacity = ring.userData.baseOpacity * (0.75 + preset.tunnel * 0.45) * portalWeight;
    if (ring.position.z > 5.2) ring.position.z = -46;
  });

  beamGroup.children.forEach((beam, index) => {
    beam.userData.angle += delta * beam.userData.speed * motionScale * (0.4 + preset.tunnel);
    beam.position.x = Math.cos(beam.userData.angle) * beam.userData.radius * preset.ringSpread;
    beam.position.y = Math.sin(beam.userData.angle) * beam.userData.radius * 0.52;
    beam.rotation.z += delta * (index % 2 ? 0.8 : -0.7) * motionScale;
    beam.material.color.lerp(index % 2 ? colorA : colorB, 0.05);
    beam.material.opacity = (0.08 + preset.tunnel * 0.09 + boost * 0.05) * Math.max(portalWeight, crystalWeight);
  });

  shardGroup.children.forEach((shard, index) => {
    shard.rotation.x += shard.userData.spin.x * delta * motionScale * preset.debris;
    shard.rotation.y += shard.userData.spin.y * delta * motionScale * preset.debris;
    shard.position.z += shard.userData.drift * delta * (1.5 + boost * 5 + preset.debris);
    shard.position.y += Math.sin(elapsed + index) * 0.002 * preset.debris;
    shard.material.emissive.lerp(index % 2 ? colorA : colorB, 0.04);
    if (shard.position.z > 14) shard.position.z = -54 - Math.random() * 18;
  });

  if (forgeGroup.userData.lavaUniforms) {
    forgeGroup.userData.lavaUniforms.uTime.value = elapsed;
  }
  forgeGroup.rotation.y = Math.sin(elapsed * 0.12) * 0.04;
  forgeGroup.children.forEach((object, index) => {
    if (object.geometry?.type === "SphereGeometry") {
      object.position.x += Math.sin(elapsed * 0.25 + index) * 0.002 * motionScale;
      object.position.z += delta * 0.35 * motionScale;
      if (object.position.z > 6) object.position.z = -30 - Math.random() * 8;
    }
    if (object.geometry?.type === "CylinderGeometry") {
      object.position.y += Math.sin(elapsed * 0.9 + index) * 0.003 * motionScale;
    }
  });

  orbitGroup.children.forEach((object, index) => {
    if (object.geometry?.type === "SphereGeometry") {
      object.rotation.y += delta * 0.18 * motionScale;
    }
    if (object.userData.radius) {
      object.userData.angle += delta * 0.18 * motionScale;
      object.position.x = 2.6 + Math.cos(object.userData.angle) * object.userData.radius;
      object.position.y = -0.25 + Math.sin(object.userData.angle * 1.3) * 0.7;
      object.position.z = -7.4 + Math.sin(object.userData.angle) * object.userData.radius * 0.42;
      object.rotation.y += delta * (0.8 + index * 0.02);
    }
  });
  orbitGroup.rotation.y = Math.sin(elapsed * 0.1) * 0.16;

  crystalGroup.children.forEach((object, index) => {
    object.rotation.y += delta * (0.16 + index * 0.002) * motionScale;
    const pulse = 1 + Math.sin(elapsed * 2.4 + (object.userData.pulse ?? index)) * 0.06 * crystalWeight;
    object.scale.setScalar(pulse + boost * 0.04);
  });

  animateParticles(delta * motionScale, preset, colorA, colorB, colorC);
  particles.rotation.z = elapsed * 0.018 + blendedScene * 0.18;
  particles.material.size = 0.048 + preset.tunnel * 0.01 + boost * 0.012;

  pulseLight.position.set(Math.sin(elapsed * 1.4) * 4, Math.cos(elapsed * 1.1) * 2.4, 3);
  pulseLight.intensity = 38 + Math.sin(elapsed * 4) * 16 + boost * 100 + preset.tunnel * 18;
  keyLight.intensity = 82 + preset.tunnel * 32 + boost * 40;
  rimLight.intensity = 54 + preset.debris * 22 + boost * 34;

  rayTarget.set(pointer.x * 0.36, -scrollProgress * 1.3, -5);
  camera.position.x += (pointer.x * 0.62 - camera.position.x) * 0.045;
  camera.position.y += (preset.y - pointer.y * 0.28 - camera.position.y) * 0.045;
  camera.position.z += (preset.z - boost * 1.2 - camera.position.z) * 0.045;
  camera.lookAt(rayTarget);

  renderer.render(scene, camera);

  frameCount += 1;
  if (performance.now() - fpsTime > 700) {
    const fps = Math.round((frameCount * 1000) / (performance.now() - fpsTime));
    fpsReadout.textContent = String(Math.min(fps, 99));
    coreStatus.textContent = `${Math.round(90 + Math.sin(elapsed * 1.5) * 5 + boost * 4 + preset.tunnel * 2)}%`;
    frameCount = 0;
    fpsTime = performance.now();
  }

  requestAnimationFrame(animate);
}

const observer = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        activeScene = Number(entry.target.dataset.scene);
        sceneName.textContent = scenePresets[activeScene].name;
      }
    });
  },
  { threshold: 0.56 }
);

chapters.forEach(chapter => observer.observe(chapter));
window.addEventListener("resize", resize);
window.addEventListener("scroll", updateActiveScene, { passive: true });
window.addEventListener("hashchange", scrollToHashTarget);
window.addEventListener("pointermove", updatePointer);
window.addEventListener("click", () => {
  targetBoost = Math.min(targetBoost + 0.55, 1.85);
});

document.querySelector("#boostScene").addEventListener("click", () => {
  targetBoost = 2.4;
});

document.querySelector("#reduceMotion").addEventListener("click", () => {
  calm = !calm;
  document.body.classList.toggle("calm", calm);
});

updateActiveScene();
if (window.location.hash) {
  const initialTarget = document.getElementById(window.location.hash.slice(1));
  if (initialTarget?.dataset.scene) {
    activeScene = Number(initialTarget.dataset.scene);
    blendedScene = activeScene;
    sceneName.textContent = scenePresets[activeScene].name;
  }
  window.setTimeout(scrollToHashTarget, 80);
  window.setTimeout(scrollToHashTarget, 350);
  window.setTimeout(scrollToHashTarget, 900);
}
window.addEventListener("load", scrollToHashTarget);
animate();
