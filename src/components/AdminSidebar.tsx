"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  GraduationCap, 
  LayoutDashboard, 
  UserPlus, 
  BookOpen, 
  Calendar, 
  CheckSquare, 
  FileText, 
  Beaker,
  CreditCard, 
  Users, 
  UserCheck, 
  Library, 
  MessageSquare, 
  Bus, 
  BarChart, 
  LogOut,
  Database
} from "lucide-react";


export const menuItems = [
  { section: "MAIN MENU", items: [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Admissions", path: "/dashboard/admissions", icon: UserPlus },
  ]},
  { section: "ACADEMICS", items: [
    { name: "Courses", path: "/dashboard/academics", icon: BookOpen },
    { name: "Time Table", path: "/dashboard/academics/timetable", icon: Calendar },
    { name: "Lab Portal", path: "/dashboard/lab", icon: Beaker },
    { name: "Attendance", path: "/dashboard/academics/attendance", icon: CheckSquare },
    { name: "Batch Promote", path: "/dashboard/students/promote", icon: GraduationCap },
    { name: "Exams", path: "/dashboard/exams", icon: FileText },
  ]},
  { section: "ADMINISTRATION", items: [
    { name: "Finance & Fees", path: "/dashboard/finance", icon: CreditCard },
    { name: "User Management", path: "/dashboard/users", icon: Users },
    { name: "Student Records", path: "/dashboard/students", icon: UserCheck },
    { name: "Data center", path: "/dashboard/seed-data", icon: Database },
    { name: "Library Control", path: "/dashboard/library", icon: Library },
    { name: "Notice Board", path: "/dashboard/notices", icon: MessageSquare },
    { name: "Leave Management", path: "/dashboard/leaves", icon: FileText },
  ]},
  { section: "SUPPORT & LOGS", items: [
    { name: "Inquiries", path: "/dashboard/inquiries", icon: MessageSquare },
    { name: "Transport Hub", path: "/dashboard/transport", icon: Bus },
    { name: "Reports & Logs", path: "/dashboard/reports", icon: BarChart },
  ]}
];

export default function AdminSidebar() {
  const pathname = usePathname();


  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      localStorage.removeItem('mayaerp_user');
      window.location.href = '/login?role=Admin';
    } catch (err) {
      console.error('Logout error:', err);
      window.location.href = '/login?role=Admin';
    }
  };

  return (
    <div className="maya-rail w-60 shrink-0 bg-white h-screen flex flex-col z-20 sticky top-0 border-r border-slate-800">
      <div className="p-8 pb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
          <Image src="/logo.png" alt="Maya Group of Institution" width={40} height={40} className="w-full h-full object-contain p-1" />
        </div>
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 text-lg leading-tight uppercase tracking-wide">Maya ERP</span>
          <span className="text-[9px] font-medium text-slate-400 tracking-[0.2em] uppercase mt-0.5">Administration</span>
        </div>
      </div>

      {/* Menu Links */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 scrollbar-hide">
        {menuItems.map((section, idx) => (
          <div key={idx} className="mb-6">
            <p className="px-3 mb-2 text-[10px] font-bold text-slate-500 tracking-widest uppercase">
              {section.section}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.path;

                return (
                  <li key={item.path}>
                    <Link prefetch={item.path === "/dashboard/students" || item.path === "/dashboard/finance" || item.path === "/dashboard" ? null : false} href={item.path} aria-current={isActive ? "page" : undefined}>
                      <div className={`flex items-center gap-4 px-4 py-3 mx-2 rounded-xl transition-all duration-200 ${isActive ? "bg-blue-100 text-blue-800" : "text-slate-600 hover:text-blue-800 hover:bg-white/80"}`}>
                        <Icon className={`w-5 h-5 ${isActive ? "text-blue-700" : "text-slate-500"}`} />
                        <span className={`text-sm ${isActive ? "font-bold" : "font-medium"}`}>
                          {item.name}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {/* Logout */}
      <div className="p-4 border-t border-slate-800">
        <button onClick={handleLogout} className="w-full flex items-center gap-4 px-4 py-3 mx-2 rounded-xl text-slate-600 hover:text-blue-800 hover:bg-white/80 transition-colors">
          <LogOut className="w-5 h-5" />
          <span className="text-sm font-medium">Sign Out</span>
        </button>
      </div>
    </div>
  );
}
