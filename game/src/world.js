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
    return new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat(color, opts));
  }

  // ---- the ship: a hull, a glass nose, two engine pods with glow, landing legs and a
  // side hatch that opens for the disembark animation. The group faces +Z.
  function buildShip() {
    // ULAR-1, rebuilt to febri's exact design: a smooth lathe-turned hull
    // (blunt tail swelling to a pointed nose), an amber waist band, a gold
    // canopy bubble, dark delta wings, an amber tail fin and twin engines
    // with cyan glow. Built in febri's axis frame (nose +x) inside a subgroup
    // turned to the entry's forward (+z). Legs, hatch and ramp keep their
    // entry contracts.
    const ship = new THREE.Group();
    const hullM = mat(0xdfe9f5, { metalness: 0.45, roughness: 0.34, flatShading: false });
    const darkM = mat(0x2b3444, { metalness: 0.75, roughness: 0.4, side: THREE.DoubleSide, flatShading: false });
    const amberM = mat(0xd97706, { metalness: 0.5, roughness: 0.35, flatShading: false });
    const tilt = new THREE.Group();
    tilt.rotation.y = -Math.PI / 2;
    tilt.position.y = 2.2;
    ship.add(tilt);
    // Febri's hull profile run through a Catmull-Rom spline, so the lathe
    // turns one continuous silky body: no facet rings, no segment lines.
    const profile = [[0.0, -4.6], [0.85, -4.4], [1.25, -3.2], [1.5, -1.2], [1.55, 0.6], [1.3, 2.2], [0.75, 3.6], [0.0, 4.7]];
    const spline = new THREE.SplineCurve(profile.map(function (pp) { return new THREE.Vector2(pp[0], pp[1]); }));
    const pts = spline.getPoints(48).map(function (v) { return new THREE.Vector2(Math.max(0, v.x), v.y); });
    pts[0].x = 0;
    pts[pts.length - 1].x = 0;
    const bodyGeo = new THREE.LatheGeometry(pts, 64);
    bodyGeo.rotateZ(-Math.PI / 2);
    tilt.add(new THREE.Mesh(bodyGeo, hullM));
    const bandGeo = new THREE.CylinderGeometry(1.565, 1.565, 0.55, 64);
    bandGeo.rotateZ(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, amberM);
    band.position.x = 0.4;
    tilt.add(band);
    const canopy = ball(1.05, 0xffb454, { metalness: 0.2, roughness: 0.12, emissive: 0x7c2d12, emissiveIntensity: 0.5, flatShading: false });
    canopy.scale.set(1.7, 0.62, 0.9);
    canopy.position.set(1.15, 1.05, 0);
    tilt.add(canopy);
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.6, 0); wingShape.lineTo(-2.6, 0); wingShape.lineTo(-4.4, 3.6); wingShape.lineTo(-3.1, 3.9); wingShape.lineTo(-0.6, 1.1); wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 3 });
    wingGeo.rotateX(-Math.PI / 2);
    const wingR = new THREE.Mesh(wingGeo, darkM);
    wingR.position.y = -0.35;
    tilt.add(wingR);
    const wingGeoL = wingGeo.clone();
    wingGeoL.scale(1, 1, -1);
    const wingL = new THREE.Mesh(wingGeoL, darkM);
    wingL.position.y = -0.35;
    tilt.add(wingL);
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0); finShape.lineTo(-2.2, 0); finShape.lineTo(-3.0, 2.2); finShape.lineTo(-1.7, 2.3); finShape.lineTo(0.1, 0.7); finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.13, bevelSegments: 3 });
    const fin = new THREE.Mesh(finGeo, amberM);
    fin.position.set(-1.6, 0.7, -0.13);
    tilt.add(fin);
    const mountGeo = new THREE.CylinderGeometry(1.02, 1.02, 0.5, 32);
    mountGeo.rotateZ(Math.PI / 2);
    const mount = new THREE.Mesh(mountGeo, darkM);
    mount.position.x = -4.42;
    tilt.add(mount);
    const glows = [];
    const glowTex = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, 'rgba(165,243,252,0.95)');
      grad.addColorStop(0.4, 'rgba(34,211,238,0.4)');
      grad.addColorStop(1, 'rgba(34,211,238,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    [-1, 1].forEach(function (sd) {
      const engGeo = new THREE.CylinderGeometry(0.62, 0.78, 1.9, 32);
      engGeo.rotateZ(Math.PI / 2);
      const eng = new THREE.Mesh(engGeo, darkM);
      eng.position.set(-4.35, -0.15, sd * 1.55);
      tilt.add(eng);
      const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
      nozzle.position.set(-5.32, -0.15, sd * 1.55);
      nozzle.rotation.y = -Math.PI / 2;
      tilt.add(nozzle);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
      sp.scale.set(5.5, 5.5, 1);
      sp.position.set(-5.9, -0.15, sd * 1.55);
      tilt.add(sp);
      glows.push(sp);
    });
    const legs = [];
    [[-1.05, 1.5], [1.05, 1.5], [-1.05, -1.6], [1.05, -1.6]].forEach(function (pp) {
      const leg = box(0.16, 1.7, 0.16, 0x2b3444, { metalness: 0.6, roughness: 0.4 });
      leg.position.set(pp[0], 0.85, pp[1]);
      leg.rotation.z = pp[0] > 0 ? -0.22 : 0.22;
      ship.add(leg);
      const foot = box(0.72, 0.12, 0.72, 0x2b3444, { metalness: 0.6, roughness: 0.4 });
      foot.position.set(pp[0] * 1.18, 0.06, pp[1]);
      ship.add(foot);
      legs.push(leg);
    });
    // Hatch: a door panel on the right flank plus a lamp-lit ramp that folds down.
    const hatch = new THREE.Group();
    hatch.position.set(1.52, 2.1, 0.5);
    const door = box(0.1, 1.3, 0.95, 0xdfe9f5, { roughness: 0.35, metalness: 0.5 });
    door.position.y = 0.05;
    hatch.add(door);
    const cabinLight = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 1.05),
      new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0 })
    );
    cabinLight.position.x = -0.07;
    cabinLight.rotation.y = -Math.PI / 2;
    hatch.add(cabinLight);
    const ramp = box(0.1, 2.3, 0.9, 0x9aa3ad, { roughness: 0.55, metalness: 0.3 });
    ramp.position.set(0.5, -1.05, 0);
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
    // The explorer, rebuilt on febri's design: a cream fabric suit with a
    // capsule torso, dark harness straps and belt, a chest control unit with a
    // glowing screen and coloured lights, a fat white backpack with pockets,
    // antenna and jetpack nozzles, and a round helmet dome behind a big gold
    // mirror visor. Limbs keep their pivot contract for the walk cycle.
    const a = new THREE.Group();
    const trim = accent || 0xe8622c;
    const fabric = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#f5f1e7';
      g.fillRect(0, 0, 128, 128);
      const fr = SG.makeRng(424243);
      for (let i = 0; i < 2200; i++) {
        g.globalAlpha = 0.03 + fr() * 0.07;
        g.fillStyle = fr() < 0.5 ? '#ffffff' : '#c9c2b0';
        g.fillRect(fr() * 128, fr() * 128, 1 + fr() * 1.6, 1);
      }
      g.globalAlpha = 1;
      const tx = new THREE.CanvasTexture(c);
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(2, 2);
      return tx;
    })();
    const suitM = new THREE.MeshStandardMaterial({ map: fabric, roughness: 0.9, metalness: 0.02 });
    const shadeM = new THREE.MeshStandardMaterial({ map: fabric, color: 0xcfc9ba, roughness: 0.94, metalness: 0.02 });
    const strapM = new THREE.MeshStandardMaterial({ color: 0x3d454e, roughness: 0.82, metalness: 0.12 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x2e353d, roughness: 0.5, metalness: 0.35 });
    const metalM = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.26, metalness: 0.95 });
    const visorM = THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({ color: 0xd9962c, metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.06, emissive: 0x7c4a03, emissiveIntensity: 0.35 })
      : new THREE.MeshStandardMaterial({ color: 0xe0a83e, metalness: 1, roughness: 0.1, emissive: 0x7c4a03, emissiveIntensity: 0.35 });
    function part(geo, material, x, y, z, parent) {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      (parent || a).add(m);
      return m;
    }
    // Torso: capsule chest, sphere hips, harness straps, belt and buckle.
    part(new THREE.CapsuleGeometry(0.31, 0.34, 8, 20), suitM, 0, 1.32, 0);
    const hips = part(new THREE.SphereGeometry(0.29, 16, 12), suitM, 0, 0.98, 0);
    hips.scale.set(1, 0.72, 0.92);
    [-1, 1].forEach(function (sd) {
      const strap = part(new THREE.BoxGeometry(0.095, 0.52, 0.03), strapM, sd * 0.145, 1.47, 0.27);
      strap.rotation.z = -sd * 0.13;
      strap.rotation.x = -0.05;
      const pad = part(new THREE.BoxGeometry(0.11, 0.16, 0.03), strapM, sd * 0.19, 1.68, 0.19);
      pad.rotation.x = 0.5;
      pad.rotation.z = -sd * 0.2;
    });
    part(new THREE.BoxGeometry(0.42, 0.07, 0.03), strapM, 0, 1.43, 0.27);
    part(new THREE.CylinderGeometry(0.305, 0.305, 0.1, 18), strapM, 0, 0.99, 0);
    part(new THREE.BoxGeometry(0.14, 0.085, 0.04), metalM, 0, 0.99, 0.29);
    // Chest control unit: dark box, cyan screen, three lit buttons, cream panels.
    const unit = new THREE.Group();
    unit.position.set(0, 1.3, 0.29);
    a.add(unit);
    part(new THREE.BoxGeometry(0.4, 0.37, 0.13), darkM, 0, 0, 0, unit);
    part(new THREE.BoxGeometry(0.42, 0.05, 0.14), metalM, 0, 0.19, 0, unit);
    const screen = part(new THREE.PlaneGeometry(0.17, 0.08), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), -0.08, 0.1, 0.067, unit);
    [0x4ade80, 0xfbbf24, 0xf87171].forEach(function (cc, i) {
      part(new THREE.SphereGeometry(0.02, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cc, emissiveIntensity: 2.2 }),
        0.06 + i * 0.055, 0.1, 0.068, unit);
    });
    [-1, 1].forEach(function (sd) {
      part(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshStandardMaterial({ color: 0xe9e3cf, roughness: 0.7 }), sd * 0.095, -0.07, 0.067, unit);
    });
    for (let bi = 0; bi < 4; bi++) {
      const btn = part(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), metalM, -0.12 + bi * 0.08, -0.155, 0.067, unit);
      btn.rotation.x = Math.PI / 2;
    }
    const dial = part(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 16), metalM, -0.18, 1.02, 0.25);
    dial.rotation.x = Math.PI / 2 - 0.25;
    const dial2 = part(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 14), darkM, 0.18, 1.02, 0.25);
    dial2.rotation.x = Math.PI / 2 - 0.25;
    const hose = part(new THREE.TorusGeometry(0.19, 0.034, 8, 18, Math.PI * 1.15), darkM, 0.31, 1.4, -0.1);
    hose.rotation.set(0.4, 0.5, -0.9);
    // The big white backpack: panel, lid, pockets, straps, lights, antenna, nozzles.
    const packG = new THREE.Group();
    packG.position.set(0, 1.36, -0.37);
    a.add(packG);
    part(new THREE.BoxGeometry(0.54, 0.68, 0.26), suitM, 0, 0, 0, packG);
    part(new THREE.BoxGeometry(0.44, 0.56, 0.02), shadeM, 0, 0, -0.14, packG);
    part(new THREE.BoxGeometry(0.48, 0.1, 0.22), shadeM, 0, 0.38, 0, packG);
    [-1, 1].forEach(function (sd) {
      part(new THREE.BoxGeometry(0.07, 0.32, 0.18), shadeM, sd * 0.3, -0.08, 0, packG);
      part(new THREE.BoxGeometry(0.09, 0.05, 0.3), strapM, sd * 0.16, 0.36, 0, packG);
      part(new THREE.BoxGeometry(0.075, 0.52, 0.015), strapM, sd * 0.185, 0.02, -0.15, packG);
      const nozzle = part(new THREE.CylinderGeometry(0.05, 0.1, 0.16, 12), darkM, sd * 0.14, -0.4, 0, packG);
    });
    [0x4ade80, 0xf87171].forEach(function (cc, i) {
      part(new THREE.SphereGeometry(0.024, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cc, emissiveIntensity: 2 }),
        -0.07 + i * 0.14, 0.3, -0.155, packG);
    });
    // Jetpack flames: additive cones under the nozzles, lit only while burning.
    const flames = [];
    [-1, 1].forEach(function (sd) {
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.13, 0.85, 10),
        new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      outer.rotation.x = Math.PI;
      outer.position.set(sd * 0.14, -0.78, 0);
      outer.visible = false;
      packG.add(outer);
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.6, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      inner.rotation.x = Math.PI;
      inner.position.set(sd * 0.14, -0.68, 0);
      inner.visible = false;
      packG.add(inner);
      flames.push(outer, inner);
    });
    part(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 6), metalM, 0.19, 0.5, -0.04, packG);
    part(new THREE.SphereGeometry(0.03, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff4444, emissiveIntensity: 2.4 }),
      0.19, 0.61, -0.04, packG);
    // Helmet: metal neck ring, round dome, the big gold visor, chin, ear covers, lamp.
    const head = new THREE.Group();
    head.position.y = 1.86;
    a.add(head);
    const ring = part(new THREE.TorusGeometry(0.2, 0.045, 10, 22), metalM, 0, -0.16, 0, head);
    ring.rotation.x = Math.PI / 2;
    const dome = part(new THREE.SphereGeometry(0.31, 26, 20), suitM, 0, 0.1, 0, head);
    dome.scale.set(1, 1.06, 1.02);
    const visor = part(new THREE.SphereGeometry(0.275, 24, 18), visorM, 0, 0.105, 0.105, head);
    visor.scale.set(1.06, 0.96, 0.85);
    const chin = part(new THREE.BoxGeometry(0.2, 0.05, 0.06), suitM, 0, -0.09, 0.22, head);
    chin.rotation.x = 0.3;
    [-1, 1].forEach(function (sd) {
      const ear = part(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 14), suitM, sd * 0.3, 0.08, 0, head);
      ear.rotation.z = Math.PI / 2;
      const cap = part(new THREE.CylinderGeometry(0.045, 0.045, 0.056, 12), metalM, sd * 0.305, 0.08, 0, head);
      cap.rotation.z = Math.PI / 2;
    });
    part(new THREE.SphereGeometry(0.03, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xa5f3fc, emissiveIntensity: 2.4 }),
      0.26, 0.24, 0.15, head);
    // Limbs: padded arms with metal cuffs and white gloves; strapped legs, dark soles.
    const limbs = { arms: [], legs: [] };
    [-1, 1].forEach(function (sd) {
      const arm = new THREE.Group();
      arm.position.set(0.44 * sd, 1.72, 0);
      const pad = part(new THREE.SphereGeometry(0.135, 14, 10), suitM, 0, 0, 0, arm);
      pad.scale.set(1, 0.85, 1);
      part(new THREE.CapsuleGeometry(0.095, 0.2, 6, 12), suitM, 0, -0.19, 0, arm);
      const band = part(new THREE.TorusGeometry(0.104, 0.018, 8, 16), strapM, 0, -0.16, 0, arm);
      band.rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.085, 12, 10), shadeM, 0, -0.37, 0, arm);
      part(new THREE.CapsuleGeometry(0.088, 0.18, 6, 12), suitM, 0, -0.52, 0, arm);
      part(new THREE.CylinderGeometry(0.104, 0.108, 0.075, 14), metalM, 0, -0.63, 0, arm);
      const glove = part(new THREE.SphereGeometry(0.102, 12, 10), suitM, 0, -0.76, 0, arm);
      glove.scale.set(0.95, 1.18, 1.05);
      part(new THREE.BoxGeometry(0.13, 0.09, 0.1), suitM, 0, -0.86, 0.03, arm);
      part(new THREE.SphereGeometry(0.04, 8, 8), suitM, -sd * 0.085, -0.79, 0.05, arm);
      a.add(arm);
      limbs.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(0.19 * sd, 0.82, 0);
      part(new THREE.CapsuleGeometry(0.12, 0.2, 6, 12), suitM, 0, -0.16, 0, leg);
      part(new THREE.BoxGeometry(0.07, 0.28, 0.02), strapM, sd * 0.1, -0.14, 0.1, leg);
      part(new THREE.SphereGeometry(0.105, 12, 10), shadeM, 0, -0.38, 0, leg);
      part(new THREE.CapsuleGeometry(0.1, 0.18, 6, 12), suitM, 0, -0.55, 0, leg);
      part(new THREE.BoxGeometry(0.17, 0.12, 0.3), suitM, 0, -0.76, 0.04, leg);
      part(new THREE.BoxGeometry(0.18, 0.05, 0.32), darkM, 0, -0.83, 0.04, leg);
      a.add(leg);
      limbs.legs.push(leg);
    });
    a.userData = limbs;
    a.userData.flames = flames;
    return a;
  }

  // ---- the rover: a six-wheeled surface vehicle on the pattern of febri's reference
  // photo — a flat deck, a mast camera, and wheels on rocker arms.
  function buildRover() {
    // The rover, rebuilt to febri's exact design: an ivory six-wheeler with a
    // sloped nose behind a big gold windshield, gold side glass, ribbed side
    // pipes, a giant solar panel on the back, a roof dish and thin antennas,
    // and spoked metal wheels. Wheels keep their spin contract.
    const r = new THREE.Group();
    const ivory = mat(0xf2ede1, { roughness: 0.38, metalness: 0.18, flatShading: false });
    const ivoryShade = mat(0xd9d2c2, { roughness: 0.5, metalness: 0.15, flatShading: false });
    const darkM = mat(0x2b2f36, { roughness: 0.55, metalness: 0.4, flatShading: false });
    const metalM = mat(0xb9c2cc, { roughness: 0.28, metalness: 0.95, flatShading: false });
    const goldGlass = THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({ color: 0xd9962c, metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x7c4a03, emissiveIntensity: 0.3 })
      : mat(0xe0a83e, { metalness: 1, roughness: 0.12, emissive: 0x7c4a03, emissiveIntensity: 0.3 });
    function part(geo, material, x, y, z) {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      r.add(m);
      return m;
    }
    part(new THREE.BoxGeometry(1.9, 0.5, 4.5), darkM, 0, 0.82, 0);
    part(new THREE.BoxGeometry(1.95, 0.75, 1.7), ivoryShade, 0, 1.32, -1.3);
    part(new THREE.BoxGeometry(1.95, 1.05, 2.5), ivory, 0, 1.58, 0.62);
    const nose = part(new THREE.BoxGeometry(1.88, 0.78, 1.15), ivory, 0, 1.38, 2.05);
    nose.rotation.x = 0.42;
    const shield = part(new THREE.BoxGeometry(1.58, 0.66, 0.06), goldGlass, 0, 1.62, 2.42);
    shield.rotation.x = 0.42;
    const shieldLow = part(new THREE.BoxGeometry(1.25, 0.38, 0.06), goldGlass, 0, 1.08, 2.52);
    shieldLow.rotation.x = 0.42;
    const solarTex = (function () {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#0a1830';
      g.fillRect(0, 0, 256, 256);
      for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 8; xx++) {
        g.fillStyle = (xx + yy) % 2 ? '#1d4e89' : '#173f73';
        g.fillRect(xx * 32 + 2, yy * 32 + 2, 28, 28);
        g.fillStyle = 'rgba(140,200,255,0.25)';
        g.fillRect(xx * 32 + 2, yy * 32 + 2, 28, 5);
      }
      return new THREE.CanvasTexture(c);
    })();
    const wheelTex = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#39424e';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#b9c2cc';
      for (let i = 0; i < 6; i++) {
        g.save();
        g.translate(64, 64);
        g.rotate(i * Math.PI / 3);
        g.fillRect(-7, -58, 14, 52);
        g.restore();
      }
      g.beginPath();
      g.arc(64, 64, 17, 0, 7);
      g.fillStyle = '#e8edf2';
      g.fill();
      return new THREE.CanvasTexture(c);
    })();
    [-1, 1].forEach(function (sd) {
      const win = part(new THREE.BoxGeometry(0.05, 0.42, 0.85), goldGlass, sd * 0.99, 1.78, 1.05);
      win.rotation.x = -0.18;
      part(new THREE.BoxGeometry(0.05, 0.3, 0.5), goldGlass, sd * 0.99, 1.7, 0.25);
      const pipeGeo = new THREE.CylinderGeometry(0.13, 0.13, 3.1, 12);
      pipeGeo.rotateX(Math.PI / 2);
      part(pipeGeo, darkM, sd * 1.08, 1.12, -0.5);
      for (let ri = 0; ri < 5; ri++) {
        part(new THREE.TorusGeometry(0.145, 0.028, 8, 16), metalM, sd * 1.08, 1.12, -1.7 + ri * 0.62);
      }
      const nozGeo = new THREE.CylinderGeometry(0.17, 0.2, 0.34, 12);
      nozGeo.rotateX(Math.PI / 2);
      part(nozGeo, metalM, sd * 1.08, 1.12, -2.2);
      [-1.55, 0, 1.55].forEach(function (wz) {
        part(new THREE.BoxGeometry(0.52, 0.1, 1.15), ivoryShade, sd * 1.06, 1.34, wz);
      });
    });
    const panelFrame = part(new THREE.BoxGeometry(3.5, 3.0, 0.08), darkM, 0, 2.35, -2.32);
    panelFrame.rotation.x = -0.05;
    const panel = part(new THREE.BoxGeometry(3.34, 2.84, 0.1),
      new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.3, metalness: 0.5 }), 0, 2.35, -2.32);
    panel.rotation.x = -0.05;
    part(new THREE.BoxGeometry(0.18, 1.1, 0.18), metalM, 0, 1.05, -2.28);
    part(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), metalM, 0, 2.25, 0.5);
    const dish = part(new THREE.CylinderGeometry(0.62, 0.16, 0.2, 20), ivory, 0, 2.48, 0.5);
    dish.rotation.x = 0.5;
    [[-0.7, 1.7], [-0.45, 1.05]].forEach(function (cfg) {
      part(new THREE.CylinderGeometry(0.014, 0.014, cfg[1], 6), metalM, cfg[0], 2.1 + cfg[1] / 2, -0.15);
    });
    part(new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff4444, emissiveIntensity: 2.2 }),
      -0.7, 3.85, -0.15);
    const lampTex = (function () {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,244,200,0.9)');
      grad.addColorStop(1, 'rgba(251,191,36,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    [-0.62, 0.62].forEach(function (lx) {
      part(new THREE.SphereGeometry(0.09, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff2c0, emissiveIntensity: 2.6 }),
        lx, 1.32, 2.56);
      const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
      lg.scale.set(0.85, 0.85, 1);
      lg.position.set(lx, 1.32, 2.66);
      r.add(lg);
    });
    const wheels = [];
    const tireM = mat(0x1d1f22, { roughness: 0.95, metalness: 0.05, flatShading: false });
    const hubM = new THREE.MeshStandardMaterial({ map: wheelTex, roughness: 0.35, metalness: 0.8 });
    [-1, 1].forEach(function (sd) {
      [-1.55, 0, 1.55].forEach(function (wz) {
        const w = new THREE.Group();
        w.position.set(sd * 1.06, 0.62, wz);
        const tireGeo = new THREE.TorusGeometry(0.46, 0.17, 10, 20);
        tireGeo.rotateY(Math.PI / 2);
        const tire = new THREE.Mesh(tireGeo, tireM);
        w.add(tire);
        const hubGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.12, 20);
        hubGeo.rotateZ(Math.PI / 2);
        const hub = new THREE.Mesh(hubGeo, hubM);
        w.add(hub);
        r.add(w);
        wheels.push({ mesh: w, front: wz > 1 });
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
    // Nusantara Station, rebuilt to febri's design: one long thin truss, a
    // single white module amidships, a dish on a mast, one modest solar wing
    // at the far end, tanks at the near end, and the huge glowing name board
    // behind it all. The dock keeps its local position (0, -3.4, 9.5).
    const st = new THREE.Group();
    const white = { roughness: 0.42, metalness: 0.3, flatShading: false };
    // The long thin truss spine.
    const truss = box(176, 0.9, 0.9, 0xb9c1ca, { roughness: 0.5, metalness: 0.5 });
    st.add(truss);
    for (let x = -82; x <= 82; x += 11) {
      const rib = box(0.35, 1.7, 1.7, 0x8b95a1, { metalness: 0.5, roughness: 0.45 });
      rib.position.x = x;
      st.add(rib);
    }
    // ONE white module amidships, with a dark window band and an orange ring.
    const module1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 10.5, 24), mat(0xe8ecf0, white));
    module1.rotation.z = Math.PI / 2;
    st.add(module1);
    [-1, 1].forEach(function (sd) {
      const cap = ball(3.4, 0xe8ecf0, white);
      cap.scale.set(0.45, 1, 1);
      cap.position.x = sd * 5.25;
      st.add(cap);
    });
    const winBand = new THREE.Mesh(new THREE.CylinderGeometry(3.46, 3.46, 1.3, 24), mat(0x22303e, { roughness: 0.15, metalness: 0.3 }));
    winBand.rotation.z = Math.PI / 2;
    winBand.position.x = 2.4;
    st.add(winBand);
    const ringB = new THREE.Mesh(new THREE.CylinderGeometry(3.48, 3.48, 0.55, 24), mat(0xe8622c, { roughness: 0.45, metalness: 0.3 }));
    ringB.rotation.z = Math.PI / 2;
    ringB.position.x = -3.2;
    st.add(ringB);
    const keel = box(3.2, 2.2, 3.2, 0xd8dde3, white);
    keel.position.set(0, -4.2, 0);
    st.add(keel);
    // Dish on a mast above the module.
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 9, 8), mat(0xb9c1ca, { metalness: 0.5, roughness: 0.4 }));
    mast.position.set(3.5, 7.5, 0);
    st.add(mast);
    const dish = cone(3.0, 1.6, 18, 0xe8ecf0, { roughness: 0.4 });
    dish.position.set(3.5, 12.4, 0);
    dish.rotation.x = Math.PI;
    st.add(dish);
    // One modest solar wing at the far end of the truss.
    const wings = [];
    const wing = new THREE.Group();
    wing.position.x = -72;
    for (let i = 0; i < 2; i++) {
      const panel = box(12, 0.3, 22, 0x2b50c8, { roughness: 0.3, metalness: 0.25 });
      panel.position.x = (i - 0.5) * 12.5;
      wing.add(panel);
      const frame = box(12.4, 0.18, 22.4, 0xd8dde3, { roughness: 0.4, metalness: 0.4 });
      frame.position.copy(panel.position);
      frame.position.y = -0.22;
      wing.add(frame);
    }
    st.add(wing);
    wings.push(wing);
    // Near end: two small tanks and an antenna rod.
    const tank1 = ball(1.7, 0xe8ecf0, white);
    tank1.position.set(74, 1.8, 0);
    st.add(tank1);
    const tank2 = ball(1.3, 0xd9a441, { roughness: 0.35, metalness: 0.55 });
    tank2.position.set(78.5, -1.6, 0);
    st.add(tank2);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7, 6), mat(0xb9c1ca, { metalness: 0.5, roughness: 0.4 }));
    rod.position.set(84, 3.5, 0);
    st.add(rod);
    // The docking ring hangs below the module on the approach lane (+Z face).
    const dock = new THREE.Group();
    dock.position.set(0, -3.4, 9.5);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.55, 10, 22), mat(0xe8622c, { roughness: 0.45, metalness: 0.3 }));
    dock.add(collar);
    const dockLight = ball(0.42, 0x6ef2a8, { emissive: 0x2bd97a, emissiveIntensity: 1.4 });
    dockLight.position.set(0, 3.6, 0);
    dock.add(dockLight);
    st.add(dock);
    // Navigation lights: red to port, green to starboard, white at the module.
    const navs = [];
    function nav(x, color) {
      const n = ball(0.5, color, { emissive: color, emissiveIntensity: 1.6 });
      n.position.set(x, 1.2, 0);
      st.add(n);
      navs.push(n);
      return n;
    }
    nav(-88, 0xff4444); nav(88, 0x44ff88); nav(0, 0xffffff);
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

  // HD pass: real shadow casting/receiving and environment reflections on
  // every standard material under root. Basic materials (skies, screens,
  // glows, flames) are skipped so they never block the light.
  function applyHD(root) {
    if (!root) return;
    root.traverse(function (o) {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      let std = false;
      ms.forEach(function (m) {
        if (m && m.isMeshStandardMaterial) { std = true; m.envMapIntensity = 0.5; }
      });
      if (std) { o.castShadow = true; o.receiveShadow = true; }
    });
  }

  return {
    mat: mat, box: box, cone: cone, ball: ball, dotTexture: dotTexture, applyHD: applyHD,
    buildShip: buildShip, buildAstronaut: buildAstronaut, buildRover: buildRover,
    buildStars: buildStars, buildSkyDome: buildSkyDome,
    terrainHeight: terrainHeight, buildTerrain: buildTerrain,
    buildFeature: buildFeature, buildLoot: buildLoot,
    buildLabel: buildLabel, buildStation: buildStation,
    buildNpcTool: buildNpcTool, buildNpcProp: buildNpcProp
  };
})();
