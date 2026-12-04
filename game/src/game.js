// game.js — the expedition controller: it owns the renderer, the keyboard and mouse,
// the resource ledger (fuel, oxygen, minerals, artifacts), the discovery log, the
// minimap, and the state machine that walks the player from the title screen to
// flight, landing, surface exploration, takeoff, and the expedition's end.
'use strict';

window.SG = window.SG || {};

(function () {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById('app').appendChild(renderer.domElement);

  const el = function (id) { return document.getElementById(id); };
  const hud = el('hud'), promptEl = el('prompt'), toastEl = el('toast');
  const objectiveEl = el('objective'), planetPanel = el('planet-panel');

  // ---- the ledger ---------------------------------------------------------------
  const S = {
    state: shot ? 'shot' : 'title',
    fuel: 100, o2: 100, minerals: 0, artifacts: 0,
    visited: new Set(), strandedT: 0, scoopLogged: false, winT: -1
  };
  function score() { return S.minerals * 10 + S.artifacts * 150 + S.visited.size * 25; }

  function addLog(text, cls) {
    const li = document.createElement('li');
    if (cls) li.className = cls;
    li.textContent = text;
    const list = el('log-list');
    list.insertBefore(li, list.firstChild);
    while (list.children.length > 9) list.removeChild(list.lastChild);
  }
  let toastTimer = 0;
  function toast(text, ms) {
    toastEl.textContent = text;
    toastEl.classList.remove('hidden');
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.style.opacity = '0';
      setTimeout(function () { toastEl.classList.add('hidden'); }, 350);
    }, ms || 2600);
  }
  function showPlanet(p) {
    el('p-name').textContent = p.name;
    el('p-kind').textContent = p.kind;
    el('p-fact').textContent = p.fact;
    planetPanel.classList.remove('hidden');
  }
  function setObjective(t) { objectiveEl.textContent = t; }
  function setPrompt(html) {
    if (!html) { promptEl.classList.add('hidden'); return; }
    promptEl.innerHTML = html;
    promptEl.classList.remove('hidden');
  }

  // ---- input ----------------------------------------------------------------------
  const keys = {};
  let lookDX = 0, lookDY = 0, dragging = false, lastX = 0, lastY = 0;
  let actQueued = false, refineQueued = false;
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'KeyE') actQueued = true;
    if (e.code === 'KeyR') refineQueued = true;
    if (e.code === 'KeyM') toggleMute();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  renderer.domElement.addEventListener('pointerdown', function (e) {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    lookDX += e.clientX - lastX;
    lookDY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointerup', function () { dragging = false; });

  function spaceInput() {
    return {
      thrust: !!keys.KeyW && S.fuel > 0, brake: !!keys.KeyS,
      left: !!(keys.KeyA || keys.ArrowLeft), right: !!(keys.KeyD || keys.ArrowRight),
      up: !!keys.ArrowUp, down: !!keys.ArrowDown,
      lookDX: lookDX, lookDY: lookDY
    };
  }
  function surfaceInput() {
    return {
      forward: !!(keys.KeyW || keys.ArrowUp), back: !!(keys.KeyS || keys.ArrowDown),
      left: !!(keys.KeyA || keys.ArrowLeft), right: !!(keys.KeyD || keys.ArrowRight),
      jump: !!keys.Space, sprint: !!(keys.ShiftLeft || keys.ShiftRight),
      lookDX: lookDX, lookDY: lookDY
    };
  }

  // ---- music controls ---------------------------------------------------------------
  function toggleMute() {
    const m = !SG.audio.isMuted();
    SG.audio.setMuted(m);
    el('btn-mute').textContent = m ? '✕' : '♪';
  }
  el('btn-mute').addEventListener('click', function () { SG.audio.unlock(); toggleMute(); });
  el('vol').addEventListener('input', function (e) { SG.audio.setVolume(e.target.value / 100); });

  // ---- flow ---------------------------------------------------------------------------
  el('btn-start').addEventListener('click', function () {
    SG.audio.unlock();
    SG.audio.ui();
    el('title').classList.add('hidden');
    hud.classList.remove('hidden');
    S.state = 'space';
    setObjective('Terbang mendekati planet, lalu tekan E untuk mendarat');
    addLog('Ekspedisi ULAR-1 dimulai — 7 planet menunggu.');
    addLog('Sasaran: bawa pulang ketujuh artefak.');
  });
  el('btn-restart').addEventListener('click', function () { location.reload(); });

  function endGame(win, title, text) {
    S.state = win ? 'win' : 'over';
    el('end-kicker').textContent = win ? 'EKSPEDISI SELESAI' : 'EKSPEDISI BERAKHIR';
    el('end-title').textContent = title;
    el('end-text').textContent = text;
    el('end').classList.remove('hidden');
  }

  let currentPlanet = null;
  function tryLand(p) {
    currentPlanet = p;
    S.state = 'landing';
    setPrompt(null);
    SG.surface.load(p);
    SG.surface.beginLanding(function () {
      S.state = 'surface';
      const first = !S.visited.has(p.id);
      S.visited.add(p.id);
      showPlanet(p);
      setObjective('Jelajahi ' + p.name + ' — temukan artefaknya: ' + p.yield.artifact);
      addLog('Mendarat di ' + p.name + ' (' + p.kind + ').');
      if (first) toast('Selamat datang di ' + p.name, 2400);
      SG.audio.scan();
    });
  }
  function tryTakeoff() {
    S.state = 'takeoff';
    setPrompt(null);
    SG.surface.beginTakeoff(function () {
      S.state = 'space';
      SG.space.placeNear(currentPlanet);
      planetPanel.classList.add('hidden');
      setObjective('Terbang mendekati planet, lalu tekan E untuk mendarat');
      addLog('Lepas landas dari ' + currentPlanet.name + '.');
    });
  }

  function collectLoot(m) {
    const got = SG.surface.collect(m);
    if (got.kind === 'mineral') {
      S.minerals += 1;
      SG.audio.collect();
      addLog('Mineral dikumpulkan di ' + currentPlanet.name + ' (' + S.minerals + ' total).');
    } else if (got.kind === 'fuelcell') {
      S.fuel = Math.min(100, S.fuel + 30);
      SG.audio.fuel();
      addLog('Sel bahan bakar terpasang — BBM +30.', 'fuel');
    } else {
      S.artifacts += 1;
      SG.audio.artifact();
      toast('✦ ARTEFAK DITEMUKAN — ' + got.label + ' (' + S.artifacts + '/7)', 3400);
      addLog('Artefak: ' + got.label + ' dari ' + currentPlanet.name + '.', 'artifact');
      if (S.artifacts >= 7) S.winT = 2.2;
    }
  }

  // ---- per-frame logic ------------------------------------------------------------------
  function updateSpace(dt) {
    const input = spaceInput();
    SG.space.update(dt, input, false);
    if (SG.space.isThrusting() !== 0 && S.fuel > 0) {
      S.fuel = Math.max(0, S.fuel - 2.4 * dt);
      if (S.fuel === 0) { addLog('Bahan bakar habis!', 'warn'); toast('BAHAN BAKAR HABIS', 2200); }
    }
    const near = SG.space.nearest();
    // Scooping hydrogen off the gas giant's upper atmosphere.
    if (near.planet && near.planet.id === 'hd-189733b' && near.dist < 170) {
      if (S.fuel < 100) {
        S.fuel = Math.min(100, S.fuel + 7 * dt);
        if (!S.scoopLogged) { S.scoopLogged = true; addLog('Menyedot hidrogen dari atmosfer HD 189733b — BBM terisi.', 'fuel'); }
      }
      setPrompt('Menyedot hidrogen… BBM terisi dari atmosfer raksasa gas');
    } else if (near.planet && near.dist < 420) {
      if (near.planet.id !== 'hd-189733b') S.scoopLogged = false;
      showPlanet(near.planet);
      if (near.dist < 70) {
        setPrompt('E — Mendarat di ' + near.planet.name + (S.fuel < 15 ? '<small>BBM menipis — cari sel bahan bakar di permukaan</small>' : ''));
        if (actQueued) { tryLand(near.planet); return; }
      } else setPrompt(null);
    } else {
      planetPanel.classList.add('hidden');
      setPrompt(null);
    }
    // Stranded: out of fuel and too far from anything to land on.
    if (S.fuel <= 0) {
      if (near.planet && near.dist < 90) S.strandedT = 0;
      else {
        S.strandedT += dt;
        if (S.strandedT > 8) endGame(false, 'Terdampar', 'Bahan bakar habis di tengah ruang antarbintang. Ekspedisi ULAR-1 hilang kontak setelah mengoleksi skor ' + score() + '.');
      }
    }
  }

  function updateSurface(dt) {
    SG.surface.update(dt, surfaceInput());
    if (!SG.surface.isExploring()) { setPrompt(null); return; }
    // Oxygen: drains on foot, refills at the ship and in the rover.
    if (SG.surface.getMode() === 'foot' && !SG.surface.o2Refilling()) {
      S.o2 = Math.max(0, S.o2 - 1.15 * dt);
      if (S.o2 === 0) { endGame(false, 'Kehabisan Oksigen', 'Astronot kehabisan oksigen di permukaan ' + currentPlanet.name + '. Skor akhir ekspedisi: ' + score() + '.'); return; }
      if (S.o2 < 25 && Math.floor(S.o2) % 5 === 0) addLog('Peringatan: oksigen menipis — kembali ke kapal atau rover!', 'warn');
    } else {
      S.o2 = Math.min(100, S.o2 + 16 * dt);
    }
    // Context prompts, most specific first.
    const loot = SG.surface.nearLoot();
    const nearShip = SG.surface.distToShip() < 9;
    const nearRover = SG.surface.distToRover() < 4.5;
    if (loot) {
      setPrompt('E — Ambil ' + loot.userData.label);
      if (actQueued) collectLoot(loot);
    } else if (SG.surface.getMode() === 'rover') {
      setPrompt('E — Turun dari rover');
      if (actQueued) { SG.surface.leaveRover(); SG.audio.ui(); }
    } else if (nearRover) {
      setPrompt('E — Naik rover');
      if (actQueued) { SG.surface.boardRover(); SG.audio.ui(); addLog('Naik rover — jelajah lebih cepat, oksigen terisi.'); }
    } else if (nearShip) {
      let html = 'E — Lepas landas';
      if (S.minerals >= 5) html += '<small>R — Olah 5 mineral menjadi +14 BBM</small>';
      setPrompt(html);
      if (actQueued) { tryTakeoff(); return; }
    } else setPrompt(null);
    if (refineQueued && nearShip && S.minerals >= 5 && SG.surface.getMode() === 'foot') {
      S.minerals -= 5;
      S.fuel = Math.min(100, S.fuel + 14);
      SG.audio.fuel();
      addLog('5 mineral diolah menjadi +14 BBM.', 'fuel');
    }
    if (S.winT > 0) {
      S.winT -= dt;
      if (S.winT <= 0) endGame(true, 'Ketujuh Artefak Terkumpul!', 'Ekspedisi ULAR-1 pulang dengan ketujuh artefak dari tujuh dunia. Skor akhir: ' + score() + ' — mineral ' + S.minerals + ', planet dikunjungi ' + S.visited.size + '/7.');
    }
  }

  // ---- HUD + minimap -----------------------------------------------------------------------
  function updateHud() {
    el('r-fuel').style.width = S.fuel + '%';
    el('r-fuel-t').textContent = Math.round(S.fuel);
    el('r-o2').style.width = S.o2 + '%';
    el('r-o2-t').textContent = Math.round(S.o2);
    el('r-min').textContent = S.minerals;
    el('r-art').textContent = S.artifacts + '/7';
    el('r-score').textContent = score();
  }
  const mapCtx = el('minimap').getContext('2d');
  function drawMap() {
    const c = mapCtx, W = 184, C = W / 2;
    c.clearRect(0, 0, W, W);
    c.strokeStyle = 'rgba(159,216,239,0.25)';
    c.beginPath(); c.arc(C, C, 88, 0, 7); c.stroke();
    c.beginPath(); c.arc(C, C, 58, 0, 7); c.stroke();
    c.beginPath(); c.arc(C, C, 28, 0, 7); c.stroke();
    if (S.state === 'space' || S.state === 'landing' || S.state === 'takeoff' || S.state === 'shot' && shot === 'space') {
      const shipPos = SG.space.ship.position;
      const k = 88 / 1750;
      // the star
      c.fillStyle = '#fff3b0';
      c.beginPath(); c.arc(C - shipPos.x * k, C - shipPos.z * k, 4, 0, 7); c.fill();
      SG.PLANETS.forEach(function (p) {
        const x = C + (p.spacePos.x - shipPos.x) * k;
        const y = C + (p.spacePos.z - shipPos.z) * k;
        if (x < 4 || x > W - 4 || y < 4 || y > W - 4) return;
        c.fillStyle = '#' + p.body.color.toString(16).padStart(6, '0');
        c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
        if (!S.visited.has(p.id)) { c.strokeStyle = '#ff8ce8'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.stroke(); }
        c.fillStyle = '#dfeaf2'; c.font = '8.5px sans-serif'; c.textAlign = 'center';
        c.fillText(p.name, x, y + 16);
      });
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(C, C - 7); c.lineTo(C - 4.5, C + 5); c.lineTo(C + 4.5, C + 5); c.closePath(); c.fill();
      el('map-label').textContent = 'PETA ORBIT';
    } else {
      const k = 88 / 150;
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(C, C, 3.5, 0, 7); c.fill();
      el('map-label').textContent = 'PETA PERMUKAAN';
    }
  }

  // ---- screenshot staging ---------------------------------------------------------------------
  function stageShot() {
    el('title').classList.add('hidden');
    hud.classList.remove('hidden');
    S.fuel = 74; S.o2 = 91; S.minerals = 14; S.artifacts = 3;
    ['kepler-138d', 'kepler-16b', 'ogle-1195lb'].forEach(function (id) { S.visited.add(id); });
    addLog('Artefak: Tulang Raksasa Purba dari Kepler-16b.', 'artifact');
    addLog('Sel bahan bakar terpasang — BBM +30.', 'fuel');
    addLog('Mineral dikumpulkan di Kepler-16b (14 total).');
    if (shot === 'space') {
      const p = SG.PLANETS[4];
      SG.space.stageShot(p, 215);
      showPlanet(p);
      setObjective('Terbang mendekati planet, lalu tekan E untuk mendarat');
      currentPlanet = p;
    } else {
      const idx = shot === 'rover' ? 1 : shot === 'discovery' ? 6 : 5;
      currentPlanet = SG.PLANETS[idx];
      S.visited.add(currentPlanet.id);
      SG.surface.load(currentPlanet);
      SG.surface.stageShot(shot === 'rover' ? 'rover' : shot === 'discovery' ? 'discovery' : 'surface');
      showPlanet(currentPlanet);
      setObjective('Jelajahi ' + currentPlanet.name + ' — temukan artefaknya: ' + currentPlanet.yield.artifact);
      if (shot === 'discovery') setPrompt('E — Ambil ' + currentPlanet.yield.artifact);
      if (shot === 'rover') setPrompt('E — Turun dari rover');
    }
    updateHud();
  }
  if (shot) stageShot();

  // ---- main loop -----------------------------------------------------------------------------------
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.08);
    // keydown handlers set actQueued / refineQueued between frames; the state updates
    // below consume them, and they are cleared at the end of this frame.
    if (S.state === 'space') updateSpace(dt);
    else if (S.state === 'landing' || S.state === 'surface' || S.state === 'takeoff') updateSurface(dt);
    else if (S.state === 'shot') {
      if (shot === 'space') SG.space.update(dt, {}, true);
      else SG.surface.update(dt, {});
    } else if (S.state === 'title') {
      SG.space.update(dt, {}, true);
    }
    lookDX = 0; lookDY = 0;
    actQueued = false; refineQueued = false;
    if (S.state !== 'title') { updateHud(); drawMap(); }
    const active = (S.state === 'landing' || S.state === 'surface' || S.state === 'takeoff' || (S.state === 'shot' && shot !== 'space'))
      ? SG.surface : SG.space;
    renderer.render(active.scene, active.camera);
  }
  frame();

  window.addEventListener('resize', function () {
    [SG.space.camera, SG.surface.camera].forEach(function (cam) {
      cam.aspect = window.innerWidth / window.innerHeight;
      cam.updateProjectionMatrix();
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  [SG.space.camera, SG.surface.camera].forEach(function (cam) {
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
  });
})();
