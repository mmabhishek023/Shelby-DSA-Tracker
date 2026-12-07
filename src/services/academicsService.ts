import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AcademicCategory,
  AcademicResource,
  AcademicResourceType,
  AcademicSubject,
} from '../types/academics';

const BUCKET = 'academic-files';
const LOCAL_KEY = 'shelby_academics_local_v1';

interface LocalAcademicsStore {
  subjects: AcademicSubject[];
  resources: AcademicResource[];
  localUrls: Record<string, string>;
}

function readLocalStore(): LocalAcademicsStore {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAcademicsStore;
      return {
        subjects: parsed.subjects ?? [],
        resources: parsed.resources ?? [],
        localUrls: parsed.localUrls ?? {},
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return { subjects: [], resources: [], localUrls: {} };
}

function writeLocalStore(store: LocalAcademicsStore) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
}

function useLocalFallback(): boolean {
  return !isSupabaseConfigured || !supabase;
}

export async function fetchAcademicsData(): Promise<{
  subjects: AcademicSubject[];
  resources: AcademicResource[];
}> {
  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    return { subjects: store.subjects, resources: store.resources };
  }

  const [subRes, resRes] = await Promise.all([
    supabase.from('academic_subjects').select('*').order('created_at', { ascending: true }),
    supabase.from('academic_resources').select('*').order('created_at', { ascending: false }),
  ]);

  if (subRes.error) throw new Error(subRes.error.message);
  if (resRes.error) throw new Error(resRes.error.message);

  return {
    subjects: (subRes.data ?? []) as AcademicSubject[],
    resources: (resRes.data ?? []) as AcademicResource[],
  };
}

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
      resources: store.resources.filter((r) => r.subject_id !== id),
    });
    return;
  }

  // Remove any stored files for this subject first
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

export async function createQuickNoteResource(input: {
  subjectId: string;
  category: AcademicCategory;
  title: string;
  content: string;
  year?: string | null;
}): Promise<AcademicResource> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) throw new Error('Title is required');

  if (useLocalFallback() || !supabase) {
    const store = readLocalStore();
    const resource: AcademicResource = {
      id: crypto.randomUUID(),
      subject_id: input.subjectId,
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

  const { data, error } = await supabase
    .from('academic_resources')
    .insert({
      subject_id: input.subjectId,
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

export async function uploadAcademicFiles(input: {
  subjectId: string;
  category: AcademicCategory;
  title: string;
  year?: string | null;
  files: File[];
  onProgress?: (completed: number, total: number) => void;
}): Promise<AcademicResource[]> {
  const created: AcademicResource[] = [];

  for (let i = 0; i < input.files.length; i++) {
    const file = input.files[i];
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const resourceType: AcademicResourceType = isPdf ? 'pdf' : 'photo';
    const baseTitle = input.title.trim() || file.name.replace(/\.[^/.]+$/, '');
    const finalTitle =
      input.files.length > 1 && input.title.trim() ? `${baseTitle} (${i + 1})` : baseTitle;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${input.subjectId}/${Date.now()}-${safeName}`;

    if (useLocalFallback() || !supabase) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.readAsDataURL(file);
      });
      const store = readLocalStore();
      const resource: AcademicResource = {
        id: crypto.randomUUID(),
        subject_id: input.subjectId,
        category: input.category,
        resource_type: resourceType,
        title: finalTitle,
        content: '',
        year: input.year?.trim() || null,
        file_path: filePath,
        file_name: file.name,
        mime_type: file.type || (isPdf ? 'application/pdf' : 'image/png'),
        created_at: new Date().toISOString(),
      };
      store.resources = [resource, ...store.resources];
      store.localUrls[filePath] = dataUrl;
      writeLocalStore(store);
      created.push(resource);
    } else {
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, file, {
        contentType: file.type || undefined,
        upsert: false,
      });
      if (uploadError) throw new Error(uploadError.message);

      const { data, error: dbError } = await supabase
        .from('academic_resources')
        .insert({
          subject_id: input.subjectId,
          category: input.category,
          resource_type: resourceType,
          title: finalTitle,
          content: '',
          year: input.year?.trim() || null,
          file_path: filePath,
          file_name: file.name,
          mime_type: file.type || (isPdf ? 'application/pdf' : 'image/png'),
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
