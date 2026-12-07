import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  GitBranch,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import { useDsa } from '../context/DsaContext';
import {
  getQuestionsForPattern,
  getQuestionsForSubPattern,
  getQuestionsForTopic,
} from '../lib/hierarchy';
import type { Question, SelectedNode } from '../types/dsa';
import { ShelbyLogo } from './ShelbyLogo';

interface TreeViewTabProps {
  onSelectNodeInTracker: (node: SelectedNode) => void;
}

function ProgressMini({ mastered, total }: { mastered: number; total: number }) {
  const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
        <span>
          {mastered}/{total} mastered
        </span>
        <span className={pct === 100 && total > 0 ? 'text-emerald-400' : 'text-zinc-500'}>
          {pct}%
        </span>
      </div>
      <div className="h-1 w-full rounded-full bg-zinc-900 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function QuestionLeaf({ q }: { q: Question }) {
  const isMastered = q.comfort_level === 'mastered';
  return (
    <a
      href={q.leetcode_url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition ${
        isMastered
          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200 hover:border-emerald-400/60'
          : 'bg-[#09090b] border-zinc-800 text-zinc-300 hover:border-indigo-500/50 hover:text-white'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="font-mono text-[10px] text-zinc-500 shrink-0">
          #{String(q.leetcode_no).padStart(4, '0')}
        </span>
        <span className="truncate">{q.title}</span>
      </div>
      <ExternalLink className="h-3 w-3 shrink-0 text-zinc-500 group-hover:text-indigo-400" />
    </a>
  );
}

export function TreeViewTab({ onSelectNodeInTracker }: TreeViewTabProps) {
  const { data } = useDsa();
  const [zoom, setZoom] = useState(1);
  const [collapsedTopics, setCollapsedTopics] = useState<Record<string, boolean>>({});
  const [collapsedPatterns, setCollapsedPatterns] = useState<Record<string, boolean>>({});
  const [expandedSubs, setExpandedSubs] = useState<Record<string, boolean>>({});

  const totalMastered = useMemo(
    () => data.questions.filter((q) => q.comfort_level === 'mastered').length,
    [data.questions],
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-indigo-400" />
            Visual Tree Map
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Click any Topic, Pattern, or Sub-Pattern node to jump to it in the Tracker. Click any Question to open LeetCode.
          </p>
        </div>

        {/* Zoom Controls */}
        <div className="inline-flex items-center gap-1 bg-[#111114] border border-zinc-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
            title="Zoom out"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-mono text-xs text-zinc-300">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
            title="Zoom in"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Mind-Map Canvas */}
      <div
        className="w-full max-w-full rounded-2xl border border-zinc-800 bg-[#09090b] overflow-x-auto overflow-y-auto min-h-[62vh] p-4 sm:p-6 relative"
        style={{
          backgroundImage: 'radial-gradient(rgba(113,113,122,0.22) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <div
          className="origin-top-left transition-transform duration-200 min-w-[760px]"
          style={{ transform: `scale(${zoom})` }}
        >
          <div className="flex items-start gap-8">
            {/* Root Node: Shelby DSA */}
            <div className="shrink-0 w-52 bg-[#111114] border border-red-500/40 rounded-2xl p-4 shadow-[0_0_24px_rgba(229,9,20,0.12)] sticky top-4">
              <div className="flex items-center gap-2.5">
                <ShelbyLogo className="h-8 w-8" />
                <div>
                  <p className="text-sm font-bold text-zinc-100">Shelby DSA</p>
                  <p className="text-[11px] font-mono text-zinc-400">
                    {data.topics.length} topic{data.topics.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <ProgressMini mastered={totalMastered} total={data.questions.length} />
            </div>

            {/* Branches: Topics -> Patterns -> Sub-Patterns -> Questions */}
            <div className="flex-1 space-y-6 border-l-2 border-indigo-500/30 pl-8 relative">
              {data.topics.length === 0 && (
                <div className="bg-[#111114] border border-zinc-800 rounded-xl p-6 text-xs text-zinc-400">
                  No Topics created yet. Add your first Topic in the Tracker tab to see the tree grow!
                </div>
              )}

              {data.topics.map((topic) => {
                const topicPatterns = data.patterns.filter((p) => p.topic_id === topic.id);
                const topicQuestions = getQuestionsForTopic(data, topic.id);
                const directTopicQuestions = data.questions.filter(
                  (q) => q.topic_id === topic.id && !q.pattern_id && !q.sub_pattern_id,
                );
                const topicMastered = topicQuestions.filter((q) => q.comfort_level === 'mastered').length;
                const isCollapsed = Boolean(collapsedTopics[topic.id]);

                return (
                  <div key={topic.id} className="relative flex items-start gap-6">
                    {/* Horizontal connector */}
                    <div className="absolute -left-8 top-6 w-8 h-0.5 bg-gradient-to-r from-indigo-500/50 to-indigo-400/80" />

                    {/* Topic Node */}
                    <div className="w-56 shrink-0 bg-[#111114] border border-indigo-500/40 rounded-xl p-3.5 shadow-[0_0_18px_rgba(99,102,241,0.1)]">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectNodeInTracker({ kind: 'topic', id: topic.id })}
                          className="text-xs font-semibold text-zinc-100 hover:text-indigo-300 text-left truncate cursor-pointer"
                        >
                          {topic.name}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedTopics((prev) => ({ ...prev, [topic.id]: !isCollapsed }))
                          }
                          className="p-0.5 text-zinc-400 hover:text-white cursor-pointer shrink-0"
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                      <ProgressMini mastered={topicMastered} total={topicQuestions.length} />
                    </div>

                    {/* Topic Children: Patterns + Direct Topic Questions */}
                    {!isCollapsed && (
                      <div className="flex-1 space-y-4 border-l-2 border-violet-500/30 pl-6">
                        {directTopicQuestions.length > 0 && (
                          <div className="space-y-1.5 max-w-xs">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                              Direct Topic Questions
                            </span>
                            {directTopicQuestions.map((q) => (
                              <QuestionLeaf key={q.id} q={q} />
                            ))}
                          </div>
                        )}

                        {topicPatterns.map((pattern) => {
                          const subs = data.subPatterns.filter((sp) => sp.pattern_id === pattern.id);
                          const patQuestions = getQuestionsForPattern(data, pattern.id);
                          const directPatQuestions = data.questions.filter(
                            (q) => q.pattern_id === pattern.id && !q.sub_pattern_id,
                          );
                          const patMastered = patQuestions.filter(
                            (q) => q.comfort_level === 'mastered',
                          ).length;
                          const pCollapsed = Boolean(collapsedPatterns[pattern.id]);

                          return (
                            <div key={pattern.id} className="relative flex items-start gap-6">
                              <div className="absolute -left-6 top-5 w-6 h-0.5 bg-violet-500/50" />

                              {/* Pattern Node */}
                              <div className="w-52 shrink-0 bg-[#111114] border border-violet-500/35 rounded-xl p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectNodeInTracker({ kind: 'pattern', id: pattern.id })
                                    }
                                    className="text-xs font-medium text-zinc-200 hover:text-violet-300 text-left truncate cursor-pointer"
                                  >
                                    {pattern.name}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCollapsedPatterns((prev) => ({
                                        ...prev,
                                        [pattern.id]: !pCollapsed,
                                      }))
                                    }
                                    className="p-0.5 text-zinc-400 hover:text-white cursor-pointer shrink-0"
                                  >
                                    {pCollapsed ? (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                                <ProgressMini mastered={patMastered} total={patQuestions.length} />
                              </div>

                              {/* Pattern Children: Sub-Patterns + Direct Pattern Questions */}
                              {!pCollapsed && (
                                <div className="flex-1 space-y-3 border-l-2 border-zinc-700/70 pl-6">
                                  {directPatQuestions.length > 0 && (
                                    <div className="space-y-1.5 max-w-xs">
                                      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                                        Direct Pattern Questions
                                      </span>
                                      {directPatQuestions.map((q) => (
                                        <QuestionLeaf key={q.id} q={q} />
                                      ))}
                                    </div>
                                  )}

                                  {subs.map((sp) => {
                                    const spQuestions = getQuestionsForSubPattern(data, sp.id);
                                    const spMastered = spQuestions.filter(
                                      (q) => q.comfort_level === 'mastered',
                                    ).length;
                                    const showQs = expandedSubs[sp.id] ?? true;

                                    return (
                                      <div key={sp.id} className="relative flex items-start gap-5">
                                        <div className="absolute -left-6 top-5 w-6 h-0.5 bg-zinc-700" />

                                        {/* Sub-Pattern Node */}
                                        <div className="w-48 shrink-0 bg-[#111114] border border-zinc-700/80 rounded-xl p-3">
                                          <div className="flex items-center justify-between gap-2">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onSelectNodeInTracker({ kind: 'sub', id: sp.id })
                                              }
                                              className="text-xs font-medium text-zinc-200 hover:text-indigo-300 text-left truncate cursor-pointer"
                                            >
                                              {sp.name}
                                            </button>
                                            {spQuestions.length > 0 && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setExpandedSubs((prev) => ({
                                                    ...prev,
                                                    [sp.id]: !showQs,
                                                  }))
                                                }
                                                className="p-0.5 text-zinc-400 hover:text-white cursor-pointer shrink-0"
                                              >
                                                {showQs ? (
                                                  <ChevronDown className="h-3 w-3" />
                                                ) : (
                                                  <ChevronRight className="h-3 w-3" />
                                                )}
                                              </button>
                                            )}
                                          </div>
                                          <ProgressMini
                                            mastered={spMastered}
                                            total={spQuestions.length}
                                          />
                                        </div>

                                        {/* Questions under Sub-Pattern */}
                                        {showQs && spQuestions.length > 0 && (
                                          <div className="space-y-1.5 w-60 shrink-0 border-l border-zinc-800 pl-4">
                                            {spQuestions.map((q) => (
                                              <QuestionLeaf key={q.id} q={q} />
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
