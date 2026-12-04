// world.js — the mesh builders: the ship ULAR-1, the astronaut, the six-wheeled rover,
// terrain heightfields, gradient sky domes, the starfield, and one small builder for
// every kind of surface feature the planet catalogue names. Everything is procedural
// geometry with flat-shaded materials; the game ships no model or texture files.
'use strict';

window.SG = window.SG || {};

SG.world = (function () {
  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.85, metalness: 0.05, flatShading: true }, opts || {}));
  }
  function box(w, h, d, color, opts) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  }
  function cone(r, h, seg, color, opts) {
    return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color, opts));
  }
  function ball(r, color, opts) {
    return new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat(color, opts));
  }

  // ---- the ship: a hull, a glass nose, two engine pods with glow, landing legs and a
  // side hatch that opens for the disembark animation. The group faces +Z.
  function buildShip() {
    const ship = new THREE.Group();
    const hull = box(3.4, 2.0, 7.2, 0xd8dde3, { roughness: 0.45, metalness: 0.35 });
    hull.position.y = 1.9;
    ship.add(hull);
    const stripe = box(3.5, 0.5, 7.3, 0xe8622c, { roughness: 0.5 });
    stripe.position.y = 1.45;
    ship.add(stripe);
    const nose = ball(1.55, 0x9fd8ef, { roughness: 0.12, metalness: 0.1 });
    nose.scale.set(1.05, 0.72, 1.5);
    nose.position.set(0, 2.15, 3.9);
    ship.add(nose);
    const tail = cone(1.5, 2.2, 4, 0x8b95a1, { roughness: 0.5, metalness: 0.3 });
    tail.rotation.x = -Math.PI / 2;
    tail.rotation.y = Math.PI / 4;
    tail.position.set(0, 2.0, -4.4);
    ship.add(tail);
    const glows = [];
    [-1.95, 1.95].forEach(function (x) {
      const pod = box(1.1, 1.1, 3.4, 0xb9c1ca, { roughness: 0.4, metalness: 0.4 });
      pod.position.set(x, 1.7, -1.2);
      ship.add(pod);
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 16),
        new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.9 })
      );
      glow.position.set(x, 1.7, -2.95);
      glow.rotation.y = Math.PI;
      ship.add(glow);
      glows.push(glow);
      const fin = box(0.18, 1.7, 1.6, 0xe8622c, {});
      fin.position.set(x, 3.3, -2.6);
      ship.add(fin);
    });
    const legs = [];
    [[-1.6, 2.2], [1.6, 2.2], [-1.6, -2.2], [1.6, -2.2]].forEach(function (p) {
      const leg = box(0.28, 1.6, 0.28, 0x6a737d, { metalness: 0.5, roughness: 0.4 });
      leg.position.set(p[0], 0.8, p[1]);
      ship.add(leg);
      const foot = box(1.0, 0.18, 1.0, 0x565e66, { metalness: 0.4 });
      foot.position.set(p[0], 0.09, p[1]);
      ship.add(foot);
      legs.push(leg);
    });
    // Hatch: a door panel on the right flank plus a lamp-lit ramp that folds down.
    const hatch = new THREE.Group();
    hatch.position.set(1.72, 2.0, 1.2);
    const door = box(0.12, 1.7, 1.5, 0xc3cad2, { roughness: 0.4, metalness: 0.3 });
    door.position.y = 0.2;
    hatch.add(door);
    const cabinLight = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.4),
      new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0 })
    );
    cabinLight.position.x = -0.08;
    cabinLight.rotation.y = -Math.PI / 2;
    hatch.add(cabinLight);
    const ramp = box(0.1, 2.6, 1.3, 0x9aa3ad, { roughness: 0.55, metalness: 0.3 });
    ramp.position.set(0.7, -1.15, 0);
    ramp.rotation.z = 0.0;
    ramp.visible = false;
    hatch.add(ramp);
    ship.add(hatch);
    ship.userData = { glows: glows, hatch: hatch, door: door, ramp: ramp, cabinLight: cabinLight, legs: legs };
    return ship;
  }

  // ---- the astronaut: white suit, gold visor, backpack with two tanks, jointed limbs
  // the surface controller swings while walking.
  function buildAstronaut() {
    const a = new THREE.Group();
    const suit = 0xf2f4f6, trim = 0xe8622c;
    const torso = box(0.78, 1.0, 0.46, suit, { roughness: 0.6 });
    torso.position.y = 1.28;
    a.add(torso);
    const chest = box(0.5, 0.34, 0.08, 0x39424e, {});
    chest.position.set(0, 1.38, 0.27);
    a.add(chest);
    const pack = box(0.6, 0.85, 0.3, 0xb9c1ca, { roughness: 0.5, metalness: 0.3 });
    pack.position.set(0, 1.35, -0.38);
    a.add(pack);
    [-0.16, 0.16].forEach(function (x) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 10), mat(0xd8dde3, { metalness: 0.5, roughness: 0.3 }));
      tank.position.set(x, 1.45, -0.56);
      a.add(tank);
    });
    const helmet = ball(0.34, suit, { roughness: 0.35 });
    helmet.position.y = 2.08;
    a.add(helmet);
    const visor = ball(0.28, 0xd9a441, { roughness: 0.15, metalness: 0.65 });
    visor.scale.set(0.92, 0.82, 0.62);
    visor.position.set(0, 2.08, 0.13);
    a.add(visor);
    const limbs = { arms: [], legs: [] };
    [-1, 1].forEach(function (s) {
      const arm = new THREE.Group();
      arm.position.set(0.48 * s, 1.72, 0);
      const armMesh = box(0.2, 0.78, 0.2, suit, { roughness: 0.6 });
      armMesh.position.y = -0.36;
      arm.add(armMesh);
      const glove = ball(0.13, trim, {});
      glove.position.y = -0.78;
      arm.add(glove);
      a.add(arm);
      limbs.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(0.21 * s, 0.82, 0);
      const legMesh = box(0.24, 0.8, 0.24, suit, { roughness: 0.6 });
      legMesh.position.y = -0.4;
      leg.add(legMesh);
      const boot = box(0.26, 0.14, 0.4, 0x39424e, {});
      boot.position.set(0, -0.8, 0.06);
      leg.add(boot);
      a.add(leg);
      limbs.legs.push(leg);
    });
    a.userData = limbs;
    return a;
  }

  // ---- the rover: a six-wheeled surface vehicle on the pattern of febri's reference
  // photo — a flat deck, a mast camera, and wheels on rocker arms.
  function buildRover() {
    const r = new THREE.Group();
    const deck = box(2.2, 0.5, 3.4, 0xc8ced4, { roughness: 0.5, metalness: 0.3 });
    deck.position.y = 1.05;
    r.add(deck);
    const cab = box(1.7, 0.7, 1.5, 0x9fd8ef, { roughness: 0.15 });
    cab.position.set(0, 1.6, 0.7);
    r.add(cab);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8), mat(0x6a737d, { metalness: 0.5 }));
    mast.position.set(0.7, 2.1, -1.2);
    r.add(mast);
    const camHead = box(0.42, 0.24, 0.24, 0x39424e, {});
    camHead.position.set(0.7, 2.7, -1.2);
    r.add(camHead);
    const dish = cone(0.5, 0.3, 12, 0xe8ecf0, { roughness: 0.4 });
    dish.position.set(-0.7, 1.55, -1.3);
    dish.rotation.x = -0.7;
    r.add(dish);
    const wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 14);
    [-1, 1].forEach(function (s) {
      [-1.25, 0, 1.25].forEach(function (z, i) {
        const arm = box(0.16, 0.16, 0.9, 0x8b95a1, { metalness: 0.4 });
        arm.position.set(1.05 * s, 0.95 - (i === 1 ? 0.12 : 0), z * 0.8);
        arm.rotation.y = s * 0.35;
        r.add(arm);
        const w = new THREE.Mesh(wheelGeo, mat(0x2c3138, { roughness: 0.9 }));
        w.rotation.z = Math.PI / 2;
        w.position.set(1.35 * s, 0.52, z);
        r.add(w);
        wheels.push({ mesh: w, front: z > 1 });
      });
    });
    r.userData = { wheels: wheels };
    return r;
  }

  // A soft round sprite for every point cloud in the game (stars, weather, dust):
  // without it THREE.Points draws hard squares, which read as confetti up close.
  let dotTex = null;
  function dotTexture() {
    if (dotTex) return dotTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    dotTex = new THREE.CanvasTexture(c);
    return dotTex;
  }

  // ---- a starfield shell for the space scene and for planet skies.
  function buildStars(count, radius, size) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const rng = SG.makeRng(987123);
    for (let i = 0; i < count; i++) {
      const u = rng() * 2 - 1, th = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = Math.cos(th) * s * radius;
      pos[i * 3 + 1] = u * radius;
      pos[i * 3 + 2] = Math.sin(th) * s * radius;
      const warm = rng();
      const c = warm > 0.8 ? [1, 0.85, 0.65] : warm > 0.5 ? [1, 1, 1] : [0.75, 0.85, 1];
      const b = 0.55 + rng() * 0.45;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: size, vertexColors: true, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.95, map: dotTexture(), depthWrite: false });
    return new THREE.Points(geo, m);
  }

  // ---- a sky dome painted as a canvas gradient: zenith, mid and horizon colours from
  // the planet record, with a soft sun glow baked toward one side.
  function buildSkyDome(surface, sunDir) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    const hex = function (n) { return '#' + n.toString(16).padStart(6, '0'); };
    grad.addColorStop(0, hex(surface.skyTop));
    grad.addColorStop(0.55, hex(surface.skyMid));
    grad.addColorStop(0.78, hex(surface.skyLow));
    grad.addColorStop(1, hex(surface.skyLow));
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);
    const sunX = ((Math.atan2(sunDir.x, sunDir.z) / (Math.PI * 2)) + 0.5) * 1024;
    const glow = g.createRadialGradient(sunX, 330, 10, sunX, 330, 260);
    glow.addColorStop(0, 'rgba(255,244,214,0.85)');
    glow.addColorStop(0.25, 'rgba(255,230,180,0.28)');
    glow.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 1024, 512);
    const tex = new THREE.CanvasTexture(c);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(880, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
    return dome;
  }

  // ---- terrain: a radial island heightfield, high at the rim (a mountain ring), gentle
  // in the playable middle, exactly flat inside the landing clearing.
  function terrainHeight(x, z, seed) {
    const d = Math.sqrt(x * x + z * z);
    let h = Math.sin(x * 0.021 + seed) * Math.cos(z * 0.017 + seed * 2.0) * 3.2
          + Math.sin(x * 0.055 + seed * 3.0) * Math.cos(z * 0.047) * 1.1;
    const rim = THREE.MathUtils.smoothstep(d, 250, 345);
    h += rim * (16 + Math.sin(Math.atan2(z, x) * 5 + seed) * 6);
    const flat = 1 - THREE.MathUtils.smoothstep(d, 10, 42);
    return h * (1 - flat);
  }
  function buildTerrain(surface, seed) {
    const geo = new THREE.PlaneGeometry(720, 720, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(surface.ground), cB = new THREE.Color(surface.ground2);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = terrainHeight(x, z, seed);
      pos.setY(i, h);
      const mixv = THREE.MathUtils.clamp(0.5 + h * 0.06 + Math.sin(x * 0.3 + z * 0.23) * 0.12, 0, 1);
      tmp.copy(cA).lerp(cB, mixv);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true }));
    return m;
  }

  // ---- surface features: one builder per feature name in the catalogue.
  function buildFeature(kind, surface, rng) {
    const g = new THREE.Group();
    const rock = surface.rock, accent = surface.accent;
    const R = function (a, b) { return a + rng() * (b - a); };
    if (kind === 'coral') {
      for (let i = 0; i < 5; i++) {
        const c = cone(0.3, R(1.2, 2.6), 6, i % 2 ? 0xff8c69 : 0xffb37a, { roughness: 0.7 });
        c.position.set(R(-1.4, 1.4), 0.6, R(-1.4, 1.4));
        c.rotation.z = R(-0.4, 0.4);
        g.add(c);
      }
    } else if (kind === 'shell') {
      const s = ball(R(0.9, 1.5), 0xf2e3c9, { roughness: 0.5 });
      s.scale.y = 0.55;
      g.add(s);
      const pearl = ball(0.3, 0xffffff, { roughness: 0.1, metalness: 0.2 });
      pearl.position.set(0.5, 0.45, 0.3);
      g.add(pearl);
    } else if (kind === 'arch-rock' || kind === 'ice-arch') {
      const col = kind === 'ice-arch' ? 0xbfe0f2 : rock;
      [-1.6, 1.6].forEach(function (x) {
        const p = box(0.9, R(3.4, 4.6), 0.9, col, {});
        p.position.set(x, 1.8, 0);
        p.rotation.z = x > 0 ? -0.16 : 0.16;
        g.add(p);
      });
      const top = box(4.6, 0.9, 1.0, col, {});
      top.position.y = 4.1;
      g.add(top);
    } else if (kind === 'bones') {
      for (let i = 0; i < 5; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(2.6 - i * 0.28, 0.16, 6, 14, Math.PI), mat(0xe8dcc3, { roughness: 0.8 }));
        rib.position.set(i * 0.9 - 1.8, 0, 0);
        rib.rotation.z = 0.1;
        g.add(rib);
      }
    } else if (kind === 'dry-bush') {
      for (let i = 0; i < 6; i++) {
        const b = cone(0.5, R(0.7, 1.3), 5, 0x8a6a35, { roughness: 1 });
        b.position.set(R(-1.2, 1.2), 0.35, R(-1.2, 1.2));
        g.add(b);
      }
    } else if (kind === 'ice-shards' || kind === 'shard-field' || kind === 'crystal') {
      const col = kind === 'crystal' ? accent : 0xcfeaff;
      for (let i = 0; i < 6; i++) {
        const s = cone(R(0.25, 0.5), R(1.4, 3.4), 5, col, { roughness: 0.25, metalness: 0.1 });
        s.position.set(R(-1.8, 1.8), 0.8, R(-1.8, 1.8));
        s.rotation.z = R(-0.22, 0.22);
        g.add(s);
      }
    } else if (kind === 'geyser') {
      const base = cone(1.3, 1.1, 8, 0xe6f2f8, {});
      base.position.y = 0.5;
      g.add(base);
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 4.4, 8),
        new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.5 }));
      jet.position.y = 3.0;
      g.add(jet);
      g.userData.jet = jet;
    } else if (kind === 'basalt') {
      for (let i = 0; i < 5; i++) {
        const h = R(1.6, 4.2);
        const col6 = new THREE.Mesh(new THREE.CylinderGeometry(R(0.4, 0.7), R(0.5, 0.8), h, 6), mat(0x241611, { roughness: 0.95 }));
        col6.position.set(R(-1.6, 1.6), h / 2, R(-1.6, 1.6));
        g.add(col6);
      }
    } else if (kind === 'cone') {
      const c = cone(R(1.8, 2.8), R(1.6, 2.6), 9, 0x332016, {});
      c.position.y = 0.9;
      g.add(c);
      const tip = ball(0.4, 0xff7a26, { emissive: 0xff5a00, emissiveIntensity: 0.9 });
      tip.position.y = 2.1;
      g.add(tip);
    } else if (kind === 'magma-pool') {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(R(1.8, 2.6), 18),
        new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.06;
      g.add(pool);
      for (let i = 0; i < 4; i++) {
        const crust = box(R(0.7, 1.3), 0.14, R(0.7, 1.3), 0x1c100b, {});
        crust.position.set(R(-1.4, 1.4), 0.1, R(-1.4, 1.4));
        crust.rotation.y = rng() * 3;
        g.add(crust);
      }
    } else if (kind === 'float-crystal' || kind === 'lantern') {
      const isLantern = kind === 'lantern';
      const body = isLantern ? ball(0.55, 0xffd9a0, { emissive: 0xff9d3c, emissiveIntensity: 0.8 })
                             : cone(0.5, 1.8, 5, accent, { roughness: 0.2 });
      body.position.y = R(2.2, 3.6);
      g.add(body);
      g.userData.floats = body;
    } else if (kind === 'pine') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 7), mat(0x4a3626, {}));
      trunk.position.y = 0.6;
      g.add(trunk);
      for (let i = 0; i < 3; i++) {
        const layer = cone(1.5 - i * 0.36, 1.7, 8, i % 2 ? 0x5d3a3a : 0x6e4438, { roughness: 1 });
        layer.position.y = 1.5 + i * 0.95;
        g.add(layer);
      }
    } else if (kind === 'fern') {
      for (let i = 0; i < 7; i++) {
        const leaf = cone(0.16, R(1.0, 1.7), 4, 0x7a9a4a, { roughness: 1 });
        const a = (i / 7) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5);
        leaf.rotation.set(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6);
        g.add(leaf);
      }
    } else if (kind === 'mushroom-ring') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.6, 7), mat(0xe8e0cc, {}));
        stem.position.set(Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.7);
        g.add(stem);
        const capM = ball(0.3, 0xff8c69, { emissive: 0xff6a3c, emissiveIntensity: 0.35 });
        capM.scale.y = 0.55;
        capM.position.set(Math.cos(a) * 1.7, 0.65, Math.sin(a) * 1.7);
        g.add(capM);
      }
    } else if (kind === 'rune-ring') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const stone = box(0.55, R(1.3, 2.1), 0.4, rock, {});
        stone.position.set(Math.cos(a) * 2.6, 0.8, Math.sin(a) * 2.6);
        stone.rotation.y = -a;
        g.add(stone);
        const glyph = box(0.3, 0.3, 0.06, accent, { emissive: accent, emissiveIntensity: 0.7 });
        glyph.position.set(Math.cos(a) * 2.35, 1.2, Math.sin(a) * 2.35);
        glyph.rotation.y = -a + Math.PI / 2;
        g.add(glyph);
      }
    } else if (kind === 'crystal-bridge') {
      const deckB = box(6.4, 0.35, 1.4, accent, { roughness: 0.2, metalness: 0.1 });
      deckB.position.y = 1.6;
      deckB.rotation.z = 0.06;
      g.add(deckB);
      [-2.8, 2.8].forEach(function (x) {
        const post = cone(0.4, 1.7, 5, accent, { roughness: 0.2 });
        post.position.set(x, 0.8, 0);
        g.add(post);
      });
    } else {
      const b = ball(R(0.7, 1.4), rock, {});
      b.scale.y = 0.7;
      g.add(b);
    }
    return g;
  }

  // ---- a collectible marker: a spinning, glowing icon whose shape says what it is.
  function buildLoot(kind, artifactName) {
    const g = new THREE.Group();
    const def = SG.LOOT[kind];
    let core;
    if (kind === 'mineral') {
      core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), mat(def.color, { emissive: def.color, emissiveIntensity: 0.45, roughness: 0.3 }));
    } else if (kind === 'fuelcell') {
      core = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 10), mat(def.color, { emissive: def.color, emissiveIntensity: 0.4, roughness: 0.35 }));
    } else {
      core = ball(0.5, def.color, { emissive: def.color, emissiveIntensity: 0.6, roughness: 0.2 });
      const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 8, 22), mat(0xffffff, { emissive: 0xff8ce8, emissiveIntensity: 0.5 }));
      ringM.rotation.x = Math.PI / 2.4;
      g.add(ringM);
      g.userData.ring = ringM;
    }
    core.position.y = 1.0;
    g.add(core);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 3.2, 8),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.35 }));
    beam.position.y = 1.6;
    g.add(beam);
    g.userData.core = core;
    g.userData.kind = kind;
    g.userData.label = kind === 'artifact' ? artifactName : def.label;
    return g;
  }

  return {
    mat: mat, box: box, cone: cone, ball: ball, dotTexture: dotTexture,
    buildShip: buildShip, buildAstronaut: buildAstronaut, buildRover: buildRover,
    buildStars: buildStars, buildSkyDome: buildSkyDome,
    terrainHeight: terrainHeight, buildTerrain: buildTerrain,
    buildFeature: buildFeature, buildLoot: buildLoot
  };
})();
