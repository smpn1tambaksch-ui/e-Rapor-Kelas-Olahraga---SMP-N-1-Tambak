export type UserRole = 'admin' | 'guru_olahraga' | 'pendamping' | 'wali_kelas';

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  nip: string;
  email: string;
  phone: string;
  roles: UserRole[];
  must_change_password: boolean;
  photo_data?: string | null;
}

export interface SchoolInfo {
  id: number;
  npsn: string;
  name: string;
  address: string;
  district: string;
  regency: string;
  province: string;
  postal_code: string;
  phone: string;
  email: string;
  website: string;
  headmaster_name: string;
  headmaster_nip: string;
  logo_data: string | null;
  headmaster_sign_data: string | null;
  stamp_data: string | null;
  high_threshold: number;
  low_threshold: number;
  dummy_data_present: number;
}

export interface Semester {
  id: number;
  code: string;
  label: string;
  academic_year: string;
  semester_number: string;
  is_active: number;
  report_date: string;
  report_place: string;
  input_open: number;
}

export interface ClassRoom {
  id: number;
  name: string;
  level: string;
  fase: string;
  sort_order: number;
  wali_user_id?: number | null;
  wali_name?: string | null;
  wali_nip?: string | null;
  student_count?: number;
}

export interface Cabor {
  id: number;
  name: string;
  description: string;
  sort_order: number;
  is_active: number;
  component_count?: number;
  student_count?: number;
}

export interface CaborComponent {
  id: number;
  cabor_id: number;
  code: string;
  name: string;
  description: string;
  weight: number;
  sort_order: number;
}

export interface Student {
  id: number;
  nis: string;
  nisn: string;
  name: string;
  gender: 'L' | 'P';
  class_id: number;
  class_name?: string;
  class_level?: string;
  fase?: string;
  cabor_id: number | null;
  cabor_name?: string;
  address: string;
  birth_place: string;
  birth_date: string;
  parent_name: string;
  photo_data: string | null;
  is_dummy: number;
  is_active: number;
}

export interface FitnessComponent {
  id: number;
  key: string;
  name: string;
  unit: string;
  input_type: 'mmss' | 'decimal' | 'integer';
  min_value: number;
  max_value: number;
  sort_order: number;
  is_active: number;
}

export interface FitnessRubricParam {
  id: number;
  component_id: number;
  gender: 'L' | 'P';
  calc_mode: 'table_run' | 'formula_reps';
  base_score: number;
  min_score: number;
  max_score: number;
  ref_reps: number;
}

export interface FitnessRunRubricRow {
  id: number;
  component_id: number;
  gender: 'L' | 'P';
  score: number;
  threshold_seconds: number;
}

export interface FitnessCategory {
  id: number;
  name: string;
  min_score: number;
  max_score: number;
  sort_order: number;
  color_hex: string;
}

export interface PendampingAssignment {
  id: number;
  semester_id: number;
  user_id: number;
  user_name?: string;
  cabor_id: number;
  cabor_name?: string;
  class_id: number | null;
  class_name?: string | null;
  student_ids: number[] | null;
}

export interface DashboardMonitoringRow {
  no: number;
  activity: string;
  category: string;
  filled: number;
  total: number;
  percent: number;
  status: 'Sudah dikerjakan' | 'Belum dikerjakan';
}

export interface IncompleteDetailRow {
  teacher_name: string;
  role_label: string;
  target_label: string;
  filled: number;
  total: number;
  percent: number;
}
