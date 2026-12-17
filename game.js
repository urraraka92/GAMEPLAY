/* ===== GAMEPLAY : tout le JavaScript en un seul fichier ===== */
/* =========================================================
   GAMEPLAY – noyau commun
   - window.GAMES : registre des jeux
   - window.Input : clavier (touches physiques : ZQSD = WASD)
   - window.U     : petits utilitaires Three.js
   ========================================================= */
(function () {
  'use strict';

  window.GAMES = [];

  /* ---------- Entrées ---------- */
  var MAP = {
    left:  ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up:    ['ArrowUp', 'KeyW'],
    down:  ['ArrowDown', 'KeyS'],
    space: ['Space']
  };

  var Input = {
    down: new Set(),
    pressedSet: new Set(),

    /** La touche logique (left, right, up, down, space) est-elle maintenue ? */
    is: function (name) {
      var self = this;
      return MAP[name].some(function (c) { return self.down.has(c); });
    },
    /** La touche logique vient-elle d'être pressée (cette frame) ? */
    hit: function (name) {
      var self = this;
      return MAP[name].some(function (c) { return self.pressedSet.has(c); });
    },
    press: function (code) {
      if (!this.down.has(code)) this.pressedSet.add(code);
      this.down.add(code);
    },
    release: function (code) { this.down.delete(code); },
    tap: function (code, ms) {
      var self = this;
      this.press(code);
      setTimeout(function () { self.release(code); }, ms || 120);
    },
    endFrame: function () { this.pressedSet.clear(); },
    clear: function () { this.down.clear(); this.pressedSet.clear(); }
  };
  window.Input = Input;

  /* ---------- Utilitaires ---------- */
  var matCache = {};

  var U = {
    /** Matériau Lambert partagé (ne pas modifier sa couleur ensuite). */
    mat: function (color) {
      var k = String(color);
      if (!matCache[k]) matCache[k] = new THREE.MeshLambertMaterial({ color: color });
      return matCache[k];
    },
    box: function (w, h, d, color) {
      return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), U.mat(color));
    },
    cyl: function (rTop, rBottom, h, color, seg) {
      return new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg || 16), U.mat(color));
    },
    sphere: function (r, color, seg) {
      seg = seg || 20;
      return new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.floor(seg * 0.7))), U.mat(color));
    },
    basic: function (color) { return new THREE.MeshBasicMaterial({ color: color }); },
    rand: function (a, b) { return a + Math.random() * (b - a); },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    lights: function (scene, k) {
      k = k || 1;
      scene.add(new THREE.HemisphereLight(0xffffff, 0x556677, 0.75 * k));
      var d = new THREE.DirectionalLight(0xffffff, 0.8 * k);
      d.position.set(10, 20, 12);
      scene.add(d);
    }
  };
  window.U = U;
})();

/* =========================================================
   Jeu : Penalty Foot – 5 tirs au but contre un gardien
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'foot',
    name: 'Penalty Foot',
    emoji: '⚽',
    color: ['#22c55e', '#065f46'],
    desc: 'Tirs au but en 3D : bats le gardien sur 5 penaltys.',
    controls: 'Flèches / ZQSD : viser. Maintiens ESPACE pour charger la puissance (idéal : environ 75 %), relâche pour tirer.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;
      var GZ = -14;   // ligne de but
      var BZ = -3;    // point de penalty

      scene.background = new THREE.Color(0x7ec8ff);
      scene.fog = new THREE.Fog(0x7ec8ff, 50, 140);
      U.lights(scene);

      /* ----- Terrain ----- */
      var pitch = new THREE.Mesh(new THREE.PlaneGeometry(160, 200), U.mat(0x2e9d3e));
      pitch.rotation.x = -Math.PI / 2;
      scene.add(pitch);
      for (var i = 0; i < 10; i += 2) {
        var s = new THREE.Mesh(new THREE.PlaneGeometry(160, 8), U.mat(0x37ad48));
        s.rotation.x = -Math.PI / 2;
        s.position.set(0, 0.02, 14 - i * 8);
        scene.add(s);
      }
      var goalLine = U.box(60, 0.03, 0.2, 0xffffff);
      goalLine.position.set(0, 0.04, GZ);
      scene.add(goalLine);
      var spot = U.cyl(0.18, 0.18, 0.03, 0xffffff, 12);
      spot.position.set(0, 0.04, BZ);
      scene.add(spot);

      /* ----- But ----- */
      [-4, 4].forEach(function (x) {
        var p = U.cyl(0.12, 0.12, 3, 0xffffff, 12);
        p.position.set(x, 1.5, GZ);
        scene.add(p);
      });
      var bar = U.cyl(0.12, 0.12, 8.24, 0xffffff, 12);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 3, GZ);
      scene.add(bar);

      var netMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
      var back = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), netMat);
      back.position.set(0, 1.5, GZ - 2);
      scene.add(back);
      var topNet = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), netMat);
      topNet.rotation.x = Math.PI / 2;
      topNet.position.set(0, 3, GZ - 1);
      scene.add(topNet);
      [-4, 4].forEach(function (x) {
        var side = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), netMat);
        side.rotation.y = Math.PI / 2;
        side.position.set(x, 1.5, GZ - 1);
        scene.add(side);
      });

      /* ----- Tribunes ----- */
      var palette = [0xef4444, 0x3b82f6, 0xfacc15, 0xffffff, 0x22d3ee, 0xf472b6, 0xa3e635, 0xfb923c];
      for (var r = 0; r < 3; r++) {
        var step = U.box(80, 1.1 * (r + 1), 2.4, 0x3a4150);
        step.position.set(0, 0.55 * (r + 1), -34 - r * 2.4);
        scene.add(step);
        for (var c = 0; c < 30; c++) {
          var fan = U.box(1.1, U.rand(1.2, 1.9), 1.1, U.pick(palette));
          fan.position.set(-35 + c * 2.4 + U.rand(-0.3, 0.3), 1.1 * (r + 1) + 0.7, -34 - r * 2.4);
          scene.add(fan);
        }
      }

      /* ----- Ballon ----- */
      var ball = U.sphere(0.25, 0xffffff, 18);
      ball.position.set(0, 0.25, BZ);
      scene.add(ball);
      var patch = U.sphere(0.1, 0x111111, 8);
      patch.position.set(0, 0.2, -0.17);
      ball.add(patch);

      /* ----- Gardien ----- */
      var keeper = new THREE.Group();
      var kb = U.box(0.9, 1.1, 0.45, 0xffd400); kb.position.y = 1.35; keeper.add(kb);
      var kh = U.sphere(0.27, 0xf1c27d, 14); kh.position.y = 2.2; keeper.add(kh);
      [-0.22, 0.22].forEach(function (x) {
        var l = U.box(0.32, 0.85, 0.35, 0x111111); l.position.set(x, 0.42, 0); keeper.add(l);
      });
      [-1, 1].forEach(function (sg) {
        var a = U.box(0.3, 0.9, 0.3, 0xffd400); a.position.set(sg * 0.7, 1.55, 0); a.rotation.z = sg * 0.5; keeper.add(a);
        var g = U.sphere(0.2, 0xff3b3b, 10); g.position.set(sg * 0.95, 2.0, 0); keeper.add(g);
      });
      keeper.position.set(0, 0, GZ + 0.4);
      scene.add(keeper);

      /* ----- Viseur ----- */
      var reticle = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.34, 28),
        new THREE.MeshBasicMaterial({ color: 0xff2d55, side: THREE.DoubleSide })
      );
      var dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0xff2d55 }));
      reticle.add(dot);
      scene.add(reticle);

      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(0, 1.7, 4.5);
      camera.lookAt(0, 1.3, GZ);

      /* ----- État ----- */
      var tx = 0, ty = 1.3;
      var phase = 'aim';   // aim | fly | result | done
      var pw = 0, pdir = 1, charging = false;
      var t = 0, T = 1, shots = 0, goals = 0, resT = 0, kx = 0, outcome = '';
      var tgt = { x: 0, y: 0 };

      function ease(p) { return p * p * (3 - 2 * p); }

      function showInfo() {
        var n = Math.round(pw * 10), bar = '';
        for (var i = 0; i < 10; i++) bar += i < n ? '▮' : '▯';
        ctx.setInfo('Tir ' + Math.min(shots + 1, 5) + ' / 5 · Buts : ' + goals +
          (phase === 'aim' ? '<br>Puissance ' + bar : ''));
      }

      function shoot() {
        charging = false;
        var err = Math.abs(pw - 0.75) * 2.2;
        tgt = { x: tx + U.rand(-err, err), y: ty + U.rand(-err, err) * 0.6 };
        T = 0.95 - 0.45 * pw;
        t = 0;
        phase = 'fly';
        reticle.visible = false;
        kx = (Math.random() < 0.5 ? -1 : 1) * U.rand(1.2, 3.4);
        if (Math.random() < 0.15) kx = 0;
        else if (Math.random() < 0.35) kx = (tx >= 0 ? 1 : -1) * U.rand(1.2, 3.4);
      }

      function resolve() {
        var bx = tgt.x, by = tgt.y;
        var inGoal = Math.abs(bx) < 3.88 && by > 0.1 && by < 2.88;
        var saved = inGoal && Math.abs(bx - keeper.position.x) < 1.35 && by < 2.7;
        shots++;
        if (!inGoal) { outcome = 'miss'; ctx.flash('RATÉ !', 1300); }
        else if (saved) { outcome = 'save'; ctx.flash('ARRÊT DU GARDIEN !', 1300); }
        else { outcome = 'goal'; goals++; ctx.setScore(goals); ctx.flash('BUUUT !!!', 1500); }
        phase = 'result';
        resT = 1.7;
      }

      function reset() {
        ball.position.set(0, 0.25, BZ);
        ball.rotation.set(0, 0, 0);
        keeper.position.set(0, 0, GZ + 0.4);
        keeper.rotation.z = 0;
        pw = 0; pdir = 1; charging = false;
        phase = 'aim';
        reticle.visible = true;
      }

      reticle.position.set(tx, ty, GZ + 0.1);
      showInfo();

      return {
        update: function (dt) {
          if (phase === 'aim') {
            if (input.is('left')) tx -= 4.5 * dt;
            if (input.is('right')) tx += 4.5 * dt;
            if (input.is('up')) ty += 3 * dt;
            if (input.is('down')) ty -= 3 * dt;
            tx = U.clamp(tx, -5, 5);
            ty = U.clamp(ty, 0.15, 3.7);
            reticle.position.set(tx, ty, GZ + 0.1);

            if (input.is('space')) {
              charging = true;
              pw += pdir * dt * 1.1;
              if (pw >= 1) { pw = 1; pdir = -1; }
              if (pw <= 0) { pw = 0; pdir = 1; }
            } else if (charging) {
              shoot();
            }
            showInfo();
          } else if (phase === 'fly') {
            t += dt;
            var p = Math.min(1, t / T);
            ball.position.set(
              U.lerp(0, tgt.x, p),
              U.lerp(0.25, tgt.y, p) + Math.sin(p * Math.PI) * 0.6,
              U.lerp(BZ, GZ, p)
            );
            ball.rotation.x -= dt * 18;

            var kp = ease(U.clamp((t - 0.12) / (T * 0.85), 0, 1));
            keeper.position.x = U.lerp(0, kx, kp);
            keeper.position.y = Math.sin(kp * Math.PI) * 0.35;
            keeper.rotation.z = -(kx / 3.4) * kp * 1.1;

            if (p >= 1) { resolve(); showInfo(); }
          } else if (phase === 'result') {
            resT -= dt;
            if (outcome === 'goal') {
              if (ball.position.z > GZ - 1.7) ball.position.z -= 5 * dt;
              ball.position.y = Math.max(0.25, ball.position.y - 3 * dt);
            } else {
              ball.position.y = Math.max(0.25, ball.position.y - 4 * dt);
              ball.position.z += (outcome === 'miss' ? -3 : 2) * dt;
            }
            if (resT <= 0) {
              if (shots >= 5) {
                phase = 'done';
                ctx.over('Tu as marqué ' + goals + ' / 5', goals >= 3);
              } else {
                reset();
              }
            }
          }
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Turbo Route – course de voiture, évite le trafic
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'car',
    name: 'Turbo Route',
    emoji: '🏎️',
    color: ['#f97316', '#9f1239'],
    desc: 'Course de voiture 3D : double le trafic sans toucher personne.',
    controls: '← → / Q D : tourner · ↑ / W / ESPACE : accélérer · ↓ / S : freiner. Sans touche, la voiture roule à vitesse de croisière.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;

      scene.background = new THREE.Color(0x9ad6ff);
      scene.fog = new THREE.Fog(0x9ad6ff, 70, 230);
      U.lights(scene);

      var ROAD = 12;
      var LX = [-3.8, 0, 3.8];            // centres des 3 voies
      var LANE_SPEED = [22, 17, 12];      // vitesse du trafic par voie (évite que les voitures se traversent)

      /* ----- Sol + route ----- */
      var ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), U.mat(0x3f9f45));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.03;
      scene.add(ground);

      var road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, 600), U.mat(0x30343d));
      road.rotation.x = -Math.PI / 2;
      scene.add(road);

      var edges = [];
      [-5.7, 5.7].forEach(function (x) {
        var e = U.box(0.25, 0.03, 600, 0xffffff);
        e.position.set(x, 0.02, 0);
        scene.add(e);
        edges.push(e);
      });

      /* ----- Pointillés (recyclés) ----- */
      var dashes = [];
      for (var i = 0; i < 40; i++) {
        [-1.9, 1.9].forEach(function (x) {
          var d = U.box(0.2, 0.03, 3, 0xf4f4f4);
          d.position.set(x, 0.02, 10 - i * 8);
          scene.add(d);
          dashes.push(d);
        });
      }

      /* ----- Arbres (recyclés) ----- */
      var trees = [];
      function makeTree() {
        var g = new THREE.Group();
        var trunk = U.cyl(0.25, 0.3, 1.6, 0x6b4423, 8);
        trunk.position.y = 0.8;
        var top = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.4, 8), U.mat(0x1f7a35));
        top.position.y = 3.2;
        g.add(trunk);
        g.add(top);
        return g;
      }
      for (var k = 0; k < 36; k++) {
        var tr = makeTree();
        tr.position.set((k % 2 ? 1 : -1) * U.rand(9, 22), 0, 10 - k * 9);
        scene.add(tr);
        trees.push(tr);
      }

      /* ----- Voitures ----- */
      var G = {
        body: new THREE.BoxGeometry(2, 0.7, 4.2),
        cab: new THREE.BoxGeometry(1.7, 0.6, 2),
        wheel: new THREE.CylinderGeometry(0.42, 0.42, 0.35, 14),
        light: new THREE.BoxGeometry(0.45, 0.22, 0.1)
      };
      var wheelMat = U.mat(0x111111);
      var glassMat = U.mat(0x1d2b3a);
      var headMat = U.basic(0xfff3a0);
      var tailMat = U.basic(0xff2020);

      function makeCar(color) {
        var g = new THREE.Group();
        var b = new THREE.Mesh(G.body, U.mat(color));
        b.position.y = 0.65;
        g.add(b);
        var c = new THREE.Mesh(G.cab, glassMat);
        c.position.set(0, 1.2, 0.25);
        g.add(c);
        [[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]].forEach(function (w) {
          var m = new THREE.Mesh(G.wheel, wheelMat);
          m.rotation.z = Math.PI / 2;
          m.position.set(w[0] * 1.0, 0.42, w[1]);
          g.add(m);
        });
        [-0.65, 0.65].forEach(function (x) {
          var hl = new THREE.Mesh(G.light, headMat);
          hl.position.set(x, 0.72, -2.12);
          g.add(hl);
          var tl = new THREE.Mesh(G.light, tailMat);
          tl.position.set(x, 0.72, 2.12);
          g.add(tl);
        });
        return g;
      }

      var player = makeCar(0xe11d48);
      scene.add(player);

      var COLORS = [0x2563eb, 0xfacc15, 0x16a34a, 0x9333ea, 0xf8fafc, 0x0891b2, 0xea580c];
      var traffic = [];

      /* ----- État ----- */
      var t = 0, speed = 20, x = 0, nextSpawn = -40;

      function spawn() {
        var n = Math.random() < 0.35 ? 2 : 1;                    // jamais 3 voies bloquées
        var lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; }).slice(0, n);
        lanes.forEach(function (li) {
          var m = makeCar(U.pick(COLORS));
          m.position.set(LX[li], 0, player.position.z - 170);
          scene.add(m);
          traffic.push({ m: m, v: LANE_SPEED[li] });
        });
      }

      function crash() {
        var meters = Math.floor(-player.position.z / 10);
        ctx.over('Crash ! Tu as roulé ' + meters + ' m', false);
      }

      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(0, 4.2, 9.5);
      camera.lookAt(0, 1, -12);

      return {
        update: function (dt) {
          t += dt;

          /* vitesse */
          var maxS = Math.min(95, 60 + t * 0.4);
          var target = (input.is('up') || input.is('space')) ? maxS : (input.is('down') ? 10 : 34);
          speed += U.clamp(target - speed, -55 * dt, 28 * dt);

          /* direction */
          var dir = (input.is('right') ? 1 : 0) - (input.is('left') ? 1 : 0);
          x += dir * dt * (8 + speed * 0.12);
          x = U.clamp(x, -4.7, 4.7);
          player.rotation.y += (-dir * 0.3 - player.rotation.y) * Math.min(1, 8 * dt);

          player.position.x = x;
          player.position.z -= speed * dt;
          var pz = player.position.z;

          /* décor qui suit la voiture */
          ground.position.z = pz;
          road.position.z = pz;
          edges.forEach(function (e) { e.position.z = pz; });
          dashes.forEach(function (d) { if (d.position.z > pz + 14) d.position.z -= 320; });
          trees.forEach(function (tr) {
            if (tr.position.z > pz + 14) {
              tr.position.z -= 324;
              tr.position.x = (tr.position.x > 0 ? 1 : -1) * U.rand(9, 22);
            }
          });

          /* trafic */
          if (pz < nextSpawn) {
            spawn();
            nextSpawn = pz - U.rand(22, 38) * Math.max(0.6, 1 - t / 200);
          }
          for (var i = traffic.length - 1; i >= 0; i--) {
            var c = traffic[i];
            c.m.position.z -= c.v * dt;
            if (c.m.position.z > pz + 20) {
              scene.remove(c.m);
              traffic.splice(i, 1);
              continue;
            }
            if (Math.abs(c.m.position.z - pz) < 3.9 && Math.abs(c.m.position.x - x) < 1.8) {
              crash();
              return;
            }
          }

          /* caméra */
          camera.position.set(x * 0.6, 4.2, pz + 9.5);
          camera.lookAt(x * 0.8, 1, pz - 12);
          camera.fov = 60 + (speed - 30) * 0.25;
          camera.updateProjectionMatrix();

          ctx.setScore(Math.floor(-pz / 10));
          ctx.setInfo(Math.round(speed * 3.6) + ' km/h');
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Cosmo Jump 3D – platformer sur des îles flottantes
   Un petit astronaute, des cristaux, des slimes et un portail.
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'cosmo',
    name: 'Cosmo Jump 3D',
    emoji: '🚀',
    color: ['#8b5cf6', '#db2777'],
    desc: 'Platformer 3D : saute d’île en île, ramasse les cristaux, écrase les slimes et franchis le portail.',
    controls: 'Flèches / ZQSD : se déplacer · ESPACE : sauter (maintiens pour un grand saut) · Écrase les slimes par le dessus !',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;

      scene.background = new THREE.Color(0xb59bff);
      scene.fog = new THREE.Fog(0xb59bff, 45, 150);
      U.lights(scene);

      /* ----- Mer de brume violette en bas (si on tombe, on perd une vie) ----- */
      var sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), U.mat(0x7b5fd9));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, -8, -60);
      scene.add(sea);

      /* ----- Nuages ----- */
      for (var i = 0; i < 16; i++) {
        var cloud = new THREE.Group();
        for (var k = 0; k < 3; k++) {
          var s = U.sphere(U.rand(1.5, 2.6), 0xffffff, 10);
          s.position.set(k * 2 - 2, U.rand(-0.3, 0.3), U.rand(-0.5, 0.5));
          s.scale.y = 0.7;
          cloud.add(s);
        }
        cloud.position.set(U.rand(-45, 45), U.rand(12, 24), U.rand(-170, 0));
        scene.add(cloud);
      }

      /* ----- Niveau : y = hauteur de la surface ; c = cristaux ; g = slime ; m = amplitude de mouvement ----- */
      var specs = [
        { x: 0,  y: 0,   w: 10, d: 10 },
        { x: 0,  y: 0,   w: 6,  d: 6, c: 3 },
        { x: 3,  y: 0.6, w: 5,  d: 5, c: 3, g: 1 },
        { x: -2, y: 1.2, w: 5,  d: 5, c: 3 },
        { x: -4, y: 1.8, w: 4,  d: 4, c: 2, g: 1 },
        { x: 0,  y: 1.8, w: 4,  d: 5, c: 2, m: 3 },
        { x: 3,  y: 2.4, w: 6,  d: 6, c: 3, g: 1 },
        { x: 0,  y: 3.0, w: 5,  d: 5, c: 3, g: 1 },
        { x: -3, y: 3.6, w: 5,  d: 4, c: 2 },
        { x: 0,  y: 3.6, w: 8,  d: 8, goal: true }
      ];

      var plats = [], crystals = [], slimes = [], portal = null;
      var edge = 0;

      var crystalGeo = new THREE.OctahedronGeometry(0.4);
      var crystalMat = U.mat(0x22d3ee);

      function makeSlime() {
        var g = new THREE.Group();
        var b = U.sphere(0.6, 0x4ade80, 14);
        b.scale.set(1, 0.75, 1);
        b.position.y = 0.45;
        g.add(b);
        [-0.2, 0.2].forEach(function (x) {
          var e = U.sphere(0.13, 0xffffff, 8);
          e.position.set(x, 0.6, 0.5);
          g.add(e);
          var p = U.sphere(0.06, 0x111111, 6);
          p.position.set(x, 0.6, 0.6);
          g.add(p);
        });
        return g;
      }

      specs.forEach(function (sp, idx) {
        var z = idx === 0 ? 0 : edge - 3 - sp.d / 2;
        edge = z - sp.d / 2;

        var mesh = new THREE.Group();
        var dirt = U.box(sp.w, 1, sp.d, 0x6d5bd0);
        dirt.position.y = -0.5;
        mesh.add(dirt);
        var grass = U.box(sp.w + 0.04, 0.2, sp.d + 0.04, 0x34d399);
        grass.position.y = -0.1;
        mesh.add(grass);
        mesh.position.set(sp.x, sp.y, z);
        scene.add(mesh);

        var p = { x: sp.x, ox: sp.x, y: sp.y, z: z, w: sp.w, d: sp.d, m: sp.m || 0, dx: 0, mesh: mesh };
        plats.push(p);

        if (sp.c) {
          for (var n = 0; n < sp.c; n++) {
            var cm = new THREE.Mesh(crystalGeo, crystalMat);
            cm.scale.y = 1.4;
            scene.add(cm);
            crystals.push({ m: cm, p: p, ox: (n - (sp.c - 1) / 2) * 1.6, got: false });
          }
        }
        if (sp.g) {
          var sm = makeSlime();
          scene.add(sm);
          slimes.push({ m: sm, p: p, off: 0, dir: 1, alive: true, dead: 0, range: Math.max(0.5, sp.w / 2 - 1) });
        }
        if (sp.goal) {
          var ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.28, 12, 36), U.basic(0xf472b6));
          var disc = new THREE.Mesh(
            new THREE.CircleGeometry(1.5, 32),
            new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
          );
          ring.add(disc);
          ring.position.set(sp.x, sp.y + 2.0, z - 1);
          scene.add(ring);
          portal = { m: ring, x: sp.x, y: sp.y + 2.0, z: z - 1 };
        }
      });

      /* ----- Astronaute ----- */
      var player = new THREE.Group();
      (function () {
        var body = U.box(0.8, 0.75, 0.55, 0xf8fafc); body.position.y = 0.78; player.add(body);
        var helmet = U.sphere(0.5, 0xf1f5f9, 16); helmet.position.y = 1.5; player.add(helmet);
        var visor = U.box(0.55, 0.3, 0.2, 0x0ea5e9); visor.position.set(0, 1.5, -0.38); player.add(visor);
        var pack = U.box(0.6, 0.6, 0.3, 0xfb923c); pack.position.set(0, 0.8, 0.42); player.add(pack);
        var ant = U.cyl(0.04, 0.04, 0.35, 0x94a3b8, 6); ant.position.y = 2.1; player.add(ant);
        var tip = U.sphere(0.09, 0xef4444, 8); tip.position.y = 2.3; player.add(tip);
        [-0.2, 0.2].forEach(function (x) {
          var l = U.box(0.3, 0.4, 0.35, 0x64748b); l.position.set(x, 0.2, 0); player.add(l);
        });
      })();
      scene.add(player);

      /* ----- État ----- */
      var px = 0, py = 0, pz = 0, vx = 0, vz = 0, vy = 0;
      var grounded = true, standing = plats[0];
      var coyote = 0, jumpBuf = 0, invuln = 0, time = 0;
      var lives = 3, crystalN = 0, score = 0;
      var cp = { x: 0, y: 0, z: 0 };

      var camLook = new THREE.Vector3(0, 1, -5);
      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(0, 7, 11);
      camera.lookAt(camLook);

      function loseLife() {
        lives--;
        invuln = 1.8;
        if (lives <= 0) {
          ctx.over('Plus de vies !', false);
          return true;
        }
        return false;
      }

      function respawn() {
        px = cp.x; pz = cp.z; py = cp.y + 0.5;
        vx = 0; vz = 0; vy = 0;
        grounded = false; standing = null;
      }

      return {
        update: function (dt) {
          time += dt;
          if (invuln > 0) invuln -= dt;

          /* plateformes mobiles */
          plats.forEach(function (p) {
            if (p.m) {
              var nx = p.ox + Math.sin(time * 1.2) * p.m;
              p.dx = nx - p.x;
              p.x = nx;
              p.mesh.position.x = nx;
            }
          });
          if (standing) px += standing.dx;

          /* déplacement */
          var ix = (input.is('right') ? 1 : 0) - (input.is('left') ? 1 : 0);
          var iz = (input.is('down') ? 1 : 0) - (input.is('up') ? 1 : 0);
          var len = Math.hypot(ix, iz) || 1;
          ix /= len; iz /= len;
          var k = Math.min(1, 14 * dt);
          vx += (ix * 7.5 - vx) * k;
          vz += (iz * 7.5 - vz) * k;
          px += vx * dt;
          pz += vz * dt;
          if (ix || iz) player.rotation.y = Math.atan2(-ix, -iz);

          /* saut */
          if (input.hit('space')) jumpBuf = 0.12; else jumpBuf -= dt;
          if (grounded) coyote = 0.1; else coyote -= dt;
          if (jumpBuf > 0 && coyote > 0) {
            vy = 12.5; jumpBuf = 0; coyote = 0; grounded = false; standing = null;
          }
          if (vy > 0 && !input.is('space')) vy -= 30 * dt;   // saut court si on relâche

          /* gravité + atterrissage */
          var prevY = py;
          vy -= 32 * dt;
          var ny = py + vy * dt;
          var landed = null;
          if (vy <= 0) {
            for (var i = 0; i < plats.length; i++) {
              var p = plats[i];
              if (Math.abs(px - p.x) < p.w / 2 + 0.2 && Math.abs(pz - p.z) < p.d / 2 + 0.2 &&
                  prevY >= p.y - 0.3 && ny <= p.y) {
                if (!landed || p.y > landed.y) landed = p;
              }
            }
          }
          if (landed) {
            ny = landed.y; vy = 0; grounded = true; standing = landed;
            if (!landed.m) cp = { x: landed.x, y: landed.y, z: landed.z };
          } else {
            grounded = false; standing = null;
          }
          py = ny;

          /* chute */
          if (py < -9) {
            if (loseLife()) return;
            respawn();
          }

          /* cristaux */
          crystals.forEach(function (c) {
            if (c.got) return;
            var cx = c.p.x + c.ox, cz = c.p.z, cy = c.p.y + 1.1 + Math.sin(time * 4 + c.ox) * 0.12;
            c.m.position.set(cx, cy, cz);
            c.m.rotation.y += 3 * dt;
            if (Math.abs(px - cx) < 0.8 && Math.abs(pz - cz) < 0.8 && Math.abs(py + 0.85 - cy) < 1.2) {
              c.got = true;
              scene.remove(c.m);
              crystalN++;
              score += 10;
            }
          });

          /* slimes */
          var dead = false;
          slimes.forEach(function (g) {
            if (dead) return;
            if (!g.alive) {
              if (g.dead > 0) { g.dead -= dt; if (g.dead <= 0) scene.remove(g.m); }
              return;
            }
            g.off += g.dir * 1.6 * dt;
            if (Math.abs(g.off) > g.range) { g.dir *= -1; g.off = U.clamp(g.off, -g.range, g.range); }
            var gx = g.p.x + g.off, gz = g.p.z, gy = g.p.y;
            g.m.position.set(gx, gy, gz);
            g.m.rotation.z = Math.sin(time * 10) * 0.08;

            if (Math.abs(px - gx) < 0.75 && Math.abs(pz - gz) < 0.75 && py < gy + 1.2 && py + 1.6 > gy) {
              if (vy < 0 && py > gy + 0.45) {
                g.alive = false; g.dead = 0.5; g.m.scale.y = 0.2;
                vy = 9; grounded = false; standing = null;
                score += 50;
              } else if (invuln <= 0) {
                if (loseLife()) { dead = true; return; }
                vy = 8; vx = (px < gx ? -1 : 1) * 6;
                grounded = false; standing = null;
              }
            }
          });
          if (dead) return;

          /* portail = victoire */
          if (portal) {
            portal.m.rotation.z += dt * 1.2;
            if (Math.hypot(px - portal.x, pz - portal.z) < 1.4 && Math.abs(py + 0.9 - portal.y) < 2.2) {
              score += lives * 100;
              ctx.setScore(score);
              ctx.over('Niveau terminé !', true);
              return;
            }
          }

          /* affichage du joueur */
          player.position.set(px, py, pz);
          player.visible = invuln <= 0 || (Math.floor(invuln * 10) % 2 === 0);

          /* caméra douce */
          var tp = new THREE.Vector3(px * 0.5, py + 7, pz + 11);
          camera.position.lerp(tp, Math.min(1, 5 * dt));
          camLook.lerp(new THREE.Vector3(px, py + 1, pz - 5), Math.min(1, 6 * dt));
          camera.lookAt(camLook);

          ctx.setScore(score);
          ctx.setInfo('❤️ ' + lives + ' · 💎 ' + crystalN);
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Neon Rush – runner infini sur une autoroute de nuit
   3 voies : change de voie, saute les caisses, glisse sous les lasers.
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'rush',
    name: 'Neon Rush',
    emoji: '🏃',
    color: ['#06b6d4', '#7c3aed'],
    desc: 'Runner infini de nuit : change de voie, saute, glisse et ramasse les orbes.',
    controls: '← → / Q D : changer de voie · ↑ / W / ESPACE : sauter · ↓ / S : glisser. Sur mobile : glisse le doigt.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;
      var L = 2.6;   // largeur d'une voie

      scene.background = new THREE.Color(0x0b1030);
      scene.fog = new THREE.Fog(0x0b1030, 35, 115);
      U.lights(scene, 0.9);

      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(0, 4.6, 8.5);
      camera.lookAt(0, 1.4, -12);

      /* ----- Route ----- */
      var road = U.box(8.4, 0.2, 320, 0x1b1f3a);
      road.position.set(0, -0.1, -120);
      scene.add(road);

      [[-3.9, 0xff4fd8], [-1.3, 0x22d3ee], [1.3, 0x22d3ee], [3.9, 0xff4fd8]].forEach(function (l) {
        var line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 320), U.basic(l[1]));
        line.position.set(l[0], 0.02, -120);
        scene.add(line);
      });

      /* ----- Éléments défilants (traverses + immeubles) ----- */
      var scrollers = [];
      var markGeo = new THREE.BoxGeometry(0.12, 0.02, 2);
      var markMat = U.basic(0x8892ff);
      for (var i = 0; i < 20; i++) {
        [-1.3, 1.3].forEach(function (x) {
          var m = new THREE.Mesh(markGeo, markMat);
          m.position.set(x, 0.03, 10 - i * 6);
          scene.add(m);
          scrollers.push({ m: m, len: 120 });
        });
      }

      var shades = [0x1a1f4d, 0x232a63, 0x2b1d55, 0x182044];
      for (var b = 0; b < 12; b++) {
        [-1, 1].forEach(function (side) {
          var w = U.rand(4, 7), h = U.rand(8, 28);
          var g = new THREE.Group();
          var body = U.box(w, h, 6, U.pick(shades));
          body.position.y = h / 2;
          g.add(body);
          var neon = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, 0.15), U.basic(Math.random() < 0.5 ? 0xff4fd8 : 0x22d3ee));
          neon.position.set(-side * (w / 2), h / 2, 3.1);
          g.add(neon);
          g.position.set(side * (7.5 + w / 2 + U.rand(0, 2)), 0, 12 - b * 12);
          scene.add(g);
          scrollers.push({ m: g, len: 144 });
        });
      }

      /* ----- Coureur ----- */
      var runner = new THREE.Group();
      var legs = [];
      (function () {
        var torso = U.box(0.8, 0.75, 0.5, 0x22d3ee); torso.position.y = 1.0; runner.add(torso);
        var head = U.box(0.5, 0.5, 0.5, 0xfcd9b6); head.position.y = 1.63; runner.add(head);
        var cap = U.box(0.56, 0.16, 0.56, 0xe879f9); cap.position.y = 1.93; runner.add(cap);
        var bag = U.box(0.55, 0.6, 0.25, 0x7c3aed); bag.position.set(0, 1.05, 0.38); runner.add(bag);
        [-0.2, 0.2].forEach(function (x) {
          var pivot = new THREE.Group();
          pivot.position.set(x, 0.65, 0);
          var leg = U.box(0.3, 0.65, 0.34, 0x1e293b);
          leg.position.y = -0.32;
          pivot.add(leg);
          runner.add(pivot);
          legs.push(pivot);
        });
      })();
      scene.add(runner);

      /* ----- Obstacles ----- */
      var obstacles = [], orbs = [];
      var truckColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981];
      var orbGeo = new THREE.SphereGeometry(0.3, 12, 10);
      var orbMat = U.basic(0x5eead4);

      function makeTruck() {
        var g = new THREE.Group();
        var cargo = U.box(2.2, 2.5, 5.2, U.pick(truckColors)); cargo.position.set(0, 1.55, -0.9); g.add(cargo);
        var cab = U.box(2.1, 1.8, 1.8, 0x374151); cab.position.set(0, 1.1, 2.6); g.add(cab);
        var wind = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.05), U.basic(0x67e8f9));
        wind.position.set(0, 1.5, 3.52); g.add(wind);
        var wheels = U.box(2.4, 0.6, 1.2, 0x111111); wheels.position.set(0, 0.3, 2.4); g.add(wheels);
        return { m: g, hx: 1.1, hz: 3.5, y0: 0, y1: 3.0 };
      }
      function makeCrate() {
        var g = new THREE.Group();
        var box = U.box(2.0, 0.9, 0.9, 0xf59e0b); box.position.y = 0.45; g.add(box);
        var stripe = U.box(2.02, 0.2, 0.92, 0x1f2937); stripe.position.y = 0.45; g.add(stripe);
        return { m: g, hx: 1.0, hz: 0.45, y0: 0, y1: 0.95 };
      }
      function makeLaser() {
        var g = new THREE.Group();
        [-1.05, 1.05].forEach(function (x) {
          var post = U.box(0.2, 3.0, 0.2, 0x4b5563); post.position.set(x, 1.5, 0); g.add(post);
        });
        var top = U.box(2.3, 0.25, 0.25, 0x4b5563); top.position.y = 2.9; g.add(top);
        var beam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), U.basic(0xff2d55));
        beam.position.y = 1.5; g.add(beam);
        return { m: g, hx: 1.1, hz: 0.2, y0: 1.3, y1: 3.0 };
      }

      function addOrbLine(lane, z0) {
        for (var n = 0; n < 5; n++) {
          var o = new THREE.Mesh(orbGeo, orbMat);
          o.position.set(lane * L, 1.0, z0 - n * 2.2);
          scene.add(o);
          orbs.push(o);
        }
      }

      function spawnRow() {
        var free = Math.floor(Math.random() * 3) - 1;     // voie toujours libre
        var z = -110;
        [-1, 0, 1].forEach(function (lane) {
          if (lane === free) return;
          if (Math.random() < 0.7) {
            var r = Math.random();
            var o = r < 0.3 ? makeTruck() : (r < 0.7 ? makeCrate() : makeLaser());
            o.m.position.set(lane * L, 0, z);
            scene.add(o.m);
            obstacles.push(o);
          }
        });
        if (Math.random() < 0.75) addOrbLine(free, z + 4);
      }

      /* ----- État ----- */
      var t = 0, dist = 0, speed = 22, lane = 0, px = 0, py = 0, vy = 0;
      var grounded = true, slideT = 0, orbN = 0, nextSpawn = 0, dead = false;

      return {
        update: function (dt) {
          if (dead) return;
          t += dt;
          speed = Math.min(42, 22 + t * 0.3);
          dist += speed * dt;

          /* entrées */
          if (input.hit('left')) lane = Math.max(-1, lane - 1);
          if (input.hit('right')) lane = Math.min(1, lane + 1);
          if ((input.hit('up') || input.hit('space')) && grounded) { vy = 13; grounded = false; slideT = 0; }
          if (input.hit('down')) { if (grounded) slideT = 0.7; else vy = -26; }

          px += (lane * L - px) * Math.min(1, 14 * dt);
          if (!grounded) {
            vy -= 36 * dt;
            py += vy * dt;
            if (py <= 0) { py = 0; vy = 0; grounded = true; }
          }
          if (slideT > 0) slideT -= dt;
          var sliding = slideT > 0 && grounded;
          var ph = sliding ? 0.85 : 1.9;

          /* coureur */
          runner.position.set(px, py, 0);
          runner.scale.y += ((sliding ? 0.45 : 1) - runner.scale.y) * Math.min(1, 20 * dt);
          runner.rotation.z = (px - lane * L) * 0.1;
          var swing = (grounded && !sliding) ? Math.sin(t * 16) * 0.9 : 0.4;
          legs[0].rotation.x = swing;
          legs[1].rotation.x = -swing;

          /* décor qui défile */
          scrollers.forEach(function (s) {
            s.m.position.z += speed * dt;
            if (s.m.position.z > 14) s.m.position.z -= s.len;
          });

          /* apparition */
          nextSpawn -= speed * dt;
          if (nextSpawn <= 0) {
            spawnRow();
            nextSpawn = U.rand(18, 28) - Math.min(5, t * 0.05);
          }

          /* obstacles */
          for (var i = obstacles.length - 1; i >= 0; i--) {
            var o = obstacles[i];
            o.m.position.z += speed * dt;
            if (o.m.position.z > 16) { scene.remove(o.m); obstacles.splice(i, 1); continue; }
            if (Math.abs(o.m.position.z) < o.hz + 0.3 &&
                Math.abs(o.m.position.x - px) < o.hx + 0.35 &&
                py < o.y1 && py + ph > o.y0) {
              dead = true;
              runner.rotation.x = -0.6;
              ctx.over('Collision !', false);
              return;
            }
          }

          /* orbes */
          for (var j = orbs.length - 1; j >= 0; j--) {
            var orb = orbs[j];
            orb.position.z += speed * dt;
            if (orb.position.z > 16) { scene.remove(orb); orbs.splice(j, 1); continue; }
            if (Math.abs(orb.position.z) < 0.8 && Math.abs(orb.position.x - px) < 0.8 &&
                py - 0.2 <= 1.0 && py + ph >= 1.0) {
              scene.remove(orb);
              orbs.splice(j, 1);
              orbN++;
            }
          }

          camera.position.x = px * 0.4;
          camera.lookAt(px * 0.4, 1.4, -12);

          ctx.setScore(Math.floor(dist / 6) + orbN * 10);
          ctx.setInfo('Orbes : ' + orbN);
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Astro Défense – shooter spatial vu de dessus
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'space',
    name: 'Astro Défense',
    emoji: '🛸',
    color: ['#0ea5e9', '#312e81'],
    desc: 'Pilote ton vaisseau, détruis les astéroïdes et les soucoupes avant qu’ils ne te touchent.',
    controls: 'Flèches / ZQSD : piloter · ESPACE (maintenu) : tirer. À 300 points, tu tires en double !',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;

      scene.background = new THREE.Color(0x03040c);
      U.lights(scene, 1.1);

      camera.fov = 55;
      camera.updateProjectionMatrix();
      camera.position.set(0, 30, 19);
      camera.lookAt(0, 0, -4);

      /* ----- Étoiles qui défilent ----- */
      var N = 450;
      var starPos = new Float32Array(N * 3);
      for (var i = 0; i < N; i++) {
        starPos[i * 3] = U.rand(-70, 70);
        starPos[i * 3 + 1] = U.rand(-12, -2);
        starPos[i * 3 + 2] = U.rand(-70, 30);
      }
      var starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35 })));

      var planet = U.sphere(14, 0x3b4cc0, 24);
      planet.position.set(-38, -26, -34);
      scene.add(planet);

      /* ----- Vaisseau ----- */
      var ship = new THREE.Group();
      var hull = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.4, 10), U.mat(0x38bdf8));
      hull.rotation.x = -Math.PI / 2;
      ship.add(hull);
      var wing = U.box(3.2, 0.15, 1, 0x0ea5e9); wing.position.z = 0.5; ship.add(wing);
      var fin = U.box(0.15, 0.5, 0.8, 0xf43f5e); fin.position.set(0, 0.3, 0.7); ship.add(fin);
      var flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1, 8), U.basic(0xffa500));
      flame.rotation.x = Math.PI / 2;
      flame.position.z = 1.7;
      ship.add(flame);
      ship.position.set(0, 0, 8);
      scene.add(ship);

      /* ----- Objets ----- */
      var bullets = [], enemies = [], parts = [];
      var bulletGeo = new THREE.BoxGeometry(0.18, 0.18, 1.2);
      var bulletMat = U.basic(0xffee58);
      var partGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);

      var hp = 3, score = 0, time = 0, cd = 0, spawnT = 1, invuln = 0;

      function fire() {
        var offs = score >= 300 ? [-0.6, 0.6] : [0];
        offs.forEach(function (o) {
          var b = new THREE.Mesh(bulletGeo, bulletMat);
          b.position.set(ship.position.x + o, 0, ship.position.z - 1.5);
          scene.add(b);
          bullets.push(b);
        });
      }

      function spawnEnemy() {
        var ufo = Math.random() < 0.4;
        var m, r, life, v;
        if (ufo) {
          r = 1.2; life = 1; v = U.rand(9, 15);
          m = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), U.mat(0xef4444));
        } else {
          r = U.rand(1, 1.8); life = r > 1.4 ? 3 : 2; v = U.rand(7, 13);
          m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), U.mat(0x8d7b68));
        }
        var x0 = U.rand(-13, 13);
        m.position.set(x0, 0, -36);
        scene.add(m);
        enemies.push({ m: m, r: r, hp: life, v: v, ufo: ufo, x0: x0, ph: U.rand(0, 6), t: 0, pts: ufo ? 30 : 20 });
      }

      function removeEnemy(i) {
        var e = enemies[i];
        scene.remove(e.m);
        e.m.geometry.dispose();
        enemies.splice(i, 1);
      }

      function explode(pos, color) {
        var mat = U.basic(color);
        for (var n = 0; n < 10; n++) {
          var p = new THREE.Mesh(partGeo, mat);
          p.position.copy(pos);
          scene.add(p);
          parts.push({ m: p, vx: U.rand(-8, 8), vz: U.rand(-8, 8), vy: U.rand(0, 6), life: 0.6 });
        }
      }

      return {
        update: function (dt) {
          time += dt;
          if (invuln > 0) invuln -= dt;

          /* étoiles */
          for (var s = 0; s < N; s++) {
            starPos[s * 3 + 2] += 14 * dt;
            if (starPos[s * 3 + 2] > 30) starPos[s * 3 + 2] = -70;
          }
          starGeo.attributes.position.needsUpdate = true;

          /* vaisseau */
          var ix = (input.is('right') ? 1 : 0) - (input.is('left') ? 1 : 0);
          var iz = (input.is('down') ? 1 : 0) - (input.is('up') ? 1 : 0);
          ship.position.x = U.clamp(ship.position.x + ix * 17 * dt, -14, 14);
          ship.position.z = U.clamp(ship.position.z + iz * 14 * dt, -4, 10);
          ship.rotation.z += (-ix * 0.45 - ship.rotation.z) * Math.min(1, 10 * dt);
          flame.scale.y = 0.8 + Math.random() * 0.5;
          ship.visible = invuln <= 0 || (Math.floor(invuln * 10) % 2 === 0);

          /* tir */
          cd -= dt;
          if (input.is('space') && cd <= 0) { fire(); cd = 0.17; }

          /* balles */
          for (var b = bullets.length - 1; b >= 0; b--) {
            bullets[b].position.z -= 55 * dt;
            if (bullets[b].position.z < -40) { scene.remove(bullets[b]); bullets.splice(b, 1); }
          }

          /* apparition */
          spawnT -= dt;
          if (spawnT <= 0) {
            spawnEnemy();
            spawnT = Math.max(0.3, 1.0 - time * 0.01) * U.rand(0.7, 1.2);
          }

          /* ennemis */
          for (var i = enemies.length - 1; i >= 0; i--) {
            var e = enemies[i];
            e.t += dt;
            e.m.position.z += e.v * dt;
            if (e.ufo) e.m.position.x = U.clamp(e.x0 + Math.sin(e.t * 2 + e.ph) * 3, -14, 14);
            e.m.rotation.y += dt * 2;
            e.m.rotation.x += dt * (e.ufo ? 0.5 : 1.2);

            if (e.m.position.z > 14) { removeEnemy(i); continue; }

            /* balle contre ennemi */
            var destroyed = false;
            for (var k = bullets.length - 1; k >= 0; k--) {
              var bl = bullets[k];
              if (Math.abs(bl.position.x - e.m.position.x) < e.r + 0.2 &&
                  Math.abs(bl.position.z - e.m.position.z) < e.r + 0.7) {
                scene.remove(bl);
                bullets.splice(k, 1);
                e.hp--;
                if (e.hp <= 0) { destroyed = true; break; }
              }
            }
            if (destroyed) {
              score += e.pts;
              explode(e.m.position, e.ufo ? 0xff6b6b : 0xffb347);
              removeEnemy(i);
              continue;
            }

            /* ennemi contre vaisseau */
            if (invuln <= 0 &&
                Math.hypot(e.m.position.x - ship.position.x, e.m.position.z - ship.position.z) < e.r + 0.9) {
              explode(e.m.position, 0xffb347);
              removeEnemy(i);
              hp--;
              invuln = 1.6;
              if (hp <= 0) {
                explode(ship.position, 0x38bdf8);
                ship.visible = false;
                ctx.setScore(score);
                ctx.over('Vaisseau détruit !', false);
                return;
              }
            }
          }

          /* particules */
          for (var p = parts.length - 1; p >= 0; p--) {
            var q = parts[p];
            q.life -= dt;
            if (q.life <= 0) { scene.remove(q.m); parts.splice(p, 1); continue; }
            q.m.position.x += q.vx * dt;
            q.m.position.y += q.vy * dt;
            q.m.position.z += q.vz * dt;
            q.m.scale.setScalar(q.life / 0.6);
          }

          ctx.setScore(score);
          var hearts = '';
          for (var h = 0; h < hp; h++) hearts += '❤️';
          ctx.setInfo(hearts + ' · Niveau ' + (1 + Math.floor(time / 20)));
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Serpent 3D – mange les pommes, ne te mords pas la queue
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'snake',
    name: 'Serpent 3D',
    emoji: '🐍',
    color: ['#84cc16', '#14532d'],
    desc: 'Le classique du serpent, en 3D : grandis sans toucher un mur ni ta queue.',
    controls: 'Flèches / ZQSD : tourner. Ne fais pas demi-tour sur toi-même.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;
      var N = 16;

      scene.background = new THREE.Color(0x0b1020);
      U.lights(scene);

      camera.fov = 50;
      camera.updateProjectionMatrix();
      camera.position.set(0, 19, 10);
      camera.lookAt(0, 0, 0.5);

      /* ----- Plateau ----- */
      var board = U.box(N, 0.5, N, 0x14532d);
      board.position.y = -0.25;
      scene.add(board);
      var grid = new THREE.GridHelper(N, N, 0x22c55e, 0x1b7a3d);
      grid.position.y = 0.01;
      scene.add(grid);

      var wallColor = 0x334155;
      [-1, 1].forEach(function (s) {
        var a = U.box(N + 1, 0.8, 0.5, wallColor); a.position.set(0, 0.2, s * (N / 2 + 0.25)); scene.add(a);
        var b = U.box(0.5, 0.8, N, wallColor); b.position.set(s * (N / 2 + 0.25), 0.2, 0); scene.add(b);
      });

      /* ----- Serpent ----- */
      var segGeo = new THREE.BoxGeometry(0.88, 0.8, 0.88);
      var headMat = U.mat(0xfacc15);
      var bodyMat = U.mat(0x4ade80);

      function wx(g) { return g - (N - 1) / 2; }

      function makeSeg(gx, gz, head) {
        var m = new THREE.Mesh(segGeo, head ? headMat : bodyMat);
        m.position.set(wx(gx), 0.4, wx(gz));
        scene.add(m);
        return { gx: gx, gz: gz, m: m };
      }

      var snake = [makeSeg(8, 8, true), makeSeg(7, 8, false), makeSeg(6, 8, false)];
      var dir = { x: 1, z: 0 };
      var queue = [];
      var score = 0, step = 0.14, acc = 0, over = false;

      /* ----- Pomme ----- */
      var apple = new THREE.Group();
      var fruit = U.sphere(0.4, 0xef4444, 16);
      fruit.position.y = 0.4;
      apple.add(fruit);
      var stem = U.cyl(0.04, 0.04, 0.25, 0x7c4a1e, 6);
      stem.position.y = 0.85;
      apple.add(stem);
      scene.add(apple);
      var ap = { gx: 12, gz: 8 };

      function placeApple() {
        var free = [];
        for (var x = 0; x < N; x++) {
          for (var z = 0; z < N; z++) {
            var used = false;
            for (var i = 0; i < snake.length; i++) {
              if (snake[i].gx === x && snake[i].gz === z) { used = true; break; }
            }
            if (!used) free.push({ gx: x, gz: z });
          }
        }
        if (!free.length) return false;
        ap = U.pick(free);
        apple.position.set(wx(ap.gx), 0, wx(ap.gz));
        return true;
      }
      apple.position.set(wx(ap.gx), 0, wx(ap.gz));

      /* ----- Entrées : file d'attente de directions ----- */
      function queueDir(nx, nz) {
        var last = queue.length ? queue[queue.length - 1] : dir;
        if (last.x === nx && last.z === nz) return;
        if (last.x === -nx && last.z === -nz) return;
        if (queue.length < 2) queue.push({ x: nx, z: nz });
      }

      function tick() {
        if (queue.length) dir = queue.shift();
        var head = snake[0];
        var nx = head.gx + dir.x, nz = head.gz + dir.z;

        if (nx < 0 || nx >= N || nz < 0 || nz >= N) { finish('Tu as heurté un mur !'); return; }

        var eating = (nx === ap.gx && nz === ap.gz);
        var limit = eating ? snake.length : snake.length - 1;   // la queue va bouger si on ne mange pas
        for (var i = 0; i < limit; i++) {
          if (snake[i].gx === nx && snake[i].gz === nz) { finish('Tu t’es mordu la queue !'); return; }
        }

        snake[0].m.material = bodyMat;
        snake.unshift(makeSeg(nx, nz, true));

        if (eating) {
          score += 10;
          step = Math.max(0.07, step - 0.003);
          ctx.setScore(score);
          if (!placeApple()) { finish('Plateau rempli, bravo !', true); }
        } else {
          var tail = snake.pop();
          scene.remove(tail.m);
        }
      }

      function finish(msg, win) {
        over = true;
        ctx.over(msg, !!win);
      }

      return {
        update: function (dt) {
          if (over) return;

          if (input.hit('left')) queueDir(-1, 0);
          if (input.hit('right')) queueDir(1, 0);
          if (input.hit('up')) queueDir(0, -1);
          if (input.hit('down')) queueDir(0, 1);

          acc += dt;
          while (acc >= step && !over) {
            acc -= step;
            tick();
          }

          var tm = performance.now() / 1000;
          apple.position.y = Math.sin(tm * 4) * 0.08;
          apple.rotation.y += dt * 2;

          ctx.setInfo('Longueur : ' + snake.length);
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Piou Piou 3D – bats des ailes pour passer entre les colonnes
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'flappy',
    name: 'Piou Piou 3D',
    emoji: '🐤',
    color: ['#38bdf8', '#0369a1'],
    desc: 'Un petit oiseau, des colonnes, un seul bouton : jusqu’où iras-tu ?',
    controls: 'ESPACE / ↑ / clic / toucher : battre des ailes. Passe entre les colonnes sans les toucher.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;

      scene.background = new THREE.Color(0x7dd3fc);
      U.lights(scene);

      camera.fov = 60;
      camera.updateProjectionMatrix();
      camera.position.set(0, 0, 19);
      camera.lookAt(0, 0, 0);

      var GAP = 5.4, GROUND = -8, BX = -4, SPEED = 7;

      /* ----- Sol ----- */
      var ground = U.box(160, 2, 8, 0x65a30d);
      ground.position.set(0, GROUND - 1, 0);
      scene.add(ground);
      var stripes = [];
      for (var i = 0; i < 20; i++) {
        var st = U.box(2.5, 0.15, 5.5, 0x4d7c0f);
        st.position.set(-60 + i * 6, GROUND + 0.05, 0);
        scene.add(st);
        stripes.push(st);
      }

      /* ----- Nuages ----- */
      var clouds = [];
      for (var c = 0; c < 8; c++) {
        var cl = new THREE.Group();
        for (var k = 0; k < 3; k++) {
          var sp = U.sphere(U.rand(1, 1.8), 0xffffff, 10);
          sp.position.set(k * 1.6, U.rand(-0.3, 0.3), 0);
          sp.scale.y = 0.7;
          cl.add(sp);
        }
        cl.position.set(U.rand(-30, 30), U.rand(3, 9), -8 - U.rand(0, 8));
        scene.add(cl);
        clouds.push(cl);
      }

      /* ----- Oiseau ----- */
      var bird = new THREE.Group();
      var body = U.sphere(0.6, 0xfacc15, 16); bird.add(body);
      var beak = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8), U.mat(0xfb923c));
      beak.rotation.z = -Math.PI / 2;
      beak.position.x = 0.7;
      bird.add(beak);
      var eye = U.sphere(0.16, 0xffffff, 8); eye.position.set(0.25, 0.25, 0.5); bird.add(eye);
      var pupil = U.sphere(0.08, 0x111111, 6); pupil.position.set(0.32, 0.25, 0.62); bird.add(pupil);
      var wing = U.box(0.5, 0.15, 0.7, 0xf59e0b); wing.position.set(-0.2, 0, 0.0); bird.add(wing);
      bird.position.set(BX, 0, 0);
      scene.add(bird);

      /* ----- Colonnes ----- */
      var pipes = [];
      var pipeMat = U.mat(0x3cb043);
      var capMat = U.mat(0x2f9437);

      function addPipe(x) {
        var gapY = U.rand(-3.5, 3.5);
        var g = new THREE.Group();

        var bottomTop = gapY - GAP / 2;
        var h1 = bottomTop - GROUND;
        var p1 = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, h1, 20), pipeMat);
        p1.position.y = GROUND + h1 / 2;
        g.add(p1);
        var c1 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.7, 20), capMat);
        c1.position.y = bottomTop - 0.35;
        g.add(c1);

        var topBottom = gapY + GAP / 2;
        var h2 = 12 - topBottom;
        var p2 = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, h2, 20), pipeMat);
        p2.position.y = topBottom + h2 / 2;
        g.add(p2);
        var c2 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.7, 20), capMat);
        c2.position.y = topBottom + 0.35;
        g.add(c2);

        g.position.x = x;
        scene.add(g);
        pipes.push({ g: g, x: x, gapY: gapY, scored: false });
      }

      function ensurePipes() {
        var last = pipes.length ? pipes[pipes.length - 1].x : 3;
        while (last < 30) {
          last += 11;
          addPipe(last);
        }
      }
      ensurePipes();

      /* ----- État ----- */
      var by = 0, vy = 0, waiting = true, time = 0, score = 0, dead = false;

      return {
        update: function (dt) {
          if (dead) return;
          time += dt;
          var flap = input.hit('space') || input.hit('up');

          /* nuages + sol qui défilent */
          clouds.forEach(function (cl) {
            cl.position.x -= 1.2 * dt;
            if (cl.position.x < -34) cl.position.x = 34;
          });

          if (waiting) {
            by = Math.sin(time * 4) * 0.5;
            bird.position.y = by;
            if (flap) { waiting = false; vy = 9; }
            ctx.setInfo('Appuie sur ESPACE pour voler');
            return;
          }

          ctx.setInfo('');
          if (flap) vy = 9;
          vy -= 28 * dt;
          by += vy * dt;
          if (by > 9) { by = 9; vy = 0; }
          bird.position.y = by;
          bird.rotation.z = U.clamp(vy * 0.06, -0.9, 0.5);
          wing.rotation.z = Math.sin(time * 25) * 0.5;

          stripes.forEach(function (s) {
            s.position.x -= SPEED * dt;
            if (s.position.x < -60) s.position.x += 120;
          });

          /* colonnes */
          for (var i = pipes.length - 1; i >= 0; i--) {
            var p = pipes[i];
            p.x -= SPEED * dt;
            p.g.position.x = p.x;
            if (p.x < -24) {
              scene.remove(p.g);
              p.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
              pipes.splice(i, 1);
              continue;
            }
            if (!p.scored && p.x < BX) {
              p.scored = true;
              score++;
              ctx.setScore(score);
            }
            if (Math.abs(p.x - BX) < 1.8 &&
                (by + 0.45 > p.gapY + GAP / 2 || by - 0.45 < p.gapY - GAP / 2)) {
              dead = true;
              ctx.over('Boum dans une colonne !', false);
              return;
            }
          }
          ensurePipes();

          if (by < GROUND + 0.6) {
            dead = true;
            ctx.over('Tu es tombé au sol !', false);
          }
        }
      };
    }
  });
})();

/* =========================================================
   Jeu : Tour Infinie – empile des blocs au bon moment
   ========================================================= */
(function () {
  'use strict';
  var U = window.U;

  GAMES.push({
    id: 'stack',
    name: 'Tour Infinie',
    emoji: '🧱',
    color: ['#f472b6', '#7c3aed'],
    desc: 'Pose chaque bloc pile sur le précédent : ce qui dépasse tombe, la tour rétrécit.',
    controls: 'ESPACE / ↑ / clic / toucher : poser le bloc. Un placement quasi parfait garde toute la taille.',

    create: function (ctx) {
      var scene = ctx.scene, camera = ctx.camera, input = ctx.input;
      var BH = 1;

      scene.background = new THREE.Color().setHSL(0.6, 0.45, 0.75);
      U.lights(scene);

      camera.fov = 50;
      camera.updateProjectionMatrix();

      var hue = Math.random();
      function matFor(h) {
        return new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(h % 1, 0.65, 0.55) });
      }

      var level = 0, score = 0, camY = 0, dead = false;
      var prev = { x: 0, z: 0, w: 5, d: 5 };
      var cur = null, falling = [];

      /* ----- Base ----- */
      var base = new THREE.Mesh(new THREE.BoxGeometry(5, BH, 5), matFor(hue));
      base.position.set(0, 0, 0);
      scene.add(base);

      function spawnCur() {
        level++;
        hue += 0.035;
        var axis = (level % 2 === 1) ? 'x' : 'z';
        var m = new THREE.Mesh(new THREE.BoxGeometry(prev.w, BH, prev.d), matFor(hue));
        m.position.set(prev.x, level * BH, prev.z);
        m.position[axis] = -9;
        scene.add(m);
        cur = { m: m, axis: axis, dir: 1, w: prev.w, d: prev.d };
      }

      function dropPiece(mesh) {
        falling.push({ m: mesh, vy: 0, rot: U.rand(-1, 1) });
      }

      function place() {
        var a = cur.axis;
        var pos = cur.m.position[a];
        var pc = prev[a];
        var size = (a === 'x') ? cur.w : cur.d;
        var delta = pos - pc;
        var perfect = false;

        if (Math.abs(delta) < 0.18) { delta = 0; perfect = true; }
        var overlap = size - Math.abs(delta);

        if (overlap <= 0) {                         // raté complètement
          dead = true;
          dropPiece(cur.m);
          cur = null;
          ctx.over('La tour s’arrête à ' + score + ' étage' + (score > 1 ? 's' : ''), score >= 15);
          return;
        }

        if (delta !== 0) {                          // morceau qui dépasse
          var cutSize = Math.abs(delta);
          var sgn = delta > 0 ? 1 : -1;
          var geo = (a === 'x')
            ? new THREE.BoxGeometry(cutSize, BH, cur.d)
            : new THREE.BoxGeometry(cur.w, BH, cutSize);
          var cut = new THREE.Mesh(geo, cur.m.material);
          cut.position.copy(cur.m.position);
          cut.position[a] = pos + sgn * (overlap / 2);
          scene.add(cut);
          dropPiece(cut);
        }

        /* bloc posé : on le rogne */
        cur.m.geometry.dispose();
        cur.m.geometry = (a === 'x')
          ? new THREE.BoxGeometry(overlap, BH, cur.d)
          : new THREE.BoxGeometry(cur.w, BH, overlap);
        cur.m.position[a] = perfect ? pc : pc + delta / 2;

        prev = {
          x: cur.m.position.x,
          z: cur.m.position.z,
          w: (a === 'x') ? overlap : cur.w,
          d: (a === 'z') ? overlap : cur.d
        };

        score += perfect ? 2 : 1;
        ctx.setScore(score);
        if (perfect) ctx.flash('PARFAIT !', 700);

        spawnCur();
      }

      spawnCur();

      return {
        update: function (dt) {
          if (dead) return;

          if (input.hit('space') || input.hit('up')) {
            place();
            if (dead) return;
          }

          /* bloc en mouvement */
          if (cur) {
            var speed = Math.min(14, 6 + level * 0.25);
            var a = cur.axis;
            cur.m.position[a] += cur.dir * speed * dt;
            if (cur.m.position[a] > 9) { cur.m.position[a] = 9; cur.dir = -1; }
            if (cur.m.position[a] < -9) { cur.m.position[a] = -9; cur.dir = 1; }
          }

          /* morceaux qui tombent */
          for (var i = falling.length - 1; i >= 0; i--) {
            var f = falling[i];
            f.vy -= 25 * dt;
            f.m.position.y += f.vy * dt;
            f.m.rotation.z += f.rot * dt;
            if (f.m.position.y < -40) {
              scene.remove(f.m);
              f.m.geometry.dispose();
              falling.splice(i, 1);
            }
          }

          /* caméra qui monte avec la tour */
          camY += (level * BH - camY) * Math.min(1, 4 * dt);
          camera.position.set(11, camY + 11, 11);
          camera.lookAt(0, camY - 1, 0);
          scene.background.setHSL(hue % 1, 0.45, 0.75);

          ctx.setInfo('Étages : ' + (level - 1));
        }
      };
    }
  });
})();

/* =========================================================
   GAMEPLAY – lanceur (menu + boucle + HUD + overlays)
   ========================================================= */
(function () {
  'use strict';

  function $(s) { return document.querySelector(s); }

  var menu = $('#menu'), grid = $('#grid'), stage = $('#stage');
  var ov = $('#overlay'), ovTitle = $('#ov-title'), ovText = $('#ov-text'), ovBtns = $('#ov-btns');
  var hudName = $('#hud-name'), hudScore = $('#hud-score'), hudBest = $('#hud-best');
  var infoEl = $('#info'), flashEl = $('#flash');

  var renderer = null, scene = null, camera = null;
  var cur = null, def = null;
  var paused = true, ended = false, session = 0, score = 0, last = 0, lastInfo = '', failed = false;
  var flashTimer = 0;

  /* ---------- Records ---------- */
  function getBest(id) {
    try { return parseInt(localStorage.getItem('gameplay_best_' + id), 10) || 0; } catch (e) { return 0; }
  }
  function setBest(id, v) {
    try { localStorage.setItem('gameplay_best_' + id, String(v)); } catch (e) { /* ignore */ }
  }

  /* ---------- Menu ---------- */
  function buildMenu() {
    grid.innerHTML = '';
    GAMES.forEach(function (g) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.style.setProperty('--c1', g.color[0]);
      card.style.setProperty('--c2', g.color[1]);
      card.innerHTML =
        '<span class="emoji">' + g.emoji + '</span>' +
        '<h3>' + g.name + '</h3>' +
        '<p>' + g.desc + '</p>' +
        '<span class="best">Record : ' + getBest(g.id) + '</span>' +
        '<span class="play">Jouer</span>';
      card.addEventListener('click', function () { start(g); });
      grid.appendChild(card);
    });
  }

  function showMenu() {
    session++;
    clearScene();
    ov.classList.add('hidden');
    stage.classList.add('hidden');
    menu.classList.remove('hidden');
    buildMenu();
    window.scrollTo(0, 0);
  }

  /* ---------- Rendu ---------- */
  function initRenderer() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    stage.insertBefore(renderer.domElement, stage.firstChild);
    attachPointer(renderer.domElement);
  }

  function resize() {
    if (!renderer) return;
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (camera) {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    }
  }
  window.addEventListener('resize', resize);

  function clearScene() {
    if (scene) {
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(function (m) { m.dispose(); });
          else o.material.dispose();
        }
      });
    }
    scene = null;
    cur = null;
  }

  /* ---------- Contexte donné à chaque jeu ---------- */
  function makeCtx() {
    var my = session;
    return {
      scene: scene,
      camera: camera,
      renderer: renderer,
      input: Input,
      setScore: function (v) {
        if (my !== session || v === score) return;
        score = v;
        hudScore.textContent = v;
      },
      setInfo: function (html) {
        if (my !== session || html === lastInfo) return;
        lastInfo = html;
        infoEl.innerHTML = html;
      },
      flash: function (text, ms) {
        if (my !== session) return;
        flashEl.textContent = text;
        flashEl.classList.remove('show');
        void flashEl.offsetWidth;
        flashEl.classList.add('show');
        clearTimeout(flashTimer);
        flashTimer = setTimeout(function () { flashEl.classList.remove('show'); }, ms || 1200);
      },
      over: function (msg, win) {
        if (my !== session || ended) return;
        ended = true;
        var rec = getBest(def.id);
        var isNew = score > rec;
        if (isNew) setBest(def.id, score);
        hudBest.textContent = Math.max(rec, score);
        var theGame = def;
        setTimeout(function () {
          if (my !== session) return;
          showOverlay(
            (win ? '🏆 ' : '💥 ') + msg,
            'Score : ' + score + (isNew ? ' – NOUVEAU RECORD !' : ' · Record : ' + Math.max(rec, score)),
            [['↻ Rejouer', function () { start(theGame); }, true], ['☰ Menu', showMenu]]
          );
        }, 700);
      }
    };
  }

  /* ---------- Overlay ---------- */
  function showOverlay(title, text, buttons) {
    ovTitle.textContent = title;
    ovText.textContent = text || '';
    ovBtns.innerHTML = '';
    buttons.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b[0];
      if (b[2]) btn.className = 'main';
      btn.addEventListener('click', b[1]);
      ovBtns.appendChild(btn);
    });
    ov.classList.remove('hidden');
  }

  /* ---------- Démarrer / pause ---------- */
  function start(g) {
    session++;
    clearScene();
    def = g;
    score = 0;
    ended = false;
    paused = true;
    failed = false;
    lastInfo = '';

    menu.classList.add('hidden');
    stage.classList.remove('hidden');

    try {
      initRenderer();
    } catch (e) {
      alert("WebGL n'est pas disponible sur cet appareil / navigateur.");
      showMenu();
      return;
    }

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);
    resize();
    Input.clear();

    hudName.textContent = g.emoji + ' ' + g.name;
    hudScore.textContent = '0';
    hudBest.textContent = getBest(g.id);
    infoEl.innerHTML = '';
    flashEl.classList.remove('show');

    cur = g.create(makeCtx());
    renderer.render(scene, camera);

    showOverlay(g.emoji + ' ' + g.name, g.controls, [['▶ Jouer', resume, true], ['☰ Menu', showMenu]]);
  }

  function resume() {
    if (ended || !cur) return;
    ov.classList.add('hidden');
    paused = false;
    last = performance.now();
    Input.clear();
  }

  function pause() {
    if (ended || paused || !cur) return;
    paused = true;
    showOverlay('⏸ Pause', def.controls, [
      ['▶ Reprendre', resume, true],
      ['↻ Recommencer', function () { start(def); }],
      ['☰ Menu', showMenu]
    ]);
  }

  /* ---------- Clavier ---------- */
  var BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  window.addEventListener('keydown', function (e) {
    if (stage.classList.contains('hidden')) return;
    if (BLOCK.indexOf(e.code) !== -1) e.preventDefault();
    var ae = document.activeElement;
    if (ae && ae !== document.body && ae.blur) ae.blur();

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (e.repeat) return;
      if (ended) return;
      if (paused) { if (cur) resume(); } else pause();
      return;
    }
    if (e.code === 'KeyR') { if (def && !e.repeat) start(def); return; }
    if (e.code === 'Enter') { if (paused && !ended && cur) resume(); return; }
    if (!paused && !ended) Input.press(e.code);
  });

  window.addEventListener('keyup', function (e) { Input.release(e.code); });
  window.addEventListener('blur', function () { Input.clear(); pause(); });

  /* ---------- Tactile : toucher = ESPACE, glisser = flèches ---------- */
  function attachPointer(el) {
    var sx = 0, sy = 0;
    el.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
    el.addEventListener('pointerup', function (e) {
      if (paused || ended) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 25) Input.tap('Space', 160);
      else if (Math.abs(dx) > Math.abs(dy)) Input.tap(dx > 0 ? 'ArrowRight' : 'ArrowLeft', 110);
      else Input.tap(dy > 0 ? 'ArrowDown' : 'ArrowUp', 110);
    });
  }

  /* ---------- Boutons HUD ---------- */
  $('#btn-menu').addEventListener('click', showMenu);
  $('#btn-pause').addEventListener('click', function () { if (paused) { if (cur && !ended) resume(); } else pause(); });
  $('#btn-restart').addEventListener('click', function () { if (def) start(def); });

  /* ---------- Boucle ---------- */
  function loop(t) {
    requestAnimationFrame(loop);
    if (!renderer || !cur || !scene || stage.classList.contains('hidden')) { last = t; return; }
    var dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    if (!paused && !ended && !failed) {
      try {
        cur.update(dt);
      } catch (err) {
        failed = true;
        console.error('Erreur dans le jeu :', err);
        showOverlay('Oups', "Une erreur est survenue dans ce jeu. Retourne au menu et relance-le.", [['☰ Menu', showMenu, true]]);
      }
    }
    renderer.render(scene, camera);
    Input.endFrame();
  }

  buildMenu();
  requestAnimationFrame(loop);
})();
