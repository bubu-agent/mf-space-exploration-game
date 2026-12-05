// surface.js — everything that happens after the ship touches down: the landing and
// disembark sequences, walking and driving on the terrain, weather, footprints and
// tyre tracks, and the collectibles a landing party gathers. One planet's surface is
// built at a time from its catalogue record and thrown away when the ship leaves.
'use strict';

window.SG = window.SG || {};

SG.surface = (function () {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2400);
  let planet = null;
  let group = null;          // everything belonging to the current planet
  let ship = null;
  let astronaut = null;
  let rover = null;
  let loots = [];
  let npcs = [];             // the planet's resident astronaut crew
  let particles = null;      // weather points
  let dust = null;           // landing dust points
  let phase = 'idle';        // landing | disembark | explore | embark | takeoff
  let phaseT = 0;
  let onReady = null;
  let onGone = null;
  let mode = 'foot';         // foot | rover
  let camYaw = 2.6, camPitch = 0.32;
  let walkCycle = 0;
  let o2refill = false;
  let bobList = [];
  let sporeField = null;
  let shake = 0;
  let elapsed = 0;
  const prints = [];         // footprints and tyre tracks, fading
  let printTimer = 0;
  const V = new THREE.Vector3();

  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x33402a, 0.95);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -58;
  sunLight.shadow.camera.right = 58;
  sunLight.shadow.camera.top = 58;
  sunLight.shadow.camera.bottom = -58;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 240;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);
  scene.add(new THREE.AmbientLight(0xffffff, 0.2));

  function groundY(x, z) { return SG.world.terrainHeight(x, z, planetIndex() + 3); }
  function planetIndex() { return SG.PLANETS.indexOf(planet); }

  function disposeGroup() {
    if (!group) return;
    group.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    scene.remove(group);
    group = null;
    loots = []; bobList = []; npcs = []; prints.length = 0; sporeField = null;
  }

  // Build a planet's surface: terrain, sky, light, scatter, landmarks, the parked ship
  // and rover, weather, and the loot the catalogue promises.
  function load(p) {
    disposeGroup();
    planet = p;
    const idx = planetIndex();
    const s = p.surface;
    const rng = SG.makeRng(1000 + idx * 77);
    group = new THREE.Group();
    scene.add(group);
    SG.world.applyHD(group);
    scene.fog = new THREE.Fog(s.fog, 210, 900);
    hemi.color.set(s.skyMid); hemi.groundColor.set(s.ground);
    sunLight.color.set(s.sun);
    sunLight.intensity = 1.25 * s.sunPower;
    sunLight.position.set(180, 260, 120);

    group.add(SG.world.buildTerrain(s, idx + 3));
    const dome = SG.world.buildSkyDome(s, new THREE.Vector3(0.45, 0.4, 0.3));
    group.add(dome);
    const stars = SG.world.buildStars(700, 1500, 1.3);
    stars.position.y = 200;
    group.add(stars);
    if (s.water) {
      const sea = new THREE.Mesh(new THREE.CircleGeometry(360, 40),
        new THREE.MeshStandardMaterial({ color: s.ground2, transparent: true, opacity: 0.55, roughness: 0.25, metalness: 0.1 }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0.35;
      group.add(sea);
    }

    // Scatter placement: ring-weighted so the middle distance is full and the far rim
    // still has silhouettes; nothing lands inside the landing clearing.
    function scatterPos(minR, maxR) {
      const a = rng() * Math.PI * 2;
      const d = minR + Math.pow(rng(), 0.7) * (maxR - minR);
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, d: d };
    }
    // Landmark features, three kinds per planet from its record. The first ten
    // always land in a near ring around the clearing, so the view from the
    // rocket is full of this world's shapes, never an empty field.
    for (let i = 0; i < 88; i++) {
      const kind = s.features[i % s.features.length];
      const f = SG.world.buildFeature(kind, s, rng);
      const pos = i < 10 ? scatterPos(17, 52) : scatterPos(28, 300);
      f.position.set(pos.x, groundY(pos.x, pos.z) - 0.2, pos.z);
      f.rotation.y = rng() * Math.PI * 2;
      const sc = i < 10 ? 1.25 + rng() * 0.75 : 0.8 + rng() * 0.9;
      f.scale.set(sc, sc, sc);
      group.add(f);
      if (f.userData.floats) bobList.push({ obj: f.userData.floats, base: f.userData.floats.position.y, ph: rng() * 6 });
      if (f.userData.jet) bobList.push({ obj: f.userData.jet, base: 3.0, ph: rng() * 6, jet: true });
    }
    // Hero landmarks: three GIANT specimens of this world's own features,
    // visible from the landing clearing as destinations on the horizon.
    for (let hi = 0; hi < 3; hi++) {
      const hf = SG.world.buildFeature(s.features[hi % s.features.length], s, rng);
      const hp = scatterPos(55, 150);
      hf.position.set(hp.x, groundY(hp.x, hp.z) - 0.4, hp.z);
      hf.rotation.y = rng() * Math.PI * 2;
      const hs = 3.6 + rng() * 2.4;
      hf.scale.set(hs, hs, hs);
      group.add(hf);
    }
    // Near-field dressing: a ring of medium specimens just outside the
    // clearing, so the first view on foot is framed by this world's shapes.
    for (let ni = 0; ni < 9; ni++) {
      const nf = SG.world.buildFeature(s.features[ni % s.features.length], s, rng);
      const np = scatterPos(13, 30);
      nf.position.set(np.x, groundY(np.x, np.z) - 0.2, np.z);
      nf.rotation.y = rng() * Math.PI * 2;
      const ns = 1.5 + rng() * 0.9;
      nf.scale.set(ns, ns, ns);
      group.add(nf);
      if (nf.userData.floats) bobList.push({ obj: nf.userData.floats, base: nf.userData.floats.position.y, ph: rng() * 6 });
    }
    // Ground patches: soft meadows of the planet's second tone, so the ground
    // itself has places and texture instead of one flat wash.
    const patchGeo = new THREE.CircleGeometry(1, 20);
    const patchMat = SG.world.mat(s.ground2, { roughness: 1 });
    for (let pi = 0; pi < 30; pi++) {
      const pp = scatterPos(10, 300);
      const patch = new THREE.Mesh(patchGeo, patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(pp.x, groundY(pp.x, pp.z) + 0.06, pp.z);
      const ps = 2.5 + rng() * 4.5;
      patch.scale.set(ps, ps * (0.6 + rng() * 0.5), 1);
      group.add(patch);
    }
    // Drifting spores: the air itself is alive with this world's motes.
    const sporeCount = 240;
    const sporePos = new Float32Array(sporeCount * 3);
    for (let si = 0; si < sporeCount; si++) {
      const sa = rng() * Math.PI * 2;
      const sd = 6 + rng() * 130;
      sporePos[si * 3] = Math.cos(sa) * sd;
      sporePos[si * 3 + 1] = 0.5 + rng() * 9;
      sporePos[si * 3 + 2] = Math.sin(sa) * sd;
    }
    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    const sporeTex = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const sporeMat = new THREE.PointsMaterial({
      color: new THREE.Color(s.accent).lerp(new THREE.Color(0xffffff), 0.45),
      size: 0.5, map: sporeTex, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    });
    const spores = new THREE.Points(sporeGeo, sporeMat);
    group.add(spores);
    sporeField = spores;

    // Rocks: one instanced mesh, many shapes.
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, SG.world.mat(s.rock, { roughness: 1 }), 300);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 300; i++) {
      const pos = scatterPos(16, 330);
      dummy.position.set(pos.x, groundY(pos.x, pos.z) + 0.1, pos.z);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      const sc = 0.4 + Math.pow(rng(), 2) * 3.2;
      dummy.scale.set(sc, sc * (0.55 + rng() * 0.6), sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    group.add(rocks);
    // Ground cover: small tufts and shards so no stretch of ground reads empty. Their
    // colour blends the ground tone with the planet's accent, so they read as growth or
    // crystal of this world rather than scattered markers.
    const coverGeo = new THREE.ConeGeometry(0.32, 1.1, 5);
    const coverColor = new THREE.Color(s.ground2).lerp(new THREE.Color(s.accent), 0.5);
    const cover = new THREE.InstancedMesh(coverGeo, SG.world.mat(coverColor.getHex(), { roughness: 0.9 }), 540);
    for (let i = 0; i < 540; i++) {
      const pos = scatterPos(12, 335);
      dummy.position.set(pos.x, groundY(pos.x, pos.z) + 0.4, pos.z);
      dummy.rotation.set((rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
      const sc = 0.8 + rng() * 1.7;
      dummy.scale.set(sc, sc * 1.5, sc);
      dummy.updateMatrix();
      cover.setMatrixAt(i, dummy.matrix);
    }
    group.add(cover);
    // Ancient ruins on every world: a broken stone circle with two fallen pillars.
    const ruin = new THREE.Group();
    const rp = scatterPos(60, 120);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const stone = SG.world.box(0.8, 1.6 + rng() * 1.4, 0.6, s.rock, {});
      stone.position.set(rp.x + Math.cos(a) * 6, groundY(rp.x, rp.z) + 0.8, rp.z + Math.sin(a) * 6);
      stone.rotation.y = -a;
      stone.rotation.z = (rng() - 0.5) * 0.24;
      ruin.add(stone);
    }
    group.add(ruin);
    // Grove clusters: four tight stands of this world's features, so crossing
    // the map means walking through forests and fields, not past lone props.
    for (let ci = 0; ci < 4; ci++) {
      const cc = scatterPos(55, 200);
      for (let gi = 0; gi < 6; gi++) {
        const kind = s.features[(ci + gi) % s.features.length];
        const f = SG.world.buildFeature(kind, s, rng);
        const ga = rng() * Math.PI * 2;
        const gd = 3 + rng() * 8;
        const gx = cc.x + Math.cos(ga) * gd;
        const gz = cc.z + Math.sin(ga) * gd;
        f.position.set(gx, groundY(gx, gz) - 0.2, gz);
        f.rotation.y = rng() * Math.PI * 2;
        const gsc = 0.9 + rng() * 0.8;
        f.scale.set(gsc, gsc, gsc);
        group.add(f);
        if (f.userData.floats) bobList.push({ obj: f.userData.floats, base: f.userData.floats.position.y, ph: rng() * 6 });
        if (f.userData.jet) bobList.push({ obj: f.userData.jet, base: 3.0, ph: rng() * 6, jet: true });
      }
    }
    // A second, older ruin on the far side of the map.
    const ruin2 = new THREE.Group();
    const rp2 = scatterPos(130, 230);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const stone = SG.world.box(0.9, 1.4 + rng() * 1.8, 0.65, s.rock, {});
      stone.position.set(rp2.x + Math.cos(a) * 8, groundY(rp2.x, rp2.z) + 0.7, rp2.z + Math.sin(a) * 8);
      stone.rotation.y = -a;
      stone.rotation.z = (rng() - 0.5) * 0.3;
      ruin2.add(stone);
    }
    group.add(ruin2);

    // Loot: the catalogue's minerals and fuel cells, and the planet's one artifact,
    // which always waits far out so reaching it means crossing the map.
    loots = [];
    function placeLoot(kind, minR, maxR) {
      const pos = scatterPos(minR, maxR);
      const m = SG.world.buildLoot(kind, p.yield.artifact);
      m.position.set(pos.x, groundY(pos.x, pos.z), pos.z);
      group.add(m);
      loots.push(m);
      return m;
    }
    for (let i = 0; i < p.yield.minerals; i++) placeLoot('mineral', 30, 260);
    for (let i = 0; i < p.yield.fuelCells; i++) placeLoot('fuelcell', 40, 280);
    const artifactMesh = placeLoot('artifact', 190, 300);
    // The artifact waits inside a ring of this world's tallest features: a
    // place that looks like a site, not a lone pickup in an empty field.
    for (let ri = 0; ri < 5; ri++) {
      const ra = (ri / 5) * Math.PI * 2 + 0.4;
      const rx = artifactMesh.position.x + Math.cos(ra) * 9;
      const rz = artifactMesh.position.z + Math.sin(ra) * 9;
      const rf = SG.world.buildFeature(s.features[ri % s.features.length], s, rng);
      rf.position.set(rx, groundY(rx, rz) - 0.2, rz);
      rf.rotation.y = rng() * Math.PI * 2;
      rf.scale.set(1.5, 1.5, 1.5);
      group.add(rf);
    }

    // The ship parks in the clearing, nose swung -0.7 rad; the rover waits beside it.
    ship = SG.world.buildShip();
    ship.position.set(0, 0, 0);
    ship.rotation.y = -0.7;
    group.add(ship);
    astronaut = SG.world.buildAstronaut();
    astronaut.visible = false;
    group.add(astronaut);
    rover = SG.world.buildRover();
    rover.position.set(11, groundY(11, 9), 9);
    rover.rotation.y = 0.8;
    group.add(rover);

    // The resident crew: three astronaut NPCs per planet, working at their own spots
    // between the landing clearing and the far artifact — mining, scanning, sampling,
    // repairing, stargazing, gardening or patrolling, per the catalogue's cast list.
    npcs = [];
    const cast = SG.PLANET_NPCS[p.id] || [];
    cast.forEach(function (def, ci) {
      const pos = scatterPos(20 + ci * 14, 95 + ci * 30);
      const fig = SG.world.buildAstronaut(def.accent);
      fig.position.set(pos.x, groundY(pos.x, pos.z), pos.z);
      fig.rotation.y = rng() * Math.PI * 2;
      const label = SG.world.buildLabel(def.name, def.role, 'rgba(255,255,255,0.9)');
      label.position.y = 2.85;
      fig.add(label);
      const tool = SG.world.buildNpcTool(def.act);
      tool.position.set(0.3, -0.72, 0.12);
      fig.userData.arms[1].add(tool);
      group.add(fig);
      const prop = SG.world.buildNpcProp(def.act, def.accent);
      const pa = fig.rotation.y;
      prop.position.set(pos.x + Math.sin(pa) * 1.6, groundY(pos.x + Math.sin(pa) * 1.6, pos.z + Math.cos(pa) * 1.6), pos.z + Math.cos(pa) * 1.6);
      prop.rotation.y = pa;
      group.add(prop);
      npcs.push({
        def: def, fig: fig, prop: prop, act: def.act,
        home: new THREE.Vector3(pos.x, 0, pos.z), ry: pa,
        cycle: rng() * 9, wave: 0, wp: 0, wpT: rng() * 3
      });
    });

    buildWeather(s);
    buildDust();
    mode = 'foot';
    phase = 'idle';
  }

  function buildWeather(s) {
    const kinds = { snow: 0xffffff, ash: 0xffa050, dust: 0xe8c88f, glassrain: 0x9fd0ff, pollen: 0xb8e89a, none: 0 };
    const color = kinds[s.weather];
    if (!color) { particles = null; return; }
    const N = 650;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const rng = SG.makeRng(77);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rng() - 0.5) * 150;
      pos[i * 3 + 1] = rng() * 60;
      pos[i * 3 + 2] = (rng() - 0.5) * 150;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    particles = new THREE.Points(geo, new THREE.PointsMaterial({
      color: color, size: s.weather === 'glassrain' ? 0.5 : 0.62, transparent: true, opacity: 0.65, fog: false,
      map: SG.world.dotTexture(), depthWrite: false
    }));
    particles.userData.kind = s.weather;
    group.add(particles);
  }

  function buildDust() {
    const N = 260;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -50; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: planet.surface.accent, size: 1.6, transparent: true, opacity: 0.0, fog: false,
      map: SG.world.dotTexture(), depthWrite: false
    }));
    dust.userData.vel = new Float32Array(N * 3);
    dust.userData.life = new Float32Array(N);
    group.add(dust);
  }
  function puffDust(cx, cz, strength) {
    if (!dust) return;
    const pos = dust.geometry.attributes.position;
    const vel = dust.userData.vel, life = dust.userData.life;
    for (let i = 0; i < life.length; i++) {
      if (life[i] > 0) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = (2 + Math.random() * 6) * strength;
      pos.setXYZ(i, cx + Math.cos(a) * 2.4, 0.4, cz + Math.sin(a) * 2.4);
      vel[i * 3] = Math.cos(a) * sp;
      vel[i * 3 + 1] = 1 + Math.random() * 2.4;
      vel[i * 3 + 2] = Math.sin(a) * sp;
      life[i] = 0.9 + Math.random() * 0.7;
      if (Math.random() < 0.4) break;
    }
    dust.material.opacity = 0.55;
  }
  function updateDust(dt) {
    if (!dust) return;
    const pos = dust.geometry.attributes.position;
    const vel = dust.userData.vel, life = dust.userData.life;
    let any = false;
    for (let i = 0; i < life.length; i++) {
      if (life[i] <= 0) continue;
      any = true;
      life[i] -= dt;
      pos.setXYZ(i,
        pos.getX(i) + vel[i * 3] * dt,
        Math.max(0.25, pos.getY(i) + vel[i * 3 + 1] * dt - dt * 1.6),
        pos.getZ(i) + vel[i * 3 + 2] * dt);
      if (life[i] <= 0) pos.setY(i, -50);
    }
    if (!any) dust.material.opacity = Math.max(0, dust.material.opacity - dt * 0.5);
    pos.needsUpdate = true;
  }

  // ---- the resident crew at work ---------------------------------------------------
  function swingFig(fig, t, amount) {
    const u = fig.userData;
    const s = Math.sin(t) * amount;
    u.legs[0].rotation.x = s; u.legs[1].rotation.x = -s;
    u.arms[0].rotation.x = -s * 0.8; u.arms[1].rotation.x = s * 0.8;
  }
  function updateNpcs(dt) {
    npcs.forEach(function (n) {
      const fig = n.fig;
      const u = fig.userData;
      const dPlayer = Math.hypot(astronaut.position.x - fig.position.x, astronaut.position.z - fig.position.z);
      if (dPlayer < 5 && astronaut.visible && phase === 'explore') {
        // A visitor! Stop work, turn around, wave.
        fig.rotation.y = Math.atan2(astronaut.position.x - fig.position.x, astronaut.position.z - fig.position.z);
        n.wave = Math.min(n.wave + dt * 3, 1);
        u.arms[0].rotation.x = 0; u.legs[0].rotation.x = 0; u.legs[1].rotation.x = 0;
        u.arms[1].rotation.x = 0;
        u.arms[1].rotation.z = -2.4 - Math.sin(elapsed * 7) * 0.35 * n.wave;
        fig.rotation.x = 0;
        return;
      }
      n.wave = Math.max(n.wave - dt * 3, 0);
      u.arms[1].rotation.z *= 0.8;
      n.cycle += dt * 5;
      const pu = n.prop.userData;
      if (n.act === 'mine') {
        u.arms[1].rotation.x = -1.9 + Math.pow(Math.max(0, Math.sin(n.cycle * 1.15)), 2) * 1.9;
        u.arms[0].rotation.x = -0.5;
        fig.rotation.x = 0.14 + Math.sin(n.cycle * 1.15) * 0.06;
        if (Math.sin(n.cycle * 1.15) > 0.985) puffDust(fig.position.x + Math.sin(n.ry) * 1.6, fig.position.z + Math.cos(n.ry) * 1.6, 0.35);
      } else if (n.act === 'scan') {
        u.arms[1].rotation.x = -0.8;
        if (pu.head) pu.head.rotation.y = Math.sin(elapsed * 0.9) * 1.1;
        if (pu.eye) pu.eye.material.emissiveIntensity = 0.7 + Math.abs(Math.sin(elapsed * 2.4)) * 0.8;
      } else if (n.act === 'sample') {
        const bend = (Math.sin(n.cycle * 0.8) + 1) / 2;
        fig.rotation.x = bend * 0.55;
        u.arms[1].rotation.x = -0.6 - bend * 0.7;
        u.arms[0].rotation.x = -0.3 - bend * 0.4;
      } else if (n.act === 'repair') {
        u.arms[1].rotation.x = -0.95 + Math.sin(n.cycle * 1.6) * 0.38;
        u.arms[0].rotation.x = -0.45;
        if (pu.warn) pu.warn.material.emissiveIntensity = (Math.sin(elapsed * 4) > 0) ? 1.5 : 0.2;
        if (pu.drone) {
          const da = elapsed * 1.4 + n.cycle;
          pu.drone.position.set(1.3 + Math.cos(da) * 0.5, 2.6 + Math.sin(elapsed * 2.1) * 0.25, 0.4 + Math.sin(da) * 0.5);
        }
      } else if (n.act === 'observe') {
        u.arms[1].rotation.x = (Math.sin(n.cycle * 0.3) > 0.55) ? -2.7 : -0.2;
        u.arms[0].rotation.x = Math.sin(n.cycle * 0.4) * 0.1;
      } else if (n.act === 'garden') {
        u.arms[1].rotation.x = -0.75 + Math.sin(n.cycle * 1.25) * 0.2;
        u.arms[0].rotation.x = -0.25;
        fig.position.y = groundY(fig.position.x, fig.position.z) + Math.abs(Math.sin(n.cycle * 0.62)) * 0.04;
      } else if (n.act === 'patrol') {
        const dirSign = n.wp === 0 ? 1 : -1;
        const target = new THREE.Vector3(n.home.x + Math.sin(n.ry) * 0 + dirSign * 7 * Math.cos(n.ry), 0, n.home.z + dirSign * 7 * Math.sin(n.ry) * -1);
        // Patrol runs perpendicular-ish between the two beacons of the prop: the prop
        // stands 1.6 m ahead; its beacons sit ±7 m along the prop's local X.
        const bx = Math.cos(n.ry), bz = -Math.sin(n.ry);
        target.set(n.home.x + bx * dirSign * 7, 0, n.home.z + bz * dirSign * 7);
        const dx = target.x - fig.position.x, dz = target.z - fig.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.7) {
          n.wpT -= dt;
          swingFig(fig, 0, 0);
          if (n.wpT <= 0) { n.wp = 1 - n.wp; n.wpT = 1.6 + Math.random() * 2; }
        } else {
          fig.position.x += dx / d * 2.3 * dt;
          fig.position.z += dz / d * 2.3 * dt;
          fig.position.y = groundY(fig.position.x, fig.position.z);
          fig.rotation.y = Math.atan2(dx, dz);
          swingFig(fig, n.cycle, 0.5);
        }
        return;
      }
      fig.rotation.y = n.ry + Math.sin(n.cycle * 0.21) * 0.14;
    });
  }
  function nearNpc() {
    if (mode !== 'foot') return null;
    let best = null, bd = 3.6;
    npcs.forEach(function (n) {
      const d = Math.hypot(astronaut.position.x - n.fig.position.x, astronaut.position.z - n.fig.position.z);
      if (d < bd) { bd = d; best = n; }
    });
    return best;
  }

  // ---- the sequences ------------------------------------------------------------
  function beginLanding(cb) {
    onReady = cb;
    phase = 'landing';
    phaseT = 0;
    // The approach is a glide, not an elevator drop: the ship comes in high,
    // offset and angled, and settles onto the clearing as it descends.
    ship.position.set(-30, 128, -22);
    ship.rotation.set(0, -0.7, 0);
    astronaut.visible = false;
    setHatch(0);
  }
  function setHatch(open01) {
    const u = ship.userData;
    u.door.rotation.z = -1.85 * open01;
    u.ramp.visible = open01 > 0.25;
    u.ramp.rotation.z = -0.92 * open01;
    u.cabinLight.material.opacity = 0.85 * open01;
  }
  function hatchWorld() {
    // The hatch sill itself: the astronaut starts his exit standing in the
    // doorway, not at the bottom of the ramp.
    return ship.localToWorld(new THREE.Vector3(2.05, 1.5, 0.5));
  }
  function rampFoot() {
    return ship.localToWorld(new THREE.Vector3(3.4, 0.1, 0.55));
  }
  function spawnPoint() {
    return ship.localToWorld(new THREE.Vector3(6.4, 0, 3.4));
  }
  let walkFrom = null, walkTo = null, walkMid = null;
  function beginDisembark() {
    phase = 'disembark';
    phaseT = 0;
    const start = hatchWorld();
    astronaut.position.copy(start);
    astronaut.visible = true;
    walkFrom = start.clone();
    walkMid = rampFoot();
    walkMid.y = groundY(walkMid.x, walkMid.z);
    walkTo = spawnPoint();
    walkTo.y = groundY(walkTo.x, walkTo.z);
  }
  function beginTakeoff(cb) {
    onGone = cb;
    if (mode === 'rover') leaveRover();
    phase = 'embark';
    phaseT = 0;
    walkFrom = astronaut.position.clone();
    walkMid = rampFoot();
    walkMid.y = groundY(walkMid.x, walkMid.z);
    walkTo = hatchWorld();
  }

  // ---- control ------------------------------------------------------------------
  function leaveRover() {
    mode = 'foot';
    astronaut.visible = true;
    const side = new THREE.Vector3(2.2, 0, 0).applyEuler(rover.rotation);
    astronaut.position.copy(rover.position).add(side);
    astronaut.position.y = groundY(astronaut.position.x, astronaut.position.z);
  }
  function nearLoot() {
    const p = astronaut.position;
    let best = null, bd = 3.4;
    loots.forEach(function (m) {
      const d = Math.hypot(m.position.x - p.x, m.position.z - p.z);
      if (d < bd) { bd = d; best = m; }
    });
    return best;
  }
  function collect(m) {
    group.remove(m);
    loots.splice(loots.indexOf(m), 1);
    return { kind: m.userData.kind, label: m.userData.label };
  }
  function distToShip() { return astronaut.position.length(); }
  function distToRover() { return Math.hypot(astronaut.position.x - rover.position.x, astronaut.position.z - rover.position.z); }

  function dropPrint(x, z, yaw, isTyre) {
    if (prints.length > 130) {
      const old = prints.shift();
      group.remove(old);
    }
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(isTyre ? 0.5 : 0.34, isTyre ? 1.0 : 0.42),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -yaw;
    m.position.set(x, groundY(x, z) + 0.05, z);
    group.add(m);
    prints.push(m);
  }

  function swingLimbs(t, amount) {
    const u = astronaut.userData;
    const s = Math.sin(t) * amount;
    u.legs[0].rotation.x = s; u.legs[1].rotation.x = -s;
    u.arms[0].rotation.x = -s * 0.8; u.arms[1].rotation.x = s * 0.8;
  }

  function update(dt, input) {
    if (!planet) return;
    elapsed += dt;
    phaseT += dt;
    updateDust(dt);
    // Loot idle motion.
    loots.forEach(function (m, i) {
      m.userData.core.position.y = 1.0 + Math.sin(elapsed * 2 + i * 1.7) * 0.16;
      m.rotation.y += dt * 1.2;
    });
    bobList.forEach(function (b) {
      if (b.jet) { b.obj.scale.y = 1 + Math.sin(elapsed * 2.2 + b.ph) * 0.25; return; }
      b.obj.position.y = b.base + Math.sin(elapsed * 0.9 + b.ph) * 0.35;
    });
    if (sporeField) {
      sporeField.rotation.y = elapsed * 0.014;
      sporeField.position.y = Math.sin(elapsed * 0.24) * 0.5;
    }
    // The shadow camera follows whoever the player controls, so shadows stay
    // crisp anywhere on the planet instead of only near the landing site.
    const sunFocus = (mode === 'rover' && rover) ? rover.position : astronaut.position;
    sunLight.position.set(sunFocus.x + 48, 69, sunFocus.z + 32);
    sunLight.target.position.set(sunFocus.x, 0, sunFocus.z);
    sunLight.target.updateMatrixWorld();
    updateNpcs(dt);
    // Weather drift around the camera.
    if (particles) {
      const pos = particles.geometry.attributes.position;
      const kind = particles.userData.kind;
      const fall = kind === 'snow' ? 3.2 : kind === 'glassrain' ? 26 : kind === 'ash' ? -1.6 : 1.1;
      const drift = kind === 'dust' ? 5.5 : kind === 'glassrain' ? 7 : 1.2;
      const cx = camera.position.x, cz = camera.position.z;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - fall * dt;
        let x = pos.getX(i) + drift * dt;
        if (y < 0) y = 55; if (y > 58) y = 2;
        if (x - cx > 78) x -= 156; if (x - cx < -78) x += 156;
        pos.setY(i, y); pos.setX(i, x);
      }
      particles.position.set(cx, 0, cz);
      pos.needsUpdate = true;
    }
    // Print fading.
    for (let i = prints.length - 1; i >= 0; i--) {
      prints[i].material.opacity -= dt * 0.012;
      if (prints[i].material.opacity <= 0) { group.remove(prints[i]); prints.splice(i, 1); }
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 1.4);

    if (phase === 'landing') {
      const u = Math.min(phaseT / 3.4, 1);
      const ease = 1 - Math.pow(1 - u, 2.2);
      ship.position.set(-30 * (1 - ease), 128 * (1 - ease), -22 * (1 - ease));
      ship.rotation.z = Math.sin(elapsed * 1.7) * 0.03 * (1 - u);
      ship.rotation.x = Math.cos(elapsed * 1.3) * 0.025 * (1 - u);
      const glowS = 0.8 + u * 1.6;
      ship.userData.glows.forEach(function (gl) { gl.scale.set(glowS, glowS, 1); gl.material.opacity = 0.95; });
      if (u > 0.72) puffDust(0, 0, u);
      if (u >= 1) {
        ship.position.y = 0;
        ship.rotation.z = 0; ship.rotation.x = 0;
        shake = 0.5;
        SG.audio.thud();
        puffDust(0, 0, 1.6);
        phase = 'hatch';
        phaseT = 0;
      }
      orbitCam(dt, new THREE.Vector3(0, 2, 0), 17, 5);
      return;
    }
    if (phase === 'hatch') {
      setHatch(Math.min(phaseT / 0.9, 1));
      if (phaseT > 0.5) SG.audio.rumble();
      if (phaseT >= 1.0) beginDisembark();
      orbitCam(dt, new THREE.Vector3(0, 2, 0), 15, 4.4);
      return;
    }
    if (phase === 'disembark' || phase === 'embark') {
      const dur = 2.6;
      const u = Math.min(phaseT / dur, 1);
      const e = u * u * (3 - 2 * u);
      // Two-leg path through the ramp foot: out of the door and down the ramp
      // first (the first 36%), then across the ground to the clearing — and
      // the same path reversed on the way back in.
      const SPLIT = 0.36;
      if (phase === 'disembark') {
        if (e < SPLIT) {
          const k = e / SPLIT;
          astronaut.position.lerpVectors(walkFrom, walkMid, k * k * (3 - 2 * k));
        } else {
          const k = (e - SPLIT) / (1 - SPLIT);
          astronaut.position.lerpVectors(walkMid, walkTo, k);
          astronaut.position.y = groundY(astronaut.position.x, astronaut.position.z);
        }
        astronaut.rotation.y = Math.atan2(
          (e < SPLIT ? walkMid.x : walkTo.x) - astronaut.position.x,
          (e < SPLIT ? walkMid.z : walkTo.z) - astronaut.position.z);
      } else {
        if (e < 1 - SPLIT) {
          const k = e / (1 - SPLIT);
          astronaut.position.lerpVectors(walkFrom, walkMid, k);
          astronaut.position.y = groundY(astronaut.position.x, astronaut.position.z);
        } else {
          const k = (e - (1 - SPLIT)) / SPLIT;
          astronaut.position.lerpVectors(walkMid, walkTo, k * k * (3 - 2 * k));
        }
        astronaut.rotation.y = Math.atan2(
          (e < 1 - SPLIT ? walkMid.x : walkTo.x) - astronaut.position.x,
          (e < 1 - SPLIT ? walkMid.z : walkTo.z) - astronaut.position.z);
      }
      walkCycle += dt * 7;
      swingLimbs(walkCycle, 0.5);
      if (u >= 1) {
        swingLimbs(0, 0);
        if (phase === 'disembark') {
          phase = 'explore';
          astronaut.rotation.y = Math.atan2(-astronaut.position.x, -astronaut.position.z);
          if (onReady) onReady();
        } else {
          astronaut.visible = false;
          setHatch(1);
          phase = 'closehatch';
          phaseT = 0;
        }
      }
      orbitCam(dt, astronaut.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 10, 3.4);
      return;
    }
    if (phase === 'closehatch') {
      setHatch(1 - Math.min(phaseT / 0.8, 1));
      if (phaseT >= 0.85) { phase = 'takeoff'; phaseT = 0; SG.audio.rumble(); }
      orbitCam(dt, new THREE.Vector3(0, 2, 0), 15, 4.4);
      return;
    }
    if (phase === 'takeoff') {
      const u = Math.min(phaseT / 3.2, 1);
      const ease = u * u;
      ship.position.y = 130 * ease;
      // Once she is clear of the dust she noses onto her heading and banks away.
      const drift = Math.pow(Math.max(0, u - 0.45) / 0.55, 2) * 60;
      ship.position.x = Math.sin(-0.7) * drift;
      ship.position.z = Math.cos(-0.7) * drift;
      ship.rotation.z = -0.16 * Math.max(0, u - 0.45) / 0.55;
      ship.userData.glows.forEach(function (gl) { gl.scale.set(1.8, 1.8, 1); gl.material.opacity = 0.95; });
      if (u < 0.3) puffDust(0, 0, 1 - u);
      orbitCam(dt, new THREE.Vector3(0, 3, 0), 19, 6);
      if (u >= 1 && onGone) { const cb = onGone; onGone = null; cb(); }
      return;
    }
    if (phase !== 'explore') return;

    // ---- exploration control ------------------------------------------------------
    camYaw -= (input.lookDX || 0) * 0.0045;
    camPitch = THREE.MathUtils.clamp(camPitch - (input.lookDY || 0) * 0.003, 0.06, 1.15);
    const target = mode === 'rover' ? rover : astronaut;
    let moving = 0;
    if (mode === 'foot') {
      const speed = (input.sprint ? 13 : 7.5) * (planet.surface.gravity < 0.95 ? 1.12 : 1);
      const f = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
      const st = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (f || st) {
        const ang = camYaw + Math.atan2(st, f);
        astronaut.position.x += Math.sin(ang) * speed * dt;
        astronaut.position.z += Math.cos(ang) * speed * dt;
        astronaut.rotation.y = ang;
        moving = 1;
        walkCycle += dt * (input.sprint ? 12 : 9);
        printTimer -= dt;
        if (printTimer <= 0) {
          dropPrint(astronaut.position.x, astronaut.position.z, ang, false);
          SG.audio.step();
          printTimer = 0.34;
        }
      }
      // Jetpack: hold Space to burn — real flight, like the flagship build.
      // Strong climb to a high ceiling, flame cones under the backpack, and a
      // tucked flying pose; release and gravity settles him back down.
      const gyF = groundY(astronaut.position.x, astronaut.position.z);
      const flames = astronaut.userData.flames || [];
      if (input.jump) {
        vy = Math.min(vy + 30 * dt, 9.5);
        flames.forEach(function (fl, fi) {
          fl.visible = true;
          const flick = 0.85 + Math.sin(elapsed * 41 + fi * 2.1) * 0.25;
          fl.scale.set(flick, flick * (1 + Math.sin(elapsed * 37 + fi) * 0.12), flick);
        });
      } else {
        vy -= 17 * dt;
        flames.forEach(function (fl) { fl.visible = false; });
      }
      vy = Math.max(vy, -15);
      astronaut.position.y += vy * dt;
      const ceiling = gyF + 26;
      if (astronaut.position.y > ceiling) { astronaut.position.y = ceiling; vy = Math.min(vy, 0); }
      if (astronaut.position.y <= gyF) { astronaut.position.y = gyF; vy = 0; }
      const airborne = astronaut.position.y > gyF + 0.25;
      if (airborne) {
        const uu = astronaut.userData;
        uu.legs.forEach(function (l) { l.rotation.x = 0.38; });
        uu.arms.forEach(function (am) { am.rotation.x = -0.3; am.rotation.z = 0.25; });
        astronaut.rotation.x = moving ? 0.14 : 0.05;
      } else {
        astronaut.rotation.x = 0;
        astronaut.userData.arms.forEach(function (am) { am.rotation.z = 0; });
        swingLimbs(walkCycle, moving ? 0.55 : 0);
      }
      o2refill = distToShip() < 9;
    } else {
      const speed = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
      const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      if (speed) {
        rover.rotation.y += steer * dt * 0.85 * speed;
        const vx = Math.sin(rover.rotation.y) * speed * 17;
        const vz = Math.cos(rover.rotation.y) * speed * 17;
        rover.position.x += vx * dt;
        rover.position.z += vz * dt;
        moving = 1;
        rover.userData.wheels.forEach(function (w) { w.mesh.rotation.x += dt * speed * 5; });
        printTimer -= dt;
        if (printTimer <= 0) {
          dropPrint(rover.position.x, rover.position.z, rover.rotation.y, true);
          printTimer = 0.22;
        }
      }
      rover.position.y = groundY(rover.position.x, rover.position.z);
      rover.rotation.x = 0; rover.rotation.z = 0;
      astronaut.position.copy(rover.position);
      astronaut.position.y = rover.position.y + 0.4;
      o2refill = true;
    }
    // Keep the party inside the island.
    [astronaut, rover].forEach(function (o) {
      const d = Math.hypot(o.position.x, o.position.z);
      if (d > 330) { o.position.x *= 330 / d; o.position.z *= 330 / d; }
    });
    // The resident crew are solid: the player (and the rover) slide around them.
    if (mode === 'foot') {
      npcs.forEach(function (n) {
        const dx = astronaut.position.x - n.fig.position.x;
        const dz = astronaut.position.z - n.fig.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 1.1) {
          astronaut.position.x = n.fig.position.x + dx / d * 1.1;
          astronaut.position.z = n.fig.position.z + dz / d * 1.1;
        }
      });
    }
    if (mode === 'foot') astronaut.position.y = Math.max(astronaut.position.y, groundY(astronaut.position.x, astronaut.position.z));
    followCam(dt, target);
  }

  let vy = 0; // the astronaut's vertical speed, for the jetpack

  const camPos = new THREE.Vector3(14, 8, 14);
  function orbitCam(dt, targetPos, dist, height) {
    const a = elapsed * 0.14;
    V.set(targetPos.x + Math.sin(a) * dist, targetPos.y + height, targetPos.z + Math.cos(a) * dist);
    camPos.lerp(V, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos);
    if (shake > 0) camera.position.y += Math.sin(elapsed * 60) * shake * 0.14;
    camera.lookAt(targetPos);
  }
  function followCam(dt, target) {
    const dist = mode === 'rover' ? 14 : 9.5;
    const h = mode === 'rover' ? 5 : 3.6;
    V.set(
      target.position.x - Math.sin(camYaw) * Math.cos(camPitch) * dist,
      target.position.y + Math.sin(camPitch) * dist + 1.2,
      target.position.z - Math.cos(camYaw) * Math.cos(camPitch) * dist
    );
    V.y = Math.max(V.y, groundY(V.x, V.z) + 1.4);
    camPos.lerp(V, 1 - Math.pow(0.0005, dt));
    camera.position.copy(camPos);
    if (shake > 0) camera.position.y += Math.sin(elapsed * 60) * shake * 0.1;
    camera.lookAt(target.position.x, target.position.y + h * 0.45, target.position.z);
  }

  // ---- screenshot staging ---------------------------------------------------------
  function stageShot(kind) {
    phase = 'explore';
    ship.position.set(0, 0, 0);
    setHatch(1);
    astronaut.visible = true;
    if (kind === 'rover') {
      mode = 'rover';
      rover.position.set(10, groundY(10, 12), 12);
      rover.rotation.y = 2.4;
      astronaut.position.copy(rover.position);
      camYaw = -0.6; camPitch = 0.28;
      followCam(10, rover);
    } else if (kind === 'discovery') {
      mode = 'foot';
      const art = loots[loots.length - 1];
      astronaut.position.set(art.position.x - 3.4, groundY(art.position.x - 3.4, art.position.z + 2), art.position.z + 2);
      astronaut.rotation.y = Math.atan2(art.position.x - astronaut.position.x, art.position.z - astronaut.position.z);
      camYaw = astronaut.rotation.y + 0.5; camPitch = 0.26;
      followCam(10, astronaut);
    } else {
      mode = 'foot';
      const sp = spawnPoint();
      astronaut.position.set(sp.x, groundY(sp.x, sp.z), sp.z);
      astronaut.rotation.y = Math.atan2(-sp.x, -sp.z);
      camYaw = 2.9; camPitch = 0.3;
      followCam(10, astronaut);
    }
  }

  return {
    scene: scene,
    camera: camera,
    load: load,
    update: update,
    beginLanding: beginLanding,
    beginTakeoff: beginTakeoff,
    stageShot: stageShot,
    nearLoot: nearLoot,
    nearNpc: nearNpc,
    collect: collect,
    distToShip: distToShip,
    distToRover: distToRover,
    boardRover: function () { mode = 'rover'; astronaut.visible = false; },
    leaveRover: leaveRover,
    getMode: function () { return mode; },
    isExploring: function () { return phase === 'explore'; },
    o2Refilling: function () { return o2refill; },
    planet: function () { return planet; }
  };
})();
