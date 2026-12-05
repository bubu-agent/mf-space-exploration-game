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
  const fadeEl = el('fade'), fadeTextEl = el('fade-text');
  const dialogEl = el('dialog');

  // ---- scene fades and NPC dialog ---------------------------------------------------
  function fadeOut(text, cb) {
    fadeTextEl.textContent = text || '';
    fadeEl.classList.add('on');
    setTimeout(cb, 620);
  }
  function fadeIn() { fadeEl.classList.remove('on'); }
  let dialog = null; // { name, role, lines, i }
  function startDialog(def) {
    dialog = { name: def.name, role: def.role, lines: def.lines, i: 0 };
    setPrompt(null);
    renderDialog();
    SG.audio.ui();
  }
  function renderDialog() {
    if (!dialog) { dialogEl.classList.add('hidden'); return; }
    el('d-name').textContent = dialog.name + ' • ' + dialog.role;
    el('d-line').textContent = dialog.lines[dialog.i];
    el('d-hint').textContent = dialog.i < dialog.lines.length - 1 ? 'E — Continue' : 'E — Done';
    dialogEl.classList.remove('hidden');
  }
  function advanceDialog() {
    if (!dialog) return;
    dialog.i += 1;
    if (dialog.i >= dialog.lines.length) { dialog = null; SG.audio.ui(); }
    renderDialog();
  }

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
    setObjective('Fly close to a planet, then press E to land');
    addLog('The ULAR-1 expedition begins — 7 planets await.');
    addLog('Objective: bring home all seven artifacts.');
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
      setObjective('Explore ' + p.name + ' — find its artifact: ' + p.yield.artifact);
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
      setObjective('Fly close to a planet, then press E to land');
      addLog('Lifted off from ' + currentPlanet.name + '.');
    });
  }

  function collectLoot(m) {
    const got = SG.surface.collect(m);
    if (got.kind === 'mineral') {
      S.minerals += 1;
      SG.audio.collect();
      addLog('Mineral collected on ' + currentPlanet.name + ' (' + S.minerals + ' total).');
    } else if (got.kind === 'fuelcell') {
      S.fuel = Math.min(100, S.fuel + 30);
      SG.audio.fuel();
      addLog('Fuel cell installed — FUEL +30.', 'fuel');
    } else {
      S.artifacts += 1;
      SG.audio.artifact();
      toast('✦ ARTEFAK DITEMUKAN — ' + got.label + ' (' + S.artifacts + '/7)', 3400);
      addLog('Artifact: ' + got.label + ' from ' + currentPlanet.name + '.', 'artifact');
      if (S.artifacts >= 7) S.winT = 2.2;
    }
  }

  // ---- per-frame logic ------------------------------------------------------------------
  function stationSnapshot() { return { minerals: S.minerals, artifacts: S.artifacts, fuel: S.fuel }; }
  function startDocking() {
    S.state = 'docking';
    setPrompt(null);
    planetPanel.classList.add('hidden');
    addLog('Docking with Nusantara Station…');
    SG.space.beginDock(function () {
      SG.audio.artifact();
      fadeOut('ENTERING NUSANTARA STATION…', function () {
        S.state = 'station';
        SG.station.enter(stationSnapshot(), function () {
          fadeOut('', function () {
            SG.space.placeNearStation();
            S.state = 'space';
            setObjective('Fly close to a planet, then press E to land');
            addLog('Undocked from Nusantara Station — the expedition continues.');
            fadeIn();
          });
        });
        setObjective('Nusantara Station — use the terminals, greet the crew, exit via the airlock');
        fadeIn();
      });
    });
  }

  function updateSpace(dt) {
    const input = spaceInput();
    SG.space.update(dt, input, false);
    if (SG.space.isThrusting() !== 0 && S.fuel > 0) {
      S.fuel = Math.max(0, S.fuel - 2.4 * dt);
      if (S.fuel === 0) { addLog('Out of fuel!', 'warn'); toast('OUT OF FUEL', 2200); }
    }
    // The station's docking lane takes priority when the ship is on final approach.
    const stDist = SG.space.nearestStation();
    if (stDist < 85) {
      setPrompt('🛰 E — Dock & Enter Nusantara Station<small>Fuel & repair terminals, station crew, artifact display</small>');
      if (actQueued) { startDocking(); return; }
      return;
    }
    const near = SG.space.nearest();
    // Scooping hydrogen off the gas giant's upper atmosphere.
    if (near.planet && near.planet.id === 'hd-189733b' && near.dist < 170) {
      if (S.fuel < 100) {
        S.fuel = Math.min(100, S.fuel + 7 * dt);
        if (!S.scoopLogged) { S.scoopLogged = true; addLog('Scooping hydrogen from the atmosphere of HD 189733b — fuel replenished.', 'fuel'); }
      }
      setPrompt('Scooping hydrogen… refuelling from the gas giant atmosphere');
    } else if (near.planet && near.dist < 420) {
      if (near.planet.id !== 'hd-189733b') S.scoopLogged = false;
      showPlanet(near.planet);
      if (near.dist < 70) {
        setPrompt('E — Land on ' + near.planet.name + (S.fuel < 15 ? '<small>Fuel low — find fuel cells on the surface</small>' : ''));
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
        if (S.strandedT > 8) endGame(false, 'Stranded', 'Out of fuel in interstellar space. The ULAR-1 expedition lost contact after reaching a score of ' + score() + '.');
      }
    }
  }

  function updateStation(dt) {
    SG.station.update(dt, dialog ? {} : surfaceInput());
    if (!SG.station.isExploring() || dialog) { if (!dialog) setPrompt(null); return; }
    const hit = SG.station.nearInteract();
    if (!hit) { setPrompt(null); return; }
    if (hit.type === 'terminal' && hit.kind === 'fuel') {
      setPrompt('E — Trade 10 minerals → +40 FUEL' + (S.minerals < 10 ? '<small>Not enough minerals (' + S.minerals + '/10)</small>' : ''));
      if (actQueued) {
        if (S.minerals >= 10) {
          S.minerals -= 10;
          S.fuel = Math.min(100, S.fuel + 40);
          SG.audio.fuel();
          SG.station.setLedger(stationSnapshot());
          addLog('Station terminal: 10 minerals → +40 FUEL.', 'fuel');
          toast('FUEL +40 — ULAR-1 tank filled', 2400);
        } else toast('Not enough minerals — gather more on a planet', 2400);
      }
    } else if (hit.type === 'terminal' && hit.kind === 'repair') {
      setPrompt('E — Bimo Repairs: 8 minerals → ship restored + 20 FUEL' + (S.minerals < 8 ? '<small>Not enough minerals (' + S.minerals + '/8)</small>' : ''));
      if (actQueued) {
        if (S.minerals >= 8) {
          S.minerals -= 8;
          S.fuel = Math.min(100, S.fuel + 20);
          SG.audio.fuel();
          SG.station.setLedger(stationSnapshot());
          addLog('Technician Bimo repaired ULAR-1 — 8 minerals used.', 'fuel');
          toast('Ship repaired — reserve FUEL +20', 2400);
        } else toast('Not enough minerals — gather more on a planet', 2400);
      }
    } else if (hit.type === 'terminal' && hit.kind === 'mission') {
      setPrompt('E — Mission Terminal' + (S.artifacts >= 5
        ? '<small>Artifacts ' + S.artifacts + '/7 — return requirement met!</small>'
        : '<small>Artifacts ' + S.artifacts + '/7 — bring 5 to close the expedition</small>'));
      if (actQueued) {
        if (S.artifacts >= 5) {
          endGame(true, 'Expedition Closed at Nusantara Station!', 'Commander Sari signed the report: ULAR-1 came home with ' + S.artifacts + ' artifacts from seven worlds. Final score: ' + score() + ' — minerals left ' + S.minerals + ', planets visited ' + S.visited.size + '/7.');
        } else toast('Requirement not met — bring at least 5 artifacts', 2600);
      }
    } else if (hit.type === 'npc') {
      setPrompt('E — Talk to ' + hit.npc.def.name + ' • ' + hit.npc.def.role);
      if (actQueued) startDialog(hit.npc.def);
    } else if (hit.type === 'airlock') {
      setPrompt('E — Exit station (return to ship)');
      if (actQueued) { setPrompt(null); SG.station.beginExit(); }
    }
  }

  function updateSurface(dt) {
    SG.surface.update(dt, dialog ? {} : surfaceInput());
    if (!SG.surface.isExploring()) { setPrompt(null); return; }
    if (dialog) { setPrompt(null); return; }
    // Oxygen: drains on foot, refills at the ship and in the rover.
    if (SG.surface.getMode() === 'foot' && !SG.surface.o2Refilling()) {
      S.o2 = Math.max(0, S.o2 - 1.15 * dt);
      if (S.o2 === 0) { endGame(false, 'Out of Oxygen', 'The astronaut ran out of oxygen on the surface of ' + currentPlanet.name + '. Final expedition score: ' + score() + '.'); return; }
      if (S.o2 < 25 && Math.floor(S.o2) % 5 === 0) addLog('Warning: oxygen low — return to the ship or rover!', 'warn');
    } else {
      S.o2 = Math.min(100, S.o2 + 16 * dt);
    }
    // Context prompts, most specific first: the resident crew love a chat.
    const npc = SG.surface.nearNpc();
    const loot = SG.surface.nearLoot();
    const nearShip = SG.surface.distToShip() < 9;
    const nearRover = SG.surface.distToRover() < 4.5;
    if (npc) {
      setPrompt('E — Talk to ' + npc.def.name + ' • ' + npc.def.role);
      if (actQueued) startDialog(npc.def);
    } else if (loot) {
      setPrompt('E — Take ' + loot.userData.label);
      if (actQueued) collectLoot(loot);
    } else if (SG.surface.getMode() === 'rover') {
      setPrompt('E — Exit rover');
      if (actQueued) { SG.surface.leaveRover(); SG.audio.ui(); }
    } else if (nearRover) {
      setPrompt('E — Board rover');
      if (actQueued) { SG.surface.boardRover(); SG.audio.ui(); addLog('Boarded the rover — faster travel, oxygen refilled.'); }
    } else if (nearShip) {
      let html = 'E — Take off';
      if (S.minerals >= 5) html += '<small>R — Refine 5 minerals into +14 FUEL</small>';
      setPrompt(html);
      if (actQueued) { tryTakeoff(); return; }
    } else setPrompt(null);
    if (refineQueued && nearShip && S.minerals >= 5 && SG.surface.getMode() === 'foot') {
      S.minerals -= 5;
      S.fuel = Math.min(100, S.fuel + 14);
      SG.audio.fuel();
      addLog('5 minerals refined into +14 FUEL.', 'fuel');
    }
    if (S.winT > 0) {
      S.winT -= dt;
      if (S.winT <= 0) endGame(true, 'All Seven Artifacts Collected!', 'The ULAR-1 expedition returned with all seven artifacts from seven worlds. Final score: ' + score() + ' — minerals ' + S.minerals + ', planets visited ' + S.visited.size + '/7.');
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
    if (S.state === 'space' || S.state === 'docking' || S.state === 'landing' || S.state === 'takeoff' || S.state === 'shot' && (shot === 'space' || shot === 'station')) {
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
      const stx = C + (SG.space.stationPos.x - shipPos.x) * k;
      const sty = C + (SG.space.stationPos.z - shipPos.z) * k;
      if (stx > 4 && stx < W - 4 && sty > 4 && sty < W - 4) {
        c.fillStyle = '#6ef2a8';
        c.fillRect(stx - 3.5, sty - 3.5, 7, 7);
        c.fillStyle = '#dfeaf2'; c.font = '8.5px sans-serif'; c.textAlign = 'center';
        c.fillText('STATION', stx, sty + 16);
      }
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(C, C - 7); c.lineTo(C - 4.5, C + 5); c.lineTo(C + 4.5, C + 5); c.closePath(); c.fill();
      el('map-label').textContent = 'ORBIT MAP';
    } else {
      const k = 88 / 150;
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(C, C, 3.5, 0, 7); c.fill();
      el('map-label').textContent = 'SURFACE MAP';
    }
  }

  // ---- screenshot staging ---------------------------------------------------------------------
  function stageShot() {
    el('title').classList.add('hidden');
    hud.classList.remove('hidden');
    S.fuel = 74; S.o2 = 91; S.minerals = 14; S.artifacts = 3;
    ['kepler-138d', 'kepler-16b', 'ogle-1195lb'].forEach(function (id) { S.visited.add(id); });
    addLog('Artifact: Ancient Giant Bone from Kepler-16b.', 'artifact');
    addLog('Fuel cell installed — FUEL +30.', 'fuel');
    addLog('Mineral collected on Kepler-16b (14 total).');
    if (shot === 'space') {
      const p = SG.PLANETS[4];
      SG.space.stageShot(p, 215);
      showPlanet(p);
      setObjective('Fly close to a planet, then press E to land');
      currentPlanet = p;
    } else if (shot === 'station') {
      SG.space.stageStationShot();
      setObjective('Nusantara Station — press E at the docking lane to dock & enter');
    } else if (shot === 'interior') {
      SG.station.enter({ minerals: 14, artifacts: 3, fuel: 74 }, null);
      SG.station.stageInterior();
      setObjective('Nusantara Station — use the terminals, greet the crew, exit via the airlock');
    } else {
      const idx = shot === 'rover' ? 1 : shot === 'discovery' ? 6 : 5;
      currentPlanet = SG.PLANETS[idx];
      S.visited.add(currentPlanet.id);
      SG.surface.load(currentPlanet);
      SG.surface.stageShot(shot === 'rover' ? 'rover' : shot === 'discovery' ? 'discovery' : 'surface');
      showPlanet(currentPlanet);
      setObjective('Explore ' + currentPlanet.name + ' — find its artifact: ' + currentPlanet.yield.artifact);
      if (shot === 'discovery') setPrompt('E — Take ' + currentPlanet.yield.artifact);
      if (shot === 'rover') setPrompt('E — Exit rover');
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
    if (dialog && actQueued) { advanceDialog(); actQueued = false; }
    if (S.state === 'space') updateSpace(dt);
    else if (S.state === 'docking') SG.space.update(dt, {}, false);
    else if (S.state === 'station') updateStation(dt);
    else if (S.state === 'landing' || S.state === 'surface' || S.state === 'takeoff') updateSurface(dt);
    else if (S.state === 'shot') {
      if (shot === 'space' || shot === 'station') SG.space.update(dt, {}, true);
      else if (shot === 'interior') SG.station.update(dt, {});
      else SG.surface.update(dt, {});
    } else if (S.state === 'title') {
      SG.space.update(dt, {}, true);
    }
    lookDX = 0; lookDY = 0;
    actQueued = false; refineQueued = false;
    if (S.state !== 'title') { updateHud(); drawMap(); }
    const active = (S.state === 'station' || (S.state === 'shot' && shot === 'interior'))
      ? SG.station
      : (S.state === 'landing' || S.state === 'surface' || S.state === 'takeoff' || (S.state === 'shot' && shot !== 'space' && shot !== 'station'))
        ? SG.surface : SG.space;
    renderer.render(active.scene, active.camera);
  }
  frame();

  window.addEventListener('resize', function () {
    [SG.space.camera, SG.surface.camera, SG.station.camera].forEach(function (cam) {
      cam.aspect = window.innerWidth / window.innerHeight;
      cam.updateProjectionMatrix();
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  [SG.space.camera, SG.surface.camera, SG.station.camera].forEach(function (cam) {
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
  });
})();
