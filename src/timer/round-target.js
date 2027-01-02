// How many rounds or sets a For Time workout asks for. It is read from what every workout says
// already, benchmarks and old share links included: "3 Rounds For Time:", or "21-15-9" reps.

const ROUNDS = /^\s*(\d+) Rounds For Time\b/i;
/** "21-15-9", "21 - 15 - 9" or "400m-300m-200m" */
const SETS = /^\s*\d+\s*[a-z]*(?:\s*-\s*\d+\s*[a-z]*)+$/i;

/** The steps of a rep scheme, or null for a single count. */
function stepsOf({ customScheme }) {
  if (typeof customScheme !== 'string' || !SETS.test(customScheme)) return null;
  return customScheme.split('-').map((step) => step.trim());
}

/**
 * @param {object | null} wod
 * @returns {{ count: number, word: 'round' | 'set', steps: string[] | null } | null} `steps` are
 *   the reps of each set, where all movements have the same. Null where there is nothing to
 *   count: one pass through the movements, and every other format.
 */
export function roundTargetOf(wod) {
  if (wod?.format !== 'FOR_TIME') return null;
  const rounds = Number(ROUNDS.exec(wod.prescriptionHeader ?? '')?.[1] ?? 0);
  if (rounds > 1) return { count: rounds, word: 'round', steps: null };

  const schemes = (wod.items ?? []).map(stepsOf);
  const [first] = schemes;
  if (!first || schemes.some((steps) => steps?.length !== first.length)) return null;
  const isShared = schemes.every((steps) => steps.join() === first.join());
  return { count: first.length, word: 'set', steps: isShared ? first : null };
}
