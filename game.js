import * as THREE from 'three';

/* --------------------------------
   GAMEPLAY — moteur des 11 jeux
--------------------------------- */

const games = [
  { id: 'runner', title: 'Neon Runner', category: 'action', icon: '🏃', color: '#00eaff', description: 'Cours, saute et évite les obstacles.', objective: 'Survis le plus longtemps possible.', controls: '← → pour bouger · ESPACE pour sauter' },
  { id: 'crystal', title: 'Crystal Quest', category: 'aventure', icon: '💎', color: '#a15cff', description: 'Explore une arène et récupère les cristaux.', objective: 'Récupère 10 cristaux.', controls: 'Flèches ou ZQSD pour explorer' },
  { id: 'hover', title: 'Hover Rush', category: 'course', icon: '🚀', color: '#00ffae', description: 'Pilote un hoverboard sur une piste futuriste.', objective: 'Évite les barrières et bats ton record.', controls: '← → pour changer de voie' },
  { id: 'racer', title: 'Turbo Racer', category: 'course', icon: '🏎️', color: '#ff9d00', description: 'Conduis une voiture sur une route sans fin.', objective: 'Évite le trafic et marque des points.', controls: '← → pour diriger · ESPACE pour accélérer' },
  { id: 'football', title: 'Football Legends', category: 'sport', icon: '⚽', color: '#44ff77', description: 'Vise le but et marque des points.', objective: 'Marque 5 buts.', controls: '← → pour viser · ESPACE pour tirer' },
  { id: 'survivor', title: 'Last Survivor', category: 'action', icon: '🛡️', color: '#ff4b63', description: 'Reste dans l’arène et évite les zones dangereuses.', objective: 'Survis 45 secondes.', controls: 'Flèches ou ZQSD pour bouger' },
  { id: 'backrooms', title: 'Backrooms 3D', category: 'horreur', icon: '🚪', color: '#d8d078', description: 'Trouve la sortie dans un labyrinthe étrange.', objective: 'Trouve la porte de sortie.', controls: 'ZQSD pour avancer · Souris pour regarder' },
  { id: 'granny', title: 'Granny Escape', category: 'horreur', icon: '🔑', color: '#ff5b8b', description: 'Explore la maison et trouve la clé.', objective: 'Récupère la clé puis rejoins la porte.', controls: 'ZQSD pour bouger · Souris pour regarder' },
  { id: 'parkour', title: 'Cyber Parkour', category: 'action', icon: '🧗', color: '#ff36c7', description: 'Saute de plateforme en plateforme.', objective: 'Atteins la plateforme finale.', controls: '← → pour bouger · ESPACE pour sauter' },
  { id: 'space', title: 'Space Attack', category: 'action', icon: '👾', color: '#7a8cff', description: 'Défends ton vaisseau contre les ennemis.', objective: 'Détruis 15 ennemis.', controls: '← → pour piloter · ESPACE pour tirer' },
  { id: 'fall', title: 'Fall Challenge', category: 'course', icon: '🟣', color: '#ff6a32', description: 'Traverse les plateformes sans tomber.', objective: 'Atteins la ligne d’arrivée.', controls: 'Flèches pour bouger · ESPACE pour sauter' }
];

const $ = id => document.getElementById(id);
const gamesElement = $('games');
const modal = $('gameModal');
const viewport = $('gameViewport');
const message = $('gameMessage');

let activeGame = null;
let engine = null;
let animationId = 0;
let keyState = {};
let touchState = {};
let mouseX = 0;
let mouseY = 0;
let mouseDown = false;

function renderCards() {
  const search = $('search').value.toLowerCase();
  const category = $('category').value;

  gamesElement.innerHTML = '';

  games.filter(game => {
    return (category === 'all' || game.category === category) &&
      (game.title.toLowerCase().includes(search) ||
       game.description.toLowerCase().includes(search));
  }).forEach(game => {
    const card = document.createElement('article');
    card.className = 'game-card';
    card.style.setProperty('--card-color', game.color + '30');

    card.innerHTML = `
      <div class="game-icon">${game.icon}</div>
      <span class="game-tag">${game.category}</span>
      <h3>${game.title}</h3>
      <p>${game.description}</p>
      <button class="play-btn">JOUER</button>
    `;

    card.querySelector('button').addEventListener('click', () => openGame(game.id));
    gamesElement.appendChild(card);
  });
}

$('search').addEventListener('input', renderCards);
$('category').addEventListener('change', renderCards);

function openGame(id) {
  activeGame = games.find(game => game.id === id);
  if (!activeGame) return;

  $('gameTitle').textContent = activeGame.title;
  $('objective').textContent = activeGame.objective;
  $('score').textContent = 'Score : 0';
  $('controlsText').textContent = activeGame.controls;

  modal.classList.remove('hidden');
  showMessage('Prêt ?', activeGame.description, 'JOUER');

  createEngine();
}

function showMessage(title, text, buttonText = 'REJOUER') {
  $('messageTitle').textContent = title;
  $('messageText').textContent = text;
  $('startGame').textContent = buttonText;
  message.classList.remove('hidden');
}

function hideMessage() {
  message.classList.add('hidden');
}

$('closeGame').addEventListener('click', closeGame);
$('startGame').addEventListener('click', startGame);
$('restartGame').addEventListener('click', startGame);

function closeGame() {
  cancelAnimationFrame(animationId);
  if (engine) {
    engine.renderer.dispose();
    engine.renderer.domElement.remove();
    engine = null;
  }
  modal.classList.add('hidden');
  activeGame = null;
}

function startGame() {
  if (!engine || !activeGame) return;
  resetWorld();
  engine.running = true;
  engine.lastTime = performance.now();
  hideMessage();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(loop);
}

/* --------------------------------
   SCÈNE 3D
--------------------------------- */

function createEngine() {
  if (engine) {
    engine.renderer.dispose();
    engine.renderer.domElement.remove();
  }

  const width = viewport.clientWidth;
  const height = viewport.clientHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080b1b);
  scene.fog = new THREE.Fog(0x080b1b, 18, 75);

  const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 150);
  camera.position.set(0, 5, 10);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  viewport.prepend(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0x9bbcff, 0x151020, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2.5);
  light.position.set(5, 12, 8);
  light.castShadow = true;
  scene.add(light);

  engine = {
    scene, camera, renderer, running: false,
    lastTime: 0, elapsed: 0, score: 0,
    player: null, objects: [], effects: [],
    velocityY: 0, grounded: true,
    lane: 0, health: 3, collected: 0,
    enemies: [], bullets: [], platforms: [],
    maze: [], goal: null, key: null,
    gameOver: false, won: false,
    spawnTimer: 0, timeLeft: 45,
    yaw: 0, pitch: 0, mouseLocked: false,
    targetX: 0
  };

  resetWorld();
  renderer.render(scene, camera);
}

function material(color, emissive = color, roughness = 0.65) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.25,
    roughness
  });
}

function addBox(x, y, z, sx, sy, sz, color, emissive = color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material(color, emissive)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  engine.scene.add(mesh);
  return mesh;
}

function addSphere(x, y, z, radius, color) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 16),
    material(color)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  engine.scene.add(mesh);
  return mesh;
}

function addFloor(width = 18, depth = 90, color = 0x171b31) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    material(color, 0x080b18)
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  engine.scene.add(floor);

  const grid = new THREE.GridHelper(Math.max(width, depth), 35, 0x00d9ff, 0x26304d);
  grid.position.y = -0.13;
  engine.scene.add(grid);
}

function makePlayer(color = 0x00eaff) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.42, 0.8, 5, 10),
    material(color, color)
  );
  body.position.y = 0.8;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 16),
    material(0xffffff, color)
  );
  head.position.y = 1.55;
  group.add(head);

  engine.scene.add(group);
  engine.player = group;
  return group;
}

function resetWorld() {
  const e = engine;
  e.scene.clear();
  e.scene.background = new THREE.Color(0x080b1b);
  e.scene.fog = new THREE.Fog(0x080b1b, 18, 75);

  e.scene.add(new THREE.HemisphereLight(0x9bbcff, 0x151020, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(5, 12, 8);
  sun.castShadow = true;
  e.scene.add(sun);

  e.objects = [];
  e.effects = [];
  e.enemies = [];
  e.bullets = [];
  e.platforms = [];
  e.elapsed = 0;
  e.score = 0;
  e.collected = 0;
  e.health = 3;
  e.velocityY = 0;
  e.grounded = true;
  e.lane = 0;
  e.gameOver = false;
  e.won = false;
  e.spawnTimer = 0;
  e.timeLeft = 45;
  e.yaw = 0;
  e.pitch = 0;
  e.targetX = 0;
  keyState = {};
  touchState = {};

  switch (activeGame.id) {
    case 'runner': setupRunner(); break;
    case 'crystal': setupCrystal(); break;
    case 'hover': setupHover(); break;
    case 'racer': setupRacer(); break;
    case 'football': setupFootball(); break;
    case 'survivor': setupSurvivor(); break;
    case 'backrooms': setupMaze(false); break;
    case 'granny': setupMaze(true); break;
    case 'parkour': setupParkour(); break;
    case 'space': setupSpace(); break;
    case 'fall': setupFall(); break;
  }

  updateHUD();
}

/* --------------------------------
   INITIALISATION DES JEUX
--------------------------------- */

function setupRunner() {
  addFloor(12, 100);
  makePlayer(0x00eaff);
  engine.player.position.set(0, 0, 4);
  engine.camera.position.set(0, 5, 10);
  engine.camera.lookAt(0, 1, -8);

  for (let x of [-4, 0, 4]) {
    addBox(x, 0.05, -12, 0.12, 0.1, 40, 0x00dfff);
  }

  for (let i = 0; i < 10; i++) {
    spawnRunnerObstacle(-30 - i * 7);
  }
}

function spawnRunnerObstacle(z) {
  const lane = [-3.5, 0, 3.5][Math.floor(Math.random() * 3)];
  const obstacle = addBox(lane, 0.8, z, 1.5, 1.6, 1.2, 0xff3366);
  engine.objects.push({ mesh: obstacle, type: 'obstacle', speed: 13 });
}

function setupCrystal() {
  addFloor(30, 30, 0x18223a);
  makePlayer(0x9e62ff);
  engine.player.position.set(0, 0, 8);
  engine.camera.position.set(0, 15, 17);
  engine.camera.lookAt(0, 0, 0);

  addBox(0, 0.1, -14, 30, 0.2, 0.5, 0x6a42ff);
  addBox(0, 0.1, 14, 30, 0.2, 0.5, 0x6a42ff);
  addBox(-14, 0.1, 0, 0.5, 0.2, 30, 0x6a42ff);
  addBox(14, 0.1, 0, 0.5, 0.2, 30, 0x6a42ff);

  for (let i = 0; i < 10; i++) {
    const x = THREE.MathUtils.randFloat(-11, 11);
    const z = THREE.MathUtils.randFloat(-11, 11);
    const crystal = addSphere(x, 0.8, z, 0.55, 0x00eaff);
    engine.objects.push({ mesh: crystal, type: 'crystal' });
  }
}

function setupHover() {
  addFloor(10, 110, 0x102d2b);
  engine.player = addBox(0, 0.5, 5, 1.2, 0.5, 2, 0x00ffae);
  engine.camera.position.set(0, 5, 11);
  engine.camera.lookAt(0, 0, -10);

  for (let x of [-3.2, 0, 3.2]) {
    addBox(x, 0.02, -10, 0.08, 0.08, 80, 0x00ffae);
  }

  for (let i = 0; i < 12; i++) {
    spawnHoverBarrier(-20 - i * 8);
  }
}

function spawnHoverBarrier(z) {
  const lane = [-3, 0, 3][Math.floor(Math.random() * 3)];
  const barrier = addBox(lane, 0.8, z, 1.8, 1.5, 1.2, 0xff3d75);
  engine.objects.push({ mesh: barrier, type: 'obstacle', speed: 18 });
}

function setupRacer() {
  addFloor(14, 120, 0x25252b);
  engine.player = addBox(0, 0.6, 5, 1.5, 0.8, 2.6, 0xff9d00);
  addBox(-6.8, 0.2, -15, 0.25, 0.4, 100, 0xffffff);
  addBox(6.8, 0.2, -15, 0.25, 0.4, 100, 0xffffff);

  for (let z = -15; z > -100; z -= 10) {
    addBox(0, 0.03, z, 0.15, 0.05, 3, 0xffffff);
  }

  engine.camera.position.set(0, 5, 11);
  engine.camera.lookAt(0, 0, -12);

  for (let i = 0; i < 8; i++) spawnCar(-25 - i * 12);
}

function spawnCar(z) {
  const lane = [-4, 0, 4][Math.floor(Math.random() * 3)];
  const car = addBox(lane, 0.6, z, 1.7, 0.9, 2.8, 0x4285ff);
  engine.objects.push({ mesh: car, type: 'traffic', speed: 17 });
}

function setupFootball() {
  addFloor(25, 35, 0x17652f);
  engine.player = addSphere(0, 0.55, 7, 0.55, 0xffffff);
  engine.player.userData.ball = true;
  engine.camera.position.set(0, 9, 17);
  engine.camera.lookAt(0, 1, -4);

  addBox(-5, 1.5, -12, 0.3, 3, 0.3, 0xffffff);
  addBox(5, 1.5, -12, 0.3, 3, 0.3, 0xffffff);
  addBox(0, 3, -12, 10, 0.3, 0.3, 0xffffff);
  addBox(0, 0.05, -12.5, 10, 0.1, 0.2, 0xffff00);

  engine.goal = { x: 0, z: -12, width: 5 };
  engine.targetX = 0;
  engine.kick = 0;
}

function setupSurvivor() {
  addFloor(24, 24, 0x30202c);
  makePlayer(0xff466a);
  engine.player.position.set(0, 0, 0);
  engine.camera.position.set(0, 18, 16);
  engine.camera.lookAt(0, 0, 0);

  const colors = [0xff4b63, 0xffb52e, 0x9b5cff];
  for (let i = 0; i < 7; i++) {
    const hazard = addBox(
      THREE.MathUtils.randFloat(-9, 9), 0.15,
      THREE.MathUtils.randFloat(-9, 9),
      2.5, 0.3, 2.5, colors[i % colors.length]
    );
    engine.objects.push({
      mesh: hazard,
      type: 'hazard',
      timer: Math.random() * 3,
      active: false
    });
  }
}

function setupMaze(isGranny) {
  const map = [
    '#############',
    '#P....#.....#',
    '#.##..#.###.#',
    '#....##...#.#',
    '###......##.#',
    '#...##......#',
    '#.#....###..#',
    '#.####...#..#',
    '#......#....#',
    '#.##...#..#E#',
    '#...........#',
    '#############'
  ];

  engine.maze = map;
  const wallColor = isGranny ? 0x58434b : 0xb5aa69;
  const floorColor = isGranny ? 0x342b39 : 0x827b4f;
  addFloor(30, 30, floorColor);

  const cell = 2.2;
  let start = { x: 1, z: 1 };
  let exit = { x: 11, z: 9 };

  map.forEach((row, z) => {
    [...row].forEach((tile, x) => {
      const px = (x - 6) * cell;
      const pz = (z - 5.5) * cell;

      if (tile === '#') {
        addBox(px, 1.5, pz, cell, 3, cell, wallColor);
      }
      if (tile === 'P') start = { x: px, z: pz };
      if (tile === 'E') exit = { x: px, z: pz };
    });
  });

  makePlayer(isGranny ? 0x00eaff : 0xffd66b);
  engine.player.position.set(start.x, 0, start.z);

  engine.camera.position.set(start.x, 1.7, start.z + 0.1);
  engine.camera.rotation.order = 'YXZ';
  engine.camera.rotation.y = Math.PI;

  engine.goal = { x: exit.x, z: exit.z };

  if (isGranny) {
    engine.key = addSphere(0, 0.7, 0, 0.35, 0xffdf33);
    engine.key.position.set(0, 0.7, -7);
    engine.enemy = addBox(0, 0.9, -4, 0.8, 1.8, 0.8, 0xff527b);
    engine.enemy.position.set(8, 0.9, 8);
  } else {
    addBox(exit.x, 1, exit.z, 1.5, 2, 0.2, 0x00ffae);
  }
}

function setupParkour() {
  addFloor(22, 100, 0x15162d);
  makePlayer(0xff36c7);
  engine.player.position.set(0, 0, 8);
  engine.camera.position.set(0, 6, 13);
  engine.camera.lookAt(0, 1, -10);

  const positions = [
    [0, 0, 5], [2, 1, 0], [4, 2, -5],
    [1, 3, -10], [-2, 4, -15], [-4, 5, -20],
    [-1, 6, -25], [2, 7, -30], [0, 8, -35]
  ];

  positions.forEach((p, i) => {
    const platform = addBox(p[0], p[1] - 0.2, p[2], 4, 0.4, 4, i === positions.length - 1 ? 0x00ffae : 0x7846bd);
    engine.platforms.push({
      mesh: platform,
      x: p[0], y: p[1], z: p[2]
    });
  });

  engine.goal = { x: 0, z: -35 };
}

function setupSpace() {
  engine.scene.background = new THREE.Color(0x030615);
  addFloor(20, 50, 0x090d24);

  engine.player = addBox(0, 0.5, 8, 1.2, 0.5, 1.8, 0x00eaff);
  engine.camera.position.set(0, 8, 17);
  engine.camera.lookAt(0, 0, -5);

  for (let i = 0; i < 20; i++) {
    const star = addSphere(
      THREE.MathUtils.randFloatSpread(18),
      THREE.MathUtils.randFloat(3, 15),
      THREE.MathUtils.randFloat(-40, 10),
      0.06, 0xffffff
    );
    engine.objects.push({ mesh: star, type: 'star', speed: 2 });
  }

  for (let i = 0; i < 6; i++) spawnEnemy(-10 - i * 7);
}

function spawnEnemy(z) {
  const enemy = addSphere(THREE.MathUtils.randFloat(-8, 8), 0.6, z, 0.7, 0xff416b);
  engine.enemies.push({ mesh: enemy, alive: true, speed: 5 });
}

function setupFall() {
  engine.scene.background = new THREE.Color(0x15152a);
  makePlayer(0xff8a35);
  engine.player.position.set(0, 1, 8);
  engine.camera.position.set(0, 8, 15);
  engine.camera.lookAt(0, 1, -10);

  for (let i = 0; i < 11; i++) {
    const x = THREE.MathUtils.randFloat(-5, 5);
    const z = 7 - i * 5;
    const platform = addBox(x, 0, z, 5, 0.5, 5, i === 10 ? 0x00ffae : 0x9b5cff);
    engine.platforms.push({ mesh: platform, x, y: 0.25, z });
  }

  engine.goal = { x: 0, z: -43 };
}

/* --------------------------------
   COMMANDES
--------------------------------- */

window.addEventListener('keydown', event => {
  keyState[event.key.toLowerCase()] = true;

  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())) {
    event.preventDefault();
  }

  if (event.key === ' ' && engine?.running) handleAction();
});

window.addEventListener('keyup', event => {
  keyState[event.key.toLowerCase()] = false;
});

viewport.addEventListener('mousemove', event => {
  if (!engine || !['backrooms', 'granny'].includes(activeGame?.id)) return;
  if (!mouseDown) return;
  engine.yaw -= event.movementX * 0.003;
  engine.pitch -= event.movementY * 0.002;
  engine.pitch = THREE.MathUtils.clamp(engine.pitch, -0.7, 0.7);
});

viewport.addEventListener('pointerdown', () => {
  mouseDown = true;
});
window.addEventListener('pointerup', () => {
  mouseDown = false;
});

document.querySelectorAll('#touchControls button').forEach(button => {
  const control = button.dataset.control;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    touchState[control] = true;
    if (control === 'action') handleAction();
  });
  button.addEventListener('pointerup', () => touchState[control] = false);
  button.addEventListener('pointerleave', () => touchState[control] = false);
});

function pressed(...keys) {
  return keys.some(key => keyState[key]) ||
    (keys.includes('arrowleft') && touchState.left) ||
    (keys.includes('arrowright') && touchState.right);
}

function handleAction() {
  if (!engine || !engine.running) return;

  if (activeGame.id === 'football') {
    if (engine.kick > 0) return;
    engine.kick = 1;
    const ball = engine.player;
    ball.userData.vx = engine.targetX * 0.04;
    ball.userData.vz = -0.5;
  }

  if (activeGame.id === 'space') {
    const bullet = addSphere(engine.player.position.x, 0.6, engine.player.position.z - 1, 0.18, 0x00ffff);
    engine.bullets.push(bullet);
  }

  if (['runner', 'parkour', 'fall'].includes(activeGame.id) && engine.grounded) {
    engine.velocityY = 9;
    engine.grounded = false;
  }
}

/* --------------------------------
   BOUCLE DE JEU
--------------------------------- */

function loop(now) {
  if (!engine || !engine.running) return;

  const dt = Math.min((now - engine.lastTime) / 1000, 0.04);
  engine.lastTime = now;
  engine.elapsed += dt;

  updateGame(dt);
  engine.renderer.render(engine.scene, engine.camera);

  if (engine.running) {
    animationId = requestAnimationFrame(loop);
  }
}

function updateGame(dt) {
  switch (activeGame.id) {
    case 'runner': updateRunner(dt); break;
    case 'crystal': updateCrystal(dt); break;
    case 'hover': updateHover(dt); break;
    case 'racer': updateRacer(dt); break;
    case 'football': updateFootball(dt); break;
    case 'survivor': updateSurvivor(dt); break;
    case 'backrooms': updateMaze(dt, false); break;
    case 'granny': updateMaze(dt, true); break;
    case 'parkour': updateParkour(dt); break;
    case 'space': updateSpace(dt); break;
    case 'fall': updateFall(dt); break;
  }

  updateHUD();
}

function updateHUD() {
  if (!engine) return;
  let score = engine.score;

  if (activeGame.id === 'crystal') score = `${engine.collected}/10 cristaux`;
  if (activeGame.id === 'football') score = `${engine.collected}/5 buts`;
  if (activeGame.id === 'space') score = `${engine.collected}/15 ennemis`;
  if (activeGame.id === 'survivor') score = `${Math.max(0, Math.ceil(engine.timeLeft))} s`;
  if (activeGame.id === 'granny') score = engine.hasKey ? 'Clé récupérée' : 'Trouve la clé';

  $('score').textContent = 'Score : ' + score;
}

function movePlayer2D(speed, dt, bounds = 10) {
  const p = engine.player;
  const left = pressed('arrowleft', 'q', 'a');
  const right = pressed('arrowright', 'd');
  const up = pressed('arrowup', 'z', 'w');
  const down = pressed('arrowdown', 's');

  if (left) p.position.x -= speed * dt;
  if (right) p.position.x += speed * dt;
  if (up) p.position.z -= speed * dt;
  if (down) p.position.z += speed * dt;

  p.position.x = THREE.MathUtils.clamp(p.position.x, -bounds, bounds);
  p.position.z = THREE.MathUtils.clamp(p.position.z, -bounds, bounds);
}

function moveCameraBehindPlayer(height = 5, distance = 8) {
  const p = engine.player;
  engine.camera.position.lerp(
    new THREE.Vector3(p.position.x, p.position.y + height, p.position.z + distance),
    0.08
  );
  engine.camera.lookAt(p.position.x, p.position.y + 0.7, p.position.z - 5);
}

function checkCollision(a, b, distance = 1.3) {
  return a.position.distanceTo(b.position) < distance;
}

/* Runner : sauter et éviter les obstacles */
function updateRunner(dt) {
  const e = engine;
  const p = e.player;

  if (pressed('arrowleft', 'q', 'a')) p.position.x -= 9 * dt;
  if (pressed('arrowright', 'd')) p.position.x += 9 * dt;
  p.position.x = THREE.MathUtils.clamp(p.position.x, -4.5, 4.5);

  if (pressed(' ') && e.grounded) handleAction();

  e.velocityY -= 22 * dt;
  p.position.y += e.velocityY * dt;
  if (p.position.y <= 0) {
    p.position.y = 0;
    e.velocityY = 0;
    e.grounded = true;
  }

  e.objects.forEach(o => {
    o.mesh.position.z += o.speed * dt;
    if (o.mesh.position.z > 10) {
      o.mesh.position.z = -55;
      o.mesh.position.x = [-3.5, 0, 3.5][Math.floor(Math.random() * 3)];
      e.score++;
    }
    if (checkCollision(p, o.mesh, 1.1) && p.position.y < 0.7) endGame(false, 'Obstacle touché !');
  });

  moveCameraBehindPlayer(4, 8);
}

/* Crystal Quest : exploration et collecte */
function updateCrystal(dt) {
  const e = engine;
  movePlayer2D(8, dt, 12);

  e.objects.forEach(o => {
    if (o.type !== 'crystal') return;
    o.mesh.rotation.y += dt * 2;
    o.mesh.position.y = 0.8 + Math.sin(e.elapsed * 3 + o.mesh.position.x) * 0.2;

    if (o.mesh.visible && checkCollision(e.player, o.mesh, 1.3)) {
      o.mesh.visible = false;
      e.collected++;
      e.score += 10;
      if (e.collected >= 10) endGame(true, 'Tous les cristaux sont récupérés !');
    }
  });
}

/* Hover Rush : trois voies et obstacles */
function updateHover(dt) {
  const e = engine;
  const p = e.player;

  if (pressed('arrowleft', 'q', 'a')) e.lane = Math.max(-1, e.lane - dt * 2);
  if (pressed('arrowright', 'd')) e.lane = Math.min(1, e.lane + dt * 2);

  p.position.x = THREE.MathUtils.lerp(p.position.x, Math.round(e.lane) * 3, 0.16);
  e.objects.forEach(o => {
    o.mesh.position.z += o.speed * dt;
    if (o.mesh.position.z > 10) {
      o.mesh.position.z = -85;
      o.mesh.position.x = [-3, 0, 3][Math.floor(Math.random() * 3)];
      e.score++;
    }
    if (checkCollision(p, o.mesh, 1.5)) endGame(false, 'Tu as heurté une barrière !');
  });

  p.position.y = 0.5 + Math.sin(e.elapsed * 8) * 0.12;
}

/* Turbo Racer : conduite et trafic */
function updateRacer(dt) {
  const e = engine;
  const p = e.player;

  const steer = (pressed('arrowright', 'd') ? 1 : 0) - (pressed('arrowleft', 'q', 'a') ? 1 : 0);
  p.position.x += steer * 8 * dt;
  p.position.x = THREE.MathUtils.clamp(p.position.x, -5.3, 5.3);

  e.objects.forEach(o => {
    o.mesh.position.z += o.speed * dt;
    if (o.mesh.position.z > 12) {
      o.mesh.position.z = -100;
      o.mesh.position.x = [-4, 0, 4][Math.floor(Math.random() * 3)];
      e.score += 2;
    }
    if (checkCollision(p, o.mesh, 2)) endGame(false, 'Collision !');
  });

  if (pressed(' ')) e.score += dt * 2;
  moveCameraBehindPlayer(4, 8);
}

/* Football : viser et tirer */
function updateFootball(dt) {
  const e = engine;
  const ball = e.player;

  if (e.kick <= 0) {
    if (pressed('arrowleft', 'q', 'a')) e.targetX = Math.max(-4, e.targetX - 6 * dt);
    if (pressed('arrowright', 'd')) e.targetX = Math.min(4, e.targetX + 6 * dt);
    ball.position.x = THREE.MathUtils.lerp(ball.position.x, e.targetX, 0.1);
  } else {
    e.kick -= dt;
    ball.position.x += (ball.userData.vx || 0) * dt * 15;
    ball.position.z += (ball.userData.vz || 0) * dt * 15;
    ball.position.y = 0.55 + Math.sin((1 - e.kick) * 4) * 0.7;

    if (ball.position.z < -11) {
      if (Math.abs(ball.position.x) < 4.5) {
        e.collected++;
        e.score += 100;
        if (e.collected >= 5) endGame(true, 'Incroyable ! Tu as marqué 5 buts.');
      } else {
        e.score = Math.max(0, e.score - 10);
      }
      resetBall();
    }

    if (e.kick <= 0) resetBall();
  }
}

function resetBall() {
  const ball = engine.player;
  ball.position.set(0, 0.55, 7);
  engine.kick = 0;
  ball.userData.vx = 0;
  ball.userData.vz = 0;
  engine.targetX = 0;
}

/* Last Survivor : zones dangereuses */
function updateSurvivor(dt) {
  const e = engine;
  movePlayer2D(8, dt, 10);
  e.timeLeft -= dt;

  e.objects.forEach(o => {
    o.timer -= dt;
    if (o.timer <= 0) {
      o.active = !o.active;
      o.timer = o.active ? 1.3 : 1.8;
      o.mesh.material.emissiveIntensity = o.active ? 1.5 : 0.15;
      o.mesh.scale.setScalar(o.active ? 1.2 : 1);
    }

    if (o.active && checkCollision(e.player, o.mesh, 2)) {
      e.health--;
      o.active = false;
      o.timer = 2.5;
      o.mesh.material.emissiveIntensity = 0.1;
      if (e.health <= 0) endGame(false, 'Tu as été rattrapé par les zones dangereuses.');
    }
  });

  if (e.timeLeft <= 0) endGame(true, 'Tu as survécu jusqu’au bout !');
}

/* Backrooms et Granny : déplacement dans un labyrinthe */
function updateMaze(dt, isGranny) {
  const e = engine;
  const p = e.player;

  const forward = (pressed('z', 'w', 'arrowup') ? 1 : 0) - (pressed('s', 'arrowdown') ? 1 : 0);
  const sideways = (pressed('d', 'arrowright') ? 1 : 0) - (pressed('q', 'a', 'arrowleft') ? 1 : 0);

  const direction = new THREE.Vector3(
    Math.sin(e.yaw), 0, Math.cos(e.yaw)
  );
  const side = new THREE.Vector3(direction.z, 0, -direction.x);

  const move = direction.multiplyScalar(-forward * 4 * dt)
    .add(side.multiplyScalar(sideways * 4 * dt));

  const nextX = p.position.x + move.x;
  const nextZ = p.position.z + move.z;

  if (!isWall(nextX, p.position.z)) p.position.x = nextX;
  if (!isWall(p.position.x, nextZ)) p.position.z = nextZ;

  e.camera.position.set(p.position.x, 1.7, p.position.z);
  e.camera.rotation.order = 'YXZ';
  e.camera.rotation.y = e.yaw;
  e.camera.rotation.x = e.pitch;

  if (isGranny) {
    if (!e.hasKey && checkCollision(p, e.key, 1.2)) {
      e.hasKey = true;
      e.key.visible = false;
    }

    if (e.enemy) {
      const directionToPlayer = new THREE.Vector3().subVectors(p.position, e.enemy.position);
      const distance = directionToPlayer.length();

      if (distance > 0.8) {
        directionToPlayer.normalize();
        e.enemy.position.add(directionToPlayer.multiplyScalar(dt * 1.1));
      }

      if (distance < 1.3) endGame(false, 'La gardienne t’a repéré !');
    }

    if (e.hasKey && p.position.distanceTo(new THREE.Vector3(e.goal.x, 0, e.goal.z)) < 1.7) {
      endGame(true, 'Tu as trouvé la sortie !');
    }
  } else if (p.position.distanceTo(new THREE.Vector3(e.goal.x, 0, e.goal.z)) < 1.8) {
    endGame(true, 'Tu as trouvé la sortie du labyrinthe !');
  }
}

function isWall(x, z) {
  const map = engine.maze;
  const cell = 2.2;
  const col = Math.round(x / cell + 6);
  const row = Math.round(z / cell + 5.5);
  return !map[row] || map[row][col] === '#' || !map[row][col];
}

/* Cyber Parkour : sauts et plateformes */
function updateParkour(dt) {
  const e = engine;
  const p = e.player;

  if (pressed('arrowleft', 'q', 'a')) p.position.x -= 7 * dt;
  if (pressed('arrowright', 'd')) p.position.x += 7 * dt;

  e.velocityY -= 20 * dt;
  const oldY = p.position.y;
  p.position.y += e.velocityY * dt;

  if (p.position.y <= 0 && p.position.z > 4) {
    p.position.y = 0;
    e.velocityY = 0;
    e.grounded = true;
  }

  if (pressed(' ') && e.grounded) handleAction();

  for (const platform of e.platforms) {
    const top = platform.y + 0.2;
    const within = Math.abs(p.position.x - platform.x) < 2.2 &&
      Math.abs(p.position.z - platform.z) < 2.2;

    if (within && oldY >= top && p.position.y <= top && e.velocityY <= 0) {
      p.position.y = top;
      e.velocityY = 0;
      e.grounded = true;
    }
  }

  if (p.position.y < -5) endGame(false, 'Tu es tombé !');
  if (p.position.z < -33 && p.position.y > 5) endGame(true, 'Parcours terminé !');

  if (pressed('arrowup', 'z', 'w')) p.position.z -= 5 * dt;
  if (pressed('arrowdown', 's')) p.position.z += 5 * dt;

  moveCameraBehindPlayer(5, 9);
}

/* Space Attack : tirer sur les ennemis */
function updateSpace(dt) {
  const e = engine;
  const p = e.player;

  if (pressed('arrowleft', 'q', 'a')) p.position.x -= 9 * dt;
  if (pressed('arrowright', 'd')) p.position.x += 9 * dt;
  p.position.x = THREE.MathUtils.clamp(p.position.x, -9, 9);

  e.enemies.forEach(enemy => {
    if (!enemy.alive) return;
    enemy.mesh.position.z += enemy.speed * dt;
    enemy.mesh.position.x += Math.sin(e.elapsed * 2 + enemy.mesh.position.z) * dt * 1.5;

    if (enemy.mesh.position.z > 10) {
      enemy.mesh.position.z = -45;
      enemy.mesh.position.x = THREE.MathUtils.randFloat(-8, 8);
    }

    if (checkCollision(p, enemy.mesh, 1.2)) {
      endGame(false, 'Un ennemi a atteint ton vaisseau !');
    }
  });

  e.bullets.forEach((bullet, index) => {
    bullet.position.z -= 22 * dt;

    if (bullet.position.z < -50) {
      e.scene.remove(bullet);
      e.bullets.splice(index, 1);
      return;
    }

    e.enemies.forEach(enemy => {
      if (enemy.alive && checkCollision(bullet, enemy.mesh, 0.9)) {
        enemy.alive = false;
        enemy.mesh.visible = false;
        bullet.visible = false;
        e.collected++;
        e.score += 20;

        if (e.collected >= 15) endGame(true, 'La zone est sécurisée !');
      }
    });
  });
}

/* Fall Challenge : plateformes mobiles et arrivée */
function updateFall(dt) {
  const e = engine;
  const p = e.player;

  if (pressed('arrowleft', 'q', 'a')) p.position.x -= 7 * dt;
  if (pressed('arrowright', 'd')) p.position.x += 7 * dt;
  if (pressed('arrowup', 'z', 'w')) p.position.z -= 5 * dt;
  if (pressed('arrowdown', 's')) p.position.z += 5 * dt;

  e.velocityY -= 20 * dt;
  const oldY = p.position.y;
  p.position.y += e.velocityY * dt;

  let standing = false;
  e.platforms.forEach((platform, index) => {
    const top = platform.y + 0.25;
    const within = Math.abs(p.position.x - platform.x) < 2.6 &&
      Math.abs(p.position.z - platform.z) < 2.6;

    if (within && oldY >= top && p.position.y <= top && e.velocityY <= 0) {
      p.position.y = top;
      e.velocityY = 0;
      standing = true;
      if (index === e.platforms.length - 1) endGame(true, 'Tu as terminé le parcours !');
    }

    if (index > 0 && index < 9) {
      platform.mesh.position.x = platform.x + Math.sin(e.elapsed * 1.5 + index) * 1.1;
    }
  });

  e.grounded = standing;
  if (pressed(' ') && e.grounded) handleAction();

  if (p.position.y < -5) endGame(false, 'Tu es tombé dans le vide !');
  moveCameraBehindPlayer(6, 10);
}

/* --------------------------------
   FIN DE PARTIE
--------------------------------- */

function endGame(won, text) {
  if (!engine || engine.gameOver) return;

  engine.gameOver = true;
  engine.running = false;
  engine.won = won;

  showMessage(
    won ? 'VICTOIRE !' : 'PARTIE TERMINÉE',
    `${text} Score : ${Math.floor(engine.score)}`,
    'REJOUER'
  );
}

/* --------------------------------
   REDIMENSIONNEMENT
--------------------------------- */

window.addEventListener('resize', () => {
  if (!engine) return;

  const width = viewport.clientWidth;
  const height = viewport.clientHeight;

  engine.camera.aspect = width / height;
  engine.camera.updateProjectionMatrix();
  engine.renderer.setSize(width, height);
});

renderCards();
