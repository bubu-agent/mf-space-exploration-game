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
    id: 'kepler-138d', name: 'Kepler-138d', kind: 'Samudra',
    tagline: 'Planet air — samudra global di bawah langit pirus.',
    fact: 'Massa jenisnya begitu rendah sehingga para astronom menduga permukaannya tertutup samudra sedalam ratusan kilometer.',
    orbit: { angle: 0.35, dist: 620 },
    body: { radius: 46, color: 0x2e7fc2, band: 0x9fd8e8, ring: false },
    surface: {
      ground: 0x2f6f8f, ground2: 0x49a6b8, rock: 0x7d8b93, accent: 0xffd9a0,
      skyTop: 0x1c5f9e, skyMid: 0x63b7d9, skyLow: 0xd9f2f2, fog: 0x9fd3dd,
      sun: 0xfff2cf, sunPower: 1.15, weather: 'none', gravity: 0.9,
      features: ['coral', 'shell', 'arch-rock'], water: true
    },
    yield: { minerals: 6, fuelCells: 2, artifact: 'Mutiara Arus Dalam' }
  },
  {
    id: 'kepler-16b', name: 'Kepler-16b', kind: 'Gurun Biner',
    tagline: 'Dua matahari terbenam di atas gurun berbatu.',
    fact: 'Planet ini mengorbit dua bintang sekaligus — bayangan ganda dan senja ganda, seperti Tatooine di dunia nyata.',
    orbit: { angle: 1.25, dist: 880 },
    body: { radius: 52, color: 0xc98d4b, band: 0xe8c88f, ring: false },
    surface: {
      ground: 0xb98a52, ground2: 0x8a5f33, rock: 0x6e4f30, accent: 0xffca7a,
      skyTop: 0x35406e, skyMid: 0xc97b4a, skyLow: 0xffd9a3, fog: 0xd9a878,
      sun: 0xffd9a3, sunPower: 1.3, weather: 'dust', gravity: 1.0,
      features: ['arch-rock', 'bones', 'dry-bush'], water: false
    },
    yield: { minerals: 8, fuelCells: 1, artifact: 'Tulang Raksasa Purba' }
  },
  {
    id: 'ogle-1195lb', name: 'OGLE-1195Lb', kind: 'Es',
    tagline: 'Dunia es di tepi zona layak huni, diterangi bintang katai merah redup.',
    fact: 'Planet es seukuran Bumi yang ditemukan lewat microlensing gravitasi, mengorbit bintang katai sangat redup sejauh 13.000 tahun cahaya.',
    orbit: { angle: 2.2, dist: 1150 },
    body: { radius: 40, color: 0xdfeef5, band: 0xa9c8dd, ring: false },
    surface: {
      ground: 0xcfe0ea, ground2: 0x9db8cc, rock: 0x7d99ad, accent: 0xbfe8ff,
      skyTop: 0x1d2b4a, skyMid: 0x5d7ea6, skyLow: 0xd7e7f2, fog: 0xc4d8e6,
      sun: 0xffd9c9, sunPower: 0.7, weather: 'snow', gravity: 0.85,
      features: ['ice-arch', 'ice-shards', 'geyser'], water: false
    },
    yield: { minerals: 5, fuelCells: 2, artifact: 'Inti Geyser Abadi' }
  },
  {
    id: 'kepler-10b', name: 'Kepler-10b', kind: 'Lava',
    tagline: 'Planet lava pertama yang terkonfirmasi — siang abadi di atas lautan magma.',
    fact: 'Mengorbit begitu dekat dengan bintangnya sehingga satu tahunnya hanya 20 jam; sisi siangnya berupa lautan lava cair.',
    orbit: { angle: 3.15, dist: 760 },
    body: { radius: 38, color: 0x54260f, band: 0xff7a26, ring: false },
    surface: {
      ground: 0x2e1a12, ground2: 0x4a2417, rock: 0x1c100b, accent: 0xff8c3a,
      skyTop: 0x14060a, skyMid: 0x571f10, skyLow: 0xd95d1e, fog: 0x3a150c,
      sun: 0xffc38a, sunPower: 1.5, weather: 'ash', gravity: 1.1,
      features: ['basalt', 'cone', 'magma-pool'], water: false
    },
    yield: { minerals: 9, fuelCells: 1, artifact: 'Jantung Basal Berdenyut' }
  },
  {
    id: 'hd-189733b', name: 'HD 189733b', kind: 'Raksasa Gas',
    tagline: 'Raksasa biru kobalt tempat hujan kaca turun menyamping.',
    fact: 'Jupiter panas berwarna biru tua; anginnya 8.700 km/jam membawa hujan silikat — pecahan kaca yang beterbangan horizontal.',
    orbit: { angle: 4.1, dist: 1420 },
    body: { radius: 96, color: 0x2456c8, band: 0x7fa8ff, ring: false },
    surface: {
      ground: 0x39508f, ground2: 0x5d7fc0, rock: 0x2c4476, accent: 0xa8ccff,
      skyTop: 0x0a1e56, skyMid: 0x2456c8, skyLow: 0x8fb4ff, fog: 0x5d84d6,
      sun: 0xd6e6ff, sunPower: 1.0, weather: 'glassrain', gravity: 1.25,
      features: ['float-crystal', 'lantern', 'shard-field'], water: false, floating: true
    },
    yield: { minerals: 4, fuelCells: 3, artifact: 'Lentera Badai Kaca' }
  },
  {
    id: 'kepler-186f', name: 'Kepler-186f', kind: 'Hutan',
    tagline: 'Sepupu Bumi di zona layak huni — hutan merah di bawah matahari katai.',
    fact: 'Planet seukuran Bumi pertama di zona layak huni bintang lain; cahayanya membuat fotosintesis beradaptasi ke arah merah.',
    orbit: { angle: 5.05, dist: 1020 },
    body: { radius: 44, color: 0x3f7a3a, band: 0x86b86a, ring: false },
    surface: {
      ground: 0x39512e, ground2: 0x5d7a3a, rock: 0x5a5148, accent: 0xff9d7a,
      skyTop: 0x2c3550, skyMid: 0x9a6a58, skyLow: 0xf2c9a3, fog: 0x86966e,
      sun: 0xffc9a3, sunPower: 0.95, weather: 'pollen', gravity: 1.0,
      features: ['pine', 'fern', 'mushroom-ring'], water: false
    },
    yield: { minerals: 7, fuelCells: 2, artifact: 'Jamur Peri Bercahaya' }
  },
  {
    id: 'kepler-452b', name: 'Kepler-452b', kind: 'Kristal',
    tagline: 'Sepupu tertua Bumi — dataran kristal di bawah bintang mirip Matahari.',
    fact: 'Mengorbit bintang sangat mirip Matahari selama 385 hari; usianya 6 miliar tahun, lebih tua dari tata surya kita.',
    orbit: { angle: 5.95, dist: 1280 },
    body: { radius: 48, color: 0x8a6fd6, band: 0xd0bfff, ring: true },
    surface: {
      ground: 0x4a3f6e, ground2: 0x6e5d9e, rock: 0x3a2f56, accent: 0xd0bfff,
      skyTop: 0x241a4a, skyMid: 0x6e5db0, skyLow: 0xe3d9ff, fog: 0x9a8ad0,
      sun: 0xfff3d6, sunPower: 1.1, weather: 'none', gravity: 1.05,
      features: ['crystal', 'rune-ring', 'crystal-bridge'], water: false
    },
    yield: { minerals: 8, fuelCells: 2, artifact: 'Rune Kepler Tertua' }
  }
];

// What a landing party can pick up. Minerals pay for nothing directly — they are the
// expedition's score and, traded at the ship, they refine into fuel (5 mineral = 10 fuel).
SG.LOOT = {
  mineral: { label: 'Mineral', color: 0xffd75e },
  fuelcell: { label: 'Sel Bahan Bakar', color: 0x6ef2a8 },
  artifact: { label: 'Artefak', color: 0xff8ce8 }
};
