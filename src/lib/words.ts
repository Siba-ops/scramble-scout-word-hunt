export type Difficulty = "easy" | "medium" | "hard" | "timer";

const POOLS: Record<string, string[]> = {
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

export const COUNT: Record<Difficulty, number> = {
  easy: 8,
  medium: 8,
  hard: 6,
  timer: 999,
};

export const POINTS: Record<Difficulty, number> = {
  easy: 10,
  medium: 25,
  hard: 50,
  timer: 15,
};

export const TIMER_SECONDS = 60;

function shuffleStr(s: string): string {
  const a = s.split("");
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out = a.join("");
  return out === s && s.length > 1 ? shuffleStr(s) : out;
}

function poolFor(difficulty: Difficulty): string[] {
  if (difficulty === "timer") {
    return [...POOLS.easy, ...POOLS.medium, ...POOLS.hard];
  }
  return POOLS[difficulty];
}

export function pickRound(difficulty: Difficulty) {
  const pool = [...poolFor(difficulty)].sort(() => Math.random() - 0.5);
  const words = difficulty === "timer" ? pool : pool.slice(0, COUNT[difficulty]);
  return words.map((w) => ({ word: w, scrambled: shuffleStr(w) }));
}
