import { useRef, useState } from "react";
import {
  Sparkles,
  Upload,
  Link2,
  FileSpreadsheet,
  LoaderCircle,
  Check,
  FolderTree,
  ArrowRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeImport, mergeImport } from "@/services/dsaService";
import { useDsa } from "./DsaProvider";
import type { ImportItem } from "@/types/dsa";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
export function ImportPage() {
  const { update, setSelected } = useDsa();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [provider, setProvider] = useState<"Gemini" | "ChatGPT">("Gemini");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<ImportItem[]>([]);
  const accept = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.(csv|xlsx|txt)$/i.test(chosen.name)) {
      toast.error("Choose a .csv, .xlsx, or .txt file.");
      return;
    }
    if (chosen.size > 10 * 1024 * 1024) {
      toast.error("Choose a file smaller than 10 MB.");
      return;
    }
    setFile(chosen);
    setPreview([]);
  };
  const analyze = async () => {
    if (!file && !text.trim()) {
      toast.error("Upload a sheet or paste a question list first.");
      return;
    }
    setLoading(true);
    try {
      let source = text;
      if (file && /\.xlsx$/i.test(file.name)) {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer());
        source +=
          "\n" +
          workbook.SheetNames.map((name) => {
            const sheet = workbook.Sheets[name];
            return sheet ? XLSX.utils.sheet_to_csv(sheet) : "";
          }).join("\n");
      } else if (file) source += "\n" + (await file.text());
      setPreview(await analyzeImport(source, provider));
    } catch {
      toast.error("Could not read that file. Try a CSV or paste your list.");
    } finally {
      setLoading(false);
    }
  };
  const editItem = (index: number, patch: Partial<ImportItem>) =>
    setPreview((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const selected = preview.filter((i) => i.selected);
  const confirm = () => {
    if (
      !selected.length ||
      selected.some(
        (i) => !i.title.trim() || !i.topic.trim() || !i.pattern.trim() || !i.subPattern.trim(),
      )
    ) {
      toast.error("Fill in each selected question’s title and pattern names.");
      return;
    }
    update((current) => {
      const next = mergeImport(current, preview);
      const last = next.questions.at(-1);
      if (last) setSelected(last.subPatternId);
      return next;
    });
    toast.success(`${selected.length} questions processed. Duplicates were skipped.`);
    void navigate({ to: "/" });
  };
  return (
    <div className="import-page">
      <div className="page-heading">
        <div>
          <h1 className="page-title flex items-center gap-3">
            <Sparkles className="ai-icon" />
            AI sheet import
          </h1>
          <p className="page-subtitle">A scattered list. A little structure. Your next quest.</p>
        </div>
        <span className="mock-badge">MOCK PREVIEW</span>
      </div>
      <div className="provider-toggle" aria-label="AI provider">
        {(["Gemini", "ChatGPT"] as const).map((p) => (
          <Button
            key={p}
            variant="ghost"
            size="sm"
            className={provider === p ? "selected-provider" : "text-muted-foreground"}
            onClick={() => setProvider(p)}
            aria-pressed={provider === p}
          >
            <Sparkles size={13} />
            {p}
          </Button>
        ))}
      </div>
      <div className="import-layout">
        <section>
          <h2 className="section-label">
            <FileSpreadsheet />
            Upload a sheet
          </h2>
          <div
            className={`upload-zone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              accept(e.dataTransfer.files[0]);
            }}
          >
            <Upload />
            {file ? (
              <>
                <p className="text-foreground break-all">{file.name}</p>
                <small>{(file.size / 1024).toFixed(1)} KB · Ready to analyze</small>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFile(null);
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                >
                  <X />
                  Remove file
                </Button>
              </>
            ) : (
              <>
                <p>Drop your question sheet here</p>
                <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                  Browse files
                </Button>
                <small>CSV, XLSX, TXT · up to 10 MB</small>
              </>
            )}
            <input
              ref={fileInput}
              type="file"
              accept=".csv,.xlsx,.txt"
              className="hidden"
              aria-label="Upload question sheet"
              onChange={(e) => accept(e.target.files?.[0])}
            />
          </div>
        </section>
        <section>
          <h2 className="section-label">
            <Link2 />
            Paste links / question list
          </h2>
          <textarea
            aria-label="Paste links or question list"
            className="import-textarea"
            placeholder={
              "https://leetcode.com/problems/two-sum/\n3. Longest Substring Without Repeating Characters\n76. Minimum Window Substring\n\nOr paste your entire question list…"
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </section>
      </div>
      <div className="import-action">
        <span className="text-[11px] text-muted-foreground flex items-center gap-2">
          <Sparkles size={13} className="ai-icon" />
          Local mock · no AI service connected
        </span>
        <Button className="ai-button" onClick={() => void analyze()} disabled={loading}>
          {loading ? <LoaderCircle className="spin" /> : <Sparkles />}
          {loading ? "Analyzing your questions…" : "Analyze & Sort by Pattern"}
          {!loading && <ArrowRight />}
        </Button>
      </div>
      {preview.length > 0 && (
        <section>
          <div className="preview-header">
            <h2 className="section-label mb-0">
              <FolderTree />
              Your import preview
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground">
              {selected.length} / {preview.length} selected
            </span>
          </div>
          {preview.map((item, index) => (
            <div key={`${item.number}-${index}`}>
              {(index === 0 || preview[index - 1]?.topic !== item.topic) && (
                <div className="preview-group">
                  <FolderTree />
                  {item.topic}
                  <span className="text-muted-foreground">/</span>
                  {item.pattern}
                  <span className="text-muted-foreground">/</span>
                  {item.subPattern}
                </div>
              )}
              <div className="import-preview-item">
                <input
                  type="checkbox"
                  checked={item.selected}
                  aria-label={`Import question ${item.number}`}
                  onChange={(e) => editItem(index, { selected: e.target.checked })}
                />
                <div>
                  <label htmlFor={`import-title-${index}`}>
                    #{item.number} · {item.difficulty}
                  </label>
                  <input
                    id={`import-title-${index}`}
                    className="text-input"
                    value={item.title}
                    onChange={(e) => editItem(index, { title: e.target.value })}
                  />
                </div>
                {(["topic", "pattern", "subPattern"] as const).map((key) => (
                  <div key={key}>
                    <label htmlFor={`${key}-${index}`}>
                      {key === "subPattern" ? "Sub-pattern" : key}
                    </label>
                    <input
                      id={`${key}-${index}`}
                      className="text-input"
                      value={item[key]}
                      onChange={(e) => editItem(index, { [key]: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="import-confirm">
            <Button onClick={confirm} disabled={!selected.length}>
              <Check />
              Confirm & Import All
              <ArrowRight />
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
