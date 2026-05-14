import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { POINTS, TIMER_SECONDS, type Difficulty } from "@/lib/words";
import { generateWords } from "@/lib/words.functions";
import { sfx } from "@/lib/sound";
import { useSettings } from "@/lib/settings";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Settings as SettingsIcon } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Scramblify — Unscramble Your Mind" },
      { name: "description", content: "Scramblify: a cozy word puzzle game with single player and team multiplayer modes." },
    ],
  }),
});

type Round = Array<{ word: string; scrambled: string }>;
type Mode = "single" | "multi";
type Stage =
  | "mode"
  | "single-menu"
  | "single-play"
  | "multi-setup"
  | "multi-difficulty"
  | "multi-reveal"
  | "multi-ready"
  | "multi-play"
  | "multi-done";

const DIFFS: { key: Difficulty; label: string; sub: string; points: string }[] = [
  { key: "easy", label: "Easy", sub: "Short words", points: "+10 pts" },
  { key: "medium", label: "Medium", sub: "6–7 letter words", points: "+25 pts" },
  { key: "hard", label: "Hard", sub: "8–10 letter words", points: "+50 pts" },
  { key: "timer", label: "Timer", sub: `${TIMER_SECONDS}s, mixed`, points: "+15 pts" },
];

const MULTI_ROUND_SECONDS = 30;
const MULTI_TOTAL_ROUNDS = 7;
const MULTI_TOTAL_CLUES = 5;
const TEAM_NAMES = ["Team Ember", "Team Frost"] as const;
const TEAM_COLORS = ["var(--primary)", "var(--success)"] as const;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build a clue: reveal 3 random letters in their correct positions, scramble the rest.
function buildClue(word: string): string {
  const n = word.length;
  const reveals = Math.min(3, n);
  const indices = shuffle([...Array(n).keys()]).slice(0, reveals);
  const revealed = new Set(indices);
  const remainingLetters = shuffle(
    word.split("").filter((_, i) => !revealed.has(i)),
  );
  const out: string[] = [];
  let r = 0;
  for (let i = 0; i < n; i++) {
    if (revealed.has(i)) out.push(word[i]);
    else out.push(remainingLetters[r++]);
  }
  const joined = out.join("");
  return joined === word && n > reveals ? buildClue(word) : joined;
}

function Index() {
  const [stage, setStage] = useState<Stage>("mode");

  // shared
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [reveal, setReveal] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const generate = useServerFn(generateWords);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 800);
    return () => clearTimeout(id);
  }, [flash]);

  useEffect(() => {
    if (!reveal) return;
    const id = setTimeout(() => setReveal(null), 1400);
    return () => clearTimeout(id);
  }, [reveal]);

  return (
    <main className="min-h-screen px-6 py-10 relative">
      {flash && <Flash kind={flash} />}
      {reveal && <RevealOverlay word={reveal} />}

      {stage === "mode" && <ModeScreen onPick={(m) => setStage(m === "single" ? "single-menu" : "multi-setup")} />}

      {(stage === "single-menu" || stage === "single-play") && (
        <SinglePlayer
          stage={stage}
          setStage={setStage}
          generate={generate}
          loading={loading}
          setLoading={setLoading}
          loadError={loadError}
          setLoadError={setLoadError}
          flash={flash}
          setFlash={setFlash}
          setReveal={setReveal}
          inputRef={inputRef}
          onExit={() => setStage("mode")}
        />
      )}

      {(stage === "multi-setup" ||
        stage === "multi-difficulty" ||
        stage === "multi-reveal" ||
        stage === "multi-ready" ||
        stage === "multi-play" ||
        stage === "multi-done") && (
        <Multiplayer
          stage={stage}
          setStage={setStage}
          generate={generate}
          loading={loading}
          setLoading={setLoading}
          loadError={loadError}
          setLoadError={setLoadError}
          flash={flash}
          setFlash={setFlash}
          setReveal={setReveal}
          inputRef={inputRef}
          onExit={() => setStage("mode")}
        />
      )}
    </main>
  );
}

/* -------------------- Shared bits -------------------- */

function Flash({ kind }: { kind: "ok" | "bad" }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center animate-fade-in" aria-live="polite">
      <div
        className="font-display font-black text-7xl md:text-9xl italic tracking-tight animate-scale-in"
        style={{
          color: kind === "ok" ? "var(--success)" : "var(--destructive)",
          textShadow: "0 8px 30px rgba(0,0,0,0.15)",
        }}
      >
        {kind === "ok" ? "Perfect!" : "Try again"}
      </div>
    </div>
  );
}

function RevealOverlay({ word }: { word: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center animate-fade-in bg-background/60 backdrop-blur-sm">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">The word was</p>
      <div
        className="font-display font-black text-5xl md:text-8xl tracking-tight animate-scale-in"
        style={{ color: "var(--primary)", textShadow: "0 8px 30px rgba(0,0,0,0.15)" }}
      >
        {word}
      </div>
    </div>
  );
}

function Brand({ small }: { small?: boolean }) {
  return (
    <h1 className={small ? "text-2xl font-display font-bold" : "text-6xl md:text-8xl font-black mb-4 leading-[0.9]"}>
      Scram<span className="italic font-light text-primary">blify</span>
      {!small && "."}
    </h1>
  );
}

function ScrambledTiles({ s }: { s: string }) {
  return (
    <div className="flex justify-center flex-wrap gap-2 md:gap-3 mb-2">
      {s.split("").map((ch, i) => (
        <span
          key={i}
          className="w-12 h-14 md:w-16 md:h-20 rounded-lg bg-card flex items-center justify-center font-display font-bold text-2xl md:text-4xl animate-scale-in"
          style={{ boxShadow: "var(--shadow-tile)", animationDelay: `${i * 40}ms` }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}

function LoadingBlock() {
  return (
    <section className="mb-10 text-center py-10">
      <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-3">Conjuring fresh words…</p>
      <div className="inline-flex gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-3 h-3 rounded-full bg-primary animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </section>
  );
}

/* -------------------- Mode Screen -------------------- */

function ModeScreen({ onPick }: { onPick: (m: Mode) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex min-h-[calc(100vh-5rem)] w-full flex-col items-center justify-center">
      <button
        onClick={() => setOpen(true)}
        aria-label="Settings"
        className="absolute top-4 right-4 p-3 rounded-full bg-card hover:bg-accent transition"
        style={{ boxShadow: "var(--shadow-tile)" }}
      >
        <SettingsIcon className="w-5 h-5" />
      </button>
      <SettingsDialog open={open} onOpenChange={setOpen} />
      <div className="max-w-3xl w-full text-center">
        
        <Brand />
        <p className="font-display italic text-2xl md:text-3xl text-foreground/80 mb-4">Unscramble Your Mind</p>
        <p className="text-base text-muted-foreground mb-12 max-w-md mx-auto">Pick how you'd like to play.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <button
            onClick={() => onPick("single")}
            className="group bg-card text-card-foreground rounded-2xl p-8 text-left transition-all hover:-translate-y-1"
            style={{ boxShadow: "var(--shadow-tile)" }}
          >
            <div className="text-3xl font-display font-bold mb-1">Single Player</div>
            <div className="text-sm text-muted-foreground mb-3">Solo run. Build streaks for bonus points.</div>
            <div className="text-primary text-sm font-medium opacity-0 group-hover:opacity-100 transition">Play →</div>
          </button>
          <button
            onClick={() => onPick("multi")}
            className="group bg-card text-card-foreground rounded-2xl p-8 text-left transition-all hover:-translate-y-1"
            style={{ boxShadow: "var(--shadow-tile)" }}
          >
            <div className="text-3xl font-display font-bold mb-1">Multiplayer</div>
            <div className="text-sm text-muted-foreground mb-3">2–7 players, split into 2 teams. Take turns. Highest score wins.</div>
            <div className="text-primary text-sm font-medium opacity-0 group-hover:opacity-100 transition">Set up →</div>
          </button>
        </div>
      </div>
    </div>
  );
}

function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (b: boolean) => void }) {
  const { settings, update, reset } = useSettings();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Settings</DialogTitle>
          <DialogDescription>Your preferences are saved automatically.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          <div>
            <Label className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 block">Theme</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["original", "dark"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => update({ theme: t })}
                  className={`px-4 py-3 rounded-xl border-2 font-medium capitalize transition ${
                    settings.theme === t ? "border-primary bg-accent/30" : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  {t === "original" ? "Original" : "Dark"} mode
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-[0.2em] text-muted-foreground block">Audio</Label>
            <div className="flex items-center justify-between rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
              <div>
                <div className="font-medium">Background music</div>
                <div className="text-xs text-muted-foreground">Gentle ambient loop</div>
              </div>
              <Switch checked={settings.music} onCheckedChange={(v) => update({ music: v })} />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
              <div>
                <div className="font-medium">Sound effects</div>
                <div className="text-xs text-muted-foreground">Correct, wrong, ticks, wins</div>
              </div>
              <Switch checked={settings.sfx} onCheckedChange={(v) => update({ sfx: v })} />
            </div>
          </div>

          <div>
            <Label className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 block">Reset</Label>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button className="w-full px-4 py-3 rounded-xl bg-destructive text-destructive-foreground font-medium">
                  Reset all settings & scores
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset everything?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This restores defaults and clears your best score and best streak. This can't be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={reset}>Yes, reset</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------- Single Player -------------------- */

type GenFn = (args: { data: { difficulty: Difficulty } }) => Promise<Round>;

interface ChildProps {
  stage: Stage;
  setStage: (s: Stage) => void;
  generate: GenFn;
  loading: boolean;
  setLoading: (b: boolean) => void;
  loadError: string | null;
  setLoadError: (s: string | null) => void;
  flash: "ok" | "bad" | null;
  setFlash: (f: "ok" | "bad" | null) => void;
  setReveal: (s: string | null) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onExit: () => void;
}

function SinglePlayer(props: ChildProps) {
  const { stage, setStage, generate, loading, setLoading, loadError, setLoadError, flash, setFlash, setReveal, inputRef, onExit } = props;
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [round, setRound] = useState<Round>([]);
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState("");
  const [score, setScore] = useState(0);
  const { settings, recordBest } = useSettings();
  const best = settings.bestScore;
  const bestStreak = settings.bestStreak;
  const [streak, setStreak] = useState(0);
  const [lastBonus, setLastBonus] = useState(0);
  const [solved, setSolved] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);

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
    [generate, setLoading, setLoadError],
  );

  useEffect(() => {
    if (stage === "single-play" && difficulty) void loadRound(difficulty);
  }, [stage, difficulty, loadRound]);

  useEffect(() => {
    if (stage !== "single-play" || difficulty !== "timer") return;
    if (loading || round.length === 0 || timeLeft <= 0) return;
    const id = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [stage, difficulty, timeLeft, loading, round.length]);

  const current = round[index];
  const timerOver = difficulty === "timer" && timeLeft <= 0;
  const complete = difficulty !== "timer" && round.length > 0 && index >= round.length;
  const finished = complete || timerOver;

  useEffect(() => {
    if (finished) {
      recordBest(score, streak);
      sfx.win();
    }
  }, [finished, score, streak, recordBest]);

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
      sfx.correct();
    } else {
      setScore((s) => Math.max(0, s - 2));
      setStreak(0);
      setLastBonus(0);
      setFlash("bad");
      sfx.wrong();
    }
    setGuess("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function skip() {
    if (!current || finished) return;
    setReveal(current.word);
    setStreak(0);
    setLastBonus(0);
    setGuess("");
    sfx.wrong();
    setIndex((i) => i + 1);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  if (stage === "single-menu") {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center">
        <div className="max-w-3xl w-full text-center">
          <button onClick={onExit} className="text-sm text-muted-foreground hover:text-foreground transition mb-6">
            ← Back
          </button>
          <Brand />
          <p className="font-display italic text-2xl text-foreground/80 mb-4">Single Player</p>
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
                onClick={() => {
                  setDifficulty(d.key);
                  setStage("single-play");
                }}
                className="group bg-card text-card-foreground rounded-2xl p-6 text-left transition-all hover:-translate-y-1"
                style={{ boxShadow: "var(--shadow-tile)" }}
              >
                <div className="text-2xl font-display font-bold mb-1">{d.label}</div>
                <div className="text-sm text-muted-foreground">{d.sub}</div>
                <div className="text-xs text-primary mt-2 font-medium">{d.points}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // single-play
  return (
    <div className="max-w-3xl mx-auto">
      <header className="flex items-center justify-between mb-10">
        <button onClick={() => setStage("single-menu")} className="text-sm text-muted-foreground hover:text-foreground transition">
          ← Menu
        </button>
        <Brand small />
        <div className="text-sm text-muted-foreground tabular-nums capitalize">{difficulty}</div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <Stat label="Score" value={score} />
        <Stat
          label="Streak"
          value={streak}
          extra={lastBonus > 0 ? <span className="text-sm text-primary ml-2 font-medium">+{lastBonus}</span> : null}
        />
        <Stat label="Best" value={best} />
        <Stat
          label={difficulty === "timer" ? "Time" : "Word"}
          value={difficulty === "timer" ? `${timeLeft}s` : `${Math.min(index + 1, round.length)}/${round.length}`}
          danger={difficulty === "timer" && timeLeft <= 10}
        />
      </div>

      {loading && <LoadingBlock />}
      {loadError && !loading && (
        <ErrorBlock msg={loadError} onRetry={() => difficulty && void loadRound(difficulty)} />
      )}

      {!finished && !loading && current && (
        <>
          <section className="mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-4 text-center">Unscramble this word</p>
            <ScrambledTiles s={current.scrambled} />
          </section>
          <GuessForm
            inputRef={inputRef}
            value={guess}
            onChange={setGuess}
            onSubmit={submit}
            onSkip={skip}
            flash={flash}
            hint="Wrong: −2 pts · Streak ≥ 2: bonus = streak × 5 · Skip resets streak"
          />
        </>
      )}

      {finished && (
        <FinishedCard
          title={timerOver ? "Time's up!" : "All unscrambled. Beautiful."}
          lines={[
            { label: "Final score", value: score },
            { label: "Words solved", value: solved },
            { label: "Best streak", value: bestStreak },
          ]}
          onPlayAgain={() => difficulty && void loadRound(difficulty)}
          onMenu={onExit}
        />
      )}
    </div>
  );
}

/* -------------------- Multiplayer -------------------- */

interface PlayerAssignment {
  name: string;
  team: 0 | 1;
}

function Multiplayer(props: ChildProps) {
  const { stage, setStage, generate, loading, setLoading, loadError, setLoadError, flash, setFlash, setReveal, inputRef, onExit } = props;

  const [playerNames, setPlayerNames] = useState<string[]>(["", ""]);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [assignments, setAssignments] = useState<PlayerAssignment[]>([]);
  const [pool, setPool] = useState<Round>([]);
  const [poolIdx, setPoolIdx] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0); // 0..MULTI_TOTAL_ROUNDS-1
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [streaks, setStreaks] = useState<[number, number]>([0, 0]);
  const [timeLeft, setTimeLeft] = useState(MULTI_ROUND_SECONDS);
  const [guess, setGuess] = useState("");
  const [cluesLeft, setCluesLeft] = useState(MULTI_TOTAL_CLUES);
  const [clueDisplay, setClueDisplay] = useState<string | null>(null);

  const activeTeam = (roundIdx % 2) as 0 | 1;
  const teamPlayers = useMemo(
    () => [assignments.filter((a) => a.team === 0), assignments.filter((a) => a.team === 1)] as const,
    [assignments],
  );
  const current = pool[poolIdx];
  const tilesText = clueDisplay ?? current?.scrambled ?? "";

  // Reset clue display when the round / word changes
  useEffect(() => {
    setClueDisplay(null);
  }, [poolIdx]);

  function useClue() {
    if (!current || stage !== "multi-play") return;
    if (cluesLeft <= 0 || clueDisplay) return;
    setClueDisplay(buildClue(current.word));
    setCluesLeft((c) => c - 1);
  }

  // Setup players
  function addPlayer() {
    if (playerNames.length >= 7) return;
    setPlayerNames((p) => [...p, ""]);
  }
  function removePlayer(i: number) {
    if (playerNames.length <= 2) return;
    setPlayerNames((p) => p.filter((_, idx) => idx !== i));
  }
  function setName(i: number, v: string) {
    setPlayerNames((p) => p.map((n, idx) => (idx === i ? v : n)));
  }

  function startSetup() {
    const names = playerNames.map((n) => n.trim()).filter(Boolean);
    if (names.length < 2) return;
    setStage("multi-difficulty");
  }

  async function startGame(d: Difficulty) {
    setDifficulty(d);
    // assign teams randomly
    const names = playerNames.map((n) => n.trim()).filter(Boolean);
    const shuffled = shuffle(names);
    const half = Math.ceil(shuffled.length / 2);
    const team0 = shuffled.slice(0, half);
    const team1 = shuffled.slice(half);
    const assigns: PlayerAssignment[] = [
      ...team0.map((n) => ({ name: n, team: 0 as const })),
      ...team1.map((n) => ({ name: n, team: 1 as const })),
    ];
    setAssignments(assigns);
    setScores([0, 0]);
    setStreaks([0, 0]);
    setRoundIdx(0);
    setPoolIdx(0);
    setCluesLeft(MULTI_TOTAL_CLUES);
    setClueDisplay(null);
    setStage("multi-reveal");

    // pre-load words
    setLoading(true);
    setLoadError(null);
    try {
      // request enough words: use timer mode for variety, but fallback by difficulty
      const r = await generate({ data: { difficulty: d } });
      // duplicate/loop if not enough
      const needed = MULTI_TOTAL_ROUNDS;
      const filled: Round = [];
      let i = 0;
      while (filled.length < needed && r.length > 0) {
        filled.push(r[i % r.length]);
        i++;
      }
      setPool(filled);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not generate words.");
    } finally {
      setLoading(false);
    }
  }

  // Round timer
  useEffect(() => {
    if (stage !== "multi-play") return;
    if (timeLeft <= 0) {
      // timeout: reveal the word and end round
      sfx.wrong();
      setFlash("bad");
      if (current) setReveal(current.word);
      setStreaks((s) => {
        const c: [number, number] = [...s] as [number, number];
        c[activeTeam] = 0;
        return c;
      });
      const next = roundIdx + 1;
      setTimeout(() => {
        if (next >= MULTI_TOTAL_ROUNDS) {
          sfx.win();
          setStage("multi-done");
        } else {
          setRoundIdx(next);
          setPoolIdx((p) => p + 1);
          setStage("multi-ready");
        }
      }, 1400);
      return;
    }
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 6 && t > 1) sfx.tick();
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, timeLeft]);

  function submitGuess(e: React.FormEvent) {
    e.preventDefault();
    if (!current || stage !== "multi-play") return;
    const g = guess.trim().toUpperCase();
    if (!g) return;
    if (g === current.word) {
      sfx.correct();
      setFlash("ok");
      const newStreak = streaks[activeTeam] + 1;
      const bonus = newStreak >= 2 ? newStreak * 5 : 0;
      const gained = POINTS[difficulty] + bonus;
      setScores((s) => {
        const c: [number, number] = [...s] as [number, number];
        c[activeTeam] = c[activeTeam] + gained;
        return c;
      });
      setStreaks((s) => {
        const c: [number, number] = [...s] as [number, number];
        c[activeTeam] = newStreak;
        return c;
      });
      setGuess("");
      const next = roundIdx + 1;
      setTimeout(() => {
        if (next >= MULTI_TOTAL_ROUNDS) {
          sfx.win();
          setStage("multi-done");
        } else {
          setRoundIdx(next);
          setPoolIdx((p) => p + 1);
          setStage("multi-ready");
        }
      }, 900);
    } else {
      sfx.wrong();
      setFlash("bad");
      setScores((s) => {
        const c: [number, number] = [...s] as [number, number];
        c[activeTeam] = Math.max(0, c[activeTeam] - 1);
        return c;
      });
      setStreaks((s) => {
        const c: [number, number] = [...s] as [number, number];
        c[activeTeam] = 0;
        return c;
      });
      setGuess("");
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function skipRound() {
    if (!current || stage !== "multi-play") return;
    setReveal(current.word);
    sfx.wrong();
    setFlash("bad");
    setStreaks((s) => {
      const c: [number, number] = [...s] as [number, number];
      c[activeTeam] = 0;
      return c;
    });
    setGuess("");
    const next = roundIdx + 1;
    setTimeout(() => {
      if (next >= MULTI_TOTAL_ROUNDS) {
        sfx.win();
        setStage("multi-done");
      } else {
        setRoundIdx(next);
        setPoolIdx((p) => p + 1);
        setStage("multi-ready");
      }
    }, 1400);
  }

  function beginRound() {
    setTimeLeft(MULTI_ROUND_SECONDS);
    setGuess("");
    setStage("multi-play");
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function resetGame() {
    setPlayerNames(["", ""]);
    setAssignments([]);
    setPool([]);
    setPoolIdx(0);
    setRoundIdx(0);
    setScores([0, 0]);
    setStreaks([0, 0]);
    setCluesLeft(MULTI_TOTAL_CLUES);
    setClueDisplay(null);
    setStage("multi-setup");
  }

  /* ---------- render per stage ---------- */

  if (stage === "multi-setup") {
    const valid = playerNames.map((n) => n.trim()).filter(Boolean).length >= 2;
    return (
      <div className="max-w-2xl mx-auto">
        <button onClick={onExit} className="text-sm text-muted-foreground hover:text-foreground transition mb-6">
          ← Back
        </button>
        <div className="text-center mb-8">
          <Brand />
          <p className="font-display italic text-2xl text-foreground/80">Multiplayer</p>
          <p className="text-sm text-muted-foreground mt-2">Add 2–7 players. They'll be split into 2 random teams.</p>
        </div>
        <div className="space-y-3 mb-6">
          {playerNames.map((name, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="w-8 h-8 rounded-full bg-card flex items-center justify-center font-display font-bold tabular-nums" style={{ boxShadow: "var(--shadow-tile)" }}>
                {i + 1}
              </span>
              <input
                value={name}
                onChange={(e) => setName(i, e.target.value)}
                placeholder={`Player ${i + 1} name`}
                className="flex-1 px-4 py-3 rounded-xl bg-card border-2 border-border focus:border-primary outline-none transition font-medium"
              />
              {playerNames.length > 2 && (
                <button onClick={() => removePlayer(i)} className="text-muted-foreground hover:text-destructive px-3 py-2 text-sm">
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-3 justify-between items-center">
          <button
            onClick={addPlayer}
            disabled={playerNames.length >= 7}
            className="px-5 py-3 rounded-xl bg-card border border-border font-medium disabled:opacity-40"
            style={{ boxShadow: "var(--shadow-tile)" }}
          >
            + Add player
          </button>
          <button
            onClick={startSetup}
            disabled={!valid}
            className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium disabled:opacity-40"
          >
            Continue →
          </button>
        </div>
        <p className="text-xs text-muted-foreground text-center mt-4">{playerNames.length}/7 players</p>
      </div>
    );
  }

  if (stage === "multi-difficulty") {
    return (
      <div className="max-w-3xl mx-auto text-center">
        <button onClick={() => setStage("multi-setup")} className="text-sm text-muted-foreground hover:text-foreground transition mb-6">
          ← Back
        </button>
        <Brand />
        <p className="font-display italic text-2xl text-foreground/80 mb-8">Pick a difficulty</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DIFFS.filter((d) => d.key !== "timer").map((d) => (
            <button
              key={d.key}
              onClick={() => void startGame(d.key)}
              className="group bg-card text-card-foreground rounded-2xl p-6 text-left transition-all hover:-translate-y-1"
              style={{ boxShadow: "var(--shadow-tile)" }}
            >
              <div className="text-2xl font-display font-bold mb-1">{d.label}</div>
              <div className="text-sm text-muted-foreground">{d.sub}</div>
              <div className="text-xs text-primary mt-2 font-medium">{d.points}</div>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-6">{MULTI_TOTAL_ROUNDS} rounds · {MULTI_ROUND_SECONDS}s each · teams alternate</p>
      </div>
    );
  }

  if (stage === "multi-reveal") {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-2">The teams are…</p>
          <Brand small />
        </div>
        <div className="grid md:grid-cols-2 gap-4 mb-8">
          {([0, 1] as const).map((t) => (
            <div key={t} className="rounded-2xl bg-card p-6" style={{ boxShadow: "var(--shadow-tile)", borderTop: `4px solid ${TEAM_COLORS[t]}` }}>
              <div className="font-display font-bold text-2xl mb-3" style={{ color: TEAM_COLORS[t] }}>
                {TEAM_NAMES[t]}
              </div>
              <ul className="space-y-2">
                {teamPlayers[t].map((p) => (
                  <li key={p.name} className="font-medium animate-fade-in">• {p.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {loading && <LoadingBlock />}
        {loadError && !loading && <ErrorBlock msg={loadError} onRetry={() => void startGame(difficulty)} />}
        {!loading && !loadError && pool.length > 0 && (
          <div className="text-center">
            <button
              onClick={() => setStage("multi-ready")}
              className="px-8 py-4 rounded-xl bg-primary text-primary-foreground font-medium text-lg"
            >
              Let's play →
            </button>
          </div>
        )}
      </div>
    );
  }

  if (stage === "multi-ready") {
    return (
      <div className="max-w-2xl mx-auto text-center">
        <MultiHeader scores={scores} roundIdx={roundIdx} onExit={onExit} />
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3 mt-10">Round {roundIdx + 1} of {MULTI_TOTAL_ROUNDS}</p>
        <div
          className="font-display font-black text-5xl md:text-7xl mb-2"
          style={{ color: TEAM_COLORS[activeTeam] }}
        >
          {TEAM_NAMES[activeTeam]}
        </div>
        <p className="text-muted-foreground mb-2">It's your turn.</p>
        <p className="text-sm text-muted-foreground mb-8">
          Players: {teamPlayers[activeTeam].map((p) => p.name).join(", ")}
        </p>
        <button
          onClick={beginRound}
          className="px-8 py-4 rounded-xl bg-primary text-primary-foreground font-medium text-lg"
        >
          Start round ({MULTI_ROUND_SECONDS}s)
        </button>
      </div>
    );
  }

  if (stage === "multi-play") {
    return (
      <div className="max-w-3xl mx-auto">
        <MultiHeader scores={scores} roundIdx={roundIdx} onExit={onExit} />
        <div className="text-center mt-8 mb-4">
          <div className="font-display font-bold text-xl" style={{ color: TEAM_COLORS[activeTeam] }}>
            {TEAM_NAMES[activeTeam]}'s turn
          </div>
          <div className="text-xs text-muted-foreground">{teamPlayers[activeTeam].map((p) => p.name).join(" · ")}</div>
        </div>
        <div className="grid grid-cols-4 gap-3 mb-8">
          <Stat label="Round" value={`${roundIdx + 1}/${MULTI_TOTAL_ROUNDS}`} />
          <Stat label="Streak" value={streaks[activeTeam]} />
          <Stat label="Time" value={`${timeLeft}s`} danger={timeLeft <= 10} />
          <Stat label="Clues" value={cluesLeft} />
        </div>

        {current && (
          <>
            <section className="mb-6">
              <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-4 text-center">
                {clueDisplay ? "Clue: 3 letters in place" : "Unscramble this word"}
              </p>
              <ScrambledTiles s={tilesText} />
            </section>
            <div className="flex justify-center mb-4">
              <button
                type="button"
                onClick={useClue}
                disabled={cluesLeft <= 0 || !!clueDisplay}
                className="px-4 py-2 rounded-lg bg-card border border-border text-sm font-medium hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition"
                style={{ boxShadow: "var(--shadow-tile)" }}
              >
                {clueDisplay ? "Clue used" : `Use a clue (${cluesLeft} left)`}
              </button>
            </div>
            <GuessForm
              inputRef={inputRef}
              value={guess}
              onChange={setGuess}
              onSubmit={submitGuess}
              onSkip={skipRound}
              flash={flash}
              hint="Wrong: −1 pt · Clues: 5 total, 1 per round · Skip reveals the word"
            />
          </>
        )}
      </div>
    );
  }

  if (stage === "multi-done") {
    const winner = scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1;
    return (
      <div className="max-w-2xl mx-auto text-center">
        <Brand small />
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mt-6 mb-2">Final score</p>
        {winner === null ? (
          <div className="font-display font-black text-5xl md:text-6xl mb-6">It's a tie!</div>
        ) : (
          <div
            className="font-display font-black text-5xl md:text-7xl mb-6 animate-scale-in"
            style={{ color: TEAM_COLORS[winner] }}
          >
            {TEAM_NAMES[winner]} wins!
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 mb-8">
          {([0, 1] as const).map((t) => (
            <div key={t} className="rounded-2xl bg-card p-6" style={{ boxShadow: "var(--shadow-tile)", borderTop: `4px solid ${TEAM_COLORS[t]}` }}>
              <div className="font-display font-bold text-lg mb-1" style={{ color: TEAM_COLORS[t] }}>
                {TEAM_NAMES[t]}
              </div>
              <div className="font-display font-black text-5xl tabular-nums mb-2">{scores[t]}</div>
              <div className="text-xs text-muted-foreground">{teamPlayers[t].map((p) => p.name).join(", ")}</div>
            </div>
          ))}
        </div>
        <div className="flex gap-3 justify-center">
          <button onClick={resetGame} className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium">
            New game
          </button>
          <button onClick={onExit} className="px-6 py-3 rounded-xl bg-card border border-border font-medium">
            Main menu
          </button>
        </div>
      </div>
    );
  }

  return null;
}

/* -------------------- Small UI bits -------------------- */

function MultiHeader({ scores, roundIdx, onExit }: { scores: [number, number]; roundIdx: number; onExit: () => void }) {
  return (
    <header className="flex items-center justify-between gap-4">
      <button onClick={onExit} className="text-sm text-muted-foreground hover:text-foreground transition">
        ← Quit
      </button>
      <div className="flex gap-2 items-center">
        {([0, 1] as const).map((t) => (
          <div
            key={t}
            className="px-4 py-2 rounded-xl bg-card flex items-center gap-2"
            style={{ boxShadow: "var(--shadow-tile)", borderLeft: `4px solid ${TEAM_COLORS[t]}` }}
          >
            <span className="text-xs font-medium" style={{ color: TEAM_COLORS[t] }}>{TEAM_NAMES[t]}</span>
            <span className="font-display font-bold text-xl tabular-nums">{scores[t]}</span>
          </div>
        ))}
      </div>
      <div className="text-sm text-muted-foreground tabular-nums">R{roundIdx + 1}</div>
    </header>
  );
}

function Stat({ label, value, extra, danger }: { label: string; value: number | string; extra?: React.ReactNode; danger?: boolean }) {
  return (
    <div className="rounded-xl bg-card p-4" style={{ boxShadow: "var(--shadow-tile)" }}>
      <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">{label}</div>
      <div className="font-display text-3xl font-bold tabular-nums" style={{ color: danger ? "var(--destructive)" : undefined }}>
        {value}
        {extra}
      </div>
    </div>
  );
}

function ErrorBlock({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  return (
    <section className="mb-10 text-center p-6 rounded-xl bg-card" style={{ boxShadow: "var(--shadow-tile)" }}>
      <p className="text-destructive mb-3 font-medium">{msg}</p>
      <button onClick={onRetry} className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-medium">
        Try again
      </button>
    </section>
  );
}

function GuessForm({
  inputRef,
  value,
  onChange,
  onSubmit,
  onSkip,
  flash,
  hint,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onSkip?: () => void;
  flash: "ok" | "bad" | null;
  hint: string;
}) {
  return (
    <form onSubmit={onSubmit} className="mb-8">
      <label className="block text-xs uppercase tracking-[0.25em] text-muted-foreground mb-3">Your guess</label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type the unscrambled word…"
          className={`flex-1 px-5 py-4 rounded-xl bg-card border-2 font-display text-lg uppercase tracking-wider outline-none transition-all ${
            flash === "ok" ? "border-success" : flash === "bad" ? "border-destructive" : "border-border focus:border-primary"
          }`}
        />
        <button type="submit" className="px-6 py-4 rounded-xl bg-primary text-primary-foreground font-medium transition hover:opacity-90">
          Submit
        </button>
      </div>
      <div className="flex items-center justify-between mt-3 gap-3">
        <p className="text-xs text-muted-foreground">{hint}</p>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="text-xs uppercase tracking-[0.2em] text-muted-foreground hover:text-destructive transition font-medium px-3 py-2 rounded-lg border border-border bg-card whitespace-nowrap"
          >
            I don't know
          </button>
        )}
      </div>
    </form>
  );
}

function FinishedCard({
  title,
  lines,
  onPlayAgain,
  onMenu,
}: {
  title: string;
  lines: { label: string; value: number | string }[];
  onPlayAgain: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="text-center p-8 rounded-2xl bg-card" style={{ boxShadow: "var(--shadow-tile)" }}>
      <p className="font-display text-3xl mb-4">{title}</p>
      <div className="space-y-1 mb-6">
        {lines.map((l) => (
          <p key={l.label} className="text-muted-foreground">
            {l.label}: <span className="font-display font-bold text-foreground tabular-nums">{l.value}</span>
          </p>
        ))}
      </div>
      <div className="flex gap-3 justify-center">
        <button onClick={onPlayAgain} className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-medium">
          Play again
        </button>
        <button onClick={onMenu} className="px-6 py-3 rounded-xl bg-card border border-border font-medium">
          Menu
        </button>
      </div>
    </div>
  );
}
