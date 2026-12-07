import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Flame,
  FolderTree,
  Hash,
  Layers,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDsa } from '../context/DsaContext';
import { useLocalClock } from '../utils/dateUtils';
import {
  getQuestionPath,
  getQuestionsForPattern,
  getQuestionsForSubPattern,
  getQuestionsForTopic,
} from '../lib/hierarchy';
import type { Difficulty, SelectedNode } from '../types/dsa';
import { QuestionCard } from './QuestionCard';

interface TrackerTabProps {
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  selectedNode: SelectedNode | null;
  setSelectedNode: (node: SelectedNode | null) => void;
  onSwitchToImport: () => void;
}

export function TrackerTab({
  mobileSidebarOpen,
  setMobileSidebarOpen,
  selectedNode,
  setSelectedNode,
  onSwitchToImport,
}: TrackerTabProps) {
  const {
    data,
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
    deleteQuestion,
  } = useDsa();
  const { todayStr } = useLocalClock();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [expandedPatterns, setExpandedPatterns] = useState<Record<string, boolean>>({});

  // Inline creation & rename state
  const [addingTopic, setAddingTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [addingPatternFor, setAddingPatternFor] = useState<string | null>(null);
  const [newPatternName, setNewPatternName] = useState('');
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState('');
  const [editingNode, setEditingNode] = useState<{
    kind: 'topic' | 'pattern' | 'sub';
    id: string;
    value: string;
  } | null>(null);

  // Workspace filters & Add by LeetCode #
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | Difficulty>('All');
  const [leetcodeInput, setLeetcodeInput] = useState('');
  const [fetchingProblem, setFetchingProblem] = useState(false);

  // Inline manual fallback when Edge Function / lookup fails
  const [manualFallback, setManualFallback] = useState<{
    open: boolean;
    leetcodeNo: number;
    title: string;
    difficulty: Difficulty;
    errorHint?: string;
  }>({ open: false, leetcodeNo: 0, title: '', difficulty: 'Medium' });

  // Auto-select first available node on initial load
  useEffect(() => {
    if (!selectedNode) {
      if (data.subPatterns.length > 0) {
        const firstSub = data.subPatterns[0];
        const parentPat = data.patterns.find((p) => p.id === firstSub.pattern_id);
        setSelectedNode({ kind: 'sub', id: firstSub.id });
        if (parentPat) {
          setExpandedPatterns((prev) => ({ ...prev, [parentPat.id]: true }));
          if (parentPat.topic_id) {
            setExpandedTopics((prev) => ({ ...prev, [parentPat.topic_id!]: true }));
          }
        }
      } else if (data.patterns.length > 0) {
        const firstPat = data.patterns[0];
        setSelectedNode({ kind: 'pattern', id: firstPat.id });
        setExpandedPatterns((prev) => ({ ...prev, [firstPat.id]: true }));
        if (firstPat.topic_id) {
          setExpandedTopics((prev) => ({ ...prev, [firstPat.topic_id!]: true }));
        }
      } else if (data.topics.length > 0) {
        const firstTop = data.topics[0];
        setSelectedNode({ kind: 'topic', id: firstTop.id });
        setExpandedTopics((prev) => ({ ...prev, [firstTop.id]: true }));
      }
    }
  }, [data.patterns, data.subPatterns, data.topics, selectedNode, setSelectedNode]);

  // KPIs
  const kpis = useMemo(() => {
    const total = data.questions.length;
    const mastered = data.questions.filter((q) => q.comfort_level === 'mastered').length;
    const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;
    const dueToday = data.questions.filter(
      (q) =>
        q.comfort_level !== 'mastered' &&
        q.next_revision_date &&
        q.next_revision_date <= todayStr,
    ).length;
    const totalRevisions = data.questions.reduce((acc, q) => acc + q.revision_count, 0);
    const streak = totalRevisions > 0 ? Math.min(30, Math.max(1, Math.floor(totalRevisions / 2))) : 0;
    return { total, mastered, masteredPct, dueToday, streak };
  }, [data.questions, todayStr]);

  // Resolve current selection breadcrumb & parent IDs for saving questions at ANY level
  const selectionInfo = useMemo(() => {
    if (!selectedNode) return null;

    if (selectedNode.kind === 'topic') {
      const topic = data.topics.find((t) => t.id === selectedNode.id);
      if (!topic) return null;
      return {
        kind: 'topic' as const,
        levelBadge: 'Topic',
        breadcrumbs: [topic.name],
        topicId: topic.id,
        patternId: null,
        subPatternId: null,
        questions: getQuestionsForTopic(data, topic.id),
      };
    }

    if (selectedNode.kind === 'pattern') {
      const pattern = data.patterns.find((p) => p.id === selectedNode.id);
      if (!pattern) return null;
      const topic = pattern.topic_id
        ? data.topics.find((t) => t.id === pattern.topic_id)
        : undefined;
      return {
        kind: 'pattern' as const,
        levelBadge: 'Pattern',
        breadcrumbs: [topic?.name, pattern.name].filter(Boolean) as string[],
        topicId: topic?.id ?? null,
        patternId: pattern.id,
        subPatternId: null,
        questions: getQuestionsForPattern(data, pattern.id),
      };
    }

    const sub = data.subPatterns.find((sp) => sp.id === selectedNode.id);
    if (!sub) return null;
    const pattern = data.patterns.find((p) => p.id === sub.pattern_id);
    const topic = pattern?.topic_id
      ? data.topics.find((t) => t.id === pattern.topic_id)
      : undefined;
    return {
      kind: 'sub' as const,
      levelBadge: 'Sub-Pattern',
      breadcrumbs: [topic?.name, pattern?.name, sub.name].filter(Boolean) as string[],
      topicId: topic?.id ?? null,
      patternId: pattern?.id ?? null,
      subPatternId: sub.id,
      questions: getQuestionsForSubPattern(data, sub.id),
    };
  }, [data, selectedNode]);

  const filteredQuestions = useMemo(() => {
    if (!selectionInfo) return [];
    const qLower = searchQuery.trim().toLowerCase();
    return selectionInfo.questions.filter((q) => {
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
      if (
        qLower &&
        !q.title.toLowerCase().includes(qLower) &&
        !String(q.leetcode_no).includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [difficultyFilter, searchQuery, selectionInfo]);

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await addTopic(newTopicName);
    if (created) {
      setExpandedTopics((prev) => ({ ...prev, [created.id]: true }));
      setSelectedNode({ kind: 'topic', id: created.id });
      setNewTopicName('');
      setAddingTopic(false);
      toast.success(`Topic "${created.name}" added`);
    }
  };

  const handleAddPattern = async (e: React.FormEvent, topicId: string) => {
    e.preventDefault();
    const created = await addPattern(topicId, newPatternName);
    if (created) {
      setExpandedTopics((prev) => ({ ...prev, [topicId]: true }));
      setExpandedPatterns((prev) => ({ ...prev, [created.id]: true }));
      setSelectedNode({ kind: 'pattern', id: created.id });
      setNewPatternName('');
      setAddingPatternFor(null);
      toast.success(`Pattern "${created.name}" added`);
    }
  };

  const handleAddSubPattern = async (e: React.FormEvent, patternId: string) => {
    e.preventDefault();
    const created = await addSubPattern(patternId, newSubName);
    if (created) {
      setExpandedPatterns((prev) => ({ ...prev, [patternId]: true }));
      setSelectedNode({ kind: 'sub', id: created.id });
      setNewSubName('');
      setAddingSubFor(null);
      toast.success(`Sub-Pattern "${created.name}" added`);
    }
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNode || !editingNode.value.trim()) return;
    if (editingNode.kind === 'topic') await renameTopic(editingNode.id, editingNode.value);
    else if (editingNode.kind === 'pattern') await renamePattern(editingNode.id, editingNode.value);
    else await renameSubPattern(editingNode.id, editingNode.value);
    setEditingNode(null);
    toast.success('Renamed');
  };

  const handleFetchAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectionInfo) {
      toast.error('Select a Topic, Pattern, or Sub-Pattern first');
      return;
    }
    const num = Number(leetcodeInput.trim());
    if (!Number.isInteger(num) || num <= 0) {
      toast.error('Enter a valid positive LeetCode problem number');
      return;
    }

    setFetchingProblem(true);
    try {
      const problem = await fetchLeetCodeProblem(num);
      const added = await addQuestion({
        topic_id: selectionInfo.topicId,
        pattern_id: selectionInfo.patternId,
        sub_pattern_id: selectionInfo.subPatternId,
        ...problem,
      });
      if (added) {
        setLeetcodeInput('');
        setManualFallback({ open: false, leetcodeNo: 0, title: '', difficulty: 'Medium' });
        toast.success(`Added #${problem.leetcode_no} ${problem.title}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not fetch problem';
      setManualFallback({
        open: true,
        leetcodeNo: num,
        title: '',
        difficulty: 'Medium',
        errorHint: message,
      });
    } finally {
      setFetchingProblem(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectionInfo || !manualFallback.title.trim()) return;
    const slug = manualFallback.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
    const finalSlug = slug || `problem-${manualFallback.leetcodeNo}`;
    const added = await addQuestion({
      topic_id: selectionInfo.topicId,
      pattern_id: selectionInfo.patternId,
      sub_pattern_id: selectionInfo.subPatternId,
      leetcode_no: manualFallback.leetcodeNo || 0,
      title: manualFallback.title.trim(),
      title_slug: finalSlug,
      difficulty: manualFallback.difficulty,
      leetcode_url: `https://leetcode.com/problems/${finalSlug}/`,
    });
    if (added) {
      setManualFallback({ open: false, leetcodeNo: 0, title: '', difficulty: 'Medium' });
      setLeetcodeInput('');
      toast.success('Added question');
    }
  };

  const renderTree = () => (
    <div className="flex flex-col h-full">
      <div className="px-3 py-3 border-b border-zinc-800 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <FolderTree className="h-3.5 w-3.5 text-indigo-400" />
          Curriculum
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAddingTopic((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 transition cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Topic
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            title="Collapse sidebar"
            className="hidden lg:inline-flex p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {addingTopic && (
        <form onSubmit={handleAddTopic} className="p-2.5 border-b border-zinc-800 flex gap-1.5">
          <input
            autoFocus
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            placeholder="Topic name..."
            className="flex-1 min-w-0 rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-xs cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {data.topics.length === 0 && (
          <div className="text-center py-8 px-3">
            <p className="text-xs text-zinc-500 mb-2">No topics yet</p>
            <button
              type="button"
              onClick={() => setAddingTopic(true)}
              className="text-xs text-indigo-400 hover:underline cursor-pointer"
            >
              + Create first topic
            </button>
          </div>
        )}

        {data.topics.map((topic) => {
          const topicPatterns = data.patterns.filter((p) => p.topic_id === topic.id);
          const topicQuestions = getQuestionsForTopic(data, topic.id);
          const topicMastered = topicQuestions.filter((q) => q.comfort_level === 'mastered').length;
          const pct = topicQuestions.length > 0 ? Math.round((topicMastered / topicQuestions.length) * 100) : 0;
          const isExpanded = expandedTopics[topic.id] ?? true;
          const isTopicSelected = selectedNode?.kind === 'topic' && selectedNode.id === topic.id;

          return (
            <div key={topic.id} className="rounded-lg">
              <div
                className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg transition ${
                  isTopicSelected
                    ? 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-200'
                    : 'hover:bg-zinc-900/80 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setExpandedTopics((prev) => ({ ...prev, [topic.id]: !isExpanded }))}
                    className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {editingNode?.kind === 'topic' && editingNode.id === topic.id ? (
                    <form onSubmit={handleSaveRename} className="flex-1">
                      <input
                        autoFocus
                        value={editingNode.value}
                        onChange={(e) => setEditingNode({ ...editingNode, value: e.target.value })}
                        onBlur={() => setEditingNode(null)}
                        className="w-full bg-zinc-950 border border-indigo-500 rounded px-1.5 py-0.5 text-xs text-zinc-100"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNode({ kind: 'topic', id: topic.id });
                        setExpandedTopics((prev) => ({ ...prev, [topic.id]: true }));
                        setMobileSidebarOpen(false);
                      }}
                      className="text-xs font-semibold text-zinc-200 truncate text-left flex-1 cursor-pointer"
                    >
                      {topic.name}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-mono text-zinc-500 px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                    {topicQuestions.length}
                  </span>
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Rename topic"
                      onClick={() => setEditingNode({ kind: 'topic', id: topic.id, value: topic.name })}
                      className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete topic"
                      onClick={() => deleteTopic(topic.id)}
                      className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Mini progress bar per Topic */}
              <div className="mx-2 mb-1.5 h-1 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full bg-emerald-500/80 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {isExpanded && (
                <div className="pl-3 space-y-1">
                  {topicPatterns.map((pattern) => {
                    const subs = data.subPatterns.filter((sp) => sp.pattern_id === pattern.id);
                    const patQuestions = getQuestionsForPattern(data, pattern.id);
                    const pExpanded = expandedPatterns[pattern.id] ?? true;
                    const isPatSelected =
                      selectedNode?.kind === 'pattern' && selectedNode.id === pattern.id;

                    return (
                      <div key={pattern.id}>
                        <div
                          className={`group flex items-center justify-between gap-1 px-2 py-1 rounded-md transition ${
                            isPatSelected
                              ? 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-200'
                              : 'hover:bg-zinc-900/60 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-1 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPatterns((prev) => ({ ...prev, [pattern.id]: !pExpanded }))
                              }
                              className="p-0.5 text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                            >
                              {pExpanded ? (
                                <ChevronDown className="h-3 w-3" />
                              ) : (
                                <ChevronRight className="h-3 w-3" />
                              )}
                            </button>
                            {editingNode?.kind === 'pattern' && editingNode.id === pattern.id ? (
                              <form onSubmit={handleSaveRename} className="flex-1">
                                <input
                                  autoFocus
                                  value={editingNode.value}
                                  onChange={(e) =>
                                    setEditingNode({ ...editingNode, value: e.target.value })
                                  }
                                  onBlur={() => setEditingNode(null)}
                                  className="w-full bg-zinc-950 border border-indigo-500 rounded px-1.5 py-0.5 text-xs text-zinc-100"
                                />
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedNode({ kind: 'pattern', id: pattern.id });
                                  setExpandedPatterns((prev) => ({ ...prev, [pattern.id]: true }));
                                  setMobileSidebarOpen(false);
                                }}
                                className="text-xs font-medium text-zinc-300 truncate text-left flex-1 cursor-pointer"
                              >
                                {pattern.name}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] font-mono text-zinc-500">{patQuestions.length}</span>
                            <div className="hidden group-hover:flex items-center gap-0.5">
                              <button
                                type="button"
                                title="Rename pattern"
                                onClick={() =>
                                  setEditingNode({ kind: 'pattern', id: pattern.id, value: pattern.name })
                                }
                                className="p-0.5 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                title="Delete pattern"
                                onClick={() => deletePattern(pattern.id)}
                                className="p-0.5 text-zinc-400 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {pExpanded && (
                          <div className="pl-4 space-y-0.5 mt-0.5">
                            {subs.map((sp) => {
                              const count = getQuestionsForSubPattern(data, sp.id).length;
                              const isSelected =
                                selectedNode?.kind === 'sub' && selectedNode.id === sp.id;
                              return (
                                <div
                                  key={sp.id}
                                  className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-md transition ${
                                    isSelected
                                      ? 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-200'
                                      : 'hover:bg-zinc-900/60 text-zinc-400 border border-transparent'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedNode({ kind: 'sub', id: sp.id });
                                      setMobileSidebarOpen(false);
                                    }}
                                    className="flex-1 min-w-0 text-left truncate text-xs cursor-pointer"
                                  >
                                    {editingNode?.kind === 'sub' && editingNode.id === sp.id ? (
                                      <form onSubmit={handleSaveRename} onClick={(e) => e.stopPropagation()}>
                                        <input
                                          autoFocus
                                          value={editingNode.value}
                                          onChange={(e) =>
                                            setEditingNode({ ...editingNode, value: e.target.value })
                                          }
                                          onBlur={() => setEditingNode(null)}
                                          className="w-full bg-zinc-950 border border-indigo-500 rounded px-1.5 py-0.5 text-xs text-zinc-100"
                                        />
                                      </form>
                                    ) : (
                                      sp.name
                                    )}
                                  </button>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-[10px] font-mono text-zinc-500">{count}</span>
                                    <div className="hidden group-hover:flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        title="Rename sub-pattern"
                                        onClick={() =>
                                          setEditingNode({ kind: 'sub', id: sp.id, value: sp.name })
                                        }
                                        className="p-0.5 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                                      >
                                        <Edit2 className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        title="Delete sub-pattern"
                                        onClick={() => deleteSubPattern(sp.id)}
                                        className="p-0.5 text-zinc-400 hover:text-rose-400 cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            {/* + Sub-Pattern inside expanded Pattern */}
                            {addingSubFor === pattern.id ? (
                              <form
                                onSubmit={(e) => handleAddSubPattern(e, pattern.id)}
                                className="flex gap-1 pt-1"
                              >
                                <input
                                  autoFocus
                                  value={newSubName}
                                  onChange={(e) => setNewSubName(e.target.value)}
                                  placeholder="Sub-Pattern..."
                                  className="flex-1 min-w-0 rounded bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                                />
                                <button
                                  type="submit"
                                  className="px-2 rounded bg-indigo-600 text-white text-xs cursor-pointer"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAddingSubFor(null)}
                                  className="px-1.5 rounded border border-zinc-800 text-zinc-400 text-xs cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingSubFor(pattern.id);
                                  setNewSubName('');
                                }}
                                className="w-full flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-zinc-500 hover:text-indigo-300 hover:bg-zinc-900/50 transition cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                Sub-Pattern
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* + Pattern inside expanded Topic */}
                  {addingPatternFor === topic.id ? (
                    <form
                      onSubmit={(e) => handleAddPattern(e, topic.id)}
                      className="flex gap-1 pt-1"
                    >
                      <input
                        autoFocus
                        value={newPatternName}
                        onChange={(e) => setNewPatternName(e.target.value)}
                        placeholder="Pattern name..."
                        className="flex-1 min-w-0 rounded bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        className="px-2 rounded bg-indigo-600 text-white text-xs cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingPatternFor(null)}
                        className="px-1.5 rounded border border-zinc-800 text-zinc-400 text-xs cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAddingPatternFor(topic.id);
                        setNewPatternName('');
                      }}
                      className="w-full flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-zinc-500 hover:text-indigo-300 hover:bg-zinc-900/50 transition cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Pattern
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Total Questions</span>
            <Layers className="h-4 w-4 text-zinc-500" />
          </div>
          <p className="text-xl sm:text-2xl font-mono font-semibold text-zinc-100">{kpis.total}</p>
        </div>

        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Mastered</span>
            <Target className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-xl sm:text-2xl font-mono font-semibold text-emerald-400">{kpis.masteredPct}%</p>
            <span className="text-xs font-mono text-zinc-500">
              ({kpis.mastered}/{kpis.total})
            </span>
          </div>
        </div>

        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Due Today</span>
            <Sparkles className="h-4 w-4 text-amber-400" />
          </div>
          <p className={`text-xl sm:text-2xl font-mono font-semibold ${kpis.dueToday > 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
            {kpis.dueToday}
          </p>
        </div>

        <div className="bg-[#111114] border border-zinc-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
            <span>Revision Streak</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-xl sm:text-2xl font-mono font-semibold text-zinc-100">
            {kpis.streak} <span className="text-xs font-sans font-normal text-zinc-500">days</span>
          </p>
        </div>
      </div>

      {/* Prominent Mobile Sidebar Trigger */}
      <button
        type="button"
        onClick={() => setMobileSidebarOpen(true)}
        className="md:hidden w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#111114] border border-zinc-800 hover:border-indigo-500/40 text-xs font-medium text-zinc-200 transition cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <FolderTree className="h-4 w-4 text-indigo-400" />
          <span>Browse Topics &amp; Patterns</span>
        </span>
        <ChevronRight className="h-4 w-4 text-zinc-500" />
      </button>

      {/* Main Split Layout */}
      <div className="flex gap-5 items-start">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden md:block shrink-0 bg-[#111114] border border-zinc-800 rounded-xl overflow-hidden transition-all duration-200 ${
            sidebarCollapsed ? 'w-12' : 'w-72'
          }`}
        >
          {sidebarCollapsed ? (
            <div className="p-2 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="Expand sidebar"
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="relative h-[calc(100vh-16rem)] min-h-[480px] flex flex-col">
              {renderTree()}
            </div>
          )}
        </aside>

        {/* Mobile Slide-Over Sidebar Drawer */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <div className="fixed inset-0 z-50 md:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileSidebarOpen(false)}
                className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              />
              <motion.div
                initial={{ x: -300 }}
                animate={{ x: 0 }}
                exit={{ x: -300 }}
                transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                className="relative z-10 w-80 max-w-[85vw] bg-[#111114] border-r border-zinc-800 h-full flex flex-col"
              >
                <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-100">Topics &amp; Patterns</span>
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(false)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">{renderTree()}</div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Workspace (supports Topic, Pattern, OR Sub-Pattern selection) */}
        <main className="flex-1 min-w-0 space-y-4">
          {selectionInfo ? (
            <>
              <div className="bg-[#111114] border border-zinc-800 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-mono uppercase">
                      {selectionInfo.levelBadge}
                    </span>
                    {selectionInfo.breadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <span>/</span>}
                        <span
                          className={
                            idx === selectionInfo.breadcrumbs.length - 1
                              ? 'text-zinc-100 font-medium'
                              : ''
                          }
                        >
                          {crumb}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                  <span className="text-xs font-mono text-zinc-500">
                    {filteredQuestions.length} problem{filteredQuestions.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Add by LeetCode # Bar — available at ANY selected level */}
                <form onSubmit={handleFetchAndAdd} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Hash className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={1}
                      value={leetcodeInput}
                      onChange={(e) => setLeetcodeInput(e.target.value)}
                      placeholder={`Add LeetCode # directly to this ${selectionInfo.levelBadge}...`}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-4 py-2.5 text-sm font-mono text-zinc-100 placeholder:font-sans placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 transition"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={fetchingProblem}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium text-white transition cursor-pointer shrink-0"
                  >
                    {fetchingProblem ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Fetching...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        Add
                      </>
                    )}
                  </button>
                </form>

                {/* Inline Manual Fallback */}
                {manualFallback.open && (
                  <form
                    onSubmit={handleManualSubmit}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-amber-200">
                          Auto-fetch unavailable — enter details manually for #{manualFallback.leetcodeNo}
                        </p>
                        {manualFallback.errorHint && (
                          <p className="text-[11px] text-amber-300/70 mt-0.5">{manualFallback.errorHint}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setManualFallback({ open: false, leetcodeNo: 0, title: '', difficulty: 'Medium' })
                        }
                        className="p-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        autoFocus
                        required
                        value={manualFallback.title}
                        onChange={(e) => setManualFallback({ ...manualFallback, title: e.target.value })}
                        placeholder="Problem Title (e.g. Two Sum)"
                        className="flex-1 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
                      />
                      <select
                        value={manualFallback.difficulty}
                        onChange={(e) =>
                          setManualFallback({
                            ...manualFallback,
                            difficulty: e.target.value as Difficulty,
                          })
                        }
                        className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white cursor-pointer"
                      >
                        Save Problem
                      </button>
                    </div>
                  </form>
                )}

                {/* Search + Difficulty Filter Pills */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by title or #..."
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficultyFilter(diff)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          difficultyFilter === diff
                            ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
                            : 'bg-transparent border-zinc-800/70 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Question List */}
              {filteredQuestions.length === 0 ? (
                <div className="bg-[#111114] border border-zinc-800 border-dashed rounded-xl p-10 text-center">
                  <p className="text-sm font-medium text-zinc-300">
                    No problems in this {selectionInfo.levelBadge} yet
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 mb-4">
                    Enter any LeetCode number above to add it directly here, or bulk-import a sheet with AI.
                  </p>
                  <button
                    type="button"
                    onClick={onSwitchToImport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-xs font-medium text-white cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Import Sheet with AI
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {filteredQuestions.map((q) => (
                      <QuestionCard
                        key={q.id}
                        question={q}
                        contextLabel={
                          selectionInfo.kind !== 'sub' ? getQuestionPath(data, q).label : undefined
                        }
                        onUpdateRevision={updateQuestionRevision}
                        onScheduleCustomDate={scheduleQuestionCustomDate}
                        onUpdateNotes={updateQuestionNotes}
                        onDelete={deleteQuestion}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </>
          ) : (
            <div className="bg-[#111114] border border-zinc-800 border-dashed rounded-xl p-12 text-center">
              <FolderTree className="h-8 w-8 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-medium text-zinc-200">Create your first Topic</p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">
                Organize your Shelby DSA workspace into Topic → Pattern → Sub-Pattern, or let AI structure your sheet.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddingTopic(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 border border-zinc-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Topic
                </button>
                <button
                  type="button"
                  onClick={onSwitchToImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-xs font-medium text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Sheet Import
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
