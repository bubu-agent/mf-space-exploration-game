// space.js — the orbital chart made real: seven exoplanets around a bright star, an
// asteroid belt, and the ship's flight model (thrust and drift you can see). The ship
// steers with the mouse drag or the arrow keys and thrusts with W/S; fuel burn and
// landing decisions live in game.js, which reads this module's proximity report.
'use strict';

window.SG = window.SG || {};

SG.space = (function () {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060f);
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 12000);
  const ship = SG.world.buildShip();
  const vel = new THREE.Vector3();
  let yaw = 0, pitch = 0;
  let thrusting = 0; // -1 reverse, 0 idle, +1 forward — game.js drains fuel on this
  const planetBodies = [];
  let belt = null;
  let elapsed = 0;

  const sunLight = new THREE.DirectionalLight(0xfff3d6, 1.6);
  sunLight.position.set(300, 500, 200);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x8899bb, 0.55));
  scene.add(SG.world.buildStars(2600, 5200, 1.6));

  // The system star: a bright core with a soft halo sprite-like shell.
  const sun = SG.world.ball(60, 0xfff6da, { emissive: 0xffedb5, emissiveIntensity: 1.6, roughness: 1 });
  scene.add(sun);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.16, side: THREE.BackSide, fog: false }));
  scene.add(halo);

  // Planet bodies: latitude-banded spheres (vertex colours), a ring where the catalogue
  // says so, and a faint atmosphere shell.
  SG.PLANETS.forEach(function (p, i) {
    const g = new THREE.Group();
    const r = p.body.radius;
    const geo = new THREE.SphereGeometry(r, 36, 24);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(p.body.color), cB = new THREE.Color(p.body.band);
    const tmp = new THREE.Color();
    const rng = SG.makeRng(500 + i);
    const bandPhase = rng() * 10;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v) / r;
      const band = 0.5 + 0.5 * Math.sin(y * 9 + bandPhase + Math.sin(y * 23) * 0.7);
      tmp.copy(cA).lerp(cB, band * 0.75);
      colors[v * 3] = tmp.r; colors[v * 3 + 1] = tmp.g; colors[v * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const sphere = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
    g.add(sphere);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 28, 20),
      new THREE.MeshBasicMaterial({ color: p.body.band, transparent: true, opacity: 0.14, side: THREE.BackSide, fog: false }));
    g.add(atmo);
    if (p.body.ring) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, r * 0.1, 2, 48),
        new THREE.MeshBasicMaterial({ color: p.body.band, transparent: true, opacity: 0.4 }));
      ring.rotation.x = Math.PI / 2.25;
      g.add(ring);
    }
    const x = Math.cos(p.orbit.angle) * p.orbit.dist;
    const z = Math.sin(p.orbit.angle) * p.orbit.dist;
    g.position.set(x, Math.sin(i * 2.3) * 40, z);
    g.userData.planet = p;
    g.userData.spin = 0.02 + (i % 4) * 0.008;
    scene.add(g);
    planetBodies.push(g);
    p.spacePos = g.position.clone();
  });

  // The asteroid belt: instanced tumbling rocks on a wide ring between the inner and
  // outer berths. Pure scenery — the ship flies through gaps, never collides.
  (function buildBelt() {
    const geo = new THREE.DodecahedronGeometry(6, 0);
    const m = new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 1, flatShading: true });
    belt = new THREE.InstancedMesh(geo, m, 240);
    const dummy = new THREE.Object3D();
    const rng = SG.makeRng(4242);
    for (let i = 0; i < 240; i++) {
      const a = rng() * Math.PI * 2;
      const d = 980 + rng() * 260;
      dummy.position.set(Math.cos(a) * d, (rng() - 0.5) * 90, Math.sin(a) * d);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      const s = 0.4 + rng() * 1.6;
      dummy.scale.set(s, s * (0.6 + rng() * 0.7), s);
      dummy.updateMatrix();
      belt.setMatrixAt(i, dummy.matrix);
    }
    scene.add(belt);
  })();

  // Stasiun Nusantara: the expedition's home station, berthed on its own orbit inside
  // the planet ring, above a giant blue world that fills the view from its cupola.
  const station = SG.world.buildStation();
  const stationBerth = new THREE.Vector3(Math.cos(2.95) * 470, 118, Math.sin(2.95) * 470);
  station.position.copy(stationBerth);
  station.rotation.y = Math.atan2(-stationBerth.x, -stationBerth.z) + Math.PI / 2;
  scene.add(station);
  (function buildBackdropWorld() {
    const r = 330;
    const geo = new THREE.SphereGeometry(r, 40, 28);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(0x2e7fc2), cB = new THREE.Color(0x7ac74f), cC = new THREE.Color(0xe8f4ff);
    const tmp = new THREE.Color();
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v) / r;
      const band = 0.5 + 0.5 * Math.sin(y * 7 + Math.sin(pos.getX(v) * 0.01) * 1.4);
      tmp.copy(cA).lerp(cB, band * 0.8);
      if (Math.abs(y) > 0.93) tmp.lerp(cC, 0.45);
      colors[v * 3] = tmp.r; colors[v * 3 + 1] = tmp.g; colors[v * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const world = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    world.position.copy(stationBerth).add(new THREE.Vector3(0, -468, 0));
    scene.add(world);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 32, 22),
      new THREE.MeshBasicMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.13, side: THREE.BackSide, fog: false }));
    atmo.position.copy(world.position);
    scene.add(atmo);
  })();
  // The berth skyline: two neighbour worlds and nebula wash placed beyond the
  // station along the docking lane, so the home view is a vista, not a void —
  // a lava world, a ringed world, drifting rocks and coloured nebula light.
  (function buildSkyline() {
    const n = dockNormal();
    const side = n.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const B = stationBerth;
    function banded(r, cA, cB, wobble) {
      const geo = new THREE.SphereGeometry(r, 36, 26);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const A = new THREE.Color(cA), Bc = new THREE.Color(cB), tmp = new THREE.Color();
      for (let v = 0; v < pos.count; v++) {
        const y = pos.getY(v) / r;
        const band = 0.5 + 0.5 * Math.sin(y * 8 + Math.sin(pos.getX(v) * wobble) * 1.2);
        tmp.copy(A).lerp(Bc, band * 0.7);
        colors[v * 3] = tmp.r; colors[v * 3 + 1] = tmp.g; colors[v * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    }
    const lava = banded(46, 0xe8641e, 0x5e1503, 0.03);
    lava.position.copy(B).addScaledVector(n, -560).addScaledVector(side, 335).add(new THREE.Vector3(0, 130, 0));
    scene.add(lava);
    const lavaGlow = new THREE.Mesh(new THREE.SphereGeometry(46 * 1.12, 32, 22),
      new THREE.MeshBasicMaterial({ color: 0xff7a2e, transparent: true, opacity: 0.16, side: THREE.BackSide, fog: false }));
    lavaGlow.position.copy(lava.position);
    scene.add(lavaGlow);
    const ringed = banded(38, 0xd8c491, 0x7d94b8, 0.02);
    ringed.position.copy(B).addScaledVector(n, -600).addScaledVector(side, -385).add(new THREE.Vector3(0, 95, 0));
    scene.add(ringed);
    const ring = new THREE.Mesh(new THREE.RingGeometry(54, 88, 48),
      new THREE.MeshBasicMaterial({ color: 0xcfd8e8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, fog: false }));
    ring.position.copy(ringed.position);
    ring.rotation.x = Math.PI / 2.3;
    ring.rotation.y = 0.4;
    scene.add(ring);
    // Nebula wash: big soft gradient sprites far behind the station.
    [['#8a5fe0', -420, 320, 1150, 0.22], ['#2e9fd8', 480, 140, 1000, 0.18], ['#e07a2e', 60, 430, 900, 0.14]].forEach(function (nb) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
      grad.addColorStop(0, nb[0]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(c), transparent: true, opacity: nb[4],
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      sp.scale.set(nb[3], nb[3] * 0.62, 1);
      sp.position.copy(B).addScaledVector(n, -1150).addScaledVector(side, nb[1]).add(new THREE.Vector3(0, nb[2], 0));
      scene.add(sp);
    });
    // A loose rock cluster drifting around the berth.
    const rockGeo = new THREE.DodecahedronGeometry(3.4, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: 1, flatShading: true });
    const cluster = new THREE.InstancedMesh(rockGeo, rockMat, 110);
    const dummy = new THREE.Object3D();
    const rng = SG.makeRng(777);
    for (let i = 0; i < 110; i++) {
      const a = rng() * Math.PI * 2, rr = 130 + rng() * 190;
      dummy.position.set(B.x + Math.cos(a) * rr, B.y + (rng() - 0.5) * 130, B.z + Math.sin(a) * rr);
      dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      const sc = 0.3 + rng() * 1.1;
      dummy.scale.set(sc, sc * (0.6 + rng() * 0.7), sc);
      dummy.updateMatrix();
      cluster.setMatrixAt(i, dummy.matrix);
    }
    scene.add(cluster);
  })();
  function dockWorld() {
    return station.localToWorld(new THREE.Vector3(0, -3.4, 9.5));
  }
  function dockNormal() {
    return new THREE.Vector3(0, 0, 1).applyQuaternion(station.quaternion).normalize();
  }

  scene.add(ship);
  ship.position.set(0, 30, 420);

  function forward() {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  // The nearest planet and the ship's distance to its surface.
  function nearest() {
    let best = null, bestD = Infinity;
    planetBodies.forEach(function (g) {
      const d = ship.position.distanceTo(g.position) - g.userData.planet.body.radius;
      if (d < bestD) { bestD = d; best = g.userData.planet; }
    });
    return { planet: best, dist: bestD };
  }

  // The docking run: a curved glide from wherever the ship is to the station's ring,
  // flown by this module while game.js holds its breath; onDocked fires at the lock.
  let docking = null;
  function beginDock(onDocked) {
    const to = dockWorld().addScaledVector(dockNormal(), 7.5);
    const from = ship.position.clone();
    const ctrl = from.clone().lerp(to, 0.45).add(new THREE.Vector3(0, 16, 0));
    docking = { t: 0, dur: 4.4, from: from, ctrl: ctrl, to: to, cb: onDocked };
    vel.set(0, 0, 0);
  }
  function updateDocking(dt) {
    docking.t += dt;
    const u = Math.min(docking.t / docking.dur, 1);
    const e = u * u * (3 - 2 * u);
    const a = docking.from.clone().lerp(docking.ctrl, e);
    const b = docking.ctrl.clone().lerp(docking.to, e);
    ship.position.copy(a.lerp(b, e));
    const look = dockWorld();
    ship.lookAt(look.x, look.y, look.z);
    ship.userData.glows.forEach(function (gl, i) {
      gl.material.opacity = 0.5 + 0.4 * Math.abs(Math.sin(elapsed * 9 + i));
    });
    // Camera pulls to a cinematic side berth for the approach.
    const side = dockNormal().clone().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(26);
    const target = docking.to.clone().add(side).add(new THREE.Vector3(0, 7, 0));
    camPos.lerp(target, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos);
    camera.lookAt(dockWorld());
    if (u >= 1) {
      station.userData.dockLight.material.emissiveIntensity = 3.2;
      const cb = docking.cb;
      docking = null;
      if (cb) cb();
    }
  }

  function update(dt, input, frozen) {
    elapsed += dt;
    planetBodies.forEach(function (g) { g.rotation.y += g.userData.spin * dt; });
    if (belt) belt.rotation.y += dt * 0.004;
    sun.rotation.y += dt * 0.01;
    // The station lives: solar wings sway, nav lights blink, the dock light breathes.
    station.userData.wings.forEach(function (w, i) {
      w.rotation.x = Math.sin(elapsed * 0.24 + i * 2.1) * 0.05;
    });
    station.userData.navs.forEach(function (n, i) {
      n.material.emissiveIntensity = (Math.sin(elapsed * 2.2 + i * 2.1) > 0.2) ? 1.7 : 0.25;
    });
    if (docking) { updateDocking(dt); return; }
    if (frozen) { updateCamera(1); return; }
    // Steering: drag-look from game.js arrives as lookDX/lookDY; keys steer too.
    yaw -= (input.lookDX || 0) * 0.0042;
    pitch -= (input.lookDY || 0) * 0.0032;
    if (input.left) yaw += dt * 0.9;
    if (input.right) yaw -= dt * 0.9;
    if (input.up) pitch += dt * 0.55;
    if (input.down) pitch -= dt * 0.55;
    pitch = THREE.MathUtils.clamp(pitch, -1.1, 1.1);
    const f = forward();
    thrusting = 0;
    if (input.thrust) thrusting = 1;
    if (input.brake) thrusting = -1;
    if (thrusting !== 0) {
      vel.addScaledVector(f, thrusting * dt * 95);
    }
    vel.multiplyScalar(Math.pow(0.35, dt)); // gentle drag: drift, never a full stop
    const speed = vel.length();
    if (speed > 190) vel.multiplyScalar(190 / speed);
    ship.position.addScaledVector(vel, dt);
    // Keep the ship inside the chart and off the star.
    const fromSun = ship.position.length();
    if (fromSun < 130) { ship.position.setLength(130); vel.multiplyScalar(0.4); }
    if (fromSun > 2600) { ship.position.setLength(2600); vel.multiplyScalar(0.4); }
    ship.position.y = THREE.MathUtils.clamp(ship.position.y, -320, 320);
    ship.rotation.set(0, 0, 0);
    ship.rotateY(yaw);
    ship.rotateX(-pitch);
    const glow = thrusting > 0 ? 1.5 : thrusting < 0 ? 0.5 : 0.75;
    ship.userData.glows.forEach(function (gl) {
      gl.material.opacity = 0.55 + Math.sin(elapsed * 31) * 0.12 + (glow - 0.75);
      const s = glow + Math.sin(elapsed * 27) * 0.08;
      gl.scale.set(s, s, 1);
    });
    updateCamera(dt);
  }

  const camPos = new THREE.Vector3(0, 60, 340);
  function updateCamera(dt) {
    const f = forward();
    const target = ship.position.clone().addScaledVector(f, -30).add(new THREE.Vector3(0, 11, 0));
    camPos.lerp(target, 1 - Math.pow(0.0015, dt));
    camera.position.copy(camPos);
    camera.lookAt(ship.position.clone().addScaledVector(f, 42).add(new THREE.Vector3(0, 3, 0)));
  }

  return {
    scene: scene,
    camera: camera,
    ship: ship,
    update: update,
    nearest: nearest,
    // Distance from the ship to the station's docking ring, for game.js prompts.
    nearestStation: function () { return ship.position.distanceTo(dockWorld()); },
    stationPos: stationBerth,
    beginDock: beginDock,
    isDocking: function () { return !!docking; },
    // After leaving the station, the ship re-enters the chart on the approach lane.
    placeNearStation: function () {
      const out = dockWorld().addScaledVector(dockNormal(), 120);
      ship.position.copy(out);
      vel.set(0, 0, 0);
      const away = dockNormal();
      yaw = Math.atan2(away.x, away.z);
      pitch = 0;
      camPos.copy(ship.position).add(new THREE.Vector3(0, 14, -30));
    },
    isThrusting: function () { return thrusting; },
    speed: function () { return vel.length(); },
    // After a takeoff, the ship re-enters the chart just off the planet it left.
    placeNear: function (planet) {
      const dir = planet.spacePos.clone().normalize();
      ship.position.copy(planet.spacePos).addScaledVector(dir, planet.body.radius + 130);
      ship.position.y += 26;
      vel.set(0, 0, 0);
      yaw = Math.atan2(-dir.x, -dir.z);
      pitch = 0;
      camPos.copy(ship.position).add(new THREE.Vector3(0, 14, -30));
    },
    // For screenshots: park the ship on a scenic heading facing the station.
    stageStationShot: function () {
      const n = dockNormal();
      const side = n.clone().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(32);
      ship.position.copy(dockWorld()).addScaledVector(n, 88).add(side).add(new THREE.Vector3(0, -4, 0));
      const toStation = stationBerth.clone().sub(ship.position).normalize();
      yaw = Math.atan2(toStation.x, toStation.z);
      pitch = Math.asin(THREE.MathUtils.clamp(toStation.y, -1, 1));
      vel.set(0, 0, 0);
      updateCamera(10);
    },
    // For screenshots: park the ship on a scenic heading near a chosen planet.
    stageShot: function (planet, dist) {
      const dir = planet.spacePos.clone().normalize();
      ship.position.copy(planet.spacePos).addScaledVector(dir, planet.body.radius + dist);
      ship.position.y += dist * 0.25;
      const toPlanet = planet.spacePos.clone().sub(ship.position).normalize();
      yaw = Math.atan2(toPlanet.x, toPlanet.z);
      pitch = Math.asin(THREE.MathUtils.clamp(toPlanet.y, -1, 1));
      vel.set(0, 0, 0);
      updateCamera(10);
    }
  };
})();
