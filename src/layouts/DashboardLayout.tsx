import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { AIAssistant } from '../components/AIAssistant';

export const DashboardLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col relative selection:bg-orange-200 selection:text-orange-950">
      {/* Background ambient lighting */}
      <div className="fixed top-0 left-1/4 w-[600px] h-[300px] bg-indigo-600/10 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-[500px] h-[300px] bg-purple-600/10 blur-[150px] pointer-events-none" />

      <Navbar onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
      <div className="flex-1 flex min-w-0">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 min-w-0 lg:pl-64 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all relative z-10">
          <Outlet />
        </main>
      </div>
      <AIAssistant />
    </div>
  );
};
