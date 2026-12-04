export type Difficulty = "Easy" | "Medium" | "Hard";
export type RevisionAction = 1 | 2 | 7 | "mastered";
export interface SubPattern {
  id: string;
  name: string;
}
export interface Pattern {
  id: string;
  name: string;
  subPatterns: SubPattern[];
}
export interface Topic {
  id: string;
  name: string;
  patterns: Pattern[];
}
export interface Question {
  id: string;
  number: number;
  title: string;
  difficulty: Difficulty;
  url: string;
  subPatternId: string;
  notes: string;
  dueDate: string | null;
  mastered: boolean;
}
export interface DsaState {
  topics: Topic[];
  questions: Question[];
  activityDates: string[];
}
export interface ImportItem {
  number: number;
  title: string;
  difficulty: Difficulty;
  topic: string;
  pattern: string;
  subPattern: string;
  selected: boolean;
}
