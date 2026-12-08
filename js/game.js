import { createAuroraMaterial, createSkyMaterial } from "./shaders.js?v=7";
import { createCryoBot } from "./models.js?v=7";
import { createAudioEngine } from "./audio.js?v=7";
import { bindOverlayControls } from "./ui.js?v=7";

let THREE = null;
let RoomEnvironment = null;
const playButton = document.getElementById("playButton");
playButton.disabled = true;
playButton.textContent = "CHARGEMENT";

function showEngineFailure(message) {
  playButton.disabled = true;
  playButton.textContent = "INDISPONIBLE";
  document.getElementById("startFoot").textContent = message;
}

Promise.all([import("three"), import("three/addons/environments/RoomEnvironment.js")])
  .then(([three, environmentModule]) => {
    THREE = three;
    RoomEnvironment = environmentModule.RoomEnvironment;
    initializeGame();
  }, () => {
    showEngineFailure("Moteur 3D indisponible. Vérifiez votre connexion, puis rechargez CryoMelt.");
  });

function initializeGame() {
    const $ = (id) => document.getElementById(id);
    const clamp = THREE.MathUtils.clamp;
    let randomSource = Math.random;
    const random = (min, max) => min + randomSource() * (max - min);
    function seededRandom(seed) {
      let state = seed >>> 0;
      return () => {
        state += 0x6d2b79f5;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return (((value ^ (value >>> 14)) >>> 0) / 4294967296);
      };
    }
    const themes = [
      { name: "GLACE POLAIRE · CYAN", sky: 0x071724, fog: 0x102c3c, ice: 0x8feaff, ground: 0xb9dce6, accent: 0x51e6ff, aurora: 0x32e5b3 },
      { name: "NÉBULEUSE · VIOLETTE", sky: 0x100b23, fog: 0x2a1940, ice: 0xbca3ff, ground: 0xc9c0e8, accent: 0xb487ff, aurora: 0xed78de },
      { name: "CRYO · ÉMERAUDE", sky: 0x061b1b, fog: 0x123a37, ice: 0x8bffd5, ground: 0xb8e0ce, accent: 0x50ffc4, aurora: 0x58ffb4 },
      { name: "GLACE MAGMA", sky: 0x1d0e17, fog: 0x42242d, ice: 0xffae91, ground: 0xe2c4b8, accent: 0xff7048, aurora: 0xff8a59 },
      { name: "ABYSSE NÉON", sky: 0x06111f, fog: 0x102943, ice: 0x74d9ff, ground: 0xa2c8e4, accent: 0x427bff, aurora: 0x5a8bff }
    ];
    const sectorColor = (sector) => themes[(sector - 1) % themes.length];

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 68 : 60, innerWidth / innerHeight, .1, 260);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", alpha: false });
    } catch (error) {
      const notice = document.createElement("main");
      notice.className = "webgl-error";
      notice.innerHTML = "<h1>Votre navigateur ne peut pas afficher CryoMelt</h1><p>Activez WebGL ou essayez un navigateur récent pour lancer l’expédition.</p>";
      document.body.append(notice);
      showEngineFailure("WebGL est désactivé ou indisponible dans ce navigateur.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.setAttribute("aria-label", "Monde 3D de CryoMelt");
    renderer.domElement.id = "game-canvas";
    document.body.prepend(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      const notice = document.createElement("main");
      notice.className = "webgl-error";
      notice.innerHTML = "<h1>Connexion graphique interrompue</h1><p>Rechargez la page pour relancer le rendu 3D de CryoMelt.</p>";
      document.body.append(notice);
    });
    let pmrem;
    let roomEnvironment;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      roomEnvironment = new RoomEnvironment();
      scene.environment = pmrem.fromScene(roomEnvironment, .04).texture;
    } catch (error) {
      console.warn("CryoMelt: environnement PBR indisponible, matériaux standards activés.", error);
    } finally {
      roomEnvironment?.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      pmrem?.dispose();
    }

    scene.add(new THREE.HemisphereLight(0xc9f0ff, 0x203042, 1.55));
    const moon = new THREE.DirectionalLight(0xc7eaff, 2.1);
    moon.position.set(-24, 35, 18);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -34;
    moon.shadow.camera.right = 34;
    moon.shadow.camera.top = 34;
    moon.shadow.camera.bottom = -34;
    moon.shadow.bias = -0.00025;
    scene.add(moon);
    scene.add(moon.target);
    const playerLight = new THREE.PointLight(0x43dfff, 1.25, 16);
    scene.add(playerLight);
    const cannonLight = new THREE.PointLight(0x46dfff, 1.2, 9);
    scene.add(cannonLight);
    const relicLight = new THREE.PointLight(0x8bf5ff, 1.5, 12);
    scene.add(relicLight);
    const relicScene = new THREE.Scene();
    relicScene.environment = scene.environment;
    relicScene.add(new THREE.HemisphereLight(0xdffaff, 0x25364c, 1.8));
    const relicKeyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    relicKeyLight.position.set(3, 5, 4);
    relicScene.add(relicKeyLight);
    const relicCamera = new THREE.PerspectiveCamera(36, 1, .1, 20);
    relicCamera.position.set(0, .1, 3.8);
    let relicObject = null;
    let relicPointerX = null;
    let relicDragPointer = null;
    const relicStories = [
      "Un fragment de cristal qui conserve les souvenirs du premier océan gelé.",
      "Le cœur d'un ancien réacteur, encore parcouru de chaleur après des millénaires.",
      "Un fossile alien dont les filaments bioluminescents réagissent à votre canon.",
      "Un cube runique qui cartographie les courants thermiques de la planète.",
      "Une créature paisible préservée dans une bulle de glace cristalline.",
      "Un noyau solaire miniature, source d'énergie des premières colonies.",
      "Un module IA flottant qui veille sur les expéditions abandonnées.",
      "La couronne du Titan, forgée dans la glace la plus ancienne du système."
    ];

    function getTerrainHeight(x, z) {
      const rolling = Math.sin(x * .075) * .3 + Math.cos(z * .068) * .28 + Math.sin((x + z) * .043) * .34;
      const hillA = 1.15 * Math.exp(-((x - 23) ** 2 + (z + 18) ** 2) / 270);
      const hillB = .8 * Math.exp(-((x + 31) ** 2 + (z - 24) ** 2) / 340);
      const hillC = .55 * Math.exp(-((x + 6) ** 2 + (z + 39) ** 2) / 190);
      const craterRing = -.45 * Math.exp(-((Math.hypot(x - 29, z + 29) - 7) ** 2) / 3.8) + .24 * Math.exp(-((x - 29) ** 2 + (z + 29) ** 2) / 90);
      const spawnEase = clamp((Math.hypot(x, z) - 5) / 8, 0, 1);
      return (rolling + hillA + hillB + hillC + craterRing) * spawnEase;
    }
    function makeSnowTexture() {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      const gradient = ctx.createLinearGradient(0, 0, 256, 256);
      gradient.addColorStop(0, "#eefbff");
      gradient.addColorStop(.52, "#c8e8f3");
      gradient.addColorStop(1, "#9dc8dc");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 80; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${random(.035, .13)})`;
        ctx.lineWidth = random(1, 4);
        ctx.beginPath();
        ctx.ellipse(random(0, 256), random(0, 256), random(8, 48), random(1, 4), random(-.2, .2), 0, Math.PI * 2);
        ctx.stroke();
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(8, 8);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }
    const snowTexture = makeSnowTexture();
    function makeCrystalTexture() {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      const base = ctx.createLinearGradient(0, 0, 256, 256);
      base.addColorStop(0, "#e5fdff");
      base.addColorStop(.48, "#9feaff");
      base.addColorStop(1, "#549fc9");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 42; i++) {
        const x = random(0, 256), y = random(0, 256), radius = random(10, 55);
        ctx.beginPath();
        ctx.moveTo(x, y - radius);
        ctx.lineTo(x + radius * random(.3, 1), y + radius * random(.1, .9));
        ctx.lineTo(x - radius * random(.3, 1), y + radius * random(.1, .9));
        ctx.closePath();
        ctx.fillStyle = `rgba(${Math.floor(random(175,255))},${Math.floor(random(225,255))},255,${random(.06,.22)})`;
        ctx.fill();
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }
    const crystalTexture = makeCrystalTexture();
    function buildTerrain() {
      const geometry = new THREE.PlaneGeometry(170, 170, 100, 100);
      const positions = geometry.attributes.position;
      const colors = [];
      const crest = new THREE.Color(0xf4fdff), valley = new THREE.Color(0x719cb8), rock = new THREE.Color(0x263e52);
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), z = -positions.getY(i);
        const height = getTerrainHeight(x, z);
        positions.setZ(i, height);
        const color = height > .35 ? crest.clone().lerp(valley, clamp((height - .35) * .42, 0, .45)) : valley.clone().lerp(rock, clamp((-.25 - height) * .72, 0, .82));
        colors.push(color.r, color.g, color.b);
      }
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({ map: snowTexture, vertexColors: true, roughness: .94, metalness: .02 });
      const terrain = new THREE.Mesh(geometry, material);
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.y = -.03;
      terrain.receiveShadow = true;
      scene.add(terrain);
      return terrain;
    }

    const starGeometry = new THREE.BufferGeometry();
    const starPoints = [];
    for (let i = 0; i < 480; i++) {
      const angle = Math.random() * Math.PI * 2, radius = 65 + Math.random() * 110;
      starPoints.push(Math.cos(angle) * radius, 18 + Math.random() * 58, Math.sin(angle) * radius);
    }
    starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPoints, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xd5f6ff, size: .26, transparent: true, opacity: .78, sizeAttenuation: true }));
    scene.add(stars);

    const auroraMaterial = createAuroraMaterial(THREE, 0x32e5b3);
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(150, 37), auroraMaterial);
    aurora.position.set(0, 34, -67);
    scene.add(aurora);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(180, 32, 18),
      createSkyMaterial(THREE, 0x24445a, 0x071724)
    );
    scene.add(sky);
    const ringPlanet = new THREE.Group();
    const planet = new THREE.Mesh(new THREE.SphereGeometry(6.4, 28, 20), new THREE.MeshStandardMaterial({ color: 0x9a8dd4, emissive: 0x241d59, emissiveIntensity: .7, roughness: .82 }));
    const planetRing = new THREE.Mesh(new THREE.TorusGeometry(9, .55, 3, 72), new THREE.MeshBasicMaterial({ color: 0xa4eaff, transparent: true, opacity: .48, side: THREE.DoubleSide }));
    planetRing.rotation.x = .27;
    ringPlanet.add(planet, planetRing);
    ringPlanet.position.set(-36, 39, -82);
    scene.add(ringPlanet);

    const snowCount = 560;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = random(-65, 65);
      snowPositions[i * 3 + 1] = random(2, 35);
      snowPositions[i * 3 + 2] = random(-65, 65);
    }
    const snowGeometry = new THREE.BufferGeometry();
    snowGeometry.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xdaf8ff, size: .12, transparent: true, opacity: .63, sizeAttenuation: true }));
    scene.add(snow);

    const mountains = new THREE.Group();
    scene.add(mountains);
    function buildMountains(theme) {
      for (const item of [...mountains.children]) {
        mountains.remove(item);
        item.geometry.dispose();
        item.material.dispose();
      }
      for (let i = 0; i < 34; i++) {
        const angle = i / 34 * Math.PI * 2;
        const radius = random(70, 88), height = random(9, 25), width = random(8, 17);
        const mountain = new THREE.Mesh(
          new THREE.ConeGeometry(width, height, 5 + Math.floor(Math.random() * 3), 1),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.ground).lerp(new THREE.Color(theme.ice), random(.15, .55)), roughness: .92, flatShading: true })
        );
        mountain.position.set(Math.cos(angle) * radius, height / 2 - .7, Math.sin(angle) * radius);
        mountain.rotation.y = random(0, Math.PI);
        mountain.castShadow = true;
        const summit = new THREE.Mesh(
          new THREE.ConeGeometry(width * .32, height * .38, 5, 1),
          new THREE.MeshStandardMaterial({ color: 0xe6f8ff, roughness: .88, flatShading: true })
        );
        summit.position.set(mountain.position.x, height * .76 - .7, mountain.position.z);
        summit.rotation.y = mountain.rotation.y;
        summit.castShadow = true;
        mountains.add(mountain, summit);
      }
    }

    const world = new THREE.Group();
    scene.add(world);
    const ascensionBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(.7, 2.4, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    ascensionBeam.visible = false;
    world.add(ascensionBeam);
    let ascensionTime = 0;
    const arenaBoundary = new THREE.Mesh(
      new THREE.TorusGeometry(66, .045, 4, 192),
      new THREE.MeshBasicMaterial({ color: 0x54ecff, transparent: true, opacity: .42, depthWrite: false })
    );
    arenaBoundary.rotation.x = Math.PI / 2;
    arenaBoundary.position.y = .08;
    arenaBoundary.visible = false;
    world.add(arenaBoundary);
    const player = new THREE.Group();
    scene.add(player);
    const compass = new THREE.Group();
    const compassRing = new THREE.Mesh(new THREE.TorusGeometry(1.08, .025, 6, 40), new THREE.MeshBasicMaterial({ color: 0x7dffe0, transparent: true, opacity: .8 }));
    compassRing.rotation.x = Math.PI / 2;
    const compassArrow = new THREE.Mesh(new THREE.ConeGeometry(.15, .48, 3), new THREE.MeshBasicMaterial({ color: 0xc3fff3 }));
    compassArrow.rotation.x = -Math.PI / 2;
    compassArrow.position.set(0, .13, -.67);
    const meteorArrow = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 3), new THREE.MeshBasicMaterial({ color: 0xd188ff }));
    meteorArrow.rotation.x = -Math.PI / 2;
    meteorArrow.position.set(0, .18, -.82);
    meteorArrow.visible = false;
    compass.add(compassRing, compassArrow, meteorArrow);
    compass.position.y = .12;
    compass.visible = false;
    player.add(compass);
    const bot = createCryoBot(THREE);
    const { torso, leftLeg, rightLeg, antenna, jetGlow, jetGlow2, tool, nozzle, coils, muzzleMesh } = bot;
    player.add(bot.root);
    player.position.set(0, getTerrainHeight(0, 4), 4);

    const blocks = [];
    const geysers = [];
    const floraMilestones = [];
    let floraRoot = null;
    const targetCandidates = [];
    const targetResult = [];
    const puddles = [];
    const pickups = [];
    const shards = [];
    let titan = null;
    let titanWave = null;
    const beams = [];
    const beamGeometry = new THREE.CylinderGeometry(.075, .12, 1, 7, 1, true);
    const coreGeometry = new THREE.CylinderGeometry(.025, .04, 1, 6, 1, true);
    for (let i = 0; i < 5; i++) {
      const halo = new THREE.Mesh(beamGeometry, new THREE.MeshBasicMaterial({ color: 0x19b9ff, transparent: true, opacity: .54, depthWrite: false }));
      const core = new THREE.Mesh(coreGeometry, new THREE.MeshBasicMaterial({ color: 0xe9fdff, transparent: true, opacity: .96, depthWrite: false }));
      const rings = Array.from({ length: 3 }, () => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.16, .025, 5, 14), new THREE.MeshBasicMaterial({ color: 0x83f3ff, transparent: true, opacity: .85, depthWrite: false }));
        ring.rotation.x = Math.PI / 2;
        scene.add(ring);
        return ring;
      });
      halo.visible = core.visible = false;
      scene.add(halo, core);
      beams.push({ halo, core, rings });
    }
    const targetLockRing = new THREE.Mesh(new THREE.TorusGeometry(.92, .035, 6, 32), new THREE.MeshBasicMaterial({ color: 0x7ceeff, transparent: true, opacity: .8, depthWrite: false }));
    targetLockRing.rotation.x = Math.PI / 2;
    targetLockRing.visible = false;
    scene.add(targetLockRing);

    const particleLimit = 300;
    const particleData = Array.from({ length: particleLimit }, () => ({ life: 0, velocity: new THREE.Vector3(), active: false }));
    const particlePositions = new Float32Array(particleLimit * 3);
    const particleColors = new Float32Array(particleLimit * 3);
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3).setUsage(THREE.DynamicDrawUsage));
    particleGeometry.setAttribute("color", new THREE.BufferAttribute(particleColors, 3).setUsage(THREE.DynamicDrawUsage));
    const particleCloud = new THREE.Points(particleGeometry, new THREE.PointsMaterial({ size: .2, vertexColors: true, transparent: true, opacity: .92, depthWrite: false, sizeAttenuation: true }));
    scene.add(particleCloud);
    let particleCursor = 0;
    function emitParticles(position, count = 3, hue = "steam") {
      for (let i = 0; i < count; i++) {
        const index = particleCursor++ % particleLimit;
        const data = particleData[index];
        data.active = true;
        data.life = random(.45, 1.1);
        data.velocity.set(random(-1.1, 1.1), random(.35, 2), random(-1.1, 1));
        particlePositions[index * 3] = position.x;
        particlePositions[index * 3 + 1] = position.y;
        particlePositions[index * 3 + 2] = position.z;
        if (hue === "spark") particleColor.setHSL(random(.04, .12), 1, .62);
        else particleColor.setHSL(random(.48, .57), .36, .86);
        particleColors[index * 3] = particleColor.r;
        particleColors[index * 3 + 1] = particleColor.g;
        particleColors[index * 3 + 2] = particleColor.b;
      }
      particleGeometry.attributes.position.needsUpdate = true;
      particleGeometry.attributes.color.needsUpdate = true;
    }
    function createFloatingText(text) {
      const element = document.createElement("div");
      element.className = "floatText";
      element.textContent = text;
      element.style.left = "50%";
      element.style.bottom = "max(116px, calc(env(safe-area-inset-bottom) + 108px))";
      while ($("floatLayer").children.length >= 3) $("floatLayer").firstElementChild.remove();
      $("floatLayer").append(element);
      setTimeout(() => element.remove(), 1000);
    }

    let sector = 1, energy = 0, completed = 0, titanSpawnedSector = 0;
    let started = false, paused = false, campaignWon = false, meltActive = false, autoFire = false, elapsed = 0, cameraYaw = 0, cameraPitch = .13;
    let joystickX = 0, joystickY = 0, overdrive = 0, overdriveTime = 0, comboCount = 0, comboTimer = 0;
    let dashDuration = 0, dashCooldown = 0, novaCooldown = 0, geyserBoostTime = 0, geyserJump = 0;
    let orbitalCooldown = 16, orbitalBeamTime = 0;
    let challengeMode = false, challengeStartedAt = 0, challengeElapsed = 0;
    let orbitalTurret, orbitalRing, podRoot, podRadar;
    let nextMeteorAt = 45, meteor = null, shockwave = null, flashTimer = 0;
    let muted = false, toastTimeout = 0, meltHeat = 0;
    let heatTimer = 0, footTimer = 0, droneFireTimer = 0, lastTime = performance.now(), shake = 0, cameraZoom = 0;
    let cameraSensitivity = 1, quality = "high";
    const keys = new Set();
    const touchPointers = new Map();
    const saveKey = "cryomelt_save_v6";
    const DEFAULT_SAVE = {
      power: 1, range: 1, drones: 0, speed: 1, magnet: 1, orbital: 0,
      energy: 0, sector: 1, completed: 0, relics: {}, discovered: [], achievements: [],
      claimedAchievements: [], solarCores: 0, skin: "standard", laserColor: 0x19b9ff,
      radarVisible: true, reduceMotion: false, hapticsEnabled: true, invertLook: false, onboardingSeen: false,
      sensitivity: 1, masterVolume: .7, sfxVolume: .8, quality: "high", muted: false,
      runSeconds: 0, meltedTotal: 0, upgradesBought: 0, campaignCompleted: false, lastSeen: Date.now()
    };
    let saveReadFailed = false;
    function readSave() {
      try {
        const current = localStorage.getItem(saveKey);
        const legacy = current === null ? localStorage.getItem("cryomelt-save") : null;
        const parsed = JSON.parse(current ?? legacy ?? "{}");
        const merged = { ...DEFAULT_SAVE, ...(parsed && typeof parsed === "object" ? parsed : {}) };
        if (legacy !== null && current === null && !Array.isArray(parsed?.claimedAchievements)) {
          merged.claimedAchievements = Array.isArray(parsed.achievements) ? parsed.achievements : [];
        }
        return merged;
      } catch {
        saveReadFailed = true;
        return { ...DEFAULT_SAVE };
      }
    }
    const saved = readSave();
    let campaignCompleted = saved.campaignCompleted === true;
    let runSeconds = Math.max(0, Number(saved.runSeconds) || 0);
    let meltedTotal = Math.max(0, Math.floor(Number(saved.meltedTotal) || Number(saved.completed) || 0));
    let upgradesBought = Math.max(0, Math.floor(Number(saved.upgradesBought) || 0));
    let autosaveTimer = 0;
    let onboardingSeen = saved.onboardingSeen === true;
    muted = saved.muted === true;
    cameraSensitivity = clamp(Number(saved.sensitivity) || 1, .5, 2);
    const savedMasterVolume = Number(saved.masterVolume ?? .7);
    const savedSfxVolume = Number(saved.sfxVolume ?? .8);
    let masterVolume = clamp(Number.isFinite(savedMasterVolume) ? savedMasterVolume : .7, 0, 1);
    let sfxVolume = clamp(Number.isFinite(savedSfxVolume) ? savedSfxVolume : .8, 0, 1);
    quality = saved.quality === "eco" ? "eco" : "high";
    let activeSkin = ["standard", "gold", "neon", "magma", "abyss"].includes(saved.skin) ? saved.skin : "standard";
    let solarCores = Math.max(0, Math.floor(Number(saved.solarCores) || 0));
    let laserColor = Number(saved.laserColor) || 0x19b9ff;
    let radarVisible = saved.radarVisible !== false;
    let reduceMotion = saved.reduceMotion === true;
    let hapticsEnabled = saved.hapticsEnabled !== false;
    let invertLook = saved.invertLook === true;
    const haptic = (duration) => { if (hapticsEnabled) navigator.vibrate?.(duration); };
    function applySkin(skin) {
      const palette = {
        standard: [0xe9f3f4, 0x213b4b],
        gold: [0xf0cd75, 0x523d1c],
        neon: [0xd6c2ff, 0x332052],
        magma: [0xf4b6a0, 0x572519],
        abyss: [0xa7c9ff, 0x18295b]
      }[skin];
      if (!palette) return;
      activeSkin = skin;
      bot.suitMaterial.color.setHex(palette[0]);
      bot.trimMaterial.color.setHex(palette[1]);
    }
    applySkin(activeSkin);
    const achievementIds = ["first-ice", "combo", "sector-two", "relics", "drones", "power", "fusion", "archive"];
    const achievements = new Set(Array.isArray(saved.achievements) ? saved.achievements.filter((id) => achievementIds.includes(id)) : []);
    const upgrades = {
      power: clamp(Math.floor(Number(saved.power) || 1), 1, 12),
      range: clamp(Math.floor(Number(saved.range) || 1), 1, 10),
      drones: clamp(Math.floor(Number(saved.drones) || 0), 0, 3),
      speed: clamp(Math.floor(Number(saved.speed) || 1), 1, 10),
      magnet: clamp(Math.floor(Number(saved.magnet) || 1), 1, 10),
      orbital: clamp(Math.floor(Number(saved.orbital) || 0), 0, 1)
    };
    const claimedAchievements = new Set(Array.isArray(saved.claimedAchievements) ? saved.claimedAchievements.filter((id) => achievementIds.includes(id)) : []);
    let pendingOfflineEnergy = 0;
    if (upgrades.drones > 0) {
      const awaySeconds = clamp((Date.now() - Number(saved.lastSeen || Date.now())) / 1000, 0, 4 * 60 * 60);
      if (awaySeconds >= 120) pendingOfflineEnergy = Math.floor(awaySeconds / 60 * upgrades.drones * (2 + clamp(Number(saved.sector) || 1, 1, 999999) * .35));
    }
    const relicNames = ["Cristal Quantique", "Cœur de Réacteur Doré", "Fossile Alien Bioluminescent", "Cube Ancien Runique", "Créature Cryogénisée", "Noyau Solaire", "Module IA Flottant", "Couronne de Glace Légendaire"];
    const legacyRelicMap = {
      "Cristal néon": "Cristal Quantique",
      "Cœur de réacteur doré": "Cœur de Réacteur Doré",
      "Artefact alien": "Fossile Alien Bioluminescent",
      "Créature cryogénisée": "Créature Cryogénisée",
      "Module quantique": "Module IA Flottant",
      "Graine stellaire": "Noyau Solaire",
      "Relique ancienne": "Cube Ancien Runique",
      "Noyau météoritique": "Couronne de Glace Légendaire"
    };
    const relicRarity = ["COMMUN", "COMMUN", "RARE", "RARE", "ÉPIQUE", "ÉPIQUE", "LÉGENDAIRE", "LÉGENDAIRE"];
    const legacyNameForRelic = Object.fromEntries(Object.entries(legacyRelicMap).map(([legacyName, name]) => [name, legacyName]));
    const relics = Object.fromEntries(relicNames.map((name) => [name, Math.max(0, Math.floor(Number(saved.relics?.[name] ?? saved.relics?.[legacyNameForRelic[name]]) || 0))]));
    const discovered = new Set(Array.isArray(saved.discovered) ? saved.discovered.map((name) => legacyRelicMap[name] || name).filter((name) => relicNames.includes(name)) : []);
    sector = clamp(Math.floor(Number(saved.sector) || 1), 1, 999999);
    energy = Math.max(0, Number(saved.energy) || 0);
    completed = clamp(Math.floor(Number(saved.completed) || 0), 0, 42);
    const costFor = (key) => Math.ceil((key === "drones" ? 115 : key === "orbital" ? 260 : 35) * Math.max(1, upgrades[key]) * (key === "range" ? 1.45 : key === "speed" ? 1.2 : key === "magnet" ? 1.35 : 1));
    function save() {
      try {
        localStorage.setItem(saveKey, JSON.stringify({ ...upgrades, energy: Math.floor(energy), sector, completed, relics, discovered: [...discovered], achievements: [...achievements], claimedAchievements: [...claimedAchievements], solarCores, skin: activeSkin, laserColor, radarVisible, reduceMotion, hapticsEnabled, invertLook, onboardingSeen, sensitivity: cameraSensitivity, masterVolume, sfxVolume, quality, muted, runSeconds, meltedTotal, upgradesBought, campaignCompleted, lastSeen: Date.now() }));
      } catch {
        toast("Sauvegarde locale indisponible");
      }
    }
    function toast(message) {
      $("toast").textContent = message;
      $("toast").classList.add("show");
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => $("toast").classList.remove("show"), 1400);
    }
    if (saveReadFailed) toast("Sauvegarde locale inaccessible · progression non restaurée");
    const achievementData = [
      ["first-ice", "Premier glacier", "Brisez votre premier glacier.", 50, () => completed > 0],
      ["combo", "Réaction en chaîne", "Atteignez un combo ×4.", 90, () => comboCount >= 4],
      ["sector-two", "Au-delà du blizzard", "Atteignez le secteur 2.", 150, () => sector >= 2],
      ["relics", "Mémoire ancienne", "Découvrez quatre reliques.", 180, () => discovered.size >= 4],
      ["drones", "Escadrille thermique", "Déployez trois drones.", 200, () => upgrades.drones >= 3],
      ["power", "Fusion maîtrisée", "Améliorez la puissance au niveau 10.", 250, () => upgrades.power >= 10],
      ["fusion", "Hyper-fusion", "Obtenez un Noyau Solaire.", 350, () => solarCores > 0],
      ["archive", "Archiviste polaire", "Découvrez les huit reliques.", 500, () => discovered.size === 8]
    ];
    const missionData = [
      { label: "FONDS 4 GLACIERS", event: "melt", goal: 4, reward: 140 },
      { label: "DÉCLENCHE 1 OVERDRIVE", event: "overdrive", goal: 1, reward: 180 },
      { label: "ACTIVE 1 GEYSER", event: "geyser", goal: 1, reward: 160 }
    ];
    let missionCycle = -1, missionIndex = 0, missionProgress = 0, missionClaimed = false;
    function refreshMission() {
      const cycle = Math.floor(elapsed / 75);
      if (cycle !== missionCycle) {
        missionCycle = cycle;
        missionIndex = (cycle + sector - 1) % missionData.length;
        missionProgress = 0;
        missionClaimed = false;
      }
      const remaining = Math.max(0, 75 - Math.floor(elapsed % 75));
      const mission = missionData[missionIndex];
      $("missionPill").textContent = `${mission.label} · ${missionProgress}/${mission.goal}`;
      $("missionPill").title = `Temps restant : 00:${String(remaining).padStart(2, "0")}`;
    }
    function onMissionEvent(eventName) {
      refreshMission();
      const mission = missionData[missionIndex];
      if (mission.event !== eventName || missionClaimed) return;
      missionProgress = Math.min(mission.goal, missionProgress + 1);
      if (missionProgress >= mission.goal) {
        missionClaimed = true;
        energy += mission.reward;
        createFloatingText(`+${mission.reward} ⚡`);
        toast(`MICRO-MISSION TERMINÉE · +${mission.reward} ⚡`);
        sound("collect");
        save();
        updateHud();
      } else refreshMission();
    }
    function checkAchievements() {
      for (const [id, , , reward, condition] of achievementData) {
        if (achievements.has(id) || !condition()) continue;
        achievements.add(id);
        toast(`SUCCÈS DÉBLOQUÉ · PRIME +${reward} ⚡ À RÉCLAMER`);
        save();
      }
    }
    function updateHud() {
      checkAchievements();
      const percent = Math.floor(completed / Math.max(1, blocks.length) * 100);
      $("sectorValue").textContent = String(sector).padStart(2, "0");
      $("sectorName").textContent = `SECTEUR ${String(sector).padStart(2, "0")}`;
      $("sectorName").title = sectorColor(sector).name;
      const energyText = Math.floor(energy).toLocaleString("fr-FR");
      if ($("energyValue").textContent !== energyText) {
        $("energyValue").textContent = energyText;
        $("energyValue").classList.remove("energy-roll");
        void $("energyValue").offsetWidth;
        $("energyValue").classList.add("energy-roll");
      }
      for (const balance of document.querySelectorAll(".energyBalance")) balance.textContent = Math.floor(energy).toLocaleString("fr-FR");
      $("progressValue").textContent = `${percent}%`;
      refreshMission();
      $("progressBar").style.width = `${percent}%`;
      const bossCleared = sector % 3 !== 0 || titanSpawnedSector === sector && !titan;
      $("nextSector").style.display = percent >= 100 ? "block" : "none";
      $("nextSector").disabled = percent < 100 || pickups.length > 0 || !bossCleared;
      $("nextSector").textContent = bossCleared ? "SECTEUR SUIVANT →" : "TITAN À VAINCRE";
      document.body.classList.toggle("sectorComplete", percent >= 100);
      $("powerLevel").textContent = `Niveau ${upgrades.power}/12 · puissance ×${(1 + upgrades.power * .38).toFixed(1)}`;
      $("rangeLevel").textContent = `Niveau ${upgrades.range}/10 · ${1 + Math.min(3, Math.floor((upgrades.range - 1) / 2))} cibles · rayon ${Math.round(13 + upgrades.range * 2)} m`;
      $("dronesLevel").textContent = `${upgrades.drones}/3 drones · fonte autonome de proximité`;
      $("speedLevel").textContent = `Niveau ${upgrades.speed}/10 · déplacement ×${(1 + upgrades.speed * .11).toFixed(1)}`;
      $("magnetLevel").textContent = `Niveau ${upgrades.magnet}/10 · rendement ×${(1 + upgrades.magnet * .12).toFixed(2)} · aspiration ${4 + upgrades.magnet} m`;
      $("orbitalLevel").textContent = upgrades.orbital ? "Canon automatique · tir toutes les 16 s" : "Frappe céleste automatique depuis le Drop-Pod";
      if (orbitalTurret) orbitalTurret.visible = upgrades.orbital > 0;
      if (orbitalRing) orbitalRing.visible = upgrades.orbital > 0;
      $("solarCores").textContent = String(solarCores);
      $("prestigeButton").disabled = sector < 5;
      $("prestigeButton").textContent = sector < 5 ? "PRESTIGE · SECTEUR 5 REQUIS" : `HYPER-FUSION · +${Math.max(1, Math.floor(sector / 2))} ☀`;
      $("radarWrap").hidden = !radarVisible;
      $("radarToggle").textContent = radarVisible ? "Activé" : "Désactivé";
      $("radarToggle").setAttribute("aria-pressed", String(radarVisible));
      $("motionToggle").textContent = reduceMotion ? "Activé" : "Désactivé";
      $("motionToggle").setAttribute("aria-pressed", String(reduceMotion));
      $("hapticsToggle").textContent = hapticsEnabled ? "Activées" : "Désactivées";
      $("hapticsToggle").setAttribute("aria-pressed", String(hapticsEnabled));
      $("invertLookToggle").textContent = invertLook ? "Activé" : "Désactivé";
      $("invertLookToggle").setAttribute("aria-pressed", String(invertLook));
      for (const key of ["power", "range", "drones", "speed", "magnet", "orbital"]) {
        const button = $(`buy${key[0].toUpperCase()}${key.slice(1)}`);
        const max = key === "orbital" ? 1 : key === "drones" ? 3 : key === "power" ? 12 : 10;
        const cost = costFor(key);
        button.textContent = upgrades[key] >= max ? "MAX" : `↑ ${cost} ⚡`;
        button.disabled = upgrades[key] >= max || energy < cost;
      }
      const affordable = ["power", "range", "drones", "speed", "magnet", "orbital"].filter((key) => upgrades[key] < (key === "orbital" ? 1 : key === "drones" ? 3 : key === "power" ? 12 : 10) && energy >= costFor(key)).length;
      const canBuy = affordable > 0;
      $("buyBadge").textContent = affordable ? ` ${affordable}` : "";
      $("upgradeButton").classList.toggle("ready", canBuy);
      $("codexGrid").innerHTML = relicNames.map((name, index) => `<button class="codexItem" data-relic="${index}" ${discovered.has(name) ? "" : "disabled"}><b>${discovered.has(name) ? name : "??????"}</b><small>${relicRarity[index]}</small><br>${discovered.has(name) ? `×${relics[name]}` : "Non découverte"}</button>`).join("");
      $("achievementGrid").innerHTML = achievementData.map(([id, name, description, reward]) => {
        const unlocked = achievements.has(id);
        const claimed = claimedAchievements.has(id);
        return `<div class="codexItem ${unlocked ? "achievement-unlocked" : ""}"><b>${name}</b><small>${claimed ? "RÉCLAMÉ" : unlocked ? "PRIME DISPONIBLE" : "À DÉCOUVRIR"}</small><br>${description}<br><strong>+${reward} ⚡</strong>${unlocked && !claimed ? `<button class="action claim-achievement" data-claim="${id}">RÉCLAMER</button>` : ""}</div>`;
      }).join("");
      document.querySelectorAll(".skin-card").forEach((button) => {
        const unlocked = button.dataset.skin === "standard"
          || button.dataset.skin === "gold" && sector >= 2
          || button.dataset.skin === "neon" && discovered.size >= 3
          || button.dataset.skin === "magma" && sector >= 4
          || button.dataset.skin === "abyss" && sector >= 5;
        button.disabled = !unlocked;
        button.classList.toggle("selected", button.dataset.skin === activeSkin);
      });
    }

    function inspectRelic(index) {
      if (!discovered.has(relicNames[index])) return;
      if (relicObject) {
        relicScene.remove(relicObject);
        relicObject.traverse((child) => {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
          else child.material?.dispose();
        });
      }
      const colors = [0x53f1ff, 0xffd77e, 0x7dffb0, 0xb785ff, 0x89e6ff, 0xff78cd, 0x8beaff, 0xf0c6ff];
      const geometries = [
        () => new THREE.OctahedronGeometry(.66, 1),
        () => new THREE.TorusKnotGeometry(.42, .16, 72, 10),
        () => new THREE.DodecahedronGeometry(.62, 1),
        () => new THREE.BoxGeometry(.85, .85, .85, 2, 2, 2),
        () => new THREE.SphereGeometry(.55, 20, 14),
        () => new THREE.IcosahedronGeometry(.6, 1),
        () => new THREE.TorusKnotGeometry(.48, .1, 84, 8, 2, 5),
        () => new THREE.ConeGeometry(.58, 1.15, 8, 2)
      ];
      const color = colors[index];
      relicObject = new THREE.Group();
      const artifact = new THREE.Mesh(geometries[index](), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .72, metalness: .48, roughness: .2 }));
      relicObject.add(artifact);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(.92, .025, 5, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7 }));
      halo.rotation.x = Math.PI / 2.4;
      relicObject.add(halo);
      relicScene.add(relicObject);
      $("relicTitle").textContent = `${relicNames[index]} · ${relicRarity[index]}`;
      $("relicStory").textContent = relicStories[index];
      $("relicBonus").textContent = `BONUS PERMANENT · +5 % D'ÉNERGIE · ${relics[relicNames[index]]} EXEMPLAIRE(S)`;
      $("relicInspector").classList.remove("hidden");
    }
    function renderRelicScene(delta) {
      if (!relicObject || $("relicInspector").classList.contains("hidden") || !$("codexPanel").classList.contains("open")) return;
      relicObject.rotation.y += delta * .42;
      const rect = $("relicCanvas").getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const x = rect.left;
      const y = innerHeight - rect.bottom;
      const width = rect.width;
      const height = rect.height;
      relicCamera.aspect = rect.width / rect.height;
      relicCamera.updateProjectionMatrix();
      renderer.setScissorTest(true);
      renderer.setViewport(x, y, width, height);
      renderer.setScissor(x, y, width, height);
      renderer.clearDepth();
      renderer.render(relicScene, relicCamera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, innerWidth, innerHeight);
    }

    function disposeGroup(group) {
      for (const child of [...group.children]) {
        group.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
        else child.material?.dispose();
      }
    }
    function createBlock(index, theme) {
      const mega = index % 12 === 0;
      const small = !mega && index % 3 === 0;
      const size = random(small ? .55 : 1.05, small ? .9 : mega ? 3.2 : 2.05) * (mega ? 1.35 : 1);
      const height = size * random(.8, 1.5);
      let x = 0, z = 0;
      for (let attempt = 0; attempt < 48; attempt++) {
        const angle = randomSource() * Math.PI * 2;
        const radius = 9 + Math.sqrt(randomSource()) * 45;
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
        const clearSpawn = Math.hypot(x, z - 4) > size + 5.5;
        const clearPod = Math.hypot(x + 3.2, z - 7) > size + 4.5;
        const clearBlocks = blocks.every((block) => Math.hypot(x - block.root.position.x, z - block.root.position.z) > size * .72 + block.size * .72 + 1.4);
        if (clearSpawn && clearPod && clearBlocks) break;
      }
      const type = index % 4;
      const geometry = type === 0 ? new THREE.BoxGeometry(size, height, size * random(.8, 1.2), 1, 1, 1)
        : type === 1 ? new THREE.ConeGeometry(size * .65, height * 1.2, 5, 1)
        : type === 2 ? new THREE.IcosahedronGeometry(size * .68, 0)
        : new THREE.SphereGeometry(size * .68, 7, 5);
      const glass = new THREE.MeshStandardMaterial({
        color: theme.ice, map: crystalTexture, roughness: .1, metalness: .1, emissive: 0x0a3d62,
        emissiveIntensity: .72, transparent: true, opacity: .58, flatShading: true
      });
      const root = new THREE.Group();
      root.position.set(x, getTerrainHeight(x, z), z);
      root.rotation.y = random(0, Math.PI);
      const targetCenter = new THREE.Group();
      targetCenter.position.y = height * .48;
      root.add(targetCenter);
      const ice = new THREE.Mesh(geometry, glass);
      ice.position.y = height / 2;
      root.add(ice);
      const itemType = index % 8;
      const itemGeometry = [
        () => new THREE.OctahedronGeometry(size * .23, 0),
        () => new THREE.TorusGeometry(size * .17, size * .055, 5, 9),
        () => new THREE.CylinderGeometry(size * .13, size * .19, size * .4, 6),
        () => new THREE.IcosahedronGeometry(size * .2, 0),
        () => new THREE.DodecahedronGeometry(size * .21, 0),
        () => new THREE.TetrahedronGeometry(size * .25, 0),
        () => new THREE.TorusKnotGeometry(size * .14, size * .045, 28, 5),
        () => new THREE.OctahedronGeometry(size * .22, 1)
      ][itemType]();
      const itemColor = [0x53f1ff, 0xffd77e, 0xff9a55, 0x9bffc8, 0xbe8cff, 0xff78cd, 0x89e6ff, 0xf0c6ff][itemType];
      const gem = new THREE.Mesh(itemGeometry, new THREE.MeshStandardMaterial({ color: itemColor, emissive: itemColor, emissiveIntensity: 1.35, metalness: .34, roughness: .2 }));
      gem.position.set(random(-size * .14, size * .14), height * .48, random(-size * .14, size * .14));
      root.add(gem);
      world.add(root);
      const toughness = random(.8, 1.3) * (mega ? 3.4 : 1) * (1 + (sector - 1) * .08);
      const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(size * .8, .075), new THREE.MeshBasicMaterial({ color: 0x091b29, side: THREE.DoubleSide }));
      const healthFront = new THREE.Mesh(new THREE.PlaneGeometry(size * .78, .045), new THREE.MeshBasicMaterial({ color: 0x5df4ff, side: THREE.DoubleSide }));
      healthBack.position.set(0, height + .55, 0);
      healthFront.position.set(0, height + .55, .012);
      root.add(healthBack, healthFront);
      healthBack.visible = healthFront.visible = false;
      root.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
      return { root, group: targetCenter, ice, gem, size, height, hp: toughness, toughness, alive: true, type: relicNames[itemType], reward: Math.ceil(random(18, 30) * (1 + sector * .22) * (mega ? 3 : 1)), puddle: null, index, mega, healthBack, healthFront };
    }
    function makePuddle(block) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: .7, roughness: .08, metalness: .65,
        transparent: true, opacity: .12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(block.root.position.x, getTerrainHeight(block.root.position.x, block.root.position.z) + .05, block.root.position.z);
      mesh.scale.setScalar(block.size * .26);
      mesh.userData.rings = Array.from({ length: 2 }, (_, index) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.65 + index * .35, .012, 4, 32), new THREE.MeshBasicMaterial({ color: 0x8beaff, transparent: true, opacity: .35, depthWrite: false }));
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(mesh.position);
        ring.userData.baseScale = block.size * .24;
        ring.scale.setScalar(ring.userData.baseScale);
        world.add(ring);
        return ring;
      });
      world.add(mesh);
      block.puddle = mesh;
      puddles.push(mesh);
    }
    function createGeyser(index) {
      let x = 0, z = 0;
      for (let attempt = 0; attempt < 48; attempt++) {
        const angle = randomSource() * Math.PI * 2;
        const radius = random(13, 53);
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
        const clearBlocks = blocks.every((block) => Math.hypot(x - block.root.position.x, z - block.root.position.z) > block.size * .7 + 2.8);
        const clearGeysers = geysers.every((geyser) => Math.hypot(x - geyser.root.position.x, z - geyser.root.position.z) > 5);
        if (Math.hypot(x, z - 4) > 8 && Math.hypot(x + 3.2, z - 7) > 7 && clearBlocks && clearGeysers) break;
      }
      const root = new THREE.Group();
      root.position.set(x, getTerrainHeight(x, z), z);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(.92, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshPhysicalMaterial({ color: 0x7deaff, emissive: 0xff743d, emissiveIntensity: .65, transparent: true, opacity: .7, roughness: .18, metalness: .24 })
      );
      dome.position.y = .08;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.92, .075, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff9a54, emissive: 0x7deaff }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = .08;
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(.23, .42, .65, 8), new THREE.MeshStandardMaterial({ color: 0x28586a, emissive: 0x1ea4b7, emissiveIntensity: .8, metalness: .6, roughness: .28 }));
      vent.position.y = .3;
      vent.visible = false;
      const target = new THREE.Group();
      target.position.y = 1.1;
      root.add(dome, ring, vent, target);
      world.add(root);
      return { root, dome, ring, vent, group: target, hp: 2.4, toughness: 2.4, alive: true, isGeyser: true, erupted: false, reward: 0, steamTimer: 0, index };
    }
    function buildFlora(theme) {
      if (floraRoot) {
        world.remove(floraRoot);
        floraRoot.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); });
      }
      floraRoot = new THREE.Group();
      world.add(floraRoot);
      floraMilestones.length = 0;
      const thresholds = [.25, .5, .75, 1];
      for (let tier = 0; tier < thresholds.length; tier++) {
        const count = 8;
        const plantMaterial = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: .72, roughness: .34, metalness: .12 });
        const crystalMaterial = new THREE.MeshStandardMaterial({ color: 0xb9fff5, emissive: theme.accent, emissiveIntensity: 1.2, roughness: .18, metalness: .32 });
        const plants = new THREE.InstancedMesh(new THREE.ConeGeometry(.2, .8, 5), plantMaterial, count);
        const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.24, 0), crystalMaterial, count);
        plants.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        crystals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        plants.frustumCulled = crystals.frustumCulled = false;
        floraRoot.add(plants, crystals);
        const positions = Array.from({ length: count }, () => {
          const angle = random(0, Math.PI * 2);
          const radius = random(12, 57);
          return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, y: 0, rotation: random(0, Math.PI * 2) };
        });
        for (const point of positions) point.y = getTerrainHeight(point.x, point.z);
        floraMilestones.push({ threshold: thresholds[tier], plants, crystals, positions, growth: thresholds[tier] <= completed / Math.max(1, blocks.length) ? 1 : 0, unlocked: thresholds[tier] <= completed / Math.max(1, blocks.length) });
      }
    }
    const floraTransform = new THREE.Object3D();
    function updateFlora(delta) {
      const progress = completed / Math.max(1, blocks.length);
      for (const milestone of floraMilestones) {
        if (progress >= milestone.threshold) milestone.unlocked = true;
        if (milestone.unlocked) milestone.growth = Math.min(1, milestone.growth + delta * 1.8);
        const t = milestone.growth;
        const elastic = t < 1 ? 1 + Math.sin(t * Math.PI * 3) * .1 * (1 - t) : 1;
        milestone.positions.forEach((point, index) => {
          floraTransform.position.set(point.x, point.y + .4 * t, point.z);
          floraTransform.rotation.set(0, point.rotation, 0);
          floraTransform.scale.setScalar(Math.max(.001, t * elastic));
          floraTransform.updateMatrix();
          milestone.plants.setMatrixAt(index, floraTransform.matrix);
          floraTransform.position.y = point.y + .2 * t;
          floraTransform.rotation.set(elapsed * .18, point.rotation * .4, elapsed * .12);
          floraTransform.scale.setScalar(Math.max(.001, t * elastic));
          floraTransform.updateMatrix();
          milestone.crystals.setMatrixAt(index, floraTransform.matrix);
        });
        milestone.plants.instanceMatrix.needsUpdate = true;
        milestone.crystals.instanceMatrix.needsUpdate = true;
      }
      const theme = sectorColor(sector);
      const warmth = progress * .2;
      const horizon = new THREE.Color(theme.fog).lerp(new THREE.Color(0x9b827a), warmth);
      if (scene.fog?.color) scene.fog.color.copy(horizon);
      sky.material.uniforms.horizon.value.copy(horizon);
    }
    function buildSector() {
      if (meteor) {
        world.remove(meteor.root);
        meteor.root.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); });
        meteor = null;
      }
      $("bossMarker").style.display = "none";
      nextMeteorAt = elapsed + 45;
      for (const block of blocks) {
        world.remove(block.root);
        block.root.traverse((child) => {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
          else child.material?.dispose();
        });
      }
      for (const item of pickups) { world.remove(item.mesh); item.mesh.geometry.dispose(); item.mesh.material.dispose(); }
      for (const shard of shards) { world.remove(shard.mesh); shard.mesh.geometry.dispose(); shard.mesh.material.dispose(); }
      for (const puddle of puddles) {
        world.remove(puddle);
        for (const ring of puddle.userData.rings || []) { world.remove(ring); ring.geometry.dispose(); ring.material.dispose(); }
        puddle.geometry.dispose();
        puddle.material.dispose();
      }
      for (const geyser of geysers) {
        world.remove(geyser.root);
        geyser.root.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); });
      }
      geysers.length = 0;
      if (titan) {
        world.remove(titan.root);
        titan.root.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); });
        titan = null;
      }
      if (titanWave) { world.remove(titanWave); titanWave.geometry.dispose(); titanWave.material.dispose(); titanWave = null; }
      blocks.length = puddles.length = pickups.length = shards.length = 0;
      const theme = sectorColor(sector);
      scene.background = new THREE.Color(theme.sky);
      scene.fog = new THREE.FogExp2(theme.fog, .0085);
      auroraMaterial.uniforms.color.value.setHex(theme.aurora);
      sky.material.uniforms.horizon.value.setHex(theme.fog);
      sky.material.uniforms.zenith.value.setHex(theme.sky);
      buildMountains(theme);
      if (terrain) { scene.remove(terrain); terrain.geometry.dispose(); terrain.material.dispose(); }
      terrain = buildTerrain();
      const count = 42;
      for (let i = 0; i < count; i++) {
        const block = createBlock(i, theme);
        blocks.push(block);
        if (i < completed) {
          block.alive = false;
          block.root.visible = false;
          makePuddle(block);
          block.puddle.material.opacity = .68;
          block.puddle.userData.full = true;
        }
      }
      for (let i = 0; i < 3; i++) geysers.push(createGeyser(i));
      buildFlora(theme);
      completed = Math.min(completed, count);
      updateHud();
    }
    let terrain = null;
    buildSector();
    const landmarks = new THREE.Group();
    scene.add(landmarks);
    const podBeacons = [];
    function buildLandmarks() {
      const pod = new THREE.Group();
      podRoot = pod;
      pod.position.set(-3.2, getTerrainHeight(-3.2, 7) + .05, 7);
      const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, .22, 32), new THREE.MeshStandardMaterial({ color: 0x29495b, metalness: .72, roughness: .3 }));
      platform.position.y = .12;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, .055, 6, 40), new THREE.MeshBasicMaterial({ color: 0x50eaff, emissive: 0x24b8e3 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = .25;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.62, 1.15, 5, 10), new THREE.MeshStandardMaterial({ color: 0xd7e9ef, metalness: .38, roughness: .32 }));
      body.position.set(0, 1.14, 0);
      const windowMesh = new THREE.Mesh(new THREE.SphereGeometry(.36, 12, 8), new THREE.MeshStandardMaterial({ color: 0x4fe9ff, emissive: 0x0d829e, emissiveIntensity: 1.4, metalness: .6, roughness: .16 }));
      windowMesh.position.set(0, 1.35, -.48);
      podRadar = new THREE.Group();
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.025, .04, 1.7, 6), bot.trimMaterial);
      mast.position.y = .85;
      const radar = new THREE.Mesh(new THREE.BoxGeometry(1.05, .07, .16), new THREE.MeshBasicMaterial({ color: 0x82f6ff }));
      radar.position.y = 1.7;
      podRadar.add(mast, radar);
      podRadar.position.set(.9, .18, .3);
      orbitalRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, .045, 5, 48), new THREE.MeshBasicMaterial({ color: 0x54f4ff, transparent: true, opacity: .8 }));
      orbitalRing.rotation.x = Math.PI / 2;
      orbitalRing.position.y = .3;
      orbitalRing.visible = false;
      orbitalTurret = new THREE.Group();
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.13, .22, .9, 8), new THREE.MeshStandardMaterial({ color: 0x82eaff, emissive: 0x187c9b, emissiveIntensity: .8, metalness: .7, roughness: .24 }));
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = .38;
      const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, .25, 10), new THREE.MeshStandardMaterial({ color: 0x29495b, metalness: .72, roughness: .3 }));
      turretBase.position.y = .25;
      orbitalTurret.add(barrel, turretBase);
      orbitalTurret.position.set(0, 2.1, 0);
      orbitalTurret.visible = upgrades.orbital > 0;
      pod.add(platform, ring, body, windowMesh, podRadar, orbitalRing, orbitalTurret);
      landmarks.add(pod);
      for (let i = 0; i < 4; i++) {
        const x = Math.cos(i * Math.PI / 2 + .4) * 2.15, z = 7 + Math.sin(i * Math.PI / 2 + .4) * 2.15;
        const light = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0x70ffe3 }));
        light.position.set(-3.2 + x, getTerrainHeight(-3.2 + x, z) + .35, z);
        landmarks.add(light);
        podBeacons.push(light);
      }
      for (const [x, z] of [[-21, -19], [24, 17], [31, -27]]) {
        const arch = new THREE.Group();
        const material = new THREE.MeshStandardMaterial({ color: 0x83dff5, emissive: 0x16496d, emissiveIntensity: .4, metalness: .25, roughness: .26, flatShading: true });
        const loop = new THREE.Mesh(new THREE.TorusGeometry(2.3, .35, 5, 11), material);
        loop.rotation.y = Math.PI / 2;
        const footA = new THREE.Mesh(new THREE.ConeGeometry(.7, 2.1, 5), material);
        footA.position.set(-1.6, 1, 0);
        const footB = footA.clone();
        footB.position.x = 1.6;
        arch.add(loop, footA, footB);
        arch.position.set(x, getTerrainHeight(x, z), z);
        landmarks.add(arch);
      }
      for (let i = 0; i < 5; i++) {
        const x = random(-42, 42), z = random(-42, 42);
        if (Math.hypot(x, z - 4) < 12) continue;
        const wreck = new THREE.Group();
        const beam = new THREE.Mesh(new THREE.BoxGeometry(random(2, 4), .28, .42), new THREE.MeshStandardMaterial({ color: 0x425b68, metalness: .7, roughness: .42 }));
        beam.rotation.y = random(0, Math.PI);
        beam.position.y = .25;
        const glow = new THREE.Mesh(new THREE.BoxGeometry(.8, .08, .5), new THREE.MeshBasicMaterial({ color: 0x4ae8ff }));
        glow.position.y = .42;
        wreck.add(beam, glow);
        wreck.position.set(x, getTerrainHeight(x, z), z);
        landmarks.add(wreck);
      }
    }
    buildLandmarks();

    const droneGroup = new THREE.Group();
    scene.add(droneGroup);
    const drones = [];
    const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0xb8f7ff, emissive: 0x1aabc2, emissiveIntensity: 1, metalness: .55, roughness: .25 });
    for (let i = 0; i < 3; i++) {
      const drone = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(.2, 0), droneBodyMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.28, .035, 5, 12), new THREE.MeshBasicMaterial({ color: 0x66efff }));
      ring.rotation.x = Math.PI / 2;
      drone.add(core, ring);
      drone.visible = i < upgrades.drones;
      droneGroup.add(drone);
      drones.push(drone);
    }
    const droneBeams = drones.map(() => {
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x54f4ff, transparent: true, opacity: .44, depthWrite: false }));
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.012, .018, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false }));
      scene.add(halo, core);
      return { halo, core, rings: [] };
    });

    const audio = createAudioEngine(() => toast("Audio Web indisponible sur ce navigateur"));
    document.addEventListener("pointerdown", () => audio.start(), { once: true, capture: true });
    document.addEventListener("touchstart", () => audio.start(), { once: true, capture: true, passive: true });
    audio.setVolumes(masterVolume, sfxVolume);
    audio.setMuted(muted);
    function startAudio() { audio.start(); }
    function sound(type) { audio.play(type, { meltActive, overdriveTime, comboCount, meltHeat }); }

    const forward = new THREE.Vector3();
    const startPos = new THREE.Vector3();
    const endPos = new THREE.Vector3();
    const beamDirection = new THREE.Vector3();
    const beamUp = new THREE.Vector3(0, 1, 0);
    const beamOrientation = new THREE.Quaternion();
    const targetPos = new THREE.Vector3();
    const cameraTarget = new THREE.Vector3();
    const cameraDesired = new THREE.Vector3();
    const pickupTarget = new THREE.Vector3();
    const particlePosition = new THREE.Vector3();
    const footPosition = new THREE.Vector3();
    const pickupOffset = new THREE.Vector3(0, 1.2, 0);
    const particleColor = new THREE.Color();
    const radarCanvas = $("miniRadar");
    const radarContext = radarCanvas.getContext("2d");
    let radarTimer = 0;
    function drawRadar() {
      const context = radarContext;
      if (!context || !radarVisible) return;
      const center = 64;
      const radius = 57;
      context.clearRect(0, 0, 128, 128);
      context.strokeStyle = "rgba(133,229,255,.28)";
      context.lineWidth = 1;
      for (const ring of [18, 36, 54]) {
        context.beginPath();
        context.arc(center, center, ring, 0, Math.PI * 2);
        context.stroke();
      }
      context.beginPath();
      context.moveTo(center, 8);
      context.lineTo(center, 120);
      context.moveTo(8, center);
      context.lineTo(120, center);
      context.stroke();
      const mark = (x, z, color, size = 3) => {
        const dx = (x - player.position.x) * .68;
        const dz = (z - player.position.z) * .68;
        const distance = Math.hypot(dx, dz);
        const scale = distance > radius ? radius / distance : 1;
        context.fillStyle = color;
        context.beginPath();
        context.arc(center + dx * scale, center + dz * scale, size, 0, Math.PI * 2);
        context.fill();
      };
      for (const block of blocks) if (block.alive) mark(block.root.position.x, block.root.position.z, "#72eaff", 2);
      mark(-3.2, 7, "#73ffd6", 4);
      if (meteor?.alive) mark(meteor.root.position.x, meteor.root.position.z, "#be78ff", 4);
      context.fillStyle = "#ffffff";
      context.shadowColor = "#57efff";
      context.shadowBlur = 9;
      context.beginPath();
      context.arc(center, center, 4, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
    }
    function findTargets(maxCount, maxRange, includeBoss = true, omnidirectional = false) {
      scene.updateMatrixWorld(true);
      forward.set(Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      targetCandidates.length = 0;
      targetResult.length = 0;
      if (includeBoss && titan?.alive) {
        const cores = titan.cores.filter((core) => {
          core.root.getWorldPosition(core.worldPosition || (core.worldPosition = new THREE.Vector3()));
          return core.worldPosition.distanceTo(player.position) < maxRange + 12;
        }).sort((a, b) => a.worldPosition.distanceToSquared(player.position) - b.worldPosition.distanceToSquared(player.position));
        for (const core of cores) if (targetResult.length < maxCount) targetResult.push(core);
      }
      if (includeBoss && meteor?.alive && targetResult.length < maxCount) {
        const dx = meteor.root.position.x - player.position.x, dz = meteor.root.position.z - player.position.z;
        if (Math.hypot(dx, dz) < maxRange + 5) targetResult.push(meteor);
      }
      for (const geyser of geysers) {
        if (!geyser.alive) continue;
        const distance = Math.hypot(geyser.root.position.x - player.position.x, geyser.root.position.z - player.position.z);
        if (distance < maxRange && targetResult.length < maxCount) {
          geyser.targetScore = distance;
          targetCandidates.push(geyser);
        }
      }
      targetCandidates.sort((a, b) => a.targetScore - b.targetScore);
      for (const geyser of targetCandidates) if (targetResult.length < maxCount) targetResult.push(geyser);
      targetCandidates.length = 0;
      for (const block of blocks) {
        if (!block.alive) continue;
        const dx = block.root.position.x - player.position.x;
        const dz = block.root.position.z - player.position.z;
        const distance = Math.hypot(dx, dz);
        const facing = (dx * forward.x + dz * forward.z) / Math.max(.001, distance);
        if (distance < maxRange && (omnidirectional || facing > -.68)) {
          block.targetScore = distance * (1.2 - facing * .47);
          targetCandidates.push(block);
        }
      }
      targetCandidates.sort((a, b) => a.targetScore - b.targetScore);
      for (let i = 0; i < targetCandidates.length && targetResult.length < maxCount; i++) targetResult.push(targetCandidates[i]);
      return targetResult;
    }
    function placeBeam(beam, from, to, plasma) {
      const direction = beamDirection.subVectors(to, from);
      const length = direction.length();
      if (length < .001) { beam.halo.visible = beam.core.visible = false; beam.rings.forEach((ring) => { ring.visible = false; }); return; }
      direction.normalize();
      beam.halo.position.copy(from).add(to).multiplyScalar(.5);
      beam.core.position.copy(beam.halo.position);
      beam.halo.scale.set(plasma ? 1.75 : 1, length, plasma ? 1.75 : 1);
      beam.core.scale.set(plasma ? 1.3 : 1, length, plasma ? 1.3 : 1);
      beamOrientation.setFromUnitVectors(beamUp, direction);
      beam.halo.quaternion.copy(beamOrientation);
      beam.core.quaternion.copy(beamOrientation);
      beam.halo.material.color.setHex(plasma ? 0x8a62ff : laserColor);
      beam.core.material.color.setHex(plasma ? 0xc3acff : laserColor);
      beam.halo.visible = beam.core.visible = true;
      beam.halo.material.opacity = plasma ? .76 : .48 + Math.sin(elapsed * 32) * .08;
      beam.rings.forEach((ring, index) => {
        const progress = (elapsed * 1.8 + index / beam.rings.length) % 1;
        ring.position.copy(from).addScaledVector(direction, length * progress);
        ring.quaternion.copy(beamOrientation);
        ring.scale.setScalar(plasma ? 1.45 : 1);
        ring.visible = true;
      });
    }
    function hideBeams(list = beams) {
      for (const beam of list) {
        beam.halo.visible = beam.core.visible = false;
        beam.rings.forEach((ring) => { ring.visible = false; });
      }
    }
    function makeShard(position, theme, scale = 1) {
      if (shards.length >= 180) {
        const oldest = shards.shift();
        world.remove(oldest.mesh);
        oldest.mesh.geometry.dispose();
        oldest.mesh.material.dispose();
      }
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(random(.12, .28) * scale, 0),
        new THREE.MeshStandardMaterial({ color: theme.ice, emissive: theme.accent, emissiveIntensity: .18, roughness: .25, transparent: true, opacity: .9, flatShading: true })
      );
      mesh.position.copy(position);
      world.add(mesh);
      shards.push({ mesh, velocity: new THREE.Vector3(random(-4, 4), random(2, 7), random(-4, 4)), life: random(.9, 1.5), spin: random(-5, 5) });
    }
    function releaseBlock(block) {
      if (!block.alive) return;
      block.alive = false;
      block.root.visible = false;
      completed = Math.min(blocks.length, completed + 1);
      meltedTotal++;
      comboCount = comboTimer > 0 ? comboCount + 1 : 1;
      comboTimer = 5;
      onMissionEvent("melt");
      makePuddle(block);
      block.puddle.material.opacity = .68;
      block.puddle.userData.full = true;
      const center = block.root.position.clone().add(new THREE.Vector3(0, block.height * .5, 0));
      for (let i = 0; i < 10; i++) makeShard(center, sectorColor(sector), block.size * .8);
      const rewardPosition = center.clone().add(new THREE.Vector3(0, .35, 0));
      const gem = block.gem;
      world.remove(block.root);
      const pickup = new THREE.Mesh(gem.geometry.clone(), gem.material.clone());
      pickup.position.copy(rewardPosition);
      pickup.scale.setScalar(1.3);
      world.add(pickup);
      pickups.push({ mesh: pickup, reward: Math.ceil(block.reward * (comboCount >= 8 ? 3 : comboCount >= 4 ? 2 : comboCount >= 2 ? 1.5 : 1.2) * (1 + upgrades.magnet * .12) * (1 + discovered.size * .05) * (1 + solarCores * .5)), type: block.type, life: 0, starting: pickup.position.clone() });
      shake = Math.max(shake, .17);
      emitParticles(center, 20, "spark");
      makeShockwave(new THREE.Vector3(block.root.position.x, block.root.position.y, block.root.position.z), 0x67eaff);
      haptic(20);
      sound("crack");
      save();
      updateHud();
    }
    function releaseMeteor() {
      if (!meteor?.alive) return;
      meteor.alive = false;
      meteor.root.visible = false;
      const center = meteor.root.position.clone().add(new THREE.Vector3(0, 1, 0));
      for (let i = 0; i < 18; i++) makeShard(center, { ice: 0xb28cff, accent: 0xb44aff }, 1.7);
      const pickup = new THREE.Mesh(new THREE.OctahedronGeometry(.65, 1), new THREE.MeshStandardMaterial({ color: 0xf0c6ff, emissive: 0xc250ff, emissiveIntensity: 1.8, metalness: .5, roughness: .16 }));
      pickup.position.copy(center);
      world.add(pickup);
      pickups.push({ mesh: pickup, reward: Math.ceil(220 * (1 + sector * .28) * (1 + upgrades.magnet * .12) * (1 + discovered.size * .05)), type: "Noyau Solaire", life: 0, starting: pickup.position.clone() });
      shake = .7;
      sound("crack");
      $("bossMarker").style.display = "none";
      updateHud();
    }
    function eruptGeyser(geyser) {
      if (geyser.erupted) return;
      geyser.alive = false;
      geyser.erupted = true;
      geyser.dome.visible = false;
      geyser.vent.visible = true;
      geyser.ring.material.color.setHex(0x64efff);
      geyser.vent.material.emissive.setHex(0xff8248);
      geyser.vent.material.emissiveIntensity = 2;
      const position = geyser.root.position.clone().add(new THREE.Vector3(0, 1, 0));
      emitParticles(position, 30, "spark");
      makeShockwave(geyser.root.position, 0x7deaff);
      sound("geyser");
      onMissionEvent("geyser");
      toast("GEYSER THERMIQUE ACTIVÉ · DASH RECHARGÉ");
      updateHud();
    }
    function spawnTitan() {
      if (titan?.alive) return;
      const root = new THREE.Group();
      root.position.set(0, getTerrainHeight(0, 0), 0);
      const ice = new THREE.MeshStandardMaterial({ color: 0x101d32, emissive: 0x063e60, emissiveIntensity: .7, metalness: .48, roughness: .2, flatShading: true });
      const armor = new THREE.MeshStandardMaterial({ color: 0x203c50, emissive: 0x0b7f9e, emissiveIntensity: .58, metalness: .62, roughness: .25, flatShading: true });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.25, 2.6, 5, 8), ice);
      body.position.y = 3.15;
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.95, 1), armor);
      head.position.y = 5.45;
      const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(.62, 2.1, 4, 7), ice);
      leftArm.position.set(-2.05, 3.35, 0);
      leftArm.rotation.z = -.28;
      const rightArm = leftArm.clone();
      rightArm.position.x = 2.05;
      rightArm.rotation.z = .28;
      const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(.68, 1.75, 4, 7), armor);
      leftLeg.position.set(-.78, 1.2, 0);
      const rightLeg = leftLeg.clone();
      rightLeg.position.x = .78;
      root.add(body, head, leftArm, rightArm, leftLeg, rightLeg);
      const cores = [];
      for (const [x, y, z] of [[0, 3.7, 1.05], [-1.6, 3.4, .55], [1.6, 3.4, .55]]) {
        const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(.48, 1), new THREE.MeshStandardMaterial({ color: 0x74f4ff, emissive: 0x23d9ff, emissiveIntensity: 2, metalness: .4, roughness: .12 }));
        coreMesh.position.set(x, y, z);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(.68, .045, 6, 20), new THREE.MeshBasicMaterial({ color: 0x83f7ff, transparent: true, opacity: .8 }));
        halo.position.copy(coreMesh.position);
        root.add(coreMesh, halo);
        cores.push({ root: coreMesh, group: coreMesh, halo, hp: 15 + sector * 1.5, toughness: 15 + sector * 1.5, alive: true, isTitanCore: true });
      }
      root.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
      world.add(root);
      titan = { root, cores, alive: true, waveTimer: 4, telegraph: 0, waveRadius: 0 };
      titanWave = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0x8beaff, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
      titanWave.rotation.x = -Math.PI / 2;
      titanWave.position.set(0, getTerrainHeight(0, 0) + .16, 0);
      titanWave.visible = false;
      world.add(titanWave);
      $("bossMarker").textContent = "TITAN DE GLACE · NOYAUX ACTIFS";
      $("bossMarker").style.display = "block";
      $("shockFlash").style.opacity = ".95";
      flashTimer = .55;
      shake = .9;
      emitParticles(root.position.clone().add(new THREE.Vector3(0, 2, 0)), 42, "spark");
      sound("boss");
      haptic(55);
      toast("TITAN DE GLACE · VISEZ LES TROIS NOYAUX");
    }
    function releaseTitanCore(core) {
      if (!core.alive) return;
      core.alive = false;
      core.root.visible = false;
      core.halo.visible = false;
      emitParticles(core.root.getWorldPosition(new THREE.Vector3()), 20, "spark");
      makeShockwave(core.root.getWorldPosition(new THREE.Vector3()), 0x6ceeff);
      sound("crack");
      if (!titan.cores.some((item) => item.alive)) {
        titan.alive = false;
        const center = titan.root.position.clone().add(new THREE.Vector3(0, 4, 0));
        for (let i = 0; i < 32; i++) makeShard(center, { ice: 0x79efff, accent: 0x38bfff }, 1.7);
        const reward = new THREE.Mesh(new THREE.IcosahedronGeometry(.85, 1), new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffaa37, emissiveIntensity: 2.2, metalness: .54, roughness: .14 }));
        reward.position.copy(center);
        world.add(reward);
        pickups.push({ mesh: reward, reward: Math.ceil(900 * (1 + sector * .3) * (1 + solarCores * .5)), type: "Couronne de Glace Légendaire", life: 0, starting: reward.position.clone() });
        for (let i = 0; i < 6; i++) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(.19, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8af5ff }));
          orb.position.copy(center).add(new THREE.Vector3(random(-3, 3), random(-1, 2), random(-3, 3)));
          world.add(orb);
          pickups.push({ mesh: orb, reward: Math.ceil(70 * (1 + sector * .2)), type: null, life: 0, starting: orb.position.clone() });
        }
        titanWave.visible = false;
        toast("TITAN VAINCU · RELIQUE LÉGENDAIRE");
        sound("boss");
        haptic(70);
      } else {
        toast(`NOYAU DU TITAN DÉTRUIT · ${titan.cores.filter((item) => item.alive).length} RESTANT(S)`);
      }
      updateHud();
    }
    function updateTitan(delta) {
      if (!titan) return;
      if (!titan.alive) {
        world.remove(titan.root);
        titan.root.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); });
        titan = null;
        $("bossMarker").style.display = "none";
        updateHud();
        return;
      }
      titan.root.rotation.y = Math.sin(elapsed * .45) * .12;
      for (const core of titan.cores) if (core.alive) {
        core.root.rotation.y += delta * 1.5;
        core.halo.rotation.z += delta * .7;
      }
      if (titan.telegraph > 0) {
        titan.telegraph -= delta;
        const progress = 1 - Math.max(0, titan.telegraph) / 1.2;
        titanWave.visible = true;
        titanWave.scale.setScalar(.3 + progress * 13);
        titanWave.material.opacity = .78 * (1 - progress * .45);
        if (titan.telegraph <= 0) {
          titanWave.visible = false;
          const dx = player.position.x - titan.root.position.x, dz = player.position.z - titan.root.position.z;
          if (Math.hypot(dx, dz) < 14 && dashDuration <= 0) {
            const distance = Math.max(.001, Math.hypot(dx, dz));
            player.position.x += dx / distance * 4;
            player.position.z += dz / distance * 4;
            shake = Math.max(shake, .32);
            haptic(35);
            toast("ONDE DE GIVRE · ESQUIVEZ AVEC DASH");
          }
          makeShockwave(titan.root.position, 0x71dcff);
        }
      } else {
        titan.waveTimer -= delta;
        if (titan.waveTimer <= 0) {
          titan.telegraph = 1.2;
          titan.waveTimer = 5.5;
          titanWave.scale.setScalar(.3);
          titanWave.material.opacity = .85;
          titanWave.visible = true;
          toast("ONDE DE GIVRE · DASH !");
        }
      }
    }
    function meltTargets(delta, targetList, strength = 1) {
      const plasma = overdriveTime > 0;
      const heat = (1.15 + upgrades.power * .78) * (plasma ? 2.5 : 1) * strength;
      scene.updateMatrixWorld(true);
      muzzleMesh.getWorldPosition(startPos);
      meltHeat = targetList.length ? targetList.reduce((sum, block) => sum + (1 - clamp(block.hp / block.toughness, 0, 1)), 0) / targetList.length : 0;
      let beamIndex = 0;
      for (const targetBlock of targetList) {
        const block = targetBlock;
        if (targetBlock.isMeteor || targetBlock.isTitanCore) {
          targetBlock.root.getWorldPosition(endPos);
          endPos.y += targetBlock.isMeteor ? .8 : 0;
        } else targetBlock.group.getWorldPosition(endPos);
        targetPos.copy(endPos);
        if (strength >= .9 && beamIndex < beams.length) placeBeam(beams[beamIndex++], startPos, endPos, plasma);
        const rate = block.isMeteor ? heat * .74 : heat;
        block.hp -= delta * rate / block.toughness;
        if (block.isTitanCore) {
          block.root.material.emissiveIntensity = 1.8 + Math.sin(elapsed * 18) * .5;
          block.root.scale.setScalar(Math.max(.45, block.hp / block.toughness));
          if (block.hp <= 0) releaseTitanCore(block);
        } else if (block.isGeyser) {
          block.dome.material.emissiveIntensity = 1.1 + Math.sin(elapsed * 15) * .5;
          block.dome.scale.setScalar(Math.max(.3, block.hp / block.toughness));
          if (block.hp <= 0) eruptGeyser(block);
        } else if (!block.isMeteor) {
          const ratio = clamp(block.hp / block.toughness, .035, 1);
          const scale = Math.cbrt(ratio);
          block.root.scale.setScalar(scale);
          block.root.scale.y = scale * (.72 + ratio * .28);
          block.ice.material.opacity = .38 + ratio * .2;
          block.ice.material.emissive.setHex(ratio < .45 ? 0x79371f : 0x0a3d62);
          if (!block.puddle) makePuddle(block);
          block.puddle.scale.set(block.size * (.26 + (1 - ratio) * .5), block.size * (.26 + (1 - ratio) * .5), 1);
          block.puddle.material.opacity = .12 + (1 - ratio) * .6;
          if (block.mega) {
            block.healthBack.visible = block.healthFront.visible = true;
            block.healthFront.scale.x = Math.max(.03, ratio);
          }
          if (ratio < .32 && randomSource() < .25) emitParticles(targetPos, 1, "spark");
        } else {
          block.ice.material.emissiveIntensity = 1.2 + Math.sin(elapsed * 18) * .35;
          if (block.hp < 0) releaseMeteor();
        }
        if (!block.isMeteor && !block.isTitanCore && !block.isGeyser && block.hp <= 0) releaseBlock(block);
        if (!block.alive && strength >= .9 && beamIndex > 0) hideBeams([beams[Math.min(beamIndex - 1, beams.length - 1)]]);
        if (overdriveTime <= 0) overdrive = Math.min(100, overdrive + delta * 11 * strength);
      }
      if (strength >= .9 && !targetList.some((block) => block.alive)) hideBeams();
      if (strength >= .9) for (let i = beamIndex; i < beams.length; i++) hideBeams([beams[i]]);
      heatTimer -= delta;
      if (heatTimer <= 0 && targetList.length) {
        for (const block of targetList) {
          if (block.isMeteor || block.isTitanCore) block.root.getWorldPosition(particlePosition);
          else block.group.getWorldPosition(particlePosition);
          particlePosition.y += block.height ? block.height * .08 : .5;
          emitParticles(particlePosition, 3);
        }
        heatTimer = .09;
      }
      if (targetList.length && randomSource() < .035) sound("crack");
    }

    function spawnMeteor() {
      if (meteor?.alive) return;
      const angle = random(0, Math.PI * 2);
      const radius = random(10, 17);
      const x = player.position.x + Math.cos(angle) * radius;
      const z = player.position.z + Math.sin(angle) * radius;
      const base = getTerrainHeight(x, z);
      const root = new THREE.Group();
      root.position.set(x, 26, z);
      const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: 0x322449, emissive: 0x6d2a92, emissiveIntensity: .75, roughness: .2, metalness: .35, flatShading: true }));
      const aura = new THREE.Mesh(new THREE.SphereGeometry(2.15, 10, 8), new THREE.MeshBasicMaterial({ color: 0xb54aff, transparent: true, opacity: .12, side: THREE.BackSide }));
      root.add(ice, aura);
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(.12, .72, 4.8, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xb64dff, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }));
      trail.position.y = 3.2;
      root.add(trail);
      world.add(root);
      meteor = { root, ice, hp: 12, toughness: 12, reward: 0, alive: true, height: 3.4, isMeteor: true, base, falling: true, spin: random(-1.2, 1.2) };
      $("bossMarker").style.display = "block";
      $("shockFlash").style.opacity = ".9";
      flashTimer = .48;
      toast("ALERTE · SIGNATURE MÉTÉORITIQUE");
      sound("power");
      shake = .5;
    }
    function makeShockwave(position, color = 0xb966ff) {
      if (shockwave) { world.remove(shockwave); shockwave.geometry.dispose(); shockwave.material.dispose(); }
      shockwave = new THREE.Mesh(new THREE.RingGeometry(.5, .82, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
      shockwave.rotation.x = -Math.PI / 2;
      shockwave.position.copy(position);
      shockwave.position.y += .1;
      world.add(shockwave);
      shake = .55;
    }
    function updateShockwave(delta) {
      if (!shockwave) return;
      shockwave.scale.multiplyScalar(1 + delta * 4);
      shockwave.material.opacity = Math.max(0, shockwave.material.opacity - delta * .7);
      if (shockwave.material.opacity <= 0) {
        world.remove(shockwave);
        shockwave.geometry.dispose();
        shockwave.material.dispose();
        shockwave = null;
      }
    }
    function updateMeteor(delta) {
      if (!started) return;
      if (!meteor) {
        if (elapsed >= nextMeteorAt) {
          spawnMeteor();
          nextMeteorAt = elapsed + 45;
        }
        return;
      }
      if (!meteor.alive) {
        world.remove(meteor.root);
        meteor.root.traverse((child) => { if (child.geometry) child.geometry.dispose(); if (child.material) child.material.dispose(); });
        meteor = null;
        return;
      }
      meteor.root.rotation.y += delta * meteor.spin;
      if (meteor.falling) {
        meteor.root.position.y -= delta * 10;
        if (meteor.root.position.y <= meteor.base + 1.75) {
          meteor.root.position.y = meteor.base + 1.75;
          meteor.falling = false;
          makeShockwave(new THREE.Vector3(meteor.root.position.x, meteor.base, meteor.root.position.z));
          const crater = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshStandardMaterial({ color: 0x18283a, emissive: 0x492c72, emissiveIntensity: .46, roughness: .32, metalness: .38, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -1 }));
          crater.rotation.x = -Math.PI / 2;
          crater.position.set(meteor.root.position.x, meteor.base + .035, meteor.root.position.z);
          const craterRim = new THREE.Mesh(new THREE.TorusGeometry(2.12, .09, 6, 40), new THREE.MeshBasicMaterial({ color: 0xb85cff, transparent: true, opacity: .75 }));
          craterRim.rotation.x = Math.PI / 2;
          craterRim.position.copy(crater.position);
          crater.userData.rings = [craterRim];
          crater.userData.full = true;
          craterRim.userData.baseScale = 1;
          world.add(crater, craterRim);
          puddles.push(crater);
          emitParticles(meteor.root.position, 25, "spark");
          haptic(40);
        }
      }
      const marker = $("bossMarker");
      const distance = Math.round(meteor.root.position.distanceTo(player.position));
      marker.textContent = `☄ NOYAU · ${distance} m`;
    }

    function updateCamera(delta) {
      const distance = 7.4 - cameraZoom;
      const horizontal = Math.cos(cameraPitch) * distance;
      cameraDesired.set(
        player.position.x - Math.sin(cameraYaw) * horizontal,
        player.position.y + 2.8 + Math.sin(cameraPitch) * distance,
        player.position.z + Math.cos(cameraYaw) * horizontal
      );
      if (!camera.userData.ready) {
        camera.position.copy(cameraDesired);
        camera.userData.ready = true;
      } else camera.position.lerp(cameraDesired, 1 - Math.exp(-delta * 8));
      cameraTarget.set(player.position.x, player.position.y + 1.05, player.position.z);
      if (shake > 0) {
        const shakeAmount = shake * (reduceMotion ? .3 : 1);
        camera.position.x += random(-shakeAmount, shakeAmount) * .12;
        camera.position.y += random(-shakeAmount, shakeAmount) * .12;
        shake = Math.max(0, shake - delta * 1.8);
      }
      camera.lookAt(cameraTarget);
    }
    function resolveCollisions() {
      const playerRadius = .48;
      const separate = (x, z, radius) => {
        let dx = player.position.x - x;
        let dz = player.position.z - z;
        let distance = Math.hypot(dx, dz);
        const minimum = playerRadius + radius;
        if (distance >= minimum) return;
        if (distance < .001) { dx = 1; dz = 0; distance = 1; }
        const push = minimum - distance;
        player.position.x += dx / distance * push;
        player.position.z += dz / distance * push;
      };
      for (const block of blocks) {
        if (block.alive) separate(block.root.position.x, block.root.position.z, block.size * .52 * block.root.scale.x);
      }
      for (const geyser of geysers) separate(geyser.root.position.x, geyser.root.position.z, geyser.erupted ? .85 : .95);
      if (meteor?.alive && !meteor.falling) separate(meteor.root.position.x, meteor.root.position.z, 1.65);
      if (titan?.alive) separate(titan.root.position.x, titan.root.position.z, 3.2);
      const distance = Math.hypot(player.position.x, player.position.z);
      if (distance > 66) {
        player.position.x = player.position.x / distance * 66;
        player.position.z = player.position.z / distance * 66;
      }
      arenaBoundary.visible = distance > 59;
      arenaBoundary.material.opacity = .18 + Math.min(.38, (distance - 59) * .055);
    }
    function updateGeysers(delta) {
      geyserBoostTime = Math.max(0, geyserBoostTime - delta);
      geyserJump = Math.max(0, geyserJump - delta);
      for (const geyser of geysers) {
        geyser.ring.rotation.z += delta * (geyser.erupted ? 1.4 : .25);
        if (!geyser.erupted) continue;
        geyser.vent.scale.y = .8 + Math.sin(elapsed * 9 + geyser.index) * .22;
        geyser.steamTimer -= delta;
        if (geyser.steamTimer <= 0) {
          emitParticles(geyser.root.position.clone().add(new THREE.Vector3(0, random(1.3, 2.8), 0)), 4);
          geyser.steamTimer = .18;
        }
        geyser.touchTimer = Math.max(0, (geyser.touchTimer || 0) - delta);
        if (geyser.touchTimer <= 0 && Math.hypot(player.position.x - geyser.root.position.x, player.position.z - geyser.root.position.z) < 1.7) {
          geyser.touchTimer = 4;
          geyserBoostTime = 4;
          geyserJump = 1;
          dashCooldown = 0;
          emitParticles(player.position.clone().add(new THREE.Vector3(0, 1, 0)), 14);
          sound("power");
          toast("BOOST THERMIQUE · VITESSE +45 % · DASH RECHARGÉ");
        }
      }
    }
    function updateDrones(delta) {
      for (let i = 0; i < drones.length; i++) {
        const drone = drones[i];
        const active = i < upgrades.drones;
        drone.visible = active;
        if (!active) continue;
        const angle = elapsed * 1.25 + i * Math.PI * 2 / Math.max(1, upgrades.drones);
        drone.position.set(player.position.x + Math.cos(angle) * 2.1, player.position.y + 1.65 + Math.sin(elapsed * 2 + i) * .18, player.position.z + Math.sin(angle) * 2.1);
        drone.rotation.y += delta * 2;
      }
      if (!upgrades.drones || !started) { hideBeams(droneBeams); return; }
      droneFireTimer -= delta;
      if (droneFireTimer > 0) return;
      droneFireTimer = .18;
      for (let i = 0; i < upgrades.drones; i++) {
        const targets = findTargets(1, 11, false, true);
        if (!targets.length) { hideBeams([droneBeams[i]]); continue; }
        scene.updateMatrixWorld(true);
        drones[i].getWorldPosition(startPos);
        targets[0].group.getWorldPosition(endPos);
        placeBeam(droneBeams[i], startPos, endPos, overdriveTime > 0);
        meltTargets(delta, targets, .28);
      }
    }
    function updatePickups(delta) {
      for (let i = pickups.length - 1; i >= 0; i--) {
        const item = pickups[i];
        item.life += delta;
        item.mesh.rotation.y += delta * 2.8;
        pickupTarget.copy(player.position).add(pickupOffset);
        const progress = clamp(item.life / (.85 / (1 + upgrades.magnet * .12)), 0, 1);
        const arc = Math.sin(progress * Math.PI) * 2.2;
        item.mesh.position.lerpVectors(item.starting, pickupTarget, 1 - Math.pow(1 - progress, 2));
        item.mesh.position.y += arc;
        if (progress >= 1) {
          energy += item.reward;
          createFloatingText(`+${item.reward} ⚡`);
          sound("collect");
          haptic(25);
          const unique = item.type ? !discovered.has(item.type) : false;
          if (item.type && Object.prototype.hasOwnProperty.call(relics, item.type)) relics[item.type]++;
          if (unique) discovered.add(item.type);
          const phrase = item.type ? ({
            "Cristal Quantique": "Cristal quantique récupéré",
            "Cœur de Réacteur Doré": "Cœur de réacteur doré récupéré",
            "Fossile Alien Bioluminescent": "Fossile alien bioluminescent récupéré",
            "Cube Ancien Runique": "Cube ancien runique récupéré",
            "Créature Cryogénisée": "Créature cryogénisée récupérée",
            "Noyau Solaire": "Noyau solaire récupéré",
            "Module IA Flottant": "Module IA flottant récupéré",
            "Couronne de Glace Légendaire": "Couronne de glace légendaire récupérée"
          })[item.type] || `${item.type} récupéré` : "Orbe énergétique récupéré";
          toast(`${phrase} · +${item.reward} ⚡`);
          world.remove(item.mesh);
          item.mesh.geometry.dispose();
          item.mesh.material.dispose();
          pickups.splice(i, 1);
          save();
          updateHud();
        }
      }
    }
    function updateParticles(delta) {
      for (let i = 0; i < particleLimit; i++) {
        const data = particleData[i];
        if (!data.active) continue;
        data.life -= delta;
        particlePositions[i * 3] += data.velocity.x * delta;
        particlePositions[i * 3 + 1] += data.velocity.y * delta;
        particlePositions[i * 3 + 2] += data.velocity.z * delta;
        data.velocity.y -= delta * .5;
        if (data.life <= 0) {
          data.active = false;
          particlePositions[i * 3 + 1] = -1000;
        }
      }
      particleGeometry.attributes.position.needsUpdate = true;
      for (let i = shards.length - 1; i >= 0; i--) {
        const shard = shards[i];
        shard.life -= delta;
        shard.velocity.y -= delta * 9.8;
        shard.mesh.position.addScaledVector(shard.velocity, delta);
        shard.mesh.rotation.x += shard.spin * delta;
        shard.mesh.rotation.z += shard.spin * delta * .7;
        if (shard.mesh.position.y < getTerrainHeight(shard.mesh.position.x, shard.mesh.position.z)) shard.velocity.y *= -.28;
        shard.mesh.material.opacity = Math.min(.9, shard.life);
        if (shard.life <= 0) {
          world.remove(shard.mesh);
          shard.mesh.geometry.dispose();
          shard.mesh.material.dispose();
          shards.splice(i, 1);
        }
      }
    }
    function update(delta) {
      if (paused || campaignWon) return;
      elapsed += delta;
      if (started && !challengeMode) {
        runSeconds += delta;
        autosaveTimer += delta;
        if (autosaveTimer >= 10) {
          autosaveTimer = 0;
          save();
        }
      }
      if (!started) cameraYaw += delta * .14;
      radarTimer -= delta;
      if (radarTimer <= 0) {
        drawRadar();
        radarTimer = .12;
      }
      dashDuration = Math.max(0, dashDuration - delta);
      const podDistance = Math.hypot(player.position.x + 3.2, player.position.z - 7);
      const podRecharge = upgrades.orbital > 0 && podDistance < 2.85 ? 2 : 1;
      dashCooldown = Math.max(0, dashCooldown - delta * podRecharge);
      novaCooldown = Math.max(0, novaCooldown - delta * podRecharge);
      const dashCooldownMax = Math.max(1.6, 3.2 - upgrades.speed * .12);
      $("dashButton").style.setProperty("--cooldown", `${dashCooldown / dashCooldownMax * 360}deg`);
      $("novaButton").style.setProperty("--cooldown", `${novaCooldown / 9 * 360}deg`);
      $("dashButton").classList.toggle("cooling", dashCooldown > 0);
      $("novaButton").classList.toggle("cooling", novaCooldown > 0);
      $("dashButton").textContent = dashCooldown > 0 ? `DASH ${dashCooldown.toFixed(1)}` : "DASH";
      $("novaButton").textContent = novaCooldown > 0 ? `NOVA ${novaCooldown.toFixed(1)}` : "NOVA";
      if (challengeStartedAt && challengeMode) {
        challengeElapsed += delta * 1000;
        const time = challengeElapsed;
        $("challengeTime").textContent = formatTime(time, true);
        if (completed === blocks.length && pickups.length === 0) {
          challengeStartedAt = 0;
          challengeMode = false;
          randomSource = Math.random;
          try {
            const previous = Number(localStorage.getItem(challengeRecordKey)) || Infinity;
            if (time < previous) localStorage.setItem(challengeRecordKey, String(Math.floor(time)));
            $("challengeRecord").textContent = formatTime(Math.min(time, previous));
          } catch {
            $("challengeRecord").textContent = formatTime(time);
          }
          toast("DÉFI TERMINÉ · TEMPS ENREGISTRÉ");
        }
      }
      comboTimer = Math.max(0, comboTimer - delta);
      if (!comboTimer) comboCount = 0;
      const comboMultiplier = comboCount >= 8 ? 3 : comboCount >= 4 ? 2 : comboCount >= 2 ? 1.5 : 1.2;
      $("comboMeter").dataset.combo = `x${comboMultiplier.toFixed(1)}`;
      $("comboMeter").style.setProperty("--charge", `${overdrive * 3.6}deg`);
      auroraMaterial.uniforms.time.value = elapsed;
      sky.material.uniforms.time.value = elapsed;
      updateFlora(delta);
      if (podRadar) podRadar.rotation.y += delta * 1.4;
      for (let i = 0; i < podBeacons.length; i++) {
        const pulse = .65 + Math.sin(elapsed * 4 + i * Math.PI / 2) * .3;
        podBeacons[i].scale.setScalar(pulse);
      }
      ringPlanet.rotation.y = Math.sin(elapsed * .05) * .06;
      stars.rotation.y = elapsed * .003;
      stars.material.opacity = .68 + Math.sin(elapsed * 1.7) * .1;
      stars.position.set(player.position.x, 0, player.position.z);
      snow.position.set(player.position.x, 0, player.position.z);
      mountains.position.set(player.position.x, 0, player.position.z);
      aurora.position.set(player.position.x, 34, player.position.z - 67);
      aurora.rotation.y = -cameraYaw;
      const snowAttributes = snowGeometry.attributes.position;
      for (let i = 0; i < snowCount; i++) {
        let y = snowAttributes.getY(i) - delta * (1.7 + (i % 5) * .12);
        if (y < 0) y = 31 + randomSource() * 4;
        snowAttributes.setY(i, y);
        snowAttributes.setX(i, snowAttributes.getX(i) + Math.sin(elapsed + i) * delta * .08);
      }
      snowAttributes.needsUpdate = true;
      const forwardMove = started ? (keys.has("KeyW") || keys.has("KeyZ") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - joystickY : 0;
      const sideMove = started ? (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("KeyQ") || keys.has("ArrowLeft") ? 1 : 0) + joystickX : 0;
      const boost = dashDuration > 0;
      const baseFov = innerWidth < innerHeight ? 68 : 60;
      const dashFov = boost ? baseFov + 7 : baseFov;
      if (camera.fov !== dashFov) {
        camera.fov = dashFov;
        camera.updateProjectionMatrix();
      }
      const speed = (4.6 + upgrades.speed * .72) * (boost ? 2.45 : 1);
      const actualSpeed = speed * (overdriveTime > 0 ? 1.35 : 1) * (geyserBoostTime > 0 ? 1.45 : 1);
      const dx = (Math.sin(cameraYaw) * forwardMove + Math.cos(cameraYaw) * sideMove) * actualSpeed * delta;
      const dz = (-Math.cos(cameraYaw) * forwardMove + Math.sin(cameraYaw) * sideMove) * actualSpeed * delta;
      const movementSteps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .25));
      for (let step = 0; step < movementSteps; step++) {
        player.position.x += dx / movementSteps;
        player.position.z += dz / movementSteps;
        resolveCollisions();
      }
      const jumpHeight = geyserJump > 0 ? Math.sin((1 - geyserJump) * Math.PI) * 1.3 : 0;
      player.position.y = getTerrainHeight(player.position.x, player.position.z) + jumpHeight + (forwardMove || sideMove ? Math.abs(Math.sin(elapsed * 8)) * .045 : 0);
      if (forwardMove || sideMove) {
        footTimer -= delta;
        if (footTimer <= 0) {
          footPosition.set(player.position.x, player.position.y + .08, player.position.z + .42);
          emitParticles(footPosition, 1);
          footTimer = .12;
        }
        player.rotation.y = Math.atan2(dx, dz);
        torso.rotation.z = clamp(-sideMove * .1, -.13, .13);
        leftLeg.rotation.x = Math.sin(elapsed * 8) * .22;
        rightLeg.rotation.x = -leftLeg.rotation.x;
      } else {
        const idleAngle = cameraYaw + Math.PI;
        const angleDelta = Math.atan2(Math.sin(idleAngle - player.rotation.y), Math.cos(idleAngle - player.rotation.y));
        player.rotation.y += angleDelta * Math.min(1, delta * 4);
        torso.rotation.z *= .88;
        leftLeg.rotation.x *= .84;
        rightLeg.rotation.x *= .84;
      }
      playerLight.position.set(player.position.x, player.position.y + 2.1, player.position.z);
      cannonLight.position.set(player.position.x, player.position.y + 1.1, player.position.z - 1);
      cannonLight.intensity = meltActive ? 2.4 : 1.05;
      jetGlow.scale.setScalar(.85 + Math.sin(elapsed * 16) * .2 + (boost || overdriveTime > 0 ? .8 : 0));
      jetGlow2.scale.copy(jetGlow.scale);
      antenna.rotation.z = Math.sin(elapsed * 2.2) * .11;
      moon.position.set(player.position.x - 24, 35, player.position.z + 18);
      moon.target.position.set(player.position.x, player.position.y, player.position.z);
      updateCamera(delta);
      cameraZoom += ((meltActive ? .24 : 0) - cameraZoom) * Math.min(1, delta * 4);

      if (overdriveTime > 0) {
        overdriveTime -= delta;
        overdrive = Math.max(0, overdriveTime / 6 * 100);
        if (overdriveTime <= 0) { overdriveTime = 0; document.body.classList.remove("overdrive"); }
      } else if (overdrive >= 100) {
        overdriveTime = 6;
        overdrive = 100;
        document.body.classList.add("overdrive");
        toast("OVERDRIVE PLASMA · 6 SECONDES");
        onMissionEvent("overdrive");
        sound("power");
        shake = .2;
      }
      $("overdriveBar").style.width = `${overdrive}%`;
      $("overdriveLabel").textContent = overdriveTime > 0 ? "OVERDRIVE PLASMA" : "CHARGE PLASMA";

      if ((meltActive || autoFire) && started) {
        const range = (13 + upgrades.range * 2) * (overdriveTime > 0 ? 1.5 : 1);
        const targetCount = 1 + Math.min(3, Math.floor((upgrades.range - 1) / 2));
        const targets = findTargets(targetCount, range);
        if (targets.length) {
          scene.updateMatrixWorld(true);
          if (targets[0].isMeteor || targets[0].isTitanCore) targets[0].root.getWorldPosition(endPos);
          else targets[0].group.getWorldPosition(endPos);
          const dxTo = endPos.x - player.position.x;
          const dzTo = endPos.z - player.position.z;
          const aimAngle = Math.atan2(dxTo, dzTo);
          const angleDelta = Math.atan2(Math.sin(aimAngle - player.rotation.y), Math.cos(aimAngle - player.rotation.y));
          player.rotation.y += angleDelta * Math.min(1, delta * 8);
          targetLockRing.position.copy(endPos);
          targetLockRing.scale.setScalar(targets[0].size ? Math.max(.8, targets[0].size * .4) : 1);
          targetLockRing.material.opacity = .66 + Math.sin(elapsed * 8) * .18;
          targetLockRing.visible = true;
          meltTargets(delta, targets);
          tool.rotation.z = Math.sin(elapsed * 32) * .035;
        } else { hideBeams(); targetLockRing.visible = false; }
      } else {
        hideBeams(beams.slice(0, 4));
        targetLockRing.visible = false;
      }
      if (orbitalBeamTime > 0) {
        orbitalBeamTime = Math.max(0, orbitalBeamTime - delta);
        if (!orbitalBeamTime) hideBeams([beams[4]]);
      }
      if (started && upgrades.orbital) {
        orbitalCooldown -= delta;
        const target = findTargets(1, 100, true, true)[0];
        if (target && orbitalTurret && podRoot) {
          target.isMeteor ? target.root.getWorldPosition(endPos) : target.group.getWorldPosition(endPos);
          const dxToPod = endPos.x - podRoot.position.x, dzToPod = endPos.z - podRoot.position.z;
          const turretAngle = Math.atan2(dxToPod, dzToPod);
          const deltaAngle = Math.atan2(Math.sin(turretAngle - orbitalTurret.rotation.y), Math.cos(turretAngle - orbitalTurret.rotation.y));
          orbitalTurret.rotation.y += deltaAngle * Math.min(1, delta * 3);
          orbitalTurret.children[0].material.emissiveIntensity = .6 + (1 - clamp(orbitalCooldown / 16, 0, 1)) * 1.8;
        }
        if (orbitalCooldown <= 0) {
          if (target) {
            scene.updateMatrixWorld(true);
            if (target.isMeteor) target.root.getWorldPosition(endPos);
            else target.group.getWorldPosition(endPos);
            startPos.copy(endPos);
            startPos.y += 48;
            meltTargets(.45, [target], 8);
            hideBeams(beams.slice(0, 4));
            placeBeam(beams[4], startPos, endPos, true);
            orbitalBeamTime = .42;
            makeShockwave(endPos, 0x8c7bff);
            toast("CANON ORBITAL · FRAPPE CONFIRMÉE");
            sound("orbital");
            shake = Math.max(shake, .24);
          }
          orbitalCooldown = 16;
        }
      }
      nozzle.material.color.setHex(overdriveTime > 0 ? 0xb785ff : upgrades.power >= 7 ? 0x7affed : 0x48ddff);
      sound("hum");
      updateDrones(delta);
      updatePickups(delta);
      if (started && !campaignCompleted && !challengeMode && sector >= 5 && completed === blocks.length && pickups.length === 0) finishCampaign();
      updateGeysers(delta);
      if (started && completed === blocks.length && pickups.length === 0 && sector % 3 === 0 && titanSpawnedSector !== sector && !challengeMode) {
        titanSpawnedSector = sector;
        spawnTitan();
      }
      updateTitan(delta);
      const nearestRelic = blocks.find((block) => block.alive);
      if (nearestRelic) {
        scene.updateMatrixWorld(true);
        nearestRelic.group.getWorldPosition(relicLight.position);
      } else relicLight.position.set(player.position.x, player.position.y + 1, player.position.z);
      updateParticles(delta);
      for (const block of blocks) {
        if (!block.alive) {
          block.gem.rotation.y += delta * 1.4;
          continue;
        }
        block.gem.rotation.y += delta * (1.05 + block.index % 3 * .15);
        block.gem.position.y = block.height * .48 + Math.sin(elapsed * 2.2 + block.index) * .045;
      }
      for (const puddle of puddles) {
        if (puddle.userData.full) puddle.material.opacity = .64 + Math.sin(elapsed * 1.6 + puddle.position.x) * .035;
        for (const [index, ring] of (puddle.userData.rings || []).entries()) {
          const phase = (elapsed * .45 + index * .5) % 1;
          ring.scale.setScalar(ring.userData.baseScale * (1 + phase * .55));
          ring.material.opacity = .34 * (1 - phase);
        }
        if (randomSource() < delta * .8) {
          particlePosition.set(puddle.position.x + random(-.25, .25), puddle.position.y + .2, puddle.position.z + random(-.25, .25));
          emitParticles(particlePosition, 1);
        }
      }
      updateMeteor(delta);
      updateShockwave(delta);
      if (ascensionTime > 0) {
        ascensionTime = Math.max(0, ascensionTime - delta);
        ascensionBeam.material.opacity = ascensionTime / 1.2 * .7;
        if (!ascensionTime) ascensionBeam.visible = false;
      }
      if (flashTimer > 0) {
        flashTimer -= delta;
        $("shockFlash").style.opacity = String(Math.max(0, flashTimer * 1.8));
      }
      if (completed / blocks.length >= .7 && completed < blocks.length) {
        compass.visible = true;
        let nearest = null;
        let nearestDistance = Infinity;
        for (const block of blocks) {
          if (!block.alive) continue;
          const distance = block.root.position.distanceToSquared(player.position);
          if (distance < nearestDistance) {
            nearest = block;
            nearestDistance = distance;
          }
        }
        let nearestAngle = 0;
        if (nearest) {
          const dxTo = nearest.root.position.x - player.position.x, dzTo = nearest.root.position.z - player.position.z;
          nearestAngle = Math.atan2(dxTo, -dzTo);
          compass.rotation.y = nearestAngle - player.rotation.y;
          compassRing.material.opacity = .64 + Math.sin(elapsed * 4) * .2;
        }
        meteorArrow.visible = Boolean(meteor?.alive);
        if (meteor?.alive) {
          const dxTo = meteor.root.position.x - player.position.x, dzTo = meteor.root.position.z - player.position.z;
          meteorArrow.rotation.y = Math.atan2(dxTo, -dzTo) - nearestAngle;
        }
      } else {
        compass.visible = Boolean(meteor?.alive);
        meteorArrow.visible = Boolean(meteor?.alive);
        if (meteor?.alive) {
          const dxTo = meteor.root.position.x - player.position.x, dzTo = meteor.root.position.z - player.position.z;
          compass.rotation.y = -player.rotation.y;
          meteorArrow.rotation.y = Math.atan2(dxTo, -dzTo);
        }
      }
    }
    function animate(now) {
      requestAnimationFrame(animate);
      const delta = Math.min((now - lastTime) / 1000, .05);
      lastTime = now;
      update(delta);
      renderer.render(scene, camera);
      renderRelicScene(delta);
    }
    requestAnimationFrame(animate);

    function setMelt(active) {
      meltActive = active && started && !paused && !campaignWon && !document.body.classList.contains("modal-open");
      $("meltButton").classList.toggle("active", meltActive);
      sound("hum");
    }
    function useDash() {
      if (!started || paused || campaignWon || dashCooldown > 0) return;
      dashDuration = .28;
      dashCooldown = Math.max(1.6, 3.2 - upgrades.speed * .12);
      shake = Math.max(shake, .12);
      emitParticles(player.position.clone().add(new THREE.Vector3(0, .7, 0)), 12);
      sound("dash");
      haptic(20);
    }
    function useNova() {
      if (!started || paused || campaignWon || novaCooldown > 0) return;
      novaCooldown = 9;
      geyserJump = 1;
      const targets = findTargets(8, 15, true, true);
      if (targets.length) meltTargets(.35, targets, 8);
      makeShockwave(player.position, 0x64eaff);
      emitParticles(player.position, 36, "spark");
      shake = Math.max(shake, .34);
      sound("nova");
      haptic(35);
    }
    function formatTime(milliseconds, tenths = false) {
      const seconds = Math.floor(milliseconds / 1000);
      const base = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
      return tenths ? `${base}.${Math.floor(milliseconds % 1000 / 100)}` : base;
    }
    function finishCampaign() {
      if (campaignWon) return;
      campaignWon = true;
      campaignCompleted = true;
      $("victoryTime").textContent = formatTime(runSeconds * 1000);
      $("victoryMelted").textContent = meltedTotal.toLocaleString("fr-FR");
      $("victoryUpgrades").textContent = upgradesBought.toLocaleString("fr-FR");
      save();
      sound("victory");
      overlayControls.open("victoryPanel");
    }
    function startGame() {
      if (started) return;
      started = true;
      paused = false;
      geyserJump = 1;
      nextMeteorAt = Math.max(nextMeteorAt, elapsed + 45);
      $("startScreen").style.display = "none";
      document.body.classList.remove("game-title");
      startAudio();
      renderer.domElement.requestPointerLock?.();
      if (!onboardingSeen) {
        onboardingSeen = true;
        document.body.classList.add("onboarding");
        onboardingTimer = window.setTimeout(endOnboarding, 4000);
        save();
      }
      const hasOfflineReward = pendingOfflineEnergy > 0;
      if (hasOfflineReward) {
        $("offlineEnergy").textContent = `${pendingOfflineEnergy.toLocaleString("fr-FR")} ⚡`;
        $("offlineButton").textContent = `DRONES · +${pendingOfflineEnergy.toLocaleString("fr-FR")} ⚡`;
        $("offlineButton").classList.remove("hidden");
      }
      toast(hasOfflineReward ? "RÉCOLTE DES DRONES DISPONIBLE" : "EXPÉDITION LANCÉE · RELIQUES À DÉCOUVRIR");
    }
    let onboardingTimer = 0;
    function endOnboarding() {
      document.body.classList.remove("onboarding");
      clearTimeout(onboardingTimer);
    }
    document.addEventListener("pointerdown", () => {
      if (document.body.classList.contains("onboarding")) endOnboarding();
    });
    playButton.disabled = false;
    playButton.textContent = "JOUER";
    $("playButton").addEventListener("click", startGame);
    $("meltButton").addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setMelt(true);
      startAudio();
    });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) $("meltButton").addEventListener(eventName, () => setMelt(false));
    let confirmationAction = "reset";
    const overlayControls = bindOverlayControls({
      onModalChange: (open) => {
        paused = open || campaignWon;
        if (open) {
          setMelt(false);
          keys.clear();
          touchPointers.clear();
          joystickX = joystickY = 0;
          $("dynamicStick").classList.remove("visible");
          $("dynamicKnob").style.left = "50%";
          $("dynamicKnob").style.top = "50%";
          if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
        }
      },
      onConfirm: () => {
        if (confirmationAction === "prestige") {
          solarCores += Math.max(1, Math.floor(sector / 2));
          energy = 0;
          sector = 1;
          completed = 0;
          titanSpawnedSector = 0;
          upgrades.power = 1;
          upgrades.range = 1;
          upgrades.drones = 0;
          upgrades.speed = 1;
          upgrades.magnet = 1;
          upgrades.orbital = 0;
          player.position.set(0, getTerrainHeight(0, 4), 4);
          buildSector();
          save();
          updateHud();
          sound("power");
          toast("HYPER-FUSION · NOYAU SOLAIRE ACQUIS");
          confirmationAction = "reset";
          return;
        }
        try {
          localStorage.removeItem(saveKey);
          localStorage.removeItem("cryomelt-save");
          location.reload();
        } catch {
          toast("Impossible de réinitialiser la sauvegarde locale");
        }
      }
    });
    $("resumeButton").addEventListener("click", () => {
      overlayControls.close();
      if (started) renderer.domElement.requestPointerLock?.();
    });
    $("pauseSettingsButton").addEventListener("click", () => overlayControls.open("settingsPanel"));
    $("pauseRestartButton").addEventListener("click", () => {
      confirmationAction = "reset";
      $("confirmTitle").textContent = "RECOMMENCER L'EXPÉDITION ?";
      $("confirmDescription").textContent = "Toute la progression enregistrée sur cet appareil sera effacée.";
      overlayControls.open("confirmModal");
    });
    $("victoryContinue").addEventListener("click", () => {
      campaignWon = false;
      overlayControls.close();
      toast("MODE LIBRE · L'EXPÉDITION CONTINUE");
    });
    $("victoryNewGamePlus").addEventListener("click", () => {
      campaignWon = false;
      campaignCompleted = false;
      overlayControls.close();
      sector = 1;
      energy = 0;
      completed = 0;
      titanSpawnedSector = 0;
      upgrades.power = upgrades.range = upgrades.speed = upgrades.magnet = 1;
      upgrades.drones = upgrades.orbital = 0;
      meltedTotal = upgradesBought = runSeconds = 0;
      autoFire = false;
      $("autoButton").classList.remove("active");
      $("autoButton").setAttribute("aria-pressed", "false");
      $("autoButton").textContent = "AUTO";
      coils.visible = false;
      overdrive = overdriveTime = comboCount = comboTimer = 0;
      dashCooldown = novaCooldown = 0;
      document.body.classList.remove("overdrive");
      player.position.set(0, getTerrainHeight(0, 4), 4);
      nextMeteorAt = elapsed + 45;
      buildSector();
      save();
      updateHud();
      toast("NOUVELLE PARTIE + · NOYAUX SOLAIRES CONSERVÉS");
    });
    document.addEventListener("keydown", (event) => {
      if (event.code !== "Escape" || !started) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (campaignWon) return;
      if (paused && $("pausePanel").classList.contains("open")) {
        overlayControls.close();
        renderer.domElement.requestPointerLock?.();
      } else overlayControls.open("pausePanel");
    }, true);
    $("achievementGrid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-claim]");
      if (!button) return;
      const id = button.dataset.claim;
      const achievement = achievementData.find(([achievementId]) => achievementId === id);
      if (!achievement || !achievements.has(id) || claimedAchievements.has(id)) return;
      claimedAchievements.add(id);
      energy += achievement[3];
      save();
      updateHud();
      toast(`PRIME RÉCLAMÉE · +${achievement[3]} ⚡`);
    });
    $("codexGrid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-relic]");
      if (button && !button.disabled) inspectRelic(Number(button.dataset.relic));
    });
    $("relicCanvas").addEventListener("pointerdown", (event) => {
      relicDragPointer = event.pointerId;
      relicPointerX = event.clientX;
      event.currentTarget.setPointerCapture(event.pointerId);
    });
    $("relicCanvas").addEventListener("pointermove", (event) => {
      if (relicDragPointer !== event.pointerId || !relicObject) return;
      const dx = event.clientX - relicPointerX;
      relicObject.rotation.y += dx * .012;
      relicPointerX = event.clientX;
    });
    const releaseRelicPointer = (event) => {
      if (relicDragPointer === event.pointerId) relicDragPointer = null;
    };
    $("relicCanvas").addEventListener("pointerup", releaseRelicPointer);
    $("relicCanvas").addEventListener("pointercancel", releaseRelicPointer);
    $("offlineCollect").addEventListener("click", () => {
      if (pendingOfflineEnergy > 0) {
        energy += pendingOfflineEnergy;
        pendingOfflineEnergy = 0;
        $("offlineButton").classList.add("hidden");
        save();
        updateHud();
        toast("RÉCOLTE DES DRONES · ÉNERGIE RÉCUPÉRÉE");
      }
      overlayControls.close();
    });
    $("offlineButton").addEventListener("click", () => overlayControls.open("offlinePanel"));
    $("prestigeButton").addEventListener("click", () => {
      if (sector < 5) return;
      confirmationAction = "prestige";
      $("confirmTitle").textContent = "LANCER L'HYPER-FUSION ?";
      $("confirmDescription").textContent = `La progression et les améliorations seront réinitialisées contre ${Math.max(1, Math.floor(sector / 2))} Noyau(x) Solaire(s), conservés après fusion.`;
      overlayControls.open("confirmModal");
    });
    const challengeDate = new Date().toISOString().slice(0, 10);
    const challengeRecordKey = `cryomelt-daily-${challengeDate}`;
    $("challengeDate").textContent = challengeDate;
    try {
      const savedRecord = Number(localStorage.getItem(challengeRecordKey));
      $("challengeRecord").textContent = Number.isFinite(savedRecord) && savedRecord > 0 ? formatTime(savedRecord) : "—";
    } catch {
      $("challengeRecord").textContent = "Indisponible";
    }
    $("challengeStart").addEventListener("click", () => {
      let seed = 2166136261;
      for (const character of challengeDate) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
      randomSource = seededRandom(seed);
      challengeMode = true;
      challengeStartedAt = 1;
      challengeElapsed = 0;
      sector = 1;
      completed = 0;
      player.position.set(0, getTerrainHeight(0, 4), 4);
      buildSector();
      started = true;
      $("startScreen").style.display = "none";
      document.body.classList.remove("game-title");
      startAudio();
      overlayControls.close();
      toast("DÉFI QUOTIDIEN · SECTEUR SYNCHRONISÉ");
    });
    $("challengeCopy").addEventListener("click", async () => {
      const time = $("challengeTime").textContent;
      try {
        await navigator.clipboard.writeText(`CryoMelt ${challengeDate} · ${time}`);
        toast("TEMPS COPIÉ");
      } catch {
        toast("Copie indisponible sur ce navigateur");
      }
    });
    $("autoButton").addEventListener("click", () => {
      autoFire = !autoFire;
      $("autoButton").classList.toggle("active", autoFire);
      $("autoButton").setAttribute("aria-pressed", String(autoFire));
      $("autoButton").textContent = autoFire ? "AUTO · ON" : "AUTO";
      if (autoFire) startAudio();
    });
    $("dashButton").addEventListener("click", () => { useDash(); startAudio(); });
    $("novaButton").addEventListener("click", () => { useNova(); startAudio(); });
    $("muteButton").addEventListener("click", () => {
      muted = !muted;
      $("muteButton").textContent = muted ? "MUET" : "AUDIO";
      $("settingsAudio").textContent = muted ? "Désactivé" : "Activé";
      $("muteButton").setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
      audio.setMuted(muted);
      if (!muted && started) startAudio();
      save();
    });
    $("settingsAudio").addEventListener("click", () => $("muteButton").click());
    $("radarToggle").addEventListener("click", () => {
      radarVisible = !radarVisible;
      $("radarWrap").hidden = !radarVisible;
      save();
    });
    $("motionToggle").addEventListener("click", () => {
      reduceMotion = !reduceMotion;
      $("motionToggle").textContent = reduceMotion ? "Activé" : "Désactivé";
      $("motionToggle").setAttribute("aria-pressed", String(reduceMotion));
      save();
    });
    $("hapticsToggle").addEventListener("click", () => {
      hapticsEnabled = !hapticsEnabled;
      $("hapticsToggle").textContent = hapticsEnabled ? "Activées" : "Désactivées";
      $("hapticsToggle").setAttribute("aria-pressed", String(hapticsEnabled));
      save();
    });
    $("invertLookToggle").addEventListener("click", () => {
      invertLook = !invertLook;
      $("invertLookToggle").textContent = invertLook ? "Activé" : "Désactivé";
      $("invertLookToggle").setAttribute("aria-pressed", String(invertLook));
      save();
    });
    $("sensitivity").value = String(cameraSensitivity);
    $("sensitivity").addEventListener("input", (event) => {
      cameraSensitivity = Number(event.target.value);
    });
    $("sensitivity").addEventListener("change", save);
    $("masterVolume").value = String(masterVolume);
    $("sfxVolume").value = String(sfxVolume);
    const updateAudioVolumes = () => {
      masterVolume = Number($("masterVolume").value);
      sfxVolume = Number($("sfxVolume").value);
      audio.setVolumes(masterVolume, sfxVolume);
    };
    $("masterVolume").addEventListener("input", updateAudioVolumes);
    $("sfxVolume").addEventListener("input", updateAudioVolumes);
    $("masterVolume").addEventListener("change", save);
    $("sfxVolume").addEventListener("change", save);
    $("quality").value = quality;
    function applyQuality(mode) {
      quality = mode === "eco" ? "eco" : "high";
      const ratio = Math.min(window.devicePixelRatio || 1, quality === "eco" ? 1.25 : 2);
      renderer.setPixelRatio(ratio);
      renderer.shadowMap.enabled = quality === "high";
      moon.castShadow = quality === "high";
      particleCloud.visible = quality !== "eco";
      renderer.setSize(innerWidth, innerHeight);
      $("quality").value = quality;
      save();
    }
    $("quality").addEventListener("change", (event) => applyQuality(event.target.value));
    applyQuality(quality);
    for (const key of ["power", "range", "drones", "speed", "magnet", "orbital"]) {
      $(`buy${key[0].toUpperCase()}${key.slice(1)}`).addEventListener("click", () => {
        const max = key === "orbital" ? 1 : key === "drones" ? 3 : key === "power" ? 12 : 10;
        const cost = costFor(key);
        if (energy < cost || upgrades[key] >= max) return;
        energy -= cost;
        upgrades[key]++;
        upgradesBought++;
        coils.visible = upgrades.power >= 3;
        makeShockwave(player.position, 0x7df4ff);
        emitParticles(player.position.clone().add(new THREE.Vector3(0, 1, 0)), 18, "spark");
        shake = Math.max(shake, .16);
        save();
        updateHud();
        sound("upgrade");
        toast("MODULE INSTALLÉ · AMÉLIORATION ACTIVE");
      });
    }
    document.querySelectorAll(".skin-card").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.disabled) return;
        applySkin(button.dataset.skin);
        makeShockwave(player.position, bot.suitMaterial.color.getHex());
        emitParticles(player.position.clone().add(new THREE.Vector3(0, 1, 0)), 20, "spark");
        save();
        updateHud();
        sound("upgrade");
        toast("ARMURE ÉQUIPÉE");
      });
    });
    document.querySelectorAll(".laser-color").forEach((button) => {
      button.addEventListener("click", () => {
        laserColor = Number(button.dataset.laser);
        document.querySelectorAll(".laser-color").forEach((item) => item.classList.toggle("selected", item === button));
        beams.forEach((beam) => beam.halo.material.color.setHex(laserColor));
        save();
        sound("power");
      });
    });
    document.querySelectorAll(".laser-color").forEach((button) => {
      button.classList.toggle("selected", Number(button.dataset.laser) === laserColor);
    });
    $("nextSector").addEventListener("click", () => {
      if (completed < blocks.length || pickups.length > 0 || sector % 3 === 0 && (titanSpawnedSector !== sector || titan)) return;
      ascensionBeam.position.set(-3.2, getTerrainHeight(-3.2, 7) + 18, 7);
      ascensionBeam.visible = true;
      ascensionTime = 1.2;
      makeShockwave(new THREE.Vector3(-3.2, getTerrainHeight(-3.2, 7), 7), 0x8beeff);
      sector++;
      energy += 50 * sector;
      completed = 0;
      player.position.set(0, getTerrainHeight(0, 4), 4);
      if (meteor?.root) { world.remove(meteor.root); meteor.root.traverse((child) => { child.geometry?.dispose(); if (child.material) child.material.dispose(); }); meteor = null; }
      nextMeteorAt = elapsed + 45;
      buildSector();
      save();
      updateHud();
      sound("takeoff");
      toast(`SECTEUR ${String(sector).padStart(2, "0")} · ${sectorColor(sector).name}`);
    });

    addEventListener("keydown", (event) => {
      if (document.body.classList.contains("onboarding")) endOnboarding();
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
      if (event.repeat || document.body.classList.contains("modal-open")
        || event.target instanceof Element && event.target.closest("button, input, select, .ui-modal")) return;
      keys.add(event.code);
      if (event.code === "Space") setMelt(true);
      if (event.code === "KeyF") $("autoButton").click();
      if (event.code === "KeyE") useNova();
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") useDash();
    });
    addEventListener("keyup", (event) => {
      keys.delete(event.code);
      if (event.code === "Space") setMelt(false);
    });
    addEventListener("blur", () => {
      keys.clear();
      touchPointers.clear();
      joystickX = joystickY = 0;
      $("dynamicStick").classList.remove("visible");
      setMelt(false);
    });
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) save();
    });
    renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());
    const ignoreGameTouch = (event) => {
      if (event.target.closest(".ui-scrollable, .ui-modal, button, input")) return;
    };
    document.addEventListener("touchstart", ignoreGameTouch, { passive: true });
    document.addEventListener("touchmove", ignoreGameTouch, { passive: true });
    renderer.domElement.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse") {
        if (event.button === 0) { setMelt(true); startAudio(); renderer.domElement.requestPointerLock?.(); }
      } else if (event.pointerType === "touch") {
        event.preventDefault();
        renderer.domElement.setPointerCapture(event.pointerId);
        if (event.clientX < innerWidth * .5) {
          touchPointers.set(event.pointerId, { kind: "move", x: event.clientX, y: event.clientY });
          const stick = $("dynamicStick");
          stick.style.left = `${event.clientX - 56}px`;
          stick.style.top = `${event.clientY - 56}px`;
          stick.classList.add("visible");
        } else touchPointers.set(event.pointerId, { kind: "look", x: event.clientX, y: event.clientY });
      }
    });
    renderer.domElement.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse") {
        if (document.pointerLockElement === renderer.domElement) {
          cameraYaw -= event.movementX * .0024 * cameraSensitivity;
          cameraPitch = clamp(cameraPitch + event.movementY * .0018 * cameraSensitivity * (invertLook ? -1 : 1), -.02, .7);
        } else if (event.buttons === 2) {
          cameraYaw -= event.movementX * .004 * cameraSensitivity;
          cameraPitch = clamp(cameraPitch + event.movementY * .003 * cameraSensitivity * (invertLook ? -1 : 1), -.02, .7);
        }
        return;
      }
      const pointer = touchPointers.get(event.pointerId);
      if (!pointer) return;
      if (pointer.kind === "move") {
        const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
        const length = Math.min(40, Math.hypot(dx, dy));
        const nx = Math.hypot(dx, dy) ? dx / Math.hypot(dx, dy) : 0;
        const ny = Math.hypot(dx, dy) ? dy / Math.hypot(dx, dy) : 0;
        joystickX = nx * length / 40;
        joystickY = ny * length / 40;
        $("dynamicKnob").style.left = `calc(50% + ${nx * length}px)`;
        $("dynamicKnob").style.top = `calc(50% + ${ny * length}px)`;
      } else {
        cameraYaw -= (event.clientX - pointer.x) * .006 * cameraSensitivity;
        cameraPitch = clamp(cameraPitch + (event.clientY - pointer.y) * .004 * cameraSensitivity * (invertLook ? -1 : 1), -.02, .7);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      }
    });
    function releasePointer(event) {
      const pointer = touchPointers.get(event.pointerId);
      if (pointer?.kind === "move") {
        joystickX = joystickY = 0;
        $("dynamicStick").classList.remove("visible");
        $("dynamicKnob").style.left = "50%";
        $("dynamicKnob").style.top = "50%";
      }
      touchPointers.delete(event.pointerId);
      if (event.pointerType === "mouse" && event.button === 0) setMelt(false);
    }
    renderer.domElement.addEventListener("pointerup", releasePointer);
    renderer.domElement.addEventListener("pointercancel", releasePointer);
    addEventListener("pointerup", (event) => {
      if (event.target !== renderer.domElement && event.target !== $("meltButton")) setMelt(false);
    });
    function resizeGame() {
      camera.aspect = innerWidth / innerHeight;
      camera.fov = innerWidth < innerHeight ? 68 : 60;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "eco" ? 1.25 : 2));
      renderer.setSize(innerWidth, innerHeight);
    }
    addEventListener("resize", resizeGame);
    addEventListener("orientationchange", () => setTimeout(resizeGame, 120));
    resizeGame();

    updateHud();
    $("muteButton").textContent = muted ? "MUET" : "AUDIO";
    $("settingsAudio").textContent = muted ? "Désactivé" : "Activé";
    coils.visible = upgrades.power >= 3;
}
