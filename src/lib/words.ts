export type Difficulty = "easy" | "medium" | "hard";

const POOLS: Record<Difficulty, string[]> = {
  easy: [
    "CAT", "DOG", "SUN", "MOON", "STAR", "TREE", "FISH", "BIRD",
    "BOOK", "CAKE", "HOME", "RAIN", "SNOW", "LEAF", "RING", "BOAT",
    "DOOR", "LAMP", "SHOE", "WIND",
  ],
  medium: [
    "PLANET", "GUITAR", "ROCKET", "GARDEN", "PUZZLE", "ORANGE",
    "FOREST", "CASTLE", "BRIDGE", "SILVER", "MARKET", "WINTER",
    "DRAGON", "MONKEY", "PENCIL", "TUNNEL",
  ],
  hard: [
    "ADVENTURE", "MYSTERIOUS", "WHISPERING", "CHOCOLATE", "MOUNTAIN",
    "LIGHTNING", "BUTTERFLY", "PARACHUTE", "SYMPHONY", "GALAXIES",
    "WANDERING", "LABYRINTH", "EVERGREEN", "TWILIGHT",
  ],
};

const COUNT: Record<Difficulty, number> = { easy: 5, medium: 6, hard: 6 };

function shuffleStr(s: string): string {
  const a = s.split("");
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out = a.join("");
  return out === s && s.length > 1 ? shuffleStr(s) : out;
}

export function pickRound(difficulty: Difficulty) {
  const pool = [...POOLS[difficulty]].sort(() => Math.random() - 0.5);
  const words = pool.slice(0, COUNT[difficulty]);
  return words.map((w) => ({ word: w, scrambled: shuffleStr(w) }));
}
