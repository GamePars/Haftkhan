// The seven "خان" — palette, atmosphere, props and lore per zone.
export const KHAN_ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم'];
export const ZONES = [
  {
    id: 'lion', name: 'بیشهٔ شیر', title: 'خان اول — بیشهٔ شیر',
    lore: 'رخش در خواب رستم، شیرِ بیشه را کشت.', boss: 'شیرِ بیشه',
    skyTop: '#3f86d8', skyHor: '#ffc98f', skyBot: '#c9a77a', fog: '#ead9b8', fogNear: 70, fogFar: 340,
    sun: '#fff0c8', sunPos: [-0.55, 0.42, -0.72], light: '#ffe6bd', lightI: 1.0, hemiSky: '#b7d4ff', hemiGround: '#6f8f4a', hemiI: 0.44,
    track: '#e6dcc4', curb: '#d9c7a2', mtnFar: '#d8b4a6', mtnNear: '#a9b98a', cloud: 0.55, cloudCol: '#fff6ea', stars: 0,
    particles: 'leaves', pColor: '#9ccf6a', deco: ['cypress', 'acacia', 'rock', 'column', 'bush', 'cypress'], prop: 'grass',
  },
  {
    id: 'desert', name: 'کویرِ تشنگی', title: 'خان دوم — کویرِ تشنگی',
    lore: 'گرما و تشنگی رستم را از اسب پیاده کرد؛ میشی او را به چشمه رساند.', boss: 'تشنگی',
    skyTop: '#3b82e0', skyHor: '#ffe7b5', skyBot: '#d9b07a', fog: '#f0d8a8', fogNear: 60, fogFar: 320,
    sun: '#fff6d8', sunPos: [-0.3, 0.75, -0.6], light: '#fff1d2', lightI: 1.08, hemiSky: '#bcd6ff', hemiGround: '#c89a58', hemiI: 0.42,
    track: '#e2c58e', curb: '#cfae76', mtnFar: '#efcfae', mtnNear: '#d8a678', cloud: 0.22, cloudCol: '#fffaf0', stars: 0,
    particles: 'sand', pColor: '#f6dfae', deco: ['rock', 'ruin', 'palm', 'column', 'arch', 'rock'], prop: 'pebble',
  },
  {
    id: 'dragon', name: 'شبِ اژدها', title: 'خان سوم — شبِ اژدها',
    lore: 'رخش رستم را بیدار کرد و شانهٔ اژدها را درید؛ رستم او را هلاک کرد.', boss: 'اژدها',
    skyTop: '#4c9ad8', skyHor: '#d8eef2', skyBot: '#9fb9b8', fog: '#cfe6ea', fogNear: 45, fogFar: 260,
    sun: '#ffffff', sunPos: [0.3, 0.5, -0.8], light: '#eef8ff', lightI: 0.86, hemiSky: '#cfeeff', hemiGround: '#3f7a4a', hemiI: 0.47,
    track: '#c6d6ce', curb: '#aebfb8', mtnFar: '#b7cfd6', mtnNear: '#7f9aa5', cloud: 0.75, cloudCol: '#f2fbff', stars: 0,
    particles: 'mist', pColor: '#e4f6ff', deco: ['reed', 'pool', 'cypress', 'rock', 'palm', 'bush', 'reed'], prop: 'reed',
  },
  {
    id: 'witch', name: 'چشمهٔ جادو', title: 'خان چهارم — چشمهٔ جادو',
    lore: 'جادوگر خود را زنی جوان نشان داد؛ رستم با نامِ یزدان جادو شکست و او را با خنجر دو نیم کرد.', boss: 'زنِ جادو',
    skyTop: '#4a2a8f', skyHor: '#e98db2', skyBot: '#5a3a6a', fog: '#8e6bb3', fogNear: 50, fogFar: 270,
    sun: '#f3c8ff', sunPos: [-0.5, 0.35, -0.78], light: '#e6c8ff', lightI: 0.78, hemiSky: '#c8a8ff', hemiGround: '#2f4a3a', hemiI: 0.49,
    track: '#9d8db8', curb: '#7f6fa0', mtnFar: '#8a5aa8', mtnNear: '#5a3a7a', cloud: 0.4, cloudCol: '#e0b0e8', stars: 0.45,
    particles: 'sparkle', pColor: '#e8b0ff', deco: ['deadtree', 'mushroom', 'cypress', 'bush', 'rock', 'mushroom'], prop: 'mushroom',
  },
  {
    id: 'olad', name: 'مرزِ اولاد', title: 'خان پنجم — مرزِ اولاد',
    lore: 'اولاد، مرزبانِ مازندران، با کمندِ رستم اسیر شد و راهِ غارِ دیو سپید را نشان داد.', boss: 'اولاد',
    skyTop: '#2f6fcf', skyHor: '#ffcf8a', skyBot: '#b87858', fog: '#efc79a', fogNear: 60, fogFar: 320,
    sun: '#ffd98a', sunPos: [-0.75, 0.28, -0.6], light: '#ffd09a', lightI: 1.0, hemiSky: '#ffc89a', hemiGround: '#9a6a40', hemiI: 0.42,
    track: '#d9b27e', curb: '#c29a66', mtnFar: '#e0a890', mtnNear: '#b87858', cloud: 0.5, cloudCol: '#ffe2c2', stars: 0,
    particles: 'sand', pColor: '#f6d3a2', deco: ['tower', 'palm', 'ruin', 'column', 'bush', 'arch'], prop: 'drygrass',
  },
  {
    id: 'arjang', name: 'سپاهِ ارژنگ', title: 'خان ششم — سپاهِ ارژنگ',
    lore: 'رستم سپیده‌دم چون رعدی بر سپاه تاخت و ارژنگ دیو را هلاک کرد؛ دیوان گریختند.', boss: 'ارژنگ دیو',
    skyTop: '#140f3a', skyHor: '#8a2f4a', skyBot: '#2a1830', fog: '#5a2838', fogNear: 40, fogFar: 240,
    sun: '#ff8a4a', sunPos: [0.5, 0.3, -0.8], light: '#ffa470', lightI: 0.86, hemiSky: '#8a5aaa', hemiGround: '#4a2a30', hemiI: 0.51,
    track: '#8a7280', curb: '#6a5664', mtnFar: '#4a3060', mtnNear: '#2a2038', cloud: 0.3, cloudCol: '#5a2a4a', stars: 0.85,
    particles: 'embers', pColor: '#ffa040', deco: ['tent', 'torch', 'rock', 'deadtree', 'tent'], prop: 'ember',
  },
  {
    id: 'div', name: 'غارِ دیو سپید', title: 'خان هفتم — غارِ دیو سپید',
    lore: 'رستم پای دیو را از ران جدا کرد؛ چشمِ کی‌کاووس با سه قطره از خونِ دیو روشن شد.', boss: 'دیو سپید',
    skyTop: '#5a6f9a', skyHor: '#e6ecf5', skyBot: '#9aa8bd', fog: '#d6e0ec', fogNear: 45, fogFar: 260,
    sun: '#ffffff', sunPos: [0.2, 0.5, -0.85], light: '#eaf2ff', lightI: 0.91, hemiSky: '#d8e6ff', hemiGround: '#a8b8cc', hemiI: 0.49,
    track: '#ccd8e6', curb: '#b0c0d2', mtnFar: '#c3cde0', mtnNear: '#9aa8bd', cloud: 0.6, cloudCol: '#ffffff', stars: 0.2,
    particles: 'snow', pColor: '#ffffff', deco: ['pine', 'crystal', 'rock', 'pine', 'crystal'], prop: 'snow',
  },
];
export const ZONE_LEN = 400;   // world units per khan (≈ 18 s of riding at cruising speed, before the trial hold)
export const ENC_LEN = 150;    // the last stretch of each khan is reserved for the khan's trial (encounter)
export const KHANS = 7;
