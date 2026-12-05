// station.js — inside Stasiun Nusantara: a bright, walkable orbital station with an
// airlock that breathes open, a holo table of the seven worlds, three working
// terminals (fuel, repair, mission), an artifact display that fills as the
// expedition collects, and a living crew — Komandan Sari, Teknisi Bimo, Dr. Laras,
// the patrolling Kadet Raka, and the little cleaning robot SAPU-1.
'use strict';

window.SG = window.SG || {};

SG.station = (function () {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1420);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 300);
  let astronaut = null;
  let phase = 'idle'; // enter | explore | exit
  let phaseT = 0;
  let onGone = null;
  let camYaw = 0.4, camPitch = 0.34;
  let walkCycle = 0;
  let elapsed = 0;
  const npcs = [];
  let sapu = null;
  let holo = null;
  let doorL = null, doorR = null, doorOpen = 0;
  const leds = [];
  const caseGems = [];
  const obstacles = [];
  const terminalScreens = {};
  let ledger = { minerals: 0, artifacts: 0, fuel: 0 };
  const V = new THREE.Vector3();

  // Bright, welcoming light — the first interior build elsewhere was nearly black;
  // this one is lit like a place people actually live in.
  scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x2a1c0d, 1.3));
  scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  const ceilLight = new THREE.DirectionalLight(0xcfe0ff, 0.85);
  ceilLight.position.set(6, 18, 4);
  scene.add(ceilLight);
  ceilLight.castShadow = true;
  ceilLight.shadow.mapSize.set(2048, 2048);
  ceilLight.shadow.camera.left = -26;
  ceilLight.shadow.camera.right = 26;
  ceilLight.shadow.camera.top = 26;
  ceilLight.shadow.camera.bottom = -26;
  ceilLight.shadow.camera.near = 1;
  ceilLight.shadow.camera.far = 45;
  ceilLight.shadow.bias = -0.0004;
  scene.add(ceilLight.target);
  const keyLight = new THREE.PointLight(0xfff2d8, 1.5, 90);
  keyLight.position.set(0, 8.4, 0);
  scene.add(keyLight);
  const fillA = new THREE.PointLight(0x9fd8ef, 0.8, 60);
  fillA.position.set(-14, 6, -12);
  scene.add(fillA);
  const fillB = new THREE.PointLight(0xffd9a0, 0.7, 60);
  fillB.position.set(14, 6, 10);
  scene.add(fillB);

  const wallMat = SG.world.mat(0x35424f, { roughness: 0.6, metalness: 0.15 });
  const floorMat = SG.world.mat(0x232f3d, { roughness: 0.5, metalness: 0.1 });

  function textScreen(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext('2d');
    draw(g, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex }));
    m.userData.redraw = function (drawFn) {
      const g2 = c.getContext('2d');
      drawFn(g2, c.width, c.height);
      tex.needsUpdate = true;
    };
    return m;
  }
  function screenBase(g, w, h, title, color) {
    g.fillStyle = '#06121f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = color;
    g.font = '700 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(title, w / 2, 52);
    g.textAlign = 'left';
    g.font = '400 27px system-ui, sans-serif';
    g.fillStyle = '#d8ecf7';
  }

  function obstacle(x, z, r) { obstacles.push({ x: x, z: z, r: r }); }
  function collide(p, rad) {
    const d = Math.hypot(p.x, p.z);
    const max = 22.6 - rad;
    if (d > max) { p.x *= max / d; p.z *= max / d; }
    obstacles.forEach(function (o) {
      const dx = p.x - o.x, dz = p.z - o.z;
      const dd = Math.hypot(dx, dz), min = o.r + rad;
      if (dd > 0.001 && dd < min) { p.x = o.x + dx / dd * min; p.z = o.z + dz / dd * min; }
    });
  }

  // ---- the room -------------------------------------------------------------------
  (function buildRoom() {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 40), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.14, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x2bd97a }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    scene.add(ring);
    // Glowing guide strips from the airlock to the holo table and the terminals.
    [[0, 11.5, 0], [-4.4, -7.6, 2.1], [5.2, -6.8, -2.3]].forEach(function (s) {
      const strip = SG.world.box(0.28, 0.04, 13, 0x2bd97a, { emissive: 0x2bd97a, emissiveIntensity: 0.7 });
      strip.position.set(s[0], 0.03, s[1]);
      strip.rotation.y = s[2];
      scene.add(strip);
    });
    const walls = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 9.5, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x35424f, roughness: 0.6, metalness: 0.15, side: THREE.BackSide }));
    walls.position.y = 4.75;
    scene.add(walls);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(24, 40), SG.world.mat(0x1b2634, { roughness: 0.8 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 9.5;
    scene.add(ceil);
    [7, 13.5, 20].forEach(function (r) {
      const lr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 44),
        new THREE.MeshBasicMaterial({ color: 0xcfe8ff }));
      lr.rotation.x = Math.PI / 2;
      lr.position.y = 9.3;
      scene.add(lr);
    });
    // Wall stripe and windows onto space.
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(23.9, 23.9, 0.9, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xe8622c, roughness: 0.5, side: THREE.BackSide }));
    stripe.position.y = 3.1;
    scene.add(stripe);
    for (let i = 0; i < 4; i++) {
      const a = 0.7 + i * 0.55;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6),
        new THREE.MeshBasicMaterial({ color: 0x0d2f52 }));
      win.position.set(Math.sin(a) * 23.7, 5.6, Math.cos(a) * 23.7);
      win.lookAt(0, 5.6, 0);
      scene.add(win);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7),
        new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.75 }));
      glow.position.set(Math.sin(a) * 23.6, 5.6, Math.cos(a) * 23.6);
      glow.lookAt(0, 5.6, 0);
      scene.add(glow);
    }
    // The airlock: a framed doorway at +Z with two sliding panels and a green lamp.
    const frame = SG.world.box(5.4, 6.4, 0.7, 0xb9c1ca, { roughness: 0.4, metalness: 0.4 });
    frame.position.set(0, 3.2, 23.6);
    scene.add(frame);
    doorL = SG.world.box(2.2, 5.6, 0.35, 0x9fd8ef, { roughness: 0.25, metalness: 0.2 });
    doorL.position.set(-1.15, 2.8, 23.1);
    scene.add(doorL);
    doorR = SG.world.box(2.2, 5.6, 0.35, 0x9fd8ef, { roughness: 0.25, metalness: 0.2 });
    doorR.position.set(1.15, 2.8, 23.1);
    scene.add(doorR);
    const lamp = SG.world.ball(0.22, 0x6ef2a8, { emissive: 0x2bd97a, emissiveIntensity: 1.5 });
    lamp.position.set(0, 6.9, 23.2);
    scene.add(lamp);
  })();

  // The holo table: the seven worlds circling their star, turning slowly.
  (function buildHolo() {
    holo = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 1.0, 18), SG.world.mat(0x39424e, { roughness: 0.4, metalness: 0.4 }));
    ped.position.y = 0.5;
    holo.add(ped);
    const star = SG.world.ball(0.42, 0xfff3b0, { emissive: 0xffdf80, emissiveIntensity: 1.3 });
    star.position.y = 2.2;
    holo.add(star);
    SG.PLANETS.forEach(function (p, i) {
      const m = SG.world.ball(0.2 + (i % 3) * 0.05, p.body.color, { emissive: p.body.color, emissiveIntensity: 0.35 });
      m.userData.orbit = { a: p.orbit.angle, d: 0.9 + i * 0.24, sp: 0.25 - i * 0.02 };
      holo.add(m);
      holo.userData['p' + i] = m;
    });
    scene.add(holo);
    obstacle(0, 0, 2.6);
  })();

  // A terminal: pedestal, tilted screen, and a status light. Screens redraw from the
  // ledger whenever the player docks or spends minerals.
  function buildTerminal(kind, x, z, ry, title, color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const ped = SG.world.box(1.5, 1.05, 0.6, 0x39424e, { roughness: 0.4, metalness: 0.4 });
    ped.position.y = 0.52;
    g.add(ped);
    const scr = textScreen(1.7, 1.15, function (gg, w, h) { screenBase(gg, w, h, title, color); });
    scr.position.set(0, 1.72, 0.1);
    scr.rotation.x = -0.28;
    g.add(scr);
    const lampM = SG.world.ball(0.09, color, { emissive: color, emissiveIntensity: 1.2 });
    lampM.position.set(0.62, 1.18, 0.32);
    g.add(lampM);
    scene.add(g);
    obstacle(x, z, 1.3);
    terminalScreens[kind] = scr;
    return g;
  }
  buildTerminal('mission', -8, -14.5, 0.5, 'MISSION TERMINAL', '#ffd75e');
  buildTerminal('fuel', 2, -17.5, 0.05, 'FUEL TERMINAL', '#6ef2a8');
  buildTerminal('repair', 11.5, -13, -0.55, 'REPAIR TERMINAL', '#7fc8ff');

  function drawTerminals() {
    terminalScreens.mission.userData.redraw(function (g, w, h) {
      screenBase(g, w, h, 'MISSION TERMINAL', '#ffd75e');
      g.fillText('Artifacts collected: ' + ledger.artifacts + ' / 7', 36, 130);
      g.fillText(ledger.artifacts >= 5 ? 'Return requirement MET —' : 'Bring 5 artifacts to', 36, 178);
      g.fillText(ledger.artifacts >= 5 ? 'the expedition may be closed.' : 'close the expedition.', 36, 222);
      g.fillText('Press E to close the mission', 36, 292);
      g.fillText('once the requirement is met.', 36, 336);
    });
    terminalScreens.fuel.userData.redraw(function (g, w, h) {
      screenBase(g, w, h, 'FUEL TERMINAL', '#6ef2a8');
      g.fillText('Trade 10 minerals → +40 FUEL', 36, 130);
      g.fillText('Your minerals: ' + ledger.minerals, 36, 178);
      g.fillText('Ship fuel: ' + Math.round(ledger.fuel) + '%', 36, 222);
      g.fillText('Press E to trade.', 36, 292);
    });
    terminalScreens.repair.userData.redraw(function (g, w, h) {
      screenBase(g, w, h, 'REPAIR TERMINAL', '#7fc8ff');
      g.fillText('Trade 8 minerals → full', 36, 130);
      g.fillText('repair + 20 reserve FUEL.', 36, 178);
      g.fillText('Your minerals: ' + ledger.minerals, 36, 222);
      g.fillText('Press E to hire', 36, 292);
      g.fillText('Technician Bimo.', 36, 336);
    });
  }

  // The sector map: one great screen with the seven worlds at their chart berths.
  (function buildMapScreen() {
    const scr = textScreen(9.5, 5.2, function (g, w, h) {
      g.fillStyle = '#050d18';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(127,200,255,0.5)'; g.lineWidth = 3;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#9fd8ef';
      g.font = '700 26px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('SECTOR MAP — SEVEN WORLDS', w / 2, 38);
      const cx = w / 2, cy = h / 2 + 16;
      g.fillStyle = '#fff3b0';
      g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
      SG.PLANETS.forEach(function (p) {
        const x = cx + Math.cos(p.orbit.angle) * p.orbit.dist * 0.155;
        const y = cy + Math.sin(p.orbit.angle) * p.orbit.dist * 0.155;
        g.fillStyle = '#' + p.body.color.toString(16).padStart(6, '0');
        g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
        g.fillStyle = '#dfeaf2';
        g.font = '19px system-ui, sans-serif';
        g.fillText(p.name, x, y + 30);
      });
      g.fillStyle = '#6ef2a8';
      g.fillText('▲ NUSANTARA STATION', cx - 130, cy - 74);
    });
    scr.position.set(0, 4.6, -23.4);
    scene.add(scr);
  })();

  // The crew announcement board by the airlock.
  (function buildBoard() {
    const scr = textScreen(3.6, 2.6, function (g, w, h) {
      g.fillStyle = '#171106';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffb84d'; g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffb84d';
      g.font = '700 30px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('ANNOUNCEMENT BOARD', w / 2, 46);
      g.textAlign = 'left';
      g.fillStyle = '#ffe9c4';
      g.font = '24px system-ui, sans-serif';
      const lines = [
        '• Piket dok: Raka (pagi) — Bimo (malam)',
        '• Panen hidroponik hari Jumat — Dr. Laras',
        '• DILARANG jajan di dalam stasiun — Sari',
        '• Artefak ke-5 terkumpul = pesta di kantin!',
        '• SAPU-1 mogok lagi? Lapor ke Bimo',
        '• Jendela observasi: hujan meteor 21.00'
      ];
      lines.forEach(function (t, i) { g.fillText(t, 26, 96 + i * 40); });
    });
    scr.position.set(6.8, 3.4, 22.6);
    scr.rotation.y = Math.PI + 0.5;
    scene.add(scr);
  })();

  // The artifact display: seven gem slots that light as the collection grows.
  (function buildCase() {
    const g = new THREE.Group();
    g.position.set(-15.5, 0, -9);
    g.rotation.y = 0.9;
    const ped = SG.world.box(4.6, 0.9, 1.1, 0x39424e, { roughness: 0.4, metalness: 0.4 });
    ped.position.y = 0.45;
    g.add(ped);
    const glass = SG.world.box(4.6, 1.5, 1.1, 0x9fd8ef, { roughness: 0.08, metalness: 0.05 });
    glass.material.transparent = true;
    glass.material.opacity = 0.22;
    glass.position.y = 1.65;
    g.add(glass);
    for (let i = 0; i < 7; i++) {
      const gem = SG.world.ball(0.26, SG.PLANETS[i].body.band, { emissive: SG.PLANETS[i].body.band, emissiveIntensity: 0.06 });
      gem.position.set(-1.8 + i * 0.6, 1.35, 0);
      g.add(gem);
      caseGems.push(gem);
    }
    scene.add(g);
    obstacle(-15.5, -9, 2.6);
  })();

  // Server racks with blinking lights, the crew cabin, hydroponics, telescope, cargo.
  (function buildFurniture() {
    for (let i = 0; i < 4; i++) {
      const rack = SG.world.box(1.1, 3.4, 2.2, 0x2c3644, { roughness: 0.5, metalness: 0.3 });
      const a = -0.5 + i * 0.34;
      rack.position.set(Math.sin(a) * 22.6, 1.7, Math.cos(a) * 22.6);
      rack.lookAt(0, 1.7, 0);
      scene.add(rack);
      obstacle(rack.position.x, rack.position.z, 1.7);
      for (let j = 0; j < 5; j++) {
        const led = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14),
          new THREE.MeshBasicMaterial({ color: j % 2 ? 0x6ef2a8 : 0xffb84d }));
        const off = new THREE.Vector3(0, 0.9 - j * 0.42, 1.12).applyEuler(rack.rotation);
        led.position.copy(rack.position).add(off);
        led.lookAt(led.position.clone().add(new THREE.Vector3(-rack.position.x, 0, -rack.position.z)));
        scene.add(led);
        leds.push({ m: led.material, ph: Math.random() * 9 });
      }
    }
    // Crew cabin: two bunk beds and a row of lockers on the -X wall.
    [-6, 1.5].forEach(function (z) {
      const bunk = new THREE.Group();
      bunk.position.set(-22.2, 0, z);
      [0.6, 1.9].forEach(function (y) {
        const bed = SG.world.box(3.4, 0.28, 1.7, 0x4a5a6a, { roughness: 0.7 });
        bed.position.y = y;
        bunk.add(bed);
        const pillow = SG.world.box(0.7, 0.16, 1.2, 0xe8ecf0, {});
        pillow.position.set(-1.2, y + 0.2, 0);
        bunk.add(pillow);
      });
      scene.add(bunk);
      obstacle(-22.2, z, 2.2);
    });
    for (let i = 0; i < 3; i++) {
      const locker = SG.world.box(0.8, 2.6, 1.0, 0x5d7a8a, { roughness: 0.5, metalness: 0.3 });
      locker.position.set(-23, 1.3, 6.5 + i * 1.3);
      scene.add(locker);
    }
    obstacle(-23, 7.8, 1.8);
    // Hydroponics: glowing growth tubes where Dr. Laras works.
    for (let i = 0; i < 3; i++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.1, 12),
        SG.world.mat(0x9fe8c8, { roughness: 0.15, metalness: 0.05 }));
      tube.material.transparent = true;
      tube.material.opacity = 0.5;
      tube.position.set(-19.5 + i * 1.8, 1.55, 9.5);
      scene.add(tube);
      const plant = SG.world.cone(0.4, 1.7, 6, 0x4ade80, { roughness: 1 });
      plant.position.set(tube.position.x, 1.3, 9.5);
      scene.add(plant);
      const bar = SG.world.box(1.2, 0.12, 0.3, 0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.9 });
      bar.position.set(tube.position.x, 3.3, 9.5);
      scene.add(bar);
    }
    obstacle(-17.7, 9.5, 2.6);
    // Telescope and observation bench under the windows.
    const scope = SG.world.buildNpcProp('observe', 0xa78bfa);
    scope.position.set(16.5, 0, 11);
    scope.rotation.y = -2.2;
    scene.add(scope);
    obstacle(16.5, 11, 1.4);
    const bench = SG.world.box(3.4, 0.5, 1.0, 0x4a5a6a, { roughness: 0.7 });
    bench.position.set(13.5, 0.25, 14.5);
    bench.rotation.y = -0.7;
    scene.add(bench);
    obstacle(13.5, 14.5, 1.8);
    // Cargo corner by the repair terminal.
    [[17, -6], [18.3, -4.6], [17.4, -7.6]].forEach(function (p, i) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12),
        SG.world.mat(i % 2 ? 0xe8622c : 0x5d7a8a, { roughness: 0.5, metalness: 0.3 }));
      barrel.position.set(p[0], 0.75, p[1]);
      scene.add(barrel);
    });
    obstacle(17.6, -6, 2.0);
    const unit = SG.world.buildNpcProp('repair', 0x38bdf8);
    unit.position.set(13.8, 0, -10.6);
    unit.rotation.y = -0.8;
    scene.add(unit);
    obstacle(13.8, -10.6, 1.5);
  })();

  // ---- the lived-in layer: briefing ring, lounge, planters, screens, drone ----
  let drone = null;
  let moteField = null;
  (function buildContent() {
    // A wide teal carpet grounds the room's centre.
    const rug = new THREE.Mesh(new THREE.CircleGeometry(6.6, 36), SG.world.mat(0x175263, { roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.02;
    scene.add(rug);
    // The briefing ring: a ring table around the holo pedestal, with stools.
    const tableMat = SG.world.mat(0x46586a, { roughness: 0.35, metalness: 0.5 });
    const tableTop = new THREE.Mesh(new THREE.RingGeometry(3.05, 4.7, 40), tableMat);
    tableTop.rotation.x = -Math.PI / 2;
    tableTop.position.y = 1.04;
    tableTop.material.side = THREE.DoubleSide;
    scene.add(tableTop);
    const tableEdge = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.07, 8, 44), tableMat);
    tableEdge.rotation.x = Math.PI / 2;
    tableEdge.position.y = 1.04;
    scene.add(tableEdge);
    for (let li = 0; li < 6; li++) {
      const la = li / 6 * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 8), tableMat);
      leg.position.set(Math.cos(la) * 3.9, 0.5, Math.sin(la) * 3.9);
      scene.add(leg);
      const stool = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.13, 14),
        SG.world.mat(li % 2 ? 0xe8622c : 0x2e7d6b, { roughness: 0.8 }));
      seat.position.y = 0.64;
      stool.add(seat);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.6, 8), tableMat);
      stem.position.y = 0.31;
      stool.add(stem);
      stool.position.set(Math.cos(la + 0.5) * 5.6, 0, Math.sin(la + 0.5) * 5.6);
      scene.add(stool);
    }
    // Table props: mugs, datapads and a little plant, left by the crew.
    [[3.9, 0.4], [4.1, 2.5], [3.7, 4.4]].forEach(function (tp, i) {
      const px = Math.cos(tp[1]) * tp[0], pz = Math.sin(tp[1]) * tp[0];
      if (i === 0) {
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.15, 10), SG.world.mat(0xf2ede1, { roughness: 0.4 }));
        mug.position.set(px, 1.13, pz);
        scene.add(mug);
      } else if (i === 1) {
        const pad = SG.world.box(0.52, 0.03, 0.36, 0x1d2733, { roughness: 0.3, metalness: 0.4 });
        pad.position.set(px, 1.08, pz);
        pad.rotation.y = 0.7;
        scene.add(pad);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.28),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
        glow.rotation.x = -Math.PI / 2;
        glow.rotation.z = 0.7;
        glow.position.set(px, 1.1, pz);
        scene.add(glow);
      } else {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.18, 10), SG.world.mat(0xb56545, { roughness: 0.8 }));
        pot.position.set(px, 1.14, pz);
        scene.add(pot);
        const leaf = SG.world.cone(0.13, 0.34, 6, 0x4ade80, { roughness: 1 });
        leaf.position.set(px, 1.38, pz);
        scene.add(leaf);
      }
    });
    obstacle(0, 0, 5.9);
    // Lounge corner: two sofas facing the holo, side rugs and side tables.
    [-1, 1].forEach(function (sd) {
      const sofa = new THREE.Group();
      const fabric = SG.world.mat(0x2e7d6b, { roughness: 0.95 });
      const frameM = SG.world.mat(0x2c3644, { roughness: 0.6 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.5, 1.15), fabric);
      base.position.y = 0.32;
      sofa.add(base);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.26), fabric);
      back.position.set(0, 0.85, -0.46);
      sofa.add(back);
      [-1.28, 1.28].forEach(function (ax) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 1.15), frameM);
        arm.position.set(ax, 0.62, 0);
        sofa.add(arm);
      });
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.85), SG.world.mat(0xe8622c, { roughness: 0.9 }));
      cushion.position.set(0, 0.62, 0.05);
      sofa.add(cushion);
      sofa.position.set(sd * 8.8, 0, 5.5);
      sofa.rotation.y = sd > 0 ? -2.25 : 2.25;
      scene.add(sofa);
      obstacle(sd * 8.8, 5.5, 1.9);
      const side = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.55, 12), frameM);
      side.position.set(sd * 11.6, 0.28, 7.6);
      scene.add(side);
      const lampBall = SG.world.ball(0.13, 0xffd9a0, { emissive: 0xffb84d, emissiveIntensity: 1.4 });
      lampBall.position.set(sd * 11.6, 0.95, 7.6);
      scene.add(lampBall);
    });
    // Planters: leafy green at mid-room, where the light falls.
    [0.6, 1.5, 3.6, 4.5].forEach(function (pa) {
      const px = Math.cos(pa) * 11.5, pz = Math.sin(pa) * 11.5;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.44, 0.72, 12), SG.world.mat(0xb56545, { roughness: 0.8 }));
      pot.position.set(px, 0.36, pz);
      scene.add(pot);
      const bushM = SG.world.mat(0x3f9e4d, { roughness: 1, emissive: 0x1a5c2a, emissiveIntensity: 0.25 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), bushM);
      b1.position.set(px, 1.05, pz);
      scene.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), bushM);
      b2.position.set(px + 0.3, 1.35, pz + 0.15);
      scene.add(b2);
      obstacle(px, pz, 1.0);
    });
    // Flanking screens beside the sector map: the crew roster and live Earth.
    const roster = textScreen(3.6, 2.5, function (g, w, h) {
      g.fillStyle = '#0b1524'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6ef2a8'; g.font = 'bold ' + Math.round(h * 0.11) + 'px monospace';
      g.fillText('CREW — NUSANTARA', w * 0.06, h * 0.18);
      g.fillStyle = '#cfe8ff'; g.font = Math.round(h * 0.085) + 'px monospace';
      ['SARI — COMMANDER', 'BIMO — ENGINEER', 'LARAS — BOTANIST', 'RAKA — PILOT', 'SAPU-1 — CLEANING'].forEach(function (t, i) {
        g.fillText(t, w * 0.06, h * (0.36 + i * 0.13));
      });
    });
    roster.position.set(-7.55, 4.5, -22.0);
    roster.rotation.y = 0.33;
    scene.add(roster);
    const earth = textScreen(3.6, 2.5, function (g, w, h) {
      g.fillStyle = '#04101f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let si = 0; si < 60; si++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      const cx = w / 2, cy = h * 0.52, r = h * 0.34;
      const og = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
      og.addColorStop(0, '#57a8f0'); og.addColorStop(1, '#1f6fd2');
      g.fillStyle = og;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#57b84a';
      [[-0.35, -0.2, 0.34], [0.3, 0.25, 0.28], [0.05, -0.45, 0.2]].forEach(function (b) {
        g.beginPath(); g.arc(cx + b[0] * r, cy + b[1] * r, b[2] * r, 0, Math.PI * 2); g.fill();
      });
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, r * 0.7, 0.4, 1.6); g.stroke();
      g.fillStyle = '#bfe3ff'; g.font = 'bold ' + Math.round(h * 0.09) + 'px monospace';
      g.fillText('EARTH — LIVE FEED', w * 0.06, h * 0.14);
    });
    earth.position.set(7.55, 4.5, -22.0);
    earth.rotation.y = -0.33;
    scene.add(earth);
    // Pendant lamps hanging over the briefing ring.
    for (let pi = 0; pi < 6; pi++) {
      const pa = pi / 6 * Math.PI * 2 + 0.3;
      const px = Math.cos(pa) * 8.5, pz = Math.sin(pa) * 8.5;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6), SG.world.mat(0x222222, {}));
      cord.position.set(px, 8.65, pz);
      scene.add(cord);
      const shade = SG.world.cone(0.44, 0.34, 12, 0xe8622c, { roughness: 0.4, metalness: 0.4 });
      shade.position.set(px, 7.72, pz);
      scene.add(shade);
      const bulb = SG.world.ball(0.13, 0xfff3d6, { emissive: 0xffdf9e, emissiveIntensity: 1.8 });
      bulb.position.set(px, 7.6, pz);
      scene.add(bulb);
    }
    // A patrol drone circling the holo table on its endless rounds.
    drone = new THREE.Group();
    const dBody = SG.world.ball(0.28, 0xf2ede1, { roughness: 0.35, metalness: 0.3 });
    dBody.scale.set(1, 0.82, 1);
    drone.add(dBody);
    const dEye = SG.world.ball(0.1, 0x67e8f9, { emissive: 0x67e8f9, emissiveIntensity: 1.6 });
    dEye.position.set(0, 0.02, 0.22);
    drone.add(dEye);
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 24), SG.world.mat(0x46586a, { metalness: 0.7, roughness: 0.3 }));
    dRing.rotation.x = Math.PI / 2;
    drone.add(dRing);
    drone.position.set(6.8, 2.7, 0);
    scene.add(drone);
    // Dust motes drifting in the lamplight.
    const moteCount = 130;
    const motePos = new Float32Array(moteCount * 3);
    for (let mi = 0; mi < moteCount; mi++) {
      const ma = Math.random() * Math.PI * 2, md = Math.random() * 20;
      motePos[mi * 3] = Math.cos(ma) * md;
      motePos[mi * 3 + 1] = 0.3 + Math.random() * 7.5;
      motePos[mi * 3 + 2] = Math.sin(ma) * md;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteTex = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g2 = c.getContext('2d');
      const gr = g2.createRadialGradient(16, 16, 1, 16, 16, 15);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr;
      g2.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })();
    moteField = new THREE.Points(moteGeo, new THREE.PointsMaterial({
      color: 0xcfe8ff, size: 0.16, map: moteTex, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    scene.add(moteField);
  })();

  // ---- the crew -------------------------------------------------------------------
  const POSTS = {
    mission: { x: -6.2, z: -12.2, ry: 2.6, act: 'observe' },
    repair: { x: 12.6, z: -11.2, ry: -2.4, act: 'repair' },
    hydro: { x: -17.4, z: 7.6, ry: 1.9, act: 'garden' },
    patrol: { x: 10, z: 12, ry: 0, act: 'patrol' }
  };
  SG.STATION_CREW.forEach(function (def) {
    const post = POSTS[def.post];
    const fig = SG.world.buildAstronaut(def.accent);
    fig.position.set(post.x, 0, post.z);
    fig.rotation.y = post.ry;
    const label = SG.world.buildLabel(def.name, def.role, 'rgba(255,255,255,0.9)');
    label.position.y = 2.85;
    fig.add(label);
    const tool = SG.world.buildNpcTool(def.act);
    tool.position.set(0.3, -0.72, 0.12);
    fig.userData.arms[1].add(tool);
    scene.add(fig);
    npcs.push({
      def: def, fig: fig, act: def.act, home: new THREE.Vector3(post.x, 0, post.z),
      ry: post.ry, wp: 0, wpT: Math.random() * 4, wave: 0, cycle: Math.random() * 9,
      waypoints: def.post === 'patrol'
        ? [new THREE.Vector3(10, 0, 12), new THREE.Vector3(-10, 0, 13), new THREE.Vector3(-13, 0, -6), new THREE.Vector3(8, 0, -8)]
        : null
    });
  });
  // SAPU-1, the cleaning robot: a dome on a drum, roaming the deck forever.
  (function buildSapu() {
    sapu = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.7, 14), SG.world.mat(0xe8b93c, { roughness: 0.4, metalness: 0.3 }));
    body.position.y = 0.42;
    sapu.add(body);
    const dome = SG.world.ball(0.4, 0x9fd8ef, { roughness: 0.15 });
    dome.position.y = 0.85;
    sapu.add(dome);
    const eye = SG.world.ball(0.09, 0x2bd97a, { emissive: 0x2bd97a, emissiveIntensity: 1.3 });
    eye.position.set(0, 0.55, 0.58);
    sapu.add(eye);
    const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.1, 14), SG.world.mat(0x39424e, { roughness: 0.9 }));
    brush.position.y = 0.06;
    sapu.add(brush);
    sapu.position.set(6, 0, 6);
    sapu.userData = { brush: brush, target: new THREE.Vector3(-6, 0, 10), wait: 0 };
    scene.add(sapu);
  })();

  astronaut = SG.world.buildAstronaut();
  astronaut.visible = false;
  scene.add(astronaut);

  function swing(fig, t, amount) {
    const u = fig.userData;
    const s = Math.sin(t) * amount;
    u.legs[0].rotation.x = s; u.legs[1].rotation.x = -s;
    u.arms[0].rotation.x = -s * 0.8; u.arms[1].rotation.x = s * 0.8;
  }
  function faceTo(fig, x, z) {
    fig.rotation.y = Math.atan2(x - fig.position.x, z - fig.position.z);
  }

  // ---- flow -------------------------------------------------------------------------
  function enter(snapshot, gone) {
    ledger = snapshot;
    onGone = gone;
    drawTerminals();
    caseGems.forEach(function (gem, i) {
      const on = i < ledger.artifacts;
      gem.material.emissiveIntensity = on ? 1.1 : 0.06;
    });
    astronaut.visible = true;
    astronaut.position.set(0, 0, 20.5);
    astronaut.rotation.y = Math.PI;
    phase = 'enter';
    phaseT = 0;
    doorOpen = 0;
    camYaw = 0.4;
  }
  // For screenshots: skip the airlock walk and stand mid-deck facing the holo
  // table and the terminal wall, camera settled behind the astronaut.
  function stageInterior() {
    phase = 'explore';
    astronaut.position.set(3.5, 0, 7.5);
    astronaut.rotation.y = Math.PI;
    camYaw = Math.PI;
    camPitch = 0.34;
    camPos.set(3.5, 4.4, 16.5);
    camera.position.copy(camPos);
    camera.lookAt(astronaut.position.x, astronaut.position.y + 1.6, astronaut.position.z);
  }
  function beginExit() {
    if (phase !== 'explore') return;
    phase = 'exit';
    phaseT = 0;
  }

  const TERMINALS = [
    { kind: 'mission', x: -8, z: -14.5 },
    { kind: 'fuel', x: 2, z: -17.5 },
    { kind: 'repair', x: 11.5, z: -13 }
  ];
  function nearInteract() {
    if (phase !== 'explore') return null;
    const p = astronaut.position;
    for (let i = 0; i < TERMINALS.length; i++) {
      const t = TERMINALS[i];
      if (Math.hypot(p.x - t.x, p.z - t.z) < 3.4) return { type: 'terminal', kind: t.kind };
    }
    let best = null, bd = 3.4;
    npcs.forEach(function (n) {
      const d = Math.hypot(p.x - n.fig.position.x, p.z - n.fig.position.z);
      if (d < bd) { bd = d; best = n; }
    });
    if (best) return { type: 'npc', npc: best };
    if (Math.hypot(p.x, p.z - 21.5) < 4.2) return { type: 'airlock' };
    return null;
  }
  function setLedger(snapshot) {
    ledger = snapshot;
    drawTerminals();
    caseGems.forEach(function (gem, i) {
      gem.material.emissiveIntensity = i < ledger.artifacts ? 1.1 : 0.06;
    });
  }

  // ---- per-frame ----------------------------------------------------------------------
  function updateNpc(n, dt) {
    const fig = n.fig;
    const toPlayer = astronaut.visible
      ? Math.hypot(astronaut.position.x - fig.position.x, astronaut.position.z - fig.position.z)
      : 99;
    if (toPlayer < 4.6) {
      // Stop work, turn to the visitor, wave hello.
      faceTo(fig, astronaut.position.x, astronaut.position.z);
      n.wave = Math.min(n.wave + dt * 3, 1);
      const u = fig.userData;
      u.arms[0].rotation.x = 0; u.arms[1].rotation.x = 0;
      u.arms[1].rotation.z = -2.4 - Math.sin(elapsed * 7) * 0.35 * n.wave;
      u.legs[0].rotation.x = 0; u.legs[1].rotation.x = 0;
      return;
    }
    n.wave = Math.max(n.wave - dt * 3, 0);
    fig.userData.arms[1].rotation.z *= 0.8;
    n.cycle += dt * 5;
    const u = fig.userData;
    if (n.act === 'patrol' && n.waypoints) {
      const target = n.waypoints[n.wp];
      const dx = target.x - fig.position.x, dz = target.z - fig.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6) {
        n.wpT -= dt;
        swing(fig, 0, 0);
        if (n.wpT <= 0) { n.wp = (n.wp + 1) % n.waypoints.length; n.wpT = 2 + Math.random() * 3; }
      } else {
        fig.position.x += dx / d * 2.1 * dt;
        fig.position.z += dz / d * 2.1 * dt;
        fig.rotation.y = Math.atan2(dx, dz);
        swing(fig, n.cycle, 0.5);
      }
      return;
    }
    fig.rotation.y += (n.ry - fig.rotation.y) * Math.min(1, dt * 3);
    if (n.act === 'repair') {
      u.arms[1].rotation.x = -0.9 + Math.sin(n.cycle * 1.7) * 0.4;
      u.arms[0].rotation.x = -0.4;
    } else if (n.act === 'garden') {
      u.arms[1].rotation.x = -0.7 + Math.sin(n.cycle * 1.3) * 0.22;
      fig.position.y = Math.abs(Math.sin(n.cycle * 0.65)) * 0.05;
    } else { // observe: idle sway, now and then a point at the sky
      u.arms[0].rotation.x = Math.sin(n.cycle * 0.5) * 0.12;
      u.arms[1].rotation.x = (Math.sin(n.cycle * 0.23) > 0.86) ? -2.6 : Math.sin(n.cycle * 0.5 + 2) * 0.12;
    }
  }

  function update(dt, input) {
    elapsed += dt;
    phaseT += dt;
    if (holo) {
      SG.PLANETS.forEach(function (p, i) {
        const m = holo.userData['p' + i];
        if (!m) return;
        const o = m.userData.orbit;
        const a = o.a + elapsed * o.sp;
        m.position.set(Math.cos(a) * o.d, 2.2 + Math.sin(elapsed * 0.8 + i) * 0.12, Math.sin(a) * o.d);
      });
    }
    leds.forEach(function (l) { l.m.color.setHex(Math.sin(elapsed * 3 + l.ph) > 0 ? 0x6ef2a8 : 0x1d3a2a); });
    if (drone) {
      const da = elapsed * 0.22;
      drone.position.set(Math.cos(da) * 6.8, 2.7 + Math.sin(elapsed * 1.3) * 0.25, Math.sin(da) * 6.8);
      drone.rotation.y = -da + Math.PI / 2;
    }
    if (moteField) moteField.rotation.y = elapsed * 0.008;
    npcs.forEach(function (n) { updateNpc(n, dt); });
    if (sapu) {
      const u = sapu.userData;
      u.brush.rotation.y += dt * 9;
      if (u.wait > 0) { u.wait -= dt; }
      else {
        const dx = u.target.x - sapu.position.x, dz = u.target.z - sapu.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.5) {
          u.wait = 1.2;
          u.target.set((Math.random() - 0.5) * 30, 0, (Math.random() - 0.5) * 30);
          collide(u.target, 1);
        } else {
          sapu.position.x += dx / d * 2.6 * dt;
          sapu.position.z += dz / d * 2.6 * dt;
          sapu.rotation.y = Math.atan2(dx, dz);
          collide(sapu.position, 0.9);
        }
      }
    }
    // Airlock doors breathe open while someone passes, shut otherwise.
    const wantDoor = (phase === 'enter' && phaseT < 2.6) || phase === 'exit' ? 1 : 0;
    doorOpen += (wantDoor - doorOpen) * Math.min(1, dt * 3.2);
    if (doorL) {
      doorL.position.x = -1.15 - doorOpen * 1.85;
      doorR.position.x = 1.15 + doorOpen * 1.85;
    }

    if (phase === 'enter') {
      const target = new THREE.Vector3(0, 0, 13.5);
      const d = astronaut.position.distanceTo(target);
      if (d > 0.3) {
        astronaut.position.lerp(target, Math.min(1, dt * 1.4));
        faceTo(astronaut, target.x, target.z);
        walkCycle += dt * 7;
        swing(astronaut, walkCycle, 0.5);
      } else {
        swing(astronaut, 0, 0);
        phase = 'explore';
      }
      fixedCam(dt, new THREE.Vector3(11, 5.5, 5), astronaut.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      return;
    }
    if (phase === 'exit') {
      const target = new THREE.Vector3(0, 0, 21.8);
      const d = astronaut.position.distanceTo(target);
      if (d > 0.3) {
        astronaut.position.lerp(target, Math.min(1, dt * 1.5));
        faceTo(astronaut, target.x, target.z);
        walkCycle += dt * 7;
        swing(astronaut, walkCycle, 0.5);
      } else if (onGone) {
        astronaut.visible = false;
        const cb = onGone;
        onGone = null;
        phase = 'idle';
        cb();
      }
      fixedCam(dt, new THREE.Vector3(-10, 5.5, 5), astronaut.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      return;
    }
    if (phase !== 'explore') return;

    camYaw -= (input.lookDX || 0) * 0.0045;
    camPitch = THREE.MathUtils.clamp(camPitch - (input.lookDY || 0) * 0.003, 0.08, 1.1);
    const speed = input.sprint ? 10.5 : 6.2;
    const f = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const st = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (f || st) {
      const ang = camYaw + Math.atan2(st, f);
      astronaut.position.x += Math.sin(ang) * speed * dt;
      astronaut.position.z += Math.cos(ang) * speed * dt;
      astronaut.rotation.y = ang;
      walkCycle += dt * (input.sprint ? 11 : 8.5);
      swing(astronaut, walkCycle, 0.5);
    } else swing(astronaut, 0, 0);
    collide(astronaut.position, 0.8);
    followCam(dt);
  }

  const camPos = new THREE.Vector3(10, 6, 18);
  // A fixed cinematic berth inside the room for the airlock walks: an orbiting camera
  // would swing through the walls and furniture of a 24 m room, so it stays put and
  // simply watches the astronaut cross the deck.
  function fixedCam(dt, pos, targetPos) {
    camPos.lerp(pos, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos);
    camera.lookAt(targetPos);
  }
  function followCam(dt) {
    V.set(
      astronaut.position.x - Math.sin(camYaw) * Math.cos(camPitch) * 9,
      astronaut.position.y + Math.sin(camPitch) * 9 + 1.1,
      astronaut.position.z - Math.cos(camYaw) * Math.cos(camPitch) * 9
    );
    const d = Math.hypot(V.x, V.z);
    if (d > 22.5) { V.x *= 22.5 / d; V.z *= 22.5 / d; }
    V.y = Math.min(V.y, 8.8);
    camPos.lerp(V, 1 - Math.pow(0.0005, dt));
    camera.position.copy(camPos);
    camera.lookAt(astronaut.position.x, astronaut.position.y + 1.6, astronaut.position.z);
  }

  return {
    scene: scene,
    camera: camera,
    enter: enter,
    stageInterior: stageInterior,
    beginExit: beginExit,
    update: update,
    nearInteract: nearInteract,
    setLedger: setLedger,
    isExploring: function () { return phase === 'explore'; }
  };
})();
