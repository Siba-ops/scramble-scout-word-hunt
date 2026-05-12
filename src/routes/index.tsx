import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect, useRef, useCallback } from "react";
import { POINTS, TIMER_SECONDS, type Difficulty } from "@/lib/words";
import { generateWords } from "@/lib/words.functions";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Scramblify — Unscramble Your Mind" },
      { name: "description", content: "Scramblify: a cozy word puzzle game. Unscramble your mind across easy, medium, hard and timed rounds." },
    ],
  }),
});

type Round = Array<{ word: string; scrambled: string }>;

const DIFFS: { key: Difficulty; label: string; sub: string; points: string }[] = [
  { key: "easy", label: "Easy", sub: "Short words", points: "+10 pts" },
  { key: "medium", label: "Medium", sub: "6 letter words", points: "+25 pts" },
  { key: "hard", label: "Hard", sub: "8–10 letter words", points: "+50 pts" },
  { key: "timer", label: "Timer", sub: `${TIMER_SECONDS}s, mixed words`, points: "+15 pts" },
];

function Index() {
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [round, setRound] = useState<Round>([]);
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState("");
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lastBonus, setLastBonus] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [solved, setSolved] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const generate = useServerFn(generateWords);

  const loadRound = useCallback(
    async (d: Difficulty) => {
      setLoading(true);
      setLoadError(null);
      try {
        const r = await generate({ data: { difficulty: d } });
        setRound(r);
        setIndex(0);
        setGuess("");
        setScore(0);
        setStreak(0);
        setLastBonus(0);
        setSolved(0);
        setTimeLeft(TIMER_SECONDS);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : "Could not generate words.");
      } finally {
        setLoading(false);
      }
    },
    [generate],
  );

  useEffect(() => {
    if (difficulty) void loadRound(difficulty);
  }, [difficulty, loadRound]);

  // timer countdown
  useEffect(() => {
    if (difficulty !== "timer") return;
    if (loading || round.length === 0) return;
    if (timeLeft <= 0) return;
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [difficulty, timeLeft, loading, round.length]);

  const current = round[index];
  const timerOver = difficulty === "timer" && timeLeft <= 0;
  const complete = difficulty !== "timer" && round.length > 0 && index >= round.length;
  const finished = complete || timerOver;

  useEffect(() => {
    if (finished && score > best) setBest(score);
    if (finished && streak > bestStreak) setBestStreak(streak);
  }, [finished, score, best, streak, bestStreak]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!current || finished) return;
    const g = guess.trim().toUpperCase();
    if (!g) return;
    if (g === current.word) {
      const newStreak = streak + 1;
      const bonus = newStreak >= 2 ? newStreak * 5 : 0;
      const base = difficulty ? POINTS[difficulty] : 0;
      setScore((s) => s + base + bonus);
      setStreak(newStreak);
      setLastBonus(bonus);
      setSolved((n) => n + 1);
      setFlash("ok");
      setIndex((i) => i + 1);
    } else {
      setScore((s) => Math.max(0, s - 2));
      setStreak(0);
      setLastBonus(0);
      setFlash("bad");
    }
    setGuess("");
    setTimeout(() => setFlash(null), 800);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  if (!difficulty) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
        <div className="max-w-3xl w-full text-center">
          <p className="uppercase tracking-[0.3em] text-xs text-muted-foreground mb-4">A cozy word game</p>
          <h1 className="text-6xl md:text-8xl font-black mb-4 leading-[0.9]">
            Scram<span className="italic font-light text-primary">blify</span>.
          </h1>
          <p className="font-display italic text-2xl md:text-3xl text-foreground/80 mb-4">
            Unscramble Your Mind
          </p>
          <p className="text-base text-muted-foreground mb-12 max-w-md mx-auto">
            One word at a time. Build streaks for bonus points. Pick your challenge.
          </p>
          {(best > 0 || bestStreak > 0) && (
            <p className="text-sm text-muted-foreground mb-6">
              Best score: <span className="font-display font-bold text-foreground tabular-nums">{best}</span>
              <span className="mx-3">·</span>
              Best streak: <span className="font-display font-bold text-foreground tabular-nums">{bestStreak}</span>
            </p>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DIFFS.map((d) => (
              <button
                key={d.key}
                onClick={() => setDifficulty(d.key)}
                className="group bg-card text-card-foreground rounded-2xl p-6 text-left transition-all hover:-translate-y-1"
                style={{ boxShadow: "var(--shadow-tile)" }}
              >
                <div className="text-2xl font-display font-bold mb-1">{d.label}</div>
                <div className="text-sm text-muted-foreground">{d.sub}</div>
                <div className="text-xs text-primary mt-2 font-medium">{d.points}</div>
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
          <div className="text-sm text-muted-foreground tabular-nums capitalize">
            {difficulty}
          </div>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Score</div>
            <div className="font-display text-3xl font-bold tabular-nums">{score}</div>
          </div>
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Streak</div>
            <div className="font-display text-3xl font-bold tabular-nums">
              {streak}
              {lastBonus > 0 && (
                <span className="text-sm text-primary ml-2 font-medium">+{lastBonus}</span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">Best</div>
            <div className="font-display text-3xl font-bold tabular-nums">{best}</div>
          </div>
          <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">
              {difficulty === "timer" ? "Time" : "Word"}
            </div>
            <div
              className="font-display text-3xl font-bold tabular-nums"
              style={{
                color:
                  difficulty === "timer" && timeLeft <= 10
                    ? "var(--destructive)"
                    : undefined,
              }}
            >
              {difficulty === "timer"
                ? `${timeLeft}s`
                : `${Math.min(index + 1, round.length)}/${round.length}`}
            </div>
          </div>
        </div>

        {loading && (
          <section className="mb-10 text-center py-10">
            <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-3">
              Conjuring fresh words…
            </p>
            <div className="inline-flex gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-3 h-3 rounded-full bg-primary animate-pulse"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
          </section>
        )}

        {loadError && !loading && (
          <section className="mb-10 text-center p-6 rounded-xl bg-card" style={{ boxShadow: "var(--shadow-tile)" }}>
            <p className="text-destructive mb-3 font-medium">{loadError}</p>
            <button
              onClick={() => difficulty && void loadRound(difficulty)}
              className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-medium"
            >
              Try again
            </button>
          </section>
        )}

        {!finished && !loading && current && (
          <section className="mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-4 text-center">
              Unscramble this word
            </p>
            <div className="flex justify-center flex-wrap gap-2 md:gap-3 mb-2">
              {current.scrambled.split("").map((ch, i) => (
                <span
                  key={i}
                  className="w-12 h-14 md:w-16 md:h-20 rounded-lg bg-card flex items-center justify-center font-display font-bold text-2xl md:text-4xl"
                  style={{ boxShadow: "var(--shadow-tile)" }}
                >
                  {ch}
                </span>
              ))}
            </div>
          </section>
        )}

        {!finished && !loading && current && (
          <form onSubmit={submit} className="mb-8">
            <label className="block text-xs uppercase tracking-[0.25em] text-muted-foreground mb-3">
              Your guess
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                autoFocus
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Type the unscrambled word…"
                className={`flex-1 px-5 py-4 rounded-xl bg-card border-2 font-display text-lg uppercase tracking-wider outline-none transition-all ${
                  flash === "ok"
                    ? "border-success"
                    : flash === "bad"
                    ? "border-destructive"
                    : "border-border focus:border-primary"
                }`}
              />
              <button
                type="submit"
                className="px-6 py-4 rounded-xl bg-primary text-primary-foreground font-medium transition hover:opacity-90"
              >
                Submit
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Wrong guess: −2 pts · Streak ≥ 2: bonus = streak × 5
            </p>
          </form>
        )}

        {finished && (
          <div className="text-center p-8 rounded-2xl bg-card" style={{ boxShadow: "var(--shadow-tile)" }}>
            <p className="font-display text-3xl mb-2">
              {timerOver ? "Time's up!" : "All unscrambled. Beautiful."}
            </p>
            <p className="text-muted-foreground mb-1">
              Final score: <span className="font-display font-bold text-foreground tabular-nums">{score}</span>
            </p>
            <p className="text-muted-foreground mb-6">
              Words solved: <span className="font-display font-bold text-foreground tabular-nums">{solved}</span>
              <span className="mx-3">·</span>
              Best streak: <span className="font-display font-bold text-foreground tabular-nums">{bestStreak}</span>
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => difficulty && void loadRound(difficulty)}
                className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium"
              >
                Play again
              </button>
              <button
                onClick={() => setDifficulty(null)}
                className="px-6 py-3 rounded-xl bg-card border border-border font-medium"
              >
                Menu
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
