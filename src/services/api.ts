const API_BASE_URL = '/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('token');
}

export function setAuthToken(token: string) {
  localStorage.setItem('token', token);
}

export function removeAuthToken() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // If not on login page, redirect to login
    if (!window.location.pathname.includes('/login')) {
      removeAuthToken();
      window.location.href = '/login';
    }
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Session expired. Please log in again.');
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.detail || `Request failed with status ${response.status}`;
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }

  // Check if response is empty (e.g. 204 or delete message)
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json();
  }
  return response.text() as unknown as T;
}

export const api = {
  // Authentication
  login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data: any) => request<any>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  activateAccount: (data: { token: string; password: string }) =>
    request<{ message: string; confirmation_email_sent: boolean }>('/auth/activate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (data: { token: string; password: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMe: () => request<any>('/auth/me'),
  logout: () => request<any>('/auth/logout', { method: 'POST' }),
  updateProfile: (data: any) => request<any>('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),

  // User Management
  getUsers: (params?: { role?: string; search?: string; is_active?: boolean; account_status?: string }) => {
    const query = new URLSearchParams();
    if (params?.role) query.append('role', params.role);
    if (params?.search) query.append('search', params.search);
    if (params?.is_active !== undefined) query.append('is_active', String(params.is_active));
    if (params?.account_status) query.append('account_status', params.account_status);
    return request<any[]>(`/users?${query.toString()}`);
  },
  getCourseTracks: () => request<{ id: number; code: string; name: string }[]>('/users/course-tracks'),
  getInstructorStudents: () => request<any[]>('/users/my-students'),
  assignInstructorCourseTracks: (id: number, course_track_ids: number[]) =>
    request<any>(`/users/${id}/course-tracks`, {
      method: 'PUT',
      body: JSON.stringify({ course_track_ids }),
    }),
  createUser: (data: any) => request<any>('/users', { method: 'POST', body: JSON.stringify(data) }),
  approveStudent: (id: number) => request<{ message: string }>(`/users/${id}/approve`, { method: 'POST' }),
  resendStudentActivation: (id: number) => request<{ message: string }>(`/users/${id}/resend-activation`, { method: 'POST' }),
  updateUser: (id: number, data: any) => request<any>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id: number) => request<any>(`/users/${id}`, { method: 'DELETE' }),

  // Examinations & Subjects
  getSubjects: () => request<any[]>('/exams/subjects'),
  createSubject: (data: any) => request<any>('/exams/subjects', { method: 'POST', body: JSON.stringify(data) }),
  getExams: (params?: { subject_id?: number; status_filter?: string }) => {
    const query = new URLSearchParams();
    if (params?.subject_id) query.append('subject_id', String(params.subject_id));
    if (params?.status_filter) query.append('status_filter', params.status_filter);
    return request<any[]>(`/exams?${query.toString()}`);
  },
  getExamById: (id: number) => request<any>(`/exams/${id}`),
  createExam: (data: any) => request<any>('/exams', { method: 'POST', body: JSON.stringify(data) }),
  updateExam: (id: number, data: any) => request<any>(`/exams/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteExam: (id: number) => request<any>(`/exams/${id}`, { method: 'DELETE' }),
  togglePublishExam: (id: number) => request<any>(`/exams/${id}/publish`, { method: 'POST' }),
  assignQuestionsToExam: (id: number, data: any) => request<any>(`/exams/${id}/questions`, { method: 'POST', body: JSON.stringify(data) }),

  // Question Bank
  getQuestions: (params?: { subject_id?: number; question_type?: string; difficulty?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.subject_id) query.append('subject_id', String(params.subject_id));
    if (params?.question_type) query.append('question_type', params.question_type);
    if (params?.difficulty) query.append('difficulty', params.difficulty);
    if (params?.search) query.append('search', params.search);
    return request<any[]>(`/questions?${query.toString()}`);
  },
  getQuestionById: (id: number) => request<any>(`/questions/${id}`),
  createQuestion: (data: any) => request<any>('/questions', { method: 'POST', body: JSON.stringify(data) }),
  updateQuestion: (id: number, data: any) => request<any>(`/questions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteQuestion: (id: number) => request<any>(`/questions/${id}`, { method: 'DELETE' }),

  // Examination Attempt & Execution
  startExam: (examId: number) => request<any>(`/exams/${examId}/start`, { method: 'POST' }),
  getAttempt: (attemptId: number) => request<any>(`/attempts/${attemptId}`),
  saveAnswer: (attemptId: number, data: { question_id: number; selected_options?: string[]; short_answer_text?: string; is_marked_for_review: boolean }) =>
    request<any>(`/attempts/${attemptId}/answers`, { method: 'PUT', body: JSON.stringify(data) }),
  submitAttempt: (attemptId: number, data?: any) =>
    request<any>(`/attempts/${attemptId}/submit`, { method: 'POST', body: JSON.stringify(data || {}) }),
  recordProctoringEvent: (attemptId: number, data: {
    event_type: 'tab_hidden' | 'window_blur' | 'fullscreen_exit' | 'camera_unavailable';
  }) => request<{
    message: string;
    warning_count: number;
    auto_submitted: boolean;
    result_id: number | null;
  }>(`/attempts/${attemptId}/proctoring-events`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  runCodingSample: (attemptId: number, data: { question_id: number; language: 'python' | 'java'; source_code: string }) =>
    request<{ passed: number; total: number; results: { passed: boolean; output: string; error: string; status: string }[] }>(
      `/attempts/${attemptId}/coding/run`,
      { method: 'POST', body: JSON.stringify(data) }
    ),
  chatWithAssistant: (messages: { role: 'user' | 'assistant'; content: string }[]) =>
    request<{ reply: string }>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  // Results & Scorecards
  getResults: (params?: { exam_id?: number; is_passed?: boolean; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.exam_id) query.append('exam_id', String(params.exam_id));
    if (params?.is_passed !== undefined) query.append('is_passed', String(params.is_passed));
    if (params?.search) query.append('search', params.search);
    return request<any[]>(`/results?${query.toString()}`);
  },
  getMyResults: () => request<any[]>('/students/me/results'),
  getResultDetail: (id: number) => request<any>(`/results/${id}`),
  gradeShortAnswer: (resultId: number, data: { question_id: number; marks_awarded: number; feedback?: string }) =>
    request<any>(`/results/${resultId}/grade?question_id=${data.question_id}&marks_awarded=${data.marks_awarded}${data.feedback ? `&feedback=${encodeURIComponent(data.feedback)}` : ''}`, { method: 'PUT' }),

  // Analytics
  getAdminStats: () => request<any>('/analytics/admin'),
  getInstructorStats: () => request<any>('/analytics/instructor'),
  getStudentStats: () => request<any>('/analytics/student'),
  getExamAnalytics: (examId: number) => request<any>(`/analytics/exams/${examId}`),

  // Notifications
  getNotifications: () => request<any[]>('/notifications'),
  markNotificationRead: (id: number) => request<any>(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => request<any>('/notifications/read-all', { method: 'PUT' }),

  // Audit Logs
  getAuditLogs: (params?: { action?: string; entity_type?: string }) => {
    const query = new URLSearchParams();
    if (params?.action) query.append('action', params.action);
    if (params?.entity_type) query.append('entity_type', params.entity_type);
    return request<any[]>(`/audit?${query.toString()}`);
  },
};
