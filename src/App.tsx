import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'sonner';
import { DsaProvider, useDsa } from './context/DsaContext';
import { LoginScreen } from './components/LoginScreen';
import { Navbar } from './components/Navbar';
import { TrackerTab } from './components/TrackerTab';
import { RacingIntro } from './components/RacingIntro';
import { useLocalClock } from './utils/dateUtils';
import type { ActiveTab, SelectedNode } from './types/dsa';

const AcademicsPage = lazy(() =>
  import('./components/AcademicsPage').then((m) => ({ default: m.AcademicsPage })),
);
const TreeViewTab = lazy(() =>
  import('./components/TreeViewTab').then((m) => ({ default: m.TreeViewTab })),
);
const SheetTab = lazy(() =>
  import('./components/SheetTab').then((m) => ({ default: m.SheetTab })),
);
const AIImportTab = lazy(() =>
  import('./components/AIImportTab').then((m) => ({ default: m.AIImportTab })),
);
const RevisionsTab = lazy(() =>
  import('./components/RevisionsTab').then((m) => ({ default: m.RevisionsTab })),
);
const SundayContestTab = lazy(() =>
  import('./components/SundayContestTab').then((m) => ({ default: m.SundayContestTab })),
);

const INTRO_SEEN_KEY = 'shelby_racing_intro_seen';
const LAST_MODE_KEY = 'shelby_last_mode';
const LAST_DSA_TAB_KEY = 'shelby_last_dsa_tab';

const VALID_TABS: ActiveTab[] = ['tracker', 'tree', 'sheet', 'import', 'revisions', 'contest'];

function readInitialMode(): 'dsa' | 'academics' {
  try {
    const hash = window.location.hash;
    if (hash === '#academics') return 'academics';
    if (hash === '#dsa') return 'dsa';
    const saved = localStorage.getItem(LAST_MODE_KEY);
    if (saved === 'academics') return 'academics';
  } catch {
    // ignore
  }
  return 'dsa';
}

function readInitialDsaTab(): ActiveTab {
  try {
    const saved = localStorage.getItem(LAST_DSA_TAB_KEY) as ActiveTab | null;
    if (saved && VALID_TABS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'tracker';
}

function LazyFallback({ light = false }: { light?: boolean }) {
  return (
    <div
      className={`min-h-[60vh] flex items-center justify-center ${
        light ? 'bg-[#f8fafc] text-slate-500' : 'bg-[#09090b] text-zinc-400'
      }`}
    >
      <Loader2 className={`h-5 w-5 animate-spin ${light ? 'text-[#1e3a8a]' : 'text-indigo-400'}`} />
    </div>
  );
}

function AppShell() {
  const { authChecked, session, isLocalFallback, isLoading, data } = useDsa();
  const { todayStr } = useLocalClock();
  const [appMode, setAppMode] = useState<'dsa' | 'academics'>(readInitialMode);
  const [activeTab, setActiveTab] = useState<ActiveTab>(readInitialDsaTab);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<SelectedNode | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    // Skip intro whenever opening directly into Academics or if already seen in this session
    if (readInitialMode() === 'academics') return false;
    try {
      return sessionStorage.getItem(INTRO_SEEN_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  // Persist mode + sync hash & background color cleanly
  useEffect(() => {
    try {
      localStorage.setItem(LAST_MODE_KEY, appMode);
      const targetHash = appMode === 'academics' ? '#academics' : '#dsa';
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
      const bg = appMode === 'academics' ? '#f8fafc' : '#09090b';
      document.documentElement.style.backgroundColor = bg;
      document.body.style.backgroundColor = bg;
    } catch {
      // ignore
    }
  }, [appMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_DSA_TAB_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  const dueCount = useMemo(() => {
    return data.questions.filter(
      (q) =>
        q.comfort_level !== 'mastered' &&
        q.next_revision_date !== null &&
        q.next_revision_date <= todayStr,
    ).length;
  }, [data.questions, todayStr]);

  const handleIntroComplete = () => {
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
    } catch {
      // ignore
    }
    setShowIntro(false);
  };

  if (!authChecked) {
    return (
      <div
        className={`min-h-[100dvh] flex flex-col items-center justify-center gap-3 ${
          appMode === 'academics' ? 'bg-[#f8fafc] text-slate-600' : 'bg-[#09090b] text-zinc-300'
        }`}
      >
        <Loader2
          className={`h-6 w-6 animate-spin ${
            appMode === 'academics' ? 'text-[#1e3a8a]' : 'text-indigo-400'
          }`}
        />
      </div>
    );
  }

  if (!isLocalFallback && !session) {
    return <LoginScreen />;
  }

  if (appMode === 'academics') {
    return (
      <Suspense fallback={<LazyFallback light />}>
        <AcademicsPage onBackToDsa={() => setAppMode('dsa')} />
      </Suspense>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#09090b] text-zinc-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
        <p className="text-xs font-mono text-zinc-500">Loading Shelby...</p>
      </div>
    );
  }

  return (
    <>
      {showIntro && <RacingIntro onComplete={handleIntroComplete} />}
      <div className="min-h-[100dvh] overflow-x-hidden bg-[#09090b] text-zinc-100 flex flex-col">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          dueCount={dueCount}
          onReplayIntro={() => setShowIntro(true)}
          onOpenAcademics={() => setAppMode('academics')}
        />

        <div className="flex-1">
          {activeTab === 'tracker' && (
            <TrackerTab
              mobileSidebarOpen={mobileSidebarOpen}
              setMobileSidebarOpen={setMobileSidebarOpen}
              selectedNode={selectedNode}
              setSelectedNode={setSelectedNode}
              onSwitchToImport={() => setActiveTab('import')}
            />
          )}
          {activeTab === 'tree' && (
            <Suspense fallback={<LazyFallback />}>
              <TreeViewTab
                onSelectNodeInTracker={(node) => {
                  setSelectedNode(node);
                  setActiveTab('tracker');
                }}
              />
            </Suspense>
          )}
          {activeTab === 'sheet' && (
            <Suspense fallback={<LazyFallback />}>
              <SheetTab />
            </Suspense>
          )}
          {activeTab === 'import' && (
            <Suspense fallback={<LazyFallback />}>
              <AIImportTab onImportComplete={() => setActiveTab('tracker')} />
            </Suspense>
          )}
          {activeTab === 'revisions' && (
            <Suspense fallback={<LazyFallback />}>
              <RevisionsTab onGoToTracker={() => setActiveTab('tracker')} />
            </Suspense>
          )}
          {activeTab === 'contest' && (
            <Suspense fallback={<LazyFallback />}>
              <SundayContestTab />
            </Suspense>
          )}
        </div>
      </div>
    </>
  );
}

export default function App() {
  return (
    <DsaProvider>
      <AppShell />
      <Toaster theme="dark" position="bottom-right" richColors />
    </DsaProvider>
  );
}
