import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AcademicCategory,
  AcademicResource,
  AcademicResourceType,
  AcademicSubject,
  AcademicUnit,
} from '../types/academics';

const BUCKET = 'academic-files';
const LOCAL_KEY = 'shelby_academics_local_v2';
const SWR_CACHE_KEY = 'shelby_academics_swr_cache_v1';

interface LocalAcademicsStore {
  subjects: AcademicSubject[];
  units: AcademicUnit[];
  resources: AcademicResource[];
  localUrls: Record<string, string>;
}

export interface AcademicsSnapshot {
  subjects: AcademicSubject[];
  units: AcademicUnit[];
  resources: AcademicResource[];
}

function readLocalStore(): LocalAcademicsStore {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAcademicsStore;
      return {
        subjects: parsed.subjects ?? [],
        units: parsed.units ?? [],
        resources: parsed.resources ?? [],
        localUrls: parsed.localUrls ?? {},
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return { subjects: [], units: [], resources: [], localUrls: {} };
}

function writeLocalStore(store: LocalAcademicsStore) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
}

function useLocalFallback(): boolean {
  return !isSupabaseConfigured || !supabase;
}

export function readCachedAcademicsData(): AcademicsSnapshot | null {
  try {
    if (useLocalFallback()) {
      const local = readLocalStore();
      return { subjects: local.subjects, units: local.units, resources: local.resources };
    }
    const raw = localStorage.getItem(SWR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AcademicsSnapshot;
    if (Array.isArray(parsed.subjects) && Array.isArray(parsed.resources)) {
      return {
        subjects: parsed.subjects,
        units: parsed.units ?? [],
        resources: parsed.resources,
      };
    }
  } catch {
    // ignore cache parse errors
  }
  return null;
}

export function writeCachedAcademicsData(snapshot: AcademicsSnapshot): void {
  try {
    localStorage.setItem(SWR_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx === -1) return '';
  return fileName.slice(idx).toLowerCase();
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim() !== '') return file.type;
  const ext = getExtension(file.name);
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.heic':
      return 'image/heic';
    case '.heif':
      return 'image/heif';
    default:
      return 'application/octet-stream';
  }
}

function sanitizeFileName(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  const rawBase = dotIdx === -1 ? fileName : fileName.slice(0, dotIdx);
  const rawExt = dotIdx === -1 ? '' : fileName.slice(dotIdx).toLowerCase();

  const safeBase = rawBase.replace(/[^a-zA-Z0-9.-]/g, '_') || 'file';
  const safeExt = rawExt.replace(/[^a-z0-9.]/g, '');
  return `${safeBase}${safeExt}`;
}

async function compressLargeImageIfNeeded(
  file: File,
  mimeType: string,
): Promise<{ blob: Blob; contentType: string; fileName: string }> {
  const ext = getExtension(file.name);
  const isPdf = mimeType === 'application/pdf' || ext === '.pdf';
  const isHeic = mimeType.includes('heic') || mimeType.includes('heif') || ext === '.heic' || ext === '.heif';
  const isImage = mimeType.startsWith('image/');

  if (isPdf || isHeic || !isImage || file.size <= 2 * 1024 * 1024) {
    return { blob: file, contentType: mimeType, fileName: file.name };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      image.src = url;
    });

    const maxWidth = 1920;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetW = Math.round(img.width * scale);
    const targetH = Math.round(img.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, contentType: mimeType, fileName: file.name };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressedBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );
    if (!compressedBlob || compressedBlob.size >= file.size) {
      return { blob: file, contentType: mimeType, fileName: file.name };
    }

    const base = file.name.replace(/\.[^/.]+$/, '');
    return {
      blob: compressedBlob,
      contentType: 'image/jpeg',
      fileName: `${base}.jpg`,
    };
  } catch {
    return { blob: file, contentType: mimeType, fileName: file.name };
  }
}

export async function fetchAcademicsData(): Promise<AcademicsSnapshot> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    return { subjects: store.subjects, units: store.units, resources: store.resources };
  }

  const [subRes, unitRes, resRes] = await Promise.all([
    supabase.from('academic_subjects').select('*').order('created_at', { ascending: true }),
    supabase.from('academic_units').select('*').order('created_at', { ascending: true }),
    supabase.from('academic_resources').select('*').order('created_at', { ascending: false }),
  ]);

  if (subRes.error) throw new Error(subRes.error.message);
  if (resRes.error) throw new Error(resRes.error.message);

  const units = unitRes.error ? [] : ((unitRes.data ?? []) as AcademicUnit[]);
  const snapshot: AcademicsSnapshot = {
    subjects: (subRes.data ?? []) as AcademicSubject[],
    units,
    resources: (resRes.data ?? []) as AcademicResource[],
  };
  writeCachedAcademicsData(snapshot);
  return snapshot;
}

// --- Subjects ---
export async function createSubject(
  name: string,
  codeOrSemester: string,
): Promise<AcademicSubject> {
  const trimmedName = name.trim();
  const trimmedCode = codeOrSemester.trim();
  if (!trimmedName) throw new Error('Subject name is required');

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const subject: AcademicSubject = {
      id: crypto.randomUUID(),
      name: trimmedName,
      code_or_semester: trimmedCode,
      created_at: new Date().toISOString(),
    };
    writeLocalStore({ ...store, subjects: [...store.subjects, subject] });
    return subject;
  }

  const { data, error } = await supabase
    .from('academic_subjects')
    .insert({ name: trimmedName, code_or_semester: trimmedCode })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as AcademicSubject;
}

export async function renameSubject(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      subjects: store.subjects.map((s) => (s.id === id ? { ...s, name: trimmed } : s)),
    });
    return;
  }

  const { error } = await supabase.from('academic_subjects').update({ name: trimmed }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteSubject(id: string): Promise<void> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      subjects: store.subjects.filter((s) => s.id !== id),
      units: store.units.filter((u) => u.subject_id !== id),
      resources: store.resources.filter((r) => r.subject_id !== id),
    });
    return;
  }

  const { data: subjectResources } = await supabase
    .from('academic_resources')
    .select('file_path')
    .eq('subject_id', id);

  const paths = (subjectResources ?? [])
    .map((r: { file_path: string | null }) => r.file_path)
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await supabase.storage.from(BUCKET).remove(paths);
  }

  const { error } = await supabase.from('academic_subjects').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Units ---
export async function getUnits(subjectId: string): Promise<AcademicUnit[]> {
  if (useLocalFallback() || !supabase) {
    return readLocalStore().units.filter((u) => u.subject_id === subjectId);
  }
  const { data, error } = await supabase
    .from('academic_units')
    .select('*')
    .eq('subject_id', subjectId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as AcademicUnit[];
}

export async function createUnit(subjectId: string, name: string): Promise<AcademicUnit> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Unit name is required');

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const unit: AcademicUnit = {
      id: crypto.randomUUID(),
      subject_id: subjectId,
      name: trimmed,
      created_at: new Date().toISOString(),
    };
    writeLocalStore({ ...store, units: [...store.units, unit] });
    return unit;
  }

  const { data, error } = await supabase
    .from('academic_units')
    .insert({ subject_id: subjectId, name: trimmed })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as AcademicUnit;
}

export async function renameUnit(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      units: store.units.map((u) => (u.id === id ? { ...u, name: trimmed } : u)),
    });
    return;
  }

  const { error } = await supabase.from('academic_units').update({ name: trimmed }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteUnit(id: string): Promise<void> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      units: store.units.filter((u) => u.id !== id),
      resources: store.resources.map((r) => (r.unit_id === id ? { ...r, unit_id: null } : r)),
    });
    return;
  }

  const { error } = await supabase.from('academic_units').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// --- Resources (Notes, PDFs, Photos) ---
export async function createQuickNoteResource(input: {
  subjectId: string;
  unitId?: string | null;
  category: AcademicCategory;
  title: string;
  content: string;
  year?: string | null;
}): Promise<AcademicResource> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) throw new Error('Title is required');
  const unitId = input.unitId ?? null;

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const resource: AcademicResource = {
      id: crypto.randomUUID(),
      subject_id: input.subjectId,
      unit_id: unitId,
      category: input.category,
      resource_type: 'note',
      title: trimmedTitle,
      content: input.content.trim(),
      year: input.year?.trim() || null,
      file_path: null,
      file_name: null,
      mime_type: null,
      created_at: new Date().toISOString(),
    };
    writeLocalStore({ ...store, resources: [resource, ...store.resources] });
    return resource;
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    throw new Error('Session expired — please sign in again');
  }

  const { data, error } = await supabase
    .from('academic_resources')
    .insert({
      subject_id: input.subjectId,
      unit_id: unitId,
      category: input.category,
      resource_type: 'note',
      title: trimmedTitle,
      content: input.content.trim(),
      year: input.year?.trim() || null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as AcademicResource;
}

export const createNote = createQuickNoteResource;

export async function uploadAcademicFiles(input: {
  subjectId: string;
  unitId?: string | null;
  category: AcademicCategory;
  title: string;
  year?: string | null;
  files: File[];
  onProgress?: (completed: number, total: number) => void;
}): Promise<AcademicResource[]> {
  if (!useLocalFallback() && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      throw new Error('Session expired — please sign in again');
    }
  }

  const created: AcademicResource[] = [];
  const unitId = input.unitId ?? null;

  for (let i = 0; i < input.files.length; i++) {
    const rawFile = input.files[i];
    const inferredMime = inferMimeType(rawFile);
    const { blob, contentType, fileName } = await compressLargeImageIfNeeded(rawFile, inferredMime);

    const isPdf = contentType === 'application/pdf' || getExtension(fileName) === '.pdf';
    const resourceType: AcademicResourceType = isPdf ? 'pdf' : 'photo';
    const baseTitle = input.title.trim() || rawFile.name.replace(/\.[^/.]+$/, '');
    const finalTitle =
      input.files.length > 1 && input.title.trim() ? `${baseTitle} (${i + 1})` : baseTitle;

    const cleanName = sanitizeFileName(fileName);
    const rand = Math.random().toString(36).slice(2, 8);
    const filePath = `${input.subjectId}/${Date.now()}-${rand}-${cleanName}`;

    if (useLocalFallback() || !supabase) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.readAsDataURL(blob);
      });
      const store = readLocalStore();
      const resource: AcademicResource = {
        id: crypto.randomUUID(),
        subject_id: input.subjectId,
        unit_id: unitId,
        category: input.category,
        resource_type: resourceType,
        title: finalTitle,
        content: '',
        year: input.year?.trim() || null,
        file_path: filePath,
        file_name: cleanName,
        mime_type: contentType,
        created_at: new Date().toISOString(),
      };
      store.resources = [resource, ...store.resources];
      store.localUrls[filePath] = dataUrl;
      writeLocalStore(store);
      created.push(resource);
    } else {
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, blob, {
        contentType,
        upsert: false,
      });
      if (uploadError) throw new Error(uploadError.message);

      const { data, error: dbError } = await supabase
        .from('academic_resources')
        .insert({
          subject_id: input.subjectId,
          unit_id: unitId,
          category: input.category,
          resource_type: resourceType,
          title: finalTitle,
          content: '',
          year: input.year?.trim() || null,
          file_path: filePath,
          file_name: cleanName,
          mime_type: contentType,
        })
        .select()
        .single();

      if (dbError) {
        await supabase.storage.from(BUCKET).remove([filePath]);
        throw new Error(dbError.message);
      }
      created.push(data as AcademicResource);
    }

    input.onProgress?.(i + 1, input.files.length);
  }

  return created;
}

export const uploadResource = uploadAcademicFiles;

export async function assignResourceUnit(
  resourceId: string,
  unitId: string | null,
): Promise<void> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      resources: store.resources.map((r) => (r.id === resourceId ? { ...r, unit_id: unitId } : r)),
    });
    return;
  }

  const { error } = await supabase
    .from('academic_resources')
    .update({ unit_id: unitId })
    .eq('id', resourceId);
  if (error) throw new Error(error.message);
}

export async function updateResourceNote(
  id: string,
  updates: { title: string; content: string; year?: string | null },
): Promise<AcademicResource> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    let updatedItem: AcademicResource | null = null;
    const next = store.resources.map((r) => {
      if (r.id !== id) return r;
      updatedItem = {
        ...r,
        title: updates.title.trim(),
        content: updates.content.trim(),
        year: updates.year?.trim() || null,
      };
      return updatedItem;
    });
    writeLocalStore({ ...store, resources: next });
    if (!updatedItem) throw new Error('Resource not found');
    return updatedItem;
  }

  const { data, error } = await supabase
    .from('academic_resources')
    .update({
      title: updates.title.trim(),
      content: updates.content.trim(),
      year: updates.year?.trim() || null,
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as AcademicResource;
}

export async function deleteAcademicResource(resource: AcademicResource): Promise<void> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    if (resource.file_path) {
      delete store.localUrls[resource.file_path];
    }
    writeLocalStore({
      ...store,
      resources: store.resources.filter((r) => r.id !== resource.id),
    });
    return;
  }

  if (resource.file_path) {
    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove([resource.file_path]);
    if (storageError) throw new Error(storageError.message);
  }

  const { error } = await supabase.from('academic_resources').delete().eq('id', resource.id);
  if (error) throw new Error(error.message);
}

export async function getSignedResourceUrl(filePath: string): Promise<string> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    return store.localUrls[filePath] ?? '';
  }

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(filePath, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function getSignedResourceUrlsBatch(
  filePaths: string[],
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(filePaths.filter(Boolean)));
  if (unique.length === 0) return {};

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const map: Record<string, string> = {};
    for (const p of unique) {
      if (store.localUrls[p]) map[p] = store.localUrls[p];
    }
    return map;
  }

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unique, 3600);
  if (error) throw new Error(error.message);

  const map: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}

export async function downloadAcademicFile(resource: AcademicResource): Promise<void> {
  if (!resource.file_path) {
    throw new Error('No file attached to this resource');
  }

  const extFromPath = getExtension(resource.file_name || resource.file_path);
  const fallbackExt = resource.resource_type === 'pdf' ? '.pdf' : '.png';
  const ext = extFromPath || fallbackExt;
  const cleanTitle = resource.title.trim().replace(/[^a-zA-Z0-9._-]/g, '_') || 'shelby-file';
  const cleanFilename = cleanTitle.toLowerCase().endsWith(ext) ? cleanTitle : `${cleanTitle}${ext}`;

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const localUrl = store.localUrls[resource.file_path];
    if (!localUrl) throw new Error('File not found in local storage');
    const a = document.createElement('a');
    a.href = localUrl;
    a.download = cleanFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(resource.file_path, 300, { download: cleanFilename });
  if (error) throw new Error(error.message);

  const downloadUrl = data.signedUrl;

  try {
    const res = await fetch(downloadUrl);
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = cleanFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
  } catch {
    // Fallback for iOS Safari or restricted blob downloads
    window.open(downloadUrl, '_blank', 'noopener,noreferrer');
  }
}
