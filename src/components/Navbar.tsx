import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  ExternalLink,
  GitBranch,
  GraduationCap,
  Layers,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  Sparkles,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { useDsa } from '../context/DsaContext';
import { useLocalClock } from '../utils/dateUtils';
import type { ActiveTab } from '../types/dsa';
import { ShelbyLogo } from './ShelbyLogo';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  dueCount: number;
  onOpenMobileSidebar: () => void;
  onReplayIntro: () => void;
  onOpenAcademics: () => void;
}

export function Navbar({
  activeTab,
  setActiveTab,
  dueCount,
  onOpenMobileSidebar,
  onReplayIntro,
  onOpenAcademics,
}: NavbarProps) {
  const { data, isLocalFallback, resetLocalData, updateLeetCodeUsername, signOut } = useDsa();
  const { isSundayNow: sundayActive } = useLocalClock();
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftUsername, setDraftUsername] = useState(data.leetcodeUsername);

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Layers;
    badge?: number;
    highlightSunday?: boolean;
  }> = [
    { id: 'tracker', label: 'Tracker', icon: Layers },
    { id: 'tree', label: 'Tree View', icon: GitBranch },
    { id: 'sheet', label: 'Sheet', icon: Table2 },
    { id: 'import', label: 'AI Import', icon: Sparkles },
    { id: 'revisions', label: "Today's Revisions", icon: CalendarClock, badge: dueCount },
    { id: 'contest', label: 'Sunday Contest', icon: Trophy, highlightSunday: sundayActive },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateLeetCodeUsername(draftUsername);
    setEditingProfile(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {activeTab === 'tracker' && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open topics sidebar"
              className="lg:hidden p-2 rounded-lg border border-zinc-800 bg-[#111114] text-zinc-300 hover:text-white cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onDoubleClick={onReplayIntro}
            title="Double-click to replay Shelby intro"
            className="flex items-center gap-2.5 cursor-pointer select-none"
          >
            <ShelbyLogo className="h-8 w-8" />
            <div className="hidden sm:flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-bold italic text-sm tracking-wide text-zinc-100">SHELBY</span>
              <span className="hidden xl:inline text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                DSA
              </span>
            </div>
          </button>
        </div>

        {/* Center pill tabs */}
        <nav className="flex items-center gap-1 bg-[#111114] border border-zinc-800 p-1 rounded-xl overflow-x-auto max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? tab.id === 'import'
                      ? 'bg-gradient-to-r from-indigo-600/90 to-violet-600/90 text-white shadow-sm'
                      : 'bg-zinc-800 text-zinc-100 shadow-sm'
                    : tab.highlightSunday
                      ? 'text-amber-300 hover:text-amber-200 hover:bg-amber-500/10'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center px-1.5 py-0.2 rounded-full text-[10px] font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
                    {tab.badge}
                  </span>
                )}
                {tab.highlightSunday && !isActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Academics Mode Switcher + LeetCode Profile + Storage Mode */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAcademics}
            title="Switch to Shelby Academics (White & Navy Blue)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-950/60 hover:bg-blue-900/70 border border-blue-500/30 text-xs font-medium text-blue-200 hover:text-white transition cursor-pointer"
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Academics</span>
          </button>
          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="flex items-center gap-1">
              <input
                autoFocus
                value={draftUsername}
                onChange={(e) => setDraftUsername(e.target.value)}
                placeholder="leetcode handle"
                className="w-28 sm:w-36 rounded-lg bg-zinc-950 border border-indigo-500 px-2.5 py-1 text-xs font-mono text-zinc-100 focus:outline-none"
              />
              <button
                type="submit"
                title="Save LeetCode username"
                className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="p-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1">
              {data.leetcodeUsername ? (
                <a
                  href={`https://leetcode.com/u/${data.leetcodeUsername}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111114] border border-zinc-800 hover:border-zinc-700 text-xs font-mono text-zinc-200 hover:text-indigo-300 transition"
                >
                  <span className="max-w-[90px] truncate">@{data.leetcodeUsername}</span>
                  <ExternalLink className="h-3 w-3 text-zinc-500" />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setDraftUsername(data.leetcodeUsername);
                  setEditingProfile(true);
                }}
                title="Set LeetCode username"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#111114] text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                {!data.leetcodeUsername && <span className="hidden xl:inline">LeetCode ID</span>}
              </button>
            </div>
          )}

          {isLocalFallback && (
            <>
              <span
                title="Using LocalStorage fallback (.env keys empty)"
                className="hidden md:inline-flex items-center px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] font-mono text-amber-300"
              >
                Local
              </span>
              <button
                type="button"
                onClick={resetLocalData}
                title="Reset local dataset"
                className="p-1.5 rounded-lg border border-zinc-800 bg-[#111114] text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {!isLocalFallback && (
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg border border-zinc-800 bg-[#111114] text-zinc-400 hover:text-rose-400 hover:border-rose-500/30 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
