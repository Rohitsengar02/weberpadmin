"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { preload } from "react-dom";
import { 
  CheckCircle2, 
  Loader2, 
  Users,
  Search,
  Activity,
  Save,
  Zap,
  UserCheck,
  UserX
} from "lucide-react";
import { referenceFetch, useLiveFetch } from "@/lib/liveData";
import { useShowMore } from "@/components/ShowMore";

type Marks = Record<string, string>;
const NO_MARKS: Marks = {};
const STUDENTS = "/api/students?view=picker";

// The browser starts these downloads while it is still fetching the page's scripts.
function startLoading() {
  for (const url of [STUDENTS, "/api/branches", "/api/courses"]) preload(url, { as: "fetch", crossOrigin: "anonymous" });
}

const NEXT_STATUS: Record<string, string> = { Present: 'Absent', Absent: 'Late', Late: 'Present' };

// Only the row that changed is drawn again
const AttendanceRow = memo(function AttendanceRow({ student, index, currentStatus, courseName, onMark }: {
  student: any; index: number; currentStatus: string; courseName: string; onMark: (studentId: string, status: string) => void;
}) {
  const sid = student.id || student._id;
  return (
    <tr className="hover:bg-slate-50/70 transition-colors group">
      <td className="p-4 font-mono font-bold text-xs text-slate-500">
        {student.studentId || student.student_id || `STU-${index + 1}`}
      </td>
      <td className="p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs">
            {student.firstName?.substring(0, 1) || 'S'}
          </div>
          <div>
            <span className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition-colors block">
              {student.firstName} {student.lastName}
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              {student.email || student.mobile}
            </span>
          </div>
        </div>
      </td>
      <td className="p-4 text-xs font-semibold text-slate-600">
        {courseName}
      </td>
      <td className="p-4 text-center">
        <div className="inline-flex rounded-xl p-1 bg-slate-100 border border-slate-200/60 gap-1 text-xs font-bold">
          <button
            onClick={() => onMark(sid, 'Present')}
            className={`px-3 py-1 rounded-lg transition-all ${
              currentStatus === 'Present' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            P
          </button>
          <button
            onClick={() => onMark(sid, 'Absent')}
            className={`px-3 py-1 rounded-lg transition-all ${
              currentStatus === 'Absent' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A
          </button>
          <button
            onClick={() => onMark(sid, 'Late')}
            className={`px-3 py-1 rounded-lg transition-all ${
              currentStatus === 'Late' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            L
          </button>
        </div>
      </td>
      <td className="p-4 text-center">
        <button
          onClick={() => onMark(sid, NEXT_STATUS[currentStatus] || 'Present')}
          className={`inline-flex px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider transition-transform active:scale-95 ${
            currentStatus === 'Present' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' :
            currentStatus === 'Absent' ? 'bg-rose-100 text-rose-700 hover:bg-rose-200' :
            'bg-amber-100 text-amber-700 hover:bg-amber-200'
          }`}
        >
          {currentStatus}
        </button>
      </td>
    </tr>
  );
});

export default function AttendancePage() {
  if (typeof window === "undefined") startLoading();
  const [liveFetch, live] = useLiveFetch();
  const today = new Date().toISOString().split('T')[0];

  // Filters
  const [branches, setBranches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [markDate, setMarkDate] = useState(today);
  const [markSubject, setMarkSubject] = useState("General Attendance");
  
  // State. A sheet is one date and subject: what the server holds for it, plus the marks not saved yet.
  const [isLoadingStudents, setIsLoadingStudents] = useState(true);
  const [studentsFailed, setStudentsFailed] = useState(false);
  const [saved, setSaved] = useState<{ sheet: string; marks: Marks; failed?: boolean }>({ sheet: "", marks: NO_MARKS });
  const [draft, setDraft] = useState<{ sheet: string; marks: Marks }>({ sheet: "", marks: NO_MARKS });
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const sheet = `/api/attendance?date=${markDate}&subject=${encodeURIComponent(markSubject)}`;
  const sheetReady = saved.sheet === sheet && !saved.failed;
  const sheetFailed = saved.sheet === sheet && Boolean(saved.failed);
  const savedMarks = sheetReady ? saved.marks : NO_MARKS;
  const draftMarks = draft.sheet === sheet ? draft.marks : NO_MARKS;

  // 0ms Cache Hydration on mount
  useEffect(() => {
    try {
      const cachedBranches = localStorage.getItem("maya_academics_branches_cache");
      const cachedCourses = localStorage.getItem("maya_academics_courses_cache");
      
      let hasCache = false;
      if (cachedBranches) {
        setBranches(JSON.parse(cachedBranches));
        hasCache = true;
      }
      if (cachedCourses) {
        setCourses(JSON.parse(cachedCourses));
        hasCache = true;
      }
      if (hasCache) setFromCache(true);
    } catch (_) {}

    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      const [bRes, cRes] = await Promise.all([
        referenceFetch("/api/branches"),
        referenceFetch("/api/courses")
      ]);
      const bData = await bRes.json();
      const cData = await cRes.json();
      
      const bList = Array.isArray(bData) ? bData : [];
      const cList = Array.isArray(cData) ? cData : [];
      setBranches(bList);
      setCourses(cList);

      try {
        localStorage.setItem("maya_academics_branches_cache", JSON.stringify(bList));
        localStorage.setItem("maya_academics_courses_cache", JSON.stringify(cList));
      } catch (_) {}
    } catch (e) {
      console.error(e);
    }
  };

  // Every student once, without photos, documents or fees. Filters below need no request.
  useEffect(() => {
    let stale = false;
    liveFetch(STUDENTS).then(async res => {
      const data = res.ok ? await res.json() : null;
      if (stale) return;
      if (Array.isArray(data)) setAllStudents(data);
      setStudentsFailed(!Array.isArray(data));
    }).catch(() => { if (!stale) setStudentsFailed(true); })
      .finally(() => { if (!stale) setIsLoadingStudents(false); });
    return () => { stale = true; };
  }, [live, liveFetch, attempt]);

  // The saved marks for this date and subject
  useEffect(() => {
    let stale = false;
    const load = async () => {
      try {
        const res = await liveFetch(sheet);
        if (!res.ok) throw new Error("Attendance could not load");
        const rows = await res.json();
        const marks: Marks = {};
        for (const row of rows) marks[row.student] = row.status || 'Present';
        if (!stale) setSaved({ sheet, marks });
      } catch (err) {
        console.error("Error fetching attendance:", err);
        // Keep marks already on screen when only a background check failed
        if (!stale) setSaved(prev => prev.sheet === sheet && !prev.failed ? prev : { sheet, marks: NO_MARKS, failed: true });
      }
    };
    const timer = setTimeout(load, sheet.startsWith(`/api/attendance?date=${today}&subject=General%20Attendance`) ? 0 : 200);
    return () => { stale = true; clearTimeout(timer); };
  }, [sheet, live, liveFetch, attempt, today]);

  const search = useDeferredValue(searchQuery).trim().toLowerCase();
  const students = useMemo(() => allStudents.filter(s =>
    (!selectedBranch || s.selectedBranch === selectedBranch) &&
    (!selectedCourse || s.selectedProgram === selectedCourse) &&
    (!search || [s.firstName, s.lastName, s.studentId, s.admissionNumber, s.email].some(value => value?.toLowerCase().includes(search)))
  ), [allStudents, selectedBranch, selectedCourse, search]);

  const statusOf = (sid: string) => draftMarks[sid] || savedMarks[sid] || 'Present';

  const setStatusForStudent = useCallback((studentId: string, status: string) => {
    setDraft(prev => ({ sheet, marks: { ...(prev.sheet === sheet ? prev.marks : NO_MARKS), [studentId]: status } }));
  }, [sheet]);

  const markAll = (status: string) => {
    const updated: Marks = { ...draftMarks };
    students.forEach(s => { updated[s.id || s._id] = status; });
    setDraft({ sheet, marks: updated });
  };

  const saveAttendance = async () => {
    if (students.length === 0 || !sheetReady) return;

    setIsSaving(true);
    try {
      const recordsToSave = students.map(s => {
        const sid = s.id || s._id;
        return {
          student: sid,
          studentId: s.studentId || s.student_id || sid,
          studentName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student',
          status: statusOf(sid)
        };
      });

      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: markDate,
          subject: markSubject,
          records: recordsToSave
        })
      });

      if (res.ok) {
        const written = Object.fromEntries(recordsToSave.map(r => [r.student, r.status]));
        setSaved(prev => prev.sheet === sheet ? { sheet, marks: { ...prev.marks, ...written } } : prev);
        // Marks changed while the save was running stay unsaved
        setDraft(prev => prev.sheet !== sheet ? prev : {
          sheet, marks: Object.fromEntries(Object.entries(prev.marks).filter(([sid, status]) => written[sid] !== status))
        });
        setToastMsg(`Saved ${recordsToSave.length} attendance records to PostgreSQL!`);
        setTimeout(() => setToastMsg(""), 3500);
      } else {
        throw new Error("Failed to save");
      }
    } catch (err: any) {
      alert("Error saving attendance: " + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Metrics
  let presentCount = 0, absentCount = 0, lateCount = 0;
  for (const s of students) {
    const status = statusOf(s.id || s._id);
    if (status === 'Present') presentCount++;
    else if (status === 'Absent') absentCount++;
    else if (status === 'Late') lateCount++;
  }
  const totalCount = students.length || 1;
  const attendanceRate = Math.round(((presentCount + (lateCount * 0.5)) / totalCount) * 100);

  const courseNames = useMemo(() => new Map(courses.map(c => [c.id || c._id, c.name])), [courses]);
  const [visibleStudents, endOfList] = useShowMore(students, 40);

  const filteredCourses = courses.filter(c => selectedBranch ? (c.branchId === selectedBranch || c.branch_id === selectedBranch || c.branchId?._id === selectedBranch) : true);

  return (
    <div className="maya-menus min-h-screen pb-24 font-sans text-slate-800">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-8 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-6 py-3 rounded-full font-bold shadow-xl shadow-emerald-500/25 flex items-center gap-3 text-sm"
        >
          <CheckCircle2 className="w-5 h-5" /> {toastMsg}
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-white border-b border-slate-100 p-6 lg:p-8 flex flex-col md:flex-row justify-between md:items-center gap-6 rounded-[2rem] border shadow-sm mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-bold">
              <Zap className="w-3.5 h-3.5 fill-emerald-500" />
              <span>{fromCache ? "0ms Instant Cache" : "PostgreSQL • Neon"}</span>
            </span>
            <span className="text-xs text-slate-400 font-semibold">• Simple Fast Register</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">Attendance Center</h1>
          <p className="text-xs lg:text-sm text-slate-500 mt-1">Mark daily student attendance and save records directly to PostgreSQL</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            disabled={!sheetReady}
            onClick={() => markAll('Present')}
            className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5"
          >
            <UserCheck className="w-4 h-4" /> All Present
          </button>
          <button
            disabled={!sheetReady}
            onClick={() => markAll('Absent')}
            className="px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5"
          >
            <UserX className="w-4 h-4" /> All Absent
          </button>
          <button 
            onClick={saveAttendance}
            disabled={isSaving || students.length === 0 || !sheetReady}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50 text-sm"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} 
            Save Attendance
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 pl-1">Date</label>
          <input
            type="date"
            value={markDate}
            onChange={e => setMarkDate(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 pl-1">Branch</label>
          <select 
            value={selectedBranch} 
            onChange={e => { setSelectedBranch(e.target.value); setSelectedCourse(""); }}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none cursor-pointer"
          >
            <option value="">All Branches</option>
            {branches.map(b => <option key={b.id || b._id} value={b.id || b._id}>{b.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 pl-1">Course / Program</label>
          <select 
            value={selectedCourse} 
            onChange={e => setSelectedCourse(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none cursor-pointer"
          >
            <option value="">All Courses</option>
            {filteredCourses.map(c => <option key={c.id || c._id} value={c.id || c._id}>{c.name}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 pl-1">Subject</label>
          <input
            type="text"
            placeholder="e.g. Data Structures"
            value={markSubject}
            onChange={e => setMarkSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 pl-1">Search Student</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Name or roll no..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none"
            />
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Enrolled</span>
            <h3 className="text-xl font-black text-slate-900 mt-0.5">{students.length}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Present</span>
            <h3 className="text-xl font-black text-emerald-600 mt-0.5">{presentCount}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 font-bold">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-rose-600">Absent</span>
            <h3 className="text-xl font-black text-rose-600 mt-0.5">{absentCount}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 font-bold">
            <UserX className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Attendance Rate</span>
            <h3 className="text-xl font-black text-indigo-600 mt-0.5">{students.length > 0 ? `${attendanceRate}%` : '—'}</h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Attendance Sheet Table */}
      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
          <div>
            <h3 className="text-lg font-black text-slate-800">Student Attendance Sheet</h3>
            <p className="text-xs text-slate-400 mt-0.5">Click any status pill to toggle Present / Absent / Late</p>
          </div>
          <span className="text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
            {students.length} Students Listed
          </span>
        </div>

        {isLoadingStudents ? (
          <div className="p-8 space-y-3 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-14 bg-slate-50 rounded-2xl" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-16 text-slate-400 font-medium">
            <Users className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            {studentsFailed ? "The student list could not load." : "No students found matching your filters."}
            {studentsFailed && (
              <button onClick={() => setAttempt(value => value + 1)} className="block mx-auto mt-3 text-sm font-bold text-indigo-600 hover:underline">Try again</button>
            )}
          </div>
        ) : sheetFailed ? (
          <div className="text-center py-16 text-slate-500 font-medium">
            The saved attendance for this date could not load, so marking is paused to protect it.
            <button onClick={() => setAttempt(value => value + 1)} className="block mx-auto mt-3 text-sm font-bold text-indigo-600 hover:underline">Try again</button>
          </div>
        ) : (
          <div className={`overflow-x-auto transition-opacity ${sheetReady ? "" : "opacity-50 pointer-events-none"}`} aria-busy={!sheetReady}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/60">
                  <th className="p-4 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400">Roll No</th>
                  <th className="p-4 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400">Student Name</th>
                  <th className="p-4 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400">Course / Branch</th>
                  <th className="p-4 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400 text-center">Quick Toggle</th>
                  <th className="p-4 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((student, idx) => {
                  const sid = student.id || student._id;
                  return (
                    <AttendanceRow
                      key={sid || idx}
                      student={student}
                      index={idx}
                      currentStatus={statusOf(sid)}
                      courseName={courseNames.get(student.selectedProgram) || student.selectedProgram || 'Enrolled'}
                      onMark={setStatusForStudent}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {endOfList}

        <div className="p-4 border-t border-slate-100 flex justify-between items-center text-xs text-slate-400 bg-white">
          <span>Showing {students.length} students</span>
          <span className="font-semibold text-slate-500">PostgreSQL Live Sync Enabled</span>
        </div>
      </div>

    </div>
  );
}
