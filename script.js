
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// =====================================
// GAMEPLAY - CONFIGURATION DES JEUX
// =====================================

const games = [
  { id: 'neon', name: 'Neon Runner', icon: '🏃', desc: 'Évite les obstacles dans un monde néon.', playable: true },
  { id: 'crystal', name: 'Crystal Quest', icon: '💎', desc: 'Explore et collecte des cristaux.', playable: false },
  { id: 'hover', name: 'Hover Rush', icon: '🚀', desc: 'Pilote un véhicule futuriste.', playable: false },
  { id: 'racer', name: 'Turbo Racer', icon: '🏎️', desc: 'Participe à des courses rapides.', playable: false },
  { id: 'football', name: 'Football Legends', icon: '⚽', desc: 'Marque des buts et gagne le match.', playable: false },
  { id: 'survival', name: 'Last Survivor', icon: '🌲', desc: 'Survis dans un monde mystérieux.', playable: false },
  { id: 'backrooms', name: 'Backrooms 3D', icon: '🚪', desc: 'Trouve la sortie du labyrinthe.', playable: false },
  { id: 'granny', name: 'Granny Escape', icon: '🏚️', desc: 'Résous des énigmes et échappe-toi.', playable: false },
  { id: 'parkour', name: 'Cyber Parkour', icon: '🤸', desc: 'Saute entre les plateformes.', playable: false },
  { id: 'space', name: 'Space Attack', icon: '🛸', desc: 'Protège ton vaisseau spatial.', playable: false },
  { id: 'fall', name: 'Fall Challenge', icon: '🏁', desc: 'Termine un parcours à obstacles.', playable: false }
];

const gameGrid = document.getElementById('gameGrid');
const playSection = document.getElementById('playSection');
const gamesSection = document.getElementById('games');
const title = document.getElementById('currentGameTitle');
const scoreElement = document.getElementById('score');
const bestElement = document.getElementById('best');
const message = document.getElementById('gameMessage');
const messageTitle = document.getElementById('messageTitle');
const messageText = document.getElementById('messageText');
const startBtn = document.getElementById('startBtn');
const backBtn = document.getElementById('backBtn');
const soundBtn = document.getElementById('soundBtn');
const container = document.getElementById('threeContainer');

let soundEnabled = true;
let audioContext = null;

// =====================================
// AFFICHAGE DU CATALOGUE
// =====================================

function renderGames() {
  gameGrid.innerHTML = '';

  games.forEach(game => {
    const card = document.createElement('article');
    card.className = 'game-card';

    const heading = document.createElement('h3');
    heading.textContent = game.name;

    const description = document.createElement('p');
    description.textContent = game.desc;

    const icon = document.createElement('div');
    icon.className = 'game-icon';
    icon.textContent = game.icon;

    const button = document.createElement('button');
    button.textContent = game.playable ? 'JOUER →' : 'BIENTÔT DISPONIBLE';
    button.disabled = !game.playable;

    if (game.playable) {
      button.addEventListener('click', () => openGame(game));
    }

    card.append(icon, heading, description, button);
    gameGrid.appendChild(card);
  });
}

renderGames();

// =====================================
// SON
// =====================================

function playSound(frequency = 440, duration = 0.08) {
  if (!soundEnabled) return;

  try {
    audioContext ??= new AudioContext();

    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.frequency.value = frequency;
    oscillator.type = 'sine';

    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.warn('Audio indisponible :', error);
  }
}

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? '🔊 Son' : '🔇 Son';
  if (soundEnabled) playSound(650);
});

// =====================================
// VARIABLES DU JEU 3D
// =====================================

let scene;
let camera;
let renderer;
let player;
let road;
let obstacles = [];
let stars = [];

let running = false;
let paused = false;
let gameOver = false;

let score = 0;
let bestScore = Number(localStorage.getItem('gameplay-neon-best') || 0);

let playerLane = 0;
let playerY = 0;
let jumpVelocity = 0;
let spawnTimer = 0;
let lastTime = 0;
let animationId = null;

const lanePositions = [-2.4, 0, 2.4];
const clock = new THREE.Clock();

bestElement.textContent = bestScore;

// =====================================
// OUVERTURE DU JEU
// =====================================

function openGame(game) {
  title.textContent = game.name;

  gamesSection.classList.add('hidden');
  playSection.classList.remove('hidden');

  if (!renderer) {
    createWorld();
  }

  resetGame();

  message.classList.remove('hidden');
  messageTitle.textContent = 'NEON RUNNER';
  messageText.textContent = 'Évite les obstacles et bats ton record !';
  startBtn.textContent = 'JOUER';

  playSection.scrollIntoView({ behavior: 'smooth' });
}

// =====================================
// CRÉATION DU MONDE THREE.JS
// =====================================

function createWorld() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050817);
  scene.fog = new THREE.Fog(0x050817, 18, 75);

  camera = new THREE.PerspectiveCamera(
    65,
    container.clientWidth / container.clientHeight,
    0.1,
    150
  );

  camera.position.set(0, 5.5, 9);
  camera.lookAt(0, 1, -3);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(renderer.domElement);

  const ambient = new THREE.HemisphereLight(
    0x9dbdff,
    0x160c35,
    2
  );
  scene.add(ambient);

  const light = new THREE.PointLight(0x00eaff, 35, 40);
  light.position.set(0, 8, 0);
  scene.add(light);

  // Sol
  const groundGeometry = new THREE.PlaneGeometry(200, 200);
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x10152e,
    roughness: 0.8
  });

  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.position.z = -40;
  scene.add(ground);

  // Route
  const roadGeometry = new THREE.BoxGeometry(8, 0.2, 200);
  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x11152c,
    metalness: 0.5,
    roughness: 0.5
  });

  road = new THREE.Mesh(roadGeometry, roadMaterial);
  road.position.set(0, -0.05, -40);
  scene.add(road);

  // Lignes lumineuses
  for (const x of [-3.9, -1.2, 1.2, 3.9]) {
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.035, 200),
      new THREE.MeshBasicMaterial({ color: 0x00eaff })
    );

    line.position.set(x, 0.07, -40);
    scene.add(line);
  }

  // Joueur
  createPlayer();

  // Décor lumineux
  createDecorations();

  window.addEventListener('resize', resizeGame);
}

// =====================================
// JOUEUR
// =====================================

function createPlayer() {
  player = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.25, 0.65),
    new THREE.MeshStandardMaterial({
      color: 0x00eaff,
      metalness: 0.65,
      roughness: 0.25,
      emissive: 0x003344
    })
  );

  body.position.y = 0.85;
  body.castShadow = true;
  player.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x3355ff
    })
  );

  head.position.y = 1.7;
  player.add(head);

  const glow = new THREE.PointLight(0x00eaff, 3, 5);
  glow.position.y = 1;
  player.add(glow);

  player.position.set(0, 0, 2);
  scene.add(player);
}

// =====================================
// DÉCOR
// =====================================

function createDecorations() {
  const colors = [0x00eaff, 0xff3cac, 0x9955ff];

  for (let i = 0; i < 50; i++) {
    const star = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.08),
      new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]
      })
    );

    star.position.set(
      (Math.random() - 0.5) * 35,
      Math.random() * 12,
      -Math.random() * 100
    );

    scene.add(star);
    stars.push(star);
  }
}

// =====================================
// OBSTACLES
// =====================================

function createObstacle() {
  const lane = Math.floor(Math.random() * 3);
  const color = Math.random() > 0.5 ? 0xff3cac : 0x9955ff;

  const geometry = new THREE.BoxGeometry(1.3, 1.4, 1);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.5,
    metalness: 0.5
  });

  const obstacle = new THREE.Mesh(geometry, material);

  obstacle.position.set(lanePositions[lane], 0.7, -55);
  obstacle.userData.lane = lane;

  scene.add(obstacle);
  obstacles.push(obstacle);
}

// =====================================
// COMMANDES
// =====================================

function moveLeft() {
  if (!running || paused || gameOver) return;

  playerLane = Math.max(0, playerLane - 1);
  playSound(520);
}

function moveRight() {
  if (!running || paused || gameOver) return;

  playerLane = Math.min(2, playerLane + 1);
  playSound(620);
}

function jump() {
  if (!running || paused || gameOver) return;

  if (playerY === 0) {
    jumpVelocity = 8.5;
    playSound(750);
  }
}

window.addEventListener('keydown', event => {
  if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
    event.preventDefault();
    moveLeft();
  }

  if (event.code === 'ArrowRight' || event.code === 'KeyD') {
    event.preventDefault();
    moveRight();
  }

  if (event.code === 'Space' || event.code === 'ArrowUp') {
    event.preventDefault();
    jump();
  }

  if (event.code === 'KeyP' && running && !gameOver) {
    togglePause();
  }
});

// Commandes tactiles : toucher le côté gauche ou droit,
// maintenir puis relâcher pour sauter.
let touchStartY = 0;

container.addEventListener('touchstart', event => {
  touchStartY = event.changedTouches[0].clientY;
}, { passive: true });

container.addEventListener('touchend', event => {
  const touch = event.changedTouches[0];
  const deltaY = touchStartY - touch.clientY;

  if (deltaY > 35) {
    jump();
  } else if (touch.clientX < window.innerWidth / 2) {
    moveLeft();
  } else {
    moveRight();
  }
}, { passive: true });

// =====================================
// DÉMARRAGE ET RÉINITIALISATION
// =====================================

function resetGame() {
  obstacles.forEach(obstacle => scene.remove(obstacle));
  obstacles = [];

  score = 0;
  playerLane = 1;
  playerY = 0;
  jumpVelocity = 0;
  spawnTimer = 0;

  player.position.set(0, 0, 2);

  scoreElement.textContent = '0';
  bestElement.textContent = bestScore;

  running = false;
  paused = false;
  gameOver = false;
}

function startGame() {
  resetGame();

  running = true;
  paused = false;
  gameOver = false;

  message.classList.add('hidden');

  lastTime = performance.now();

  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(animate);

  playSound(700, 0.15);
}

startBtn.addEventListener('click', startGame);

// =====================================
// PAUSE
// =====================================

function togglePause() {
  if (!running || gameOver) return;

  paused = !paused;

  if (paused) {
    message.classList.remove('hidden');
    messageTitle.textContent = 'PAUSE';
    messageText.textContent = 'Appuie sur reprendre pour continuer.';
    startBtn.textContent = 'REPRENDRE';
  } else {
    message.classList.add('hidden');
    lastTime = performance.now();
  }
}

startBtn.addEventListener('click', () => {
  if (paused) {
    paused = false;
  }
});

// =====================================
// FIN DE PARTIE
// =====================================

function endGame() {
  running = false;
  gameOver = true;

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('gameplay-neon-best', bestScore);
  }

  bestElement.textContent = bestScore;

  message.classList.remove('hidden');
  messageTitle.textContent = 'GAME OVER';
  messageText.textContent = `Ton score : ${score} points`;
  startBtn.textContent = 'REJOUER';

  playSound(180, 0.3);
}

// =====================================
// BOUCLE DE JEU
// =====================================

function animate(now) {
  animationId = requestAnimationFrame(animate);

  if (!running || paused || gameOver) return;

  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const speed = 17 + Math.min(score * 0.015, 12);

  // Déplacement horizontal progressif
  const targetX = lanePositions[playerLane];

  player.position.x = THREE.MathUtils.lerp(
    player.position.x,
    targetX,
    12 * delta
  );

  // Saut
  if (playerY > 0 || jumpVelocity > 0) {
    playerY += jumpVelocity * delta;
    jumpVelocity -= 20 * delta;

    if (playerY <= 0) {
      playerY = 0;
      jumpVelocity = 0;
    }
  }

  player.position.y = playerY;
  player.rotation.z = (targetX - player.position.x) * 0.08;

  // Obstacles
  spawnTimer -= delta;

  if (spawnTimer <= 0) {
    createObstacle();
    spawnTimer = Math.max(0.55, 1.3 - score / 800);
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obstacle = obstacles[i];

    obstacle.position.z += speed * delta;
    obstacle.rotation.y += delta * 0.8;

    const sameLane = Math.abs(
      obstacle.position.x - player.position.x
    ) < 0.8;

    const nearPlayer = Math.abs(
      obstacle.position.z - player.position.z
    ) < 0.85;

    const jumpingOver = playerY > 1.2;

    if (sameLane && nearPlayer && !jumpingOver) {
      endGame();
      return;
    }

    if (obstacle.position.z > 8) {
      scene.remove(obstacle);
      obstacles.splice(i, 1);

      score += 10;
      scoreElement.textContent = score;
    }
  }

  // Décor en mouvement
  stars.forEach(star => {
    star.position.z += speed * delta * 0.35;

    if (star.position.z > 8) {
      star.position.z = -100;
      star.position.x = (Math.random() - 0.5) * 35;
    }
  });

  renderer.render(scene, camera);
}

// =====================================
// REDIMENSIONNEMENT
// =====================================

function resizeGame() {
  if (!renderer || !camera) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
}

// =====================================
// RETOUR AU MENU
// =====================================

backBtn.addEventListener('click', () => {
  running = false;
  paused = false;
  cancelAnimationFrame(animationId);

  playSection.classList.add('hidden');
  gamesSection.classList.remove('hidden');

  gamesSection.scrollIntoView({ behavior: 'smooth' });
});
