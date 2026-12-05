import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const BAR_SPACING = 1.18;
const BAR_WIDTH = 0.76;
const BAR_DEPTH = 0.72;
const BAR_CORNER_RADIUS = 0.14;

const NEUTRAL_BAR_COLOR = new THREE.Color("#5D7388");
const DISCARDED_BAR_COLOR = new THREE.Color("#222B35");
const FOUND_BAR_COLOR = new THREE.Color("#39FF14");
const FOUND_EMISSIVE = new THREE.Color("#29CC0E");
const ZERO_EMISSIVE = new THREE.Color("#000000");

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2");
    if (!gl) {
      return { available: false, isSoftwareGl: false };
    }
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererStr = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "")
      : "";
    const isSoftwareGl =
      /swiftshader|llvmpipe|software|microsoft basic render/i.test(rendererStr);
    const loseExt = gl.getExtension("WEBGL_lose_context");
    if (loseExt) {
      loseExt.loseContext();
    }
    return { available: true, isSoftwareGl };
  } catch {
    return { available: false, isSoftwareGl: false };
  }
}

export function isWebGLAvailable() {
  return detectSoftwareWebGL().available;
}

function createRoundedBarGeometry() {
  const halfW = BAR_WIDTH / 2 - 0.04;
  const halfD = BAR_DEPTH / 2 - 0.04;
  const r = Math.min(BAR_CORNER_RADIUS, halfW * 0.45, halfD * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-halfW + r, -halfD);
  shape.lineTo(halfW - r, -halfD);
  shape.quadraticCurveTo(halfW, -halfD, halfW, -halfD + r);
  shape.lineTo(halfW, halfD - r);
  shape.quadraticCurveTo(halfW, halfD, halfW - r, halfD);
  shape.lineTo(-halfW + r, halfD);
  shape.quadraticCurveTo(-halfW, halfD, -halfW, halfD - r);
  shape.lineTo(-halfW, -halfD + r);
  shape.quadraticCurveTo(-halfW, -halfD, -halfW + r, -halfD);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04
  });

  // Rotate from XY extrusion (+Z) to upright XZ footprint (+Y).
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const minY = geom.boundingBox ? geom.boundingBox.min.y : 0;
  geom.translate(0, -minY, 0);
  geom.computeVertexNormals();
  return geom;
}

function createTextSprite({
  text,
  width = 256,
  height = 112,
  font = "600 44px 'IBM Plex Mono', ui-monospace, monospace",
  textColor = "#F4FFF4",
  bgColor = null,
  borderColor = null,
  scaleX = 1.0,
  scaleY = 0.44
}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);

  function update(nextText, nextTextColor = textColor, nextBg = bgColor, nextBorder = borderColor) {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    if (nextBg || nextBorder) {
      const pad = 8;
      const rx = 18;
      const rw = width - pad * 2;
      const rh = height - pad * 2;
      ctx.beginPath();
      ctx.roundRect(pad, pad, rw, rh, rx);
      if (nextBg) {
        ctx.fillStyle = nextBg;
        ctx.fill();
      }
      if (nextBorder) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = nextBorder;
        ctx.stroke();
      }
    }

    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = nextTextColor;
    ctx.fillText(String(nextText), width / 2, height / 2 + 2);
    texture.needsUpdate = true;
  }

  update(text, textColor, bgColor, borderColor);

  return {
    sprite,
    update,
    dispose() {
      texture.dispose();
      material.dispose();
    }
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function mountSearchStage({
  canvas,
  initialSnapshot,
  onHover,
  onContextLost,
  onContextRestored
}) {
  const probe = detectSoftwareWebGL();
  if (!probe.available) {
    throw new Error("WebGL2 is unavailable in this browser.");
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !probe.isSoftwareGl,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(
    probe.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !probe.isSoftwareGl;
  if (renderer.shadowMap.enabled) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.background = null;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRenderTarget.texture;
  pmremGenerator.dispose();

  const initialWidth = Math.max(canvas.clientWidth || 640, 280);
  const initialHeight = Math.max(canvas.clientHeight || 360, 240);
  renderer.setSize(initialWidth, initialHeight, false);

  const camera = new THREE.PerspectiveCamera(
    36,
    initialWidth / initialHeight,
    0.1,
    100
  );
  const baseCameraPos = new THREE.Vector3(0, 5.1, 13.4);
  const lookTarget = new THREE.Vector3(0, 1.65, 0);
  camera.position.copy(baseCameraPos);
  camera.lookAt(lookTarget);

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 8.5;
  controls.maxDistance = 18.5;
  controls.minPolarAngle = 0.42;
  controls.maxPolarAngle = 1.32;
  controls.target.copy(lookTarget);
  controls.enabled = false;

  // Lighting
  const hemiLight = new THREE.HemisphereLight("#d8ffe0", "#050a05", 0.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight("#ffffff", 1.35);
  keyLight.position.set(5.5, 11, 7.5);
  keyLight.castShadow = renderer.shadowMap.enabled;
  if (keyLight.castShadow) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight("#39ff14", 0.52);
  rimLight.position.set(-6, 5, -7);
  scene.add(rimLight);

  // Transparent shadow-receiving floor so the vault background image shows cleanly
  const groundGeom = new THREE.PlaneGeometry(46, 36);
  const groundMat = new THREE.ShadowMaterial({
    opacity: 0.42
  });
  const groundMesh = new THREE.Mesh(groundGeom, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, -0.08, -4);
  groundMesh.receiveShadow = renderer.shadowMap.enabled;
  scene.add(groundMesh);

  const gridHelper = new THREE.GridHelper(28, 28, "#225e22", "#0f280f");
  gridHelper.position.set(0, -0.07, -2);
  if (Array.isArray(gridHelper.material)) {
    for (const mat of gridHelper.material) {
      mat.transparent = true;
      mat.opacity = 0.28;
    }
  } else {
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.28;
  }
  scene.add(gridHelper);

  // Sleek translucent array stage deck & neon trim rails
  const deckGeom = new THREE.BoxGeometry(11.6, 0.14, 2.3);
  const deckMat = new THREE.MeshStandardMaterial({
    color: "#091209",
    roughness: 0.65,
    metalness: 0.35,
    transparent: true,
    opacity: 0.82
  });
  const deckMesh = new THREE.Mesh(deckGeom, deckMat);
  deckMesh.position.set(0, -0.06, 0.1);
  deckMesh.receiveShadow = renderer.shadowMap.enabled;
  scene.add(deckMesh);

  const railGeom = new THREE.BoxGeometry(11.64, 0.035, 0.045);
  const railMat = new THREE.MeshStandardMaterial({
    color: "#39FF14",
    emissive: "#39FF14",
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.2
  });
  const frontRail = new THREE.Mesh(railGeom, railMat);
  frontRail.position.set(0, 0.015, 1.24);
  scene.add(frontRail);
  const backRail = new THREE.Mesh(railGeom, railMat);
  backRail.position.set(0, 0.015, -1.04);
  scene.add(backRail);

  // Outer floor arena ring
  const arenaRingGeom = new THREE.RingGeometry(6.3, 6.42, 80);
  arenaRingGeom.rotateX(-Math.PI / 2);
  const arenaRingMat = new THREE.MeshBasicMaterial({
    color: "#22C55E",
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide
  });
  const arenaRing = new THREE.Mesh(arenaRingGeom, arenaRingMat);
  arenaRing.position.set(0, -0.055, -0.4);
  scene.add(arenaRing);

  // Subtle holographic rings behind the array
  const holoOuterGeom = new THREE.TorusGeometry(6.4, 0.03, 8, 84);
  const holoOuterMat = new THREE.MeshBasicMaterial({
    color: "#39FF14",
    transparent: true,
    opacity: 0.14,
    wireframe: true
  });
  const holoOuter = new THREE.Mesh(holoOuterGeom, holoOuterMat);
  holoOuter.position.set(0, 2.75, -6.5);
  scene.add(holoOuter);

  const holoInnerGeom = new THREE.TorusGeometry(4.6, 0.025, 8, 64);
  const holoInnerMat = new THREE.MeshBasicMaterial({
    color: "#4ADE80",
    transparent: true,
    opacity: 0.18
  });
  const holoInner = new THREE.Mesh(holoInnerGeom, holoInnerMat);
  holoInner.position.set(0, 2.75, -6.7);
  scene.add(holoInner);

  // Floating ambient background data particles (strictly behind bars)
  const PARTICLE_COUNT = probe.isSoftwareGl ? 60 : 180;
  const particleCanvas = document.createElement("canvas");
  particleCanvas.width = 32;
  particleCanvas.height = 32;
  const pCtx = particleCanvas.getContext("2d");
  if (pCtx) {
    const grad = pCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, "rgba(166, 255, 150, 1)");
    grad.addColorStop(0.45, "rgba(57, 255, 20, 0.65)");
    grad.addColorStop(1, "rgba(57, 255, 20, 0)");
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 32, 32);
  }
  const particleTexture = new THREE.CanvasTexture(particleCanvas);
  particleTexture.colorSpace = THREE.SRGBColorSpace;

  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleSpeeds = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    // Deterministic pseudo-random distribution in background volume
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const s3 = Math.sin(i * 39.425) * 18423.9123;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    particlePositions[i * 3] = (r1 - 0.5) * 26;
    particlePositions[i * 3 + 1] = 0.4 + r2 * 7.8;
    particlePositions[i * 3 + 2] = -2.6 - r3 * 12.5;
    particleSpeeds[i] = 0.25 + (i % 5) * 0.09;
  }
  const particleGeom = new THREE.BufferGeometry();
  const particleAttr = new THREE.BufferAttribute(particlePositions, 3);
  particleGeom.setAttribute("position", particleAttr);
  const particleMat = new THREE.PointsMaterial({
    map: particleTexture,
    size: 0.24,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const backgroundParticles = new THREE.Points(particleGeom, particleMat);
  scene.add(backgroundParticles);

  // Disposable resource registry for clean teardown
  const disposables = [
    groundGeom,
    groundMat,
    deckGeom,
    deckMat,
    railGeom,
    railMat,
    arenaRingGeom,
    arenaRingMat,
    holoOuterGeom,
    holoOuterMat,
    holoInnerGeom,
    holoInnerMat,
    particleGeom,
    particleMat,
    particleTexture
  ];

  // Floating target banner centered high above the array (never on a single cube)
  const targetSprite = createTextSprite({
    text: `Target: ${initialSnapshot.target}`,
    width: 360,
    height: 96,
    font: "700 40px 'IBM Plex Mono', ui-monospace, monospace",
    textColor: "#39FF14",
    bgColor: "rgba(5, 12, 5, 0.92)",
    borderColor: "#39FF14",
    scaleX: 2.35,
    scaleY: 0.62
  });
  targetSprite.sprite.position.set(0, 5.15, 0);
  scene.add(targetSprite.sprite);

  // Expanding pulse ring & "Found at index X" sprite
  const ringGeom = new THREE.TorusGeometry(0.68, 0.045, 12, 40);
  ringGeom.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: "#39FF14",
    emissive: "#39FF14",
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0,
    roughness: 0.25,
    metalness: 0.1
  });
  const foundRing = new THREE.Mesh(ringGeom, ringMat);
  foundRing.visible = false;
  scene.add(foundRing);
  disposables.push(ringGeom, ringMat);

  const foundSprite = createTextSprite({
    text: "Found at index 5",
    width: 440,
    height: 92,
    font: "700 34px 'Plus Jakarta Sans', system-ui, sans-serif",
    textColor: "#040804",
    bgColor: "#39FF14",
    borderColor: "#A6FF96",
    scaleX: 2.45,
    scaleY: 0.52
  });
  foundSprite.sprite.visible = false;
  scene.add(foundSprite.sprite);

  // Pointer markers: LOW (blue), MID (amber), HIGH (green)
  function createPointerMarker(label, hexColor) {
    const group = new THREE.Group();
    const coneGeom = new THREE.ConeGeometry(0.18, 0.34, 4);
    coneGeom.rotateX(Math.PI);
    const coneMat = new THREE.MeshStandardMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.25,
      flatShading: true
    });
    const cone = new THREE.Mesh(coneGeom, coneMat);
    cone.position.y = 0;
    group.add(cone);

    const badge = createTextSprite({
      text: label,
      width: 180,
      height: 76,
      font: "700 34px 'IBM Plex Mono', ui-monospace, monospace",
      textColor: "#040804",
      bgColor: hexColor,
      borderColor: "#FFFFFF",
      scaleX: 0.96,
      scaleY: 0.4
    });
    badge.sprite.position.y = 0.42;
    group.add(badge.sprite);
    group.visible = false;
    scene.add(group);

    disposables.push(coneGeom, coneMat);
    return {
      group,
      badge,
      pos: new THREE.Vector3(0, 4.4, 0),
      from: new THREE.Vector3(0, 4.4, 0),
      to: new THREE.Vector3(0, 4.4, 0),
      active: false,
      dispose() {
        badge.dispose();
      }
    };
  }

  const pointerMarkers = {
    low: createPointerMarker("LOW", "#3B82F6"),
    mid: createPointerMarker("MID", "#F59E0B"),
    high: createPointerMarker("HIGH", "#22C55E")
  };

  // Bars & labels container
  const barGeom = createRoundedBarGeometry();
  const pedestalGeom = new THREE.BoxGeometry(BAR_WIDTH + 0.14, 0.06, BAR_DEPTH + 0.14);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: "#111C11",
    roughness: 0.78,
    metalness: 0.2
  });
  disposables.push(barGeom, pedestalGeom, pedestalMat);

  let barEntries = [];
  let barMeshes = [];

  function clearBars() {
    for (const entry of barEntries) {
      scene.remove(entry.group);
      entry.material.dispose();
      entry.valueLabel.dispose();
      entry.indexLabel.dispose();
    }
    barEntries = [];
    barMeshes = [];
  }

  function buildBars(values) {
    clearBars();
    const count = values.length;
    const maxVal = Math.max(...values, 1);
    const totalSpan = (count - 1) * BAR_SPACING;

    barEntries = values.map((val, index) => {
      const x = index * BAR_SPACING - totalSpan / 2;
      const baseHeight = 0.72 + (val / maxVal) * 3.05;

      const group = new THREE.Group();
      group.position.set(x, 0, 0);

      const pedestal = new THREE.Mesh(pedestalGeom, pedestalMat);
      pedestal.position.y = 0.03;
      pedestal.receiveShadow = renderer.shadowMap.enabled;
      group.add(pedestal);

      const material = new THREE.MeshStandardMaterial({
        color: NEUTRAL_BAR_COLOR.clone(),
        emissive: ZERO_EMISSIVE.clone(),
        emissiveIntensity: 0,
        roughness: 0.42,
        metalness: 0.16,
        flatShading: true,
        transparent: true,
        opacity: 1
      });

      const barMesh = new THREE.Mesh(barGeom, material);
      barMesh.position.y = 0.06;
      barMesh.scale.set(1, baseHeight, 1);
      barMesh.castShadow = renderer.shadowMap.enabled;
      barMesh.receiveShadow = renderer.shadowMap.enabled;
      barMesh.userData = { index, value: val };
      group.add(barMesh);

      const valueLabel = createTextSprite({
        text: String(val),
        width: 140,
        height: 72,
        font: "700 40px 'IBM Plex Mono', ui-monospace, monospace",
        textColor: "#F4FFF4",
        scaleX: 0.78,
        scaleY: 0.4
      });
      valueLabel.sprite.position.set(0, baseHeight + 0.42, 0);
      group.add(valueLabel.sprite);

      const indexLabel = createTextSprite({
        text: String(index),
        width: 120,
        height: 64,
        font: "600 34px 'IBM Plex Mono', ui-monospace, monospace",
        textColor: "#9CA3AF",
        scaleX: 0.66,
        scaleY: 0.35
      });
      indexLabel.sprite.position.set(0, 0.04, 0.85);
      group.add(indexLabel.sprite);

      scene.add(group);

      return {
        index,
        value: val,
        x,
        baseHeight,
        group,
        barMesh,
        material,
        valueLabel,
        indexLabel,
        state: {
          currentY: 0.06,
          fromY: 0.06,
          toY: 0.06,
          currentScaleY: baseHeight,
          fromScaleY: baseHeight,
          toScaleY: baseHeight,
          currentOpacity: 1,
          fromOpacity: 1,
          toOpacity: 1,
          currentColor: NEUTRAL_BAR_COLOR.clone(),
          fromColor: NEUTRAL_BAR_COLOR.clone(),
          toColor: NEUTRAL_BAR_COLOR.clone(),
          isFound: false
        }
      };
    });
    barMeshes = barEntries.map((entry) => entry.barMesh);
  }

  let currentSnapshot = initialSnapshot;
  let lastTarget = initialSnapshot.target;
  let lastArraySignature = initialSnapshot.array.join(",");
  buildBars(initialSnapshot.array);

  // Tween state
  let tweenProgress = 1;
  let tweenDurationMs = 760;
  let orbitEnabled = false;
  let isVisible = true;
  let isInViewport = true;
  let rafId = 0;
  let lastTimestamp = performance.now();
  let elapsedIdle = 0;
  let contextLost = false;

  // Reusable scratch objects for zero GC pressure in rAF
  const _raycaster = new THREE.Raycaster();
  const _pointerNdc = new THREE.Vector2();
  const _tempColor = new THREE.Color();
  let lastHoverCheck = 0;
  let lastHoveredIndex = null;

  function indexToX(idx) {
    const count = barEntries.length || 9;
    const totalSpan = (count - 1) * BAR_SPACING;
    return idx * BAR_SPACING - totalSpan / 2;
  }

  function applySnapshot(snapshot) {
    const nextArraySig = snapshot.array.join(",");
    if (nextArraySig !== lastArraySignature) {
      lastArraySignature = nextArraySig;
      buildBars(snapshot.array);
    }
    if (snapshot.target !== lastTarget) {
      lastTarget = snapshot.target;
      targetSprite.update(
        `Target: ${snapshot.target}`,
        "#39FF14",
        "rgba(5, 12, 5, 0.92)",
        "#39FF14"
      );
    }

    currentSnapshot = snapshot;
    const discardedSet = new Set(snapshot.discardedIndices || []);

    // Update target states for all bars
    for (const entry of barEntries) {
      const s = entry.state;
      s.fromY = s.currentY;
      s.fromScaleY = s.currentScaleY;
      s.fromOpacity = s.currentOpacity;
      s.fromColor.copy(s.currentColor);

      const isDiscarded = snapshot.showPointers && discardedSet.has(entry.index);
      const isFound = snapshot.showPointers && snapshot.foundIndex === entry.index;
      s.isFound = isFound;

      if (isFound) {
        s.toY = 0.14;
        s.toScaleY = entry.baseHeight * 1.06;
        s.toOpacity = 1;
        s.toColor.copy(FOUND_BAR_COLOR);
      } else if (isDiscarded) {
        s.toY = -0.22;
        s.toScaleY = entry.baseHeight * 0.84;
        s.toOpacity = 0.25;
        s.toColor.copy(DISCARDED_BAR_COLOR);
      } else {
        s.toY = 0.06;
        s.toScaleY = entry.baseHeight;
        s.toOpacity = 1;
        s.toColor.copy(NEUTRAL_BAR_COLOR);
      }
    }

    // Update target positions for LOW / MID / HIGH markers
    const lowIdx = snapshot.showPointers ? snapshot.low : null;
    const highIdx = snapshot.showPointers ? snapshot.high : null;
    const midIdx = snapshot.showPointers ? snapshot.mid : null;

    function updatePointerTarget(key, idx) {
      const pm = pointerMarkers[key];
      if (idx === null || idx === undefined || !barEntries[idx]) {
        pm.active = false;
        pm.group.visible = false;
        return;
      }

      const sameLowHigh =
        lowIdx !== null && highIdx !== null && lowIdx === highIdx;
      let offsetX = 0;
      let extraY = 0.95;

      if (key === "low" && sameLowHigh) {
        offsetX = -0.26;
      } else if (key === "high" && sameLowHigh) {
        offsetX = 0.26;
      } else if (key === "mid") {
        extraY = 1.48;
      }

      const barTop = barEntries[idx].baseHeight + 0.25;
      const targetPos = new THREE.Vector3(
        indexToX(idx) + offsetX,
        barTop + extraY,
        0
      );

      if (!pm.active) {
        pm.pos.copy(targetPos);
        pm.pos.y += key === "mid" ? 0.55 : 0.25;
        pm.from.copy(pm.pos);
        pm.to.copy(targetPos);
        pm.active = true;
        pm.group.visible = true;
      } else {
        pm.from.copy(pm.pos);
        pm.to.copy(targetPos);
      }
    }

    updatePointerTarget("low", lowIdx);
    updatePointerTarget("mid", midIdx);
    updatePointerTarget("high", highIdx);

    // Found ring & label
    if (
      snapshot.showPointers &&
      snapshot.foundIndex !== null &&
      barEntries[snapshot.foundIndex]
    ) {
      const foundEntry = barEntries[snapshot.foundIndex];
      foundRing.visible = true;
      foundRing.position.set(foundEntry.x, 0.1, 0);
      foundSprite.update(
        `Found at index ${snapshot.foundIndex}`,
        "#040804",
        "#39FF14",
        "#A6FF96"
      );
      foundSprite.sprite.visible = true;
      foundSprite.sprite.position.set(
        foundEntry.x,
        foundEntry.baseHeight + 2.3,
        0
      );
    } else {
      foundRing.visible = false;
      foundSprite.sprite.visible = false;
    }

    // Lock OrbitControls during active replay so animation isn't disrupted
    controls.enabled = orbitEnabled && !snapshot.isPlaying;

    tweenDurationMs = snapshot.reducedMotion
      ? 0
      : Math.round(760 / (snapshot.speed || 1));
    tweenProgress = tweenDurationMs === 0 ? 1 : 0;
    startLoop();
  }

  function stepAnimation(dtMs) {
    if (tweenProgress < 1) {
      tweenProgress =
        tweenDurationMs <= 0
          ? 1
          : Math.min(1, tweenProgress + dtMs / tweenDurationMs);
    }
    const eased = easeInOutCubic(tweenProgress);

    const idleAllowed =
      !currentSnapshot.reducedMotion && !currentSnapshot.showPointers;

    if (idleAllowed) {
      elapsedIdle += dtMs * 0.001;
    }

    for (const entry of barEntries) {
      const s = entry.state;
      s.currentY = THREE.MathUtils.lerp(s.fromY, s.toY, eased);
      s.currentScaleY = THREE.MathUtils.lerp(s.fromScaleY, s.toScaleY, eased);
      s.currentOpacity = THREE.MathUtils.lerp(
        s.fromOpacity,
        s.toOpacity,
        eased
      );
      _tempColor.copy(s.fromColor).lerp(s.toColor, eased);
      s.currentColor.copy(_tempColor);

      const floatOffset = idleAllowed
        ? Math.sin(elapsedIdle * 1.6 + entry.index * 0.55) * 0.035
        : 0;

      entry.barMesh.position.y = s.currentY + floatOffset;
      entry.barMesh.scale.set(1, s.currentScaleY, 1);
      entry.material.color.copy(s.currentColor);
      entry.material.opacity = s.currentOpacity;

      if (s.isFound) {
        const pulse = currentSnapshot.reducedMotion
          ? 0.55
          : 0.45 + 0.35 * Math.sin(performance.now() * 0.005);
        entry.material.emissive.copy(FOUND_EMISSIVE);
        entry.material.emissiveIntensity = pulse;
      } else {
        entry.material.emissive.copy(ZERO_EMISSIVE);
        entry.material.emissiveIntensity = 0;
      }

      entry.valueLabel.sprite.position.y =
        entry.barMesh.position.y + s.currentScaleY + 0.36;
      entry.valueLabel.sprite.material.opacity = Math.max(
        0.38,
        s.currentOpacity
      );
    }

    // Update pointer positions
    for (const key of ["low", "mid", "high"]) {
      const pm = pointerMarkers[key];
      if (!pm.active) continue;
      pm.pos.lerpVectors(pm.from, pm.to, eased);
      pm.group.position.copy(pm.pos);
    }

    // Expanding ring animation when target found
    if (foundRing.visible) {
      if (currentSnapshot.reducedMotion) {
        foundRing.scale.setScalar(1.15);
        ringMat.opacity = 0.85;
      } else {
        const cycle = (performance.now() * 0.00085) % 1;
        foundRing.scale.setScalar(0.9 + cycle * 1.25);
        ringMat.opacity = (1 - cycle) * 0.9;
      }
    }

    // Subtle background graphics motion (frozen under prefers-reduced-motion)
    if (!currentSnapshot.reducedMotion) {
      const dtSec = dtMs * 0.001;
      holoOuter.rotation.z += dtSec * 0.09;
      holoOuter.rotation.x = Math.sin(performance.now() * 0.00025) * 0.14;
      holoInner.rotation.z -= dtSec * 0.14;
      holoInner.rotation.y = Math.cos(performance.now() * 0.0002) * 0.18;

      const posArr = particleAttr.array;
      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        const yIdx = i * 3 + 1;
        posArr[yIdx] += particleSpeeds[i] * dtSec;
        if (posArr[yIdx] > 8.4) {
          posArr[yIdx] = 0.4;
        }
      }
      particleAttr.needsUpdate = true;
    }

    // Subtle idle camera drift (disabled when OrbitControls is active or reducedMotion)
    if (!controls.enabled && idleAllowed) {
      camera.position.x =
        baseCameraPos.x + Math.sin(elapsedIdle * 0.35) * 0.55;
      camera.position.y =
        baseCameraPos.y + Math.cos(elapsedIdle * 0.28) * 0.14;
      camera.position.z = baseCameraPos.z;
      camera.lookAt(lookTarget);
    } else if (!controls.enabled && !idleAllowed) {
      camera.position.lerp(baseCameraPos, 0.08);
      camera.lookAt(lookTarget);
    } else if (controls.enabled) {
      controls.update();
    }
  }

  function renderFrame(now) {
    rafId = 0;
    if (contextLost || !isVisible || !isInViewport) {
      return;
    }
    const dtMs = Math.min(now - lastTimestamp, 80);
    lastTimestamp = now;

    stepAnimation(dtMs);
    renderer.render(scene, camera);

    // When reducedMotion is enabled and no orbit or tween is active, avoid idle 60fps spinning.
    if (currentSnapshot.reducedMotion && tweenProgress >= 1 && !controls.enabled) {
      return;
    }

    if (!probe.isSoftwareGl) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      // Gentle paced refresh for software GL fallback (~24 fps)
      setTimeout(() => {
        if (!contextLost && isVisible && isInViewport) {
          rafId = requestAnimationFrame(renderFrame);
        }
      }, 42);
    }
  }

  function startLoop() {
    if (!rafId && !contextLost && isVisible && isInViewport) {
      lastTimestamp = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Hover raycasting (throttled ~50ms) showing ONLY "index i, value v"
  function handlePointerMove(event) {
    if (!onHover || contextLost) return;
    const now = performance.now();
    if (now - lastHoverCheck < 50) return;
    lastHoverCheck = now;

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    _pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointerNdc, camera);
    const hits = _raycaster.intersectObjects(barMeshes, false);

    if (hits.length > 0) {
      const { index, value } = hits[0].object.userData;
      if (lastHoveredIndex !== index) {
        lastHoveredIndex = index;
      }
      onHover({
        index,
        value,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      });
    } else if (lastHoveredIndex !== null) {
      lastHoveredIndex = null;
      onHover(null);
    }
  }

  function handlePointerLeave() {
    lastHoveredIndex = null;
    if (onHover) onHover(null);
  }

  // ResizeObserver
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const width = Math.max(Math.floor(entry.contentRect.width), 280);
      const height = Math.max(Math.floor(entry.contentRect.height), 220);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
  });
  resizeObserver.observe(canvas);

  // Visibility & IntersectionObservers
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      isInViewport = Boolean(entry && entry.isIntersecting);
      if (isInViewport && isVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    },
    { threshold: 0.05 }
  );
  intersectionObserver.observe(canvas);

  function handleVisibilityChange() {
    isVisible = document.visibilityState !== "hidden";
    if (isVisible && isInViewport) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  function handleContextLostEvent(event) {
    event.preventDefault();
    contextLost = true;
    stopLoop();
    if (onContextLost) onContextLost();
  }

  function handleContextRestoredEvent() {
    contextLost = false;
    if (onContextRestored) onContextRestored();
    startLoop();
  }

  function handleControlsChange() {
    if (currentSnapshot.reducedMotion && controls.enabled && !contextLost) {
      renderer.render(scene, camera);
    }
  }

  controls.addEventListener("change", handleControlsChange);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerleave", handlePointerLeave);
  canvas.addEventListener("webglcontextlost", handleContextLostEvent);
  canvas.addEventListener("webglcontextrestored", handleContextRestoredEvent);

  applySnapshot(initialSnapshot);
  tweenProgress = 1;
  startLoop();

  return {
    update(snapshot) {
      applySnapshot(snapshot);
    },
    setOrbitEnabled(enabled) {
      orbitEnabled = Boolean(enabled);
      controls.enabled = orbitEnabled && !currentSnapshot.isPlaying;
      if (!orbitEnabled) {
        controls.reset();
        camera.position.copy(baseCameraPos);
        camera.lookAt(lookTarget);
      }
    },
    dispose() {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      controls.removeEventListener("change", handleControlsChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("webglcontextlost", handleContextLostEvent);
      canvas.removeEventListener(
        "webglcontextrestored",
        handleContextRestoredEvent
      );

      clearBars();
      targetSprite.dispose();
      foundSprite.dispose();
      pointerMarkers.low.dispose();
      pointerMarkers.mid.dispose();
      pointerMarkers.high.dispose();

      gridHelper.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      envRenderTarget.dispose();
      controls.dispose();
      renderer.dispose();
    }
  };
}
