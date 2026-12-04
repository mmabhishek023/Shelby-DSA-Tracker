import { describe, expect, it, beforeEach } from "vitest";
import {
  createSeed,
  reviseQuestion,
  isDue,
  mergeImport,
  pickContest,
  loadState,
  saveState,
  getStreak,
  resolveQuestion,
} from "./dsaService";
import type { Question } from "@/types/dsa";
const question: Question = {
  id: "test",
  number: 3,
  title: "Longest Substring",
  difficulty: "Medium",
  url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
  subPatternId: "variable",
  notes: "",
  dueDate: "2026-12-04",
  mastered: false,
};
const now = new Date("2026-12-04T12:00:00");
describe("Revision rules", () => {
  it("Tomorrow schedules exactly +1 day", () => {
    expect(reviseQuestion(question, 1, now).dueDate).toBe("2026-12-05");
  });
  it("Day After schedules exactly +2 days", () => {
    expect(reviseQuestion(question, 2, now).dueDate).toBe("2026-12-06");
  });
  it("Next Week schedules exactly +7 days", () => {
    expect(reviseQuestion(question, 7, now).dueDate).toBe("2026-12-11");
  });
  it("Mastered clears the next revision", () => {
    const mastered = reviseQuestion(question, "mastered", now);
    expect(mastered.mastered).toBe(true);
    expect(mastered.dueDate).toBeNull();
    expect(isDue(mastered, "2026-12-04")).toBe(false);
  });
  it("includes both today and overdue, not tomorrow", () => {
    expect(isDue(question, "2026-12-04")).toBe(true);
    expect(isDue({ ...question, dueDate: "2026-12-03" }, "2026-12-04")).toBe(true);
    expect(isDue({ ...question, dueDate: "2026-12-05" }, "2026-12-04")).toBe(false);
  });
});
describe("Local collection and contest", () => {
  beforeEach(() => localStorage.clear());
  it("honors optional difficulty overrides while resolving the known question link", () => {
    const resolved = resolveQuestion(3, "", "Hard");
    expect(resolved.difficulty).toBe("Hard");
    expect(resolved.url).toBe(
      "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
    );
  });
  it("saves and reads the collection including notes", () => {
    const seed = createSeed(now);
    seed.questions.push({ ...question, notes: "Keep shrinking the window" });
    saveState(seed);
    expect(loadState()).toEqual(seed);
  });
  it("imports checked questions into all three hierarchy levels only", () => {
    const next = mergeImport({ topics: [], questions: [], activityDates: [] }, [
      {
        number: 3,
        title: "Longest Substring",
        difficulty: "Medium",
        topic: "Arrays",
        pattern: "Sliding Window",
        subPattern: "Variable Window",
        selected: true,
      },
      {
        number: 112,
        title: "Path Sum",
        difficulty: "Easy",
        topic: "Trees",
        pattern: "DFS",
        subPattern: "Path Sum",
        selected: false,
      },
    ]);
    expect(next.topics[0]?.patterns[0]?.subPatterns[0]?.name).toBe("Variable Window");
    expect(next.questions.map((q) => q.number)).toEqual([3]);
    expect(next.topics).toHaveLength(1);
  });
  it.each([3, 4, 5])("selects %i unique contest questions from the saved pool", (count) => {
    const seed = createSeed(now);
    const pool = pickContest(seed.questions, count);
    expect(pool).toHaveLength(count);
    expect(new Set(pool.map((q) => q.id)).size).toBe(count);
    expect(pool.every((q) => seed.questions.some((s) => s.id === q.id))).toBe(true);
  });
  it("counts consecutive revision dates, not lifetime activity", () => {
    expect(getStreak(["2026-12-02", "2026-12-03", "2026-12-04"], now)).toBe(3);
    expect(getStreak(["2026-12-01"], now)).toBe(0);
  });
});
