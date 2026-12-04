import type { Difficulty, Question } from '../types/dsa';

export interface ContestMixSummary {
  easy: number;
  medium: number;
  hard: number;
  mastered: number;
  normal: number;
  backfilled: boolean;
}

export interface GeneratedContest {
  questions: Question[];
  summary: ContestMixSummary;
}

const DIFFICULTY_QUOTAS: Record<number, Record<Difficulty, number>> = {
  3: { Easy: 1, Medium: 1, Hard: 1 },
  4: { Easy: 2, Medium: 1, Hard: 1 },
  5: { Easy: 2, Medium: 2, Hard: 1 },
};

const MASTERED_TARGETS: Record<number, number> = {
  3: 1,
  4: 2,
  5: 2,
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function summarizeContestMix(
  questions: Question[],
  backfilled = false,
): ContestMixSummary {
  let easy = 0;
  let medium = 0;
  let hard = 0;
  let mastered = 0;
  let normal = 0;

  for (const q of questions) {
    if (q.difficulty === 'Easy') easy++;
    else if (q.difficulty === 'Medium') medium++;
    else if (q.difficulty === 'Hard') hard++;

    if (q.comfort_level === 'mastered') mastered++;
    else normal++;
  }

  return { easy, medium, hard, mastered, normal, backfilled };
}

export function generateContestQuestions(
  allQuestions: Question[],
  requestedCount: number,
): GeneratedContest {
  const count = Math.min(Math.max(3, requestedCount), 5);
  const quota = DIFFICULTY_QUOTAS[count] ?? DIFFICULTY_QUOTAS[4];
  const targetMastered = MASTERED_TARGETS[count] ?? 2;

  const pool = shuffleArray(allQuestions);
  const usedIds = new Set<string>();
  const slots: Array<{ difficulty: Difficulty; wantMastered: boolean; picked: Question | null }> = [];

  // Build difficulty slots
  const difficulties: Difficulty[] = [];
  for (let i = 0; i < quota.Easy; i++) difficulties.push('Easy');
  for (let i = 0; i < quota.Medium; i++) difficulties.push('Medium');
  for (let i = 0; i < quota.Hard; i++) difficulties.push('Hard');

  // Spread Mastered targets across shuffled difficulty order
  const shuffledDiffs = shuffleArray(difficulties);
  shuffledDiffs.forEach((difficulty, idx) => {
    slots.push({
      difficulty,
      wantMastered: idx < targetMastered,
      picked: null,
    });
  });

  let backfilled = false;

  // Pass 1: Exact match (difficulty + mastered/normal status)
  for (const slot of slots) {
    const hit = pool.find(
      (q) =>
        !usedIds.has(q.id) &&
        q.difficulty === slot.difficulty &&
        (q.comfort_level === 'mastered') === slot.wantMastered,
    );
    if (hit) {
      slot.picked = hit;
      usedIds.add(hit.id);
    }
  }

  // Pass 2: Same difficulty, other status
  for (const slot of slots) {
    if (slot.picked) continue;
    const hit = pool.find((q) => !usedIds.has(q.id) && q.difficulty === slot.difficulty);
    if (hit) {
      slot.picked = hit;
      usedIds.add(hit.id);
      backfilled = true;
    }
  }

  // Pass 3: Any remaining unused question (prefer desired status first)
  for (const slot of slots) {
    if (slot.picked) continue;
    const hit =
      pool.find(
        (q) => !usedIds.has(q.id) && (q.comfort_level === 'mastered') === slot.wantMastered,
      ) ?? pool.find((q) => !usedIds.has(q.id));
    if (hit) {
      slot.picked = hit;
      usedIds.add(hit.id);
      backfilled = true;
    }
  }

  // Order picked questions cleanly: Easy -> Medium -> Hard
  const diffOrder: Record<Difficulty, number> = { Easy: 0, Medium: 1, Hard: 2 };
  const pickedQuestions = slots
    .map((s) => s.picked)
    .filter((q): q is Question => Boolean(q))
    .sort((a, b) => diffOrder[a.difficulty] - diffOrder[b.difficulty]);

  if (pickedQuestions.length < count) {
    backfilled = true;
  }

  return {
    questions: pickedQuestions,
    summary: summarizeContestMix(pickedQuestions, backfilled),
  };
}
