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
  scene.add(new THREE.HemisphereLight(0x8fb8ff, 0x1a1030, 0.55));
  scene.add(new THREE.AmbientLight(0x8899bb, 0.25));
  const rimLight = new THREE.DirectionalLight(0x67e8f9, 0.35);
  rimLight.position.set(-400, 120, -300);
  scene.add(rimLight);
  scene.add(SG.world.buildStars(4200, 5200, 1.6));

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
    g.userData.yOff = Math.sin(i * 2.3) * 40;
    // Kepler: inner worlds sweep fast, outer worlds crawl — omega ~ dist^-1.5.
    g.userData.omega = 0.11 * Math.pow(1000 / p.orbit.dist, 1.5);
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
      const d = 1740 + rng() * 240;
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
  // Canvas-painted planet surfaces: an earthlike world of oceans, continents
  // and cloud swirls for the berth backdrop, a cracked lava skin and a soft
  // banded skin for the two neighbour worlds in the skyline.
  function earthTexture() {
    // The real Earth, painted from its actual map: recognisable continents in
    // varied living greens, tan deserts, and jagged polar ice — no two coasts
    // alike, because they are Earth's own coasts (equirectangular lon/lat).
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const ocean = g.createLinearGradient(0, 0, 0, 512);
    ocean.addColorStop(0, '#7fa8cc');
    ocean.addColorStop(0.14, '#2a6cb5');
    ocean.addColorStop(0.5, '#1d5da8');
    ocean.addColorStop(0.86, '#2a6cb5');
    ocean.addColorStop(1, '#86aed4');
    g.fillStyle = ocean;
    g.fillRect(0, 0, 1024, 512);
    function X(lon) { return (lon + 180) / 360 * 1024; }
    function Y(lat) { return (90 - lat) / 180 * 512; }
    function land(pts, fill) {
      g.fillStyle = fill;
      g.beginPath();
      pts.forEach(function (pt, i) {
        if (i === 0) g.moveTo(X(pt[0]), Y(pt[1])); else g.lineTo(X(pt[0]), Y(pt[1]));
      });
      g.closePath(); g.fill();
    }
    function blob(lon, lat, rx, ry, fill) {
      g.fillStyle = fill;
      g.beginPath(); g.ellipse(X(lon), Y(lat), rx, ry, 0, 0, Math.PI * 2); g.fill();
    }
    // North America + Greenland
    land([[-168,66],[-140,70],[-125,72],[-108,68],[-95,79],[-86,69],[-80,73],[-76,67],[-65,60],[-56,52],[-64,45],[-70,42],[-74,38],[-76,33],[-80,31],[-81,25],[-84,30],[-89,29],[-94,29],[-97,26],[-96,21],[-94,18],[-90,20],[-87,21],[-90,14],[-84,9],[-79,9],[-83,15],[-89,14],[-93,15],[-98,16],[-103,19],[-106,23],[-110,24],[-114,29],[-118,33],[-122,37],[-124,46],[-130,54],[-140,60],[-156,58],[-166,60]], '#4d7d3c');
    land([[-46,60],[-32,68],[-22,70],[-28,80],[-52,79],[-58,71],[-53,62]], '#7d9b6d');
    // South America
    land([[-79,9],[-72,12],[-64,10],[-55,6],[-50,0],[-44,-3],[-35,-8],[-39,-14],[-40,-21],[-48,-27],[-52,-33],[-58,-39],[-62,-41],[-65,-46],[-67,-51],[-69,-54],[-71,-54],[-73,-49],[-73,-42],[-73,-36],[-71,-29],[-70,-19],[-75,-15],[-79,-8],[-81,-4],[-80,1],[-77,4]], '#527f42');
    // Africa
    land([[-17,15],[-11,28],[-6,34],[9,37],[19,32],[30,31],[33,27],[36,22],[39,20],[43,12],[48,11],[51,12],[46,4],[41,-3],[40,-11],[38,-19],[35,-25],[32,-30],[26,-34],[20,-35],[17,-29],[15,-22],[13,-12],[12,-6],[9,-1],[9,4],[-8,5],[-13,8],[-17,12]], '#5d8a46');
    // Eurasia: Europe, Russia, Arabia, India, SE Asia, China, Siberia
    land([[-9,37],[-9,43],[-2,48],[0,51],[5,53],[8,56],[12,56],[18,56],[21,59],[24,60],[28,65],[30,69],[41,68],[52,68],[63,69],[73,72],[83,73],[93,76],[103,77],[113,74],[123,73],[133,71],[143,72],[153,70],[163,69],[173,66],[178,64],[178,61],[162,59],[157,53],[150,50],[142,49],[141,44],[140,39],[136,35],[131,33],[128,30],[122,29],[120,25],[114,22],[109,19],[108,13],[106,8],[103,5],[100,8],[98,13],[95,16],[92,15],[90,22],[87,20],[84,18],[80,15],[77,8],[76,10],[73,16],[71,21],[67,24],[61,25],[57,26],[52,28],[49,29],[48,26],[51,24],[55,24],[58,22],[57,20],[55,17],[52,15],[45,12],[43,12],[42,15],[39,20],[36,24],[35,28],[33,29],[36,33],[33,36],[30,36],[27,37],[23,36],[19,40],[15,38],[12,40],[10,44],[7,44],[3,42],[0,39],[-2,37]], '#557f3e');
    // Indonesia: Sumatra, Borneo, Java, Sulawesi, Papua
    land([[95,5],[100,1],[104,-3],[106,-6],[103,-5],[99,1],[96,4]], '#4d7d3c');
    land([[109,1],[112,3],[116,5],[119,2],[117,-2],[113,-3],[110,-1]], '#4d7d3c');
    land([[106,-6],[110,-6],[114,-7],[114,-9],[109,-8],[106,-7]], '#557f3e');
    land([[119,0],[121,1],[120,-2],[119,-1]], '#4d7d3c');
    land([[131,-1],[136,-2],[141,-3],[141,-8],[136,-7],[132,-4]], '#527f42');
    // Australia
    land([[113,-22],[114,-29],[115,-34],[119,-35],[125,-33],[130,-32],[133,-32],[136,-35],[138,-36],[140,-38],[144,-38],[147,-39],[150,-37],[153,-31],[153,-25],[151,-20],[148,-14],[145,-11],[142,-11],[142,-15],[140,-18],[139,-20],[136,-15],[135,-12],[132,-11],[129,-13],[125,-15],[121,-18],[117,-20]], '#5d8a46');
    // Deserts: Sahara, Arabia, central Australia, Gobi
    blob(18, 22, 130, 34, 'rgba(196,164,110,0.85)');
    blob(45, 24, 42, 20, 'rgba(196,164,110,0.8)');
    blob(134, -25, 52, 20, 'rgba(190,156,102,0.75)');
    blob(88, 42, 60, 16, 'rgba(186,158,110,0.6)');
    blob(-112, 38, 34, 14, 'rgba(190,156,102,0.55)');
    blob(-68, -24, 22, 26, 'rgba(190,156,102,0.5)');
    // Dark forest heartlands
    blob(-63, -4, 44, 16, 'rgba(38,84,40,0.55)');
    blob(24, 2, 30, 14, 'rgba(38,84,40,0.5)');
    blob(112, 48, 90, 15, 'rgba(52,94,48,0.45)');
    // Polar ice with jagged edges
    const rngI = SG.makeRng(777);
    g.fillStyle = '#eef4f8';
    g.beginPath(); g.moveTo(0, 0);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, Y(81 - rngI() * 4));
    g.lineTo(1024, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, 512);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, Y(-73 - rngI() * 5));
    g.lineTo(1024, 512); g.closePath(); g.fill();
    return new THREE.CanvasTexture(c);
  }
  function cloudTexture() {
    // Soft weather: hundreds of small blurred vapour blobs, gathered into
    // swirling storm bands like a real planet's cloud decks.
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    const rng = SG.makeRng(555);
    function puff(x, y, r, a) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,' + a + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 240; i++) {
      puff(rng() * 1024, rng() * 512, 8 + rng() * 30, 0.05 + rng() * 0.13);
    }
    for (let band = 0; band < 7; band++) {
      const by = 40 + band * 66 + rng() * 22;
      for (let i = 0; i < 26; i++) {
        puff((i / 26) * 1024 + rng() * 30, by + Math.sin(i * 0.7 + band) * 13 + rng() * 10, 14 + rng() * 26, 0.08 + rng() * 0.12);
      }
    }
    return new THREE.CanvasTexture(c);
  }
  function lavaTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#300f04';
    g.fillRect(0, 0, 512, 256);
    const rng = SG.makeRng(909);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(12,4,2,0.5)';
      g.beginPath();
      g.ellipse(rng() * 512, rng() * 256, 20 + rng() * 60, 10 + rng() * 26, rng() * 3, 0, 7);
      g.fill();
    }
    g.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      let x = rng() * 512, y = rng() * 256;
      g.strokeStyle = i % 3 ? '#ff7a2e' : '#ffb347';
      g.lineWidth = 1.4 + rng() * 2.4;
      g.shadowColor = '#ff6a1a';
      g.shadowBlur = 9;
      g.beginPath();
      g.moveTo(x, y);
      const segs = 3 + (rng() * 4 | 0);
      for (let k = 0; k < segs; k++) { x += (rng() - 0.5) * 90; y += (rng() - 0.5) * 44; g.lineTo(x, y); }
      g.stroke();
    }
    g.shadowBlur = 0;
    return new THREE.CanvasTexture(c);
  }
  function bandTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const bands = ['#e8dcc0', '#c9b489', '#93a9c8', '#d8c491', '#aebfd6', '#c9b489', '#e3d5ae', '#7d94b8'];
    let y = 0;
    const rng = SG.makeRng(31337);
    let i = 0;
    while (y < 256) {
      const h = 14 + rng() * 30;
      g.fillStyle = bands[i % bands.length];
      g.fillRect(0, y, 512, h + 1);
      y += h; i++;
    }
    return new THREE.CanvasTexture(c);
  }
  let backdropWorld = null;
  let backdropClouds = null;
  (function buildBackdropWorld() {
    const r = 330;
    const world = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32),
      new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.85 }));
    world.position.copy(stationBerth).add(new THREE.Vector3(0, -382, 0));
    world.rotation.set(-1.9, 2.6, 0);
    scene.add(world);
    backdropWorld = world;
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 40, 28),
      new THREE.MeshStandardMaterial({ map: cloudTexture(), transparent: true, opacity: 0.38, depthWrite: false }));
    clouds.position.copy(world.position);
    clouds.rotation.copy(world.rotation);
    scene.add(clouds);
    backdropClouds = clouds;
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
    const lavaTex = lavaTexture();
    const lava = new THREE.Mesh(new THREE.SphereGeometry(46, 40, 28),
      new THREE.MeshStandardMaterial({ map: lavaTex, emissiveMap: lavaTex, emissive: 0xff5a1a, emissiveIntensity: 0.55, roughness: 0.95 }));
    lava.position.copy(B).addScaledVector(n, -560).addScaledVector(side, 335).add(new THREE.Vector3(0, 130, 0));
    scene.add(lava);
    const lavaGlow = new THREE.Mesh(new THREE.SphereGeometry(46 * 1.12, 32, 22),
      new THREE.MeshBasicMaterial({ color: 0xff7a2e, transparent: true, opacity: 0.16, side: THREE.BackSide, fog: false }));
    lavaGlow.position.copy(lava.position);
    scene.add(lavaGlow);
    const ringed = new THREE.Mesh(new THREE.SphereGeometry(38, 40, 28),
      new THREE.MeshStandardMaterial({ map: bandTexture(), roughness: 0.85 }));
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
    planetBodies.forEach(function (g) {
      g.rotation.y += g.userData.spin * dt;
      // Real revolution: every world travels its orbit, and everything that
      // navigates by planet (flight, the orbit map, landing) follows it live.
      const pl = g.userData.planet;
      pl.orbit.angle += g.userData.omega * dt;
      g.position.set(Math.cos(pl.orbit.angle) * pl.orbit.dist, g.userData.yOff, Math.sin(pl.orbit.angle) * pl.orbit.dist);
      pl.spacePos.copy(g.position);
    });
    if (belt) belt.rotation.y += dt * 0.004;
    sun.rotation.y += dt * 0.01;
    if (backdropWorld) {
      backdropWorld.rotation.y += dt * 0.004;
      backdropClouds.rotation.y += dt * 0.0058;
    }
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
    if (fromSun > 4800) { ship.position.setLength(4800); vel.multiplyScalar(0.4); }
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
      ship.position.copy(dockWorld()).addScaledVector(n, 80).add(side).add(new THREE.Vector3(0, -4, 0));
      const toStation = stationBerth.clone().sub(ship.position).normalize();
      yaw = Math.atan2(toStation.x, toStation.z) + 0.35;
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
