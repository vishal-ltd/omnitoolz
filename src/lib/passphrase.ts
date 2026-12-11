/**
 * Passphrase generation from a curated wordlist. Each word is an independent
 * uniform pick from the list, so entropy is words × log2(list size) (plus the
 * digit when a number is appended). Randomness comes from crypto by default
 * and can be injected for deterministic tests.
 */

import { secureRandomInt } from "./password";

/**
 * Curated lowercase English words: concrete, easy to spell and pronounce,
 * and free of offensive terms. Keep it alphabetically sorted within each
 * block and unique.
 */
export const PASSPHRASE_WORDS: readonly string[] = [
  // Nature and the outdoors
  "acorn", "amber", "apple", "apricot", "aspen", "aurora", "badger", "bamboo",
  "basil", "beach", "beaver", "berry", "birch", "bloom", "blossom", "breeze",
  "brook", "cactus", "canyon", "cedar", "cherry", "cliff", "cloud", "clover",
  "comet", "coral", "cosmos", "creek", "cricket", "crystal", "daisy", "dawn",
  "delta", "desert", "dew", "dolphin", "dove", "dragon", "dune", "eagle",
  "earth", "echo", "ember", "falcon", "fern", "field", "finch", "fire",
  "flint", "forest", "fox", "frost", "galaxy", "garden", "glacier", "glade",
  "granite", "grape", "grove", "harbor", "hazel", "heron", "hill", "horizon",
  "island", "ivy", "jade", "jaguar", "jungle", "juniper", "kelp", "kite",
  "lagoon", "lake", "lapis", "leaf", "lemon", "lily", "lion", "lotus",
  "lunar", "lynx", "maple", "marsh", "meadow", "mango", "meteor", "mint",
  "mist", "moon", "moss", "mountain", "nectar", "oak", "ocean", "olive",
  "onyx", "orchid", "otter", "owl", "palm", "panda", "peach", "pearl",
  "pebble", "pine", "planet", "plum", "pond", "poppy", "prairie", "quartz",
  "quill", "rain", "raven", "reef", "river", "robin", "rose", "sage",
  "salmon", "sand", "sapphire", "savanna", "seashell", "shadow", "shell", "silver",
  "sky", "snow", "solar", "sparrow", "spring", "spruce", "star", "stone",
  "storm", "stream", "summit", "sun", "sunset", "swan", "thunder", "tide",
  "tiger", "timber", "topaz", "tulip", "turtle", "valley", "velvet", "violet",
  "walnut", "wave", "willow", "wind", "winter", "wolf", "wood", "zephyr",
  // Everyday objects and places
  "anchor", "arrow", "atlas", "autumn", "badge", "baker", "balloon", "banner",
  "barrel", "basket", "beacon", "bell", "bicycle", "blanket", "book", "boot",
  "bottle", "bridge", "brush", "bucket", "button", "cabin", "candle", "canvas",
  "captain", "carpet", "castle", "cellar", "chair", "chalk", "chart", "chimney",
  "circle", "clock", "closet", "coast", "cobalt", "coffee", "coin", "compass",
  "copper", "cotton", "cradle", "crane", "crayon", "crown", "cup", "curtain",
  "diamond", "diary", "door", "drum", "engine", "envelope", "fabric", "feather",
  "fence", "fiddle", "flag", "flute", "gate", "glass", "glove", "gold",
  "guitar", "hammer", "harp", "hat", "helmet", "honey", "horn", "house",
  "ink", "iron", "jacket", "jar", "jewel", "kettle", "key", "ladder",
  "lamp", "lantern", "letter", "library", "lighthouse", "linen", "magnet", "marble",
  "mask", "mirror", "mitten", "needle", "notebook", "orange", "oven", "paddle",
  "paint", "paper", "pencil", "pepper", "piano", "picture", "pillow", "pocket",
  "pottery", "prism", "pumpkin", "puzzle", "quilt", "rabbit", "rainbow", "ribbon",
  "ring", "rocket", "rope", "saddle", "sail", "sailor", "scarf", "scissors",
  "season", "seed", "shovel", "silk", "sketch", "sled", "sock", "sofa",
  "spoon", "square", "staircase", "stamp", "sugar", "sweater", "table", "teapot",
  "tent", "thread", "ticket", "torch", "tower", "toy", "train", "treasure",
  "tree", "triangle", "trumpet", "tunnel", "umbrella", "vase", "wagon", "wallet",
  "wheel", "whistle", "window", "wizard", "yarn", "zebra",
];

export const WORDLIST_SIZE = PASSPHRASE_WORDS.length;

export interface PassphraseOptions {
  /** How many words, 4–12. */
  words: number;
  separator: string;
  capitalize: boolean;
  appendNumber: boolean;
}

export const MIN_PASSPHRASE_WORDS = 4;
export const MAX_PASSPHRASE_WORDS = 12;

export const DEFAULT_PASSPHRASE_OPTIONS: PassphraseOptions = {
  words: 7,
  separator: "-",
  capitalize: false,
  appendNumber: false,
};

/** Uniform integer in [0, max) from an injected source (crypto by default). */
export type RandomInt = (max: number) => number;

function capitalizeWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function generatePassphrase(
  options: PassphraseOptions,
  randomInt: RandomInt = secureRandomInt,
): string {
  const count = Math.round(options.words);
  if (!Number.isFinite(count) || count < MIN_PASSPHRASE_WORDS || count > MAX_PASSPHRASE_WORDS) {
    throw new RangeError(`Passphrases use ${MIN_PASSPHRASE_WORDS}–${MAX_PASSPHRASE_WORDS} words.`);
  }
  const words: string[] = [];
  for (let index = 0; index < count; index++) {
    const word = PASSPHRASE_WORDS[randomInt(WORDLIST_SIZE)];
    words.push(options.capitalize ? capitalizeWord(word) : word);
  }
  let passphrase = words.join(options.separator);
  if (options.appendNumber) {
    passphrase += `${options.separator}${randomInt(10)}`;
  }
  return passphrase;
}

/** Shannon entropy of a passphrase: words × log2(list) + log2(10) for a digit. */
export function passphraseEntropyBits(
  options: Pick<PassphraseOptions, "words" | "appendNumber">,
): number {
  const count = Number.isFinite(options.words) ? Math.round(options.words) : 0;
  const words = Math.min(MAX_PASSPHRASE_WORDS, Math.max(0, count));
  const numberBonus = options.appendNumber ? Math.log2(10) : 0;
  return words * Math.log2(WORDLIST_SIZE) + numberBonus;
}
