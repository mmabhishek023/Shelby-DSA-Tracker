import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { createDemoSeed } from '../lib/demoSeed';
import { addDaysISO, getTodayISO } from '../lib/date';
import { analyzeSheetLocally, lookupDemoProblem } from '../lib/demoAiHelpers';
import type {
  AIAnalysisResult,
  AIProvider,
  ComfortLevel,
  Difficulty,
  DsaStoreData,
  LeetCodeProblemLookup,
  Pattern,
  Question,
  SubPattern,
  SundayContest,
  Topic,
} from '../types/dsa';

const LOCAL_STORAGE_KEY = 'shelby_dsa_single_user_v3';
const SWR_DSA_CACHE_KEY = 'shelby_dsa_swr_cache_v1';

function readDsaCache(): DsaStoreData | null {
  try {
    const raw = localStorage.getItem(SWR_DSA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DsaStoreData;
    if (Array.isArray(parsed.topics) && Array.isArray(parsed.questions)) {
      return {
        leetcodeUsername: parsed.leetcodeUsername ?? '',
        topics: parsed.topics,
        patterns: parsed.patterns ?? [],
        subPatterns: parsed.subPatterns ?? [],
        questions: parsed.questions,
        contests: parsed.contests ?? [],
      };
    }
  } catch {
    // ignore corrupted cache
  }
  return null;
}

function writeDsaCache(snapshot: DsaStoreData) {
  try {
    localStorage.setItem(SWR_DSA_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

interface LeetCodeAllPair {
  stat?: {
    frontend_question_id?: number;
    question__title?: string;
    question__title_slug?: string;
  };
  difficulty?: {
    level?: number;
  };
}

let cachedLeetCodeAll: LeetCodeAllPair[] | null = null;

interface DsaContextValue {
  isLocalFallback: boolean;
  authChecked: boolean;
  session: Session | null;
  signOut: () => Promise<void>;
  isLoading: boolean;
  data: DsaStoreData;
  resetLocalData: () => void;
  updateLeetCodeUsername: (username: string) => Promise<void>;

  // 3-Level Hierarchy CRUD
  addTopic: (name: string) => Promise<Topic | null>;
  renameTopic: (id: string, name: string) => Promise<void>;
  deleteTopic: (id: string) => Promise<void>;

  addPattern: (topicId: string, name: string) => Promise<Pattern | null>;
  renamePattern: (id: string, name: string) => Promise<void>;
  deletePattern: (id: string) => Promise<void>;

  addSubPattern: (patternId: string, name: string) => Promise<SubPattern | null>;
  renameSubPattern: (id: string, name: string) => Promise<void>;
  deleteSubPattern: (id: string) => Promise<void>;

  // Questions (attachable at Topic, Pattern, or Sub-Pattern level)
  fetchLeetCodeProblem: (questionNo: number) => Promise<LeetCodeProblemLookup>;
  addQuestion: (input: {
    topic_id?: string | null;
    pattern_id?: string | null;
    sub_pattern_id?: string | null;
    leetcode_no: number;
    title: string;
    title_slug: string;
    difficulty: Difficulty;
    leetcode_url: string;
    notes?: string;
  }) => Promise<Question | null>;
  updateQuestionNotes: (id: string, notes: string) => Promise<void>;
  updateQuestionRevision: (id: string, comfort: ComfortLevel) => Promise<void>;
  scheduleQuestionCustomDate: (id: string, isoDate: string) => Promise<void>;
  toggleMastered: (id: string) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;

  // AI Import
  analyzeDsaSheet: (content: string, provider: AIProvider) => Promise<AIAnalysisResult>;
  confirmBulkImport: (
    analysis: AIAnalysisResult,
  ) => Promise<{ topicsAdded: number; questionsAdded: number }>;

  // Sunday Contest
  createContest: (questionIds: string[]) => Promise<SundayContest | null>;
  toggleContestQuestion: (contestId: string, questionId: string) => Promise<void>;
  completeContest: (contestId: string) => Promise<void>;
}

const DsaContext = createContext<DsaContextValue | null>(null);

function loadLocalData(): DsaStoreData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DsaStoreData;
      if (Array.isArray(parsed.topics) && Array.isArray(parsed.questions)) {
        return {
          leetcodeUsername: parsed.leetcodeUsername ?? '',
          topics: parsed.topics,
          patterns: parsed.patterns ?? [],
          subPatterns: parsed.subPatterns ?? [],
          questions: parsed.questions,
          contests: parsed.contests ?? [],
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const seed = createDemoSeed();
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

export function DsaProvider({ children }: { children: React.ReactNode }) {
  const isLocalFallback = !isSupabaseConfigured || !supabase;
  const initialCache = useMemo(
    () => (isLocalFallback ? loadLocalData() : readDsaCache()),
    [isLocalFallback],
  );
  const [authChecked, setAuthChecked] = useState<boolean>(isLocalFallback);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache);
  const [data, setData] = useState<DsaStoreData>(
    () =>
      initialCache ?? {
        leetcodeUsername: '',
        topics: [],
        patterns: [],
        subPatterns: [],
        questions: [],
        contests: [],
      },
  );

  const persistLocal = useCallback((updater: (prev: DsaStoreData) => DsaStoreData) => {
    setData((prev) => {
      const next = updater(prev);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const loadSupabaseData = useCallback(async (background = false) => {
    if (!supabase) return;
    if (!background) setIsLoading(true);
    try {
      const [settingsRes, topicsRes, patternsRes, subPatternsRes, questionsRes, contestsRes] =
        await Promise.all([
          supabase.from('settings').select('*').eq('id', 1).maybeSingle(),
          supabase.from('topics').select('*').order('created_at', { ascending: true }),
          supabase.from('patterns').select('*').order('created_at', { ascending: true }),
          supabase.from('sub_patterns').select('*').order('created_at', { ascending: true }),
          supabase.from('questions').select('*').order('created_at', { ascending: true }),
          supabase.from('sunday_contests').select('*').order('contest_date', { ascending: false }),
        ]);

      if (topicsRes.error) throw new Error(topicsRes.error.message);
      if (patternsRes.error) throw new Error(patternsRes.error.message);
      if (subPatternsRes.error) throw new Error(subPatternsRes.error.message);
      if (questionsRes.error) throw new Error(questionsRes.error.message);
      if (contestsRes.error) throw new Error(contestsRes.error.message);

      const fallbackUsername = localStorage.getItem('dsa_leetcode_username') ?? '';
      const freshData: DsaStoreData = {
        leetcodeUsername: settingsRes.error
          ? fallbackUsername
          : (settingsRes.data?.leetcode_username ?? fallbackUsername),
        topics: (topicsRes.data ?? []) as Topic[],
        patterns: (patternsRes.data ?? []) as Pattern[],
        subPatterns: (subPatternsRes.data ?? []) as SubPattern[],
        questions: (questionsRes.data ?? []) as Question[],
        contests: (contestsRes.data ?? []) as SundayContest[],
      };
      setData(freshData);
      writeDsaCache(freshData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load Supabase data';
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (isLocalFallback || !supabase) {
      setData(loadLocalData());
      setAuthChecked(true);
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!active) return;
      const currentSession = sessionData.session ?? null;
      setSession(currentSession);
      setAuthChecked(true);
      if (currentSession) {
        loadSupabaseData(Boolean(initialCache));
      } else {
        setIsLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!active) return;
      setSession(newSession);
      setAuthChecked(true);
      if (newSession) {
        loadSupabaseData(Boolean(readDsaCache()));
      } else {
        localStorage.removeItem(SWR_DSA_CACHE_KEY);
        setData({
          leetcodeUsername: '',
          topics: [],
          patterns: [],
          subPatterns: [],
          questions: [],
          contests: [],
        });
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [initialCache, isLocalFallback, loadSupabaseData]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    toast.info('Signed out');
  }, []);

  const resetLocalData = useCallback(() => {
    const fresh = createDemoSeed();
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
    setData(fresh);
    toast.success('LocalStorage dataset reset to defaults');
  }, []);

  const updateLeetCodeUsername = useCallback(
    async (username: string) => {
      const trimmed = username.trim().replace(/^@/, '');
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({ ...prev, leetcodeUsername: trimmed }));
        toast.success(trimmed ? `LeetCode profile set to @${trimmed}` : 'LeetCode username cleared');
        return;
      }

      localStorage.setItem('dsa_leetcode_username', trimmed);
      const { error } = await supabase
        .from('settings')
        .upsert({ id: 1, leetcode_username: trimmed || null, updated_at: new Date().toISOString() });
      if (error && !error.message.includes('schema cache')) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({ ...prev, leetcodeUsername: trimmed }));
      toast.success(trimmed ? `LeetCode profile set to @${trimmed}` : 'LeetCode username cleared');
    },
    [isLocalFallback, persistLocal],
  );

  // --- Topics (Level 1) ---
  const addTopic = useCallback(
    async (name: string): Promise<Topic | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      if (isLocalFallback || !supabase) {
        const item: Topic = {
          id: crypto.randomUUID(),
          name: trimmed,
          created_at: new Date().toISOString(),
        };
        persistLocal((prev) => ({ ...prev, topics: [...prev.topics, item] }));
        return item;
      }
      const { data: inserted, error } = await supabase
        .from('topics')
        .insert({ name: trimmed })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return null;
      }
      const topic = inserted as Topic;
      setData((prev) => ({ ...prev, topics: [...prev.topics, topic] }));
      return topic;
    },
    [isLocalFallback, persistLocal],
  );

  const renameTopic = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          topics: prev.topics.map((t) => (t.id === id ? { ...t, name: trimmed } : t)),
        }));
        return;
      }
      const { error } = await supabase.from('topics').update({ name: trimmed }).eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        topics: prev.topics.map((t) => (t.id === id ? { ...t, name: trimmed } : t)),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  const deleteTopic = useCallback(
    async (id: string) => {
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => {
          const patternIds = new Set(prev.patterns.filter((p) => p.topic_id === id).map((p) => p.id));
          const subIds = new Set(prev.subPatterns.filter((sp) => patternIds.has(sp.pattern_id)).map((sp) => sp.id));
          return {
            ...prev,
            topics: prev.topics.filter((t) => t.id !== id),
            patterns: prev.patterns.filter((p) => p.topic_id !== id),
            subPatterns: prev.subPatterns.filter((sp) => !patternIds.has(sp.pattern_id)),
            questions: prev.questions.filter(
              (q) => q.topic_id !== id && (!q.pattern_id || !patternIds.has(q.pattern_id)) && (!q.sub_pattern_id || !subIds.has(q.sub_pattern_id)),
            ),
          };
        });
        return;
      }
      const { error } = await supabase.from('topics').delete().eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => {
        const patternIds = new Set(prev.patterns.filter((p) => p.topic_id === id).map((p) => p.id));
        const subIds = new Set(prev.subPatterns.filter((sp) => patternIds.has(sp.pattern_id)).map((sp) => sp.id));
        return {
          ...prev,
          topics: prev.topics.filter((t) => t.id !== id),
          patterns: prev.patterns.filter((p) => p.topic_id !== id),
          subPatterns: prev.subPatterns.filter((sp) => !patternIds.has(sp.pattern_id)),
          questions: prev.questions.filter(
            (q) => q.topic_id !== id && (!q.pattern_id || !patternIds.has(q.pattern_id)) && (!q.sub_pattern_id || !subIds.has(q.sub_pattern_id)),
          ),
        };
      });
    },
    [isLocalFallback, persistLocal],
  );

  // --- Patterns (Level 2) ---
  const addPattern = useCallback(
    async (topicId: string, name: string): Promise<Pattern | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      if (isLocalFallback || !supabase) {
        const item: Pattern = {
          id: crypto.randomUUID(),
          topic_id: topicId,
          name: trimmed,
          created_at: new Date().toISOString(),
        };
        persistLocal((prev) => ({ ...prev, patterns: [...prev.patterns, item] }));
        return item;
      }
      const { data: inserted, error } = await supabase
        .from('patterns')
        .insert({ topic_id: topicId, name: trimmed })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return null;
      }
      const pattern = inserted as Pattern;
      setData((prev) => ({ ...prev, patterns: [...prev.patterns, pattern] }));
      return pattern;
    },
    [isLocalFallback, persistLocal],
  );

  const renamePattern = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          patterns: prev.patterns.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
        }));
        return;
      }
      const { error } = await supabase.from('patterns').update({ name: trimmed }).eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        patterns: prev.patterns.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  const deletePattern = useCallback(
    async (id: string) => {
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => {
          const subIds = new Set(prev.subPatterns.filter((sp) => sp.pattern_id === id).map((sp) => sp.id));
          return {
            ...prev,
            patterns: prev.patterns.filter((p) => p.id !== id),
            subPatterns: prev.subPatterns.filter((sp) => sp.pattern_id !== id),
            questions: prev.questions.filter(
              (q) => q.pattern_id !== id && (!q.sub_pattern_id || !subIds.has(q.sub_pattern_id)),
            ),
          };
        });
        return;
      }
      const { error } = await supabase.from('patterns').delete().eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => {
        const subIds = new Set(prev.subPatterns.filter((sp) => sp.pattern_id === id).map((sp) => sp.id));
        return {
          ...prev,
          patterns: prev.patterns.filter((p) => p.id !== id),
          subPatterns: prev.subPatterns.filter((sp) => sp.pattern_id !== id),
          questions: prev.questions.filter(
            (q) => q.pattern_id !== id && (!q.sub_pattern_id || !subIds.has(q.sub_pattern_id)),
          ),
        };
      });
    },
    [isLocalFallback, persistLocal],
  );

  // --- SubPatterns (Level 3) ---
  const addSubPattern = useCallback(
    async (patternId: string, name: string): Promise<SubPattern | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      if (isLocalFallback || !supabase) {
        const item: SubPattern = {
          id: crypto.randomUUID(),
          pattern_id: patternId,
          name: trimmed,
          created_at: new Date().toISOString(),
        };
        persistLocal((prev) => ({ ...prev, subPatterns: [...prev.subPatterns, item] }));
        return item;
      }
      const { data: inserted, error } = await supabase
        .from('sub_patterns')
        .insert({ pattern_id: patternId, name: trimmed })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return null;
      }
      const sp = inserted as SubPattern;
      setData((prev) => ({ ...prev, subPatterns: [...prev.subPatterns, sp] }));
      return sp;
    },
    [isLocalFallback, persistLocal],
  );

  const renameSubPattern = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          subPatterns: prev.subPatterns.map((sp) => (sp.id === id ? { ...sp, name: trimmed } : sp)),
        }));
        return;
      }
      const { error } = await supabase.from('sub_patterns').update({ name: trimmed }).eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        subPatterns: prev.subPatterns.map((sp) => (sp.id === id ? { ...sp, name: trimmed } : sp)),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  const deleteSubPattern = useCallback(
    async (id: string) => {
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          subPatterns: prev.subPatterns.filter((sp) => sp.id !== id),
          questions: prev.questions.filter((q) => q.sub_pattern_id !== id),
        }));
        return;
      }
      const { error } = await supabase.from('sub_patterns').delete().eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        subPatterns: prev.subPatterns.filter((sp) => sp.id !== id),
        questions: prev.questions.filter((q) => q.sub_pattern_id !== id),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  // --- Questions ---
  const fetchLeetCodeProblem = useCallback(
    async (questionNo: number): Promise<LeetCodeProblemLookup> => {
      if (import.meta.env.DEV) {
        // 1. Try Vite proxy -> LeetCode GraphQL
        try {
          const query = `
            query problemsetQuestionList($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
              problemsetQuestionList: questionList(
                categorySlug: $categorySlug
                limit: $limit
                skip: $skip
                filters: $filters
              ) {
                questions: data {
                  frontendQuestionId: questionFrontendId
                  title
                  titleSlug
                  difficulty
                }
              }
            }
          `;
          const gqlRes = await fetch('/api/leetcode-graphql', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query,
              variables: {
                categorySlug: '',
                skip: 0,
                limit: 20,
                filters: { searchKeywords: String(questionNo) },
              },
            }),
          });
          if (gqlRes.ok) {
            const payload = await gqlRes.json();
            const list: Array<{
              frontendQuestionId: string;
              title: string;
              titleSlug: string;
              difficulty: Difficulty;
            }> = payload?.data?.problemsetQuestionList?.questions ?? [];
            const match = list.find(
              (item) => String(item.frontendQuestionId) === String(questionNo),
            );
            if (match) {
              return {
                leetcode_no: Number(questionNo),
                title: match.title,
                title_slug: match.titleSlug,
                difficulty: match.difficulty,
                leetcode_url: `https://leetcode.com/problems/${match.titleSlug}/`,
              };
            }
          }
        } catch {
          // Fall through to /api/leetcode-all
        }

        // 2. Fallback to Vite proxy -> /api/problems/all/ (cached in memory)
        try {
          if (!cachedLeetCodeAll) {
            const allRes = await fetch('/api/leetcode-all');
            if (allRes.ok) {
              const allData = await allRes.json();
              cachedLeetCodeAll = (allData?.stat_status_pairs ?? []) as LeetCodeAllPair[];
            }
          }
          if (cachedLeetCodeAll) {
            const hit = cachedLeetCodeAll.find(
              (item) => item.stat?.frontend_question_id === Number(questionNo),
            );
            if (hit?.stat?.question__title && hit.stat.question__title_slug) {
              const lvl = hit.difficulty?.level;
              const difficulty: Difficulty =
                lvl === 1 ? 'Easy' : lvl === 3 ? 'Hard' : 'Medium';
              return {
                leetcode_no: Number(questionNo),
                title: hit.stat.question__title,
                title_slug: hit.stat.question__title_slug,
                difficulty,
                leetcode_url: `https://leetcode.com/problems/${hit.stat.question__title_slug}/`,
              };
            }
          }
        } catch {
          // Fall through to offline dictionary / error
        }
      }

      if (!import.meta.env.DEV) {
        // Production: call Vercel Serverless Function /api/leetcode?no=...
        try {
          const apiRes = await fetch(`/api/leetcode?no=${encodeURIComponent(String(questionNo))}`);
          if (apiRes.ok) {
            return (await apiRes.json()) as LeetCodeProblemLookup;
          }
        } catch {
          // Fall through to Supabase Edge Function / offline dictionary
        }
      }

      if (isLocalFallback || !supabase) {
        const found = lookupDemoProblem(questionNo);
        if (!found) {
          throw new Error(`Problem #${questionNo} could not be fetched. Enter details manually.`);
        }
        return found;
      }

      const { data: fnData, error } = await supabase.functions.invoke('fetch-leetcode-problem', {
        body: { questionNo },
      });
      if (error) throw new Error(error.message || 'Edge Function error');
      if (fnData?.error) throw new Error(fnData.error);
      return fnData as LeetCodeProblemLookup;
    },
    [isLocalFallback],
  );

  const addQuestion = useCallback(
    async (input: {
      topic_id?: string | null;
      pattern_id?: string | null;
      sub_pattern_id?: string | null;
      leetcode_no: number;
      title: string;
      title_slug: string;
      difficulty: Difficulty;
      leetcode_url: string;
      notes?: string;
    }): Promise<Question | null> => {
      const nextRev = addDaysISO(1);
      const topicId = input.topic_id ?? null;
      const patternId = input.pattern_id ?? null;
      const subPatternId = input.sub_pattern_id ?? null;

      if (isLocalFallback || !supabase) {
        const q: Question = {
          id: crypto.randomUUID(),
          topic_id: topicId,
          pattern_id: patternId,
          sub_pattern_id: subPatternId,
          leetcode_no: input.leetcode_no,
          title: input.title,
          title_slug: input.title_slug,
          difficulty: input.difficulty,
          leetcode_url: input.leetcode_url,
          comfort_level: 'medium',
          next_revision_date: nextRev,
          revision_count: 0,
          notes: input.notes ?? '',
          created_at: new Date().toISOString(),
        };
        persistLocal((prev) => ({ ...prev, questions: [...prev.questions, q] }));
        return q;
      }

      const { data: inserted, error } = await supabase
        .from('questions')
        .insert({
          topic_id: topicId,
          pattern_id: patternId,
          sub_pattern_id: subPatternId,
          leetcode_no: input.leetcode_no,
          title: input.title,
          title_slug: input.title_slug,
          difficulty: input.difficulty,
          comfort_level: 'medium',
          next_revision_date: nextRev,
          revision_count: 0,
          notes: input.notes ?? '',
        })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return null;
      }
      const q = inserted as Question;
      setData((prev) => ({ ...prev, questions: [...prev.questions, q] }));
      return q;
    },
    [isLocalFallback, persistLocal],
  );

  const updateQuestionNotes = useCallback(
    async (id: string, notes: string) => {
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          questions: prev.questions.map((q) => (q.id === id ? { ...q, notes } : q)),
        }));
        return;
      }
      const { error } = await supabase.from('questions').update({ notes }).eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        questions: prev.questions.map((q) => (q.id === id ? { ...q, notes } : q)),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  const updateQuestionRevision = useCallback(
    async (id: string, comfort: ComfortLevel) => {
      let nextDate: string | null = null;
      if (comfort === 'hard') nextDate = addDaysISO(1);
      else if (comfort === 'medium') nextDate = addDaysISO(2);
      else if (comfort === 'easy') nextDate = addDaysISO(7);
      else if (comfort === 'mastered') nextDate = null;

      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          questions: prev.questions.map((q) =>
            q.id === id
              ? {
                  ...q,
                  comfort_level: comfort,
                  next_revision_date: nextDate,
                  revision_count: q.revision_count + 1,
                }
              : q,
          ),
        }));
        return;
      }

      const target = data.questions.find((q) => q.id === id);
      const nextCount = (target?.revision_count ?? 0) + 1;
      const { error } = await supabase
        .from('questions')
        .update({
          comfort_level: comfort,
          next_revision_date: nextDate,
          revision_count: nextCount,
        })
        .eq('id', id);

      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id
            ? { ...q, comfort_level: comfort, next_revision_date: nextDate, revision_count: nextCount }
            : q,
        ),
      }));
    },
    [data.questions, isLocalFallback, persistLocal],
  );

  const scheduleQuestionCustomDate = useCallback(
    async (id: string, isoDate: string) => {
      if (!isoDate) return;
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          questions: prev.questions.map((q) =>
            q.id === id
              ? {
                  ...q,
                  comfort_level: q.comfort_level === 'mastered' ? 'medium' : q.comfort_level,
                  next_revision_date: isoDate,
                  revision_count: q.revision_count + 1,
                }
              : q,
          ),
        }));
        return;
      }

      const target = data.questions.find((q) => q.id === id);
      const nextCount = (target?.revision_count ?? 0) + 1;
      const nextComfort: ComfortLevel =
        target?.comfort_level === 'mastered' ? 'medium' : (target?.comfort_level ?? 'medium');

      const { error } = await supabase
        .from('questions')
        .update({
          comfort_level: nextComfort,
          next_revision_date: isoDate,
          revision_count: nextCount,
        })
        .eq('id', id);

      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id
            ? {
                ...q,
                comfort_level: nextComfort,
                next_revision_date: isoDate,
                revision_count: nextCount,
              }
            : q,
        ),
      }));
    },
    [data.questions, isLocalFallback, persistLocal],
  );

  const toggleMastered = useCallback(
    async (id: string) => {
      const target = data.questions.find((q) => q.id === id);
      if (!target) return;
      const isCurrentlyMastered = target.comfort_level === 'mastered';
      const nextComfort: ComfortLevel = isCurrentlyMastered ? 'medium' : 'mastered';
      const nextDate: string | null = isCurrentlyMastered ? addDaysISO(2) : null;

      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          questions: prev.questions.map((q) =>
            q.id === id
              ? { ...q, comfort_level: nextComfort, next_revision_date: nextDate }
              : q,
          ),
        }));
        return;
      }

      const { error } = await supabase
        .from('questions')
        .update({ comfort_level: nextComfort, next_revision_date: nextDate })
        .eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        questions: prev.questions.map((q) =>
          q.id === id
            ? { ...q, comfort_level: nextComfort, next_revision_date: nextDate }
            : q,
        ),
      }));
    },
    [data.questions, isLocalFallback, persistLocal],
  );

  const deleteQuestion = useCallback(
    async (id: string) => {
      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          questions: prev.questions.filter((q) => q.id !== id),
        }));
        return;
      }
      const { error } = await supabase.from('questions').delete().eq('id', id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        questions: prev.questions.filter((q) => q.id !== id),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  // --- AI Sheet Import (3-Level) ---
  const analyzeDsaSheet = useCallback(
    async (content: string, provider: AIProvider): Promise<AIAnalysisResult> => {
      if (isLocalFallback || !supabase) {
        await new Promise((r) => setTimeout(r, 800));
        return analyzeSheetLocally(content);
      }

      const { data: fnData, error } = await supabase.functions.invoke('analyze-dsa-sheet', {
        body: { content, provider },
      });
      if (error) throw new Error(error.message || 'AI analysis failed');
      if (fnData?.error) throw new Error(fnData.error);
      return fnData as AIAnalysisResult;
    },
    [isLocalFallback],
  );

  const confirmBulkImport = useCallback(
    async (analysis: AIAnalysisResult): Promise<{ topicsAdded: number; questionsAdded: number }> => {
      let topicsAdded = 0;
      let questionsAdded = 0;

      const currentTopics = [...data.topics];
      const currentPatterns = [...data.patterns];
      const currentSubPatterns = [...data.subPatterns];
      const existingQuestionKeys = new Set(
        data.questions.map((q) => `${q.sub_pattern_id}::${q.leetcode_no}::${q.title_slug}`),
      );

      const newTopics: Topic[] = [];
      const newPatterns: Pattern[] = [];
      const newSubPatterns: SubPattern[] = [];
      const newQuestions: Question[] = [];

      for (const tNode of analysis.topics) {
        if (tNode.selected === false) continue;
        const tName = tNode.name.trim();
        if (!tName) continue;

        let topic = currentTopics.find((t) => t.name.toLowerCase() === tName.toLowerCase());
        if (!topic) {
          if (isLocalFallback || !supabase) {
            topic = { id: crypto.randomUUID(), name: tName, created_at: new Date().toISOString() };
          } else {
            const { data: ins, error } = await supabase
              .from('topics')
              .insert({ name: tName })
              .select()
              .single();
            if (error) throw new Error(error.message);
            topic = ins as Topic;
          }
          currentTopics.push(topic);
          newTopics.push(topic);
          topicsAdded++;
        }

        for (const pNode of tNode.patterns) {
          if (pNode.selected === false) continue;
          const pName = pNode.name.trim();
          if (!pName) continue;

          let pattern = currentPatterns.find(
            (p) => p.topic_id === topic!.id && p.name.toLowerCase() === pName.toLowerCase(),
          );
          if (!pattern) {
            if (isLocalFallback || !supabase) {
              pattern = {
                id: crypto.randomUUID(),
                topic_id: topic.id,
                name: pName,
                created_at: new Date().toISOString(),
              };
            } else {
              const { data: ins, error } = await supabase
                .from('patterns')
                .insert({ topic_id: topic.id, name: pName })
                .select()
                .single();
              if (error) throw new Error(error.message);
              pattern = ins as Pattern;
            }
            currentPatterns.push(pattern);
            newPatterns.push(pattern);
          }

          for (const spNode of pNode.sub_patterns) {
            if (spNode.selected === false) continue;
            const spName = spNode.name.trim();
            if (!spName) continue;

            let subPattern = currentSubPatterns.find(
              (sp) => sp.pattern_id === pattern!.id && sp.name.toLowerCase() === spName.toLowerCase(),
            );
            if (!subPattern) {
              if (isLocalFallback || !supabase) {
                subPattern = {
                  id: crypto.randomUUID(),
                  pattern_id: pattern.id,
                  name: spName,
                  created_at: new Date().toISOString(),
                };
              } else {
                const { data: ins, error } = await supabase
                  .from('sub_patterns')
                  .insert({ pattern_id: pattern.id, name: spName })
                  .select()
                  .single();
                if (error) throw new Error(error.message);
                subPattern = ins as SubPattern;
              }
              currentSubPatterns.push(subPattern);
              newSubPatterns.push(subPattern);
            }

            const toInsert = spNode.questions.filter((q) => {
              if (q.selected === false) return false;
              const key = `${subPattern!.id}::${q.leetcode_no}::${q.title_slug}`;
              if (existingQuestionKeys.has(key)) return false;
              existingQuestionKeys.add(key);
              return true;
            });

            if (toInsert.length > 0) {
              const tomorrow = addDaysISO(1);
              if (isLocalFallback || !supabase) {
                for (const q of toInsert) {
                  newQuestions.push({
                    id: crypto.randomUUID(),
                    topic_id: topic.id,
                    pattern_id: pattern.id,
                    sub_pattern_id: subPattern.id,
                    leetcode_no: q.leetcode_no,
                    title: q.title,
                    title_slug: q.title_slug,
                    difficulty: q.difficulty,
                    leetcode_url: `https://leetcode.com/problems/${q.title_slug}/`,
                    comfort_level: 'medium',
                    next_revision_date: tomorrow,
                    revision_count: 0,
                    notes: '',
                    created_at: new Date().toISOString(),
                  });
                  questionsAdded++;
                }
              } else {
                const rows = toInsert.map((q) => ({
                  topic_id: topic!.id,
                  pattern_id: pattern!.id,
                  sub_pattern_id: subPattern!.id,
                  leetcode_no: q.leetcode_no,
                  title: q.title,
                  title_slug: q.title_slug,
                  difficulty: q.difficulty,
                  comfort_level: 'medium',
                  next_revision_date: tomorrow,
                  revision_count: 0,
                  notes: '',
                }));
                const { data: insertedQs, error } = await supabase.from('questions').insert(rows).select();
                if (error) throw new Error(error.message);
                const typed = (insertedQs ?? []) as Question[];
                newQuestions.push(...typed);
                questionsAdded += typed.length;
              }
            }
          }
        }
      }

      if (isLocalFallback || !supabase) {
        persistLocal((prev) => ({
          ...prev,
          topics: [...prev.topics, ...newTopics],
          patterns: [...prev.patterns, ...newPatterns],
          subPatterns: [...prev.subPatterns, ...newSubPatterns],
          questions: [...prev.questions, ...newQuestions],
        }));
      } else {
        setData((prev) => ({
          ...prev,
          topics: [...prev.topics, ...newTopics],
          patterns: [...prev.patterns, ...newPatterns],
          subPatterns: [...prev.subPatterns, ...newSubPatterns],
          questions: [...prev.questions, ...newQuestions],
        }));
      }

      return { topicsAdded, questionsAdded };
    },
    [data.patterns, data.questions, data.subPatterns, data.topics, isLocalFallback, persistLocal],
  );

  // --- Sunday Contest ---
  const createContest = useCallback(
    async (questionIds: string[]): Promise<SundayContest | null> => {
      const today = getTodayISO();
      if (isLocalFallback || !supabase) {
        const contest: SundayContest = {
          id: crypto.randomUUID(),
          contest_date: today,
          question_ids: questionIds,
          completed_ids: [],
          status: 'active',
          created_at: new Date().toISOString(),
        };
        persistLocal((prev) => ({ ...prev, contests: [contest, ...prev.contests] }));
        return contest;
      }

      const { data: inserted, error } = await supabase
        .from('sunday_contests')
        .insert({
          contest_date: today,
          question_ids: questionIds,
          completed_ids: [],
          status: 'active',
        })
        .select()
        .single();
      if (error) {
        if (error.message.includes('schema cache')) {
          const localContest: SundayContest = {
            id: `local-${crypto.randomUUID()}`,
            contest_date: today,
            question_ids: questionIds,
            completed_ids: [],
            status: 'active',
            created_at: new Date().toISOString(),
          };
          setData((prev) => ({ ...prev, contests: [localContest, ...prev.contests] }));
          return localContest;
        }
        toast.error(error.message);
        return null;
      }
      const contest = inserted as SundayContest;
      setData((prev) => ({ ...prev, contests: [contest, ...prev.contests] }));
      return contest;
    },
    [isLocalFallback, persistLocal],
  );

  const toggleContestQuestion = useCallback(
    async (contestId: string, questionId: string) => {
      const target = data.contests.find((c) => c.id === contestId);
      if (!target) return;

      const exists = target.completed_ids.includes(questionId);
      const nextCompleted = exists
        ? target.completed_ids.filter((id) => id !== questionId)
        : [...target.completed_ids, questionId];

      if (isLocalFallback || !supabase || contestId.startsWith('local-')) {
        setData((prev) => ({
          ...prev,
          contests: prev.contests.map((c) => (c.id === contestId ? { ...c, completed_ids: nextCompleted } : c)),
        }));
        if (isLocalFallback) {
          persistLocal((prev) => ({
            ...prev,
            contests: prev.contests.map((c) => (c.id === contestId ? { ...c, completed_ids: nextCompleted } : c)),
          }));
        }
        return;
      }

      const { error } = await supabase
        .from('sunday_contests')
        .update({ completed_ids: nextCompleted })
        .eq('id', contestId);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        contests: prev.contests.map((c) => (c.id === contestId ? { ...c, completed_ids: nextCompleted } : c)),
      }));
    },
    [data.contests, isLocalFallback, persistLocal],
  );

  const completeContest = useCallback(
    async (contestId: string) => {
      if (isLocalFallback || !supabase || contestId.startsWith('local-')) {
        setData((prev) => ({
          ...prev,
          contests: prev.contests.map((c) => (c.id === contestId ? { ...c, status: 'completed' } : c)),
        }));
        if (isLocalFallback) {
          persistLocal((prev) => ({
            ...prev,
            contests: prev.contests.map((c) => (c.id === contestId ? { ...c, status: 'completed' } : c)),
          }));
        }
        return;
      }
      const { error } = await supabase
        .from('sunday_contests')
        .update({ status: 'completed' })
        .eq('id', contestId);
      if (error) {
        toast.error(error.message);
        return;
      }
      setData((prev) => ({
        ...prev,
        contests: prev.contests.map((c) => (c.id === contestId ? { ...c, status: 'completed' } : c)),
      }));
    },
    [isLocalFallback, persistLocal],
  );

  const value = useMemo<DsaContextValue>(
    () => ({
      isLocalFallback,
      authChecked,
      session,
      signOut,
      isLoading,
      data,
      resetLocalData,
      updateLeetCodeUsername,
      addTopic,
      renameTopic,
      deleteTopic,
      addPattern,
      renamePattern,
      deletePattern,
      addSubPattern,
      renameSubPattern,
      deleteSubPattern,
      fetchLeetCodeProblem,
      addQuestion,
      updateQuestionNotes,
      updateQuestionRevision,
      scheduleQuestionCustomDate,
      toggleMastered,
      deleteQuestion,
      analyzeDsaSheet,
      confirmBulkImport,
      createContest,
      toggleContestQuestion,
      completeContest,
    }),
    [
      isLocalFallback,
      authChecked,
      session,
      signOut,
      isLoading,
      data,
      resetLocalData,
      updateLeetCodeUsername,
      addTopic,
      renameTopic,
      deleteTopic,
      addPattern,
      renamePattern,
      deletePattern,
      addSubPattern,
      renameSubPattern,
      deleteSubPattern,
      fetchLeetCodeProblem,
      addQuestion,
      updateQuestionNotes,
      updateQuestionRevision,
      scheduleQuestionCustomDate,
      toggleMastered,
      deleteQuestion,
      analyzeDsaSheet,
      confirmBulkImport,
      createContest,
      toggleContestQuestion,
      completeContest,
    ],
  );

  return <DsaContext.Provider value={value}>{children}</DsaContext.Provider>;
}

export function useDsa() {
  const ctx = useContext(DsaContext);
  if (!ctx) throw new Error('useDsa must be used inside DsaProvider');
  return ctx;
}
