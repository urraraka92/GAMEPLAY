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
