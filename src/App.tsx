import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'sonner';
import { DsaProvider, useDsa } from './context/DsaContext';
import { LoginScreen } from './components/LoginScreen';
import { Navbar } from './components/Navbar';
import { TrackerTab } from './components/TrackerTab';
import { TreeViewTab } from './components/TreeViewTab';
import { SheetTab } from './components/SheetTab';
import { AIImportTab } from './components/AIImportTab';
import { RevisionsTab } from './components/RevisionsTab';
import { SundayContestTab } from './components/SundayContestTab';
import { AcademicsPage } from './components/AcademicsPage';
import { RacingIntro } from './components/RacingIntro';
import { useLocalClock } from './utils/dateUtils';
import type { ActiveTab, SelectedNode } from './types/dsa';

const INTRO_SEEN_KEY = 'shelby_racing_intro_seen';

function AppShell() {
  const { authChecked, session, isLocalFallback, isLoading, data } = useDsa();
  const { todayStr } = useLocalClock();
  const [appMode, setAppMode] = useState<'dsa' | 'academics'>('dsa');
  const [activeTab, setActiveTab] = useState<ActiveTab>('tracker');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<SelectedNode | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(INTRO_SEEN_KEY) !== 'true';
    } catch {
      return true;
    }
  });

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
      // ignore storage errors
    }
    setShowIntro(false);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
        <p className="text-xs font-mono text-zinc-500">Checking session...</p>
      </div>
    );
  }

  if (!isLocalFallback && !session) {
    return <LoginScreen />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
        <p className="text-xs font-mono text-zinc-500">Loading Shelby...</p>
      </div>
    );
  }

  if (appMode === 'academics') {
    return <AcademicsPage onBackToDsa={() => setAppMode('dsa')} />;
  }

  return (
    <>
      {showIntro && <RacingIntro onComplete={handleIntroComplete} />}
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          dueCount={dueCount}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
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
            <TreeViewTab
              onSelectNodeInTracker={(node) => {
                setSelectedNode(node);
                setActiveTab('tracker');
              }}
            />
          )}
          {activeTab === 'sheet' && <SheetTab />}
          {activeTab === 'import' && <AIImportTab onImportComplete={() => setActiveTab('tracker')} />}
          {activeTab === 'revisions' && <RevisionsTab onGoToTracker={() => setActiveTab('tracker')} />}
          {activeTab === 'contest' && <SundayContestTab />}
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
