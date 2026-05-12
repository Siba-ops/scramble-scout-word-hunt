import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { pickRound, type Difficulty } from "@/lib/words";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Scrambled — A cozy word puzzle game" },
      { name: "description", content: "Unscramble words across easy, medium, and hard puzzles in this warm, minimal word game." },
    ],
  }),
});

type Round = ReturnType<typeof pickRound>;

const DIFFS: { key: Difficulty; label: string; sub: string }[] = [
  { key: "easy", label: "Easy", sub: "3–4 letter words" },
  { key: "medium", label: "Medium", sub: "6 letter words" },
  { key: "hard", label: "Hard", sub: "8–10 letter words" },
];

function Index() {
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [round, setRound] = useState<Round>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [guess, setGuess] = useState("");
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);

  useEffect(() => {
    if (difficulty) {
      setRound(pickRound(difficulty));
      setFound(new Set());
      setGuess("");
    }
  }, [difficulty]);

  const allWords = useMemo(() => round.map((r) => r.word), [round]);
  const complete = round.length > 0 && found.size === round.length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const g = guess.trim().toUpperCase();
    if (!g) return;
    if (allWords.includes(g) && !found.has(g)) {
      const next = new Set(found);
      next.add(g);
      setFound(next);
      setFlash("ok");
    } else {
      setFlash("bad");
    }
    setGuess("");
    setTimeout(() => setFlash(null), 400);
  }

  if (!difficulty) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
        <div className="max-w-2xl w-full text-center">
          <p className="uppercase tracking-[0.3em] text-xs text-muted-foreground mb-4">A cozy word game</p>
          <h1 className="text-6xl md:text-8xl font-black mb-6 leading-[0.9]">
            Scram<span className="italic font-light text-primary">bled</span>.
          </h1>
          <p className="text-lg text-muted-foreground mb-12 max-w-md mx-auto">
            Letters are jumbled. Your job is to put them back. Pick your challenge.
          </p>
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
                <div className="mt-6 text-primary text-sm font-medium opacity-0 group-hover:opacity-100 transition">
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
    <main className="min-h-screen px-6 py-10">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between mb-10">
          <button
            onClick={() => setDifficulty(null)}
            className="text-sm text-muted-foreground hover:text-foreground transition"
          >
            ← Menu
          </button>
          <h1 className="text-2xl font-display font-bold">
            Scram<span className="italic font-light text-primary">bled</span>
          </h1>
          <div className="text-sm text-muted-foreground tabular-nums">
            {found.size} / {round.length}
          </div>
        </header>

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
                  ? "border-destructive animate-pulse"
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
            <p className="font-display text-2xl mb-3">All unscrambled. Beautiful.</p>
            <button
              onClick={() => {
                setRound(pickRound(difficulty));
                setFound(new Set());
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
