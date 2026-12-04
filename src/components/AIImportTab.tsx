import { useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { motion } from 'framer-motion';
import { CheckCircle2, FileSpreadsheet, RotateCcw, Sparkles, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { useDsa } from '../context/DsaContext';
import type { AIAnalysisResult, AIProvider, Difficulty } from '../types/dsa';

interface AIImportTabProps {
  onImportComplete: () => void;
}

export function AIImportTab({ onImportComplete }: AIImportTabProps) {
  const { analyzeDsaSheet, confirmBulkImport } = useDsa();
  const [step, setStep] = useState<'input' | 'analyzing' | 'preview'>('input');
  const [provider, setProvider] = useState<AIProvider>('gemini');
  const [rawContent, setRawContent] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    const ext = file.name.split('.').pop()?.toLowerCase();

    try {
      if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const csv = XLSX.utils.sheet_to_csv(firstSheet);
        setRawContent(csv);
        toast.success(`Parsed ${file.name}`);
      } else if (ext === 'csv') {
        const text = await file.text();
        const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
        const normalized = parsed.data.map((row) => row.join(', ')).join('\n');
        setRawContent(normalized);
        toast.success(`Parsed ${file.name}`);
      } else {
        const text = await file.text();
        setRawContent(text);
        toast.success(`Loaded ${file.name}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to read file');
    }
  };

  const handleAnalyze = async () => {
    if (!rawContent.trim()) {
      toast.error('Upload a file or paste DSA links/problems first');
      return;
    }
    setStep('analyzing');
    try {
      const result = await analyzeDsaSheet(rawContent, provider);
      const normalized: AIAnalysisResult = {
        topics: (result.topics ?? []).map((t) => ({
          ...t,
          selected: true,
          patterns: (t.patterns ?? []).map((p) => ({
            ...p,
            selected: true,
            sub_patterns: (p.sub_patterns ?? []).map((sp) => ({
              ...sp,
              selected: true,
              questions: (sp.questions ?? []).map((q) => ({ ...q, selected: true })),
            })),
          })),
        })),
      };
      setAnalysis(normalized);
      setStep('preview');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI analysis failed');
      setStep('input');
    }
  };

  const handleConfirmImport = async () => {
    if (!analysis) return;
    setImporting(true);
    try {
      const { topicsAdded, questionsAdded } = await confirmBulkImport(analysis);
      toast.success(`Imported ${questionsAdded} problems (${topicsAdded} new topics)`);
      setStep('input');
      setRawContent('');
      setFileName(null);
      setAnalysis(null);
      onImportComplete();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            AI Sheet Importer
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Upload any CSV, Excel sheet, or list of LeetCode URLs and organize it into Topic → Pattern → Sub-Pattern.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-[#111114] border border-zinc-800 self-start">
          <button
            type="button"
            onClick={() => setProvider('gemini')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              provider === 'gemini'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Gemini 2.5 Flash
          </button>
          <button
            type="button"
            onClick={() => setProvider('openai')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              provider === 'openai'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            ChatGPT (4o-mini)
          </button>
        </div>
      </div>

      {step === 'input' && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#111114] border border-zinc-800 rounded-2xl p-5 space-y-5"
        >
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
              dragActive
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-zinc-800 hover:border-zinc-700 bg-zinc-950/60'
            }`}
          >
            <UploadCloud className="h-8 w-8 text-indigo-400 mb-2" />
            <p className="text-sm font-medium text-zinc-200">
              {fileName ? `Loaded: ${fileName}` : 'Drop your DSA sheet (.csv, .xlsx, .txt) here'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">or click to browse from your computer</p>
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </label>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-400 flex items-center gap-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Or paste LeetCode links / problem list
              </label>
              <button
                type="button"
                onClick={() =>
                  setRawContent(
                    'https://leetcode.com/problems/contains-duplicate/\nhttps://leetcode.com/problems/product-of-array-except-self/\nhttps://leetcode.com/problems/trapping-rain-water/\nhttps://leetcode.com/problems/number-of-islands/',
                  )
                }
                className="text-[11px] text-indigo-400 hover:underline cursor-pointer"
              >
                Load sample links
              </button>
            </div>
            <textarea
              rows={6}
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              placeholder="Paste CSV rows, Striver/NeetCode links, or problem numbers & titles..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs font-mono text-zinc-200 placeholder:font-sans placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleAnalyze}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Analyze with {provider === 'gemini' ? 'Gemini' : 'ChatGPT'}
            </button>
          </div>
        </motion.div>
      )}

      {step === 'analyzing' && (
        <div className="bg-[#111114] border border-indigo-500/30 rounded-2xl p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center animate-pulse">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-100">Structuring your DSA curriculum...</p>
              <p className="text-xs text-zinc-400">
                Extracting LeetCode numbers, difficulties, and Topic → Pattern → Sub-Pattern hierarchy
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-zinc-900/80 border border-zinc-800 animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {step === 'preview' && analysis && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#111114] border border-zinc-800 rounded-2xl p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Review &amp; Edit Extracted Tree</h2>
              <p className="text-xs text-zinc-400">
                Matching Topic, Pattern, and Sub-Pattern names will be merged into your existing workspace.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep('input')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 text-xs text-zinc-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-xs font-medium text-white shadow-md cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {importing ? 'Importing...' : 'Confirm & Import All'}
              </button>
            </div>
          </div>

          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
            {analysis.topics.map((topic, tIdx) => (
              <div key={tIdx} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={topic.selected !== false}
                    onChange={(e) => {
                      const next = structuredClone(analysis);
                      next.topics[tIdx].selected = e.target.checked;
                      setAnalysis(next);
                    }}
                    className="accent-indigo-500"
                  />
                  <input
                    value={topic.name}
                    onChange={(e) => {
                      const next = structuredClone(analysis);
                      next.topics[tIdx].name = e.target.value;
                      setAnalysis(next);
                    }}
                    className="bg-transparent border-b border-transparent focus:border-indigo-500 text-sm font-semibold text-zinc-100 focus:outline-none px-1"
                  />
                </div>

                <div className="pl-5 space-y-3">
                  {topic.patterns.map((pattern, pIdx) => (
                    <div key={pIdx} className="space-y-2 border-l border-zinc-800 pl-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={pattern.selected !== false}
                          onChange={(e) => {
                            const next = structuredClone(analysis);
                            next.topics[tIdx].patterns[pIdx].selected = e.target.checked;
                            setAnalysis(next);
                          }}
                          className="accent-indigo-500"
                        />
                        <input
                          value={pattern.name}
                          onChange={(e) => {
                            const next = structuredClone(analysis);
                            next.topics[tIdx].patterns[pIdx].name = e.target.value;
                            setAnalysis(next);
                          }}
                          className="bg-transparent border-b border-transparent focus:border-indigo-500 text-xs font-medium text-zinc-200 focus:outline-none px-1"
                        />
                      </div>

                      {pattern.sub_patterns.map((sp, spIdx) => (
                        <div key={spIdx} className="pl-4 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={sp.selected !== false}
                              onChange={(e) => {
                                const next = structuredClone(analysis);
                                next.topics[tIdx].patterns[pIdx].sub_patterns[spIdx].selected =
                                  e.target.checked;
                                setAnalysis(next);
                              }}
                              className="accent-indigo-500"
                            />
                            <input
                              value={sp.name}
                              onChange={(e) => {
                                const next = structuredClone(analysis);
                                next.topics[tIdx].patterns[pIdx].sub_patterns[spIdx].name =
                                  e.target.value;
                                setAnalysis(next);
                              }}
                              className="bg-transparent border-b border-transparent focus:border-indigo-500 text-xs text-zinc-300 focus:outline-none px-1"
                            />
                          </div>

                          <div className="pl-5 space-y-1">
                            {sp.questions.map((q, qIdx) => (
                              <div
                                key={qIdx}
                                className="flex flex-wrap items-center gap-2 bg-[#111114] border border-zinc-800/80 rounded-lg px-2.5 py-1.5 text-xs"
                              >
                                <input
                                  type="checkbox"
                                  checked={q.selected !== false}
                                  onChange={(e) => {
                                    const next = structuredClone(analysis);
                                    next.topics[tIdx].patterns[pIdx].sub_patterns[spIdx].questions[
                                      qIdx
                                    ].selected = e.target.checked;
                                    setAnalysis(next);
                                  }}
                                  className="accent-indigo-500"
                                />
                                <span className="font-mono text-zinc-400">#{q.leetcode_no}</span>
                                <input
                                  value={q.title}
                                  onChange={(e) => {
                                    const next = structuredClone(analysis);
                                    next.topics[tIdx].patterns[pIdx].sub_patterns[spIdx].questions[
                                      qIdx
                                    ].title = e.target.value;
                                    setAnalysis(next);
                                  }}
                                  className="flex-1 min-w-[140px] bg-transparent text-zinc-200 focus:outline-none"
                                />
                                <select
                                  value={q.difficulty}
                                  onChange={(e) => {
                                    const next = structuredClone(analysis);
                                    next.topics[tIdx].patterns[pIdx].sub_patterns[spIdx].questions[
                                      qIdx
                                    ].difficulty = e.target.value as Difficulty;
                                    setAnalysis(next);
                                  }}
                                  className="bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-[11px] text-zinc-300"
                                >
                                  <option value="Easy">Easy</option>
                                  <option value="Medium">Medium</option>
                                  <option value="Hard">Hard</option>
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
