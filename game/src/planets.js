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

// The resident crews: three astronaut NPCs work every planet's surface, each with a
// name, a role, an accent colour for their suit trim and label, an activity they
// perform until the player walks up, and three lines of their own to say.
SG.PLANET_NPCS = {
  'kepler-138d': [
          { name:'Nadia', role:'Peneliti Samudra', act:'sample', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'Sampel air dari genangan ini asinnya pas — samudra global Kepler-138d memang tidak punya daratan sama sekali, yang kita pijak ini atol pasir langka.',
            'Artefak di planet ini terdeteksi dari bawah permukaan. Ikuti panah penunjuk objek di HUD-mu, Kapten — jangan sampai kelewatan.',
            'Hujan di sini hampir tidak pernah berhenti. Untung baju antariksa kita kedap — sampel saya tetap kering di dalam tabung.' ] },
          { name:'Bima', role:'Teknisi Pelampung', act:'repair', accent:0xf59e0b, css:'rgba(245,158,11,.95)', lines:[
            'Pelampung sensor ini saya perbaiki — dia yang memantau pasang samudra dan cuaca hujan buat pangkalan.',
            'Kristal energi biru di pantai itu bisa mengisi bahan bakar pesawatmu, Kapten. Ambil saja, stoknya tumbuh lagi kok.',
            'Kalau ombak lagi tinggi, mending jelajah pakai rover. Jalan kaki di pasir basah itu berat, percaya sama saya.' ] },
          { name:'Sinta', role:'Surveyor Pantai', act:'patrol', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'Saya patroli memutari atol ini tiap jam — memastikan tidak ada bongkahan mineral yang hanyut terbawa arus.',
            'Bongkahan mineral di planet samudra biasanya berkumpul tidak jauh dari garis pantai. Cek HUD mineralmu, Kapten.',
            'Langit Kepler-138d itu birunya beda — pantulan samudra globalnya sampai ke atmosfer. Indah, tapi jangan lupa misi!' ] }
        ],
  'kepler-16b': [
          { name:'Joko', role:'Penambang Pasir Besi', act:'mine', accent:0xf59e0b, css:'rgba(245,158,11,.95)', lines:[
            'Pasir Kepler-16b ini kaya besi — sekali ayun beliung dapat bongkahan bagus. Tambang di sini stoknya paling melimpah, Kapten!',
            'Panasnya 57 derajat di luar sana. Untung pendingin baju ini setia — jangan kelamaan diam di bawah dua matahari itu.',
            'Artefak planet ini terkubur di sektor berbukit. Panah penunjuk di HUD-mu tidak pernah bohong, ikuti saja.' ] },
          { name:'Rina', role:'Surveyor Gurun', act:'scan', accent:0x22d3ee, css:'rgba(34,211,238,.95)', lines:[
            'Pemindai saya membaca getaran aneh dari arah bukit pasir besar — pola yang sama seperti lokasi artefak di planet lain.',
            'Badai debu di sini datang tanpa aba-aba. Kalau kabut HUD mulai pekat, selesaikan urusanmu cepat-cepat ya.',
            'Dua matahari membuat bayangan kita dobel. Awalnya pusing, lama-lama jadi penunjuk arah alami.' ] },
          { name:'Dedi', role:'Penjaga Pos Gurun', act:'patrol', accent:0xf87171, css:'rgba(248,113,113,.95)', lines:[
            'Pos jaga saya kelilingi terus — gurun ini luas, gampang sekali tersesat di antara bukit pasir yang mirip semua.',
            'Pakai rover kalau mau menjelajah jauh, Kapten. Jalan kaki di pasir panas menguras tenaga dan waktu.',
            'Senja dobel di Kepler-16b itu wajib dilihat sekali seumur hidup. Tapi ingat: malam di gurun dinginnya menusuk.' ] }
        ],
  'ogle-1195lb': [
          { name:'Putri', role:'Pengebor Es', act:'mine', accent:0x67e8f9, css:'rgba(103,232,249,.95)', lines:[
            'Bor saya menembus es OGLE-1195Lb pelan-pelan — di bawah lapisan putih ini ada mineral yang membeku jutaan tahun.',
            'Minus 88 derajat, Kapten. Sarung tangan saya sudah dua lapis, tetap saja ujung jari kesemutan.',
            'Retakan es yang memantulkan cahaya bintang itu bukan cuma indah — di sepanjang retakan biasanya ada bongkahan mineral.' ] },
          { name:'Andi', role:'Peneliti Inti Es', act:'sample', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'Silinder es ini seperti buku harian planet — tiap lapisannya menyimpan iklim ribuan tahun lalu.',
            'Artefak di planet es terdeteksi membeku di dalam dataran retak. Pemindai artefakmu akan berdenyut makin dekat.',
            'Badai salju bisa datang dalam hitungan menit. Kalau pandanganmu memutih total, berhenti dan tunggu reda.' ] },
          { name:'Maya', role:'Pengamat Langit Es', act:'observe', accent:0xa78bfa, css:'rgba(167,139,250,.95)', lines:[
            'Langit OGLE-1195Lb itu jernih sekali — teleskop saya bisa mengintip bulan kecilnya dengan jelas dari sini.',
            'Satu bulan mengorbit planet ini. Saat dia lewat di atas kepala, permukaan es berkilau seperti cermin raksasa.',
            'Kalau Kapten menemukan kristal energi, ambil ya — bahan bakar ekstra selalu berguna di planet sedingin ini.' ] }
        ],
  'kepler-10b': [
          { name:'Rudi', role:'Penambang Magma', act:'mine', accent:0xf97316, css:'rgba(249,115,22,.95)', lines:[
            'Hati-hati melangkah, Kapten — kerak di bawah kita tipis, di bawahnya sungai magma 480 derajat.',
            'Tambang Kepler-10b memang berbahaya, tapi mineralnya paling berkualitas di sektor ini. Risiko sebanding!',
            'Beliung saya dilapisi keramik tahan panas. Yang biasa sudah meleleh dari minggu pertama saya di sini.' ] },
          { name:'Tania', role:'Ahli Vulkanologi', act:'scan', accent:0xfbbf24, css:'rgba(251,191,36,.95)', lines:[
            'Pemindai saya memetakan aliran magma di bawah kerak — jalur aman buat penjelajah saya tandai dengan cermat.',
            'Sinyal artefak di planet ini berdenyut mengikuti aliran lava. Dia terkubur dekat retakan menyala, hati-hati mendekatnya.',
            'Abu vulkanik beterbangan terus di sini. Visor emas kita bukan gaya-gayaan — itu pelindung dari silau magma.' ] },
          { name:'Beni', role:'Teknisi Pendingin', act:'repair', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'Unit pendingin ini nyawa kami di Kepler-10b. Sekali dia mogok, semua aktivitas permukaan berhenti total.',
            'Kalau lambung pesawatmu lecet kena asteroid, pulang ke stasiun — Teknisi Bimo di sana jago menambal.',
            'Sepatu saya bersol pendingin aktif. Berdiri diam terlalu lama di satu titik tetap tidak dianjurkan, Kapten.' ] }
        ],
  'hd-189733b': [
          { name:'Galih', role:'Pengamat Badai', act:'observe', accent:0xc4b5fd, css:'rgba(196,181,253,.95)', lines:[
            'Badai mata ungu sebesar benua itu saya amati tiap hari dari platform ini — dia tidak pernah benar-benar tidur.',
            'Kita berdiri di platform terapung di atas raksasa gas, Kapten. Di bawah kita cuma awan dan angin 20 meter per detik.',
            'Cincin raksasa HD 189733b terlihat jelas dari sini saat badai mereda. Pemandangan terbaik di seluruh sektor!' ] },
          { name:'Wulan', role:'Teknisi Platform', act:'repair', accent:0xf472b6, css:'rgba(244,114,182,.95)', lines:[
            'Jangkar platform ini saya periksa terus — angin di HD 189733b tidak kenal ampun, semua baut harus sempurna.',
            'Jangan menjelajah terlalu jauh dari platform, Kapten — batas area aman di planet ini lebih sempit dari planet lain.',
            'Petir badai listrik di kejauhan itu bukan kembang api — itu pengingat kenapa semua alat kami diground dengan baik.' ] },
          { name:'Eko', role:'Operator Drone Atmosfer', act:'scan', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'Drone saya menyelam ke lapisan awan bawah mengambil data — pemindai di tangan saya ini kendali sekaligus layarnya.',
            'Artefak di raksasa gas ini jatuh dari orbit dan tersangkut di platform awan. Sinyalnya kuat, Kapten, ikuti panahnya.',
            'Dua bulan mengorbit planet ini. Kadang keduanya sejajar dengan cincinnya — momen yang selalu saya foto.' ] }
        ],
  'kepler-186f': [
          { name:'Tari', role:'Ahli Botani', act:'tend', accent:0x4ade80, css:'rgba(74,222,128,.95)', lines:[
            'Tanaman Kepler-186f ini berdenyut seperti bernapas — saya menyemprotnya dengan nutrisi tiap pagi. Dia seperti mengenali saya.',
            'Hutan raksasa ini kaya oksigen. Satu-satunya planet di sektor ini yang udaranya terasa "hidup" begini.',
            'Artefaknya tersembunyi di antara pepohonan raksasa. Dengarkan denyut pemindaimu — dan jangan merusak akarnya ya.' ] },
          { name:'Fajar', role:'Peneliti Flora', act:'scan', accent:0xfbbf24, css:'rgba(251,191,36,.95)', lines:[
            'Pemindai saya mencatat spesies baru lagi pagi ini — hutan ini belum selesai memberi kejutan.',
            'Bongkahan mineral di planet hutan sering tertutup lumut di kaki pohon besar. Periksa pangkal batang yang paling tua.',
            'Gerimis dan kabut tipis di sini hampir permanen. Justru itu yang membuat hutannya berdenyut hijau terus.' ] },
          { name:'Lestari', role:'Penjaga Hutan', act:'patrol', accent:0x38bdf8, css:'rgba(56,189,248,.95)', lines:[
            'Saya patroli keliling hutan memastikan jalur penjelajah aman — pohon tumbang saya tandai, akar melintang saya catat.',
            'Pakai rover pelan-pelan saja di hutan ini, Kapten. Akar raksasanya tidak kalah keras dari batu.',
            'Satu bulan mengorbit di atas hutan ini. Saat purnama, seluruh kanopi berpendar hijau lembut. Ajaib.' ] }
        ],
  'kepler-452b': [
          { name:'Cakra', role:'Penambang Kristal', act:'mine', accent:0xa78bfa, css:'rgba(167,139,250,.95)', lines:[
            'Menara kristal Kepler-452b berpendar dari dalam — sekali ketuk beliung, serpihnya bernyanyi. Tidak bohong, dengarkan saja.',
            'Planet ini tidak menyimpan artefak, Kapten — tapi tambang kristalnya sendiri adalah harta karun mineral.',
            'Atmosfernya tipis dan bermuatan listrik. Rambut di dalam helm saya berdiri terus, rasanya geli.' ] },
          { name:'Intan', role:'Pemindai Resonansi', act:'scan', accent:0xf0abfc, css:'rgba(240,171,252,.95)', lines:[
            'Saya memindai resonansi menara kristal — frekuensinya berubah mengikuti cahaya bintang, seperti instrumen musik raksasa.',
            'Kabut ungu dan kristal melayang di sini bukan halusinasi, Kapten — medan magnet planet ini memang aneh.',
            'Kristal energi di planet ini berpendar paling terang. Kalau bahan bakar pesawatmu menipis, panenlah beberapa.' ] },
          { name:'Damar', role:'Kolektor Sampel', act:'sample', accent:0x67e8f9, css:'rgba(103,232,249,.95)', lines:[
            'Serpih kristal ini saya kumpulkan untuk lab stasiun — Dr. Laras sudah menunggu sampel gelombang ketujuh.',
            'Suhu minus 12 di sini terasa ringan dibanding planet es. Yang berat itu diam lama — kristalnya seperti memperhatikan kita.',
            'Kalau Kapten mau menambang, bongkahan mineral di sekitar menara kristal besar biasanya paling padat isinya.' ] }
        ]
};

// The crew of Stasiun Nusantara: four astronauts who live and work aboard, each with
// a post inside the station, an accent colour, and three lines for whoever docks.
SG.STATION_CREW = [
  { name: 'Sari', role: 'Komandan Stasiun', accent: 0xffd75e, post: 'mission', lines: [
    'Selamat datang di Stasiun Nusantara, Kapten. Saya Komandan Sari — stasiun ini rumah bagi kita semua di antara bintang-bintang.',
    'Terminal misi di belakang saya mencatat artefak yang sudah kamu bawa. Tujuh planet, tujuh artefak — kumpulkan semuanya, lalu kembali ke sini.',
    'Awak planet-planet itu orang-orang terbaik yang saya kenal. Sapa mereka kalau mampir — mereka senang ada tamu.' ] },
  { name: 'Bimo', role: 'Teknisi Stasiun', accent: 0xf59e0b, post: 'repair', lines: [
    'Saya Bimo, teknisi di sini. Terminal perbaikan itu urusan saya: 8 mineral, lambung dan tangki ULAR-1 saya bikin seperti baru lagi.',
    'Terminal bahan bakar di sebelah juga hasil rakitan saya — 10 mineral jadi +40 BBM. Murah meriah dibanding terapung-apung kehabisan bensin.',
    'Dulu saya bertugas di Kepler-10b sama Rudi. Sepatu pendingin saya masih ada bekas lelehnya sampai sekarang.' ] },
  { name: 'Laras', role: 'Peneliti Hidroponik', accent: 0x4ade80, post: 'hydro', lines: [
    'Dr. Laras, peneliti hidroponik. Tabung-tabung ini menumbuhkan sayur dan oksigen segar untuk seluruh stasiun.',
    'Bibit dari Kepler-186f tumbuh paling cepat di sini — cahaya merah katainya memang cocok untuk fotosintesis.',
    'Artefak yang kamu kumpulkan kami pajang di etalase itu. Koleksimu menerangi ruangan ini, Kapten.' ] },
  { name: 'Raka', role: 'Kadet Patroli Dek', accent: 0x38bdf8, post: 'patrol', lines: [
    'Kadet Raka, siap! Tugas saya patroli keliling dek — memastikan semua pintu, panel, dan kru aman terkendali.',
    'Saya masih kadet, tapi cita-cita saya menerbangkan ULAR-1 seperti Kapten. Doakan lulus ujian pilot tahun ini!',
    'Robot SAPU-1 itu teman patroli saya. Dia tidak bicara, tapi dek ini kinclong berkat dia.' ] }
];
