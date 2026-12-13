import { pickRandom } from './random.ts';

export const AVATARS = [
  '🦊', '🐼', '🐸', '🦄', '🐙', '🦖', '🐯', '🐨', '🐵', '🐷', '🐶', '🐱',
  '🦁', '🐰', '🦉', '🐢', '🐹', '🦜', '🐝', '🦋', '🐳', '🦩', '🦔', '👾',
] as const;

const ADJECTIVES = ['Speedy', 'Clever', 'Sneaky', 'Mighty', 'Cosmic', 'Turbo', 'Witty', 'Brave', 'Fuzzy', 'Lucky', 'Jolly', 'Zippy'];
const NOUNS = ['Fox', 'Panda', 'Comet', 'Wizard', 'Rocket', 'Ninja', 'Pixel', 'Owl', 'Tiger', 'Otter', 'Dragon', 'Bean'];

export const randomAvatar = (): string => pickRandom(AVATARS);
export const randomNickname = (): string => `${pickRandom(ADJECTIVES)}${pickRandom(NOUNS)}`;
