import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  createSeed,
  getStreak,
  isDue,
  loadState,
  localDate,
  reviseQuestion,
  saveState,
} from "@/services/dsaService";
import type { DsaState, Question, RevisionAction } from "@/types/dsa";
import { toast } from "sonner";

interface DsaContextValue {
  state: DsaState;
  ready: boolean;
  selected: string;
  setSelected: (id: string) => void;
  update: (change: (state: DsaState) => DsaState) => void;
  revise: (id: string, action: RevisionAction) => void;
  due: Question[];
  streak: number;
}
const DsaContext = createContext<DsaContextValue | null>(null);
export function DsaProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DsaState>(() => createSeed(new Date("2026-12-04T12:00:00")));
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState("variable");
  useEffect(() => {
    setState(loadState());
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      saveState(state);
    } catch {
      toast.error("Your browser could not save changes. Please check available storage.");
    }
  }, [state, ready]);
  const update = (change: (current: DsaState) => DsaState) =>
    setState((current) => change(current));
  const revise = (id: string, action: RevisionAction) => {
    const previous = state.questions.find((q) => q.id === id);
    if (!previous) return;
    update((current) => ({
      ...current,
      questions: current.questions.map((q) => (q.id === id ? reviseQuestion(q, action) : q)),
      activityDates: [...new Set([...current.activityDates, localDate()])],
    }));
    toast.success(
      action === "mastered"
        ? `#${previous.number} marked mastered`
        : `#${previous.number} scheduled ${action === 1 ? "for tomorrow" : action === 2 ? "in 2 days" : "in 7 days"}`,
      {
        duration: 6000,
        action: {
          label: "Undo",
          onClick: () => {
            update((current) => ({
              ...current,
              questions: current.questions.map((q) =>
                q.id === id ? { ...q, mastered: previous.mastered, dueDate: previous.dueDate } : q,
              ),
            }));
            toast.info("Revision undone");
          },
        },
      },
    );
  };
  return (
    <DsaContext.Provider
      value={{
        state,
        ready,
        selected,
        setSelected,
        update,
        revise,
        due: state.questions.filter((q) => isDue(q)),
        streak: getStreak(state.activityDates),
      }}
    >
      {children}
    </DsaContext.Provider>
  );
}
export function useDsa() {
  const value = useContext(DsaContext);
  if (!value) throw new Error("DSA provider is missing");
  return value;
}
export function findPath(state: DsaState, subPatternId: string) {
  for (const topic of state.topics)
    for (const pattern of topic.patterns) {
      const subPattern = pattern.subPatterns.find((s) => s.id === subPatternId);
      if (subPattern) return { topic, pattern, subPattern };
    }
  return null;
}
