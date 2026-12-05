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
  // the surface controller swings while walking. An accent colour re-trims the suit so
  // every NPC reads as their own person; the player keeps the expedition orange.
  function buildAstronaut(accent) {
    const a = new THREE.Group();
    const suit = 0xf2f4f6, trim = accent || 0xe8622c;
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

  // ---- a floating name label: the NPC's name and role on a soft dark pill, drawn to a
  // canvas so it stays crisp, and parented above the figure's helmet.
  function buildLabel(name, role, css) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(4,10,20,0.62)';
    g.beginPath();
    g.roundRect(56, 14, 400, 100, 26);
    g.fill();
    g.strokeStyle = css || 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(56, 14, 400, 100, 26);
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = '700 44px system-ui, sans-serif';
    g.fillText(name, 256, 62);
    g.font = '400 30px system-ui, sans-serif';
    g.fillStyle = 'rgba(210,230,245,0.92)';
    g.fillText(role, 256, 100);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(3.4, 0.85, 1);
    return sp;
  }

  // ---- Stasiun Nusantara, the expedition's home station, built on the pattern of
  // febri's ISS reference photo: a long truss spine, two great blue solar wings that
  // sway slowly, and a cluster of cylindrical modules amidships with a docking ring
  // facing the approach lane. It orbits above a giant blue world (added by space.js).
  function buildStation() {
    const st = new THREE.Group();
    const white = { roughness: 0.42, metalness: 0.3 };
    // Truss spine.
    const truss = box(150, 1.6, 1.6, 0xb9c1ca, { roughness: 0.5, metalness: 0.5 });
    st.add(truss);
    for (let x = -70; x <= 70; x += 10) {
      const rib = box(0.5, 2.6, 2.6, 0x8b95a1, { metalness: 0.5, roughness: 0.45 });
      rib.position.x = x;
      st.add(rib);
    }
    // Solar wings: four blue panels per end on a shared frame, swaying as one.
    const wings = [];
    [-1, 1].forEach(function (s) {
      const wing = new THREE.Group();
      wing.position.x = 62 * s;
      for (let i = 0; i < 4; i++) {
        const panel = box(13, 0.3, 26, 0x2b50c8, { roughness: 0.3, metalness: 0.25 });
        panel.position.x = (i - 1.5) * 13.5 * s;
        wing.add(panel);
        const frame = box(13.4, 0.18, 26.4, 0xd8dde3, { roughness: 0.4, metalness: 0.4 });
        frame.position.copy(panel.position);
        frame.position.y = -0.22;
        wing.add(frame);
      }
      st.add(wing);
      wings.push(wing);
    });
    // The module cluster amidships: node, lab, cupola, tank and the docking ring.
    const node = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 13, 18), mat(0xe8ecf0, white));
    node.rotation.z = Math.PI / 2;
    st.add(node);
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 11, 18), mat(0xd8dde3, white));
    lab.position.set(0, -6.4, 0);
    st.add(lab);
    const cupola = ball(2.6, 0x9fd8ef, { roughness: 0.12, metalness: 0.1 });
    cupola.scale.set(1, 0.72, 1);
    cupola.position.set(0, -12.4, 0);
    st.add(cupola);
    const tank = ball(3.1, 0xd9a441, { roughness: 0.35, metalness: 0.55 });
    tank.position.set(-9, 3.4, -3);
    st.add(tank);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 15, 8), mat(0xb9c1ca, { metalness: 0.5, roughness: 0.4 }));
    mast.position.set(6, 8, 0);
    st.add(mast);
    const dish = cone(2.6, 1.4, 14, 0xe8ecf0, { roughness: 0.4 });
    dish.position.set(6, 16, 0);
    dish.rotation.x = Math.PI;
    st.add(dish);
    // White radiator panels behind the cluster.
    [-1, 1].forEach(function (s) {
      const rad = box(10, 14, 0.3, 0xf2f4f6, { roughness: 0.55 });
      rad.position.set(13 * s, 2, -7);
      rad.rotation.y = 0.5 * s;
      st.add(rad);
    });
    // The docking ring hangs below the node on the approach lane (+Z face).
    const dock = new THREE.Group();
    dock.position.set(0, -3.4, 9.5);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.55, 10, 22), mat(0xe8622c, { roughness: 0.45, metalness: 0.3 }));
    dock.add(collar);
    const dockLight = ball(0.42, 0x6ef2a8, { emissive: 0x2bd97a, emissiveIntensity: 1.4 });
    dockLight.position.set(0, 3.6, 0);
    dock.add(dockLight);
    st.add(dock);
    // Navigation lights: red to port, green to starboard, white strobes at the tips.
    const navs = [];
    function nav(x, color) {
      const n = ball(0.5, color, { emissive: color, emissiveIntensity: 1.6 });
      n.position.set(x, 1.8, 0);
      st.add(n);
      navs.push(n);
      return n;
    }
    nav(-76, 0xff4444); nav(76, 0x44ff88); nav(0, 0xffffff);
    st.userData = { wings: wings, dock: dock, dockLight: dockLight, navs: navs };
    // The station's name board: a wide glowing sign above the truss, readable
    // from the docking lane.
    (function nameBoard() {
      const c = document.createElement('canvas');
      c.width = 2048; c.height = 256;
      const g = c.getContext('2d');
      g.textAlign = 'center';
      g.font = '800 142px system-ui, sans-serif';
      g.shadowColor = 'rgba(255,190,80,0.95)';
      g.shadowBlur = 38;
      g.fillStyle = '#ffedbe';
      g.fillText('NUSANTARA STATION', 1024, 168);
      g.shadowBlur = 12;
      g.fillText('NUSANTARA STATION', 1024, 168);
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      sp.scale.set(118, 14.75, 1);
      sp.position.set(0, 20, 0);
      st.add(sp);
    })();
    return st;
  }

  // ---- the tools and work props of the NPC crews, one per activity. Tools ride in an
  // astronaut's hand group; props stand on the ground where the work happens.
  function buildNpcTool(act) {
    const g = new THREE.Group();
    if (act === 'mine') {
      const handle = box(0.09, 1.05, 0.09, 0x8a6a35, {});
      g.add(handle);
      const head = box(0.72, 0.12, 0.12, 0xb9c1ca, { metalness: 0.6, roughness: 0.35 });
      head.position.y = 0.5;
      g.add(head);
    } else if (act === 'scan') {
      const bodyT = box(0.34, 0.5, 0.12, 0x39424e, {});
      g.add(bodyT);
      const scr = box(0.26, 0.34, 0.03, 0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 0.8 });
      scr.position.z = 0.08;
      g.add(scr);
    } else if (act === 'sample') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 10),
        mat(0xbfe8ff, { roughness: 0.15, metalness: 0.1 }));
      g.add(tube);
      const cap = ball(0.12, 0xe8622c, {});
      cap.position.y = 0.34;
      g.add(cap);
    } else if (act === 'repair') {
      const wrench = box(0.1, 0.55, 0.1, 0xd9a441, { metalness: 0.6, roughness: 0.3 });
      g.add(wrench);
      const tip = ball(0.11, 0xd9a441, { metalness: 0.6, roughness: 0.3 });
      tip.position.y = 0.32;
      g.add(tip);
    } else if (act === 'garden') {
      const bottle = box(0.2, 0.42, 0.2, 0x4ade80, { roughness: 0.4 });
      g.add(bottle);
      const nozzle = cone(0.09, 0.22, 8, 0x39424e, {});
      nozzle.position.y = 0.32;
      g.add(nozzle);
    } else { // observe / patrol: a small beacon light in hand
      const lamp = ball(0.14, 0xfff3b0, { emissive: 0xffedb5, emissiveIntensity: 1.2 });
      g.add(lamp);
    }
    return g;
  }
  function buildNpcProp(act, accent) {
    const g = new THREE.Group();
    if (act === 'scan') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = box(0.09, 1.5, 0.09, 0x6a737d, { metalness: 0.5 });
        leg.position.set(Math.cos(a) * 0.45, 0.7, Math.sin(a) * 0.45);
        leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
        g.add(leg);
      }
      const head = box(0.5, 0.3, 0.5, 0x39424e, {});
      head.position.y = 1.55;
      g.add(head);
      const eye = ball(0.11, 0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1.1 });
      eye.position.set(0, 1.55, 0.3);
      g.add(eye);
      g.userData.head = head; g.userData.eye = eye;
    } else if (act === 'repair') {
      const unit = box(1.3, 1.7, 0.9, 0x8b95a1, { roughness: 0.5, metalness: 0.4 });
      unit.position.y = 0.85;
      g.add(unit);
      const warn = ball(0.13, 0xff5544, { emissive: 0xff2211, emissiveIntensity: 1.2 });
      warn.position.set(0, 1.95, 0);
      g.add(warn);
      g.userData.warn = warn;
      const drone = new THREE.Group();
      const db = box(0.42, 0.16, 0.42, 0x39424e, {});
      drone.add(db);
      const deye = ball(0.09, accent || 0x6ef2a8, { emissive: accent || 0x6ef2a8, emissiveIntensity: 1.0 });
      deye.position.set(0, 0, 0.24);
      drone.add(deye);
      drone.position.set(1.3, 2.6, 0.4);
      g.add(drone);
      g.userData.drone = drone;
    } else if (act === 'observe') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.5, 10), mat(0xd8dde3, { metalness: 0.4, roughness: 0.3 }));
      tube.position.set(0, 1.35, 0);
      tube.rotation.x = 0.7;
      g.add(tube);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const leg = box(0.08, 1.3, 0.08, 0x6a737d, { metalness: 0.5 });
        leg.position.set(Math.cos(a) * 0.4, 0.6, Math.sin(a) * 0.4);
        leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
        g.add(leg);
      }
    } else if (act === 'garden') {
      for (let i = 0; i < 3; i++) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 10), mat(0x8a5a3a, { roughness: 0.9 }));
        pot.position.set((i - 1) * 0.85, 0.25, (i % 2) * 0.4);
        g.add(pot);
        const plant = cone(0.3, 0.85, 6, 0x5da244, { roughness: 1 });
        plant.position.set(pot.position.x, 0.85, pot.position.z);
        g.add(plant);
      }
    } else if (act === 'patrol') {
      [-1, 1].forEach(function (s) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.6, 8), mat(0x6a737d, { metalness: 0.5 }));
        post.position.set(7 * s, 0.8, 0);
        g.add(post);
        const lamp = ball(0.16, accent || 0xfff3b0, { emissive: accent || 0xfff3b0, emissiveIntensity: 1.1 });
        lamp.position.set(7 * s, 1.75, 0);
        g.add(lamp);
      });
    } else if (act === 'mine' || act === 'sample') {
      for (let i = 0; i < 3; i++) {
        const r = ball(0.3 + i * 0.12, 0x8b8378, {});
        r.scale.y = 0.7;
        r.position.set((i - 1) * 0.75, 0.2, 0.5 - (i % 2) * 0.5);
        g.add(r);
      }
    }
    return g;
  }

  return {
    mat: mat, box: box, cone: cone, ball: ball, dotTexture: dotTexture,
    buildShip: buildShip, buildAstronaut: buildAstronaut, buildRover: buildRover,
    buildStars: buildStars, buildSkyDome: buildSkyDome,
    terrainHeight: terrainHeight, buildTerrain: buildTerrain,
    buildFeature: buildFeature, buildLoot: buildLoot,
    buildLabel: buildLabel, buildStation: buildStation,
    buildNpcTool: buildNpcTool, buildNpcProp: buildNpcProp
  };
})();
