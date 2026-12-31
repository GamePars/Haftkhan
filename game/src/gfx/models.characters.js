// Registry of the Blender-built characters (blender/characters/** → assets/models/characters/*.glb, see build_all.py).
import { register } from './assets.js';
import heroUrl from '../assets/models/characters/hero.glb?url';
import divUrl from '../assets/models/characters/div_sepid.glb?url';
import lionUrl from '../assets/models/characters/lion.glb?url';
import dragonUrl from '../assets/models/characters/dragon.glb?url';
import witchUrl from '../assets/models/characters/witch.glb?url';
import oladUrl from '../assets/models/characters/olad.glb?url';
import arjangUrl from '../assets/models/characters/arjang.glb?url';
import simorghUrl from '../assets/models/characters/simorgh.glb?url';
import sheepUrl from '../assets/models/characters/sheep.glb?url';
import soldierUrl from '../assets/models/characters/soldier.glb?url';

register('hero', heroUrl);
register('div_sepid', divUrl);
register('lion', lionUrl);
register('dragon', dragonUrl);
register('witch', witchUrl);
register('olad', oladUrl);
register('arjang', arjangUrl);
register('simorgh', simorghUrl);
register('sheep', sheepUrl);
register('soldier', soldierUrl);
