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
