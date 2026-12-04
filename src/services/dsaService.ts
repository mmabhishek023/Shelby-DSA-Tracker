import type { Difficulty, DsaState, ImportItem, Question, RevisionAction } from "@/types/dsa";

const STORAGE_KEY = "dsa-quest-v1";
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dateAfter(days: number, from = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
export function isDue(question: Question, today = localDate()): boolean {
  return !question.mastered && question.dueDate !== null && question.dueDate <= today;
}
export function reviseQuestion(
  question: Question,
  action: RevisionAction,
  now = new Date(),
): Question {
  return {
    ...question,
    mastered: action === "mastered",
    dueDate: action === "mastered" ? null : dateAfter(action, now),
  };
}
export function getStreak(dates: string[], now = new Date()): number {
  let cursor = dates.includes(localDate(now))
    ? new Date(now)
    : new Date(new Date(now).setDate(now.getDate() - 1));
  let streak = 0;
  while (dates.includes(localDate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
const catalog: Record<number, { title: string; difficulty: Difficulty; slug: string }> = {
  3: {
    title: "Longest Substring Without Repeating Characters",
    difficulty: "Medium",
    slug: "longest-substring-without-repeating-characters",
  },
  76: { title: "Minimum Window Substring", difficulty: "Hard", slug: "minimum-window-substring" },
  209: {
    title: "Minimum Size Subarray Sum",
    difficulty: "Medium",
    slug: "minimum-size-subarray-sum",
  },
  424: {
    title: "Longest Repeating Character Replacement",
    difficulty: "Medium",
    slug: "longest-repeating-character-replacement",
  },
  643: {
    title: "Maximum Average Subarray I",
    difficulty: "Easy",
    slug: "maximum-average-subarray-i",
  },
  112: { title: "Path Sum", difficulty: "Easy", slug: "path-sum" },
  113: { title: "Path Sum II", difficulty: "Medium", slug: "path-sum-ii" },
  437: { title: "Path Sum III", difficulty: "Medium", slug: "path-sum-iii" },
  1: { title: "Two Sum", difficulty: "Easy", slug: "two-sum" },
  15: { title: "3Sum", difficulty: "Medium", slug: "3sum" },
  125: { title: "Valid Palindrome", difficulty: "Easy", slug: "valid-palindrome" },
  104: {
    title: "Maximum Depth of Binary Tree",
    difficulty: "Easy",
    slug: "maximum-depth-of-binary-tree",
  },
};
export function resolveQuestion(
  number: number,
  title = "",
  difficulty?: Difficulty,
): Pick<Question, "number" | "title" | "difficulty" | "url"> {
  const known = catalog[number];
  const resolvedTitle = title.trim() || known?.title || `LeetCode Question ${number}`;
  const slug = title.trim()
    ? title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : known?.slug;
  return {
    number,
    title: resolvedTitle,
    difficulty: difficulty ?? known?.difficulty ?? "Medium",
    url: slug
      ? `https://leetcode.com/problems/${slug}/`
      : `https://leetcode.com/problemset/?search=${number}`,
  };
}
export function createSeed(now = new Date()): DsaState {
  const seed: [number, string, number | null, boolean][] = [
    [3, "variable", 0, false],
    [76, "variable", -1, false],
    [209, "variable", 2, false],
    [424, "variable", null, true],
    [643, "fixed", 7, false],
    [1, "pairs", 0, false],
    [15, "pairs", 2, false],
    [125, "opposite", null, true],
    [112, "path", 0, false],
    [113, "path", 1, false],
    [437, "path", 7, false],
    [104, "depth", null, true],
  ];
  return {
    topics: [
      {
        id: "arrays",
        name: "Arrays",
        patterns: [
          {
            id: "sliding",
            name: "Sliding Window",
            subPatterns: [
              { id: "variable", name: "Variable Window" },
              { id: "fixed", name: "Fixed Window" },
            ],
          },
          {
            id: "pointers",
            name: "Two Pointers",
            subPatterns: [
              { id: "pairs", name: "Pair Sum" },
              { id: "opposite", name: "Opposite Directions" },
            ],
          },
        ],
      },
      {
        id: "trees",
        name: "Trees",
        patterns: [
          {
            id: "dfs",
            name: "Depth-First Search",
            subPatterns: [
              { id: "path", name: "Path Sum" },
              { id: "depth", name: "Tree Depth" },
            ],
          },
        ],
      },
    ],
    questions: seed.map(([number, subPatternId, days, mastered]) => ({
      id: `q-${number}`,
      ...resolveQuestion(number),
      subPatternId,
      notes:
        number === 3
          ? "Expand the right pointer. When a character repeats, shrink from the left until the window is valid. Track the longest valid window."
          : "",
      dueDate: days === null ? null : dateAfter(days, now),
      mastered,
    })),
    activityDates: [],
  };
}
export function loadState(): DsaState {
  // TODO: Replace with an authenticated database read when a backend is connected.
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as DsaState;
      if (
        Array.isArray(data.topics) &&
        Array.isArray(data.questions) &&
        Array.isArray(data.activityDates)
      )
        return data;
    }
  } catch {
    /* Fall back to sample data if browser storage is unavailable. */
  }
  return createSeed();
}
export function saveState(state: DsaState): void {
  // TODO: Replace with database mutations; keep browser consumers on this service boundary.
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
export async function analyzeImport(
  text: string,
  provider: "Gemini" | "ChatGPT",
): Promise<ImportItem[]> {
  // TODO: Call a secure server function for the chosen AI provider. This is a local mock, not an AI request.
  void provider;
  await new Promise((resolve) => setTimeout(resolve, 950));
  const numbers = [...new Set((text.match(/\b\d{1,4}\b/g) ?? []).map(Number).filter((n) => n > 0))];
  const slugs = [...text.matchAll(/leetcode\.com\/problems\/([a-z0-9-]+)/g)].map(
    (match) => match[1],
  );
  for (const slug of slugs) {
    const entry = Object.entries(catalog).find(([, value]) => value.slug === slug);
    if (entry && !numbers.includes(Number(entry[0]))) numbers.push(Number(entry[0]));
  }
  return (numbers.length ? numbers : [3, 76, 112, 113]).map((number) => {
    const question = resolveQuestion(number);
    const tree = [112, 113, 437, 104].includes(number);
    return {
      number,
      title: question.title,
      difficulty: question.difficulty,
      topic: tree ? "Trees" : "Arrays",
      pattern: tree ? "Depth-First Search" : "Sliding Window",
      subPattern: tree ? "Path Sum" : "Variable Window",
      selected: true,
    };
  });
}
export function mergeImport(state: DsaState, items: ImportItem[]): DsaState {
  const next = structuredClone(state);
  for (const item of items.filter((i) => i.selected)) {
    let topic = next.topics.find((t) => t.name.toLowerCase() === item.topic.toLowerCase());
    if (!topic) {
      topic = { id: crypto.randomUUID(), name: item.topic, patterns: [] };
      next.topics.push(topic);
    }
    let pattern = topic.patterns.find((p) => p.name.toLowerCase() === item.pattern.toLowerCase());
    if (!pattern) {
      pattern = { id: crypto.randomUUID(), name: item.pattern, subPatterns: [] };
      topic.patterns.push(pattern);
    }
    let sub = pattern.subPatterns.find(
      (s) => s.name.toLowerCase() === item.subPattern.toLowerCase(),
    );
    if (!sub) {
      sub = { id: crypto.randomUUID(), name: item.subPattern };
      pattern.subPatterns.push(sub);
    }
    if (!next.questions.some((q) => q.number === item.number && q.subPatternId === sub.id))
      next.questions.push({
        id: crypto.randomUUID(),
        ...resolveQuestion(item.number, item.title, item.difficulty),
        subPatternId: sub.id,
        notes: "",
        dueDate: null,
        mastered: false,
      });
  }
  return next;
}
export function pickContest(questions: Question[], count: number): Question[] {
  const shuffled = [...questions];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = shuffled[i];
    const b = shuffled[j];
    if (a && b) {
      shuffled[i] = b;
      shuffled[j] = a;
    }
  }
  return shuffled.slice(0, Math.max(3, Math.min(5, count)));
}
