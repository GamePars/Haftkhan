// Registry of the Blender-built character models (see blender/characters/). Imported once by the entity modules.
import { register } from './assets.js';
import heroUrl from '../assets/models/characters/hero.glb?url';

register('hero', heroUrl);
