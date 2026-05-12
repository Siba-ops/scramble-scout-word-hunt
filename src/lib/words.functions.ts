import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COUNT, type Difficulty } from "./words";

const inputSchema = z.object({
  difficulty: z.enum(["easy", "medium", "hard", "timer"]),
});

const FALLBACKS: Record<Difficulty, string[]> = {
  easy: ["CAT", "DOG", "SUN", "MOON", "STAR", "TREE", "FISH", "BIRD", "BOOK", "CAKE", "HOME", "RAIN"],
  medium: ["PLANET", "GUITAR", "ROCKET", "GARDEN", "PUZZLE", "ORANGE", "FOREST", "CASTLE", "BRIDGE", "SILVER"],
  hard: ["ADVENTURE", "MYSTERIOUS", "WHISPERING", "CHOCOLATE", "MOUNTAIN", "LIGHTNING", "BUTTERFLY", "PARACHUTE"],
  timer: ["CAT", "PLANET", "ADVENTURE", "MOON", "GUITAR", "MOUNTAIN", "BIRD", "ORANGE", "BUTTERFLY", "RAIN", "ROCKET", "LIGHTNING", "TREE", "CASTLE", "CHOCOLATE"],
};

function shuffleStr(s: string): string {
  const a = s.split("");
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out = a.join("");
  return out === s && s.length > 1 ? shuffleStr(s) : out;
}

function describe(difficulty: Difficulty): { count: number; instruction: string } {
  if (difficulty === "easy") return { count: 12, instruction: "common everyday English nouns, 3 to 5 letters long" };
  if (difficulty === "medium") return { count: 12, instruction: "interesting English nouns, exactly 6 or 7 letters long" };
  if (difficulty === "hard") return { count: 8, instruction: "vivid, less common English words, 8 to 11 letters long" };
  return { count: 20, instruction: "a varied mix of English words, ranging from 4 to 10 letters long, mixing easy and hard" };
}

export const generateWords = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    const { difficulty } = data;
    const { count, instruction } = describe(difficulty);
    const apiKey = process.env.LOVABLE_API_KEY;

    let words: string[] = [];

    if (apiKey) {
      try {
        const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-3-flash-preview",
            messages: [
              {
                role: "system",
                content:
                  "You generate word lists for a word-unscramble puzzle game. Words must be single English words, all uppercase letters A-Z only, no proper nouns, no plurals ending in unusual ways, no hyphens or spaces. Return diverse, fun, recognizable words.",
              },
              {
                role: "user",
                content: `Generate ${count} ${instruction}. Avoid duplicates and avoid offensive words.`,
              },
            ],
            tools: [
              {
                type: "function",
                function: {
                  name: "return_words",
                  description: "Return the generated word list.",
                  parameters: {
                    type: "object",
                    properties: {
                      words: {
                        type: "array",
                        items: { type: "string" },
                        description: "Uppercase English words.",
                      },
                    },
                    required: ["words"],
                    additionalProperties: false,
                  },
                },
              },
            ],
            tool_choice: { type: "function", function: { name: "return_words" } },
          }),
        });

        if (res.ok) {
          const json = await res.json();
          const args = json?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
          if (args) {
            const parsed = JSON.parse(args);
            if (Array.isArray(parsed.words)) {
              words = parsed.words
                .map((w: unknown) => String(w).toUpperCase().replace(/[^A-Z]/g, ""))
                .filter((w: string) => w.length >= 3 && w.length <= 12);
            }
          }
        } else if (res.status === 429 || res.status === 402) {
          // surface to client
          throw new Error(res.status === 429 ? "Rate limited. Try again in a moment." : "AI credits exhausted. Add credits to keep generating words.");
        }
      } catch (e) {
        if (e instanceof Error && (e.message.includes("Rate limited") || e.message.includes("credits"))) throw e;
        console.error("AI word generation failed:", e);
      }
    }

    // dedupe
    words = Array.from(new Set(words));

    // fallback if AI failed or returned too few
    if (words.length < 5) {
      words = [...FALLBACKS[difficulty]];
    }

    // shuffle and trim
    words.sort(() => Math.random() - 0.5);
    const limit = difficulty === "timer" ? words.length : Math.min(words.length, COUNT[difficulty]);
    const finalWords = words.slice(0, limit);

    return finalWords.map((w) => ({ word: w, scrambled: shuffleStr(w) }));
  });
