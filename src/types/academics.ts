export type AcademicCategory = 'notes' | 'pyq';
export type AcademicResourceType = 'pdf' | 'photo' | 'note';

export interface AcademicSubject {
  id: string;
  name: string;
  code_or_semester: string;
  created_at: string;
}

export interface AcademicResource {
  id: string;
  subject_id: string;
  category: AcademicCategory;
  resource_type: AcademicResourceType;
  title: string;
  content: string;
  year: string | null;
  file_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  created_at: string;
}
