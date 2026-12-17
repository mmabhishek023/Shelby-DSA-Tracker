import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  ExternalLink,
  FileText,
  FolderPlus,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  StickyNote,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  assignResourceUnit,
  createQuickNoteResource,
  createSubject,
  createUnit,
  deleteAcademicResource,
  deleteSubject,
  deleteUnit,
  downloadAcademicFile,
  fetchAcademicsData,
  getSignedResourceUrl,
  getSignedResourceUrlsBatch,
  readCachedAcademicsData,
  renameSubject,
  renameUnit,
  updateResourceNote,
  uploadAcademicFiles,
} from '../services/academicsService';
import type {
  AcademicCategory,
  AcademicResource,
  AcademicSubject,
  AcademicUnit,
} from '../types/academics';

interface AcademicsPageProps {
  onBackToDsa: () => void;
}

const LAST_SUBJECT_KEY = 'shelby_last_academic_subject_id';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AcademicsPage({ onBackToDsa }: AcademicsPageProps) {
  const initialCache = useMemo(() => readCachedAcademicsData(), []);
  const [loading, setLoading] = useState(!initialCache);
  const [subjects, setSubjects] = useState<AcademicSubject[]>(() => initialCache?.subjects ?? []);
  const [units, setUnits] = useState<AcademicUnit[]>(() => initialCache?.units ?? []);
  const [resources, setResources] = useState<AcademicResource[]>(() => initialCache?.resources ?? []);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(() => {
    const saved = localStorage.getItem(LAST_SUBJECT_KEY);
    if (saved && initialCache?.subjects.some((s) => s.id === saved)) return saved;
    return initialCache?.subjects[0]?.id ?? null;
  });

  // Signed URL cache for thumbnails & viewers
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  // Subject CRUD UI
  const [addingSubject, setAddingSubject] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [editingSubject, setEditingSubject] = useState<{ id: string; name: string } | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  // Unit CRUD & Collapse UI
  const [addingUnit, setAddingUnit] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [editingUnit, setEditingUnit] = useState<{ id: string; name: string } | null>(null);
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);
  const [creatingModalUnit, setCreatingModalUnit] = useState(false);
  const [modalNewUnitName, setModalNewUnitName] = useState('');

  // Workspace Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AcademicCategory>('all');
  const [confirmDeleteResId, setConfirmDeleteResId] = useState<string | null>(null);

  // Upload / Quick Note Modal
  const [modalMode, setModalMode] = useState<'upload' | 'note' | null>(null);
  const [formUnitId, setFormUnitId] = useState<string>('');
  const [formCategory, setFormCategory] = useState<AcademicCategory>('notes');
  const [formTitle, setFormTitle] = useState('');
  const [formYear, setFormYear] = useState('');
  const [formNoteText, setFormNoteText] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);

  // Built-in Viewers
  const [pdfViewer, setPdfViewer] = useState<{
    resource: AcademicResource;
    url: string;
    fullscreen: boolean;
  } | null>(null);

  const [photoLightbox, setPhotoLightbox] = useState<{
    photos: AcademicResource[];
    index: number;
    zoom: number;
  } | null>(null);

  const [noteViewer, setNoteViewer] = useState<{
    resource: AcademicResource;
    title: string;
    content: string;
    year: string;
    saving: boolean;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!initialCache) setLoading(true);
    try {
      const { subjects: subs, units: fetchedUnits, resources: res } = await fetchAcademicsData();
      setSubjects(subs);
      setUnits(fetchedUnits);
      setResources(res);
      if (subs.length > 0) {
        setSelectedSubjectId((prev) => {
          if (prev && subs.some((s) => s.id === prev)) return prev;
          const saved = localStorage.getItem(LAST_SUBJECT_KEY);
          if (saved && subs.some((s) => s.id === saved)) return saved;
          return subs[0].id;
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load Academics data');
    } finally {
      setLoading(false);
    }
  }, [initialCache]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedSubjectId) {
      localStorage.setItem(LAST_SUBJECT_KEY, selectedSubjectId);
    }
  }, [selectedSubjectId]);

  const ensureSignedUrl = useCallback(
    async (filePath: string): Promise<string> => {
      if (signedUrls[filePath]) return signedUrls[filePath];
      const url = await getSignedResourceUrl(filePath);
      if (url) {
        setSignedUrls((prev) => ({ ...prev, [filePath]: url }));
      }
      return url;
    },
    [signedUrls],
  );

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [selectedSubjectId, subjects],
  );

  const subjectUnits = useMemo(
    () => (selectedSubjectId ? units.filter((u) => u.subject_id === selectedSubjectId) : []),
    [selectedSubjectId, units],
  );

  const subjectResources = useMemo(() => {
    if (!selectedSubjectId) return [];
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((r) => {
      if (r.subject_id !== selectedSubjectId) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !(r.year ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, resources, searchQuery, selectedSubjectId]);

  const unassignedResources = useMemo(
    () =>
      subjectResources.filter(
        (r) => !r.unit_id || !subjectUnits.some((u) => u.id === r.unit_id),
      ),
    [subjectResources, subjectUnits],
  );

  // Batch preload signed URLs for photo thumbnails in the active subject
  useEffect(() => {
    const missingPaths = subjectResources
      .filter((r) => r.resource_type === 'photo' && r.file_path && !signedUrls[r.file_path])
      .map((r) => r.file_path!)
      .filter(Boolean);
    if (missingPaths.length === 0) return;

    let cancelled = false;
    getSignedResourceUrlsBatch(missingPaths)
      .then((urlMap) => {
        if (!cancelled && Object.keys(urlMap).length > 0) {
          setSignedUrls((prev) => ({ ...prev, ...urlMap }));
        }
      })
      .catch(() => {
        // ignore thumbnail preload error
      });

    return () => {
      cancelled = true;
    };
  }, [signedUrls, subjectResources]);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createSubject(newSubName, newSubCode);
      setSubjects((prev) => [...prev, created]);
      setSelectedSubjectId(created.id);
      setNewSubName('');
      setNewSubCode('');
      setAddingSubject(false);
      toast.success(`Added subject "${created.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create subject');
    }
  };

  const handleRenameSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject || !editingSubject.name.trim()) return;
    try {
      await renameSubject(editingSubject.id, editingSubject.name);
      setSubjects((prev) =>
        prev.map((s) =>
          s.id === editingSubject.id ? { ...s, name: editingSubject.name.trim() } : s,
        ),
      );
      setEditingSubject(null);
      toast.success('Subject renamed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rename failed');
    }
  };

  const handleDeleteSubject = async (id: string) => {
    try {
      await deleteSubject(id);
      const nextSubs = subjects.filter((s) => s.id !== id);
      setSubjects(nextSubs);
      setUnits((prev) => prev.filter((u) => u.subject_id !== id));
      setResources((prev) => prev.filter((r) => r.subject_id !== id));
      setConfirmDeleteSubId(null);
      if (selectedSubjectId === id) {
        setSelectedSubjectId(nextSubs[0]?.id ?? null);
      }
      toast.success('Subject deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId || !newUnitName.trim()) return;
    try {
      const created = await createUnit(selectedSubjectId, newUnitName);
      setUnits((prev) => [...prev, created]);
      setNewUnitName('');
      setAddingUnit(false);
      toast.success(`Added "${created.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create unit');
    }
  };

  const handleRenameUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !editingUnit.name.trim()) return;
    try {
      await renameUnit(editingUnit.id, editingUnit.name);
      setUnits((prev) =>
        prev.map((u) => (u.id === editingUnit.id ? { ...u, name: editingUnit.name.trim() } : u)),
      );
      setEditingUnit(null);
      toast.success('Unit renamed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rename failed');
    }
  };

  const handleDeleteUnit = async (unitId: string) => {
    try {
      await deleteUnit(unitId);
      setUnits((prev) => prev.filter((u) => u.id !== unitId));
      setResources((prev) =>
        prev.map((r) => (r.unit_id === unitId ? { ...r, unit_id: null } : r)),
      );
      setConfirmDeleteUnitId(null);
      toast.success('Unit deleted (resources moved to Unassigned)');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete unit failed');
    }
  };

  const handleMoveToUnit = async (resourceId: string, unitId: string | null) => {
    try {
      await assignResourceUnit(resourceId, unitId);
      setResources((prev) =>
        prev.map((r) => (r.id === resourceId ? { ...r, unit_id: unitId } : r)),
      );
      toast.success(unitId ? 'Moved to Unit' : 'Moved to Unassigned');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Move failed');
    }
  };

  const openModal = (
    mode: 'upload' | 'note',
    options?: { unitId?: string | null; category?: AcademicCategory },
  ) => {
    setModalMode(mode);
    setFormUnitId(options?.unitId ?? '');
    setFormCategory(options?.category ?? (categoryFilter === 'pyq' ? 'pyq' : 'notes'));
    setFormTitle('');
    setFormYear('');
    setFormNoteText('');
    setSelectedFiles([]);
    setUploadProgress(null);
    setCreatingModalUnit(false);
    setModalNewUnitName('');
  };

  const handleCreateUnitInModal = async () => {
    if (!selectedSubjectId || !modalNewUnitName.trim()) return;
    try {
      const created = await createUnit(selectedSubjectId, modalNewUnitName);
      setUnits((prev) => [...prev, created]);
      setFormUnitId(created.id);
      setModalNewUnitName('');
      setCreatingModalUnit(false);
      toast.success(`Created "${created.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create unit');
    }
  };

  const handleAddMoreToStandaloneCard = async (res: AcademicResource) => {
    if (!selectedSubjectId) return;
    try {
      const existing = subjectUnits.find(
        (u) => u.name.trim().toLowerCase() === res.title.trim().toLowerCase(),
      );
      const targetUnit = existing ?? (await createUnit(selectedSubjectId, res.title));
      if (!existing) {
        setUnits((prev) => [...prev, targetUnit]);
      }
      await assignResourceUnit(res.id, targetUnit.id);
      setResources((prev) =>
        prev.map((r) => (r.id === res.id ? { ...r, unit_id: targetUnit.id } : r)),
      );
      toast.success(`Opened "${targetUnit.name}" — add more PDFs, photos, or notes`);
      openModal('upload', { unitId: targetUnit.id, category: res.category });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create unit from card');
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) return;

    setSubmitting(true);
    const targetUnitId = formUnitId || null;
    try {
      if (modalMode === 'note') {
        const created = await createQuickNoteResource({
          subjectId: selectedSubjectId,
          unitId: targetUnitId,
          category: formCategory,
          title: formTitle,
          content: formNoteText,
          year: formCategory === 'pyq' ? formYear : null,
        });
        setResources((prev) => [created, ...prev]);
        toast.success('Quick note saved');
      } else {
        if (selectedFiles.length === 0) {
          toast.error('Select at least one PDF or Image');
          setSubmitting(false);
          return;
        }
        setUploadProgress({ done: 0, total: selectedFiles.length });
        const uploaded = await uploadAcademicFiles({
          subjectId: selectedSubjectId,
          unitId: targetUnitId,
          category: formCategory,
          title: formTitle,
          year: formCategory === 'pyq' ? formYear : null,
          files: selectedFiles,
          onProgress: (done, total) => setUploadProgress({ done, total }),
        });
        setResources((prev) => [...uploaded, ...prev]);
        toast.success(`Uploaded ${uploaded.length} file${uploaded.length === 1 ? '' : 's'}`);
      }
      setModalMode(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed');
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleOpenResource = async (res: AcademicResource) => {
    if (res.resource_type === 'note') {
      setNoteViewer({
        resource: res,
        title: res.title,
        content: res.content,
        year: res.year ?? '',
        saving: false,
      });
      return;
    }

    if (!res.file_path) return;
    try {
      const url = await ensureSignedUrl(res.file_path);
      if (!url) {
        toast.error('Could not load signed file URL');
        return;
      }

      if (res.resource_type === 'pdf') {
        setPdfViewer({ resource: res, url, fullscreen: false });
      } else {
        const subjectPhotos = subjectResources.filter((r) => r.resource_type === 'photo');
        const idx = Math.max(
          0,
          subjectPhotos.findIndex((p) => p.id === res.id),
        );
        subjectPhotos.forEach((p) => {
          if (p.file_path && !signedUrls[p.file_path]) {
            void ensureSignedUrl(p.file_path);
          }
        });
        setPhotoLightbox({ photos: subjectPhotos, index: idx, zoom: 1 });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open file');
    }
  };

  const handleDeleteResource = async (res: AcademicResource) => {
    try {
      await deleteAcademicResource(res);
      setResources((prev) => prev.filter((r) => r.id !== res.id));
      setConfirmDeleteResId(null);
      toast.success('Resource deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleDownloadResource = async (res: AcademicResource) => {
    try {
      await downloadAcademicFile(res);
      toast.success('Downloading file...');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const renderResourceCard = (res: AcademicResource, showUnitAssign = false) => {
    const thumbUrl = res.file_path ? signedUrls[res.file_path] : '';
    return (
      <div
        key={res.id}
        className="group bg-white border border-slate-200 hover:border-[#1d4ed8]/50 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition flex flex-col"
      >
        {/* Preview Header */}
        <button
          type="button"
          onClick={() => handleOpenResource(res)}
          className="w-full text-left cursor-pointer"
        >
          {res.resource_type === 'photo' ? (
            <div className="h-36 bg-slate-100 border-b border-slate-200 overflow-hidden flex items-center justify-center">
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={res.title}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-103 transition duration-300"
                />
              ) : (
                <ImageIcon className="h-8 w-8 text-slate-300" />
              )}
            </div>
          ) : res.resource_type === 'pdf' ? (
            <div className="h-24 bg-gradient-to-br from-slate-50 to-blue-50/70 border-b border-slate-200 flex items-center justify-center">
              <div className="flex flex-col items-center gap-1 text-[#1e3a8a]">
                <FileText className="h-7 w-7" />
                <span className="text-[10px] font-mono uppercase tracking-wider">
                  Click to Read PDF
                </span>
              </div>
            </div>
          ) : (
            <div className="h-24 bg-slate-50 border-b border-slate-200 p-3 overflow-hidden">
              <p className="text-xs text-slate-600 line-clamp-4 whitespace-pre-wrap">
                {res.content || 'Empty note'}
              </p>
            </div>
          )}
        </button>

        {/* Card Footer */}
        <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span
                className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-md ${
                  res.resource_type === 'pdf'
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : res.resource_type === 'photo'
                      ? 'bg-blue-50 text-[#1e3a8a] border border-blue-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {res.resource_type}
              </span>
              <span className="text-[10px] font-medium uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                {res.category === 'pyq' ? 'PYQ' : 'Notes'}
              </span>
              {res.year && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#0f172a] text-white">
                  {res.year}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleOpenResource(res)}
              className="text-sm font-semibold text-[#0f172a] hover:text-[#1d4ed8] text-left line-clamp-2 cursor-pointer"
            >
              {res.title}
            </button>
          </div>

          {showUnitAssign && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <select
                  value={res.unit_id ?? ''}
                  onChange={(e) => handleMoveToUnit(res.id, e.target.value || null)}
                  aria-label="Move to Unit"
                  className="flex-1 min-w-0 rounded-lg bg-slate-50 border border-slate-200 px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-[#1d4ed8]"
                >
                  <option value="">Move to Unit...</option>
                  {subjectUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>

                {!res.unit_id && (
                  <button
                    type="button"
                    onClick={() => handleAddMoreToStandaloneCard(res)}
                    title={`Convert "${res.title}" into a Unit and add more content`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1e3a8a] hover:bg-[#1d4ed8] text-[10px] font-medium text-white shrink-0 cursor-pointer transition"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add More to This</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
            <span className="font-mono">
              {new Date(res.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>

            {confirmDeleteResId === res.id ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleDeleteResource(res)}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-medium cursor-pointer"
                >
                  Confirm?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteResId(null)}
                  className="px-1.5 py-0.5 rounded border border-slate-200 text-slate-600 text-[10px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                {res.file_path && (
                  <button
                    type="button"
                    onClick={() => handleDownloadResource(res)}
                    aria-label="Download file"
                    title="Download"
                    className="p-1.5 rounded text-slate-400 hover:text-[#1d4ed8] hover:bg-blue-50 transition cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDeleteResId(res.id)}
                  aria-label="Delete resource"
                  className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      <div className="p-3.5 border-b border-slate-200 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-[#1e3a8a]" />
          Subjects
        </span>
        <button
          type="button"
          onClick={() => setAddingSubject((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f172a] hover:bg-[#1e3a8a] text-white text-xs font-medium transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Subject
        </button>
      </div>

      {addingSubject && (
        <form onSubmit={handleCreateSubject} className="p-3 border-b border-slate-200 bg-slate-50 space-y-2">
          <input
            autoFocus
            required
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="Subject Name (e.g. DBMS, OS)"
            className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1d4ed8]"
          />
          <input
            value={newSubCode}
            onChange={(e) => setNewSubCode(e.target.value)}
            placeholder="Semester / Code (optional)"
            className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1d4ed8]"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setAddingSubject(false)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-[#1e3a8a] hover:bg-[#1d4ed8] text-xs font-medium text-white cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {subjects.length === 0 && (
          <div className="text-center py-8 px-3">
            <p className="text-xs text-slate-500 mb-2">No subjects added yet</p>
            <button
              type="button"
              onClick={() => setAddingSubject(true)}
              className="text-xs font-medium text-[#1d4ed8] hover:underline cursor-pointer"
            >
              + Add your first subject
            </button>
          </div>
        )}

        {subjects.map((sub) => {
          const count = resources.filter((r) => r.subject_id === sub.id).length;
          const isSelected = selectedSubjectId === sub.id;

          return (
            <div
              key={sub.id}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition ${
                isSelected
                  ? 'bg-[#0f172a] border-[#0f172a] text-white shadow-sm'
                  : 'bg-white border-transparent hover:bg-slate-100 text-slate-700'
              }`}
            >
              {editingSubject?.id === sub.id ? (
                <form onSubmit={handleRenameSubject} className="flex-1 flex gap-1">
                  <input
                    autoFocus
                    value={editingSubject.name}
                    onChange={(e) => setEditingSubject({ ...editingSubject, name: e.target.value })}
                    onBlur={() => setEditingSubject(null)}
                    className="w-full rounded bg-white border border-blue-500 px-2 py-0.5 text-xs text-slate-900"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedSubjectId(sub.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <p className="text-xs font-semibold truncate">{sub.name}</p>
                  {sub.code_or_semester && (
                    <p
                      className={`text-[10px] truncate ${
                        isSelected ? 'text-blue-200' : 'text-slate-400'
                      }`}
                    >
                      {sub.code_or_semester}
                    </p>
                  )}
                </button>
              )}

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                    isSelected
                      ? 'bg-white/15 text-white'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {count}
                </span>

                {confirmDeleteSubId === sub.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteSubject(sub.id)}
                      className="px-1.5 py-0.5 rounded bg-rose-600 text-[10px] text-white cursor-pointer"
                    >
                      Del
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSubId(null)}
                      className="px-1 py-0.5 rounded bg-slate-200 text-[10px] text-slate-700 cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Rename subject"
                      onClick={() => setEditingSubject({ id: sub.id, name: sub.name })}
                      className={`p-1 rounded cursor-pointer ${
                        isSelected
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete subject"
                      onClick={() => setConfirmDeleteSubId(sub.id)}
                      className={`p-1 rounded cursor-pointer ${
                        isSelected
                          ? 'text-slate-300 hover:text-rose-300'
                          : 'text-slate-400 hover:text-rose-600'
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Crisp Navy Blue Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#0f172a] text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-[#1d4ed8] flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-sm tracking-tight">Shelby</span>
          </div>

          <button
            type="button"
            onClick={onBackToDsa}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to DSA</span>
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-[#1e3a8a]" />
          <p className="text-xs font-mono">Loading Academics Hub...</p>
        </div>
      ) : (
        <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col md:flex-row gap-4 md:gap-5 items-stretch md:items-start flex-1">
          {/* Mobile Horizontal Scrollable Subjects Pill Bar (< md) */}
          <div className="md:hidden space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
              <button
                type="button"
                onClick={() => setAddingSubject((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0f172a] text-white text-xs font-medium shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Subject
              </button>
              {subjects.map((sub) => {
                const count = resources.filter((r) => r.subject_id === sub.id).length;
                const isSelected = selectedSubjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubjectId(sub.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#1e3a8a] border-[#1e3a8a] text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{sub.name}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {addingSubject && (
              <form
                onSubmit={handleCreateSubject}
                className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2"
              >
                <input
                  autoFocus
                  required
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="Subject Name (e.g. DBMS, OS)"
                  className="w-full rounded-lg bg-slate-50 border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                />
                <div className="flex gap-2">
                  <input
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    placeholder="Sem / Code (optional)"
                    className="flex-1 rounded-lg bg-slate-50 border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#1e3a8a] text-xs font-medium text-white cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Desktop Sidebar (md+) */}
          <aside className="hidden md:block w-68 lg:w-72 shrink-0 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs h-[calc(100vh-7.5rem)] min-h-[480px]">
            {renderSidebar()}
          </aside>

          {/* Main Subject Workspace */}
          <main className="flex-1 min-w-0 space-y-4">
            {selectedSubject ? (
              <>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-xl font-bold text-[#0f172a]">{selectedSubject.name}</h1>
                        {selectedSubject.code_or_semester && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-blue-50 text-[#1e3a8a] border border-blue-200">
                            {selectedSubject.code_or_semester}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {subjectUnits.length} unit{subjectUnits.length === 1 ? '' : 's'} ·{' '}
                        {subjectResources.length} resource{subjectResources.length === 1 ? '' : 's'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingUnit((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0f172a] hover:bg-[#1e3a8a] text-xs font-medium text-white shadow-xs transition cursor-pointer"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        + Add Unit
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal('upload')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1e3a8a] hover:bg-[#1d4ed8] text-xs font-medium text-white shadow-xs transition cursor-pointer"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        + Upload PDF / Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal('note')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-xs font-medium text-[#0f172a] border border-slate-300 transition cursor-pointer"
                      >
                        <StickyNote className="h-3.5 w-3.5 text-[#1e3a8a]" />
                        + Quick Note
                      </button>
                    </div>
                  </div>

                  {/* Inline Add Unit Form */}
                  {addingUnit && (
                    <form
                      onSubmit={handleCreateUnit}
                      className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <input
                        autoFocus
                        required
                        value={newUnitName}
                        onChange={(e) => setNewUnitName(e.target.value)}
                        placeholder="Unit name (e.g. Unit 1, Unit 2, Mid-Sem)..."
                        className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#1d4ed8]"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setAddingUnit(false)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-[#1e3a8a] hover:bg-[#1d4ed8] text-xs font-medium text-white cursor-pointer"
                        >
                          Create Unit
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Search + Category Tabs */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by title or PYQ year..."
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1d4ed8]"
                      />
                    </div>

                    <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 p-1 rounded-xl self-start">
                      {(['all', 'notes', 'pyq'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                            categoryFilter === cat
                              ? 'bg-[#0f172a] text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {cat === 'all' ? 'All' : cat === 'notes' ? 'Notes' : 'PYQs'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Collapsible Unit Cards */}
                <div className="space-y-4">
                  {subjectUnits.map((unit) => {
                    const unitRes = subjectResources.filter((r) => r.unit_id === unit.id);
                    const isCollapsed = Boolean(collapsedUnits[unit.id]);

                    return (
                      <section
                        key={unit.id}
                        className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
                      >
                        {/* Unit Header */}
                        <div className="px-4 py-3.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-slate-50/60">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedUnits((prev) => ({ ...prev, [unit.id]: !isCollapsed }))
                                }
                                className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-600 cursor-pointer shrink-0"
                              >
                                {isCollapsed ? (
                                  <ChevronRight className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </button>

                              {editingUnit?.id === unit.id ? (
                                <form onSubmit={handleRenameUnit} className="flex-1 max-w-xs">
                                  <input
                                    autoFocus
                                    value={editingUnit.name}
                                    onChange={(e) =>
                                      setEditingUnit({ ...editingUnit, name: e.target.value })
                                    }
                                    onBlur={() => setEditingUnit(null)}
                                    className="w-full rounded-lg bg-white border border-[#1d4ed8] px-2.5 py-1 text-xs font-semibold text-slate-900"
                                  />
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCollapsedUnits((prev) => ({
                                      ...prev,
                                      [unit.id]: !isCollapsed,
                                    }))
                                  }
                                  className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                                >
                                  <Layers className="h-4 w-4 text-[#1e3a8a] shrink-0" />
                                  <h2 className="text-sm font-bold text-[#0f172a] truncate">
                                    {unit.name}
                                  </h2>
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-blue-50 text-[#1e3a8a] border border-blue-200 shrink-0">
                                    {unitRes.length}
                                  </span>
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1 lg:hidden">
                              <button
                                type="button"
                                title="Rename unit"
                                onClick={() => setEditingUnit({ id: unit.id, name: unit.name })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#0f172a] hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete unit"
                                onClick={() => setConfirmDeleteUnitId(unit.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openModal('upload', { unitId: unit.id, category: 'notes' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1e3a8a] hover:bg-[#1d4ed8] text-white text-[11px] font-semibold shadow-xs transition cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              + Add Content
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openModal('upload', { unitId: unit.id, category: 'pyq' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f172a] hover:bg-[#1e3a8a] text-white text-[11px] font-medium transition cursor-pointer"
                            >
                              <FileText className="h-3 w-3" />
                              + Add PYQ
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openModal('note', { unitId: unit.id, category: 'notes' })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0f172a] text-[11px] font-medium transition cursor-pointer"
                            >
                              <StickyNote className="h-3 w-3 text-[#1e3a8a]" />
                              + Add Note
                            </button>

                            <div className="hidden lg:flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                title="Rename unit"
                                onClick={() => setEditingUnit({ id: unit.id, name: unit.name })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[#0f172a] hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>

                              {confirmDeleteUnitId === unit.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUnit(unit.id)}
                                    className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-medium cursor-pointer"
                                  >
                                    Del
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUnitId(null)}
                                    className="px-1.5 py-1 rounded border border-slate-300 text-[10px] text-slate-600 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  title="Delete unit"
                                  onClick={() => setConfirmDeleteUnitId(unit.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {confirmDeleteUnitId === unit.id && (
                          <div className="lg:hidden px-4 py-2 bg-rose-50 border-b border-rose-200 flex items-center justify-between text-xs">
                            <span className="text-rose-700 font-medium">Delete {unit.name}?</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteUnit(unit.id)}
                                className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-medium cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUnitId(null)}
                                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] text-slate-600 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Unit Body */}
                        {!isCollapsed && (
                          <div className="p-4">
                            {unitRes.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-6 px-4 text-center">
                                <p className="text-xs text-slate-500 mb-2">
                                  No files or notes in {unit.name} yet.
                                </p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModal('upload', { unitId: unit.id, category: 'notes' })
                                  }
                                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1d4ed8] hover:underline cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add PDF, Photos, or Notes to {unit.name}
                                </button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                                {unitRes.map((res) => renderResourceCard(res, true))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModal('upload', { unitId: unit.id, category: 'notes' })
                                  }
                                  className="min-h-[160px] rounded-2xl border-2 border-dashed border-slate-200 hover:border-[#1d4ed8] bg-slate-50/50 hover:bg-blue-50/40 flex flex-col items-center justify-center gap-2 p-4 text-slate-500 hover:text-[#1e3a8a] transition cursor-pointer"
                                >
                                  <Plus className="h-6 w-6" />
                                  <span className="text-xs font-semibold">
                                    + Add Content to {unit.name}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    PDFs, Photos, PYQs, or Notes
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </section>
                    );
                  })}

                  {/* Unassigned Resources (where unit_id is null) */}
                  {unassignedResources.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-4 w-4 text-slate-500" />
                          <h2 className="text-sm font-bold text-slate-700">
                            {subjectUnits.length > 0 ? 'Unassigned Resources' : 'All Resources'}
                          </h2>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                            {unassignedResources.length}
                          </span>
                        </div>
                      </div>
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {unassignedResources.map((res) => renderResourceCard(res, true))}
                      </div>
                    </section>
                  )}

                  {subjectUnits.length === 0 && unassignedResources.length === 0 && (
                    <div className="bg-white border border-slate-200 border-dashed rounded-2xl p-12 text-center space-y-3">
                      <GraduationCap className="h-9 w-9 text-[#1e3a8a]/50 mx-auto" />
                      <p className="text-sm font-semibold text-slate-800">
                        Organize {selectedSubject.name} into Units
                      </p>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        Create Units (like Unit 1, Unit 2, Mid-Sem) or upload PDFs, Photos, and Quick Notes directly.
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white border border-slate-200 border-dashed rounded-2xl p-12 text-center space-y-3">
                <BookOpen className="h-9 w-9 text-[#1e3a8a]/50 mx-auto" />
                <h2 className="text-base font-bold text-[#0f172a]">Welcome to Shelby Academics</h2>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Create your first subject (e.g., MLT, DBMS, OS) to organize Units, Notes, PYQs, PDFs, and Photos.
                </p>
                <button
                  type="button"
                  onClick={() => setAddingSubject(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] hover:bg-[#1e3a8a] text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add First Subject
                </button>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Upload PDF/Photo OR Add Quick Note Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[#0f172a]">
                {modalMode === 'upload' ? 'Upload PDF / Photos' : 'Add Quick Note'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-600">Unit</label>
                    <button
                      type="button"
                      onClick={() => setCreatingModalUnit((v) => !v)}
                      className="text-[11px] font-medium text-[#1d4ed8] hover:underline cursor-pointer"
                    >
                      {creatingModalUnit ? 'Cancel' : '+ New Unit'}
                    </button>
                  </div>
                  {creatingModalUnit ? (
                    <div className="flex gap-1.5">
                      <input
                        autoFocus
                        value={modalNewUnitName}
                        onChange={(e) => setModalNewUnitName(e.target.value)}
                        placeholder="e.g. Unit 1"
                        className="flex-1 min-w-0 rounded-xl bg-slate-50 border border-[#1d4ed8] px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleCreateUnitInModal}
                        className="px-2.5 py-1.5 rounded-xl bg-[#1e3a8a] text-white text-xs font-medium cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      value={formUnitId}
                      onChange={(e) => setFormUnitId(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    >
                      <option value="">All Resources / No Unit</option>
                      {subjectUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as AcademicCategory)}
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="notes">Notes</option>
                    <option value="pyq">PYQ</option>
                  </select>
                </div>
              </div>

              {formCategory === 'pyq' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Year (optional)
                  </label>
                  <input
                    value={formYear}
                    onChange={(e) => setFormYear(e.target.value)}
                    placeholder="e.g. 2024"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Title {modalMode === 'upload' ? '(optional — defaults to filename)' : ''}
                </label>
                <input
                  required={modalMode === 'note'}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={
                    modalMode === 'upload' ? 'e.g. Unit 1 Lecture Slides' : 'e.g. Deadlock Conditions'
                  }
                  className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {modalMode === 'note' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Note Content</label>
                  <textarea
                    required
                    rows={5}
                    value={formNoteText}
                    onChange={(e) => setFormNoteText(e.target.value)}
                    placeholder="Write key definitions, formulas, or exam points..."
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="academics-file-input"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const files = Array.from(e.dataTransfer.files ?? []);
                      if (files.length > 0) setSelectedFiles(files);
                    }}
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition cursor-pointer ${
                      dragActive
                        ? 'border-[#1d4ed8] bg-blue-50'
                        : 'border-slate-300 hover:border-[#1d4ed8] bg-slate-50'
                    }`}
                  >
                    <UploadCloud className="h-7 w-7 text-[#1e3a8a] mb-1.5" />
                    <p className="text-xs font-medium text-slate-800">
                      {selectedFiles.length > 0
                        ? `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} selected`
                        : 'Tap to choose PDFs or Photos'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Accepts .pdf, .png, .jpg, .jpeg, .webp, .heic
                    </p>
                  </label>
                  <input
                    id="academics-file-input"
                    type="file"
                    multiple
                    accept="application/pdf,image/*,.pdf,.png,.jpg,.jpeg,.webp,.heic,.heif"
                    className="sr-only"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length > 0) setSelectedFiles(files);
                      e.target.value = '';
                    }}
                  />

                  {selectedFiles.length > 0 && (
                    <ul className="mt-2.5 max-h-28 overflow-y-auto space-y-1 text-left">
                      {selectedFiles.map((f, idx) => (
                        <li
                          key={`${f.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700"
                        >
                          <span className="truncate font-medium">{f.name}</span>
                          <span className="font-mono text-slate-400 shrink-0">
                            {formatFileSize(f.size)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {uploadProgress && (
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-slate-600">
                        <span>
                          Uploading {uploadProgress.done}/{uploadProgress.total}...
                        </span>
                        <span>
                          {Math.round((uploadProgress.done / uploadProgress.total) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-[#1d4ed8] transition-all"
                          style={{
                            width: `${Math.round((uploadProgress.done / uploadProgress.total) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] hover:bg-[#1e3a8a] disabled:opacity-50 text-xs font-medium text-white cursor-pointer"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {submitting && uploadProgress
                    ? `Uploading ${uploadProgress.done}/${uploadProgress.total}...`
                    : modalMode === 'upload'
                      ? 'Upload & Save'
                      : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Built-In In-Site PDF Reader Modal (Full-screen on mobile) */}
      {pdfViewer && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-5">
          <div
            className={`bg-white border-0 sm:border border-slate-200 shadow-2xl flex flex-col overflow-hidden transition-all ${
              pdfViewer.fullscreen
                ? 'w-full h-full rounded-none'
                : 'w-full h-full sm:h-[88vh] sm:max-w-5xl rounded-none sm:rounded-2xl'
            }`}
          >
            <div className="px-4 py-3 bg-[#0f172a] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-blue-300 shrink-0" />
                <span className="text-sm font-semibold truncate">{pdfViewer.resource.title}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPdfViewer((prev) => (prev ? { ...prev, fullscreen: !prev.fullscreen } : null))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer"
                >
                  {pdfViewer.fullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {pdfViewer.fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  </span>
                </button>
                <a
                  href={pdfViewer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleDownloadResource(pdfViewer.resource)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1d4ed8] hover:bg-blue-600 text-xs cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPdfViewer(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={pdfViewer.url}
              title={pdfViewer.resource.title}
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Built-In Photo Lightbox Viewer */}
      {photoLightbox && (() => {
        const currentPhoto = photoLightbox.photos[photoLightbox.index];
        const url = currentPhoto?.file_path ? signedUrls[currentPhoto.file_path] : '';
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col">
            <div className="px-4 py-3 flex items-center justify-between text-white border-b border-white/10">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{currentPhoto?.title}</p>
                <p className="text-[11px] font-mono text-slate-400">
                  {photoLightbox.index + 1} / {photoLightbox.photos.length}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPhotoLightbox((prev) =>
                      prev ? { ...prev, zoom: Math.max(0.5, Number((prev.zoom - 0.25).toFixed(2))) } : null,
                    )
                  }
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono px-2">
                  {Math.round(photoLightbox.zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPhotoLightbox((prev) =>
                      prev ? { ...prev, zoom: Math.min(2.5, Number((prev.zoom + 0.25).toFixed(2))) } : null,
                    )
                  }
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                {currentPhoto && (
                  <button
                    type="button"
                    onClick={() => handleDownloadResource(currentPhoto)}
                    aria-label="Download photo"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPhotoLightbox(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 relative flex items-center justify-center overflow-auto p-4">
              {photoLightbox.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setPhotoLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.photos.length) % prev.photos.length,
                            zoom: 1,
                          }
                        : null,
                    )
                  }
                  className="absolute left-4 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {url ? (
                <img
                  src={url}
                  alt={currentPhoto?.title}
                  style={{ transform: `scale(${photoLightbox.zoom})` }}
                  className="max-h-[80vh] max-w-full object-contain rounded-lg transition-transform duration-150"
                />
              ) : (
                <Loader2 className="h-8 w-8 animate-spin text-white" />
              )}

              {photoLightbox.photos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setPhotoLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index + 1) % prev.photos.length, zoom: 1 }
                        : null,
                    )
                  }
                  className="absolute right-4 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Quick Note Reader / Editor Modal */}
      {noteViewer && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[#0f172a]">Edit Note</h2>
              <button
                type="button"
                onClick={() => setNoteViewer(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              value={noteViewer.title}
              onChange={(e) => setNoteViewer({ ...noteViewer, title: e.target.value })}
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900"
            />
            {noteViewer.resource.category === 'pyq' && (
              <input
                value={noteViewer.year}
                onChange={(e) => setNoteViewer({ ...noteViewer, year: e.target.value })}
                placeholder="Year (optional)"
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            )}
            <textarea
              rows={7}
              value={noteViewer.content}
              onChange={(e) => setNoteViewer({ ...noteViewer, content: e.target.value })}
              className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteViewer(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={noteViewer.saving}
                onClick={async () => {
                  setNoteViewer({ ...noteViewer, saving: true });
                  try {
                    const updated = await updateResourceNote(noteViewer.resource.id, {
                      title: noteViewer.title,
                      content: noteViewer.content,
                      year: noteViewer.year,
                    });
                    setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
                    setNoteViewer(null);
                    toast.success('Note updated');
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Save failed');
                    setNoteViewer({ ...noteViewer, saving: false });
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f172a] hover:bg-[#1e3a8a] text-xs font-medium text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
