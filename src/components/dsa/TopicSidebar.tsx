import { useState } from "react";
import {
  Plus,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Pencil,
  Trash2,
  Layers,
  X,
  HardDrive,
  ListFilter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDsa } from "./DsaProvider";
import { Modal } from "./Modal";
interface Edit {
  kind: "topic" | "pattern" | "sub";
  parent: string;
  id: string;
  name: string;
  deleting: boolean;
}
export function TopicSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update, selected, setSelected } = useDsa();
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [name, setName] = useState("");
  const toggle = (id: string) =>
    setCollapsed((c) => (c.includes(id) ? c.filter((i) => i !== id) : [...c, id]));
  const begin = (value: Edit) => {
    setEdit(value);
    setName(value.name);
  };
  const count = (ids: string[]) =>
    state.questions.filter((q) => ids.includes(q.subPatternId)).length;
  const save = () => {
    if (!edit || (!name.trim() && !edit.deleting)) return;
    const id = edit.id || crypto.randomUUID();
    update((current) => {
      const next = structuredClone(current);
      let removed: string[] = [];
      if (edit.kind === "topic") {
        if (edit.deleting) {
          const topic = next.topics.find((t) => t.id === id);
          removed = topic?.patterns.flatMap((p) => p.subPatterns.map((s) => s.id)) ?? [];
          next.topics = next.topics.filter((t) => t.id !== id);
        } else if (edit.id) {
          const topic = next.topics.find((t) => t.id === id);
          if (topic) topic.name = name.trim();
        } else next.topics.push({ id, name: name.trim(), patterns: [] });
      } else if (edit.kind === "pattern") {
        const topic = next.topics.find((t) => t.id === edit.parent);
        if (topic) {
          if (edit.deleting) {
            removed = topic.patterns.find((p) => p.id === id)?.subPatterns.map((s) => s.id) ?? [];
            topic.patterns = topic.patterns.filter((p) => p.id !== id);
          } else if (edit.id) {
            const pattern = topic.patterns.find((p) => p.id === id);
            if (pattern) pattern.name = name.trim();
          } else topic.patterns.push({ id, name: name.trim(), subPatterns: [] });
        }
      } else {
        const pattern = next.topics.flatMap((t) => t.patterns).find((p) => p.id === edit.parent);
        if (pattern) {
          if (edit.deleting) {
            removed = [id];
            pattern.subPatterns = pattern.subPatterns.filter((s) => s.id !== id);
          } else if (edit.id) {
            const sub = pattern.subPatterns.find((s) => s.id === id);
            if (sub) sub.name = name.trim();
          } else {
            pattern.subPatterns.push({ id, name: name.trim() });
            setSelected(id);
          }
        }
      }
      next.questions = next.questions.filter((q) => !removed.includes(q.subPatternId));
      return next;
    });
    setEdit(null);
  };
  const actions = (kind: Edit["kind"], parent: string, id: string, title: string) => (
    <div className="tree-actions">
      <Button
        variant="ghost"
        title={`Rename ${title}`}
        aria-label={`Rename ${title}`}
        onClick={() => begin({ kind, parent, id, name: title, deleting: false })}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        title={`Delete ${title}`}
        aria-label={`Delete ${title}`}
        onClick={() => begin({ kind, parent, id, name: title, deleting: true })}
      >
        <Trash2 />
      </Button>
    </div>
  );
  return (
    <>
      {open && <div className="drawer-shade" onClick={onClose} />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Topic hierarchy">
        <div className="sidebar-heading">
          <span className="eyebrow flex items-center gap-2">
            <Layers size={13} /> Your Topics
          </span>
          <div className="flex">
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 icon-muted"
              aria-label="Add topic"
              title="Add topic"
              onClick={() =>
                begin({ kind: "topic", parent: "", id: "", name: "", deleting: false })
              }
            >
              <Plus />
            </Button>
            {open && (
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                aria-label="Close topics"
                onClick={onClose}
              >
                <X />
              </Button>
            )}
          </div>
        </div>
        <Button
          variant="ghost"
          className={`collection-link ${selected === "all" ? "collection-active" : ""}`}
          onClick={() => {
            setSelected("all");
            onClose();
          }}
        >
          <ListFilter />
          All questions<span className="tree-count">{state.questions.length}</span>
        </Button>
        {state.topics.map((topic) => (
          <div key={topic.id}>
            <div className="tree-row tree-topic">
              <Button
                variant="ghost"
                className="tree-name"
                onClick={() => toggle(topic.id)}
                aria-expanded={!collapsed.includes(topic.id)}
              >
                {collapsed.includes(topic.id) ? <ChevronRight /> : <ChevronDown />}
                {collapsed.includes(topic.id) ? <Folder /> : <FolderOpen />}
                {topic.name}
              </Button>
              <span className="tree-count">
                {count(topic.patterns.flatMap((p) => p.subPatterns.map((s) => s.id)))}
              </span>
              {actions("topic", "", topic.id, topic.name)}
            </div>
            {!collapsed.includes(topic.id) && (
              <div className="tree-children">
                {topic.patterns.map((pattern) => (
                  <div key={pattern.id}>
                    <div className="tree-row">
                      <Button
                        variant="ghost"
                        className="tree-name"
                        onClick={() => toggle(pattern.id)}
                        aria-expanded={!collapsed.includes(pattern.id)}
                      >
                        {collapsed.includes(pattern.id) ? <ChevronRight /> : <ChevronDown />}
                        {pattern.name}
                      </Button>
                      {actions("pattern", topic.id, pattern.id, pattern.name)}
                    </div>
                    {!collapsed.includes(pattern.id) && (
                      <div className="tree-children">
                        {pattern.subPatterns.map((sub) => (
                          <div
                            key={sub.id}
                            className={`tree-row sub-row ${selected === sub.id ? "selected" : ""}`}
                          >
                            <Button
                              variant="ghost"
                              className="tree-name"
                              onClick={() => {
                                setSelected(sub.id);
                                onClose();
                              }}
                            >
                              <span className="sub-dot" />
                              {sub.name}
                            </Button>
                            <span className="tree-count">{count([sub.id])}</span>
                            {actions("sub", pattern.id, sub.id, sub.name)}
                          </div>
                        ))}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground h-7 text-[10px] w-full justify-start"
                          onClick={() =>
                            begin({
                              kind: "sub",
                              parent: pattern.id,
                              id: "",
                              name: "",
                              deleting: false,
                            })
                          }
                        >
                          <Plus className="size-3" />
                          Add sub-pattern
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground h-7 text-[10px] w-full justify-start"
                  onClick={() =>
                    begin({ kind: "pattern", parent: topic.id, id: "", name: "", deleting: false })
                  }
                >
                  <Plus className="size-3" />
                  Add pattern
                </Button>
              </div>
            )}
          </div>
        ))}
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground mt-3 w-full justify-start text-[11px]"
          onClick={() => begin({ kind: "topic", parent: "", id: "", name: "", deleting: false })}
        >
          <Plus />
          Add topic
        </Button>
        <div className="sidebar-footer">
          <HardDrive size={12} />
          {state.topics.length} topics · {state.questions.length} questions
        </div>
      </aside>
      {edit && (
        <Modal
          title={`${edit.deleting ? "Delete" : edit.id ? "Rename" : "Add"} ${edit.kind === "sub" ? "sub-pattern" : edit.kind}`}
          onClose={() => setEdit(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            {edit.deleting ? (
              <p className="text-sm text-muted-foreground">
                Delete “{edit.name}” and all questions inside it? This cannot be undone.
              </p>
            ) : (
              <>
                <label className="field-label" htmlFor="hierarchy-name">
                  Name
                </label>
                <input
                  autoFocus
                  id="hierarchy-name"
                  className="text-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={50}
                  placeholder={
                    edit.kind === "topic"
                      ? "e.g. Dynamic Programming"
                      : edit.kind === "pattern"
                        ? "e.g. Knapsack"
                        : "e.g. 0/1 Knapsack"
                  }
                />
              </>
            )}
            <div className="modal-actions">
              <Button type="button" variant="outline" onClick={() => setEdit(null)}>
                Cancel
              </Button>
              <Button variant={edit.deleting ? "destructive" : "default"} type="submit">
                {edit.deleting ? "Delete" : "Save"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
