export type Role = 'client' | 'doctor' | 'staff' | 'admin';

/** In the database a provider is stored as role 'doctor'. */
export const ROLE_LABEL: Record<Role, string> = { client: 'Client', doctor: 'Provider', staff: 'Staff', admin: 'Admin' };

export interface AdminUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  created_at: string;
  last_sign_in_at: string | null;
  is_owner: boolean;
}
export type VerifyStatus = 'pending' | 'approved' | 'rejected';
export type ContentStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';
export type LessonType = 'video' | 'article' | 'pdf';
export type OrderItem = 'course' | 'batch' | 'consultation';

export interface Profile {
  id: string;
  role: Role;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
}

export interface DoctorProfile {
  id: string;
  specialization: string;
  qualifications: string;
  registration_no: string;
  bio: string;
  years_experience: number;
  consultation_fee: number;
  verification_status: VerifyStatus;
  verification_note: string | null;
  revenue_share_pct: number;
}

export interface Category { id: string; name: string; slug: string }

export interface Course {
  id: string;
  doctor_id: string;
  category_id: string | null;
  title: string;
  subtitle: string;
  description: string;
  thumbnail_url: string | null;
  language: string;
  level: string;
  price: number;
  currency: string;
  status: ContentStatus;
  review_note: string | null;
  published_at: string | null;
}

export interface CourseCard {
  id: string;
  title: string;
  subtitle: string;
  thumbnail_url: string | null;
  price: number;
  currency: string;
  level: string;
  language: string;
  category_id: string | null;
  doctor_id: string;
  status: ContentStatus;
  doctor_name: string;
  specialization: string | null;
  lesson_count: number;
  rating: number | null;
  rating_count: number;
  learner_count?: number;
  published_at?: string | null;
  duration_sec?: number;
}

export interface Section { id: string; course_id: string; title: string; position: number }

export interface Lesson {
  id: string;
  course_id: string;
  section_id: string;
  title: string;
  type: LessonType;
  media_path: string | null;
  duration_sec: number;
  is_preview: boolean;
  position: number;
}

export interface Batch {
  id: string;
  doctor_id: string;
  course_id: string | null;
  title: string;
  description: string;
  venue: string;
  address: string;
  city: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  price: number;
  currency: string;
  status: ContentStatus;
  review_note: string | null;
}

export interface Slot { id: string; doctor_id: string; starts_at: string; ends_at: string; is_booked: boolean }

export interface Consultation {
  id: string;
  doctor_id: string;
  client_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string;
  status: 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  meeting_url: string | null;
  client_note: string | null;
  doctor_notes: string | null;
}

export interface Order {
  id: string;
  user_id: string;
  item_type: OrderItem;
  item_id: string;
  doctor_id: string | null;
  title: string;
  amount: number;
  currency: string;
  doctor_share: number;
  platform_fee: number;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  payment_provider: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface Review { id: string; course_id: string; user_id: string; rating: number; comment: string; created_at: string }
