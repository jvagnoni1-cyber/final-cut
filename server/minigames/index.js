import continuity from './continuity.js';
import editing from './editing.js';
import genre from './genre.js';
import focus from './focus.js';
import { sound, missing, narrator, script } from './choice.js';
export { PASS } from './common.js';

export const MINIGAMES = { continuity, editing, sound, missing, genre, script, focus, narrator };
export const MINIGAME_LIST = Object.values(MINIGAMES).map((m) => ({ id: m.id, title: m.title, tagline: m.tagline }));
