import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  FileSpreadsheet,
  HelpCircle,
  Award,
  BarChart3,
  History,
  ShieldAlert,
  PlusCircle,
  BookCheck,
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { role } = useAuth();

  const superAdminLinks = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Platform Overview' },
    { to: '/admin/users', icon: Users, label: 'User Directory' },
    { to: '/admin/exams', icon: FileSpreadsheet, label: 'All Examinations' },
    { to: '/admin/audit', icon: ShieldAlert, label: 'Security & Audit Logs' },
  ];

  const instructorLinks = [
    { to: '/instructor/dashboard', icon: LayoutDashboard, label: 'Instructor Overview' },
    { to: '/instructor/exams', icon: BookCheck, label: 'Manage Exams' },
    { to: '/instructor/exams/create', icon: PlusCircle, label: 'Create New Exam' },
    { to: '/instructor/questions', icon: HelpCircle, label: 'Question Bank' },
    { to: '/instructor/students', icon: Users, label: 'My Students' },
    { to: '/instructor/results', icon: Award, label: 'Submissions & Results' },
  ];

  const studentLinks = [
    { to: '/student/dashboard', icon: LayoutDashboard, label: 'Available Exams' },
    { to: '/student/results', icon: History, label: 'My Results & History' },
  ];

  let links = studentLinks;
  if (role === 'super_admin') links = superAdminLinks;
  if (role === 'instructor') links = instructorLinks;
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-16 bottom-0 left-0 z-40 w-64 bg-slate-900/95 border-r border-slate-800/90 backdrop-blur-xl transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col justify-between py-6 px-4`}
      >
        <div className="space-y-1">
          <div className="px-3 pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
            {role === 'super_admin' ? 'Administration' : role === 'instructor' ? 'Examination Center' : 'Student Portal'}
          </div>

          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-glow-indigo font-bold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </div>

        {/* Footer info in sidebar */}
        <div className="pt-4 border-t border-slate-800/80 px-2">
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-3.5 backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider">FastAPI Core</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-xs font-bold text-white mt-1">MySQL 8.0 & SQLite</p>
            <p className="text-[10px] text-slate-400 mt-0.5">High-Concurrency Engine</p>
          </div>
        </div>
      </aside>
    </>
  );
};
