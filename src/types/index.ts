export type RoleType = 'super_admin' | 'instructor' | 'student';

export type ExamStatus = 'draft' | 'scheduled' | 'published' | 'active' | 'completed' | 'archived';

export type QuestionType = 'mcq' | 'multiple_select' | 'true_false' | 'short_answer' | 'coding';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type AttemptStatus = 'in_progress' | 'completed' | 'timed_out' | 'abandoned';

export type ResultStatus = 'provisional' | 'final';

export interface Role {
  id: number;
  name: RoleType;
  description?: string;
}

export interface StudentProfile {
  id: number;
  student_id_number: string;
  department?: string;
  batch_year?: string;
  enrollment_status?: string;
}

export interface InstructorProfile {
  id: number;
  employee_id: string;
  department?: string;
  designation?: string;
  biography?: string;
}

export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  phone_number?: string;
  is_active: boolean;
  activation_pending?: boolean;
  course_track?: CourseTrack | null;
  course_faculty?: Pick<User, 'id' | 'full_name' | 'email' | 'phone_number'>[];
  assigned_course_tracks?: CourseTrack[];
  role: Role;
  student_profile?: StudentProfile;
  instructor_profile?: InstructorProfile;
  created_at: string;
}

export interface CourseTrack {
  id: number;
  code: string;
  name: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: RoleType;
  username: string;
  full_name: string;
  user_id: number;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  description?: string;
  created_at: string;
}

export interface QuestionOption {
  id: number;
  option_key: string;
  option_text: string;
  is_correct?: boolean;
}

export interface Question {
  id: number;
  subject_id: number;
  created_by: number;
  question_text: string;
  question_type: QuestionType;
  topic?: string;
  difficulty: DifficultyLevel;
  default_marks: number;
  negative_marks: number;
  explanation?: string;
  image_url?: string;
  coding_config?: {
    languages: ('python' | 'java')[];
    starter_code: Record<string, string>;
    test_cases: { input: string; expected_output: string; is_sample: boolean }[];
  } | null;
  options: QuestionOption[];
  created_at: string;
}

export interface Examination {
  id: number;
  subject_id: number;
  created_by: number;
  title: string;
  description?: string;
  instructions?: string;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  negative_marking: number;
  max_attempts: number;
  start_time?: string;
  end_time?: string;
  status: ExamStatus;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_result_immediately: boolean;
  created_at: string;
  updated_at: string;
  subject_name?: string;
  subject_code?: string;
  creator_name?: string;
  question_count: number;
  attempt_count: number;
  course_track_id?: number | null;
  course_track_name?: string | null;
}

export interface ExamStudentCard {
  id: number;
  title: string;
  subject_name: string;
  subject_code: string;
  description?: string;
  instructions?: string;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  negative_marking: number;
  max_attempts: number;
  start_time?: string;
  end_time?: string;
  status: ExamStatus;
  user_attempt_count: number;
  user_best_score?: number | null;
  can_start: boolean;
  status_reason?: string;
  course_track_id?: number | null;
  course_track_name?: string | null;
}

export interface SavedAnswer {
  question_id: number;
  selected_options?: string[];
  short_answer_text?: string;
  is_marked_for_review: boolean;
  saved_at: string;
}

export interface AttemptStudentView {
  attempt_id: number;
  examination_id: number;
  exam_title: string;
  duration_minutes: number;
  start_time: string;
  end_time_expected: string;
  remaining_seconds: number;
  proctoring_warning_count: number;
  status: AttemptStatus;
  total_questions: number;
  questions: {
    id: number;
    question_text: string;
    question_type: QuestionType;
    marks: number;
    image_url?: string;
    coding_languages: ('python' | 'java')[];
    starter_code: Record<string, string>;
    options: {
      id: number;
      option_key: string;
      option_text: string;
    }[];
  }[];
  saved_answers: Record<number, SavedAnswer>;
}

export interface QuestionReviewItem {
  question_id: number;
  question_text: string;
  question_type: QuestionType;
  options: QuestionOption[];
  student_selected_options?: string[];
  student_short_answer?: string;
  coding_language?: 'python' | 'java';
  correct_options: string[];
  is_correct?: boolean;
  marks_awarded: number;
  possible_marks: number;
  explanation?: string;
  instructor_feedback?: string;
}

export interface StudentResultDetail {
  id: number;
  attempt_id: number;
  examination_id: number;
  user_id: number;
  total_questions: number;
  attempted_questions: number;
  unattempted_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  is_passed: boolean;
  status: ResultStatus;
  published_at?: string;
  created_at: string;
  exam_title: string;
  subject_name: string;
  passing_marks: number;
  student_name: string;
  student_email: string;
  time_taken_seconds: number;
  start_time: string;
  submit_time?: string;
  questions_review: QuestionReviewItem[];
}

export interface ResultSummaryItem {
  id: number;
  attempt_id: number;
  user_id: number;
  student_name: string;
  student_email: string;
  student_id_number?: string;
  obtained_marks: number;
  total_marks: number;
  percentage: number;
  is_passed: boolean;
  status: ResultStatus;
  submit_time?: string;
  time_taken_seconds: number;
}

export interface AdminStats {
  total_students: number;
  total_instructors: number;
  total_examinations: number;
  active_examinations: number;
  completed_examinations: number;
  total_attempts: number;
  platform_avg_score: number;
  recent_activities: {
    id: number;
    action: string;
    entity: string;
    time: string;
    user: string;
  }[];
  recent_submissions: {
    id: number;
    exam_title: string;
    student_name: string;
    score: number;
    percentage: number;
    passed: boolean;
    time: string;
  }[];
}

export interface InstructorStats {
  total_created_exams: number;
  total_assigned_exams: number;
  active_exams: number;
  completed_exams: number;
  total_student_submissions: number;
  average_exam_score: number;
  pass_rate_percentage: number;
  exams_overview: {
    id: number;
    title: string;
    subject: string;
    submissions: number;
    avg_score: number;
    status: string;
  }[];
}

export interface StudentStats {
  available_exams_count: number;
  completed_exams_count: number;
  average_score_percentage: number;
  passed_exams_count: number;
  recent_results: {
    id: number;
    exam_title: string;
    subject: string;
    score: number;
    total: number;
    percentage: number;
    is_passed: boolean;
    date: string;
  }[];
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}
