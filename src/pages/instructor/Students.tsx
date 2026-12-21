import React, { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, Search } from 'lucide-react';
import { api } from '../../services/api';
import { User } from '../../types';

export const InstructorStudents: React.FC = () => {
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.getInstructorStudents()
      .then(setStudents)
      .catch((requestError: Error) => setError(requestError.message || 'Failed to load assigned students.'))
      .finally(() => setLoading(false));
  }, []);

  const normalizedSearch = search.trim().toLowerCase();
  const visibleStudents = students.filter((student) =>
    !normalizedSearch
    || student.full_name.toLowerCase().includes(normalizedSearch)
    || student.email.toLowerCase().includes(normalizedSearch)
    || student.username.toLowerCase().includes(normalizedSearch)
    || student.course_track?.name.toLowerCase().includes(normalizedSearch)
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-white">My Students</h1>
        <p className="mt-1 text-sm text-slate-400">
          Students enrolled in the course tracks assigned to you.
        </p>
      </header>

      <label className="relative block max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search students or courses"
          className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500"
        />
      </label>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Loading assigned students…</div>
        ) : visibleStudents.length === 0 ? (
          <div className="p-12 text-center">
            <GraduationCap className="mx-auto mb-3 h-8 w-8 text-slate-500" />
            <p className="text-sm font-semibold text-slate-200">No assigned students found</p>
            <p className="mt-1 text-xs text-slate-400">
              Ask an administrator to assign course tracks to your instructor account.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-950/50 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-4">Student</th>
                  <th className="px-5 py-4">Student ID</th>
                  <th className="px-5 py-4">Course Track</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {visibleStudents.map((student) => (
                  <tr key={student.id} className="text-slate-200">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">{student.full_name}</p>
                      <p className="text-xs text-slate-400">{student.email} · @{student.username}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {student.student_profile?.student_id_number || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-200">
                        <BookOpen className="h-3.5 w-3.5" />
                        {student.course_track?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {student.student_profile?.enrollment_status || (student.is_active ? 'Active' : 'Inactive')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
