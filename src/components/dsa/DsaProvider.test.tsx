import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { DsaProvider, useDsa } from "./DsaProvider";
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: notify }));
describe("Revision undo", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });
  it("restores the previous revision status without losing notes edited after scheduling", () => {
    const { result } = renderHook(() => useDsa(), {
      wrapper: ({ children }: { children: ReactNode }) => <DsaProvider>{children}</DsaProvider>,
    });
    const before = result.current.state.questions.find((q) => q.number === 3);
    if (!before) throw new Error("Expected sample question 3");
    act(() => result.current.revise(before.id, "mastered"));
    expect(result.current.state.questions.find((q) => q.id === before.id)?.mastered).toBe(true);
    act(() =>
      result.current.update((s) => ({
        ...s,
        questions: s.questions.map((q) =>
          q.id === before.id ? { ...q, notes: "New notes after revision" } : q,
        ),
      })),
    );
    const options = notify.success.mock.calls[0]?.[1] as
      { action: { onClick: () => void } } | undefined;
    if (!options) throw new Error("Expected undo action");
    act(() => options.action.onClick());
    const restored = result.current.state.questions.find((q) => q.id === before.id);
    expect(restored?.mastered).toBe(before.mastered);
    expect(restored?.dueDate).toBe(before.dueDate);
    expect(restored?.notes).toBe("New notes after revision");
  });
});
