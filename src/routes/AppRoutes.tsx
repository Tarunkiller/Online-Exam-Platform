import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';

// Auth
import { Login } from '../pages/auth/Login';
import { Register } from '../pages/auth/Register';
import { ActivateAccount } from '../pages/auth/ActivateAccount';
import { PasswordReset } from '../pages/auth/PasswordReset';

// Admin
import { AdminDashboard } from '../pages/admin/Dashboard';
import { UsersManagement } from '../pages/admin/Users';
import { ExamsAdmin } from '../pages/admin/ExamsAdmin';
import { AuditLogs } from '../pages/admin/AuditLogs';

// Instructor
import { InstructorDashboard } from '../pages/instructor/Dashboard';
import { ExamsList } from '../pages/instructor/ExamsList';
import { ExamForm } from '../pages/instructor/ExamForm';
import { QuestionBank } from '../pages/instructor/QuestionBank';
import { ExamResults } from '../pages/instructor/ExamResults';
import { ExamAnalytics } from '../pages/instructor/ExamAnalytics';
import { InstructorStudents } from '../pages/instructor/Students';

// Student
import { StudentDashboard } from '../pages/student/Dashboard';
import { ExamInstructions } from '../pages/student/ExamInstructions';
import { ExamRunner } from '../pages/student/ExamRunner';
import { ExamResultView } from '../pages/student/ExamResultView';
import { ResultsHistory } from '../pages/student/ResultsHistory';

// 404
import { NotFound } from '../pages/NotFound';

const ProtectedRoute: React.FC<{
  allowedRoles?: ('super_admin' | 'instructor' | 'student')[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { isAuthenticated, role, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    // Redirect to permitted default route
    if (role === 'super_admin') return <Navigate to="/admin/dashboard" replace />;
    if (role === 'instructor') return <Navigate to="/instructor/dashboard" replace />;
    return <Navigate to="/student/dashboard" replace />;
  }

  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { isAuthenticated, role, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (role === 'super_admin') return <Navigate to="/admin/dashboard" replace />;
  if (role === 'instructor') return <Navigate to="/instructor/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/activate" element={<ActivateAccount />} />
      <Route path="/forgot-password" element={<PasswordReset />} />
      <Route path="/reset-password" element={<PasswordReset />} />

      {/* Root redirect */}
      <Route path="/" element={<RootRedirect />} />

      {/* Authenticated Dashboard Routes */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        {/* Super Admin */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <UsersManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/exams"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <ExamsAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <AuditLogs />
            </ProtectedRoute>
          }
        />

        {/* Instructor */}
        <Route
          path="/instructor/dashboard"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <InstructorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/exams"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <ExamsList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/exams/create"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <ExamForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/exams/:id/edit"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <ExamForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/exams/:id/analytics"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <ExamAnalytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/questions"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <QuestionBank />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/students"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <InstructorStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/instructor/results"
          element={
            <ProtectedRoute allowedRoles={['instructor', 'super_admin']}>
              <ExamResults />
            </ProtectedRoute>
          }
        />

        {/* Student */}
        <Route
          path="/student/dashboard"
          element={
            <ProtectedRoute allowedRoles={['student', 'super_admin']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/exams/:id/intro"
          element={
            <ProtectedRoute allowedRoles={['student', 'super_admin']}>
              <ExamInstructions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/results/:resultId"
          element={
            <ProtectedRoute>
              <ExamResultView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/results"
          element={
            <ProtectedRoute allowedRoles={['student', 'super_admin']}>
              <ResultsHistory />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Standalone Full-Screen Exam Room */}
      <Route
        path="/student/attempts/:attemptId/runner"
        element={
          <ProtectedRoute allowedRoles={['student', 'super_admin']}>
            <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
              <ExamRunner />
            </div>
          </ProtectedRoute>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
