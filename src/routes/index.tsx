import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { pickRound, type Difficulty } from "@/lib/words";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Scramblify — Unscramble Your Mind" },
      { name: "description", content: "Scramblify: a cozy word puzzle game. Unscramble your mind across easy, medium, and hard puzzles." },
    ],
  }),
});

type Round = ReturnType<typeof pickRound>;

const DIFFS: { key: Difficulty; label: string; sub: string; points: number }[] = [
  { key: "easy", label: "Easy", sub: "3–4 letter words", points: 10 },
  { key: "medium", label: "Medium", sub: "6 letter words", points: 25 },
  { key: "hard", label: "Hard", sub: "8–10 letter words", points: 50 },
];

const POINTS: Record<Difficulty, number> = { easy: 10, medium: 25, hard: 50 };

function Index() {
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [round, setRound] = useState<Round>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [guess, setGuess] = useState("");
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    if (difficulty) {
      setRound(pickRound(difficulty));
      setFound(new Set());
      setGuess("");
      setScore(0);
    }
  }, [difficulty]);

  const allWords = useMemo(() => round.map((r) => r.word), [round]);
  const complete = round.length > 0 && found.size === round.length;

  useEffect(() => {
    if (complete && score > best) setBest(score);
  }, [complete, score, best]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const g = guess.trim().toUpperCase();
    if (!g) return;
    if (allWords.includes(g) && !found.has(g)) {
      const next = new Set(found);
      next.add(g);
      setFound(next);
      setFlash("ok");
      if (difficulty) setScore((s) => s + POINTS[difficulty]);
    } else {
      setFlash("bad");
      setScore((s) => Math.max(0, s - 2));
    }
    setGuess("");
    setTimeout(() => setFlash(null), 900);
  }

  if (!difficulty) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
        <div className="max-w-2xl w-full text-center">
          <p className="uppercase tracking-[0.3em] text-xs text-muted-foreground mb-4">A cozy word game</p>
          <h1 className="text-6xl md:text-8xl font-black mb-4 leading-[0.9]">
            Scram<span className="italic font-light text-primary">blify</span>.
          </h1>
          <p className="font-display italic text-2xl md:text-3xl text-foreground/80 mb-4">
            Unscramble Your Mind
          </p>
          <p className="text-base text-muted-foreground mb-12 max-w-md mx-auto">
            Letters are jumbled. Your job is to put them back. Pick your challenge.
          </p>
          {best > 0 && (
            <p className="text-sm text-muted-foreground mb-6">
              Best score: <span className="font-display font-bold text-foreground tabular-nums">{best}</span>
            </p>
          )}
          <div className="grid sm:grid-cols-3 gap-4">
            {DIFFS.map((d) => (
              <button
                key={d.key}
                onClick={() => setDifficulty(d.key)}
                className="group bg-card text-card-foreground rounded-2xl p-6 text-left transition-all hover:-translate-y-1"
                style={{ boxShadow: "var(--shadow-tile)" }}
              >
                <div className="text-2xl font-display font-bold mb-1">{d.label}</div>
                <div className="text-sm text-muted-foreground">{d.sub}</div>
                <div className="text-xs text-primary mt-2 font-medium">+{d.points} pts / word</div>
                <div className="mt-4 text-primary text-sm font-medium opacity-0 group-hover:opacity-100 transition">
                  Play →
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-10 relative">
      {flash && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
          aria-live="polite"
        >
          <div
            className="font-display font-black text-7xl md:text-9xl italic tracking-tight"
            style={{
              color: flash === "ok" ? "var(--success)" : "var(--destructive)",
              textShadow: "0 8px 30px rgba(0,0,0,0.15)",
            }}
          >
            {flash === "ok" ? "Perfect!" : "Try again"}
          </div>
        </div>
      )}

      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-10">
          <button
            onClick={() => setDifficulty(null)}
            className="text-sm text-muted-foreground hover:text-foreground transition"
          >
            ← Menu
          </button>
          <h1 className="text-2xl font-display font-bold">
            Scram<span className="italic font-light text-primary">blify</span>
          </h1>
          <div className="text-sm text-muted-foreground tabular-nums">
            {found.size} / {round.length}
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Score</div>
            <div className="font-display text-3xl font-bold tabular-nums">{score}</div>
          </div>
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Best</div>
            <div className="font-display text-3xl font-bold tabular-nums">{best}</div>
          </div>
        </div>

        <section className="mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-4">Scrambled words</p>
          <div className="flex flex-wrap gap-3">
            {round.map((r) => {
              const done = found.has(r.word);
              return (
                <div
                  key={r.word}
                  className={`flex gap-1.5 transition-all ${done ? "opacity-50" : ""}`}
                >
                  {(done ? r.word : r.scrambled).split("").map((ch: string, i: number) => (
                    <span
                      key={i}
                      className="w-10 h-12 md:w-12 md:h-14 rounded-lg bg-card flex items-center justify-center font-display font-bold text-xl md:text-2xl"
                      style={{
                        boxShadow: done ? "var(--shadow-tile-active)" : "var(--shadow-tile)",
                        background: done ? "var(--success)" : "var(--card)",
                        color: done ? "var(--success-foreground)" : "var(--card-foreground)",
                      }}
                    >
                      {ch}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </section>

        <form onSubmit={submit} className="mb-8">
          <label className="block text-xs uppercase tracking-[0.25em] text-muted-foreground mb-3">
            Your guess
          </label>
          <div className="flex gap-2">
            <input
              autoFocus
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type an unscrambled word…"
              className={`flex-1 px-5 py-4 rounded-xl bg-card border-2 font-display text-lg uppercase tracking-wider outline-none transition-all ${
                flash === "ok"
                  ? "border-success"
                  : flash === "bad"
                  ? "border-destructive"
                  : "border-border focus:border-primary"
              }`}
              disabled={complete}
            />
            <button
              type="submit"
              className="px-6 py-4 rounded-xl bg-primary text-primary-foreground font-medium transition hover:opacity-90 disabled:opacity-50"
              disabled={complete}
            >
              Submit
            </button>
          </div>
        </form>

        {complete && (
          <div className="text-center p-6 rounded-2xl bg-card" style={{ boxShadow: "var(--shadow-tile)" }}>
            <p className="font-display text-2xl mb-1">All unscrambled. Beautiful.</p>
            <p className="text-muted-foreground mb-4">
              Final score: <span className="font-display font-bold text-foreground tabular-nums">{score}</span>
            </p>
            <button
              onClick={() => {
                setRound(pickRound(difficulty));
                setFound(new Set());
                setScore(0);
              }}
              className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium"
            >
              Play again
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
