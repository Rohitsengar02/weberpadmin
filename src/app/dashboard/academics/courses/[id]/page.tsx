"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  ChevronLeft,
  School,
  Timer,
  Users,
  GraduationCap,
  CheckCircle,
  CheckCircle2,
  Map,
  BookOpen,
  User,
  Loader2,
  Settings,
  Plus,
  Wallet,
  Calendar,
  Layers,
  ArrowRight,
  ChevronRight,
  Book,
  Trash2,
  X,
  Zap,
  Save,
  DollarSign,
  ChevronDown
} from "lucide-react";

const PREDEFINED_FEES = [
  "Admission Fee",
  "Tuition Fee",
  "Exam Fee",
  "Practical Fee",
  "Bag Fee",
  "Uniform Fee",
  "Tie Fee",
  "Lab Coat Fee",
  "Book Fee",
  "Blazer Fee",
  "T-Shirt Fee",
  "Transport Fee",
  "Breakage Fine",
  "Other Fee"
];

// Shimmer Skeleton for Course Detail
function CourseDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20 animate-pulse font-sans">
      {/* Hero Banner Skeleton */}
      <div className="w-full bg-[#0F172A] px-6 lg:px-8 pt-10 pb-20">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex justify-between items-center mb-12">
            <div className="h-10 w-40 bg-slate-800 rounded-2xl"></div>
            <div className="h-10 w-52 bg-slate-800 rounded-2xl"></div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-8 space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 bg-slate-800 rounded-3xl"></div>
                <div className="space-y-2">
                  <div className="h-6 w-32 bg-slate-800 rounded-lg"></div>
                  <div className="h-4 w-48 bg-slate-800/80 rounded-lg"></div>
                </div>
              </div>
              <div className="h-14 w-3/4 bg-slate-800 rounded-2xl"></div>
              <div className="flex gap-3">
                <div className="h-9 w-36 bg-slate-800 rounded-xl"></div>
                <div className="h-9 w-36 bg-slate-800 rounded-xl"></div>
                <div className="h-9 w-36 bg-slate-800 rounded-xl"></div>
              </div>
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-32 bg-slate-800/60 rounded-[24px]"></div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Curriculum Grid Skeleton */}
      <div className="max-w-7xl mx-auto px-6 lg:px-8 -mt-6 relative z-20 space-y-8">
        <div className="h-14 w-72 bg-white rounded-2xl shadow-lg border border-slate-100"></div>
        <div className="h-24 bg-white rounded-[2rem] border border-slate-100 shadow-sm"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {[1, 2].map(i => (
            <div key={i} className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
              <div className="flex justify-between items-center pb-6 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl"></div>
                  <div className="space-y-2">
                    <div className="h-6 w-32 bg-slate-200 rounded"></div>
                    <div className="h-3 w-24 bg-slate-100 rounded"></div>
                  </div>
                </div>
                <div className="h-9 w-24 bg-slate-100 rounded-xl"></div>
              </div>
              <div className="h-32 bg-slate-50 rounded-2xl border border-slate-100"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CourseDetail() {
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;

  const [course, setCourse] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>("All");
  const [activeTab, setActiveTab] = useState<"curriculum" | "students" | "fees">("curriculum");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [cacheSource, setCacheSource] = useState("Neon PostgreSQL");

  // Fee Structure State
  const [selectedFeeBatch, setSelectedFeeBatch] = useState<string>("default");
  const [availableFeeBatches, setAvailableFeeBatches] = useState<string[]>([]);
  const [batchFeeTemplates, setBatchFeeTemplates] = useState<Record<string, any[]>>({});
  const [feeStructureTemplate, setFeeStructureTemplate] = useState<any[]>([]);
  const [expandedFeeYears, setExpandedFeeYears] = useState<number[]>([]);
  const [isSavingFees, setIsSavingFees] = useState(false);
  const [applyFeesToStudents, setApplyFeesToStudents] = useState(true);
  const [feeToastMsg, setFeeToastMsg] = useState("");

  // Modal states
  const [modalType, setModalType] = useState<"semester" | "section" | "subject" | null>(null);
  const [modalData, setModalData] = useState<any>(null);

  // Form states for modals
  const [semNumber, setSemNumber] = useState("");
  const [secName, setSecName] = useState("");
  const [subName, setSubName] = useState("");
  const [subCredits, setSubCredits] = useState("3");
  const [subFaculty, setSubFaculty] = useState("");
  const [facultyList, setFacultyList] = useState<any[]>([]);
  const [facultySearch, setFacultySearch] = useState("");
  const [showFacultyDropdown, setShowFacultyDropdown] = useState(false);

  const syncCourseToLocalCache = (courseData: any, studentsList: any[]) => {
    if (typeof window === "undefined" || !courseData) return;
    try {
      const payload = {
        course: courseData,
        students: studentsList,
        timestamp: Date.now()
      };
      localStorage.setItem(`maya_course_detail_${courseId}`, JSON.stringify(payload));
      sessionStorage.setItem(`maya_course_detail_${courseId}`, JSON.stringify(payload));

      // Also update in master courses cache if present
      const allCoursesRaw = localStorage.getItem("maya_academics_courses_cache");
      if (allCoursesRaw) {
        try {
          const list = JSON.parse(allCoursesRaw);
          if (Array.isArray(list)) {
            const nextList = list.map((c: any) => (c._id === courseId || c.id === courseId) ? { ...c, ...courseData } : c);
            localStorage.setItem("maya_academics_courses_cache", JSON.stringify(nextList));
            sessionStorage.setItem("maya_academics_courses_cache", JSON.stringify(nextList));
          }
        } catch (_) { }
      }
    } catch (_) { }
  };

  const fetchData = async (forceRefresh = false) => {
    if (!course && !forceRefresh) setIsLoading(true);
    try {
      const cUrl = forceRefresh ? `/api/courses/${courseId}?bust=true` : `/api/courses/${courseId}`;
      const [res, stuRes] = await Promise.all([
        fetch(cUrl),
        fetch(`/api/students?view=picker&selectedProgram=${courseId}`)
      ]);
      const data = await res.json();
      const studentsData = await stuRes.json();

      const source = res.headers.get("X-Cache-Source") || "Neon-PostgreSQL";
      if (source.includes("Redis")) {
        setCacheSource("⚡ Redis In-Memory");
      } else {
        setCacheSource("Neon PostgreSQL");
      }

      if (data && !data.error) {
        const studentsList = Array.isArray(studentsData) ? studentsData : [];
        setCourse(data);
        setStudents(studentsList);
        syncCourseToLocalCache(data, studentsList);

        // Initialize Fee Structure Templates & Batches based on actual course data and enrolled students
        const bTemplates = data.batchFeeTemplates || {};
        setBatchFeeTemplates(bTemplates);

        const duration = Number(data.duration) || 4;
        const generatedBatches = new Set<string>();

        // 1. Existing saved batch fee templates (excluding future 2027+)
        Object.keys(bTemplates).forEach(b => {
          if (b && b !== 'default' && !b.startsWith('2027') && !b.startsWith('2028') && !b.startsWith('2029')) {
            generatedBatches.add(b);
          }
        });

        // 2. Add batches from enrolled students for this course
        if (Array.isArray(studentsList)) {
          studentsList.forEach((s: any) => {
            const b = s.batch || s.sessionYear || s.session_year;
            if (b && /^\d{4}\s*-\s*\d{4}$/.test(String(b).trim())) {
              const cleaned = String(b).trim().replace(/\s+/g, "");
              const startYr = parseInt(cleaned.slice(0, 4), 10);
              if (startYr <= 2026) {
                generatedBatches.add(cleaned);
              }
            } else if (s.admissionYear) {
              const startYr = parseInt(String(s.admissionYear).trim(), 10);
              if (startYr && startYr >= 2019 && startYr <= 2026) {
                generatedBatches.add(`${startYr}-${startYr + duration}`);
              }
            }
          });
        }

        // 3. Fallback: If no student enrolled yet, show actual recent batches up to 2026
        if (generatedBatches.size === 0) {
          for (let y = 2026; y >= 2023; y--) {
            generatedBatches.add(`${y}-${y + duration}`);
          }
        }

        const sortedBatches = Array.from(generatedBatches).sort().reverse();
        setAvailableFeeBatches(sortedBatches);

        if (data.feeStructureTemplate && data.feeStructureTemplate.length > 0) {
          setFeeStructureTemplate(data.feeStructureTemplate);
          setExpandedFeeYears([data.feeStructureTemplate[0].year]);
        } else {
          const yearsCount = data.duration || Math.ceil((data.totalSemesters || 8) / 2);
          const initialTemplate = Array.from({ length: yearsCount }).map((_, idx) => ({
            year: idx + 1,
            totalYearlyFee: 0,
            components: [
              { category: "Tuition Fee", amount: 0, isMandatory: true, frequency: "Annual" }
            ]
          }));
          if (initialTemplate.length > 0) {
            initialTemplate[0].components.unshift({ category: "Admission Fee", amount: 0, isMandatory: true, frequency: "One-Time" });
          }
          setFeeStructureTemplate(initialTemplate);
          setExpandedFeeYears([1]);
        }
      }
    } catch (err) {
      console.error("fetchData error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // 1. FAST SWR HYDRATION from local cache (0ms instant paint)
    if (typeof window !== "undefined") {
      try {
        const cachedRaw = localStorage.getItem(`maya_course_detail_${courseId}`) || sessionStorage.getItem(`maya_course_detail_${courseId}`);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed.course) {
            setCourse(parsed.course);
            if (Array.isArray(parsed.students)) setStudents(parsed.students);
            setIsLoading(false);
            setCacheSource("⚡ Local Cache (0ms)");
            fetchData(true);
            return;
          }
        }

        // Fallback to all courses cache
        const allCoursesRaw = localStorage.getItem("maya_academics_courses_cache");
        if (allCoursesRaw) {
          const list = JSON.parse(allCoursesRaw);
          if (Array.isArray(list)) {
            const found = list.find((c: any) => c._id === courseId || c.id === courseId);
            if (found) {
              setCourse(found);
              setIsLoading(false);
              fetchData(true);
              return;
            }
          }
        }
      } catch (e) {
        console.warn("Local cache read error:", e);
      }
    }

    // 2. Fetch fresh from Neon PostgreSQL
    fetchData(false);
  }, [courseId]);

  useEffect(() => {
    fetch('/api/faculty').then(res => res.json()).then(data => setFacultyList(Array.isArray(data) ? data : [])).catch(console.error);
  }, []);

  // Fee Structure Handlers
  const handleSelectFeeBatch = (batchKey: string) => {
    setSelectedFeeBatch(batchKey);
    if (batchKey !== "default" && batchFeeTemplates[batchKey] && batchFeeTemplates[batchKey].length > 0) {
      setFeeStructureTemplate(batchFeeTemplates[batchKey]);
      setExpandedFeeYears([batchFeeTemplates[batchKey][0].year]);
    } else if (course?.feeStructureTemplate && course.feeStructureTemplate.length > 0) {
      const cloned = JSON.parse(JSON.stringify(course.feeStructureTemplate));
      setFeeStructureTemplate(cloned);
      setExpandedFeeYears([cloned[0].year]);
    }
  };

  const toggleFeeYear = (year: number) => {
    setExpandedFeeYears(prev => prev.includes(year) ? prev.filter(y => y !== year) : [...prev, year]);
  };

  const showFeeToast = (msg: string) => {
    setFeeToastMsg(msg);
    setTimeout(() => setFeeToastMsg(""), 3500);
  };

  const handleAddFeeComponent = (yearIndex: number, category: string) => {
    const newTemplate = [...feeStructureTemplate];
    const newComponent: any = {
      category,
      amount: 0,
      isMandatory: true,
      frequency: "Annual"
    };
    if (category === "Transport Fee") {
      newComponent.frequency = "Quarterly";
      newComponent.months = ["Jan-Mar", "Apr-Jun", "Jul-Sep", "Oct-Dec"];
    } else if (["Admission Fee", "Bag Fee", "Uniform Fee", "Tie Fee", "Blazer Fee", "T-Shirt Fee"].includes(category)) {
      newComponent.frequency = "One-Time";
    }
    newTemplate[yearIndex].components.push(newComponent);
    recalculateFeeTotals(newTemplate);
  };

  const handleRemoveFeeComponent = (yearIndex: number, compIndex: number) => {
    const newTemplate = [...feeStructureTemplate];
    newTemplate[yearIndex].components.splice(compIndex, 1);
    recalculateFeeTotals(newTemplate);
  };

  const handleUpdateFeeComponent = (yearIndex: number, compIndex: number, field: string, value: any) => {
    const newTemplate = [...feeStructureTemplate];
    newTemplate[yearIndex].components[compIndex][field] = value;
    recalculateFeeTotals(newTemplate);
  };

  const recalculateFeeTotals = (template: any[]) => {
    template.forEach(yearObj => {
      let total = 0;
      yearObj.components.forEach((c: any) => {
        if (c.frequency === "Quarterly") {
          total += (Number(c.amount) || 0) * 4;
        } else {
          total += Number(c.amount) || 0;
        }
      });
      yearObj.totalYearlyFee = total;
    });
    setFeeStructureTemplate([...template]);
  };

  const grandFeeTotal = feeStructureTemplate.reduce((sum, y) => sum + (y.totalYearlyFee || 0), 0);

  const handleSaveFeeStructure = async () => {
    setIsSavingFees(true);
    try {
      const payload: any = {
        feeStructureTemplate,
        batch: selectedFeeBatch !== "default" ? selectedFeeBatch : undefined,
        applyToStudents: applyFeesToStudents
      };

      const res = await fetch(`/api/courses/${courseId}/fees`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        if (selectedFeeBatch !== "default") {
          setBatchFeeTemplates(prev => ({
            ...prev,
            [selectedFeeBatch]: feeStructureTemplate
          }));
        } else {
          setCourse((prev: any) => ({
            ...prev,
            feeStructureTemplate,
            tuitionFee: grandFeeTotal
          }));
        }
        showFeeToast(selectedFeeBatch !== "default"
          ? `Batch ${selectedFeeBatch} fee structure saved!`
          : "Base course fee structure saved!"
        );
      } else {
        alert("Failed to save fee structure.");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving fee structure.");
    } finally {
      setIsSavingFees(false);
    }
  };

  const updateCurriculum = async (newCurriculum: any[]) => {
    setIsUpdating(true);

    // Optimistic UI update
    const optimisticCourse = { ...course, curriculum: newCurriculum };
    setCourse(optimisticCourse);
    syncCourseToLocalCache(optimisticCourse, students);

    try {
      const res = await fetch(`/api/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ curriculum: newCurriculum }),
      });
      const data = await res.json();
      if (res.ok && !data.error) {
        setCourse(data);
        syncCourseToLocalCache(data, students);
      } else {
        fetchData(true);
        alert(data.error || "Failed to update curriculum in PostgreSQL");
      }
    } catch (err) {
      console.error(err);
      fetchData(true);
    } finally {
      setIsUpdating(false);
      closeModal();
    }
  };

  // --- Curriculum Actions ---
  const handleAddSemester = () => {
    const cur = [...(course.curriculum || [])];
    const newSemNum = parseInt(semNumber) || (cur.length + 1);
    cur.push({
      semester: newSemNum,
      credits: 20,
      sections: [{ name: "Section A", subjects: [] }]
    });
    updateCurriculum(cur);
  };

  const handleAddSection = () => {
    const { semesterIndex } = modalData;
    const cur = [...(course.curriculum || [])];
    const secs = [...(cur[semesterIndex].sections || [])];
    secs.push({
      name: secName || `Section ${String.fromCharCode(65 + secs.length)}`,
      subjects: []
    });
    cur[semesterIndex].sections = secs;
    updateCurriculum(cur);
  };

  const handleDeleteSection = (semesterIndex: number, sectionIndex: number) => {
    if (!confirm("Are you sure you want to delete this section from PostgreSQL?")) return;
    const cur = [...(course.curriculum || [])];
    cur[semesterIndex].sections.splice(sectionIndex, 1);
    updateCurriculum(cur);
  };

  const handleAddSubject = () => {
    const { semesterIndex, sectionIndex } = modalData;
    const cur = [...(course.curriculum || [])];
    const subs = [...(cur[semesterIndex].sections[sectionIndex].subjects || [])];

    subs.push({
      name: subName,
      credits: parseInt(subCredits) || 3,
      facultyId: subFaculty
    });

    cur[semesterIndex].sections[sectionIndex].subjects = subs;

    let totalCredits = 0;
    if (cur[semesterIndex].sections.length > 0) {
      totalCredits = cur[semesterIndex].sections[0].subjects.reduce((sum: number, s: any) => sum + (s.credits || 0), 0);
    }
    cur[semesterIndex].credits = totalCredits;

    updateCurriculum(cur);
  };

  const closeModal = () => {
    setModalType(null);
    setModalData(null);
    setSemNumber("");
    setSecName("");
    setSubName("");
    setSubCredits("3");
    setSubFaculty("");
    setFacultySearch("");
    setShowFacultyDropdown(false);
  };

  if (isLoading) {
    return <CourseDetailSkeleton />;
  }

  if (!course) return <div className="p-8 text-center font-bold">Course Not Found</div>;

  const branch = course.branchId || {};
  const curriculum = course.curriculum || [];
  const themeColor = branch.colorHex || "#4F46E5";
  const filteredStudents = selectedYear === "All" ? students : students.filter(s => (s.sessionYear || 1).toString() === selectedYear);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20 relative font-sans">

      {/* Toast Alert */}
      <AnimatePresence>
        {feeToastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold shadow-2xl flex items-center gap-3 border border-slate-700 text-sm"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>{feeToastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HERO BANNER SECTION */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute inset-0 bg-[#0F172A]" />
        <div
          className="absolute top-0 right-0 w-[800px] h-[800px] rounded-full blur-[100px] opacity-40 pointer-events-none mix-blend-screen"
          style={{ background: `radial-gradient(circle, ${themeColor} 0%, transparent 70%)`, transform: 'translate(30%, -30%)' }}
        />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-emerald-500/20 rounded-full blur-[100px] pointer-events-none mix-blend-screen" style={{ transform: 'translate(-20%, 40%)' }} />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 brightness-100 contrast-150 mix-blend-overlay"></div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8 pt-10 pb-20">

          <div className="flex flex-wrap justify-between items-center gap-4 mb-12">
            <button
              onClick={() => router.push(`/dashboard/academics/branches/${branch._id || branch.id}`)}
              className="group flex items-center gap-3 px-5 py-2.5 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl transition-all"
            >
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center group-hover:-translate-x-1 transition-transform">
                <ChevronLeft className="w-5 h-5 text-white/90" />
              </div>
              <span className="text-white/90 font-bold tracking-wide text-sm">Return to Branch</span>
            </button>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-white/10 text-white text-xs font-bold rounded-xl backdrop-blur-md border border-white/10">
                <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{cacheSource}</span>
              </span>

              <button
                onClick={() => router.push(`/academics/courses/${course._id || course.id}/edit`)}
                className="flex items-center gap-2 px-5 py-2.5 bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl transition-all text-white font-bold text-sm"
              >
                <Settings className="w-4 h-4" />
                Manage Course Settings
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

            <div className="lg:col-span-8 flex flex-col items-start">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center shadow-2xl border border-white/20 backdrop-blur-md" style={{ background: `linear-gradient(135deg, ${themeColor} 0%, ${themeColor}88 100%)` }}>
                  <School className="w-10 h-10 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="px-3 py-1 bg-white/10 text-white/90 border border-white/10 rounded-lg text-xs font-black tracking-widest uppercase shadow-inner">
                      {branch.code || "ACADEMICS"}
                    </span>
                    <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-black tracking-widest uppercase">
                      POSTGRESQL SYNCED
                    </span>
                  </div>
                  <p className="text-white/60 font-bold tracking-wide flex items-center gap-2 text-sm">
                    {branch.name || "Academic Department"} <ChevronRight className="w-3 h-3" /> {course.code}
                  </p>
                </div>
              </div>

              <h1 className="text-4xl lg:text-5xl font-black text-white leading-[1.1] tracking-tight mb-6">
                {course.name}
              </h1>

              <div className="flex flex-wrap gap-3">
                {course.coordinator && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
                    <User className="w-4 h-4 text-white/50" />
                    <span className="text-white/80 font-bold text-xs">Coordinator: {course.coordinator}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
                  <Wallet className="w-4 h-4 text-white/50" />
                  <span className="text-white/80 font-bold text-xs">
                    Total Fee: {course.tuitionFee ? `₹${Number(course.tuitionFee).toLocaleString('en-IN')}` : "Free"}
                  </span>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl">
                  <Calendar className="w-4 h-4 text-white/50" />
                  <span className="text-white/80 font-bold text-xs">{course.totalSemesters || 8} Semesters</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-4">
              <StatGlass val={students.length.toString()} label="Enrolled Students" icon={<Users />} />
              <StatGlass val={`${course.duration || 4} Yrs`} label="Program Duration" icon={<Timer />} />
              <StatGlass val={(curriculum.reduce((s: any, c: any) => s + (c.credits || 0), 0) || 160).toString()} label="Total Credits" icon={<GraduationCap />} />
              <StatGlass val={(course.intakeCapacity || 60).toString()} label="Intake Capacity" icon={<Layers />} />
            </div>

          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="max-w-7xl mx-auto px-6 lg:px-8 -mt-6 relative z-20">

        <div className="flex gap-2 p-2 bg-white rounded-2xl shadow-lg border border-slate-100 max-w-fit mb-10">
          <TabButton active={activeTab === 'curriculum'} onClick={() => setActiveTab('curriculum')} icon={<Map />} label="Curriculum Matrix" color={themeColor} />
          <TabButton active={activeTab === 'students'} onClick={() => setActiveTab('students')} icon={<Users />} label="Student Roster" color={themeColor} />
          <TabButton active={activeTab === 'fees'} onClick={() => setActiveTab('fees')} icon={<Wallet />} label="Fee Structure & Batches" color={themeColor} />
        </div>

        <div className="min-h-[500px]">
          {activeTab === 'curriculum' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">

              <div className="flex flex-col sm:flex-row justify-between items-center gap-6 p-6 bg-white rounded-[2rem] shadow-sm border border-slate-100">
                <div className="flex items-center gap-4 px-2">
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                    <Map className="w-6 h-6 text-slate-700" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Academic Curriculum Matrix</h2>
                    <p className="text-slate-500 font-semibold text-sm">Map of semesters and assigned subjects</p>
                  </div>
                </div>
                <button
                  onClick={() => setModalType("semester")}
                  className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold shadow-xl hover:-translate-y-1 hover:shadow-[0_10px_20px_rgba(0,0,0,0.15)] transition-all"
                >
                  <Plus className="w-5 h-5" />
                  Add Semester
                </button>
              </div>

              {curriculum.length === 0 ? (
                <div className="w-full bg-white rounded-[3rem] border border-slate-100 p-20 text-center shadow-sm">
                  <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <BookOpen className="w-12 h-12 text-slate-300" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 mb-3">Empty Curriculum</h3>
                  <p className="text-slate-500 font-medium max-w-md mx-auto mb-8">
                    The curriculum matrix is currently empty. Start by adding semesters and subjects to build out the academic structure.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {curriculum.map((sem: any, idx: number) => (
                    <div key={idx} className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative">

                      {/* Semester Header */}
                      <div className="flex justify-between items-start mb-8 pb-6 border-b border-slate-100">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-2xl shadow-inner" style={{ backgroundColor: themeColor + '15', color: themeColor }}>
                            {sem.semester}
                          </div>
                          <div>
                            <h3 className="text-2xl font-black text-slate-900">Semester {sem.semester}</h3>
                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">{sem.credits || 0} Expected Credits</p>
                          </div>
                        </div>
                        <button
                          onClick={() => { setModalType("section"); setModalData({ semesterIndex: idx }); }}
                          className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 font-bold rounded-xl text-sm hover:bg-indigo-100 transition-colors"
                        >
                          <Plus className="w-4 h-4" /> Section
                        </button>
                      </div>

                      {/* Sections List */}
                      {(!sem.sections || sem.sections.length === 0) ? (
                        <div className="flex flex-col items-center py-6 border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/50">
                          <p className="text-sm font-semibold text-slate-500">No sections configured.</p>
                        </div>
                      ) : (
                        <div className="space-y-6">
                          {sem.sections.map((sec: any, sIdx: number) => (
                            <div key={sIdx} className="bg-[#F8FAFC] rounded-2xl p-5 border border-slate-100">

                              <div className="flex justify-between items-center mb-4">
                                <h4 className="font-bold text-slate-700">{sec.name}</h4>
                                <div className="flex gap-2">
                                  <button onClick={() => { setModalType("subject"); setModalData({ semesterIndex: idx, sectionIndex: sIdx }); }} className="text-indigo-600 p-1.5 hover:bg-indigo-100 rounded-lg">
                                    <Plus className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => handleDeleteSection(idx, sIdx)} className="text-rose-500 p-1.5 hover:bg-rose-100 rounded-lg">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-3">
                                {(!sec.subjects || sec.subjects.length === 0) ? (
                                  <p className="text-xs text-slate-400 font-medium italic">No subjects added.</p>
                                ) : (
                                  sec.subjects.map((sub: any, subIdx: number) => (
                                    <div key={subIdx} className="flex items-center justify-between bg-white p-3 rounded-xl shadow-sm border border-slate-100">
                                      <div className="flex items-center gap-3">
                                        <Book className="w-4 h-4 text-slate-400" />
                                        <div>
                                          <p className="text-sm font-bold text-slate-900">{sub.name}</p>
                                          <p className="text-[10px] font-bold text-slate-400">Instr: {sub.facultyId || "Not Allocated"}</p>
                                        </div>
                                      </div>
                                      <span className="px-2 py-1 bg-amber-50 text-amber-600 rounded-lg text-xs font-black">{sub.credits} Cr</span>
                                    </div>
                                  ))
                                )}
                              </div>

                            </div>
                          ))}
                        </div>
                      )}

                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'students' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Year Filter Controls */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Filter Year:</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                  >
                    <option value="All">All Years ({students.length})</option>
                    {Array.from(new Set(students.map(s => String(s.sessionYear || "1")))).sort().map(year => (
                      <option key={year} value={year}>Year {year}</option>
                    ))}
                  </select>
                </div>
                <span className="text-xs font-bold text-slate-500">Showing {filteredStudents.length} of {students.length} students</span>
              </div>

              {filteredStudents.length === 0 ? (
                <div className="w-full bg-white rounded-[3rem] border border-slate-100 p-20 text-center shadow-sm">
                  <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Users className="w-12 h-12 text-indigo-300" />
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 mb-3">No Students Enrolled</h3>
                  <p className="text-slate-500 font-medium max-w-md mx-auto text-sm">
                    {selectedYear === "All"
                      ? `No active students are currently enrolled in ${course.code}. Once admissions are approved, they will appear here.`
                      : `No students found for Year ${selectedYear}.`}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h3 className="text-lg font-black text-slate-900">Enrolled Students ({filteredStudents.length})</h3>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {filteredStudents.map((s, idx) => (
                      <div key={idx} onClick={() => router.push(`/dashboard/students/${s._id || s.id}`)} className="p-6 hover:bg-slate-50 transition-colors flex items-center gap-6 cursor-pointer group">
                        <div className="w-14 h-14 bg-indigo-50 rounded-full flex items-center justify-center border border-indigo-100 overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
                          {s.applicantPhoto ? (
                            <img src={s.applicantPhoto} alt="Student" className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-6 h-6 text-indigo-300" />
                          )}
                        </div>
                        <div className="flex-1">
                          <h4 className="text-lg font-black text-slate-900 leading-tight group-hover:text-indigo-600 transition-colors">
                            {s.firstName} {s.lastName}
                          </h4>
                          <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-wider">
                            ID: {s.studentId || s.admissionNumber || "PENDING"}
                          </p>
                        </div>
                        <div className="text-right hidden sm:block">
                          <div className="flex gap-2 justify-end mb-1">
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-black uppercase tracking-wider">
                              YEAR {s.sessionYear || 1}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-400">{s.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'fees' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Fee Top Header Bar */}
              <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 p-6 bg-white rounded-[2rem] shadow-sm border border-slate-100">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                    <Wallet className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Course Fee Structure</h2>
                    <p className="text-slate-500 font-semibold text-sm">
                      Manage year-wise fee breakdown and custom fees by academic batch
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
                  {/* Select Batch Dropdown */}
                  <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 px-4 py-2 rounded-2xl">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider">Select Batch:</span>
                    <select
                      value={selectedFeeBatch}
                      onChange={(e) => handleSelectFeeBatch(e.target.value)}
                      className="bg-white border border-slate-300 px-3 py-1.5 rounded-xl text-xs font-black text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                    >
                      <option value="default">Default / Base Template</option>
                      {availableFeeBatches.map(b => (
                        <option key={b} value={b}>
                          Batch {b} {batchFeeTemplates[b] ? "★ (Custom Fee)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Grand Total */}
                  <div className="bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl hidden sm:block text-right">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Program Fee</p>
                    <p className="text-lg font-black text-slate-900 font-mono">₹{grandFeeTotal.toLocaleString('en-IN')}</p>
                  </div>

                  {/* Save Button */}
                  <div className="flex flex-col items-end gap-1">
                    <button
                      onClick={handleSaveFeeStructure}
                      disabled={isSavingFees}
                      className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold shadow-lg hover:shadow-emerald-600/25 transition-all text-sm cursor-pointer"
                    >
                      {isSavingFees ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Fee Structure
                    </button>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-slate-500">
                      <input
                        type="checkbox"
                        checked={applyFeesToStudents}
                        onChange={(e) => setApplyFeesToStudents(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>Sync with students</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Year Wise Cards */}
              <div className="space-y-6">
                {feeStructureTemplate.map((yearObj, yearIndex) => {
                  const isExpanded = expandedFeeYears.includes(yearObj.year);

                  return (
                    <div key={yearObj.year} className="bg-white rounded-[2rem] border border-slate-100 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden transition-all">
                      {/* Year Card Header */}
                      <button
                        type="button"
                        onClick={() => toggleFeeYear(yearObj.year)}
                        className="w-full px-7 py-5 flex items-center justify-between bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg transition-colors ${
                            isExpanded ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' : 'bg-white border border-slate-200 text-slate-700'
                          }`}>
                            {yearObj.year}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-xl font-black text-slate-900">Academic Year {yearObj.year}</h3>
                              <span className="px-2.5 py-0.5 bg-slate-200/70 text-slate-600 text-[10px] font-black rounded-lg uppercase tracking-wider">
                                {yearObj.components?.length || 0} Components
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-400 mt-0.5">
                              Click to view and configure component breakdown
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Year {yearObj.year} Total</p>
                            <p className="text-xl font-black text-slate-900 font-mono">
                              ₹{(yearObj.totalYearlyFee || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </div>
                        </div>
                      </button>

                      {/* Year Card Details */}
                      {isExpanded && (
                        <div className="p-7 border-t border-slate-100 space-y-4">
                          {/* Table Header */}
                          <div className="grid grid-cols-12 gap-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                            <div className="col-span-12 sm:col-span-5">Fee Category</div>
                            <div className="col-span-6 sm:col-span-3">Frequency</div>
                            <div className="col-span-4 sm:col-span-3">Amount (₹)</div>
                            <div className="col-span-2 sm:col-span-1 text-right">Action</div>
                          </div>

                          {/* Components List */}
                          <div className="space-y-2.5">
                            {yearObj.components?.map((comp: any, compIndex: number) => (
                              <div
                                key={compIndex}
                                className="grid grid-cols-12 gap-3 items-center bg-slate-50/70 hover:bg-slate-50 border border-slate-200/60 rounded-2xl p-3.5 transition-colors"
                              >
                                {/* Category */}
                                <div className="col-span-12 sm:col-span-5">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                      <DollarSign className="w-4 h-4" />
                                    </div>
                                    <select
                                      value={comp.category}
                                      onChange={e => handleUpdateFeeComponent(yearIndex, compIndex, "category", e.target.value)}
                                      className="w-full bg-white border border-slate-200 text-xs font-bold text-slate-900 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/20"
                                    >
                                      <option value={comp.category}>{comp.category}</option>
                                      {PREDEFINED_FEES.filter(f => f !== comp.category).map(f => (
                                        <option key={f} value={f}>{f}</option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                {/* Frequency */}
                                <div className="col-span-6 sm:col-span-3">
                                  <select
                                    value={comp.frequency}
                                    onChange={e => handleUpdateFeeComponent(yearIndex, compIndex, "frequency", e.target.value)}
                                    className="w-full bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/20"
                                  >
                                    <option value="Annual">Annual (Yearly)</option>
                                    <option value="Quarterly">Quarterly (×4)</option>
                                    <option value="One-Time">One-Time (Kit / Admission)</option>
                                    <option value="Monthly">Monthly</option>
                                  </select>
                                </div>

                                {/* Amount */}
                                <div className="col-span-4 sm:col-span-3 relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                                  <input
                                    type="number"
                                    value={comp.amount}
                                    onChange={e => handleUpdateFeeComponent(yearIndex, compIndex, "amount", Number(e.target.value))}
                                    placeholder="0"
                                    className="w-full bg-white border border-slate-200 text-slate-900 text-xs font-black font-mono rounded-xl pl-7 pr-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/20"
                                  />
                                </div>

                                {/* Delete */}
                                <div className="col-span-2 sm:col-span-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFeeComponent(yearIndex, compIndex)}
                                    className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                                    title="Delete component"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Add Fee Component Button */}
                          <div className="pt-3 flex justify-center">
                            <div className="relative">
                              <select
                                value=""
                                onChange={e => handleAddFeeComponent(yearIndex, e.target.value)}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                              >
                                <option value="" disabled>Add new fee component...</option>
                                {PREDEFINED_FEES.map(f => (
                                  <option key={f} value={f}>{f}</option>
                                ))}
                              </select>
                              <div className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors cursor-pointer">
                                <Plus className="w-3.5 h-3.5 text-slate-600" />
                                Add Fee Component to Year {yearObj.year}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>

      </div>

      {/* MODALS */}
      <AnimatePresence>
        {modalType && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={closeModal} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 p-8">

              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black text-slate-900">
                  {modalType === 'semester' && "New Semester"}
                  {modalType === 'section' && "Add Section"}
                  {modalType === 'subject' && "New Subject"}
                </h2>
                <button onClick={closeModal} className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-200">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-6">
                {modalType === 'semester' && (
                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Semester Number</label>
                    <input type="number" placeholder="e.g. 1" value={semNumber} onChange={e => setSemNumber(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm" />
                  </div>
                )}
                {modalType === 'section' && (
                  <div>
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Section Name</label>
                    <input type="text" placeholder="e.g. Section A" value={secName} onChange={e => setSecName(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm" />
                  </div>
                )}
                {modalType === 'subject' && (
                  <>
                    <div>
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Subject Name</label>
                      <input type="text" placeholder="e.g. Data Structures" value={subName} onChange={e => setSubName(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Credits</label>
                      <input type="number" placeholder="3" value={subCredits} onChange={e => setSubCredits(e.target.value)} className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm" />
                    </div>
                    <div className="relative">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Allocate Faculty (Optional)</label>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Search and select faculty..."
                          value={facultySearch}
                          onChange={e => {
                            setFacultySearch(e.target.value);
                            setShowFacultyDropdown(true);
                            if (!e.target.value) setSubFaculty("");
                          }}
                          onFocus={() => setShowFacultyDropdown(true)}
                          className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                        />
                        {showFacultyDropdown && facultyList.length > 0 && (
                          <div className="absolute z-50 w-full mt-2 bg-white border border-slate-100 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.1)] max-h-48 overflow-y-auto">
                            {facultyList.filter(f => (f.firstName + ' ' + f.lastName).toLowerCase().includes(facultySearch.toLowerCase())).map(f => (
                              <div
                                key={f._id}
                                className="p-3 hover:bg-indigo-50 cursor-pointer border-b border-slate-50 last:border-0"
                                onClick={() => {
                                  setSubFaculty(`${f.firstName} ${f.lastName}`);
                                  setFacultySearch(`${f.firstName} ${f.lastName}`);
                                  setShowFacultyDropdown(false);
                                }}
                              >
                                <p className="font-bold text-slate-800 text-xs">{f.firstName} {f.lastName}</p>
                                <p className="text-[10px] font-semibold text-slate-400">{f.email}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="mt-8 flex gap-4">
                <button onClick={closeModal} className="flex-1 py-3.5 bg-slate-50 text-slate-600 font-bold rounded-xl hover:bg-slate-100 transition-colors text-sm">Cancel</button>
                <button
                  onClick={() => {
                    if (modalType === 'semester') handleAddSemester();
                    if (modalType === 'section') handleAddSection();
                    if (modalType === 'subject') handleAddSubject();
                  }}
                  disabled={isUpdating}
                  className="flex-1 py-3.5 bg-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition-colors flex justify-center items-center gap-2 text-sm"
                >
                  {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Save to PostgreSQL"}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

function StatGlass({ val, label, icon }: any) {
  return (
    <div className="bg-white/10 backdrop-blur-md border border-white/10 p-5 rounded-[24px] flex flex-col justify-between h-32 group hover:bg-white/20 transition-all">
      <div className="flex justify-between items-start">
        <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-white">
          {React.cloneElement(icon, { className: "w-5 h-5" })}
        </div>
        <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <ArrowRight className="w-4 h-4 text-white" />
        </div>
      </div>
      <div>
        <p className="text-2xl font-black text-white leading-none mb-1">{val}</p>
        <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest">{label}</p>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, color }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 px-6 py-3.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${active
        ? "bg-slate-900 text-white shadow-md"
        : "bg-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        }`}
    >
      <div className={active ? "text-white" : "text-slate-400"}>
        {React.cloneElement(icon, { className: "w-4 h-4" })}
      </div>
      {label}
    </button>
  );
}
