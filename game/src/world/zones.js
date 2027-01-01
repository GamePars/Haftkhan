// The seven "خان" — palette, atmosphere, props and lore per zone. Source of truth for the world's lighting rig,
// sky, fog, road/curb tints, mountain layers, ambient particles and set dressing. Every khan must be recognisable
// in one second of gameplay (ART_UX_BIBLE_2.2 §1). Colours are sRGB CSS strings.
export const KHAN_ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم'];
export const ZONES = [
  {
    id: 'lion', name: 'بیشهٔ شیر', title: 'خان اول — بیشهٔ شیر',
    lore: 'رخش در خواب رستم، شیرِ بیشه را کشت.', boss: 'شیرِ بیشه',
    // dawn meadow: low warm sun ahead-left (long shadows toward the rider), peach horizon, cool blue zenith
    skyTop: '#4f8fd6', skyHor: '#ffcf9a', skyBot: '#c9a77a', fog: '#eadfc6', fogNear: 55, fogFar: 300, haze: 0.55,
    sun: '#fff0c8', sunPos: [-0.55, 0.42, -0.72], light: '#ffe6bd', lightI: 1.0, hemiSky: '#b7d4ff', hemiGround: '#6f8f4a', hemiI: 0.46,
    fill: '#9fc0ff', fillI: 0.22, moon: 0, moonCol: '#f4f1e6',
    track: '#e6dcc4', curb: '#d9c7a2', mtnFar: '#e0c8c0', mtnMid: '#a9c0a0', mtnNear: '#7f9a78', cloud: 0.55, cloudCol: '#fff6ea', stars: 0, aurora: 0,
    particles: 'leaves', pColor: '#9ccf6a', pColor2: '#ffe08a', wind: 0.5,
    deco: ['de_cypress', 'de_acacia', 'de_bush', 'de_rock1', 'de_column', 'de_reeds', 'de_pine'], prop: ['de_grass', 'de_flower'],
  },
  {
    id: 'desert', name: 'کویرِ تشنگی', title: 'خان دوم — کویرِ تشنگی',
    lore: 'گرما و تشنگی رستم را از اسب پیاده کرد؛ میشی او را به چشمه رساند.', boss: 'تشنگی',
    // noon: bleached light, high sun (short shadows), mirage haze, bright sky
    skyTop: '#2f78d8', skyHor: '#fff1cc', skyBot: '#d9b07a', fog: '#f0dcb0', fogNear: 40, fogFar: 260, haze: 0.75,
    sun: '#fff6d8', sunPos: [-0.3, 0.8, -0.5], light: '#fff1d2', lightI: 1.1, hemiSky: '#bcd6ff', hemiGround: '#c89a58', hemiI: 0.42,
    fill: '#cfe3ff', fillI: 0.3, moon: 0, moonCol: '#f4f1e6',
    track: '#e2c58e', curb: '#cfae76', mtnFar: '#f0d8c0', mtnMid: '#e0b890', mtnNear: '#c09068', cloud: 0.22, cloudCol: '#fffaf0', stars: 0, aurora: 0,
    particles: 'sand', pColor: '#f6dfae', pColor2: '#ffffff', wind: 0.8,
    deco: ['de_rock2', 'de_ruinwall', 'de_palm', 'de_brokencolumn', 'de_arch', 'de_rock3'], prop: ['de_pebble', 'de_drygrass'],
  },
  {
    id: 'dragon', name: 'شبِ اژدها', title: 'خان سوم — شبِ اژدها',
    lore: 'رخش رستم را بیدار کرد و شانهٔ اژدها را درید؛ رستم او را از پای درآورد.', boss: 'اژدها',
    // teal dusk → dark indigo: moonlight, marsh mist, teal water glow
    skyTop: '#1b2a66', skyHor: '#4fb0b8', skyBot: '#9fb9b8', fog: '#6f9fae', fogNear: 30, fogFar: 200, haze: 0.6,
    sun: '#dfe8ff', sunPos: [0.3, 0.5, -0.8], light: '#b8cce8', lightI: 0.8, hemiSky: '#4f7fa8', hemiGround: '#2f5a4a', hemiI: 0.55,
    fill: '#3fa8a0', fillI: 0.3, moon: 1, moonCol: '#f4f1e6',
    track: '#9fb8b0', curb: '#7f9890', mtnFar: '#5f8fa8', mtnMid: '#3f6f80', mtnNear: '#2f4a58', cloud: 0.5, cloudCol: '#8fb8c0', stars: 0.5, aurora: 0,
    particles: 'mist', pColor: '#e4f6ff', pColor2: '#9fe3ff', wind: 0.5,
    deco: ['de_reeds', 'de_pool', 'de_cypress', 'de_deadtree', 'de_rock1', 'de_palm'], prop: ['de_reedsmall', 'de_grass'],
  },
  {
    id: 'witch', name: 'چشمهٔ جادو', title: 'خان چهارم — چشمهٔ جادو',
    lore: 'زن جادو خود را آراسته و زیبا نشان داد؛ رستم با نامِ یزدان جادو را شکست و او را از پای درآورد.', boss: 'زنِ جادو',
    // violet/pink twilight garden: lavender key, aurora, glowing spores
    skyTop: '#3a1f7a', skyHor: '#e890b0', skyBot: '#5a3a6a', fog: '#8a6bb5', fogNear: 45, fogFar: 280, haze: 0.5,
    sun: '#f3c8ff', sunPos: [-0.5, 0.35, -0.78], light: '#e6c8ff', lightI: 0.82, hemiSky: '#a890e0', hemiGround: '#3f4a6a', hemiI: 0.52,
    fill: '#ff9fc0', fillI: 0.3, moon: 0.6, moonCol: '#ffe4f0',
    track: '#9d8db8', curb: '#7f6fa0', mtnFar: '#8a5aa8', mtnMid: '#6a3f88', mtnNear: '#4a2a68', cloud: 0.4, cloudCol: '#e0b0e8', stars: 0.45, aurora: 0.8,
    particles: 'sparkle', pColor: '#e8b0ff', pColor2: '#7be0c8', wind: 0.35,
    deco: ['de_deadtree', 'de_mushrooms', 'de_cypress', 'de_bush', 'de_rock1'], prop: ['de_flower', 'de_mushroomsmall'],
  },
  {
    id: 'olad', name: 'مرزِ اولاد', title: 'خان پنجم — مرزِ اولاد',
    lore: 'اولاد، مرزبانِ مازندران، با کمندِ رستم اسیر شد و راهِ غارِ دیو سپید را نشان داد.', boss: 'اولاد',
    // ochre steppe at golden hour: big warm sun ahead-left, long shadows, cool blue fill from the sky
    skyTop: '#3a6fc8', skyHor: '#ffcf8a', skyBot: '#b87858', fog: '#efc79a', fogNear: 55, fogFar: 320, haze: 0.65,
    sun: '#ffd98a', sunPos: [-0.75, 0.28, -0.6], light: '#ffc98a', lightI: 1.0, hemiSky: '#ffc89a', hemiGround: '#9a6a40', hemiI: 0.44,
    fill: '#7fa0e0', fillI: 0.3, moon: 0, moonCol: '#f4f1e6',
    track: '#d9b27e', curb: '#c29a66', mtnFar: '#e0a890', mtnMid: '#c08a78', mtnNear: '#8a4a58', cloud: 0.5, cloudCol: '#ffe2c2', stars: 0, aurora: 0,
    particles: 'sand', pColor: '#f6d3a2', pColor2: '#ffffff', wind: 0.7,
    deco: ['de_tower', 'de_palm', 'de_ruinwall', 'de_column', 'de_bush', 'de_arch'], prop: ['de_drygrass', 'de_pebble'],
  },
  {
    id: 'arjang', name: 'سپاهِ ارژنگ', title: 'خان ششم — سپاهِ ارژنگ',
    lore: 'رستم سپیده‌دم چون رعدی بر سپاه تاخت و ارژنگ دیو را از پای درآورد؛ دیوان گریختند.', boss: 'ارژنگ دیو',
    // scorched night camp: ember-lit, stars, torches
    skyTop: '#140f3a', skyHor: '#8a2f4a', skyBot: '#2a1830', fog: '#5a2838', fogNear: 30, fogFar: 220, haze: 0.5,
    sun: '#ffb070', sunPos: [0.5, 0.3, -0.8], light: '#ff9a5a', lightI: 0.72, hemiSky: '#6a4a9a', hemiGround: '#4a2a30', hemiI: 0.52,
    fill: '#5a3a7a', fillI: 0.3, moon: 1, moonCol: '#ffd9b0',
    track: '#8a7280', curb: '#6a5664', mtnFar: '#4a3060', mtnMid: '#3a2038', mtnNear: '#2a2038', cloud: 0.3, cloudCol: '#5a2a4a', stars: 0.85, aurora: 0,
    particles: 'embers', pColor: '#ffa040', pColor2: '#ffd27a', wind: 0.4,
    deco: ['de_tent', 'de_torch', 'de_rock2', 'de_deadtree', 'de_ruinwall'], prop: ['de_embersmall', 'de_rock1'],
  },
  {
    id: 'div', name: 'غارِ دیو سپید', title: 'خان هفتم — غارِ دیو سپید',
    lore: 'رستم ران و پای دیو را از تن جدا کرد؛ چشمِ کی‌کاووس با سه قطره از خونِ دیو روشن شد.', boss: 'دیو سپید',
    // icy blue-white: cold bright key, blue shadows, snow, crystals
    skyTop: '#5a6f9a', skyHor: '#e6ecf5', skyBot: '#9aa8bd', fog: '#d6e0ec', fogNear: 40, fogFar: 260, haze: 0.7,
    sun: '#ffffff', sunPos: [0.2, 0.5, -0.85], light: '#eaf2ff', lightI: 0.92, hemiSky: '#d8e6ff', hemiGround: '#a8b8cc', hemiI: 0.5,
    fill: '#bfe3ff', fillI: 0.3, moon: 0, moonCol: '#f4f1e6',
    track: '#ccd8e6', curb: '#b0c0d2', mtnFar: '#c3cde0', mtnMid: '#9ab0d0', mtnNear: '#7f93b0', cloud: 0.6, cloudCol: '#ffffff', stars: 0.2, aurora: 0,
    particles: 'snow', pColor: '#ffffff', pColor2: '#dfeeff', wind: 0.5,
    deco: ['de_pine', 'de_crystal', 'de_rock3', 'de_rock1'], prop: ['de_snowtuft', 'de_pebble'],
  },
];
export const ZONE_LEN = 400;   // world units per khan (≈ 18 s of riding at cruising speed, before the trial hold)
export const ENC_LEN = 150;    // the last stretch of each khan is reserved for the khan's trial (encounter)
export const KHANS = 7;
