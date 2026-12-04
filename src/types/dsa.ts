export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type ComfortLevel = 'hard' | 'medium' | 'easy' | 'mastered';
export type ActiveTab = 'tracker' | 'tree' | 'sheet' | 'import' | 'revisions' | 'contest';
export type AIProvider = 'gemini' | 'openai';

export interface SelectedNode {
  kind: 'topic' | 'pattern' | 'sub';
  id: string;
}

export interface Settings {
  id: number;
  leetcode_username: string | null;
  updated_at: string;
}

export interface Topic {
  id: string;
  name: string;
  created_at: string;
}

export interface Pattern {
  id: string;
  topic_id: string | null;
  name: string;
  created_at: string;
}

export interface SubPattern {
  id: string;
  pattern_id: string;
  name: string;
  created_at: string;
}

export interface Question {
  id: string;
  topic_id: string | null;
  pattern_id: string | null;
  sub_pattern_id: string | null;
  leetcode_no: number;
  title: string;
  title_slug: string;
  difficulty: Difficulty;
  leetcode_url: string;
  comfort_level: ComfortLevel;
  next_revision_date: string | null;
  revision_count: number;
  notes: string;
  created_at: string;
}

export interface SundayContest {
  id: string;
  contest_date: string;
  question_ids: string[];
  completed_ids: string[];
  status: 'active' | 'completed';
  created_at: string;
}

export interface LeetCodeProblemLookup {
  leetcode_no: number;
  title: string;
  title_slug: string;
  difficulty: Difficulty;
  leetcode_url: string;
}

export interface AIImportQuestion {
  leetcode_no: number;
  title: string;
  title_slug: string;
  difficulty: Difficulty;
  selected?: boolean;
}

export interface AIImportSubPattern {
  name: string;
  selected?: boolean;
  questions: AIImportQuestion[];
}

export interface AIImportPattern {
  name: string;
  selected?: boolean;
  sub_patterns: AIImportSubPattern[];
}

export interface AIImportTopic {
  name: string;
  selected?: boolean;
  patterns: AIImportPattern[];
}

export interface AIAnalysisResult {
  topics: AIImportTopic[];
}

export interface DsaStoreData {
  leetcodeUsername: string;
  topics: Topic[];
  patterns: Pattern[];
  subPatterns: SubPattern[];
  questions: Question[];
  contests: SundayContest[];
}
