// planets.js — the seven exoplanets of Ekspedisi ULAR-1 and the expedition's shared data.
// Every world is a real catalogued exoplanet; its game theme follows what astronomers
// actually report about it (a tidally locked lava world, a hot Jupiter with glass rain,
// a planet in the habitable zone of a red dwarf, and so on). All surface dressing is
// derived from these records plus a seeded random stream, so a planet always looks the
// same on every visit and in every screenshot.
'use strict';

window.SG = window.SG || {};

// mulberry32: a tiny deterministic random stream. One stream per planet, seeded by the
// planet's index, keeps terrain, scatter and collectible placement reproducible.
SG.makeRng = function (seed) {
  let a = (seed * 2654435761) >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// The expedition catalogue. `orbit` is the planet's berth in the space map (angle and
// distance from the chart centre), `surface` drives the terrain/sky builders, and
// `yield` says what a landing party can gather there.
SG.PLANETS = [
  {
    id: 'kepler-138d', name: 'Kepler-138d', kind: 'Ocean',
    tagline: 'Planet air — samudra global di bawah langit pirus.',
    fact: 'Its density is so low that astronomers suspect its surface is covered by an ocean hundreds of kilometres deep.',
    orbit: { angle: 0.35, dist: 1600 },
    body: { radius: 46, color: 0x2e7fc2, band: 0x9fd8e8, ring: false },
    surface: {
      ground: 0x2f6f8f, ground2: 0x49a6b8, rock: 0x7d8b93, accent: 0xffd9a0,
      skyTop: 0x1c5f9e, skyMid: 0x63b7d9, skyLow: 0xd9f2f2, fog: 0x9fd3dd,
      sun: 0xfff2cf, sunPower: 1.15, weather: 'none', gravity: 0.9,
      features: ['coral', 'shell', 'arch-rock'], water: true
    },
    yield: { minerals: 6, fuelCells: 2, artifact: 'Pearl of the Deep Current' }
  },
  {
    id: 'kepler-16b', name: 'Kepler-16b', kind: 'Binary Desert',
    tagline: 'Dua matahari terbenam di atas gurun berbatu.',
    fact: 'This planet orbits two stars at once — double shadows and double sunsets, a real-life Tatooine.',
    orbit: { angle: 1.25, dist: 2300 },
    body: { radius: 52, color: 0xc98d4b, band: 0xe8c88f, ring: false },
    surface: {
      ground: 0xb98a52, ground2: 0x8a5f33, rock: 0x6e4f30, accent: 0xffca7a,
      skyTop: 0x35406e, skyMid: 0xc97b4a, skyLow: 0xffd9a3, fog: 0xd9a878,
      sun: 0xffd9a3, sunPower: 1.3, weather: 'dust', gravity: 1.0,
      features: ['arch-rock', 'bones', 'dry-bush'], water: false
    },
    yield: { minerals: 8, fuelCells: 1, artifact: 'Ancient Giant Bone' }
  },
  {
    id: 'ogle-1195lb', name: 'OGLE-1195Lb', kind: 'Ice',
    tagline: 'Dunia es di tepi zona layak huni, diterangi bintang katai merah redup.',
    fact: 'An Earth-sized ice planet found by gravitational microlensing, orbiting a very faint dwarf star 13,000 light-years away.',
    orbit: { angle: 2.2, dist: 3000 },
    body: { radius: 40, color: 0xdfeef5, band: 0xa9c8dd, ring: false },
    surface: {
      ground: 0xcfe0ea, ground2: 0x9db8cc, rock: 0x7d99ad, accent: 0xbfe8ff,
      skyTop: 0x1d2b4a, skyMid: 0x5d7ea6, skyLow: 0xd7e7f2, fog: 0xc4d8e6,
      sun: 0xffd9c9, sunPower: 0.7, weather: 'snow', gravity: 0.85,
      features: ['ice-arch', 'ice-shards', 'geyser'], water: false
    },
    yield: { minerals: 5, fuelCells: 2, artifact: 'Eternal Geyser Core' }
  },
  {
    id: 'kepler-10b', name: 'Kepler-10b', kind: 'Lava',
    tagline: 'Planet lava pertama yang terkonfirmasi — siang abadi di atas lautan magma.',
    fact: 'It orbits so close to its star that its year lasts only 20 hours; its day side is an ocean of molten lava.',
    orbit: { angle: 3.15, dist: 2000 },
    body: { radius: 38, color: 0x54260f, band: 0xff7a26, ring: false },
    surface: {
      ground: 0x2e1a12, ground2: 0x4a2417, rock: 0x1c100b, accent: 0xff8c3a,
      skyTop: 0x14060a, skyMid: 0x571f10, skyLow: 0xd95d1e, fog: 0x3a150c,
      sun: 0xffc38a, sunPower: 1.5, weather: 'ash', gravity: 1.1,
      features: ['basalt', 'cone', 'magma-pool'], water: false
    },
    yield: { minerals: 9, fuelCells: 1, artifact: 'Pulsing Basalt Heart' }
  },
  {
    id: 'hd-189733b', name: 'HD 189733b', kind: 'Gas Giant',
    tagline: 'Raksasa biru kobalt tempat hujan kaca turun menyamping.',
    fact: 'A deep-blue hot Jupiter; its 8,700 km/h winds carry silicate rain — shards of glass flying sideways.',
    orbit: { angle: 4.1, dist: 3700 },
    body: { radius: 96, color: 0x2456c8, band: 0x7fa8ff, ring: false },
    surface: {
      ground: 0x39508f, ground2: 0x5d7fc0, rock: 0x2c4476, accent: 0xa8ccff,
      skyTop: 0x0a1e56, skyMid: 0x2456c8, skyLow: 0x8fb4ff, fog: 0x5d84d6,
      sun: 0xd6e6ff, sunPower: 1.0, weather: 'glassrain', gravity: 1.25,
      features: ['float-crystal', 'lantern', 'shard-field'], water: false, floating: true
    },
    yield: { minerals: 4, fuelCells: 3, artifact: 'Glass Storm Lantern' }
  },
  {
    id: 'kepler-186f', name: 'Kepler-186f', kind: 'Forest',
    tagline: 'Sepupu Bumi di zona layak huni — hutan merah di bawah matahari katai.',
    fact: 'The first Earth-sized planet in another star habitable zone; its light pushes photosynthesis toward the red.',
    orbit: { angle: 5.05, dist: 2650 },
    body: { radius: 44, color: 0x3f7a3a, band: 0x86b86a, ring: false },
    surface: {
      ground: 0x39512e, ground2: 0x5d7a3a, rock: 0x5a5148, accent: 0xff9d7a,
      skyTop: 0x2c3550, skyMid: 0x9a6a58, skyLow: 0xf2c9a3, fog: 0x86966e,
      sun: 0xffc9a3, sunPower: 0.95, weather: 'pollen', gravity: 1.0,
      features: ['pine', 'fern', 'mushroom-ring'], water: false
    },
    yield: { minerals: 7, fuelCells: 2, artifact: 'Glowing Fairy Mushroom' }
  },
  {
    id: 'kepler-452b', name: 'Kepler-452b', kind: 'Crystal',
    tagline: 'Sepupu tertua Bumi — dataran kristal di bawah bintang mirip Matahari.',
    fact: 'It orbits a star much like the Sun every 385 days; at 6 billion years old, it is older than our solar system.',
    orbit: { angle: 5.95, dist: 3350 },
    body: { radius: 48, color: 0x8a6fd6, band: 0xd0bfff, ring: true },
    surface: {
      ground: 0x4a3f6e, ground2: 0x6e5d9e, rock: 0x3a2f56, accent: 0xd0bfff,
      skyTop: 0x241a4a, skyMid: 0x6e5db0, skyLow: 0xe3d9ff, fog: 0x9a8ad0,
      sun: 0xfff3d6, sunPower: 1.1, weather: 'none', gravity: 1.05,
      features: ['crystal', 'rune-ring', 'crystal-bridge'], water: false
    },
    yield: { minerals: 8, fuelCells: 2, artifact: 'Oldest Kepler Rune' }
  }
];

// What a landing party can pick up. Minerals pay for nothing directly — they are the
// expedition's score and, traded at the ship, they refine into fuel (5 mineral = 10 fuel).
SG.LOOT = {
  mineral: { label: 'Mineral', color: 0xffd75e },
  fuelcell: { label: 'Fuel Cell', color: 0x6ef2a8 },
  artifact: { label: 'Artifact', color: 0xff8ce8 }
};

// The resident crews: three astronaut NPCs work every planet's surface, each with a
// name, a role, an accent colour for their suit trim and label, an activity they
// perform until the player walks up, and three lines of their own to say.
SG.PLANET_NPCS = {
  'kepler-138d': [
          { name:'Nadia', role:'Ocean Researcher', act:'sample', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'The water samples from this pool are perfectly salty — Kepler-138d’s global ocean has no land at all; this rare sand atoll is the only ground we have.',
            'The artifact on this planet is detected from beneath the surface. Follow the objective arrow on your HUD, Captain — don’t miss it.',
            'It almost never stops raining here. Good thing our suits are sealed — my samples stay dry inside their tubes.' ] },
          { name:'Bima', role:'Buoy Technician', act:'repair', accent:0xf59e0b, css:'rgba(245,158,11,.95)', lines:[
            'I’m repairing this sensor buoy — it monitors the ocean tides and the rain weather for the base.',
            'Those blue energy crystals on the beach can refuel your ship, Captain. Take some — the stock grows back.',
            'When the waves are high, better explore by rover. Walking on wet sand is heavy going, trust me.' ] },
          { name:'Sinta', role:'Coast Surveyor', act:'patrol', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'I patrol around this atoll every hour — making sure no mineral chunks drift away with the current.',
            'Minerals on an ocean planet usually gather not far from the shoreline. Check your mineral HUD, Captain.',
            'Kepler-138d’s sky is a different blue — the reflection of its global ocean reaches the atmosphere. Beautiful, but don’t forget the mission!' ] }
        ],
  'kepler-16b': [
          { name:'Joko', role:'Iron Sand Miner', act:'mine', accent:0xf59e0b, css:'rgba(245,158,11,.95)', lines:[
            'Kepler-16b’s sand is rich in iron — one swing of the pickaxe gets a good chunk. Mining here has the richest stock, Captain!',
            'It’s 57 degrees out there. Lucky this suit’s cooler is loyal — don’t stand still too long under those two suns.',
            'This planet’s artifact is buried in the hilly sector. The pointer arrow on your HUD never lies — just follow it.' ] },
          { name:'Rina', role:'Desert Surveyor', act:'scan', accent:0x22d3ee, css:'rgba(34,211,238,.95)', lines:[
            'My scanner reads strange vibrations from the big dune — the same pattern as artifact sites on other planets.',
            'Dust storms here arrive without warning. If your HUD fog thickens, finish your business quickly.',
            'Two suns make our shadows double. Dizzying at first — in time they become a natural compass.' ] },
          { name:'Dedi', role:'Desert Outpost Guard', act:'patrol', accent:0xf87171, css:'rgba(248,113,113,.95)', lines:[
            'I keep circling my guard post — this desert is vast, and it’s easy to get lost among dunes that all look alike.',
            'Use the rover to explore far, Captain. Walking on hot sand drains time and energy.',
            'A double sunset on Kepler-16b is a once-in-a-lifetime sight. But remember: desert nights bite with cold.' ] }
        ],
  'ogle-1195lb': [
          { name:'Putri', role:'Ice Driller', act:'mine', accent:0x67e8f9, css:'rgba(103,232,249,.95)', lines:[
            'My drill is cutting slowly through OGLE-1195Lb’s ice — beneath this white layer lies mineral frozen for millions of years.',
            'Minus 88 degrees, Captain. My gloves are double-layered and my fingertips still tingle.',
            'The ice cracks that reflect starlight aren’t just beautiful — mineral chunks usually line the cracks.' ] },
          { name:'Andi', role:'Ice Core Researcher', act:'sample', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'This ice core is like the planet’s diary — every layer stores the climate of thousands of years ago.',
            'The artifact on this ice planet is detected frozen inside the cracked plain. Your artifact scanner will pulse faster as you near it.',
            'A snowstorm can arrive within minutes. If your view whites out completely, stop and wait it out.' ] },
          { name:'Maya', role:'Ice Sky Observer', act:'observe', accent:0xa78bfa, css:'rgba(167,139,250,.95)', lines:[
            'OGLE-1195Lb’s sky is so clear — my telescope can peek at its little moon in detail from here.',
            'One moon orbits this planet. When it passes overhead, the ice surface glitters like a giant mirror.',
            'If you find energy crystals, Captain, take them — extra fuel is always useful on a planet this cold.' ] }
        ],
  'kepler-10b': [
          { name:'Rudi', role:'Magma Miner', act:'mine', accent:0xf97316, css:'rgba(249,115,22,.95)', lines:[
            'Step carefully, Captain — the crust beneath us is thin, and below it runs a river of 480-degree magma.',
            'Mining Kepler-10b is dangerous, but its minerals are the finest in this sector. The risk is worth it!',
            'My pickaxe is coated in heat-proof ceramic. A regular one melted in my first week here.' ] },
          { name:'Tania', role:'Volcanologist', act:'scan', accent:0xfbbf24, css:'rgba(251,191,36,.95)', lines:[
            'My scanner maps the magma flows beneath the crust — I mark the safe paths for explorers with care.',
            'The artifact signal on this planet pulses with the lava flow. It’s buried near a glowing crack — approach carefully.',
            'Volcanic ash drifts here constantly. Our gold visors aren’t fashion — they shield us from the magma’s glare.' ] },
          { name:'Beni', role:'Cooling Technician', act:'repair', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'This cooling unit is our lifeline on Kepler-10b. If it ever fails, all surface activity stops completely.',
            'If your ship’s hull gets dinged by an asteroid, head home to the station — Technician Bimo there is a master patcher.',
            'My boots have active cooling soles. Standing still too long in one spot is still not advised, Captain.' ] }
        ],
  'hd-189733b': [
          { name:'Galih', role:'Storm Observer', act:'observe', accent:0xc4b5fd, css:'rgba(196,181,253,.95)', lines:[
            'That continent-sized purple storm — I watch it every day from this platform. It never truly sleeps.',
            'We stand on a floating platform above a gas giant, Captain. Beneath us: only clouds and 20-metre-per-second winds.',
            'HD 189733b’s great ring is clearly visible from here when the storm calms. The best view in the whole sector!' ] },
          { name:'Wulan', role:'Platform Technician', act:'repair', accent:0xf472b6, css:'rgba(244,114,182,.95)', lines:[
            'I keep checking this platform’s anchors — HD 189733b’s winds show no mercy; every bolt must be perfect.',
            'Don’t explore too far from the platform, Captain — the safe area on this planet is narrower than on the others.',
            'That electric storm lightning in the distance isn’t fireworks — it’s a reminder why all our gear is properly grounded.' ] },
          { name:'Eko', role:'Atmosphere Drone Operator', act:'scan', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'My drone dives into the lower cloud layers gathering data — this scanner in my hand is both its control and its screen.',
            'The artifact on this gas giant fell from orbit and got caught on a cloud platform. Its signal is strong, Captain — follow the arrow.',
            'Two moons orbit this planet. Sometimes both align with its ring — a moment I always photograph.' ] }
        ],
  'kepler-186f': [
          { name:'Tari', role:'Botanist', act:'tend', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'Kepler-186f’s plants pulse like they’re breathing — I spray them with nutrients every morning. It’s like they know me.',
            'This giant forest is rich in oxygen. The only planet in the sector whose air feels this alive.',
            'Its artifact hides among the giant trees. Listen to your scanner’s pulse — and don’t damage the roots.' ] },
          { name:'Fajar', role:'Flora Researcher', act:'scan', accent:0xfbbf24, css:'rgba(251,191,36,.95)', lines:[
            'My scanner logged another new species this morning — this forest isn’t done surprising us.',
            'Minerals on a forest planet are often moss-covered at the feet of big trees. Check the oldest trunks’ bases.',
            'The drizzle and thin mist here are nearly permanent. That’s exactly what keeps the forest pulsing green.' ] },
          { name:'Lestari', role:'Forest Ranger', act:'patrol', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'I patrol the forest keeping explorer paths safe — fallen trees I mark, crossing roots I record.',
            'Take the rover slowly in this forest, Captain. Its giant roots are no softer than rock.',
            'One moon orbits above this forest. At full moon the whole canopy glows soft green. Magical.' ] }
        ],
  'kepler-452b': [
          { name:'Cakra', role:'Crystal Miner', act:'mine', accent:0xa78bfa, css:'rgba(167,139,250,.95)', lines:[
            'Kepler-452b’s crystal towers glow from within — one tap of the pickaxe and the shards sing. No lie — just listen.',
            'This planet keeps no artifact, Captain — but its crystal mines are a mineral treasure in themselves.',
            'Its atmosphere is thin and electrically charged. The hair inside my helmet stands on end — it tickles.' ] },
          { name:'Intan', role:'Resonance Scanner', act:'scan', accent:0xf0abfc, css:'rgba(240,171,252,.95)', lines:[
            'I scan the crystal towers’ resonance — their frequency shifts with the starlight, like a giant musical instrument.',
            'The purple mist and floating crystals here aren’t a hallucination, Captain — this planet’s magnetic field is truly strange.',
            'The energy crystals on this planet glow the brightest. If your ship’s fuel runs low, harvest a few.' ] },
          { name:'Damar', role:'Sample Collector', act:'sample', accent:0x67e8f9, css:'rgba(103,232,249,.95)', lines:[
            'I collect these crystal shards for the station lab — Dr. Laras is waiting for the seventh wave’s samples.',
            'Minus 12 here feels light next to the ice planet. The heavy part is standing still — the crystals feel like they’re watching us.',
            'If you want to mine, Captain, the minerals around the big crystal towers are usually the densest.' ] }
        ]
};

// The crew of Stasiun Nusantara: four astronauts who live and work aboard, each with
// a post inside the station, an accent colour, and three lines for whoever docks.
SG.STATION_CREW = [
  { name: 'Sari', role: 'Station Commander', accent: 0xffd75e, post: 'mission', lines: [
    'Welcome to Nusantara Station, Captain. I am Commander Sari — this station is home to all of us among the stars.',
    'The mission terminal behind me records the artifacts you’ve brought. Seven planets, seven artifacts — collect them all, then return here.',
    'The crews on those planets are the finest people I know. Say hello when you stop by — they love having a guest.' ] },
  { name: 'Bimo', role: 'Station Technician', accent: 0xf59e0b, post: 'repair', lines: [
    'I’m Bimo, the technician here. The repair terminal is my domain: 8 minerals and ULAR-1’s hull and tank are like new again.',
    'The fuel terminal next door is also my build — 10 minerals for +40 fuel. Cheap, compared to drifting out of gas.',
    'I used to serve on Kepler-10b with Rudi. My cooling boots still bear the melt marks to this day.' ] },
  { name: 'Laras', role: 'Hydroponics Researcher', accent: 0x4ade80, post: 'hydro', lines: [
    'Dr. Laras, hydroponics researcher. These tubes grow vegetables and fresh oxygen for the whole station.',
    'Seedlings from Kepler-186f grow fastest here — its red light, they say, is perfect for photosynthesis.',
    'The artifacts you collect are displayed in that case. Your collection lights up this room, Captain.' ] },
  { name: 'Raka', role: 'Deck Patrol Cadet', accent: 0x38bdf8, post: 'patrol', lines: [
    'Cadet Raka, ready! My duty is patrolling the deck — making sure every door, panel and crew member is safe and sound.',
    'I’m still a cadet, but my dream is to fly ULAR-1 like you, Captain. Wish me luck passing the pilot exam this year!',
    'That SAPU-1 robot is my patrol buddy. It doesn’t talk, but this deck shines thanks to it.' ] }
];
