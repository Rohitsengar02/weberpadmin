"use client";

import { useState, useEffect, useMemo, useRef, useDeferredValue } from "react";
import { preload } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CreditCard,
  Landmark,
  Users,
  User,
  Wallet,
  CheckCircle2,
  Plus,
  X,
  Loader2,
  FileText,
  Search,
  AlertTriangle,
  RefreshCw,
  Printer,
  Bell,
  ShoppingBag,
  Shirt,
  Calendar,
  Layers,
  Settings,
  Copy,
  ChevronDown,
  Trash2,
  Zap,
  ChevronLeft,
  ChevronRight,
  Info,
  Clock,
  Briefcase,
  GraduationCap,
  Receipt,
  ExternalLink,
  ArrowRight,
  Tag,
  ShieldCheck,
  Sparkles,
  Edit3,
  Check,
  Download
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLiveFetch } from "@/lib/liveData";
import OverflowTabs from "@/components/OverflowTabs";
import PickerMenu from "@/components/PickerMenu";
import { useShowMore } from "@/components/ShowMore";
import { applyFeePayment, feeHeadKey, hasFeeData, type FeeHeadPayment } from "@/lib/feeAllocation";

const ReceiptModal = dynamic(() => import("@/components/ReceiptModal"), { ssr: false });

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** Runs a calculation the first time its result is needed, then keeps the result. */
function once<T>(calculate: () => T) {
  let result: { value: T } | undefined;
  return () => (result ??= { value: calculate() }).value;
}

const NO_ROWS: any[] = [];
const FINANCE_FILTERS_KEY = "mayacollage_finance_filters_state";

function getInitialFinanceFilter(paramKey: string, storageKey: string, fallback: any) {
  if (typeof window === "undefined") return fallback;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has(paramKey)) {
      const val = params.get(paramKey);
      if (val !== null && val !== "") return val;
    }
    const raw = sessionStorage.getItem(FINANCE_FILTERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed[storageKey] !== undefined && parsed[storageKey] !== null) {
        return parsed[storageKey];
      }
    }
  } catch (_) {}
  return fallback;
}

const AVATAR_COLORS = [
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-blue-100 text-blue-800",
  "bg-emerald-100 text-emerald-800",
  "bg-purple-100 text-purple-800",
  "bg-indigo-100 text-indigo-800"
];

// Standard fee categories matching the Course Creation & Curriculum system
export const COURSE_CREATION_CATEGORIES = [
  { name: "Tuition Fee", code: "tuition", defaultAmount: 45000, type: "Academic" },
  { name: "Admission Fee", code: "admission", defaultAmount: 10000, type: "Academic" },
  { name: "Exam Fee", code: "exam", defaultAmount: 2500, type: "Academic" },
  { name: "Practical Fee", code: "practical", defaultAmount: 3000, type: "Academic" },
  { name: "Student Kit Fee", code: "kit", defaultAmount: 3500, type: "Kit/Uniform" },
  { name: "Uniform Fee", code: "uniform", defaultAmount: 2200, type: "Kit/Uniform" },
  { name: "Blazer Fee", code: "blazer", defaultAmount: 2800, type: "Kit/Uniform" },
  { name: "Bag Fee", code: "bag", defaultAmount: 850, type: "Kit/Uniform" },
  { name: "Tie Fee", code: "tie", defaultAmount: 250, type: "Kit/Uniform" },
  { name: "T-Shirt Fee", code: "tshirt", defaultAmount: 650, type: "Kit/Uniform" },
  { name: "Lab Coat Fee", code: "labcoat", defaultAmount: 750, type: "Kit/Uniform" },
  { name: "Book Fee", code: "book", defaultAmount: 3500, type: "Kit/Uniform" },
  { name: "Transport Fee", code: "transport", defaultAmount: 12000, type: "Facility/Lab" },
  { name: "Breakage Fine", code: "fine", defaultAmount: 500, type: "Fine/Penalty" },
  { name: "Other Fee", code: "other", defaultAmount: 1000, type: "Other" }
];

function getAvatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < (name || "").length; i++) {
    hash = (hash + name.charCodeAt(i)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[hash] || AVATAR_COLORS[0];
}

// Micro Bar Chart Component for Cards
function MicroBarChart({ color = "blue" }: { color?: "blue" | "emerald" | "rose" | "purple" }) {
  const bgClasses = {
    blue: "bg-blue-300",
    emerald: "bg-emerald-300",
    rose: "bg-rose-300",
    purple: "bg-purple-300"
  };
  return (
    <div className="hidden sm:max-lg:flex 2xl:flex items-end gap-1 h-9 shrink-0 opacity-80">
      <div className={`w-1 rounded-full h-3.5 ${bgClasses[color]}`} />
      <div className={`w-1 rounded-full h-5 ${bgClasses[color]}`} />
      <div className={`w-1 rounded-full h-7 ${bgClasses[color]}`} />
      <div className={`w-1 rounded-full h-9 ${bgClasses[color]}`} />
    </div>
  );
}

// Shimmer Skeleton for Finance Dashboard
function FinanceSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* 4 Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 bg-slate-100 rounded-2xl" />
              <div className="space-y-2">
                <div className="h-3 w-20 bg-slate-100 rounded" />
                <div className="h-6 w-28 bg-slate-200 rounded" />
                <div className="h-3 w-16 bg-slate-100 rounded" />
              </div>
            </div>
            <div className="h-8 w-6 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      {/* Search & Filter Skeleton */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
        <div className="h-10 w-72 bg-slate-100 rounded-xl" />
        <div className="flex gap-2">
          <div className="h-10 w-20 bg-slate-100 rounded-xl" />
          <div className="h-10 w-24 bg-slate-100 rounded-xl" />
          <div className="h-10 w-20 bg-slate-100 rounded-xl" />
        </div>
      </div>

      {/* Roster Skeleton */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 flex-1">
              <div className="w-10 h-10 rounded-xl bg-slate-100" />
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
            </div>
            <div className="h-6 w-20 bg-slate-100 rounded-full" />
            <div className="h-5 w-44 bg-slate-100 rounded" />
            <div className="flex gap-2">
              <div className="h-8 w-24 bg-slate-100 rounded-xl" />
              <div className="h-8 w-24 bg-slate-100 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Shimmer Skeleton for Collect Fee / Edit Fee Structure Modal
function CollectFeeModalSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {[1, 2].map((yrNum) => (
        <div key={yrNum} className="bg-slate-50 border border-slate-200/90 rounded-2xl p-5 space-y-4">
          {/* Header Row Skeleton */}
          <div className="flex justify-between items-center border-b border-slate-200/70 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 bg-indigo-200/70 rounded-lg shrink-0" />
              <div className="h-4 w-32 bg-slate-200/90 rounded-md" />
              <div className="h-3 w-48 bg-slate-200/60 rounded-md hidden sm:block" />
            </div>
            <div className="h-6 w-28 bg-emerald-100/80 rounded-md" />
          </div>

          {/* Component Input Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((c) => (
              <div key={c} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2.5 shadow-2xs">
                <div className="flex justify-between items-center">
                  <div className="h-3.5 w-24 bg-slate-200/80 rounded" />
                  <div className="h-2.5 w-16 bg-indigo-100 rounded" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="h-2 w-12 bg-slate-200/70 rounded mb-1.5" />
                    <div className="h-9 w-full bg-slate-50 rounded-lg border border-slate-200/70" />
                  </div>
                  <div>
                    <div className="h-2 w-12 bg-emerald-200/70 rounded mb-1.5" />
                    <div className="h-9 w-full bg-slate-50 rounded-lg border border-slate-200/70" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Discount Block Skeleton */}
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-300/80 shrink-0" />
                <div className="space-y-1">
                  <div className="h-3 w-48 bg-emerald-200/80 rounded" />
                  <div className="h-2 w-64 bg-emerald-100/80 rounded hidden sm:block" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <div className="h-2.5 w-24 bg-emerald-200/80 rounded mb-1.5" />
                <div className="h-9 w-full bg-white rounded-xl border border-emerald-300/70" />
              </div>
              <div>
                <div className="h-2.5 w-36 bg-emerald-200/80 rounded mb-1.5" />
                <div className="h-9 w-full bg-white rounded-xl border border-emerald-300/70" />
              </div>
            </div>
          </div>

          {/* Add extra charge skeleton */}
          <div className="w-full h-8 border border-dashed border-slate-200 rounded-xl bg-white/40" />
        </div>
      ))}

      {/* Add another academic year skeleton */}
      <div className="w-full h-11 border-2 border-dashed border-indigo-200/70 rounded-xl bg-indigo-50/40" />
    </div>
  );
}

export default function FinanceDashboard() {
  // The browser starts this download while it is still fetching the page's scripts.
  if (typeof window === "undefined") preload("/api/finance/bundle", { as: "fetch", crossOrigin: "anonymous" });
  const [liveFetch, live] = useLiveFetch();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "student_accounts" | "fee_records" | "categories" | "receipts" | "alerts" | "branch_course" | "payouts" | "course_batch_report"
  >(() => getInitialFinanceFilter("tab", "activeTab", "student_accounts"));

  // Course & Batch Fee Summary Report State
  const [reportViewMode, setReportViewMode] = useState<"course" | "batch" | "course_batch">("course");
  const [reportCourseFilter, setReportCourseFilter] = useState<string>("all");
  const [reportBatchFilter, setReportBatchFilter] = useState<string>("all");
  const [reportIncludeStudents, setReportIncludeStudents] = useState<boolean>(false);

  const [stats, setStats] = useState({ totalCollected: 0, totalReceivable: 0, activeStudentCount: 0 });
  const [transactions, setTransactions] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [categories, setCategories] = useState<any[]>([]);
  const [alertsData, setAlertsData] = useState<{ summary: any; alerts: any[]; defaulters: any[] }>({
    summary: { totalAlerts: 0, totalDefaultersCount: 0, totalOutstandingSum: 0, highRiskCount: 0 },
    alerts: [],
    defaulters: []
  });

  // Student Accounts Search, Infinite Scroll & Filters (Preserved across profile navigation)
  const [searchQuery, setSearchQuery] = useState(() => getInitialFinanceFilter("q", "searchQuery", ""));
  const [selectedCourse, setSelectedCourse] = useState(() => getInitialFinanceFilter("course", "selectedCourse", "all"));
  const [selectedYear, setSelectedYear] = useState(() => getInitialFinanceFilter("year", "selectedYear", "all"));
  const [selectedSemester, setSelectedSemester] = useState(() => getInitialFinanceFilter("sem", "selectedSemester", "all"));
  const [osFilter, setOsFilter] = useState<"all" | "os_due" | "cleared">(() => getInitialFinanceFilter("os", "osFilter", "all"));
  const [visibleCount, setVisibleCount] = useState<number>(() => {
    const count = Number(getInitialFinanceFilter("count", "visibleCount", 20));
    return count > 20 ? count : 20;
  });
  const scrollSentinelRef = useRef<HTMLDivElement | null>(null);
  const isHydratedFiltersRef = useRef(false);
  const pendingScrollYRef = useRef<number | null>(null);

  const [students, setStudents] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);

  // Fee Records Filter State
  const [recordSemesterFilter, setRecordSemesterFilter] = useState("all");
  const [recordYearFilter, setRecordYearFilter] = useState("all");
  const [recordCategoryFilter, setRecordCategoryFilter] = useState("all");
  const [recordSearch, setRecordSearch] = useState("");

  // Receipt Hub State
  const [receiptFilterType, setReceiptFilterType] = useState<"all" | "student" | "employee">("all");
  const [receiptSearchQuery, setReceiptSearchQuery] = useState("");
  const [selectedReceiptForModal, setSelectedReceiptForModal] = useState<any>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Student Account Statement Modal State
  const [selectedStudentForStatement, setSelectedStudentForStatement] = useState<any>(null);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);
  const [studentStatementData, setStudentStatementData] = useState<any>(null);
  const [isLoadingStatement, setIsLoadingStatement] = useState(false);
  const [statementSidebarTab, setStatementSidebarTab] = useState<"all" | "categories" | "transactions">("all");
  const statementCacheRef = useRef<Record<string, any>>({});

  // Add Fee / Collect Payment Modal State
  const [isAddFeeModalOpen, setIsAddFeeModalOpen] = useState(false);
  const [collectFeeModalTab, setCollectFeeModalTab] = useState<"pay" | "structure">("pay");
  const [selectedStudentForFee, setSelectedStudentForFee] = useState<any>(null);
  const [isSubmittingFee, setIsSubmittingFee] = useState(false);
  const [editFeeYears, setEditFeeYears] = useState<any[]>([]);
  const [isSavingFeeEdit, setIsSavingFeeEdit] = useState(false);
  const [isLoadingFeeStructure, setIsLoadingFeeStructure] = useState(false);
  const [feeCategorySearch, setFeeCategorySearch] = useState("");
  const [isFeeCatDropdownOpen, setIsFeeCatDropdownOpen] = useState(false);
  const feeCatDropdownRef = useRef<HTMLDivElement>(null);

  // Other Fees & Add-ons Multi-Select State
  const [isOtherFeesModalOpen, setIsOtherFeesModalOpen] = useState(false);
  const [selectedAddonFees, setSelectedAddonFees] = useState<Array<{ code: string; name: string; amount: number; type?: string }>>([]);
  const [otherFeesSearch, setOtherFeesSearch] = useState("");

  // Heads ticked for this receipt (key -> amount typed) and heads added from the
  // fee categories that the student's year does not have yet
  const [headPays, setHeadPays] = useState<Record<string, string>>({});
  const [extraHeads, setExtraHeads] = useState<Array<{ code: string; name: string; amount: number }>>([]);
  const payingByHead = Object.keys(headPays).length > 0;

  const [feeForm, setFeeForm] = useState({
    studentId: "",
    year: 1,
    category: "tuition",
    categoryName: "Tuition Fee",
    amount: "",
    paymentMethod: "Cash",
    receiptNumber: "",
    transactionId: "",
    paymentDate: new Date().toISOString().split("T")[0],
    semester: 1,
    notes: ""
  });

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: "",
    code: "",
    type: "Kit/Uniform",
    defaultAmount: "",
    frequency: "One-Time",
    isMandatory: false,
    description: ""
  });
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false);

  // Send Alert Modal State
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [alertTargetStudent, setAlertTargetStudent] = useState<any>(null);
  const [alertForm, setAlertForm] = useState({
    studentId: "",
    alertType: "Outstanding_Dues",
    title: "Fee Due Payment Reminder",
    message: "Dear Student/Parent, your institutional fee balance is currently pending. Please deposit it at the Accounts Office before the upcoming examinations.",
    outstandingAmount: 0,
    channel: "In-App"
  });
  const [isSubmittingAlert, setIsSubmittingAlert] = useState(false);

  // Payout Modal State
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [isSubmittingPayout, setIsSubmittingPayout] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    payeeId: "",
    amount: "",
    payoutType: "Salary",
    designation: "Faculty / Staff",
    paymentDate: new Date().toISOString().split("T")[0],
    paymentMethod: "Bank Transfer",
    notes: ""
  });

  // Course Fee Configuration Modal State
  const [isCourseFeeModalOpen, setIsCourseFeeModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);
  const [courseFeeForm, setCourseFeeForm] = useState({
    tuitionFee: "",
    semesterFee: "",
    applyToStudents: true
  });
  const [isSavingCourseFee, setIsSavingCourseFee] = useState(false);

  const [toastMsg, setToastMsg] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = async (showLoader = false, forceBust = false) => {
    if (showLoader && !stats.totalReceivable) setIsLoading(true);
    if (forceBust) setIsRefreshing(true);
    try {
      // 1. Everything the page needs in one request
      const bundleRes = await liveFetch("/api/finance/bundle", forceBust);
      if (bundleRes.ok) {
        const bundle = await bundleRes.json();
        if (bundle && bundle.stats) {
          setStats(bundle.stats);
          setTransactions(Array.isArray(bundle.transactions) ? bundle.transactions : []);
          setPayouts(Array.isArray(bundle.payouts) ? bundle.payouts : []);
          setStaffList(Array.isArray(bundle.staffList) ? bundle.staffList : []);
          setBranches(Array.isArray(bundle.branches) ? bundle.branches : []);
          setCourses(Array.isArray(bundle.courses) ? bundle.courses : []);
          setStudents(Array.isArray(bundle.students) ? bundle.students : []);
          setCategories(Array.isArray(bundle.categories) ? bundle.categories : []);
          setAlertsData(bundle.alertsData || { summary: {}, alerts: [], defaulters: [] });

          if (forceBust) showToast("Finance records refreshed.");
          return;
        }
      }

      // 2. Fallback to parallel individual endpoints if bundle fails
      const bustQuery = forceBust ? "?bust=true" : "";
      const [statsRes, txnsRes, payoutsRes, staffRes, branchesRes, coursesRes, studentsRes, categoriesRes, alertsRes] =
        await Promise.all([
          fetch(`/api/finance/stats${bustQuery}`).then(res => res.json()).catch(() => ({})),
          fetch("/api/finance/transactions?limit=250").then(res => res.json()).catch(() => []),
          fetch(`/api/finance/payouts${bustQuery}`).then(res => res.json()).catch(() => []),
          fetch("/api/users/staff").then(res => res.json()).catch(() => []),
          fetch(`/api/branches${bustQuery}`).then(res => res.json()).catch(() => []),
          fetch(`/api/courses${bustQuery}`).then(res => res.json()).catch(() => []),
          fetch(`/api/students${bustQuery}`).then(res => res.json()).catch(() => []),
          fetch(`/api/finance/categories${bustQuery}`).then(res => res.json()).catch(() => []),
          fetch(`/api/finance/alerts${bustQuery}`).then(res => res.json()).catch(() => ({ summary: {}, alerts: [], defaulters: [] }))
        ]);

      const validStats = statsRes || { totalCollected: 0, totalReceivable: 0, activeStudentCount: 0 };
      const validTxns = Array.isArray(txnsRes) ? txnsRes : [];
      const validPayouts = Array.isArray(payoutsRes) ? payoutsRes : [];
      const validStaff = Array.isArray(staffRes) ? staffRes : [];
      const validBranches = Array.isArray(branchesRes) ? branchesRes : [];
      const validCourses = Array.isArray(coursesRes) ? coursesRes : [];
      const validStudents = Array.isArray(studentsRes) ? studentsRes : [];
      const validCategories = Array.isArray(categoriesRes) ? categoriesRes : [];
      const validAlerts = alertsRes && alertsRes.summary ? alertsRes : { summary: {}, alerts: [], defaulters: [] };

      setStats(validStats);
      setTransactions(validTxns);
      setPayouts(validPayouts);
      setStaffList(validStaff);
      setBranches(validBranches);
      setCourses(validCourses);
      setStudents(validStudents);
      setCategories(validCategories);
      setAlertsData(validAlerts);

    } catch (error) {
      console.error("Failed to fetch finance data", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      // 1b. Restore saved active filters & scroll position (e.g. returning from Student profile)
      try {
        const savedFiltersRaw = sessionStorage.getItem(FINANCE_FILTERS_KEY);
        if (savedFiltersRaw) {
          const saved = JSON.parse(savedFiltersRaw);
          if (saved.activeTab) setActiveTab(saved.activeTab);
          if (saved.searchQuery !== undefined) setSearchQuery(saved.searchQuery);
          if (saved.selectedCourse !== undefined) setSelectedCourse(saved.selectedCourse);
          if (saved.selectedYear !== undefined) setSelectedYear(saved.selectedYear);
          if (saved.selectedSemester !== undefined) setSelectedSemester(saved.selectedSemester);
          if (saved.osFilter !== undefined) setOsFilter(saved.osFilter);
          if (saved.visibleCount && Number(saved.visibleCount) > 20) setVisibleCount(Number(saved.visibleCount));
          if (saved.recordSemesterFilter !== undefined) setRecordSemesterFilter(saved.recordSemesterFilter);
          if (saved.recordYearFilter !== undefined) setRecordYearFilter(saved.recordYearFilter);
          if (saved.recordCategoryFilter !== undefined) setRecordCategoryFilter(saved.recordCategoryFilter);
          if (saved.recordSearch !== undefined) setRecordSearch(saved.recordSearch);
          if (saved.receiptFilterType !== undefined) setReceiptFilterType(saved.receiptFilterType);
          if (saved.receiptSearchQuery !== undefined) setReceiptSearchQuery(saved.receiptSearchQuery);

          if (saved.scrollY && Number(saved.scrollY) > 0) {
            pendingScrollYRef.current = Number(saved.scrollY);
          }
        }
      } catch (err) {
        console.warn("Failed to restore finance filters:", err);
      } finally {
        isHydratedFiltersRef.current = true;
      }
    }

  }, []);

  // Shows the last copy at once and runs again when newer data arrives
  useEffect(() => {
    fetchData(true);
  }, [live]);

  // Check URL parameters to auto-open Collect Fee modal for a specific student
  useEffect(() => {
    if (typeof window === "undefined" || students.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const targetStudentId = params.get("collectStudent") || params.get("studentId");
      if (targetStudentId) {
        const found = students.find(s => (s._id || s.id) === targetStudentId || s.enrollmentNumber === targetStudentId || s.admissionNumber === targetStudentId);
        if (found) {
          handleOpenAddFeeModal(found, "pay");
          // Clean the query param from URL so refresh doesn't keep reopening
          params.delete("collectStudent");
          params.delete("studentId");
          const qs = params.toString();
          const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
          window.history.replaceState(null, "", cleanUrl);
        }
      }
    } catch (_) {}
  }, [students.length]);

  // Restore scroll position once student rows have rendered
  useEffect(() => {
    if (pendingScrollYRef.current !== null && students.length > 0) {
      const targetY = pendingScrollYRef.current;
      const t1 = setTimeout(() => {
        window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
      }, 50);
      const t2 = setTimeout(() => {
        if (pendingScrollYRef.current !== null) {
          window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
          pendingScrollYRef.current = null;
        }
      }, 250);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [students.length, visibleCount]);

  // Sync active filters to sessionStorage & browser URL on every change
  useEffect(() => {
    if (typeof window === "undefined" || !isHydratedFiltersRef.current) return;
    try {
      const currentScroll = window.scrollY || window.pageYOffset || 0;
      const stateToSave = {
        activeTab,
        searchQuery,
        selectedCourse,
        selectedYear,
        selectedSemester,
        osFilter,
        visibleCount,
        recordSemesterFilter,
        recordYearFilter,
        recordCategoryFilter,
        recordSearch,
        receiptFilterType,
        receiptSearchQuery,
        scrollY: currentScroll > 0 ? currentScroll : (pendingScrollYRef.current || 0)
      };
      sessionStorage.setItem(FINANCE_FILTERS_KEY, JSON.stringify(stateToSave));

      // Synchronize with URL search parameters so browser Back/Forward retain filters
      const params = new URLSearchParams();
      if (activeTab && activeTab !== "student_accounts") params.set("tab", activeTab);
      if (searchQuery) params.set("q", searchQuery);
      if (selectedCourse && selectedCourse !== "all") params.set("course", selectedCourse);
      if (selectedYear && selectedYear !== "all") params.set("year", selectedYear);
      if (selectedSemester && selectedSemester !== "all") params.set("sem", selectedSemester);
      if (osFilter && osFilter !== "all") params.set("os", osFilter);

      const qs = params.toString();
      const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
      window.history.replaceState(null, "", newUrl);
    } catch (_) {}
  }, [
    activeTab, 
    searchQuery, 
    selectedCourse, 
    selectedYear, 
    selectedSemester, 
    osFilter, 
    visibleCount,
    recordSemesterFilter,
    recordYearFilter,
    recordCategoryFilter,
    recordSearch,
    receiptFilterType,
    receiptSearchQuery
  ]);

  const handleNavigateToStudentProfile = (s: any) => {
    const currentScroll = window.scrollY || window.pageYOffset || 0;
    const filterState = {
      activeTab,
      searchQuery,
      selectedCourse,
      selectedYear,
      selectedSemester,
      osFilter,
      visibleCount,
      recordSemesterFilter,
      recordYearFilter,
      recordCategoryFilter,
      recordSearch,
      receiptFilterType,
      receiptSearchQuery,
      scrollY: currentScroll
    };
    try {
      sessionStorage.setItem(FINANCE_FILTERS_KEY, JSON.stringify(filterState));
    } catch (_) {}

    const returnUrl = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
    router.push(`/dashboard/students/${s._id || s.id}?from=finance&returnUrl=${returnUrl}`);
  };

  const handleResetFinanceFilters = () => {
    setSelectedCourse("all");
    setSelectedYear("all");
    setSelectedSemester("all");
    setOsFilter("all");
    setSearchQuery("");
    setVisibleCount(20);
    try {
      sessionStorage.removeItem(FINANCE_FILTERS_KEY);
      window.history.replaceState(null, "", window.location.pathname);
    } catch (_) {}
  };

  const formatCurrency = (amount: number) => {
    return inr.format(amount || 0);
  };

  const transactionsByStudent = useMemo(() => {
    const groups = new Map<string, typeof transactions>();
    for (const transaction of transactions) {
      const id = transaction.studentId?._id || transaction.studentId?.id || transaction.studentId;
      const group = groups.get(id);
      if (group) group.push(transaction);
      else groups.set(id, [transaction]);
    }
    return groups;
  }, [transactions]);

  const coursesById = useMemo(() => {
    const byId = new Map<any, any>();
    // The first match wins, as it did when the list was searched
    for (const course of courses) for (const id of [course._id, course.id]) if (id && !byId.has(id)) byId.set(id, course);
    return byId;
  }, [courses]);

  // Student Fee Summary Calculation
  const calculateFeeSummary = (student: any) => {
    const courseId = typeof student.selectedProgram === "object" ? student.selectedProgram?._id : (student.selectedProgram || student.selected_program);
    const courseObj = coursesById.get(courseId) || {
      name: student.courseName || student.course_name,
      code: student.courseCode || student.course_code,
      tuitionFee: Number(student.courseTuitionFee || student.course_tuition_fee) || 0
    };

    let courseBaseFee = Number(courseObj?.tuitionFee) || Number(student.courseTuitionFee || student.course_tuition_fee) || Number(student.totalFee || student.total_fee) || 0;
    if (Array.isArray(courseObj?.semesterFees) && courseObj.semesterFees.length > 0) {
      const sumSem = courseObj.semesterFees.reduce((acc: number, sf: any) => acc + (Number(sf.fee) || 0), 0);
      if (sumSem > 0) courseBaseFee = sumSem;
    }

    const feesObj = student?.fees || {};
    const isConfigured = Boolean(feesObj.isConfigured && Array.isArray(feesObj.years) && feesObj.years.length > 0);
    let gross = 0;
    let discount = 0;
    let total = Number(student.totalFee || student.total_fee) || 0;
    let paid = Number(student.paidFee || student.paid_fee) || 0;

    if (isConfigured && feesObj.years) {
      let calcGross = 0;
      let calcPaid = 0;
      feesObj.years.forEach((fy: any) => {
        let yrGross = 0;
        let yrPaid = 0;
        if (fy.components && fy.components.length > 0) {
          fy.components.forEach((c: any) => {
            yrGross += Number(c.amount) || 0;
            yrPaid += Number(c.paid) || 0;
          });
        } else {
          yrGross += (Number(fy.tuition?.total) || 0) + (Number(fy.exam?.total) || 0) + (Number(fy.transport?.total) || 0) + (Number(fy.other?.total) || 0);
          yrPaid += (Number(fy.tuition?.paid) || 0) + (Number(fy.exam?.paid) || 0) + (Number(fy.transport?.paid) || 0) + (Number(fy.other?.paid) || 0);
        }
        const yrDisc = Number(fy.discount) || 0;
        calcGross += Math.max(0, yrGross - yrDisc);
        calcPaid += yrPaid;
      });
      if (calcGross > 0) total = calcGross;
      if (calcPaid > paid) paid = calcPaid;
    }

    if (total === 0 && courseBaseFee > 0) {
      total = courseBaseFee;
      gross = courseBaseFee;
    }

    const studentTxns = transactionsByStudent.get(student._id || student.id) || [];
    const txnSum = studentTxns.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    if (txnSum > paid) {
      paid = txnSum;
    }

    const balance = Math.max(0, total - paid);
    let status: "paid" | "partial" | "unpaid" = "unpaid";

    if (total > 0) {
      if (paid >= total) status = "paid";
      else if (paid > 0) status = "partial";
      else status = "unpaid";
    }

    return { isConfigured, gross, discount, total, paid, balance, status, courseBaseFee, courseObj, studentTxns };
  };

  // Several totals need the same student's summary, so each is worked out once per data load
  const getStudentFeeSummary = useMemo(() => {
    const summaries = new WeakMap<object, ReturnType<typeof calculateFeeSummary>>();
    return (student: any) => {
      let summary = summaries.get(student);
      if (!summary) summaries.set(student, summary = calculateFeeSummary(student));
      return summary;
    };
  }, [coursesById, transactionsByStudent]);

  // Helper to extract student's full batch (e.g. "2023-2026", "2024-2028")
  const getStudentBatch = (s: any): string => {
    // 1. Direct full batch if matches YYYY-YYYY
    if (s.batch && /^\d{4}\s*-\s*\d{4}$/.test(String(s.batch).trim())) {
      return String(s.batch).trim().replace(/\s+/g, "");
    }
    // 2. Direct sessionYear if matches YYYY-YYYY
    const sy = s.sessionYear || s.session_year;
    if (sy && /^\d{4}\s*-\s*\d{4}$/.test(String(sy).trim())) {
      return String(sy).trim().replace(/\s+/g, "");
    }
    // 3. Calculate from admission year and course duration
    const startYr = getStudentStartYear(s);
    if (startYr && /^\d{4}$/.test(startYr)) {
      const startNum = parseInt(startYr, 10);
      const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
      const cObj = courses.find((c: any) => (c._id || c.id) === sCourseId || c.code === s.courseCode || c.name === s.courseName);
      let dur = Number(s.courseDuration || s.course_duration) || Number(cObj?.duration) || 0;
      if (!dur) {
        const cLower = (s.courseName || s.course_name || cObj?.name || "").toLowerCase();
        if (cLower.includes("pharma") && !cLower.includes("d.pharma") && !cLower.includes("mpharma")) dur = 4;
        else if (cLower.includes("b.tech") || cLower.includes("btech")) dur = 4;
        else if (cLower.includes("bca") || cLower.includes("bba")) dur = 3;
        else if (cLower.includes("mba") || cLower.includes("d.pharma") || cLower.includes("mpharma") || cLower.includes("b.ed") || cLower.includes("d.el.ed")) dur = 2;
        else dur = 3;
      }
      return `${startNum}-${startNum + dur}`;
    }
    return s.batch || "";
  };

  // Helper to extract student's starting academic / batch year (e.g. 2023, 2024, 2025)
  const getStudentStartYear = (s: any): string => {
    // 1. Admission year (entry year of student)
    if (s.admissionYear || s.admission_year) {
      const m = String(s.admissionYear || s.admission_year).match(/\b(20\d{2})\b/);
      if (m) return m[1];
    }
    // 2. Session year start (e.g. "2023-2026" -> "2023")
    if (s.sessionYear || s.session_year) {
      const m = String(s.sessionYear || s.session_year).match(/^\s*(20\d{2})/);
      if (m) return m[1];
    }
    // 3. Batch start (e.g. "2023-2026" or "2023")
    if (s.batch) {
      const m = String(s.batch).match(/\b(20\d{2})\b/);
      if (m) return m[1];
    }
    const any = String(s.batch || s.admissionYear || s.admission_year || s.sessionYear || s.session_year || "").match(/\b(20\d{2})\b/);
    return any ? any[1] : "";
  };

  // Helper to extract student's study year (1, 2, 3, 4)
  const getStudentStudyYear = (s: any): number => {
    if (s.courseYear || s.course_year) return Number(s.courseYear || s.course_year);
    const sem = Number(s.selectedSemester || s.selected_semester);
    if (sem > 0) return Math.ceil(sem / 2);
    return 1;
  };

  // Unique list of full batches (e.g. "2023-2026", "2024-2028") - dynamically scoped to selected course if chosen
  const uniqueBatches = useMemo(() => {
    const batchSet = new Set<string>();
    const targetStudents = selectedCourse === "all" 
      ? students 
      : students.filter((s: any) => {
          const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
          return sCourseId === selectedCourse;
        });

    targetStudents.forEach((s: any) => {
      const b = getStudentBatch(s);
      if (b) {
        // Ensure we only show existing current batches (not future 2027+ start years)
        const startYr = parseInt(b.slice(0, 4), 10);
        if (startYr && startYr <= 2026) {
          batchSet.add(b);
        } else if (!startYr) {
          batchSet.add(b);
        }
      }
    });
    return Array.from(batchSet).sort().reverse();
  }, [students, courses, selectedCourse]);

  // Selected course object to know duration and max semesters dynamically
  const activeSelectedCourseObj = useMemo(() => {
    if (selectedCourse === "all") return null;
    return courses.find((c: any) => (c._id || c.id) === selectedCourse);
  }, [courses, selectedCourse]);

  const courseMaxYears = useMemo(() => {
    if (!activeSelectedCourseObj) {
      // Find the maximum duration among all loaded courses/students
      const maxD = courses.reduce((acc: number, c: any) => {
        const d = Number(c.duration) || Number(c.durationYears) || 0;
        return d > acc ? d : acc;
      }, 0);
      return maxD > 0 ? maxD : 4;
    }
    return Number(activeSelectedCourseObj.duration) || Number(activeSelectedCourseObj.durationYears) || 4;
  }, [activeSelectedCourseObj, courses]);

  // Actual active study years present in current filtered course students (e.g. only 1st Year, 2nd Year, etc.)
  const availableStudyYears = useMemo(() => {
    const yearsSet = new Set<number>();
    const targetStudents = selectedCourse === "all"
      ? students
      : students.filter((s: any) => {
          const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
          return sCourseId === selectedCourse;
        });

    targetStudents.forEach((s: any) => {
      const y = getStudentStudyYear(s);
      if (y > 0 && y <= courseMaxYears) yearsSet.add(y);
    });

    // If students have recorded study years, only show those actual years; otherwise fallback up to courseMaxYears
    if (yearsSet.size > 0) {
      return Array.from(yearsSet).sort((a, b) => a - b);
    }
    return Array.from({ length: courseMaxYears }, (_, i) => i + 1);
  }, [students, selectedCourse, courseMaxYears]);

  const courseMaxSemesters = useMemo(() => {
    if (!activeSelectedCourseObj) {
      const maxS = courses.reduce((acc: number, c: any) => {
        const s = Number(c.totalSemesters) || 0;
        return s > acc ? s : acc;
      }, 0);
      return maxS > 0 ? maxS : 8;
    }
    return Number(activeSelectedCourseObj.totalSemesters) || (courseMaxYears * 2);
  }, [activeSelectedCourseObj, courses, courseMaxYears]);

  // Actual active semesters present in current filtered course students
  const availableSemesters = useMemo(() => {
    const semSet = new Set<number>();
    const targetStudents = selectedCourse === "all"
      ? students
      : students.filter((s: any) => {
          const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
          return sCourseId === selectedCourse;
        });

    targetStudents.forEach((s: any) => {
      const sem = Number(s.selectedSemester || s.selected_semester);
      if (sem > 0 && sem <= courseMaxSemesters) semSet.add(sem);
    });

    if (semSet.size > 0) {
      return Array.from(semSet).sort((a, b) => a - b);
    }
    return Array.from({ length: courseMaxSemesters }, (_, i) => i + 1);
  }, [students, selectedCourse, courseMaxSemesters]);

  // Filtered Students Roster. Typing stays smooth because the list follows a moment later
  const deferredSearch = useDeferredValue(searchQuery);
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const fName = s.firstName || s.first_name || "";
      const mName = s.middleName || s.middle_name || "";
      const lName = s.lastName || s.last_name || "";
      const name = (s.name || [fName, mName, lName].filter(Boolean).join(" ")).toLowerCase();
      const enroll = (s.enrollmentNumber || s.enrollment_number || "").toLowerCase();
      const adm = (s.admissionNumber || s.admission_number || "").toLowerCase();
      const code = (s.studentId || s.student_id || "").toLowerCase();
      const query = deferredSearch.toLowerCase().trim();

      const matchesSearch = !query || name.includes(query) || enroll.includes(query) || adm.includes(query) || code.includes(query);
      const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
      const matchesCourse = selectedCourse === "all" || sCourseId === selectedCourse;

      let matchesYear = true;
      if (selectedYear !== "all") {
        if (selectedYear.startsWith("year-")) {
          const targetYr = Number(selectedYear.replace("year-", ""));
          matchesYear = getStudentStudyYear(s) === targetYr;
        } else {
          const qVal = selectedYear.trim();
          const studentB = getStudentBatch(s);
          const startYr = getStudentStartYear(s);
          const bt = String(s.batch || "").trim();
          const ay = String(s.admissionYear || s.admission_year || "").trim();
          const sy = String(s.sessionYear || s.session_year || "").trim();

          matchesYear = 
            studentB === qVal ||
            bt === qVal ||
            startYr === qVal ||
            ay.startsWith(qVal) ||
            sy === qVal ||
            sy.startsWith(qVal);
        }
      }

      let matchesSemester = true;
      if (selectedSemester !== "all") {
        const sem = Number(s.selectedSemester || s.selected_semester || 1);
        matchesSemester = sem === Number(selectedSemester);
      }

      if (!matchesSearch || !matchesCourse || !matchesYear || !matchesSemester) return false;
      if (osFilter === "all") return true;
      const summary = getStudentFeeSummary(s);
      const matchesOS =
        (osFilter === "os_due" && summary.balance > 0) ||
        (osFilter === "cleared" && summary.paid > 0);

      return matchesOS;
    });
  }, [students, deferredSearch, selectedCourse, selectedYear, selectedSemester, osFilter, courses, transactions]);

  // Reset visible count when filter changes (only after initial hydration)
  useEffect(() => {
    if (!isHydratedFiltersRef.current) return;
    setVisibleCount(20);
  }, [searchQuery, selectedCourse, selectedYear, selectedSemester, osFilter]);

  // Lazy loaded students for infinite scroll
  const visibleStudents = useMemo(() => {
    return filteredStudents.slice(0, visibleCount);
  }, [filteredStudents, visibleCount]);

  // Infinite Scroll IntersectionObserver
  useEffect(() => {
    const sentinel = scrollSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => {
            if (prev < filteredStudents.length) {
              return Math.min(prev + 20, filteredStudents.length);
            }
            return prev;
          });
        }
      },
      { root: null, rootMargin: "300px", threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredStudents.length, visibleCount]);

  // Aggregated Overview Metrics
  const institutionalMetrics = useMemo(() => {
    let totalReceivable = 0;
    let totalCollected = 0;
    let defaultersCount = 0;

    students.forEach(s => {
      const summary = getStudentFeeSummary(s);
      totalReceivable += summary.total;
      totalCollected += summary.paid;
      if (summary.balance > 0) defaultersCount++;
    });

    const totalOS = Math.max(0, totalReceivable - totalCollected);
    const recoveryRate = totalReceivable > 0 ? Math.round((totalCollected / totalReceivable) * 100) : 100;

    return { totalReceivable, totalCollected, totalOS, defaultersCount, recoveryRate };
  }, [students, courses, transactions]);

  // Live Totals for Filtered Students in Student Fees tab
  const filteredStudentsSummary = useMemo(() => {
    let totalFee = 0;
    let paidFee = 0;
    let dueFee = 0;
    filteredStudents.forEach(s => {
      const summary = getStudentFeeSummary(s);
      totalFee += summary.total;
      paidFee += summary.paid;
      dueFee += summary.balance;
    });
    return { totalFee, paidFee, dueFee, count: filteredStudents.length };
  }, [filteredStudents, courses, transactions]);

  // All Unique Batches across all students for Report Filters
  const allUniqueBatches = useMemo(() => {
    const bSet = new Set<string>();
    students.forEach((s: any) => {
      const b = getStudentBatch(s);
      if (b) bSet.add(b);
    });
    return Array.from(bSet).sort().reverse();
  }, [students, courses]);

  // Course-wise, Batch-wise & Course+Batch Matrix Aggregations
  const getFeeReportAggregation = useMemo(() => once(() => {
    const resolveStudentCourse = (s: any) => {
      const sCourseId = typeof s.selectedProgram === "object" ? s.selectedProgram?._id : (s.selectedProgram || s.selected_program);
      const cObj = courses.find((c: any) =>
        (c._id || c.id) === sCourseId ||
        (c.code && s.courseCode && c.code === s.courseCode) ||
        (c.name && s.courseName && c.name === s.courseName)
      );
      const courseId = (cObj?._id || cObj?.id || sCourseId || s.courseCode || s.courseName || "unknown").toString();
      const courseName = cObj?.name || s.courseName || s.course_name || "Unassigned Course";
      const courseCode = cObj?.code || s.courseCode || s.course_code || "-";
      return { courseId, courseName, courseCode };
    };

    const filteredReportStudents = students.filter((s: any) => {
      const { courseId } = resolveStudentCourse(s);
      const batch = getStudentBatch(s) || "Unassigned";
      const matchCourse = reportCourseFilter === "all" || courseId === reportCourseFilter;
      const matchBatch = reportBatchFilter === "all" || batch === reportBatchFilter;
      return matchCourse && matchBatch;
    });

    type Bucket = {
      key: string;
      courseId?: string;
      courseName: string;
      courseCode: string;
      batch: string;
      studentCount: number;
      paidCount: number;
      partialCount: number;
      unpaidCount: number;
      totalFee: number;
      paidFee: number;
      dueFee: number;
    };

    const courseMap = new Map<string, Bucket>();
    const batchMap = new Map<string, Bucket>();
    const matrixMap = new Map<string, Bucket>();

    const allCoursesStatsMap = new Map<string, { totalFee: number; paidFee: number; dueFee: number; studentCount: number }>();

    let grandTotalFee = 0;
    let grandPaidFee = 0;
    let grandDueFee = 0;
    let grandPaidStudents = 0;
    let grandPartialStudents = 0;
    let grandUnpaidStudents = 0;

    // Also compute global per-course totals for the Courses & Rates cards
    students.forEach((s: any) => {
      const { courseId } = resolveStudentCourse(s);
      const summary = getStudentFeeSummary(s);
      const prev = allCoursesStatsMap.get(courseId) || { totalFee: 0, paidFee: 0, dueFee: 0, studentCount: 0 };
      prev.totalFee += summary.total;
      prev.paidFee += summary.paid;
      prev.dueFee += summary.balance;
      prev.studentCount += 1;
      allCoursesStatsMap.set(courseId, prev);
    });

    const studentRows: Array<{
      id: string;
      name: string;
      rollNo: string;
      courseName: string;
      batch: string;
      totalFee: number;
      paidFee: number;
      dueFee: number;
      status: string;
    }> = [];

    filteredReportStudents.forEach((s: any) => {
      const { courseId, courseName, courseCode } = resolveStudentCourse(s);
      const batch = getStudentBatch(s) || "Unassigned";
      const summary = getStudentFeeSummary(s);

      grandTotalFee += summary.total;
      grandPaidFee += summary.paid;
      grandDueFee += summary.balance;
      if (summary.status === "paid") grandPaidStudents++;
      else if (summary.status === "partial") grandPartialStudents++;
      else grandUnpaidStudents++;

      const addToBucket = (map: Map<string, Bucket>, key: string, initBatch: string, initCourseName: string, initCourseCode: string) => {
        let b = map.get(key);
        if (!b) {
          b = {
            key,
            courseId,
            courseName: initCourseName,
            courseCode: initCourseCode,
            batch: initBatch,
            studentCount: 0,
            paidCount: 0,
            partialCount: 0,
            unpaidCount: 0,
            totalFee: 0,
            paidFee: 0,
            dueFee: 0
          };
          map.set(key, b);
        }
        b.studentCount += 1;
        if (summary.status === "paid") b.paidCount += 1;
        else if (summary.status === "partial") b.partialCount += 1;
        else b.unpaidCount += 1;
        b.totalFee += summary.total;
        b.paidFee += summary.paid;
        b.dueFee += summary.balance;
      };

      addToBucket(courseMap, courseId, "All Batches", courseName, courseCode);
      addToBucket(batchMap, batch, batch, reportCourseFilter === "all" ? "All Courses" : courseName, courseCode);
      addToBucket(matrixMap, `${courseId}__${batch}`, batch, courseName, courseCode);

      const fName = s.firstName || s.first_name || "";
      const mName = s.middleName || s.middle_name || "";
      const lName = s.lastName || s.last_name || "";
      const fullName = (s.name || [fName, mName, lName].filter(Boolean).join(" ")).trim() || "Student";
      studentRows.push({
        id: s._id || s.id,
        name: fullName,
        rollNo: s.enrollmentNumber || s.enrollment_number || s.admissionNumber || s.admission_number || s.studentId || "N/A",
        courseName,
        batch,
        totalFee: summary.total,
        paidFee: summary.paid,
        dueFee: summary.balance,
        status: summary.status
      });
    });

    const sortByDueDesc = (a: Bucket, b: Bucket) => b.totalFee - a.totalFee;
    const courseRows = Array.from(courseMap.values()).sort(sortByDueDesc);
    const batchRows = Array.from(batchMap.values()).sort((a, b) => b.batch.localeCompare(a.batch));
    const matrixRows = Array.from(matrixMap.values()).sort((a, b) => a.courseName.localeCompare(b.courseName) || b.batch.localeCompare(a.batch));

    return {
      courseRows,
      batchRows,
      matrixRows,
      studentRows,
      allCoursesStatsMap,
      totals: {
        studentCount: filteredReportStudents.length,
        paidStudents: grandPaidStudents,
        partialStudents: grandPartialStudents,
        unpaidStudents: grandUnpaidStudents,
        totalFee: grandTotalFee,
        paidFee: grandPaidFee,
        dueFee: grandDueFee,
        collectionPct: grandTotalFee > 0 ? Math.round((grandPaidFee / grandTotalFee) * 100) : 0
      }
    };
  }), [students, courses, transactions, reportCourseFilter, reportBatchFilter]);

  // Filtered Transactions, worked out when a tab shows them
  const getFilteredTransactions = useMemo(() => once(() => {
    return transactions.filter(t => {
      const semMatch = recordSemesterFilter === "all" || String(t.semester) === String(recordSemesterFilter);
      const yrMatch = recordYearFilter === "all" || String(t.academicYear) === String(recordYearFilter);
      const catMatch = recordCategoryFilter === "all" || t.category === recordCategoryFilter;

      const student = t.studentId;
      const name = student ? `${student.firstName || ""} ${student.lastName || ""}`.toLowerCase() : "";
      const enroll = (student?.enrollmentNumber || student?.admissionNumber || "").toLowerCase();
      const txnId = (t.transactionId || "").toLowerCase();
      const rcpt = (t.receiptNumber || "").toLowerCase();
      const q = recordSearch.toLowerCase().trim();

      const searchMatch = !q || name.includes(q) || enroll.includes(q) || txnId.includes(q) || rcpt.includes(q);

      return semMatch && yrMatch && catMatch && searchMatch;
    });
  }), [transactions, recordSemesterFilter, recordYearFilter, recordCategoryFilter, recordSearch]);

  // Combined Receipts
  const getCombinedReceipts = useMemo(() => once(() => {
    const studentReceipts = transactions.map(t => {
      const student = t.studentId || {};
      const course = t.courseId || {};
      const breakupArr = Array.isArray(t.breakup) ? t.breakup : [];
      const addonList = breakupArr
        .filter((b: any) => b && b.isAddon)
        .map((b: any) => ({
          name: b.particulars || b.categoryName || b.category || "Add-on",
          amount: Number(b.due ?? b.amount ?? 0)
        }));
      return {
        _id: t._id || t.id,
        id: t._id || t.id,
        studentId: t.studentId,
        type: "student",
        receiptType: "Student Fee Receipt",
        receiptNumber: t.receiptNumber || `RCP-STU-${t.id?.slice(-8).toUpperCase()}`,
        transactionId: t.transactionId || `TXN-${t.id?.slice(-6)}`,
        date: t.paymentDate || t.createdAt,
        name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student",
        idNumber: student.enrollmentNumber || student.admissionNumber || student.studentId || "N/A",
        admissionNumber: student.admissionNumber || "N/A",
        enrollmentNumber: student.enrollmentNumber || "N/A",
        program: course.name || "Academic Program",
        semester: t.semester || 1,
        academicYear: t.academicYear || "Year 1",
        category: t.category || "tuition",
        categoryName: t.categoryName || "Tuition Fee",
        amount: Number(t.amount) || 0,
        paymentMethod: t.paymentMethod || "Cash",
        collectedBy: t.collectedBy || "Accounts Office",
        notes: t.notes || "",
        breakup: breakupArr,
        breakdown: breakupArr.length > 0 ? breakupArr : undefined,
        addonItems: addonList.length > 0 ? addonList : undefined,
        items: [
          {
            description: `${t.categoryName || t.category || "Fee"} (${t.academicYear || "Year 1"}, Sem ${t.semester || 1})`,
            amount: Number(t.amount) || 0
          }
        ]
      };
    });

    const employeeReceipts = payouts.map(p => {
      const payee = p.payeeId || {};
      return {
        _id: p._id || p.id,
        id: p._id || p.id,
        type: "employee",
        receiptType: "Employee Payment Voucher",
        receiptNumber: p.receiptNumber || `RCP-EMP-${p.id?.slice(-8).toUpperCase()}`,
        transactionId: p.transactionId || `TXN-${p.id?.slice(-6)}`,
        date: p.paymentDate || p.createdAt,
        name: p.payeeName || `${payee.firstName || ""} ${payee.lastName || ""}`.trim() || "Employee",
        idNumber: payee.employeeId || payee._id?.slice(-6) || "EMP-001",
        designation: p.designation || payee.role || "Faculty / Staff",
        department: p.department || payee.department || "Academics",
        payoutType: p.payoutType || "Salary",
        amount: Number(p.amount) || 0,
        paymentMethod: p.paymentMethod || "Bank Transfer",
        disbursedBy: p.disbursedBy || "Finance Officer",
        notes: p.notes || "",
        items: [
          {
            description: `${p.payoutType || "Salary"} Disbursal - ${p.monthYear || "Cycle"}`,
            amount: Number(p.amount) || 0
          }
        ]
      };
    });

    let combined = [];
    if (receiptFilterType === "student") combined = studentReceipts;
    else if (receiptFilterType === "employee") combined = employeeReceipts;
    else combined = [...studentReceipts, ...employeeReceipts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (receiptSearchQuery && receiptSearchQuery.trim()) {
      const q = receiptSearchQuery.toLowerCase().trim();
      combined = combined.filter(
        r =>
          r.receiptNumber.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.idNumber.toLowerCase().includes(q) ||
          r.transactionId.toLowerCase().includes(q)
      );
    }

    return combined;
  }), [transactions, payouts, receiptFilterType, receiptSearchQuery]);

  // Lists for the searchable dropdowns, built when one is first opened
  const studentAccountOptions = useMemo(() => once(() => students.map(s => ({
    value: s._id || s.id,
    label: `${s.firstName} ${s.lastName} (Roll: ${s.enrollmentNumber || s.admissionNumber || s.studentId || "N/A"}) — Due: ₹${(Number(s.feeBalance || s.fee_balance) || 0).toLocaleString('en-IN')}`
  }))), [students]);
  const studentNameOptions = useMemo(() => once(() => students.map(s => ({ value: s._id || s.id, label: `${s.firstName} ${s.lastName}` }))), [students]);
  const staffOptions = useMemo(() => once(() => staffList.map(s => ({ value: s._id || s.id, label: `${s.firstName} ${s.lastName} (${s.role || "Staff"})` }))), [staffList]);

  // Long tables draw more rows as the reader reaches them
  const [visibleTransactions, endOfTransactions] = useShowMore(activeTab === "fee_records" ? getFilteredTransactions() : NO_ROWS, 40);
  const [visibleReceipts, endOfReceipts] = useShowMore(activeTab === "receipts" ? getCombinedReceipts() : NO_ROWS, 40);

  // Navigation Tabs with Clean Icons
  const tabList = [
    { id: "student_accounts", label: "Student Fees", icon: Users },
    { id: "course_batch_report", label: "Course & Batch Report", icon: Layers },
    { id: "fee_records", label: "Payment History", icon: Clock },
    { id: "categories", label: "Fee Setup", icon: Settings },
    { id: "receipts", label: "Receipts", icon: FileText },
    { id: "alerts", label: "Due Reminders", icon: Bell },
    { id: "payouts", label: "Staff Payments", icon: Briefcase },
    { id: "branch_course", label: "Courses & Rates", icon: GraduationCap },
  ];

  // Print Course-wise / Batch-wise Fee Report cleanly on A4
  const handlePrintCourseBatchReport = (
    overrideMode?: "course" | "batch" | "course_batch",
    includeStudentsOverride?: boolean
  ) => {
    const mode = overrideMode || reportViewMode;
    const includeStudents = includeStudentsOverride ?? reportIncludeStudents;
    const rows =
      mode === "course"
        ? getFeeReportAggregation().courseRows
        : mode === "batch"
          ? getFeeReportAggregation().batchRows
          : getFeeReportAggregation().matrixRows;

    const courseLabel =
      reportCourseFilter === "all"
        ? "All Courses"
        : (courses.find(c => (c._id || c.id) === reportCourseFilter)?.name || "Selected Course");
    const batchLabel = reportBatchFilter === "all" ? "All Batches" : `Batch ${reportBatchFilter}`;
    const modeTitle =
      mode === "course"
        ? "Course-Wise Fee Collection & Dues Report"
        : mode === "batch"
          ? "Batch-Wise Fee Collection & Dues Report"
          : "Course & Batch Wise Fee Collection & Dues Report";

    const fmt = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
    const escapeHtml = (str: any) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const nowStr = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    const tableHeaders =
      mode === "course"
        ? `<th>S.No</th><th>Course</th><th>Code</th><th class="num">Students</th><th class="num">Paid / Unpaid</th><th class="num">Total Fees</th><th class="num">Paid Fees</th><th class="num">Due Fees</th><th class="num">% Paid</th>`
        : mode === "batch"
          ? `<th>S.No</th><th>Batch</th><th>Scope</th><th class="num">Students</th><th class="num">Paid / Unpaid</th><th class="num">Total Fees</th><th class="num">Paid Fees</th><th class="num">Due Fees</th><th class="num">% Paid</th>`
          : `<th>S.No</th><th>Course</th><th>Batch</th><th class="num">Students</th><th class="num">Paid / Unpaid</th><th class="num">Total Fees</th><th class="num">Paid Fees</th><th class="num">Due Fees</th><th class="num">% Paid</th>`;

    const tableRowsHtml = rows
      .map((r, idx) => {
        const pct = r.totalFee > 0 ? Math.round((r.paidFee / r.totalFee) * 100) : 0;
        const col1 = mode === "batch" ? `Batch ${escapeHtml(r.batch)}` : escapeHtml(r.courseName);
        const col2 =
          mode === "course"
            ? escapeHtml(r.courseCode)
            : mode === "batch"
              ? escapeHtml(r.courseName)
              : `Batch ${escapeHtml(r.batch)}`;
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${col1}</strong></td>
            <td>${col2}</td>
            <td class="num">${r.studentCount}</td>
            <td class="num">${r.paidCount} / ${r.partialCount + r.unpaidCount}</td>
            <td class="num"><strong>${fmt(r.totalFee)}</strong></td>
            <td class="num paid">${fmt(r.paidFee)}</td>
            <td class="num due">${fmt(r.dueFee)}</td>
            <td class="num">${pct}%</td>
          </tr>
        `;
      })
      .join("");

    const studentSectionHtml = includeStudents && getFeeReportAggregation().studentRows.length > 0
      ? `
        <h3 class="section-title">Student-Wise Fee Breakdown (${getFeeReportAggregation().studentRows.length} Students)</h3>
        <table>
          <thead>
            <tr>
              <th>S.No</th>
              <th>Roll / Adm No</th>
              <th>Student Name</th>
              <th>Course</th>
              <th>Batch</th>
              <th class="num">Total Fees</th>
              <th class="num">Paid Fees</th>
              <th class="num">Due Fees</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${getFeeReportAggregation().studentRows
              .map(
                (st, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td class="mono">${escapeHtml(st.rollNo)}</td>
                    <td><strong>${escapeHtml(st.name)}</strong></td>
                    <td>${escapeHtml(st.courseName)}</td>
                    <td>${escapeHtml(st.batch)}</td>
                    <td class="num">${fmt(st.totalFee)}</td>
                    <td class="num paid">${fmt(st.paidFee)}</td>
                    <td class="num due">${fmt(st.dueFee)}</td>
                    <td class="upper">${escapeHtml(st.status)}</td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
      `
      : "";

    const html = `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(modeTitle)} - Maya Group of Institutions</title>
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            body { font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
            .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
            .brand h1 { margin: 0; font-size: 18px; letter-spacing: 0.4px; text-transform: uppercase; }
            .brand p { margin: 3px 0 0; font-size: 12px; color: #475569; font-weight: 600; }
            .meta { text-align: right; font-size: 11px; color: #475569; line-height: 1.5; }
            .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
            .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
            .kpi span { display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; }
            .kpi strong { display: block; font-size: 15px; margin-top: 2px; font-family: ui-monospace, SFMono-Regular, monospace; }
            .kpi.paid strong { color: #047857; }
            .kpi.due strong { color: #be123c; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.3px; color: #334155; }
            th.num, td.num { text-align: right; font-family: ui-monospace, SFMono-Regular, monospace; }
            td.paid { color: #047857; font-weight: 700; }
            td.due { color: #be123c; font-weight: 700; }
            td.mono { font-family: ui-monospace, SFMono-Regular, monospace; }
            td.upper { text-transform: uppercase; font-size: 10px; font-weight: 700; }
            tfoot td { background: #e2e8f0; font-weight: 800; font-size: 11.5px; }
            .section-title { font-size: 13px; margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.4px; border-left: 3px solid #1e40af; padding-left: 8px; }
            .footer { display: flex; justify-content: space-between; margin-top: 24px; padding-top: 10px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #475569; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="brand">
              <h1>Maya Group of Institutions</h1>
              <p>${escapeHtml(modeTitle)}</p>
            </div>
            <div class="meta">
              <div><strong>Course:</strong> ${escapeHtml(courseLabel)} &nbsp;|&nbsp; <strong>Batch:</strong> ${escapeHtml(batchLabel)}</div>
              <div><strong>Printed On:</strong> ${escapeHtml(nowStr)}</div>
            </div>
          </div>

          <div class="kpis">
            <div class="kpi">
              <span>Total Students</span>
              <strong>${getFeeReportAggregation().totals.studentCount}</strong>
            </div>
            <div class="kpi">
              <span>Total Fees</span>
              <strong>${fmt(getFeeReportAggregation().totals.totalFee)}</strong>
            </div>
            <div class="kpi paid">
              <span>Paid Fees (${getFeeReportAggregation().totals.collectionPct}%)</span>
              <strong>${fmt(getFeeReportAggregation().totals.paidFee)}</strong>
            </div>
            <div class="kpi due">
              <span>Due Fees</span>
              <strong>${fmt(getFeeReportAggregation().totals.dueFee)}</strong>
            </div>
          </div>

          <table>
            <thead>
              <tr>${tableHeaders}</tr>
            </thead>
            <tbody>
              ${tableRowsHtml || '<tr><td colspan="9" style="text-align:center;color:#64748b;">No records found for selected filters.</td></tr>'}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="text-align:right;">GRAND TOTAL :</td>
                <td class="num">${getFeeReportAggregation().totals.studentCount}</td>
                <td class="num">${getFeeReportAggregation().totals.paidStudents} / ${getFeeReportAggregation().totals.partialStudents + getFeeReportAggregation().totals.unpaidStudents}</td>
                <td class="num">${fmt(getFeeReportAggregation().totals.totalFee)}</td>
                <td class="num paid">${fmt(getFeeReportAggregation().totals.paidFee)}</td>
                <td class="num due">${fmt(getFeeReportAggregation().totals.dueFee)}</td>
                <td class="num">${getFeeReportAggregation().totals.collectionPct}%</td>
              </tr>
            </tfoot>
          </table>

          ${studentSectionHtml}

          <div class="footer">
            <div>Generated by Accounts & Finance Portal — Maya ERP</div>
            <div>Authorized Signatory (Accounts Office)</div>
          </div>
        </body>
      </html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2000);
    }, 350);
  };

  // Export CSV for Course-wise / Batch-wise Report
  const handleExportCourseBatchCSV = () => {
    const rows =
      reportViewMode === "course"
        ? getFeeReportAggregation().courseRows
        : reportViewMode === "batch"
          ? getFeeReportAggregation().batchRows
          : getFeeReportAggregation().matrixRows;
    const headers = ["Course", "Code", "Batch", "Students", "Cleared", "Pending", "Total Fees", "Paid Fees", "Due Fees", "Collection %"];
    const csvLines = [
      headers.join(","),
      ...rows.map(r => {
        const pct = r.totalFee > 0 ? Math.round((r.paidFee / r.totalFee) * 100) : 0;
        const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        return [
          esc(r.courseName),
          esc(r.courseCode),
          esc(r.batch),
          r.studentCount,
          r.paidCount,
          r.partialCount + r.unpaidCount,
          r.totalFee,
          r.paidFee,
          r.dueFee,
          `${pct}%`
        ].join(",");
      }),
      [
        '"GRAND TOTAL"',
        '""',
        '""',
        getFeeReportAggregation().totals.studentCount,
        getFeeReportAggregation().totals.paidStudents,
        getFeeReportAggregation().totals.partialStudents + getFeeReportAggregation().totals.unpaidStudents,
        getFeeReportAggregation().totals.totalFee,
        getFeeReportAggregation().totals.paidFee,
        getFeeReportAggregation().totals.dueFee,
        `"${getFeeReportAggregation().totals.collectionPct}%"`
      ].join(",")
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-report-${reportViewMode}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Open Statement Sidebar with Fast SWR Client Cache & Instant Response
  const handleOpenStudentStatement = async (student: any, forceRefresh = false) => {
    const studentId = student._id || student.id;
    setSelectedStudentForStatement(student);
    setIsStatementModalOpen(true);
    setStatementSidebarTab("all");

    // 1. Check Fast Client-side Cache (Memory + SessionStorage)
    const memCached = statementCacheRef.current[studentId];
    let sessionCached = null;
    if (!memCached && typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`statement_cache_${studentId}`);
        if (raw) sessionCached = JSON.parse(raw);
      } catch (e) {}
    }
    const cached = memCached || sessionCached;

    if (cached && !forceRefresh) {
      setStudentStatementData(cached);
      setIsLoadingStatement(false);

      // Background revalidation (silent SWR refresh)
      fetch(`/api/finance/student-account/${studentId}`)
        .then(res => res.json())
        .then(fresh => {
          if (fresh && !fresh.error) {
            statementCacheRef.current[studentId] = fresh;
            try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(fresh)); } catch (e) {}
            setStudentStatementData(fresh);
          }
        })
        .catch(() => {});
      return;
    }

    // 2. If not in cache, clear previous statement data and show Skeleton UI
    setStudentStatementData(null);
    setIsLoadingStatement(true);

    try {
      const res = await fetch(`/api/finance/student-account/${studentId}`);
      const data = await res.json();
      if (res.ok && !data.error) {
        statementCacheRef.current[studentId] = data;
        try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(data)); } catch (e) {}
        setStudentStatementData(data);
      } else {
        alert(data.error || "Could not load student statement");
      }
    } catch (err) {
      console.error(err);
      alert("Error loading student account");
    } finally {
      setIsLoadingStatement(false);
    }
  };

  // Calculation of Edit Fee Structure Totals (Gross, Net, Paid, Due)
  const editModalTotals = useMemo(() => {
    let grossTotal = 0;
    let totalDiscount = 0;
    let paid = 0;
    editFeeYears.forEach(y => {
      let yrGross = 0;
      (y.components || []).forEach((c: any) => {
        yrGross += Number(c.amount) || 0;
        paid += Number(c.paid) || 0;
      });
      const disc = Number(y.discount) || 0;
      grossTotal += yrGross;
      totalDiscount += disc;
    });
    const netTotal = Math.max(0, grossTotal - totalDiscount);
    return {
      grossTotal,
      totalDiscount,
      total: netTotal,
      paid,
      balance: Math.max(0, netTotal - paid)
    };
  }, [editFeeYears]);

  // Open Edit Fee Structure & Collect Fee Modal
  const parseLedgerYearsToEditFeeYears = (years: any[]) => {
    return (years || []).map((y: any, idx: number) => {
      let components = y.components || [];
      if (components.length === 0 && y.categories) {
        components = Object.entries(y.categories).map(([k, c]: any) => ({
          category: k.charAt(0).toUpperCase() + k.slice(1) + " Fee",
          amount: Number(c.total) || 0,
          paid: Number(c.paid) || 0,
          frequency: "Annual"
        }));
      } else if (components.length === 0) {
        components = [
          { category: "Tuition Fee", amount: Number(y.tuition?.total) || 0, paid: Number(y.tuition?.paid) || 0, frequency: "Annual" }
        ];
        if (Number(y.exam?.total) > 0 || Number(y.exam?.paid) > 0) {
          components.push({ category: "Exam Fee", amount: Number(y.exam?.total) || 0, paid: Number(y.exam?.paid) || 0, frequency: "Annual" });
        }
        if (Number(y.transport?.total) > 0 || Number(y.transport?.paid) > 0) {
          components.push({ category: "Transport Fee", amount: Number(y.transport?.total) || 0, paid: Number(y.transport?.paid) || 0, frequency: "Annual" });
        }
        if (Number(y.other?.total) > 0 || Number(y.other?.paid) > 0) {
          components.push({ category: "Other Fee", amount: Number(y.other?.total) || 0, paid: Number(y.other?.paid) || 0, frequency: "Annual" });
        }
      }

      return {
        year: y.year || idx + 1,
        discount: Number(y.discount) || 0,
        discountReason: y.discountReason || "",
        components: components.map((c: any) => {
          const amt = Number(c.amount) || 0;
          const pd = Number(c.paid) || 0;
          return {
            category: c.category || "Tuition Fee",
            amount: amt,
            paid: amt > 0 ? Math.min(amt, pd) : pd,
            frequency: "Annual"
          };
        })
      };
    });
  };

  // Open Edit Fee Structure & Collect Fee Modal (Sub-10ms Instant Open + SWR Cache + Skeleton Fallback)
  const handleOpenAddFeeModal = async (student?: any, initialTab: "pay" | "structure" = "pay") => {
    let target = student;
    if (!target && students.length > 0) {
      target = students[0];
    }
    setSelectedStudentForFee(target);
    setCollectFeeModalTab(initialTab);
    setIsAddFeeModalOpen(true);

    if (target) {
      const studentId = target._id || target.id;
      const initialDue = Number(target.feeBalance || target.fee_balance) || 0;
      const initialYear = Number(target.courseYear || (target.selected_semester ? Math.ceil(Number(target.selected_semester) / 2) : 1)) || 1;

      const sCourseId = typeof target.selectedProgram === "object" ? target.selectedProgram?._id : (target.selectedProgram || target.selected_program);
      const existingCourse = courses.find(c => (c._id || c.id) === sCourseId);

      // On-demand fetch course template from database if not yet loaded
      if (sCourseId && (!existingCourse?.feeStructureTemplate || existingCourse.feeStructureTemplate.length === 0)) {
        fetch(`/api/courses/${sCourseId}`)
          .then(r => r.json())
          .then(cData => {
            if (cData && cData.feeStructureTemplate) {
              setCourses(prev => prev.map(c => (c._id || c.id) === sCourseId ? { ...c, ...cData } : c));
            }
          })
          .catch(() => {});
      }

      // Check course template from database for initial year
      const yrTemplate = existingCourse?.feeStructureTemplate?.find((y: any) => y.year === initialYear);
      const firstComp = yrTemplate?.components?.[0];
      const initialCatName = firstComp?.category || "Tuition Fee";
      const initialCatCode = initialCatName.toLowerCase().replace(/[^a-z0-9]/g, '_');

      setFeeCategorySearch("");
      setIsFeeCatDropdownOpen(false);
      setSelectedAddonFees([]);
      clearHeadSelection();
      setOtherFeesSearch("");
      setFeeForm({
        studentId,
        year: initialYear,
        category: initialCatCode,
        categoryName: initialCatName,
        amount: "",
        paymentMethod: "Cash",
        receiptNumber: "",
        transactionId: "",
        paymentDate: new Date().toISOString().split("T")[0],
        semester: (initialYear * 2) - 1,
        notes: ""
      });
    }

    if (!target) {
      setEditFeeYears([
        {
          year: 1,
          discount: 0,
          discountReason: "",
          components: [{ category: "Tuition Fee", amount: 0, paid: 0, frequency: "Annual" }]
        }
      ]);
      setIsLoadingFeeStructure(false);
      return;
    }

    const studentId = target._id || target.id;

    // 1. Instant check from In-Memory Statement Cache (0ms)
    const memCached = statementCacheRef.current[studentId];
    if (memCached?.ledger?.years && memCached.ledger.years.length > 0) {
      setEditFeeYears(parseLedgerYearsToEditFeeYears(memCached.ledger.years));
      setIsLoadingFeeStructure(false);

      // Silent background SWR revalidation
      fetch(`/api/finance/student-account/${studentId}`)
        .then(res => res.json())
        .then(fresh => {
          if (fresh?.ledger?.years && fresh.ledger.years.length > 0) {
            statementCacheRef.current[studentId] = fresh;
            try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(fresh)); } catch (e) {}
            setEditFeeYears(parseLedgerYearsToEditFeeYears(fresh.ledger.years));
          }
        })
        .catch(() => {});
      return;
    }

    // 2. Instant check from SessionStorage Cache (< 2ms)
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(`statement_cache_${studentId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ledger?.years && parsed.ledger.years.length > 0) {
            statementCacheRef.current[studentId] = parsed;
            setEditFeeYears(parseLedgerYearsToEditFeeYears(parsed.ledger.years));
            setIsLoadingFeeStructure(false);

            // Silent background SWR revalidation
            fetch(`/api/finance/student-account/${studentId}`)
              .then(res => res.json())
              .then(fresh => {
                if (fresh?.ledger?.years && fresh.ledger.years.length > 0) {
                  statementCacheRef.current[studentId] = fresh;
                  try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(fresh)); } catch (e) {}
                  setEditFeeYears(parseLedgerYearsToEditFeeYears(fresh.ledger.years));
                }
              })
              .catch(() => {});
            return;
          }
        }
      } catch (e) {}
    }

    // 3. Instant check from Student Record's own fees object (< 2ms)
    let rawFees = target.fees;
    if (typeof rawFees === "string") {
      try {
        rawFees = JSON.parse(rawFees);
      } catch (e) {}
    }

    if (hasFeeData(rawFees?.years)) {
      setEditFeeYears(parseLedgerYearsToEditFeeYears(rawFees.years));
      setIsLoadingFeeStructure(false);

      // Silent background SWR fetch
      fetch(`/api/finance/student-account/${studentId}`)
        .then(res => res.json())
        .then(fresh => {
          if (fresh?.ledger?.years && fresh.ledger.years.length > 0) {
            statementCacheRef.current[studentId] = fresh;
            try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(fresh)); } catch (e) {}
            setEditFeeYears(parseLedgerYearsToEditFeeYears(fresh.ledger.years));
          }
        })
        .catch(() => {});
      return;
    }

    // 4. If never cached and no years configured, show Skeleton UI Layout while fetching
    setEditFeeYears([]);
    setIsLoadingFeeStructure(true);

    try {
      const res = await fetch(`/api/finance/student-account/${studentId}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data?.years) && data.years.length > 0) {
        statementCacheRef.current[studentId] = data;
        try { sessionStorage.setItem(`statement_cache_${studentId}`, JSON.stringify(data)); } catch (e) {}
        setEditFeeYears(parseLedgerYearsToEditFeeYears(data.years));
      } else {
        const sCourseId = typeof target.selectedProgram === "object" ? target.selectedProgram?._id : (target.selectedProgram || target.selected_program);
        const courseObj = courses.find(c => (c._id || c.id) === sCourseId);
        const duration = Number(courseObj?.durationYears) || Number(courseObj?.duration) || Number(target.courseYear) || 4;
        const courseTuition = Number(courseObj?.tuitionFee) || Number(target.courseTuitionFee || target.course_tuition_fee) || 0;
        const perYearTuition = duration > 0 && courseTuition > 0 ? Math.round(courseTuition / duration) : 0;

        setEditFeeYears(
          Array.from({ length: duration }).map((_, idx) => ({
            year: idx + 1,
            discount: 0,
            discountReason: "",
            components: [{ category: "Tuition Fee", amount: perYearTuition, paid: 0, frequency: "Annual" }]
          }))
        );
      }
    } catch (e) {
      console.warn("Could not fetch fresh student-account data:", e);
    } finally {
      setIsLoadingFeeStructure(false);
    }
  };

  const handleEditFeeChange = (yearIndex: number, componentIndex: number, field: "amount" | "paid" | "category", value: string) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    const comps = [...(yearObj.components || [])];

    if (field === "category") {
      comps[componentIndex] = { ...comps[componentIndex], [field]: value };
    } else {
      const numVal = Math.max(0, Number(value) || 0);
      comps[componentIndex] = { ...comps[componentIndex], [field]: numVal };
    }

    yearObj.components = comps;
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleEditYearDiscount = (yearIndex: number, field: "discount" | "discountReason", value: string) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    if (field === "discount") {
      yearObj.discount = Math.max(0, Number(value) || 0);
    } else {
      yearObj.discountReason = value;
    }
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleAddFeeComponent = (yearIndex: number) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    const comps = [...(yearObj.components || [])];
    comps.push({ category: "Custom Charge", amount: 0, paid: 0, frequency: "Annual" });
    yearObj.components = comps;
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleRemoveFeeComponent = (yearIndex: number, componentIndex: number) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    const comps = [...(yearObj.components || [])];
    comps.splice(componentIndex, 1);
    yearObj.components = comps;
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleQuickMarkCategoryPaid = (yearIndex: number, componentIndex: number) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    const comps = [...(yearObj.components || [])];
    comps[componentIndex] = { ...comps[componentIndex], paid: comps[componentIndex].amount || 0 };
    yearObj.components = comps;
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleQuickMarkYearPaid = (yearIndex: number) => {
    const updated = [...editFeeYears];
    const yearObj = { ...updated[yearIndex] };
    yearObj.components = (yearObj.components || []).map((c: any) => ({ ...c, paid: c.amount || 0 }));
    updated[yearIndex] = yearObj;
    setEditFeeYears(updated);
  };

  const handleMarkAllAsPaid = () => {
    const updated = editFeeYears.map(yr => ({
      ...yr,
      components: (yr.components || []).map((c: any) => ({ ...c, paid: c.amount || 0 }))
    }));
    setEditFeeYears(updated);
  };

  const handleResetAllPaid = () => {
    const updated = editFeeYears.map(yr => ({
      ...yr,
      components: (yr.components || []).map((c: any) => ({ ...c, paid: 0 }))
    }));
    setEditFeeYears(updated);
  };

  const handleAddAcademicYear = () => {
    const nextYearNum = editFeeYears.length + 1;
    setEditFeeYears([
      ...editFeeYears,
      {
        year: nextYearNum,
        discount: 0,
        discountReason: "",
        components: [{ category: "Tuition Fee", amount: 0, paid: 0, frequency: "Annual" }]
      }
    ]);
  };

  const handleRemoveAcademicYear = (index: number) => {
    if (editFeeYears.length <= 1) return;
    const updated = editFeeYears.filter((_, i) => i !== index).map((y, idx) => ({ ...y, year: idx + 1 }));
    setEditFeeYears(updated);
  };

  const handleSaveStudentFeeStructure = async () => {
    if (!selectedStudentForFee) return;
    const studentId = selectedStudentForFee._id || selectedStudentForFee.id;

    setIsSavingFeeEdit(true);
    try {
      const formattedYears = editFeeYears.map(yr => ({
        year: yr.year,
        discount: Number(yr.discount) || 0,
        discountReason: yr.discountReason || "",
        components: (yr.components || []).map((c: any) => ({
          category: c.category || "",
          amount: Number(c.amount) || 0,
          paid: Number(c.paid) || 0,
          frequency: c.frequency || "Annual"
        }))
      }));

      const payload = {
        fees: {
          isConfigured: true,
          years: formattedYears
        }
      };

      const res = await fetch(`/api/students/${studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const updatedStudent = await res.json();
      if (res.ok && !updatedStudent.error) {
        showToast("Fee structure and paid amounts saved to database!");
        setIsAddFeeModalOpen(false);

        // Update local student roster instantly
        setStudents(prev => prev.map(s => ((s._id || s.id) === studentId ? { ...s, ...updatedStudent } : s)));

        // Bust statement cache
        delete statementCacheRef.current[studentId];
        try { sessionStorage.removeItem(`statement_cache_${studentId}`); } catch(e) {}

        // Invalidate and refresh background finance data
        fetchData(false, true);
      } else {
        alert(updatedStudent.error || "Failed to update fees.");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving fee structure.");
    } finally {
      setIsSavingFeeEdit(false);
    }
  };

  // Heads of the selected year, with what each one receives from this payment.
  // Runs the same rules as the payment API, so the preview matches the receipt.
  const feePreview = useMemo(() => {
    const year = editFeeYears.find(y => y.year === feeForm.year);
    const heads: any[] = (year?.components || []).map((c: any) => ({
      name: c.category || "Fee Item", code: "", amount: Number(c.amount) || 0, paid: Number(c.paid) || 0, isAddon: false, isNew: false
    }));
    const merge = (item: { code: string; name: string; amount: number }, isAddon: boolean) => {
      const match = heads.find(h => [item.name, item.code].some(n => feeHeadKey(n) === feeHeadKey(h.name)));
      if (match) {
        if (isAddon) {
          match.amount = Math.max(match.paid, Number(item.amount) || 0);
          match.isAddon = true;
        }
      } else {
        heads.push({ name: item.name, code: item.code, amount: Number(item.amount) || 0, paid: 0, isAddon, isNew: true });
      }
    };
    selectedAddonFees.forEach(a => merge(a, true));
    extraHeads.forEach(h => merge(h, false));

    const rows = heads.map(h => {
      const key = feeHeadKey(h.name);
      const ticked = headPays[key] !== undefined;
      const typed = Number(headPays[key]) || 0;
      const amount = h.isNew ? Math.max(h.amount, typed) : h.amount;
      return { ...h, key, ticked, amount, due: Math.max(0, amount - h.paid), paidNow: ticked ? typed : 0 };
    });
    const allocations: FeeHeadPayment[] = rows
      .filter(r => r.ticked && r.paidNow > 0)
      .map(r => ({ code: r.code || undefined, name: r.name, amount: r.paidNow, charge: r.amount, isAddon: r.isAddon }));
    const total = Math.round(allocations.reduce((s, a) => s + a.amount, 0) * 100) / 100;

    let error = "";
    const amount = payingByHead ? total : Number(feeForm.amount) || 0;
    if (amount > 0 && editFeeYears.length > 0) {
      try {
        const result = applyFeePayment({ years: structuredClone(editFeeYears) }, {
          year: feeForm.year,
          amount,
          allocations: payingByHead ? allocations : [],
          addonItems: selectedAddonFees,
          category: feeForm.category,
          categoryName: feeForm.categoryName
        });
        if (!payingByHead) {
          rows.forEach(r => {
            r.paidNow = result.find(x => x.year === feeForm.year && feeHeadKey(x.category) === r.key)?.paidNow || 0;
          });
        }
      } catch (err: any) {
        error = err.message;
      }
    }
    return { rows, allocations, total, error };
  }, [editFeeYears, feeForm.year, feeForm.amount, feeForm.category, feeForm.categoryName, selectedAddonFees, extraHeads, headPays, payingByHead]);

  const clearHeadSelection = () => {
    setHeadPays({});
    setExtraHeads([]);
  };

  const payHeads = (rows: any[]) => {
    setHeadPays(Object.fromEntries(rows.map(r => [r.key, String(r.due)])));
  };

  const toggleHead = (row: any) => {
    // Unticking a head that was only added for this payment drops it again
    if (row.ticked && row.isNew && !row.isAddon) {
      setExtraHeads(prev => prev.filter(h => feeHeadKey(h.name) !== row.key));
    }
    setHeadPays(prev => {
      const next = { ...prev };
      if (next[row.key] !== undefined) delete next[row.key];
      else next[row.key] = String(row.due);
      return next;
    });
  };

  // A head the year does not have yet is added and ticked, so it is charged and
  // printed under its own name instead of being absorbed by another head.
  const handlePickCategory = (cat: { code: string; name: string; due?: number; defaultAmount?: number }) => {
    const row = feePreview.rows.find(r => r.key === feeHeadKey(cat.name));
    if (!row || payingByHead) {
      const rate = Number(cat.defaultAmount) || 0;
      if (!row) setExtraHeads(prev => [...prev, { code: cat.code, name: cat.name, amount: rate }]);
      setHeadPays(prev => ({ ...prev, [feeHeadKey(cat.name)]: row ? String(row.due) : rate > 0 ? String(rate) : "" }));
    } else {
      const auto = row.due || Number(cat.defaultAmount) || 0;
      setFeeForm(prev => ({ ...prev, amount: auto > 0 ? String(auto) : prev.amount }));
    }
    setFeeForm(prev => ({ ...prev, category: cat.code, categoryName: cat.name }));
    setIsFeeCatDropdownOpen(false);
  };

  // Submit Payment
  const handleSubmitAddFee = async (e: React.FormEvent) => {
    e.preventDefault();
    const payAmount = payingByHead ? feePreview.total : Number(feeForm.amount) || 0;
    if (!feeForm.studentId || payAmount <= 0) {
      alert("Please select a student and enter payment amount");
      return;
    }
    if (feePreview.error) {
      alert(feePreview.error);
      return;
    }

    setIsSubmittingFee(true);
    try {
      const paidHeads = payingByHead ? feePreview.allocations : [];
      const finalCategory = paidHeads.length > 0
        ? (paidHeads[0].code || paidHeads[0].name.toLowerCase().replace(/[^a-z0-9]/g, "_"))
        : (feeForm.category || "tuition");
      const selectedCatObj = categories.find(c => c.code === finalCategory);
      const catLabel = paidHeads.length > 0
        ? paidHeads.map(h => h.name).join(" + ")
        : (selectedCatObj?.name || feeForm.categoryName || "Tuition Fee");

      const payload = {
        ...feeForm,
        amount: payAmount,
        allocations: paidHeads,
        receiptNumber: feeForm.receiptNumber?.trim() || undefined,
        category: finalCategory,
        categoryName: catLabel,
        academicYear: `Year ${feeForm.year}`,
        addonItems: selectedAddonFees.map(a => ({
          code: a.code,
          name: a.name,
          amount: Number(a.amount) || 0
        }))
      };

      const res = await fetch("/api/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Payment recorded & Official Receipt generated!");
        setIsAddFeeModalOpen(false);

        const paidAmount = payAmount;

        // 1. Instant Real-Time Student State Update
        if (data.student) {
          setStudents(prev => prev.map(s => ((s._id || s.id) === (data.student._id || data.student.id) ? { ...s, ...data.student } : s)));
        } else {
          setStudents(prev => prev.map(s => {
            if ((s._id || s.id) === feeForm.studentId) {
              const prevPaid = Number(s.paidFee || s.paid_fee) || 0;
              const total = Number(s.totalFee || s.total_fee) || 0;
              const newPaid = prevPaid + paidAmount;
              const balance = Math.max(0, total - newPaid);
              const status = balance === 0 ? "paid" : (newPaid > 0 ? "partial" : "unpaid");
              return {
                ...s,
                paidFee: newPaid,
                paid_fee: newPaid,
                feeBalance: balance,
                fee_balance: balance,
                feeStatus: status,
                fee_status: status
              };
            }
            return s;
          }));
        }

        // 2. Instant Real-Time Transaction Append
        if (data.transaction) {
          setTransactions(prev => [data.transaction, ...prev]);
        }

        // 3. Instant Real-Time Stat Increment
        setStats(prev => ({
          ...prev,
          totalCollected: (Number(prev.totalCollected) || 0) + paidAmount,
          totalDue: Math.max(0, (Number(prev.totalReceivable) || 0) - ((Number(prev.totalCollected) || 0) + paidAmount))
        }));

        // 4. Background re-fetch from PostgreSQL & update Redis
        fetchData(false, true);

        // Invalidate student statement cache so fresh data loads on next view
        if (feeForm.studentId) {
          delete statementCacheRef.current[feeForm.studentId];
          try { sessionStorage.removeItem(`statement_cache_${feeForm.studentId}`); } catch (e) {}
        }

        if (data.transaction) {
          const studentObj = selectedStudentForFee || students.find(s => (s._id || s.id) === feeForm.studentId);
          const studentSummary = studentObj ? getStudentFeeSummary(studentObj) : null;
          const studentBatch = studentObj ? getStudentBatch(studentObj) : "2023-2026";
          const grandGross = studentSummary ? studentSummary.gross : paidAmount;
          const grandPaid = (studentSummary ? studentSummary.paid : 0) + paidAmount;
          const remainingBal = Math.max(0, grandGross - grandPaid);

          // Build itemized breakdown matching ABESIT institutional table ONLY for the year being submitted
          const receiptBreakdown: any[] = [];
          let yearGrossTotal = 0;
          let yearPaidTotal = 0;
          
          const submittingYearObj = editFeeYears.find(y => y.year === feeForm.year);
          // Combine standard components with any selected other add-on fee items
          const componentsList: any[] = submittingYearObj && Array.isArray(submittingYearObj.components)
            ? submittingYearObj.components.map((c: any) => ({ ...c }))
            : [];

          selectedAddonFees.forEach(addon => {
            const aNorm = addon.name.toLowerCase().replace(/[^a-z0-9]/g, '');
            const existingComp = componentsList.find(c => (c.category || '').toLowerCase().replace(/[^a-z0-9]/g, '') === aNorm);
            if (existingComp) {
              existingComp.amount = Math.max(Number(existingComp.paid) || 0, Number(addon.amount) || 0);
              existingComp.isAddon = true;
            } else {
              componentsList.push({
                category: addon.name,
                amount: Number(addon.amount) || 0,
                paid: 0,
                isAddon: true,
                frequency: "One Time"
              });
            }
          });

          const addonNormSet = new Set(selectedAddonFees.map(a => a.name.toLowerCase().replace(/[^a-z0-9]/g, '')));

          if (componentsList.length > 0) {
            let remainToAllocate = paidAmount;
            componentsList.forEach((c: any) => {
              const cName = c.category || "Fee Item";
              const cNorm = cName.toLowerCase().replace(/[^a-z0-9]/g, '');
              const baseDue = Number(c.amount) || 0;
              const prevPaid = Number(c.paid) || 0;
              const pendingDue = Math.max(0, baseDue - prevPaid);

              // Deduct sequentially from pending dues in this year
              const allocated = Math.min(remainToAllocate, pendingDue);
              remainToAllocate = Math.max(0, remainToAllocate - allocated);
              const newPaid = prevPaid + allocated;
              const newBal = Math.max(0, baseDue - newPaid);

              yearGrossTotal += baseDue;
              yearPaidTotal += newPaid;

              receiptBreakdown.push({
                particulars: `${cName}`,
                due: baseDue,
                paid: newPaid,
                balance: newBal,
                isAddon: Boolean(c.isAddon) || addonNormSet.has(cNorm),
                dueDate: data.transaction.paymentDate
              });
            });

            // If any leftover amount beyond year dues (e.g. advance payment)
            if (remainToAllocate > 0 && receiptBreakdown.length > 0) {
              receiptBreakdown[0].paid += remainToAllocate;
              yearPaidTotal += remainToAllocate;
            }
          }

          // Prefer server-persisted breakup if returned so DB and Receipt match 100%
          const serverBreakup = Array.isArray(data.transaction.breakup) && data.transaction.breakup.length > 0
            ? data.transaction.breakup
            : null;
          const finalBreakdown = serverBreakup || receiptBreakdown;
          if (serverBreakup) {
            yearGrossTotal = serverBreakup.reduce((s: number, b: any) => s + (Number(b.due) || 0), 0);
            yearPaidTotal = serverBreakup.reduce((s: number, b: any) => s + (Number(b.paid) || 0), 0);
          }

          // Fallback if no specific components configured for this year
          if (receiptBreakdown.length === 0) {
            yearGrossTotal = grandGross;
            yearPaidTotal = paidAmount;
            receiptBreakdown.push({
              particulars: `Academic & Program Fee (Year ${feeForm.year})`,
              due: grandGross,
              paid: paidAmount,
              balance: Math.max(0, grandGross - paidAmount),
              dueDate: data.transaction.paymentDate
            });
          }

          const yearRemainingBal = Math.max(0, yearGrossTotal - yearPaidTotal);

          // Collect previous transactions for this student strictly for the CURRENT academic year being submitted
          const studentIdStr = String(feeForm.studentId);
          const currentYearNum = Number(feeForm.year) || 1;
          const currentYearPattern = `Year ${currentYearNum}`;

          const studentPrevTxns = transactions
            .filter(t => {
              const tStudentId = String(t.studentId?._id || t.studentId?.id || t.studentId || t.student_id || "");
              const isMatch = tStudentId === studentIdStr;
              const isNotCurrent = !data.transaction.id || (t.id !== data.transaction.id && t._id !== data.transaction._id);
              
              // Only include payments that belong to this particular academic year
              const tYear = Number(t.year) || (t.academicYear ? Number(String(t.academicYear).replace(/[^0-9]/g, '')) : 0);
              const isSameYear = tYear === currentYearNum || String(t.academicYear).toLowerCase() === currentYearPattern.toLowerCase();

              return isMatch && isNotCurrent && isSameYear;
            })
            .slice(0, 5)
            .map((t, idx) => ({
              sNo: idx + 2,
              mode: t.paymentMethod || "Cash",
              txnRef: t.transactionId || t.receiptNumber || "-",
              date: t.paymentDate,
              amount: Number(t.amount) || 0
            }));

          const allPaymentsList = [
            {
              sNo: 1,
              mode: feeForm.paymentMethod || "Cash",
              txnRef: data.transaction.transactionId || data.transaction.receiptNumber || "-",
              date: data.transaction.paymentDate,
              amount: paidAmount,
              isCurrent: true
            },
            ...studentPrevTxns
          ];

          const mostRecentPriorTxn = transactions.find(t => {
            const tStudentId = String(t.studentId?._id || t.studentId?.id || t.studentId || t.student_id || "");
            const isMatch = tStudentId === studentIdStr;
            const isNotCurrent = !data.transaction.id || (t.id !== data.transaction.id && t._id !== data.transaction._id);
            const tYear = Number(t.year) || (t.academicYear ? Number(String(t.academicYear).replace(/[^0-9]/g, '')) : 0);
            const isSameYear = tYear === currentYearNum || String(t.academicYear).toLowerCase() === currentYearPattern.toLowerCase();
            return isMatch && isNotCurrent && isSameYear;
          });

          setSelectedReceiptForModal({
            type: "student",
            receiptType: "Student Fee Receipt",
            receiptNumber: data.receiptNumber || data.transaction.receiptNumber || feeForm.receiptNumber?.trim() || `RCP-STU-${Date.now()}`,
            transactionId: data.transaction.transactionId,
            date: data.transaction.paymentDate,
            lastSlipNumber: mostRecentPriorTxn?.receiptNumber || mostRecentPriorTxn?.receiptId || mostRecentPriorTxn?.transactionId || undefined,
            lastSlipDate: mostRecentPriorTxn?.paymentDate || undefined,
            name: `${studentObj?.firstName || ""} ${studentObj?.lastName || ""}`.trim() || "Student",
            fatherName: studentObj?.fatherName || studentObj?.guardianName || "",
            address: studentObj?.address || studentObj?.permanentAddress || "Hathras (Uttar Pradesh)",
            admissionNumber: studentObj?.admissionNumber || studentObj?.admission_number || "N/A",
            enrollmentNumber: studentObj?.enrollmentNumber || studentObj?.rollNumber || studentObj?.roll_number || "N/A",
            idNumber: studentObj?.enrollmentNumber || studentObj?.admissionNumber || "N/A",
            program: studentObj?.selectedProgram?.name || studentObj?.courseName || "Course",
            batch: studentBatch,
            sessionYear: studentBatch,
            semester: data.transaction.semester || feeForm.semester,
            academicYear: `Year ${feeForm.year}`,
            category: finalCategory,
            categoryName: data.transaction.categoryName || (selectedAddonFees.length > 0 ? `${catLabel} + ${selectedAddonFees.map(a => a.name).join(', ')}` : catLabel),
            amount: paidAmount,
            totalDue: yearGrossTotal,
            totalPaid: yearPaidTotal,
            remainingDue: yearRemainingBal,
            allDuesBalance: remainingBal,
            paymentMethod: feeForm.paymentMethod,
            collectedBy: "Accounts Office",
            notes: feeForm.notes,
            breakdown: finalBreakdown,
            addonItems: selectedAddonFees.length > 0 ? selectedAddonFees.map(a => ({ name: a.name, amount: Number(a.amount) || 0 })) : undefined,
            paymentsList: allPaymentsList,
            items: [
              {
                description: `${data.transaction.categoryName || catLabel} (Year ${feeForm.year}, Sem ${feeForm.semester})`,
                amount: paidAmount
              }
            ]
          });
          setSelectedAddonFees([]);
          clearHeadSelection();
          setIsReceiptModalOpen(true);
        }
      } else {
        alert(data.error || "Failed to record payment");
      }
    } catch (err) {
      console.error(err);
      alert("Error recording payment");
    } finally {
      setIsSubmittingFee(false);
    }
  };

  // Delete Transaction
  const handleDeleteTransaction = async (txnId: string) => {
    if (!confirm("Are you sure you want to delete this receipt? This will reverse the payment from the student's balance.")) return;

    try {
      // Optimistic real-time removal
      setTransactions(prev => prev.filter(t => (t._id || t.id) !== txnId));

      const res = await fetch(`/api/finance/transactions/${txnId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Receipt deleted and fee reversed successfully!");
        fetchData(false, true);
        if (selectedStudentForStatement) {
          const sId = selectedStudentForStatement._id || selectedStudentForStatement.id;
          delete statementCacheRef.current[sId];
          try { sessionStorage.removeItem(`statement_cache_${sId}`); } catch (e) {}
          handleOpenStudentStatement(selectedStudentForStatement, true);
        }
      } else {
        alert(data.error || "Failed to delete receipt.");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting receipt.");
    }
  };

  // Close fee category dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (feeCatDropdownRef.current && !feeCatDropdownRef.current.contains(event.target as Node)) {
        setIsFeeCatDropdownOpen(false);
      }
    }
    if (isFeeCatDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isFeeCatDropdownOpen]);

  // Submit Category
  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) return;

    setIsSubmittingCategory(true);
    try {
      const isEdit = Boolean(editingCategory);
      const catId = editingCategory?._id || editingCategory?.id;
      const catCode = editingCategory?.code || categoryForm.code || categoryForm.name.toLowerCase().replace(/[^a-z0-9]/g, '_');

      const payload = isEdit
        ? {
            ...categoryForm,
            id: catId,
            code: catCode
          }
        : {
            ...categoryForm,
            code: catCode
          };

      const res = await fetch("/api/finance/categories", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.category) {
        showToast(`Category ${isEdit ? "updated" : "created"} successfully!`);
        setIsCategoryModalOpen(false);
        setEditingCategory(null);

        // Optimistically update local categories state immediately so list updates without lag
        setCategories(prev => {
          const updated = data.category;
          const idx = prev.findIndex(c => 
            (updated.id && (c.id === updated.id || c._id === updated.id)) || 
            (updated.code && c.code === updated.code) ||
            (c.name && updated.name && c.name.toLowerCase() === updated.name.toLowerCase())
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...updated };
            return next;
          }
          return [...prev, updated];
        });

        // Also update feeForm amount if this category is currently selected in collect fee modal
        if (feeForm.category === catCode || (feeForm.categoryName && feeForm.categoryName.toLowerCase() === data.category.name.toLowerCase())) {
          setFeeForm(prev => ({
            ...prev,
            amount: String(data.category.defaultAmount || prev.amount)
          }));
        }

        // Force cache bust to refresh all finance bundle and category data across components
        fetchData(false, true);
      } else {
        alert(data.error || "Failed to save category");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving category");
    } finally {
      setIsSubmittingCategory(false);
    }
  };

  // Open Alert Modal
  const handleOpenAlertModal = (student?: any) => {
    if (student) {
      const summary = getStudentFeeSummary(student);
      setAlertTargetStudent(student);
      setAlertForm({
        studentId: student._id || student.id,
        alertType: "Outstanding_Dues",
        title: `Fee Due Reminder: ₹${summary.balance.toLocaleString("en-IN")} Pending`,
        message: `Dear ${student.firstName}, your institutional fee balance of ₹${summary.balance.toLocaleString("en-IN")} is pending. Kindly deposit it at the Accounts Office at the earliest.`,
        outstandingAmount: summary.balance,
        channel: "In-App"
      });
    } else {
      setAlertTargetStudent(null);
      setAlertForm({
        studentId: "",
        alertType: "Outstanding_Dues",
        title: "Fee Due Payment Reminder",
        message: "Dear Student/Parent, please ensure all outstanding institutional fees are cleared before the upcoming semester assessments.",
        outstandingAmount: 0,
        channel: "In-App"
      });
    }
    setIsAlertModalOpen(true);
  };

  // Submit Alert
  const handleSubmitAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertForm.studentId && !alertTargetStudent) {
      alert("Please select a student");
      return;
    }

    setIsSubmittingAlert(true);
    try {
      const res = await fetch("/api/finance/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...alertForm,
          studentId: alertForm.studentId || alertTargetStudent?._id || alertTargetStudent?.id
        })
      });

      const data = await res.json();
      if (res.ok) {
        showToast("Due alert notice recorded & sent!");
        setIsAlertModalOpen(false);
        fetchData();
      } else {
        alert(data.error || "Failed to send alert");
      }
    } catch (err) {
      console.error(err);
      alert("Error sending alert");
    } finally {
      setIsSubmittingAlert(false);
    }
  };

  // Submit Payout
  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutForm.payeeId || !payoutForm.amount) return;

    setIsSubmittingPayout(true);
    try {
      const staffMember = staffList.find(s => (s._id || s.id) === payoutForm.payeeId);
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const receiptNo = `RCP-EMP-${dateStr}-${randomSuffix}`;
      const txnId = `TXN-EMP-${Date.now()}-${randomSuffix}`;

      const res = await fetch("/api/finance/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payoutForm,
          payeeName: `${staffMember?.firstName || ""} ${staffMember?.lastName || ""}`.trim() || "Staff Member",
          receiptNumber: receiptNo,
          transactionId: txnId,
          monthYear: new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" })
        })
      });

      if (res.ok) {
        const newPayout = await res.json();
        showToast("Staff payout voucher generated successfully!");
        setIsPayoutModalOpen(false);
        if (newPayout && (newPayout._id || newPayout.id)) {
          setPayouts(prev => [newPayout, ...prev]);
        }
        fetchData(false, true);

        setSelectedReceiptForModal({
          type: "employee",
          receiptType: "Employee Payment Voucher",
          receiptNumber: receiptNo,
          transactionId: txnId,
          date: payoutForm.paymentDate,
          name: `${staffMember?.firstName || ""} ${staffMember?.lastName || ""}`.trim() || "Employee",
          idNumber: staffMember?.employeeId || "EMP-001",
          designation: payoutForm.designation || staffMember?.role || "Staff",
          department: staffMember?.department || "Academics",
          payoutType: payoutForm.payoutType,
          amount: Number(payoutForm.amount),
          paymentMethod: payoutForm.paymentMethod,
          disbursedBy: "Finance Officer",
          notes: payoutForm.notes,
          items: [
            {
              description: `${payoutForm.payoutType} Disbursal - ${new Date().toLocaleDateString("en-IN", {
                month: "short",
                year: "numeric"
              })}`,
              amount: Number(payoutForm.amount)
            }
          ]
        });
        setIsReceiptModalOpen(true);
      } else {
        alert("Failed to create payout voucher");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving payout");
    } finally {
      setIsSubmittingPayout(false);
    }
  };

  return (
    <div className="maya-menus min-h-screen bg-[#F8FAFC] pb-24 font-sans text-slate-800">

      {/* Universal Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        receiptData={selectedReceiptForModal}
      />

      {/* Toast Notification */}
      <>
        {toastMsg && (
          <div
            className="maya-enter fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-5 py-2.5 rounded-full font-bold shadow-2xl flex items-center gap-2.5 text-xs"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>

      {/* ========================================================================= */}
      {/* TOP NAVIGATION BAR (CLEAN SLIM TABS + ACTION BUTTONS)                     */}
      {/* ========================================================================= */}
      <div className="bg-white border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
        <div className="max-w-[1650px] mx-auto px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 py-3">

            {/* Horizontal Navigation Tabs */}
            <OverflowTabs tabs={tabList} active={activeTab} onSelect={id => setActiveTab(id as any)} />

            {/* Top Right Action Buttons */}
            <div className="flex items-center gap-2.5 self-end lg:self-center shrink-0">


              <button
                onClick={() => fetchData(false, true)}
                title="Bust & Re-query from Database"
                className="flex items-center gap-1.5 px-3 py-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-600" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                onClick={() => handleOpenAddFeeModal()}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#00875A] hover:bg-[#00704A] text-white font-bold rounded-xl text-xs shadow-sm transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Collect Fee
              </button>

              <button
                onClick={() => {
                  setReceiptFilterType("all");
                  setActiveTab("receipts");
                }}
                className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-[1650px] mx-auto px-6 lg:px-8 mt-5 space-y-5">

        {/* ========================================================================= */}
        {/* 4 SLEEK MODERN CARDS (LOW COLOR, SLIM DESIGN WITH MICRO BARS)            */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Card 1: Fees to Collect */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Fees to Collect
                </span>
                <div className="text-xl font-black text-slate-900 font-mono tracking-tight mt-0.5">
                  {formatCurrency(institutionalMetrics.totalReceivable)}
                </div>
                <span className="text-[11px] text-slate-400 font-medium">
                  {students.length} students
                </span>
              </div>
            </div>
            <MicroBarChart color="blue" />
          </div>

          {/* Card 2: Collected So Far */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Collected So Far
                </span>
                <div className="text-xl font-black text-slate-900 font-mono tracking-tight mt-0.5">
                  {formatCurrency(institutionalMetrics.totalCollected)}
                </div>
                <span className="text-[11px] text-slate-400 font-medium">
                  This academic year
                </span>
              </div>
            </div>
            <MicroBarChart color="emerald" />
          </div>

          {/* Card 3: Still to Pay (Dues) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Still to Pay
                </span>
                <div className="text-xl font-black text-rose-600 font-mono tracking-tight mt-0.5">
                  {formatCurrency(institutionalMetrics.totalOS)}
                </div>
                <span className="text-[11px] text-slate-400 font-medium">
                  {institutionalMetrics.defaultersCount} students have dues
                </span>
              </div>
            </div>
            <MicroBarChart color="rose" />
          </div>

          {/* Card 4: Fee Items */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Fee Items
                </span>
                <div className="text-xl font-black text-slate-900 font-mono tracking-tight mt-0.5">
                  {categories.length}
                </div>
                <span className="text-[11px] text-slate-400 font-medium">
                  Books, uniform, blazer, fines
                </span>
              </div>
            </div>
            <MicroBarChart color="purple" />
          </div>

        </div>

        {/* LOADING STATE VIA SKELETON ANIMATION */}
        {isLoading ? (
          <FinanceSkeleton />
        ) : (
          <>
            {/* ========================================================================= */}
            {/* SECTION 1: STUDENT FEES (EXACT MATCH TO ATTACHED SCREENSHOT)             */}
            {/* ========================================================================= */}
            {activeTab === "student_accounts" && (
              <div className="space-y-4">

                {/* Search & Filter Bar */}
                <div className="flex flex-col lg:flex-row items-center justify-between gap-3">

                  {/* Search Input Box */}
                  <div className="relative w-full lg:max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by student name or roll number..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200/80 rounded-2xl text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-xs"
                    />
                  </div>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                    <button
                      onClick={() => setOsFilter("all")}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${osFilter === "all"
                        ? "bg-indigo-50 text-indigo-600 border border-indigo-200 shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
                        }`}
                    >
                      Everyone
                    </button>

                    <button
                      onClick={() => setOsFilter("os_due")}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${osFilter === "os_due"
                        ? "bg-rose-50 text-rose-700 border border-rose-200 shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
                        }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      <span>Has Due</span>
                    </button>

                    <button
                      onClick={() => setOsFilter("cleared")}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${osFilter === "cleared"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50"
                        }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span>Paid</span>
                    </button>

                    {/* Course Filter Dropdown */}
                    <div className="relative">
                      <select
                        value={selectedCourse}
                        onChange={e => setSelectedCourse(e.target.value)}
                        className="appearance-none pl-8 pr-8 py-2 bg-white border border-slate-200/80 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer shadow-xs hover:border-slate-300 transition-colors"
                      >
                        <option value="all">All courses</option>
                        {selectedCourse !== "all" && !courses.some(c => (c._id || c.id) === selectedCourse) && (
                          <option value={selectedCourse} hidden>
                            {courses.find(c => (c._id || c.id) === selectedCourse)?.name || "Selected Course"}
                          </option>
                        )}
                        {courses.map(c => (
                          <option key={c._id || c.id} value={c._id || c.id}>{c.name}</option>
                        ))}
                      </select>
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Year / Batch Filter Dropdown */}
                    <div className="relative">
                      <select
                        value={selectedYear}
                        onChange={e => setSelectedYear(e.target.value)}
                        className="appearance-none pl-8 pr-8 py-2 bg-white border border-slate-200/80 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer shadow-xs hover:border-slate-300 transition-colors"
                      >
                        <option value="all">
                          {selectedCourse !== "all" ? `All ${activeSelectedCourseObj?.name || 'Course'} Batches` : "All batches & years"}
                        </option>
                        {selectedYear !== "all" && !uniqueBatches.includes(selectedYear) && !["year-1", "year-2", "year-3", "year-4"].includes(selectedYear) && (
                          <option value={selectedYear} hidden>
                            Batch {selectedYear}
                          </option>
                        )}
                        {uniqueBatches.length > 0 && (
                          <optgroup label={selectedCourse !== "all" ? `${activeSelectedCourseObj?.name || 'Course'} Batches` : "Academic Batches"}>
                            {uniqueBatches.map((b: string) => (
                              <option key={b} value={b}>Batch {b}</option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Course / Study Year">
                          {availableStudyYears.map((yrNum) => (
                            <option key={`yr_${yrNum}`} value={`year-${yrNum}`}>
                              {yrNum === 1 ? "1st Year" : yrNum === 2 ? "2nd Year" : yrNum === 3 ? "3rd Year" : `${yrNum}th Year`}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Semester Filter Dropdown */}
                    <div className="relative">
                      <select
                        value={selectedSemester}
                        onChange={e => setSelectedSemester(e.target.value)}
                        className="appearance-none pl-8 pr-8 py-2 bg-white border border-slate-200/80 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer shadow-xs hover:border-slate-300 transition-colors"
                      >
                        <option value="all">All semesters</option>
                        {availableSemesters.map((sm) => (
                          <option key={sm} value={String(sm)}>Semester {sm}</option>
                        ))}
                      </select>
                      <Layers className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Clear / Reset Filter Button */}
                    {(selectedCourse !== "all" || selectedYear !== "all" || selectedSemester !== "all" || osFilter !== "all" || searchQuery) && (
                      <button
                        onClick={handleResetFinanceFilters}
                        className="px-2.5 py-2 text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer flex items-center gap-1 border border-dashed border-slate-200"
                        title="Reset all filters"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Helper Information Banner with Pagination */}
                <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3">
                    <Info className="w-6 h-6 text-blue-500 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-800 text-xs">
                        Choose a student to see payments or collect a fee.
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        View fee details, payment history, receipts and more.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-blue-200/80 rounded-xl text-xs text-slate-600 font-semibold shadow-2xs">
                      <span>Total: <strong className="text-slate-900 font-black font-mono">{formatCurrency(filteredStudentsSummary.totalFee)}</strong></span>
                      <span className="text-slate-300">|</span>
                      <span>Paid: <strong className="text-emerald-700 font-black font-mono">{formatCurrency(filteredStudentsSummary.paidFee)}</strong></span>
                      <span className="text-slate-300">|</span>
                      <span>Due: <strong className="text-rose-600 font-black font-mono">{formatCurrency(filteredStudentsSummary.dueFee)}</strong></span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-200/80 rounded-xl text-xs text-slate-600 font-semibold shadow-2xs">
                      <strong className="text-slate-900 font-black">{filteredStudents.length} students</strong>
                      <span className="text-slate-300">•</span>
                      <span className="text-blue-600 font-bold">Showing {visibleStudents.length}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReportCourseFilter(selectedCourse);
                        if (selectedYear && selectedYear !== "all" && !selectedYear.startsWith("year-")) {
                          setReportBatchFilter(selectedYear);
                        } else {
                          setReportBatchFilter("all");
                        }
                        setReportViewMode(selectedCourse !== "all" ? "batch" : "course");
                        setActiveTab("course_batch_report");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Course / Batch Print</span>
                    </button>
                  </div>
                </div>

                {/* Modern Slim Student Roster Table */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">

                  {/* Table Header Row */}
                  <div className="grid grid-cols-12 gap-4 px-5 py-3 border-b border-slate-100 bg-slate-50/50 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    <div className="col-span-12 sm:col-span-4 lg:col-span-3">STUDENT</div>
                    <div className="hidden sm:block sm:col-span-2 lg:col-span-2">STATUS</div>
                    <div className="hidden sm:block sm:col-span-3 lg:col-span-3">FEE DETAILS</div>
                    <div className="col-span-12 sm:col-span-3 lg:col-span-4 text-left sm:text-right">ACTIONS</div>
                  </div>

                  {/* Student Rows */}
                  <div className="divide-y divide-slate-100">
                    {visibleStudents.length > 0 ? (
                      <>
                        {visibleStudents.map((s: any) => {
                          const summary = getStudentFeeSummary(s);
                          const isPartlyPaid = summary.paid > 0 && summary.balance > 0;
                          const isCleared = summary.balance === 0 && summary.total > 0;
                          const isNotPaid = summary.paid === 0;

                          const fName = s.firstName || s.first_name || "";
                          const mName = s.middleName || s.middle_name || "";
                          const lName = s.lastName || s.last_name || "";
                          const fullName = (s.name || [fName, mName, lName].filter(Boolean).join(" ")).trim() || "Student";
                          const fatherName = (s.fatherName || s.father_name || s.documents?.fatherName || "").trim();
                          const roll = s.enrollmentNumber || s.enrollment_number || s.admissionNumber || s.admission_number || s.studentId || s.student_id || "N/A";
                          const courseCode = summary.courseObj?.code || s.courseCode || s.course_code || "COURSE";
                          const sem = s.selectedSemester || s.selected_semester || s.courseYear || s.course_year || 1;
                          const avatarColor = getAvatarColor(fullName);

                          return (
                            <div
                              key={s._id || s.id}
                              className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-slate-50/60 transition-colors"
                            >
                              {/* Column 1: Student Details */}
                              <div 
                                data-student={s._id || s.id}
                                onClick={() => handleNavigateToStudentProfile(s)}
                                className="col-span-12 sm:col-span-4 lg:col-span-3 flex items-center gap-3 cursor-pointer group"
                              >
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 uppercase ${avatarColor} group-hover:scale-105 transition-transform shadow-2xs`}>
                                  {fullName[0] || "S"}
                                </div>
                                <div className="min-w-0">
                                  <h4 className="font-black text-slate-900 group-hover:text-blue-600 transition-colors text-xs uppercase tracking-tight truncate">
                                    {fullName}
                                  </h4>
                                  {fatherName && (
                                    <p className="text-[11px] text-slate-600 font-semibold truncate mt-0.5">
                                      <span className="text-slate-400 font-normal">S/O:</span> {fatherName}
                                    </p>
                                  )}
                                  <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                                    Roll: {roll} • {courseCode} • Sem {sem}{getStudentBatch(s) ? ` • Batch ${getStudentBatch(s)}` : (getStudentStartYear(s) ? ` • Batch ${getStudentStartYear(s)}` : "")}
                                  </p>
                                </div>
                              </div>

                              {/* Column 2: Status Badge */}
                              <div className="col-span-6 sm:col-span-2 lg:col-span-2">
                                {isCleared && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full text-[11px] font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span>Paid</span>
                                  </span>
                                )}
                                {isPartlyPaid && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200/60 rounded-full text-[11px] font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    <span>Partly paid</span>
                                  </span>
                                )}
                                {isNotPaid && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200/60 rounded-full text-[11px] font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    <span>Not paid</span>
                                  </span>
                                )}
                              </div>

                              {/* Column 3: Fee Details (Total, Paid, Left to Pay) */}
                              <div className="col-span-6 sm:col-span-3 lg:col-span-3 flex items-center gap-6">
                                <div>
                                  <span className="text-[10px] text-slate-400 font-medium block">Total Fee</span>
                                  <span className="text-xs font-bold font-mono text-slate-900">
                                    {formatCurrency(summary.total)}
                                  </span>
                                </div>

                                <div>
                                  <span className="text-[10px] text-slate-400 font-medium block">Paid</span>
                                  <span className="text-xs font-bold font-mono text-emerald-600">
                                    {formatCurrency(summary.paid)}
                                  </span>
                                </div>

                                <div>
                                  <span className="text-[10px] text-slate-400 font-medium block">Left to Pay</span>
                                  <span className={`text-xs font-bold font-mono ${summary.balance > 0 ? "text-rose-600 font-black" : "text-emerald-600"}`}>
                                    {formatCurrency(summary.balance)}
                                  </span>
                                </div>
                              </div>

                              {/* Column 4: Actions (3 Slim Modern Buttons) */}
                              <div className="col-span-12 sm:col-span-3 lg:col-span-4 flex items-center justify-start sm:justify-end gap-2 flex-wrap">
                                <button
                                  onClick={() => handleOpenAddFeeModal(s)}
                                  className="inline-flex items-center gap-1 px-3 py-2 bg-[#00875A] hover:bg-[#00704A] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                                >
                                  <span>₹</span> Collect fee
                                </button>

                                <button
                                  onClick={() => handleOpenStudentStatement(s)}
                                  className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                                >
                                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                                  <span>View statement</span>
                                </button>

                                <button
                                  data-student={s._id || s.id}
                                  onClick={() => handleNavigateToStudentProfile(s)}
                                  className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                                >
                                  <User className="w-3.5 h-3.5 text-slate-500" />
                                  <span>View profile</span>
                                </button>
                              </div>

                            </div>
                          );
                        })}

                        {/* Infinite Scroll Lazy Loading Sentinel */}
                        {visibleCount < filteredStudents.length ? (
                          <div
                            ref={scrollSentinelRef}
                            className="p-5 flex items-center justify-center gap-2 text-slate-400 text-xs font-semibold bg-slate-50/50 border-t border-slate-100"
                          >
                            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                            <span>Loading more students on scroll ({visibleStudents.length} of {filteredStudents.length})...</span>
                          </div>
                        ) : filteredStudents.length > 0 ? (
                          <div className="py-4 text-center text-xs text-slate-400 font-medium bg-slate-50/20 border-t border-slate-100">
                            All {filteredStudents.length} students loaded
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="p-16 text-center">
                        <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <h4 className="text-sm font-bold text-slate-700">No students match your search</h4>
                        <p className="text-xs text-slate-400 mt-0.5">Try clearing your filters or search keywords.</p>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 2: PAYMENT HISTORY                                                */}
            {/* ========================================================================= */}
            {activeTab === "fee_records" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                  <div className="relative w-full lg:max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search payment records by student or receipt number..."
                      value={recordSearch}
                      onChange={e => setRecordSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={recordCategoryFilter}
                      onChange={e => setRecordCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">All Fee Categories</option>
                      {categories.map(c => (
                        <option key={c._id || c.id} value={c.code}>{c.name}</option>
                      ))}
                    </select>

                    <select
                      value={recordYearFilter}
                      onChange={e => setRecordYearFilter(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">All Years</option>
                      {[1, 2, 3, 4, 5].map(y => (
                        <option key={y} value={`Year ${y}`}>Year {y}</option>
                      ))}
                    </select>

                    <select
                      value={recordSemesterFilter}
                      onChange={e => setRecordSemesterFilter(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">All Semesters</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                        <option key={s} value={String(s)}>Semester {s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase font-black text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Receipt ID</th>
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Method</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {getFilteredTransactions().length > 0 ? (
                          visibleTransactions.map((t: any) => {
                            const student = t.studentId || {};
                            return (
                              <tr key={t._id || t.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-3 px-4 font-mono font-bold text-blue-600">
                                  {t.receiptNumber || t.transactionId || "RCP-N/A"}
                                </td>
                                <td className="py-3 px-4">
                                  <p className="font-bold text-slate-900">{student.firstName} {student.lastName}</p>
                                  <p className="text-[10px] text-slate-400">{student.enrollmentNumber || student.admissionNumber || "N/A"}</p>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="px-2.5 py-0.5 bg-slate-100 rounded-lg text-[10px] font-bold text-slate-700">
                                    {t.categoryName || t.category?.toUpperCase() || "TUITION"}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-emerald-600">
                                  {formatCurrency(t.amount)}
                                </td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-lg text-[10px] font-bold">
                                    {t.paymentMethod || "Cash"}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-slate-400 font-mono">
                                  {new Date(t.paymentDate || t.createdAt).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric"
                                  })}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      onClick={() => {
                                        const txnBreakup = Array.isArray(t.breakup) && t.breakup.length > 0 ? t.breakup : undefined;
                                        const txnAddons = txnBreakup ? txnBreakup.filter((b: any) => b.isAddon).map((b: any) => ({ name: b.particulars || b.category, amount: Number(b.due ?? b.amount ?? 0) })) : undefined;
                                        setSelectedReceiptForModal({
                                          type: "student",
                                          receiptType: "Student Fee Receipt",
                                          receiptNumber: t.receiptNumber || `RCP-STU-${t.id?.slice(-8)}`,
                                          transactionId: t.transactionId,
                                          date: t.paymentDate,
                                          name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student",
                                          idNumber: student.enrollmentNumber || student.admissionNumber || "N/A",
                                          admissionNumber: student.admissionNumber || "N/A",
                                          enrollmentNumber: student.enrollmentNumber || "N/A",
                                          program: t.courseId?.name || "Program",
                                          semester: t.semester || 1,
                                          academicYear: t.academicYear || "Year 1",
                                          category: t.category,
                                          categoryName: t.categoryName,
                                          amount: Number(t.amount),
                                          paymentMethod: t.paymentMethod,
                                          collectedBy: t.collectedBy || "Accounts Office",
                                          notes: t.notes,
                                          breakdown: txnBreakup,
                                          addonItems: txnAddons && txnAddons.length > 0 ? txnAddons : undefined,
                                          items: [{ description: `${t.categoryName || "Fee"}`, amount: Number(t.amount) }]
                                        });
                                        setIsReceiptModalOpen(true);
                                      }}
                                      className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                                      title="Print Receipt"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>

                                    <button
                                      onClick={() => handleDeleteTransaction(t._id || t.id)}
                                      className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-lg transition-colors cursor-pointer"
                                      title="Reverse / Delete"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400">
                              No payment records found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {endOfTransactions}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 3: FEE SETUP & CATEGORIES                                         */}
            {/* ========================================================================= */}
            {activeTab === "categories" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Fee Categories & Default Rates</h3>
                    <p className="text-xs text-slate-400">Configure standard charges for tuition, uniforms, books, and fines</p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingCategory(null);
                      setCategoryForm({
                        name: "",
                        code: "",
                        type: "Kit/Uniform",
                        defaultAmount: "",
                        frequency: "One-Time",
                        isMandatory: false,
                        description: ""
                      });
                      setIsCategoryModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Fee Item
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {categories.map((c: any) => (
                    <div key={c._id || c.id} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold uppercase tracking-wider">
                            {c.type || "General"}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">{c.frequency || "One-Time"}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm">{c.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{c.description || "Institutional standard item rate"}</p>
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400 font-semibold uppercase">Standard Rate</p>
                          <p className="text-base font-bold font-mono text-slate-900">{formatCurrency(c.defaultAmount)}</p>
                        </div>
                        <button
                          onClick={() => {
                            setEditingCategory(c);
                            setCategoryForm({
                              name: c.name,
                              code: c.code,
                              type: c.type || "Kit/Uniform",
                              defaultAmount: String(c.defaultAmount || 0),
                              frequency: c.frequency || "One-Time",
                              isMandatory: Boolean(c.isMandatory),
                              description: c.description || ""
                            });
                            setIsCategoryModalOpen(true);
                          }}
                          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 4: PRINTABLE RECEIPTS HUB                                         */}
            {/* ========================================================================= */}
            {activeTab === "receipts" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                  <div className="relative w-full lg:max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search receipts by receipt ID, payee, or roll number..."
                      value={receiptSearchQuery}
                      onChange={e => setReceiptSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setReceiptFilterType("all")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${receiptFilterType === "all" ? "bg-white text-slate-900 shadow-xs font-black" : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                      All Receipts ({getCombinedReceipts().length})
                    </button>
                    <button
                      onClick={() => setReceiptFilterType("student")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${receiptFilterType === "student" ? "bg-white text-slate-900 shadow-xs font-black" : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                      Student Fees
                    </button>
                    <button
                      onClick={() => setReceiptFilterType("employee")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${receiptFilterType === "employee" ? "bg-white text-slate-900 shadow-xs font-black" : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                      Staff Payments
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase font-black text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Receipt / Voucher</th>
                          <th className="py-3 px-4">Beneficiary</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Print Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {getCombinedReceipts().length > 0 ? (
                          visibleReceipts.map((r: any) => (
                            <tr key={r.id || r._id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-blue-600">
                                {r.receiptNumber}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-bold text-slate-900">{r.name}</p>
                                <p className="text-[10px] text-slate-400">ID: {r.idNumber}</p>
                              </td>
                              <td className="py-3 px-4">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${r.type === "student" ? "bg-emerald-50 text-emerald-700" : "bg-purple-50 text-purple-700"
                                  }`}>
                                  {r.receiptType}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                {formatCurrency(r.amount)}
                              </td>
                              <td className="py-3 px-4 text-slate-400 font-mono">
                                {new Date(r.date).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  onClick={() => {
                                    // When viewing from receipts list, build paymentsList for this student strictly for the same academic year
                                    const sIdStr = String(r.studentId?._id || r.studentId?.id || r.studentId || r.student_id || "");
                                    const rYearNum = Number(r.year) || (r.academicYear ? Number(String(r.academicYear).replace(/[^0-9]/g, '')) : 0);
                                    const rYearPattern = `Year ${rYearNum}`;

                                    const studentPriorTxns = transactions
                                      .filter(t => {
                                        const tSId = String(t.studentId?._id || t.studentId?.id || t.studentId || t.student_id || "");
                                        const isSameStudent = tSId && tSId === sIdStr;
                                        const tYear = Number(t.year) || (t.academicYear ? Number(String(t.academicYear).replace(/[^0-9]/g, '')) : 0);
                                        const isSameYear = tYear === rYearNum || String(t.academicYear).toLowerCase() === rYearPattern.toLowerCase();
                                        return isSameStudent && isSameYear;
                                      })
                                      .map((t, idx) => ({
                                        sNo: idx + 1,
                                        mode: t.paymentMethod || "Cash",
                                        txnRef: t.transactionId || t.receiptNumber || "-",
                                        date: t.paymentDate,
                                        amount: Number(t.amount) || 0,
                                        isCurrent: (t.id === r.id || t._id === r._id || t.receiptNumber === r.receiptNumber)
                                      }));

                                    setSelectedReceiptForModal({
                                      ...r,
                                      paymentsList: studentPriorTxns.length > 0 ? studentPriorTxns : undefined
                                    });
                                    setIsReceiptModalOpen(true);
                                  }}
                                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-lg text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
                                >
                                  <Printer className="w-3.5 h-3.5 text-slate-500" /> Print
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-slate-400">
                              No receipts found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {endOfReceipts}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 5: DUE REMINDERS                                                  */}
            {/* ========================================================================= */}
            {activeTab === "alerts" && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                  <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">Students with Pending Dues</h4>
                      <p className="text-xs text-slate-400">Send reminder notice directly to students</p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {alertsData.defaulters.length > 0 ? (
                      alertsData.defaulters.map((d: any, idx: number) => (
                        <div key={idx} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xs shrink-0">
                              {d.name?.[0] || "S"}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-xs">{d.name}</p>
                              <p className="text-[11px] text-slate-400">
                                Roll: {d.enrollmentNumber} • Program: {d.course}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                            <div className="text-left sm:text-right">
                              <p className="text-[10px] text-slate-400 uppercase font-semibold">Pending Amount</p>
                              <p className="text-sm font-bold font-mono text-rose-600">{formatCurrency(d.outstandingAmount)}</p>
                            </div>

                            <button
                              onClick={() => {
                                const matchedStudent = students.find(s => (s._id || s.id) === d.studentId);
                                handleOpenAlertModal(matchedStudent || {
                                  _id: d.studentId,
                                  firstName: d.name,
                                  enrollmentNumber: d.enrollmentNumber
                                });
                              }}
                              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <Bell className="w-3.5 h-3.5" /> Send Notice
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-12 text-center text-slate-400 text-xs">
                        All student fees are fully cleared. No pending dues!
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 6: STAFF PAYMENTS                                                 */}
            {/* ========================================================================= */}
            {activeTab === "payouts" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Staff Payouts & Expense Records</h3>
                    <p className="text-xs text-slate-400">Record staff compensation and salary vouchers</p>
                  </div>
                  <button
                    onClick={() => setIsPayoutModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Issue Payout
                  </button>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase font-black text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Voucher No</th>
                          <th className="py-3 px-4">Staff Member</th>
                          <th className="py-3 px-4">Designation</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {payouts.length > 0 ? (
                          payouts.map((p: any) => (
                            <tr key={p._id || p.id} className="hover:bg-slate-50 transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-blue-600">{p.receiptNumber || p.transactionId}</td>
                              <td className="py-3 px-4 font-bold text-slate-900">{p.payeeName}</td>
                              <td className="py-3 px-4 text-slate-500">{p.designation}</td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded-md text-[10px] font-bold">
                                  {p.payoutType}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">{formatCurrency(p.amount)}</td>
                              <td className="py-3 px-4 text-slate-400 font-mono">
                                {new Date(p.paymentDate || p.createdAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-slate-400">
                              No staff payout records yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 7: COURSES & RATES                                                */}
            {/* ========================================================================= */}
            {activeTab === "branch_course" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Academic Course Tuition Setup & Live Fee Summary</h3>
                    <p className="text-xs text-slate-400">Default tuition rates along with total assessed, paid, and due fees per program</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReportCourseFilter("all");
                      setReportBatchFilter("all");
                      setReportViewMode("course");
                      setActiveTab("course_batch_report");
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print All Courses & Batches Report
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {courses.map((c: any) => {
                    const cId = (c._id || c.id || "").toString();
                    const cStats = getFeeReportAggregation().allCoursesStatsMap.get(cId) || { totalFee: 0, paidFee: 0, dueFee: 0, studentCount: 0 };
                    const cPct = cStats.totalFee > 0 ? Math.round((cStats.paidFee / cStats.totalFee) * 100) : 0;

                    return (
                      <div key={c._id || c.id} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-bold uppercase tracking-wider inline-block">
                              {c.code || "COURSE"}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">
                              {cStats.studentCount} Students • {cPct}% Paid
                            </span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm mb-0.5">{c.name}</h4>
                          <p className="text-xs text-slate-400 font-medium mb-3">Duration: {c.duration || 4} Years • Base Rate: {formatCurrency(c.tuitionFee)}</p>

                          {/* Live Course Fee Stats */}
                          <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Fees</span>
                              <span className="font-mono font-black text-slate-900 text-xs">{formatCurrency(cStats.totalFee)}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-emerald-600 uppercase block">Paid</span>
                              <span className="font-mono font-black text-emerald-700 text-xs">{formatCurrency(cStats.paidFee)}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-rose-500 uppercase block">Due</span>
                              <span className="font-mono font-black text-rose-600 text-xs">{formatCurrency(cStats.dueFee)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setReportCourseFilter(cId);
                              setReportBatchFilter("all");
                              setReportViewMode("batch");
                              setActiveTab("course_batch_report");
                            }}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs transition-colors border border-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                            title="View & Print Batch-wise Total, Paid and Due Fees"
                          >
                            <Printer className="w-3 h-3" /> Batches & Print
                          </button>
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/dashboard/finance/course-fees/${c._id || c.id}`}
                              className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-xs transition-colors border border-indigo-200"
                              title="Configure Fee Structure by Batch & Year"
                            >
                              Structure →
                            </Link>
                            <button
                              onClick={() => {
                                setEditingCourse(c);
                                setCourseFeeForm({
                                  tuitionFee: String(c.tuitionFee || 0),
                                  semesterFee: "",
                                  applyToStudents: true
                                });
                                setIsCourseFeeModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* SECTION 8: COURSE-WISE & BATCH-WISE FEE SUMMARY REPORT (PRINTABLE)        */}
            {/* ========================================================================= */}
            {activeTab === "course_batch_report" && (
              <div className="space-y-4">
                {/* Report Controls Bar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-600" />
                        Course-Wise &amp; Batch-Wise Fee Report
                      </h3>
                      <p className="text-xs text-slate-500">
                        View total fees, paid fees, and due fees grouped by Course or Batch, and print institutional A4 reports.
                      </p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={reportIncludeStudents}
                          onChange={e => setReportIncludeStudents(e.target.checked)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Include Student List in Print</span>
                      </label>

                      <button
                        type="button"
                        onClick={handleExportCourseBatchCSV}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        <span>Export CSV</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handlePrintCourseBatchReport()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs transition-colors cursor-pointer shadow-sm"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print {reportViewMode === "course" ? "Course-Wise" : reportViewMode === "batch" ? "Batch-Wise" : "Course & Batch"} Report</span>
                      </button>
                    </div>
                  </div>

                  {/* Mode Switcher & Course / Batch Filters */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    {/* View Mode Pills */}
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setReportViewMode("course")}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          reportViewMode === "course"
                            ? "bg-white text-indigo-700 shadow-xs font-black"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Course-Wise
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportViewMode("batch")}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          reportViewMode === "batch"
                            ? "bg-white text-indigo-700 shadow-xs font-black"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Batch-Wise
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportViewMode("course_batch")}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          reportViewMode === "course_batch"
                            ? "bg-white text-indigo-700 shadow-xs font-black"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Course + Batch Matrix
                      </button>
                    </div>

                    {/* Dropdown Filters */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <select
                          value={reportCourseFilter}
                          onChange={e => setReportCourseFilter(e.target.value)}
                          className="appearance-none pl-8 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                        >
                          <option value="all">All Courses ({courses.length})</option>
                          {courses.map((c: any) => (
                            <option key={c._id || c.id} value={(c._id || c.id).toString()}>
                              {c.name} ({c.code})
                            </option>
                          ))}
                        </select>
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <div className="relative">
                        <select
                          value={reportBatchFilter}
                          onChange={e => setReportBatchFilter(e.target.value)}
                          className="appearance-none pl-8 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                        >
                          <option value="all">All Batches ({allUniqueBatches.length})</option>
                          {allUniqueBatches.map((b: string) => (
                            <option key={b} value={b}>Batch {b}</option>
                          ))}
                        </select>
                        <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      {(reportCourseFilter !== "all" || reportBatchFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportCourseFilter("all");
                            setReportBatchFilter("all");
                          }}
                          className="px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl border border-dashed border-rose-200 cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Summary Strip for Current Filter */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Filtered Students
                    </span>
                    <div className="text-xl font-black text-slate-900 font-mono mt-1">
                      {getFeeReportAggregation().totals.studentCount}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {getFeeReportAggregation().totals.paidStudents} Cleared • {getFeeReportAggregation().totals.partialStudents + getFeeReportAggregation().totals.unpaidStudents} Pending
                    </span>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Total Fees (Assessed)
                    </span>
                    <div className="text-xl font-black text-slate-900 font-mono mt-1">
                      {formatCurrency(getFeeReportAggregation().totals.totalFee)}
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Net structured amount
                    </span>
                  </div>

                  <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200/80 shadow-xs">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                      Paid Fees ({getFeeReportAggregation().totals.collectionPct}%)
                    </span>
                    <div className="text-xl font-black text-emerald-700 font-mono mt-1">
                      {formatCurrency(getFeeReportAggregation().totals.paidFee)}
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700">
                      Collected so far
                    </span>
                  </div>

                  <div className="bg-rose-50/60 p-4 rounded-2xl border border-rose-200/80 shadow-xs">
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 block">
                      Due Fees (Pending)
                    </span>
                    <div className="text-xl font-black text-rose-600 font-mono mt-1">
                      {formatCurrency(getFeeReportAggregation().totals.dueFee)}
                    </div>
                    <span className="text-[11px] font-semibold text-rose-600">
                      Balance receivable
                    </span>
                  </div>
                </div>

                {/* Main Breakdown Table */}
                {(() => {
                  const displayRows =
                    reportViewMode === "course"
                      ? getFeeReportAggregation().courseRows
                      : reportViewMode === "batch"
                        ? getFeeReportAggregation().batchRows
                        : getFeeReportAggregation().matrixRows;

                  return (
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-black text-[10px] tracking-wider">
                            <tr>
                              <th className="py-3.5 px-4 w-12">S.No</th>
                              <th className="py-3.5 px-4">
                                {reportViewMode === "batch" ? "Batch" : "Course"}
                              </th>
                              <th className="py-3.5 px-4">
                                {reportViewMode === "course"
                                  ? "Code"
                                  : reportViewMode === "batch"
                                    ? "Course Scope"
                                    : "Batch"}
                              </th>
                              <th className="py-3.5 px-3 text-right">Students</th>
                              <th className="py-3.5 px-3 text-right">Cleared / Due</th>
                              <th className="py-3.5 px-3 text-right">Total Fees</th>
                              <th className="py-3.5 px-3 text-right">Paid Fees</th>
                              <th className="py-3.5 px-3 text-right">Due Fees</th>
                              <th className="py-3.5 px-4 w-40">Progress</th>
                              <th className="py-3.5 px-4 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                            {displayRows.length > 0 ? (
                              displayRows.map((row, idx) => {
                                const pct = row.totalFee > 0 ? Math.round((row.paidFee / row.totalFee) * 100) : 0;
                                return (
                                  <tr key={row.key} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                                    <td className="py-3 px-4">
                                      <span className="font-black text-slate-900 text-xs">
                                        {reportViewMode === "batch" ? `Batch ${row.batch}` : row.courseName}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4">
                                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                                        {reportViewMode === "course"
                                          ? row.courseCode
                                          : reportViewMode === "batch"
                                            ? row.courseName
                                            : `Batch ${row.batch}`}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                                      {row.studentCount}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-[11px]">
                                      <span className="text-emerald-700 font-bold">{row.paidCount}</span>
                                      <span className="text-slate-300 mx-1">/</span>
                                      <span className="text-rose-600 font-bold">{row.partialCount + row.unpaidCount}</span>
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono font-black text-slate-900">
                                      {formatCurrency(row.totalFee)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-700">
                                      {formatCurrency(row.paidFee)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono font-black text-rose-600">
                                      {formatCurrency(row.dueFee)}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2">
                                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                          <div
                                            style={{ width: `${Math.min(100, pct)}%` }}
                                            className={`h-full rounded-full ${pct >= 80 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-rose-500"}`}
                                          />
                                        </div>
                                        <span className="font-mono text-[10px] font-black text-slate-600 w-8 text-right">
                                          {pct}%
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-right whitespace-nowrap">
                                      {reportViewMode === "course" && row.courseId ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReportCourseFilter(row.courseId!);
                                            setReportBatchFilter("all");
                                            setReportViewMode("batch");
                                          }}
                                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                        >
                                          Batches →
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (row.courseId && reportCourseFilter === "all" && reportViewMode === "course_batch") {
                                              setSelectedCourse(row.courseId);
                                            } else if (reportCourseFilter !== "all") {
                                              setSelectedCourse(reportCourseFilter);
                                            }
                                            if (row.batch && row.batch !== "All Batches" && row.batch !== "Unassigned") {
                                              setSelectedYear(row.batch);
                                            }
                                            setActiveTab("student_accounts");
                                          }}
                                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                        >
                                          Students →
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            ) : (
                              <tr>
                                <td colSpan={10} className="py-12 text-center text-slate-400">
                                  No fee records found for the selected Course / Batch filters.
                                </td>
                              </tr>
                            )}
                          </tbody>
                          {displayRows.length > 0 && (
                            <tfoot className="bg-slate-100/90 border-t-2 border-slate-300 font-black text-xs text-slate-900">
                              <tr>
                                <td colSpan={3} className="py-3.5 px-4 text-right uppercase tracking-wider">
                                  Grand Total :
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono">{getFeeReportAggregation().totals.studentCount}</td>
                                <td className="py-3.5 px-3 text-right font-mono text-[11px]">
                                  <span className="text-emerald-700">{getFeeReportAggregation().totals.paidStudents}</span>
                                  <span className="text-slate-400 mx-1">/</span>
                                  <span className="text-rose-600">{getFeeReportAggregation().totals.partialStudents + getFeeReportAggregation().totals.unpaidStudents}</span>
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono">{formatCurrency(getFeeReportAggregation().totals.totalFee)}</td>
                                <td className="py-3.5 px-3 text-right font-mono text-emerald-700">{formatCurrency(getFeeReportAggregation().totals.paidFee)}</td>
                                <td className="py-3.5 px-3 text-right font-mono text-rose-600">{formatCurrency(getFeeReportAggregation().totals.dueFee)}</td>
                                <td className="py-3.5 px-4 font-mono text-right">{getFeeReportAggregation().totals.collectionPct}%</td>
                                <td className="py-3.5 px-4"></td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}

      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: STUDENT STATEMENT & FINANCIAL LEDGER MODAL                       */}
      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* SLIDE-OVER SIDEBAR: STUDENT STATEMENT & FINANCIAL LEDGER (SLIDES FROM RIGHT)*/}
      {/* ========================================================================= */}
      <>
        {isStatementModalOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            {/* Backdrop */}
            <div
              onClick={() => setIsStatementModalOpen(false)}
              className="maya-enter fixed inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
            />

            {/* Slide-over panel container */}
            <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10 pointer-events-none">
              <div
                className="maya-enter w-screen max-w-2xl bg-white shadow-2xl flex flex-col pointer-events-auto border-l border-slate-200/80 h-full"
              >
                {/* 1. Header (Sticky Top) */}
                <div className="p-5 sm:p-6 border-b border-slate-100 bg-white shrink-0 sticky top-0 z-20">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md text-[11px] font-bold uppercase tracking-wider">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Student Financial Statement</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsStatementModalOpen(false);
                          handleOpenAddFeeModal(selectedStudentForStatement, "structure");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                        title="Edit academic years, discounts and fee components"
                      >
                        <Settings className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Edit Fee Structure</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsStatementModalOpen(false);
                          handleOpenAddFeeModal(selectedStudentForStatement, "pay");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#00875A] hover:bg-[#00704A] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Collect Fee</span>
                      </button>

                      <button
                        onClick={() => setIsStatementModalOpen(false)}
                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
                        title="Close sidebar"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Student Identity Card */}
                  {(() => {
                    const stu = studentStatementData?.student || selectedStudentForStatement || {};
                    const fName = stu.firstName || stu.first_name || "";
                    const mName = stu.middleName || stu.middle_name || "";
                    const lName = stu.lastName || stu.last_name || "";
                    const fullName = (stu.name || [fName, mName, lName].filter(Boolean).join(" ")).trim() || "Student";
                    const roll = stu.enrollmentNumber || stu.enrollment_number || stu.admissionNumber || stu.admission_number || stu.studentId || stu.student_id || "N/A";
                    const fatherName = (stu.fatherName || stu.father_name || stu.documents?.fatherName || "").trim();
                    const courseName = stu.selectedProgram?.name || stu.courseName || stu.course_name || stu.courseCode || "Course";
                    const courseCode = stu.selectedProgram?.code || stu.courseCode || stu.course_code || "";
                    const branchName = stu.selectedBranch?.name || stu.branchName || "";
                    const sem = stu.selectedSemester || stu.selected_semester || stu.courseYear || 1;
                    const avatarColor = getAvatarColor(fullName);

                    const summary = studentStatementData?.summary || {};
                    const isCleared = (summary.totalOutstanding === 0 && summary.totalAssessed > 0) || summary.status === "Paid" || summary.status === "Cleared";
                    const isPartial = summary.totalPaid > 0 && summary.totalOutstanding > 0;
                    const isUnpaid = summary.totalPaid === 0;

                    return (
                      <div className="flex items-center gap-3.5 pt-1">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-base shrink-0 uppercase shadow-2xs ${avatarColor}`}>
                          {fullName[0] || "S"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-black text-slate-900 text-base uppercase tracking-tight truncate">
                              {fullName}
                            </h3>
                            {isCleared && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>Paid & Cleared</span>
                              </span>
                            )}
                            {isPartial && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-200/60 rounded-full text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                <span>Partially Paid</span>
                              </span>
                            )}
                            {isUnpaid && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200/60 rounded-full text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                <span>Not Paid</span>
                              </span>
                            )}
                          </div>
                          {fatherName && (
                            <p className="text-xs text-slate-600 font-semibold truncate mt-0.5">
                              <span className="text-slate-400 font-normal">S/O:</span> {fatherName}
                            </p>
                          )}
                          <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                            Roll: <strong className="text-slate-700 font-mono">{roll}</strong> • {courseName} {courseCode ? `(${courseCode})` : ""} • Sem {sem}
                            {branchName ? ` • ${branchName}` : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 2. Scrollable Body Content */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
                  {isLoadingStatement ? (
                    <div className="space-y-6 animate-pulse">
                      {/* Skeleton Metric Cards */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[1, 2, 3, 4].map(i => (
                          <div key={i} className="bg-slate-100/80 p-3.5 rounded-2xl border border-slate-200/60 space-y-2">
                            <div className="h-2.5 w-16 bg-slate-200 rounded-md" />
                            <div className="h-6 w-24 bg-slate-200 rounded-lg" />
                          </div>
                        ))}
                      </div>

                      {/* Skeleton Section Header */}
                      <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 bg-slate-200 rounded" />
                          <div className="h-3.5 w-44 bg-slate-200 rounded-md" />
                        </div>
                        <div className="h-5 w-20 bg-slate-100 rounded-full" />
                      </div>

                      {/* Skeleton Transaction Cards */}
                      <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                          <div key={i} className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-2 flex-1">
                                <div className="flex items-center gap-2">
                                  <div className="h-3.5 w-28 bg-slate-200 rounded" />
                                  <div className="h-4 w-16 bg-slate-200/80 rounded-md" />
                                  <div className="h-4 w-12 bg-slate-100 rounded" />
                                </div>
                                <div className="h-3 w-48 bg-slate-100 rounded" />
                              </div>
                              <div className="space-y-1.5 text-right">
                                <div className="h-5 w-24 bg-slate-200 rounded-lg ml-auto" />
                                <div className="h-2.5 w-16 bg-slate-100 rounded ml-auto" />
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <div className="h-3 w-20 bg-slate-100 rounded" />
                              <div className="flex gap-2">
                                <div className="h-6 w-24 bg-slate-200/80 rounded-lg" />
                                <div className="h-6 w-6 bg-slate-100 rounded-lg" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : studentStatementData ? (
                    <>
                      {/* Financial Metrics Summary Banner */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Assessed</span>
                          <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
                            {formatCurrency(studentStatementData.summary?.totalGross || studentStatementData.summary?.totalAssessed || 0)}
                          </p>
                        </div>

                        <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-100">
                          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Total Paid</span>
                          <p className="text-base font-bold font-mono text-emerald-700 mt-0.5">
                            {formatCurrency(studentStatementData.summary?.totalPaid || 0)}
                          </p>
                        </div>

                        <div className="bg-rose-50/70 p-3.5 rounded-2xl border border-rose-100">
                          <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider block">Left to Pay</span>
                          <p className={`text-base font-bold font-mono mt-0.5 ${(studentStatementData.summary?.totalOutstanding || 0) > 0 ? "text-rose-700 font-black" : "text-emerald-700"}`}>
                            {formatCurrency(studentStatementData.summary?.totalOutstanding || 0)}
                          </p>
                        </div>

                        <div className="bg-blue-50/70 p-3.5 rounded-2xl border border-blue-100">
                          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Concession</span>
                          <p className="text-base font-bold font-mono text-blue-700 mt-0.5">
                            {studentStatementData.summary?.totalDiscount > 0 ? `- ${formatCurrency(studentStatementData.summary?.totalDiscount)}` : "₹0"}
                          </p>
                        </div>
                      </div>

                      {/* Payment Transactions & Categories What Student Paid For */}
                      {(() => {
                        const txns = studentStatementData.transactions || [];

                        return (
                          <div className="space-y-3 pt-1">
                            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-emerald-600" />
                                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">
                                  Payment Transactions & Categories
                                </h4>
                              </div>
                              <span className="text-[11px] text-slate-500 font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full">
                                {txns.length} payment record{txns.length === 1 ? "" : "s"}
                              </span>
                            </div>

                                <div className="space-y-2.5">
                                  {txns.length > 0 ? (
                                    txns.map((t: any) => {
                                      const catName = t.categoryName || t.category || "Tuition Fee";
                                      const pDate = new Date(t.paymentDate || t.createdAt).toLocaleDateString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric"
                                      });

                                      return (
                                        <div
                                          key={t.id || t._id}
                                          className="p-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all"
                                        >
                                          <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-mono font-bold text-xs text-blue-600">
                                                  {t.receiptNumber || t.transactionId}
                                                </span>
                                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-md text-[10px] font-bold border border-emerald-200/60">
                                                  {catName}
                                                </span>
                                                <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-semibold">
                                                  {t.paymentMethod || "Cash"}
                                                </span>
                                              </div>

                                              <p className="text-[11px] text-slate-500 font-medium mt-1">
                                                Paid for: <strong className="text-slate-800">{catName}</strong>
                                                {t.semester ? ` • Semester ${t.semester}` : ""}
                                                {t.academicYear ? ` • ${t.academicYear}` : ""}
                                              </p>

                                              {t.notes && (
                                                <p className="text-[10px] text-slate-400 italic mt-0.5">
                                                  Note: {t.notes}
                                                </p>
                                              )}
                                            </div>

                                            <div className="text-right shrink-0">
                                              <span className="font-mono font-black text-sm text-emerald-600 block">
                                                + {formatCurrency(t.amount)}
                                              </span>
                                              <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                                                {pDate}
                                              </span>
                                            </div>
                                          </div>

                                          {/* Row Actions: Print Receipt & Delete / Reverse */}
                                          <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-slate-100 text-xs">
                                            <span className="text-[10px] text-slate-400 font-medium">
                                              Status: <strong className="text-emerald-600">Confirmed</strong>
                                            </span>

                                            <div className="flex items-center gap-1.5">
                                              <button
                                                onClick={() => {
                                                  const stu = studentStatementData?.student || selectedStudentForStatement;
                                                  const txnBreakup = Array.isArray(t.breakup) && t.breakup.length > 0 ? t.breakup : undefined;
                                                  const txnAddons = txnBreakup ? txnBreakup.filter((b: any) => b.isAddon).map((b: any) => ({ name: b.particulars || b.category, amount: Number(b.due ?? b.amount ?? 0) })) : undefined;
                                                  setSelectedReceiptForModal({
                                                    type: "student",
                                                    receiptType: "Student Fee Receipt",
                                                    receiptNumber: t.receiptNumber || t.transactionId || `RCP-${Date.now()}`,
                                                    transactionId: t.transactionId,
                                                    date: t.paymentDate || t.createdAt,
                                                    name: `${stu?.firstName || ""} ${stu?.lastName || ""}`.trim() || "Student",
                                                    idNumber: stu?.enrollmentNumber || stu?.admissionNumber || stu?.studentId || "N/A",
                                                    admissionNumber: stu?.admissionNumber || "N/A",
                                                    enrollmentNumber: stu?.enrollmentNumber || "N/A",
                                                    program: stu?.selectedProgram?.name || stu?.courseName || "Course",
                                                    semester: t.semester,
                                                    academicYear: t.academicYear || `Year ${stu?.courseYear || 1}`,
                                                    category: t.category,
                                                    categoryName: catName,
                                                    amount: t.amount,
                                                    paymentMethod: t.paymentMethod || "Cash",
                                                    disbursedBy: "Accounts Department",
                                                    notes: t.notes || "",
                                                    breakdown: txnBreakup,
                                                    addonItems: txnAddons && txnAddons.length > 0 ? txnAddons : undefined,
                                                    items: [
                                                      {
                                                        description: `${catName} (${t.academicYear || `Sem ${t.semester || 1}`})`,
                                                        amount: t.amount
                                                      }
                                                    ]
                                                  });
                                                  setIsReceiptModalOpen(true);
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-lg text-[11px] border border-slate-200/80 cursor-pointer transition-colors shadow-2xs"
                                              >
                                                <Printer className="w-3 h-3 text-slate-500" />
                                                <span>Print Receipt</span>
                                              </button>

                                              <button
                                                onClick={() => handleDeleteTransaction(t.id || t._id)}
                                                className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer transition-colors"
                                                title="Delete receipt & reverse payment"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })
                                  ) : (
                                    <div className="p-8 text-center bg-slate-50/80 rounded-2xl border border-slate-200/70 space-y-2">
                                      <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
                                      <p className="text-xs font-bold text-slate-600">No payment transactions recorded yet.</p>
                                      <p className="text-[11px] text-slate-400">
                                        Once a fee payment is collected, the receipt and transaction category will appear here.
                                      </p>
                                      <button
                                        onClick={() => {
                                          setIsStatementModalOpen(false);
                                          handleOpenAddFeeModal(selectedStudentForStatement);
                                        }}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#00875A] text-white font-bold rounded-xl text-xs hover:bg-[#00704A] cursor-pointer mt-2 shadow-2xs"
                                      >
                                        <Plus className="w-3.5 h-3.5" /> Collect First Payment
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </>
                  ) : null}
                </div>

                {/* 3. Footer (Sticky Bottom) */}
                <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/90 shrink-0 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Balance Left</span>
                    <span className={`text-base font-bold font-mono ${(studentStatementData?.summary?.totalOutstanding || 0) > 0 ? "text-rose-600 font-black" : "text-emerald-600"}`}>
                      {formatCurrency(studentStatementData?.summary?.totalOutstanding || 0)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsStatementModalOpen(false)}
                      className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs"
                    >
                      Close
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsStatementModalOpen(false);
                        handleOpenAddFeeModal(selectedStudentForStatement, "structure");
                      }}
                      className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
                    >
                      <Settings className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Edit Fee Structure</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsStatementModalOpen(false);
                        handleOpenAddFeeModal(selectedStudentForStatement, "pay");
                      }}
                      className="px-4 py-2 bg-[#00875A] hover:bg-[#00704A] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
                    >
                      <span>₹</span> Collect Fee
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </>

      {/* ========================================================================= */}
      {/* MODAL 2: COLLECT STUDENT FEE & EDIT FEE STRUCTURE POPUP                   */}
      {/* ========================================================================= */}
      <>
        {isAddFeeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div 
              className="maya-enter absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
              onClick={() => setIsAddFeeModalOpen(false)}
            />
            <div 
              className="maya-enter relative bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden z-10 max-h-[94vh] flex flex-col"
            >
              {(() => {
                const activeStudent = selectedStudentForFee || students.find(s => (s._id || s.id) === feeForm.studentId);
                const fName = activeStudent?.firstName || activeStudent?.first_name || "";
                const mName = activeStudent?.middleName || activeStudent?.middle_name || "";
                const lName = activeStudent?.lastName || activeStudent?.last_name || "";
                const fullName = (activeStudent?.name || [fName, mName, lName].filter(Boolean).join(" ")).trim() || "Student";
                const rollNo = activeStudent?.enrollmentNumber || activeStudent?.admissionNumber || activeStudent?.studentId || "N/A";

                // Course and Branch details
                const sCourseId = typeof activeStudent?.selectedProgram === "object" ? activeStudent?.selectedProgram?._id : (activeStudent?.selectedProgram || activeStudent?.selected_program);
                const courseObj = courses.find(c => (c._id || c.id) === sCourseId);
                const courseName = courseObj?.name || activeStudent?.courseName || activeStudent?.selectedProgram?.name || "Standard Course";
                const branchName = activeStudent?.selectedBranch?.name || activeStudent?.branchName || "";

                // Financial Stats for selected student
                const grossTotal = editFeeYears.length > 0 
                  ? editModalTotals.grossTotal 
                  : (Number(activeStudent?.totalFee || activeStudent?.total_fee) || 0);
                const totalDiscount = editFeeYears.length > 0 
                  ? editModalTotals.totalDiscount 
                  : 0;
                const netTotal = editFeeYears.length > 0 
                  ? editModalTotals.total 
                  : Math.max(0, grossTotal - totalDiscount);
                const paidTotal = editFeeYears.length > 0 
                  ? editModalTotals.paid 
                  : (Number(activeStudent?.paidFee || activeStudent?.paid_fee) || 0);
                const dueTotal = editFeeYears.length > 0 
                  ? editModalTotals.balance 
                  : (Number(activeStudent?.feeBalance || activeStudent?.fee_balance) || Math.max(0, netTotal - paidTotal));
                const pct = netTotal > 0 ? Math.min(100, Math.round((paidTotal / netTotal) * 100)) : 0;

                // Stats for selected year in feeForm
                const selectedYrObj = editFeeYears.find(y => y.year === feeForm.year);
                let currentYrGross = 0;
                let currentYrPaid = 0;
                if (selectedYrObj) {
                  (selectedYrObj.components || []).forEach((c: any) => {
                    currentYrGross += Number(c.amount) || 0;
                    currentYrPaid += Number(c.paid) || 0;
                  });
                }

                // Charges added by the selected add-ons and new heads
                const addonGrossAdd = feePreview.rows.reduce((sum, r) => sum + r.amount, 0) - currentYrGross;

                currentYrGross += addonGrossAdd;
                const currentYrDisc = Number(selectedYrObj?.discount) || 0;
                const currentYrDue = Math.max(0, currentYrGross - currentYrDisc - currentYrPaid);

                // Course feeStructureTemplate components for this year (check student's specific batch first, then default template)
                const studentBatchKey = getStudentBatch(selectedStudentForFee);
                const batchTemplate = studentBatchKey && courseObj?.batchFeeTemplates?.[studentBatchKey] 
                  ? courseObj.batchFeeTemplates[studentBatchKey] 
                  : (courseObj?.feeStructureTemplate || []);

                const templateYear = batchTemplate?.find((y: any) => y.year === feeForm.year) || courseObj?.feeStructureTemplate?.find((y: any) => y.year === feeForm.year);
                const templateComps = templateYear?.components || [];

                // Track components directly configured on this course in database with added prices
                const courseConfiguredComps = templateComps.map((tc: any) => {
                  const code = (tc.category || "").toLowerCase().replace(/[^a-z0-9]/g, '_');
                  const ledgerComp = (selectedYrObj?.components || []).find((sc: any) => 
                    (sc.category || "").toLowerCase().replace(/[^a-z0-9]/g, '_') === code ||
                    sc.category?.toLowerCase() === tc.category?.toLowerCase()
                  );
                  const tot = ledgerComp ? Number(ledgerComp.amount) || 0 : Number(tc.amount) || 0;
                  const pd = ledgerComp ? Number(ledgerComp.paid) || 0 : 0;
                  const due = Math.max(0, tot - pd);
                  return {
                    name: tc.category,
                    code,
                    rate: Number(tc.amount) || 0,
                    total: tot,
                    paid: pd,
                    due,
                    frequency: tc.frequency || "Annual"
                  };
                });

                // Build rich categories map incorporating create course categories, DB categories, course template, and student ledger
                const catMap = new Map<string, { name: string; code: string; defaultAmount: number; type: string; due?: number }>();

                // 1. Base categories from course creation system
                COURSE_CREATION_CATEGORIES.forEach(c => {
                  catMap.set(c.code.toLowerCase(), {
                    name: c.name,
                    code: c.code,
                    defaultAmount: c.defaultAmount,
                    type: c.type
                  });
                });

                // 2. Database fee categories if registered
                categories.forEach(c => {
                  const code = (c.code || c.name || "").toLowerCase().replace(/[^a-z0-9]/g, '_');
                  const prev = catMap.get(code);
                  catMap.set(code, {
                    name: c.name || prev?.name || code,
                    code: code,
                    defaultAmount: Number(c.defaultAmount || c.default_amount) || prev?.defaultAmount || 0,
                    type: c.type || prev?.type || "Other"
                  });
                });

                // 3. Course template components for this year (applies exact course-defined pricing)
                templateComps.forEach((tc: any) => {
                  const code = (tc.category || "").toLowerCase().replace(/[^a-z0-9]/g, '_');
                  const prev = catMap.get(code);
                  catMap.set(code, {
                    name: tc.category || prev?.name || code,
                    code: code,
                    defaultAmount: Number(tc.amount) || prev?.defaultAmount || 0,
                    type: prev?.type || "Academic"
                  });
                });

                // 4. Student ledger components for selected year (attaches outstanding component balance)
                (selectedYrObj?.components || []).forEach((sc: any) => {
                  const code = (sc.category || "").toLowerCase().replace(/[^a-z0-9]/g, '_');
                  const tot = Number(sc.amount) || 0;
                  const pd = Number(sc.paid) || 0;
                  const compDue = Math.max(0, tot - pd);
                  const existing = catMap.get(code);
                  if (existing) {
                    existing.due = compDue;
                    if (compDue > 0 && (!existing.defaultAmount || existing.defaultAmount === 0)) {
                      existing.defaultAmount = compDue;
                    }
                  } else {
                    catMap.set(code, {
                      name: sc.category,
                      code,
                      defaultAmount: tot,
                      due: compDue,
                      type: "Academic"
                    });
                  }
                });

                const allAvailableCategories = Array.from(catMap.values());
                const currentSelectedCat = allAvailableCategories.find(c => 
                  c.code === feeForm.category || 
                  c.name.toLowerCase() === (feeForm.categoryName || "").toLowerCase()
                );

                return (
                  <>
                    {/* Header with Student Identity & Quick Summary */}
                    <div className="px-8 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/80">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 bg-emerald-600 text-white rounded-2xl flex items-center justify-center font-black shadow-md shadow-emerald-600/20">
                          <Receipt className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-black text-slate-900 text-lg tracking-tight">Collect Student Fee & Payment</h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Official Counter
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span className="text-slate-800 font-extrabold">{fullName}</span>
                            <span>•</span>
                            <span className="text-indigo-600 font-bold">{courseName}</span>
                            {branchName && (
                              <>
                                <span>•</span>
                                <span className="text-slate-500">{branchName}</span>
                              </>
                            )}
                            <span>•</span>
                            <span className="text-slate-400 font-mono">Roll: {rollNo}</span>
                          </p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setIsAddFeeModalOpen(false)}
                        className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center border border-slate-200 transition-colors cursor-pointer shadow-xs"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* All Student Stats Summary Deck */}
                    <div className="px-8 py-3.5 bg-gradient-to-r from-slate-50 via-indigo-50/30 to-slate-50 border-b border-slate-200/80">
                      {isLoadingFeeStructure && editFeeYears.length === 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-pulse">
                          {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-14 bg-slate-200/60 rounded-xl" />
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {/* Gross Total */}
                            <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                Gross Assessed Fee
                              </span>
                              <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-base font-black text-slate-800">{formatCurrency(grossTotal)}</span>
                                {totalDiscount > 0 && (
                                  <span className="text-[10px] font-bold text-emerald-700">(-{formatCurrency(totalDiscount)})</span>
                                )}
                              </div>
                            </div>

                            {/* Net Payable */}
                            <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                Net Total Fee
                              </span>
                              <span className="text-base font-black text-slate-900 mt-0.5 block">{formatCurrency(netTotal)}</span>
                            </div>

                            {/* Total Paid */}
                            <div className="bg-emerald-50/70 p-3 rounded-2xl border border-emerald-200/80 shadow-2xs">
                              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                                Total Paid Amount
                              </span>
                              <span className="text-base font-black text-emerald-700 mt-0.5 block">
                                {formatCurrency(paidTotal)}
                              </span>
                            </div>

                            {/* Total Due */}
                            <div className={`p-3 rounded-2xl border shadow-2xs ${dueTotal > 0 ? 'bg-amber-50/70 border-amber-200/80' : 'bg-emerald-50/70 border-emerald-200/80'}`}>
                              <div className="flex justify-between items-center">
                                <span className={`text-[10px] font-black uppercase tracking-wider ${dueTotal > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                                  Total Due / Balance
                                </span>
                                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${dueTotal > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                                  {dueTotal > 0 ? 'Pending' : 'Cleared ✓'}
                                </span>
                              </div>
                              <span className={`text-base font-black mt-0.5 block ${dueTotal > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                                {formatCurrency(dueTotal)}
                              </span>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="flex items-center gap-3 pt-0.5">
                            <div className="flex-1 h-2 bg-slate-200/80 rounded-full overflow-hidden flex">
                              <div 
                                style={{ width: `${Math.max(4, pct)}%` }} 
                                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-700" 
                              />
                            </div>
                            <span className="text-[11px] font-black text-emerald-700 whitespace-nowrap">
                              {pct}% Paid ({formatCurrency(paidTotal)} / {formatCurrency(netTotal)})
                            </span>
                          </div>

                          {/* Last Payment Slip Information Bar */}
                          {(() => {
                            const studentId = selectedStudentForFee?._id || selectedStudentForFee?.id;
                            const lastTxn = transactions.find(t => (t.studentId === studentId || t.student_id === studentId));
                            if (!lastTxn) return null;

                            const lastDateFormatted = lastTxn.paymentDate
                              ? new Date(lastTxn.paymentDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                              : "Recent";

                            return (
                              <div className="mt-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap justify-between items-center gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <Receipt className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                  <span className="font-bold text-slate-700">
                                    Last Receipt Slip:{" "}
                                    <strong className="font-mono text-slate-900">{lastTxn.receiptNumber || lastTxn.receiptId || lastTxn.transactionId || "N/A"}</strong>
                                  </span>
                                  <span className="text-slate-400">•</span>
                                  <span className="text-slate-500">
                                    Date: <strong className="text-slate-800">{lastDateFormatted}</strong>
                                  </span>
                                  <span className="text-slate-400">•</span>
                                  <span className="font-bold text-emerald-700 font-mono">
                                    Amount: ₹{Number(lastTxn.amount || 0).toLocaleString("en-IN")}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const matched = getCombinedReceipts().find((r: any) =>
                                      (r.id && (r.id === lastTxn.id || r.id === lastTxn._id)) ||
                                      (r.receiptNumber && (r.receiptNumber === lastTxn.receiptNumber || r.receiptNumber === lastTxn.receiptId)) ||
                                      (r.transactionId && (r.transactionId === lastTxn.transactionId))
                                    ) || {
                                      type: "student",
                                      receiptType: "Student Fee Receipt",
                                      receiptNumber: lastTxn.receiptNumber || lastTxn.receiptId || lastTxn.transactionId || `RCP-${Date.now()}`,
                                      transactionId: lastTxn.transactionId || lastTxn.id,
                                      date: lastTxn.paymentDate,
                                      name: `${selectedStudentForFee?.firstName || ""} ${selectedStudentForFee?.lastName || ""}`.trim() || lastTxn.studentName || "Student",
                                      idNumber: selectedStudentForFee?.enrollmentNumber || selectedStudentForFee?.admissionNumber || "N/A",
                                      admissionNumber: selectedStudentForFee?.admissionNumber || "N/A",
                                      enrollmentNumber: selectedStudentForFee?.enrollmentNumber || "N/A",
                                      program: selectedStudentForFee?.selectedProgram?.name || selectedStudentForFee?.courseName || "Course",
                                      academicYear: lastTxn.academicYear || `Year ${lastTxn.year || 1}`,
                                      semester: lastTxn.semester || 1,
                                      category: lastTxn.category,
                                      categoryName: lastTxn.categoryName,
                                      amount: Number(lastTxn.amount || 0),
                                      paymentMethod: lastTxn.paymentMethod || "Cash",
                                      notes: lastTxn.notes,
                                      breakdown: Array.isArray(lastTxn.breakup) && lastTxn.breakup.length > 0 ? lastTxn.breakup : undefined,
                                      addonItems: Array.isArray(lastTxn.breakup) ? lastTxn.breakup.filter((b: any) => b.isAddon).map((b: any) => ({ name: b.particulars || b.category, amount: Number(b.due ?? b.amount ?? 0) })) : undefined
                                    };
                                    setSelectedReceiptForModal(matched);
                                    setIsReceiptModalOpen(true);
                                  }}
                                  className="text-[10px] font-black px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <FileText className="w-3 h-3 text-indigo-600" /> View Last Slip
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* Quick Student Selector if opened globally without pre-selection */}
                    {!selectedStudentForFee && (
                      <div className="px-8 py-2.5 bg-slate-100/90 border-b border-slate-200 flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-600 whitespace-nowrap">Select Student:</span>
                        <PickerMenu
                          value=""
                          options={studentAccountOptions()}
                          placeholder="-- Choose Student Account --"
                          searchLabel="Search by name or roll number"
                          onChange={id => {
                            const found = students.find(s => (s._id || s.id) === id);
                            if (found) handleOpenAddFeeModal(found);
                          }}
                          className="bg-white border border-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        />
                      </div>
                    )}

                    {/* Modal Tab Switcher: [Record Payment] vs [Fee Structure & Ledger] */}
                    <div className="flex border-b border-slate-200 bg-slate-50/90 px-8 pt-2">
                      <button
                        type="button"
                        onClick={() => setCollectFeeModalTab("pay")}
                        className={`px-5 py-2.5 text-xs font-black transition-all flex items-center gap-2 border-b-2 cursor-pointer ${
                          collectFeeModalTab === "pay"
                            ? "border-emerald-600 text-emerald-800 bg-white rounded-t-xl shadow-2xs"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-emerald-600" />
                        Record Payment (Collect Fee)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCollectFeeModalTab("structure")}
                        className={`px-5 py-2.5 text-xs font-black transition-all flex items-center gap-2 border-b-2 cursor-pointer ${
                          collectFeeModalTab === "structure"
                            ? "border-indigo-600 text-indigo-800 bg-white rounded-t-xl shadow-2xs"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <Settings className="w-4 h-4 text-indigo-600" />
                        Fee Structure & Components
                      </button>
                    </div>

                    {/* TAB 1: RECORD PAYMENT (PAY FEE) */}
                    {collectFeeModalTab === "pay" ? (
                      <form onSubmit={handleSubmitAddFee} className="p-8 space-y-5 overflow-y-auto flex-1">
                        {/* Year & Category Selection */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                              Academic Year
                            </label>
                            <select
                              value={feeForm.year}
                              onChange={e => {
                                const yr = Number(e.target.value);
                                clearHeadSelection();
                                setFeeForm(prev => ({
                                  ...prev,
                                  year: yr,
                                  semester: (yr * 2) - 1
                                }));
                              }}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            >
                              {editFeeYears.length > 0 ? (
                                editFeeYears.map(y => {
                                  let yG = 0; let yP = 0;
                                  (y.components || []).forEach((c: any) => { yG += Number(c.amount) || 0; yP += Number(c.paid) || 0; });
                                  const yD = Math.max(0, yG - (Number(y.discount) || 0) - yP);
                                  return (
                                    <option key={y.year} value={y.year}>
                                      Year {y.year} {yD > 0 ? `(Pending Due: ₹${yD.toLocaleString('en-IN')})` : '(Cleared ✓)'}
                                    </option>
                                  );
                                })
                              ) : (
                                [1, 2, 3, 4, 5].map(y => (
                                  <option key={y} value={y}>Year {y}</option>
                                ))
                              )}
                            </select>
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1">
                                Fee Category (From Course Structure)
                              </label>
                              <div className="flex items-center gap-1.5">
                                {currentSelectedCat?.defaultAmount ? (
                                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                    Rate: ₹{currentSelectedCat.defaultAmount.toLocaleString('en-IN')}
                                  </span>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const catToEdit = categories.find((c: any) => 
                                      (feeForm.category && c.code === feeForm.category) || 
                                      (feeForm.categoryName && c.name?.toLowerCase() === feeForm.categoryName.toLowerCase())
                                    ) || {
                                      id: currentSelectedCat?.code ? `cat_${currentSelectedCat.code}` : undefined,
                                      name: currentSelectedCat?.name || feeForm.categoryName || "Fee Component",
                                      code: currentSelectedCat?.code || feeForm.category || "custom_fee",
                                      type: currentSelectedCat?.type || "Kit/Uniform",
                                      defaultAmount: currentSelectedCat?.defaultAmount || 0,
                                      frequency: "One-Time"
                                    };
                                    setEditingCategory(catToEdit);
                                    setCategoryForm({
                                      name: catToEdit.name || feeForm.categoryName || "",
                                      code: catToEdit.code || feeForm.category || "",
                                      type: catToEdit.type || "Kit/Uniform",
                                      defaultAmount: String(catToEdit.defaultAmount || ""),
                                      frequency: catToEdit.frequency || "One-Time",
                                      isMandatory: Boolean(catToEdit.isMandatory),
                                      description: catToEdit.description || ""
                                    });
                                    setIsCategoryModalOpen(true);
                                  }}
                                  title="Edit this fee category rate"
                                  className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                >
                                  <Edit3 className="w-3 h-3 text-amber-700" />
                                  Edit
                                </button>
                              </div>
                            </div>

                            {/* Searchable Fee Category Dropdown */}
                            <div ref={feeCatDropdownRef} className="relative">
                              <div
                                onClick={() => setIsFeeCatDropdownOpen(!isFeeCatDropdownOpen)}
                                className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs flex justify-between items-center cursor-pointer hover:border-emerald-500 transition-colors"
                              >
                                <span className="truncate">
                                  {currentSelectedCat ? (
                                    <>
                                      {currentSelectedCat.name}{" "}
                                      <span className="text-slate-500 font-semibold">
                                        — {currentSelectedCat.defaultAmount ? `₹${currentSelectedCat.defaultAmount.toLocaleString('en-IN')}` : 'Rate on file'}
                                        {currentSelectedCat.due && currentSelectedCat.due > 0 ? ` (Due: ₹${currentSelectedCat.due.toLocaleString('en-IN')})` : ''}
                                      </span>
                                    </>
                                  ) : (
                                    feeForm.categoryName || "Select Fee Category"
                                  )}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isFeeCatDropdownOpen ? "rotate-180" : ""}`} />
                              </div>

                              {isFeeCatDropdownOpen && (
                                <div className="absolute right-0 left-0 sm:left-auto sm:w-[calc(200%+1rem)] top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden">
                                  {/* Search Bar inside Dropdown */}
                                  <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                                    <input
                                      type="text"
                                      autoFocus
                                      placeholder="Search fee category (e.g. Tuition, Uniform, Tie)..."
                                      value={feeCategorySearch}
                                      onChange={e => setFeeCategorySearch(e.target.value)}
                                      className="w-full bg-transparent text-xs font-bold text-slate-800 !outline-none placeholder:text-slate-400"
                                      onClick={e => e.stopPropagation()}
                                    />
                                    {feeCategorySearch && (
                                      <button
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          setFeeCategorySearch("");
                                        }}
                                        className="p-1 text-slate-400 hover:text-slate-600"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>

                                  {/* Filtered Category Options */}
                                  <div className="p-1.5 sm:columns-2 gap-2 [&>div]:break-inside-avoid-column">
                                    {/* 1. Enrolled Course Breakdown */}
                                    {courseConfiguredComps.filter((cc: any) =>
                                      !feeCategorySearch || cc.name.toLowerCase().includes(feeCategorySearch.toLowerCase())
                                    ).length > 0 && (
                                      <div className="mb-2">
                                        <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-indigo-700 bg-indigo-50/70 rounded-md">
                                          ⭐ Enrolled Course Fee Breakdown ({courseName} - Year {feeForm.year})
                                        </div>
                                        {courseConfiguredComps
                                          .filter((cc: any) => !feeCategorySearch || cc.name.toLowerCase().includes(feeCategorySearch.toLowerCase()))
                                          .map((cc: any) => {
                                            const isSelected = feeForm.category === cc.code;
                                            return (
                                              <button
                                                key={`cat_opt_${cc.code}`}
                                                type="button"
                                                onClick={() => handlePickCategory({ code: cc.code, name: cc.name, defaultAmount: cc.rate })}
                                                className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-bold flex justify-between items-center transition-colors ${
                                                  isSelected ? "bg-indigo-600 text-white" : "hover:bg-indigo-50/70 text-slate-800"
                                                }`}
                                              >
                                                <span className="truncate">{cc.name}</span>
                                                <span className={`text-[10px] font-bold ${isSelected ? "text-indigo-100" : "text-indigo-600"}`}>
                                                  Added: ₹{cc.rate.toLocaleString('en-IN')} {cc.due > 0 ? `(Due: ₹${cc.due.toLocaleString('en-IN')})` : ''}
                                                </span>
                                              </button>
                                            );
                                          })}
                                      </div>
                                    )}

                                    {/* 2. Grouped General Categories */}
                                    {[
                                      { label: "Academic Program & Course Fees", type: "Academic" },
                                      { label: "Kit, Uniform & Course Material", type: "Kit/Uniform" },
                                      { label: "Facilities, Labs & Transport", type: "Facility/Lab" },
                                      { label: "Fines & Penalties", type: "Fine/Penalty" }
                                    ].map(grp => {
                                      const matched = allAvailableCategories.filter(c =>
                                        c.type === grp.type && (!feeCategorySearch || c.name.toLowerCase().includes(feeCategorySearch.toLowerCase()))
                                      );
                                      if (matched.length === 0) return null;
                                      return (
                                        <div key={grp.type} className="mb-1.5">
                                          <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                            {grp.label}
                                          </div>
                                          {matched.map(cat => {
                                            const isSelected = feeForm.category === cat.code;
                                            return (
                                              <button
                                                key={`cat_opt_${cat.code}`}
                                                type="button"
                                                onClick={() => handlePickCategory(cat)}
                                                className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold flex justify-between items-center transition-colors ${
                                                  isSelected ? "bg-emerald-600 text-white" : "hover:bg-slate-100 text-slate-800"
                                                }`}
                                              >
                                                <span className="truncate">{cat.name}</span>
                                                <span className={`text-[10px] font-bold ${isSelected ? "text-emerald-100" : "text-slate-500"}`}>
                                                  {cat.defaultAmount ? `₹${cat.defaultAmount.toLocaleString('en-IN')}` : ''}
                                                  {cat.due && cat.due > 0 ? ` (Due: ₹${cat.due.toLocaleString('en-IN')})` : ''}
                                                </span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      );
                                    })}

                                    {/* 3. Other remaining categories */}
                                    {allAvailableCategories.filter(c =>
                                      !['Academic', 'Kit/Uniform', 'Facility/Lab', 'Fine/Penalty'].includes(c.type) &&
                                      (!feeCategorySearch || c.name.toLowerCase().includes(feeCategorySearch.toLowerCase()))
                                    ).length > 0 && (
                                      <div className="mb-1.5">
                                        <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                          Other Categories
                                        </div>
                                        {allAvailableCategories
                                          .filter(c => !['Academic', 'Kit/Uniform', 'Facility/Lab', 'Fine/Penalty'].includes(c.type) && (!feeCategorySearch || c.name.toLowerCase().includes(feeCategorySearch.toLowerCase())))
                                          .map(cat => {
                                            const isSelected = feeForm.category === cat.code;
                                            return (
                                              <button
                                                key={`cat_opt_${cat.code}`}
                                                type="button"
                                                onClick={() => handlePickCategory(cat)}
                                                className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-bold flex justify-between items-center transition-colors ${
                                                  isSelected ? "bg-emerald-600 text-white" : "hover:bg-slate-100 text-slate-800"
                                                }`}
                                              >
                                                <span className="truncate">{cat.name}</span>
                                                <span className={`text-[10px] font-bold ${isSelected ? "text-emerald-100" : "text-slate-500"}`}>
                                                  {cat.defaultAmount ? `₹${cat.defaultAmount.toLocaleString('en-IN')}` : ''}
                                                </span>
                                              </button>
                                            );
                                          })}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Clean Year-Wise Student Fee Ledger Breakdown Table */}
                        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                          <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                              <Calendar className="w-4 h-4 text-indigo-600" />
                              Year {feeForm.year} Fee Breakdown & Dues Status
                            </span>
                            <div className="flex items-center gap-3 text-xs">
                              <span className="font-semibold text-slate-500">
                                Total Gross: <strong className="text-slate-800 font-mono">₹{currentYrGross.toLocaleString('en-IN')}</strong>
                              </span>
                              <span className="font-semibold text-emerald-700">
                                Paid: <strong className="font-mono font-bold">₹{currentYrPaid.toLocaleString('en-IN')}</strong>
                              </span>
                              <span className="font-semibold text-amber-800">
                                Year Due: <strong className="font-mono font-black">₹{currentYrDue.toLocaleString('en-IN')}</strong>
                              </span>
                            </div>
                          </div>

                          {/* Pay several heads on one receipt */}
                          <div className="px-5 py-2.5 border-b border-slate-200 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 mr-auto">
                              Tick the heads to pay together on one receipt.
                            </span>
                            {(() => {
                              const pair = ["admission", "tuition"].map(k => feePreview.rows.find(r => r.key === k && r.due > 0));
                              return pair[0] && pair[1] ? (
                                <button type="button" onClick={() => payHeads(pair)} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer">
                                  Pay Admission + Tuition
                                </button>
                              ) : null;
                            })()}
                            {feePreview.rows.filter(r => r.due > 0).length > 1 && (
                              <button type="button" onClick={() => payHeads(feePreview.rows.filter(r => r.due > 0))} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 cursor-pointer">
                                Select all dues
                              </button>
                            )}
                            {payingByHead && (
                              <button type="button" onClick={clearHeadSelection} className="text-xs font-bold px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer">
                                Clear
                              </button>
                            )}
                            <select
                              aria-label="Add a fee head"
                              value=""
                              onChange={e => {
                                const cat = allAvailableCategories.find(c => c.code === e.target.value);
                                if (cat) handlePickCategory(cat);
                              }}
                              className="text-xs font-bold px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 cursor-pointer"
                            >
                              <option value="">+ Add fee head</option>
                              {allAvailableCategories
                                .filter((c, i, all) =>
                                  !feePreview.rows.some(r => r.key === feeHeadKey(c.name)) &&
                                  all.findIndex(x => feeHeadKey(x.name) === feeHeadKey(c.name)) === i
                                )
                                .map(c => (
                                  <option key={c.code} value={c.code}>
                                    {c.name}{c.defaultAmount ? ` (₹${c.defaultAmount.toLocaleString('en-IN')})` : ''}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-100/80 text-slate-600 font-black text-[11px] uppercase tracking-wider border-b border-slate-200">
                                <tr>
                                  <th className="py-3 pl-4 w-8"><span className="sr-only">Pay this head</span></th>
                                  <th className="py-3 px-4">Fee Component</th>
                                  <th className="py-3 px-3 text-right">Standard / Fixed</th>
                                  <th className="py-3 px-3 text-right">Paid So Far</th>
                                  <th className="py-3 px-3 text-right">Current Balance Due</th>
                                  <th className="py-3 px-3 text-right">Pay Now</th>
                                  <th className="py-3 px-4 text-right">Pending After Pay</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 font-medium">
                                {feePreview.rows.length === 0 ? (
                                  <tr>
                                    <td colSpan={7} className="py-6 text-center text-slate-400 text-xs italic">
                                      No components configured for Year {feeForm.year}
                                    </td>
                                  </tr>
                                ) : feePreview.rows.map(row => {
                                  const pendingAfter = Math.max(0, row.due - row.paidNow);
                                  return (
                                    <tr key={row.key} className={`transition-colors ${row.ticked ? 'bg-emerald-50/60' : row.isAddon ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50/80'}`}>
                                      <td className="py-3 pl-4">
                                        <input
                                          type="checkbox"
                                          aria-label={`Pay ${row.name}`}
                                          checked={row.ticked}
                                          disabled={!row.ticked && row.due <= 0 && !row.isNew}
                                          onChange={() => toggleHead(row)}
                                          className="w-4 h-4 accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                                        />
                                      </td>
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                          <span className="text-slate-900 font-bold text-sm">{row.name}</span>
                                          {(row.isAddon || row.isNew) && (
                                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                                              {row.isAddon ? "Add-on" : "New head"}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-700 text-sm">
                                        ₹{row.amount.toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 text-sm">
                                        ₹{row.paid.toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono font-black text-sm text-slate-900">
                                        ₹{row.due.toLocaleString('en-IN')}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono font-bold text-sm text-emerald-700">
                                        {row.ticked ? (
                                          <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            aria-label={`Amount for ${row.name}`}
                                            value={headPays[row.key]}
                                            onChange={e => setHeadPays(prev => ({ ...prev, [row.key]: e.target.value }))}
                                            onWheel={e => (e.target as HTMLElement).blur()}
                                            className="w-24 px-2 py-1 bg-white border border-emerald-300 rounded-lg text-right outline-none focus:ring-2 focus:ring-emerald-500/20"
                                          />
                                        ) : (
                                          `₹${row.paidNow.toLocaleString('en-IN')}`
                                        )}
                                      </td>
                                      <td className="py-3 px-4 text-right font-mono">
                                        <span className={`font-black text-sm ${pendingAfter > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                          ₹{pendingAfter.toLocaleString('en-IN')}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Other Fees (Kit, Uniform, Tie, Books & Add-ons) Multi-Select Launcher */}
                        <div className="bg-gradient-to-r from-amber-50/70 via-slate-50 to-orange-50/70 p-3.5 rounded-2xl border border-amber-200/90 space-y-3">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                                <Layers className="w-3.5 h-3.5 text-amber-600" />
                                Other Fees & Student Add-ons (Kit, Uniform, Tie, Books)
                              </span>
                              <span className="text-[11px] text-slate-500 font-semibold block mt-0.5">
                                Select single or multiple add-on charges to include in this collection
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOtherFeesSearch("");
                                setIsOtherFeesModalOpen(true);
                              }}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {selectedAddonFees.length > 0
                                ? `Manage Other Fees (${selectedAddonFees.length} Selected)`
                                : "+ Select Other Fees / Add-ons"}
                            </button>
                          </div>

                          {/* Selected Addon Pills / Summary */}
                          {selectedAddonFees.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-100">
                              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                                Selected ({selectedAddonFees.length}):
                              </span>
                              {selectedAddonFees.map(item => (
                                <span
                                  key={item.code}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs"
                                >
                                  <span>{item.name}</span>
                                  <div className="flex items-center bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                                    <span className="text-[10px] text-amber-700 font-bold mr-0.5">₹</span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={item.amount}
                                      onChange={e => {
                                        const newAmt = Math.max(0, Number(e.target.value) || 0);
                                        setSelectedAddonFees(prev => prev.map(x => x.code === item.code ? { ...x, amount: newAmt } : x));
                                      }}
                                      className="w-14 bg-transparent font-mono font-black text-xs text-emerald-800 text-right outline-none"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedAddonFees(prev => prev.filter(x => x.code !== item.code))}
                                    className="p-0.5 hover:bg-amber-100 rounded-full text-slate-400 hover:text-rose-600 cursor-pointer ml-0.5"
                                    title={`Remove ${item.name}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                              <button
                                type="button"
                                onClick={() => setSelectedAddonFees([])}
                                className="text-[10px] font-bold text-rose-600 hover:text-rose-700 underline cursor-pointer ml-1"
                              >
                                Clear all
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] font-medium text-slate-400 italic">
                              No add-ons selected. Click &quot;+ Select Other Fees / Add-ons&quot; to choose uniform, tie, kit, bag, etc.
                            </div>
                          )}
                        </div>

                        {/* Year Due Summary & Real-Time Amount Deduction Calculation */}
                        {(() => {
                          const payingAmountNum = payingByHead ? feePreview.total : Math.max(0, Number(feeForm.amount) || 0);
                          const remainingYearDue = Math.max(0, currentYrDue - payingAmountNum);
                          const effectiveDueTotal = dueTotal + addonGrossAdd;
                          const remainingTotalDue = Math.max(0, effectiveDueTotal - payingAmountNum);

                          return (
                            <div className="bg-gradient-to-br from-slate-50 via-indigo-50/20 to-emerald-50/20 p-5 rounded-2xl border-2 border-indigo-100 space-y-4 shadow-xs">
                              {/* Dues Status Header */}
                              <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-indigo-100">
                                <div>
                                  <span className="text-[10px] font-black uppercase tracking-widest text-indigo-900 block">
                                    Year {feeForm.year} Fee Due Status
                                  </span>
                                  <div className="flex items-baseline gap-3 mt-1">
                                    <div>
                                      <span className="text-xs text-slate-500 font-bold block">Current Year Due</span>
                                      <span className="text-2xl font-black font-mono text-slate-900">
                                        ₹{currentYrDue.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    {effectiveDueTotal > 0 && effectiveDueTotal !== currentYrDue && (
                                      <div className="border-l border-slate-200 pl-3">
                                        <span className="text-[10px] text-slate-500 font-semibold block">Total All Years Due</span>
                                        <span className="text-base font-bold font-mono text-slate-700">
                                          ₹{effectiveDueTotal.toLocaleString('en-IN')}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                  {!payingByHead && currentYrDue > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setFeeForm(prev => ({ ...prev, amount: String(currentYrDue) }))}
                                      className="text-xs font-black px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-colors cursor-pointer"
                                    >
                                      Fill Year {feeForm.year} Due (₹{currentYrDue.toLocaleString('en-IN')})
                                    </button>
                                  )}
                                  {!payingByHead && effectiveDueTotal > 0 && effectiveDueTotal !== currentYrDue && (
                                    <button
                                      type="button"
                                      onClick={() => setFeeForm(prev => ({ ...prev, amount: String(effectiveDueTotal) }))}
                                      className="text-xs font-black px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
                                    >
                                      Fill Total Balance (₹{effectiveDueTotal.toLocaleString('en-IN')})
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Manual Payment Input with Real-time Deduction Display */}
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-700 flex justify-between items-center">
                                  <span>Enter Payment Amount to Collect (₹) <span className="text-rose-500">*</span></span>
                                  {payingAmountNum > 0 && (
                                    <span className="text-xs font-black text-emerald-700 flex items-center gap-1">
                                      Paying: ₹{payingAmountNum.toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </label>
                                <div className="relative">
                                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-400">₹</span>
                                  <input
                                    type="number"
                                    required
                                    min="1"
                                    placeholder="Enter amount to pay (e.g. 25000)"
                                    value={payingByHead ? (feePreview.total || "") : feeForm.amount}
                                    readOnly={payingByHead}
                                    onChange={e => setFeeForm(prev => ({ ...prev, amount: e.target.value }))}
                                    onWheel={(e) => (e.target as HTMLElement).blur()}
                                    className="w-full pl-11 pr-4 py-3 bg-white border-2 border-indigo-300 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/10 rounded-xl font-mono font-black text-slate-900 text-2xl outline-none shadow-xs transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                </div>

                                {payingByHead && (
                                  <p className="text-xs font-semibold text-slate-500">
                                    Total of the ticked heads. Change the amounts in the table above.
                                  </p>
                                )}
                                {feePreview.error && (
                                  <p role="alert" className="text-xs font-bold text-rose-600">{feePreview.error}</p>
                                )}

                                {/* Live Deduction Indicator */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                  <div className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                                    <div>
                                      <span className="text-[10px] uppercase font-black text-slate-400 block">Remaining Year {feeForm.year} Due</span>
                                      <span className={`text-lg font-black font-mono ${remainingYearDue === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                        ₹{remainingYearDue.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                      remainingYearDue === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'
                                    }`}>
                                      {remainingYearDue === 0 ? 'Year Cleared ✓' : `- ₹${Math.min(currentYrDue, payingAmountNum).toLocaleString('en-IN')} Deducted`}
                                    </span>
                                  </div>

                                  <div className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                                    <div>
                                      <span className="text-[10px] uppercase font-black text-slate-400 block">Remaining Total Student Due</span>
                                      <span className={`text-lg font-black font-mono ${remainingTotalDue === 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                                        ₹{remainingTotalDue.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                      remainingTotalDue === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-50 text-indigo-700'
                                    }`}>
                                      {remainingTotalDue === 0 ? 'All Dues Cleared' : `- ₹${payingAmountNum.toLocaleString('en-IN')} Total Paid`}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Mode & Date */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                              Payment Method
                            </label>
                            <select
                              value={feeForm.paymentMethod}
                              onChange={e => setFeeForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20"
                            >
                              <option value="Cash">Cash Counter</option>
                              <option value="Online">Online / UPI (PhonePe, GPay, Paytm)</option>
                              <option value="Bank Transfer">Bank Transfer / NEFT / RTGS</option>
                              <option value="Cheque">Cheque / Demand Draft</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                              Payment Date (DD/MM/YYYY or YYYY-MM-DD) <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. 18/11/2026 or 2026-11-18"
                              value={feeForm.paymentDate}
                              onChange={e => setFeeForm(prev => ({ ...prev, paymentDate: e.target.value }))}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                          </div>
                        </div>

                        {/* Receipt Number & Transaction Ref */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                              Receipt Number <span className="text-slate-400 font-normal lowercase">(optional manual)</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Auto-generated if left blank"
                              value={feeForm.receiptNumber}
                              onChange={e => setFeeForm(prev => ({ ...prev, receiptNumber: e.target.value }))}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 font-mono"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                              Cheque / Transaction Ref <span className="text-slate-400 font-normal lowercase">(optional)</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Leave blank or enter Cheque # / UPI Ref"
                              value={feeForm.transactionId}
                              onChange={e => setFeeForm(prev => ({ ...prev, transactionId: e.target.value }))}
                              className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 font-mono"
                            />
                          </div>
                        </div>

                        {/* Remarks / Notes */}
                        <div>
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 pl-1 block mb-1">
                            Remarks / Payment Notes
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Paid at college counter, partial installment"
                            value={feeForm.notes}
                            onChange={e => setFeeForm(prev => ({ ...prev, notes: e.target.value }))}
                            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl font-medium text-slate-700 text-xs outline-none focus:ring-2 focus:ring-emerald-500/20"
                          />
                        </div>

                        {/* Footer for Pay Tab */}
                        <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                          <button
                            type="button"
                            onClick={() => setIsAddFeeModalOpen(false)}
                            className="px-5 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-100 transition-all cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSubmittingFee}
                            className="px-6 py-3 bg-[#00875A] hover:bg-[#00704A] text-white font-black rounded-xl text-xs shadow-lg shadow-emerald-700/20 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                          >
                            {isSubmittingFee ? <Loader2 className="w-4 h-4 animate-spin" /> : <Receipt className="w-4 h-4" />}
                            Pay Fee & Print Official Receipt
                          </button>
                        </div>
                      </form>
                    ) : (
                      /* TAB 2: FEE STRUCTURE & LEDGER CONFIG */
                      <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Summary Action Bar for Structure Tab */}
                        <div className="px-8 py-3 bg-indigo-50/50 border-b border-indigo-100/50 flex justify-between items-center">
                          <span className="text-xs font-bold text-indigo-950">
                            Configure academic years, fee breakdown & scholarships for {fullName}
                          </span>
                          <div className="flex items-center gap-2">
                            <button 
                              type="button" 
                              onClick={handleMarkAllAsPaid}
                              disabled={isLoadingFeeStructure && editFeeYears.length === 0}
                              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-all flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" /> Mark All as Paid
                            </button>
                            <button 
                              type="button" 
                              onClick={handleResetAllPaid}
                              disabled={isLoadingFeeStructure && editFeeYears.length === 0}
                              className="px-3 py-1.5 bg-slate-200 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-300 transition-all cursor-pointer disabled:opacity-50"
                            >
                              Reset Paid
                            </button>
                          </div>
                        </div>

                        {/* Scrollable Years & Fee Items */}
                        <div className="p-8 space-y-6 overflow-y-auto flex-1">
                          {isLoadingFeeStructure && editFeeYears.length === 0 ? (
                            <CollectFeeModalSkeleton />
                          ) : (
                            <>
                              {editFeeYears.map((yr, yIdx) => {
                                let yrGross = 0;
                                let yrPaid = 0;
                                (yr.components || []).forEach((c: any) => {
                                  yrGross += Number(c.amount) || 0;
                                  yrPaid += Number(c.paid) || 0;
                                });
                                const yrDiscount = Number(yr.discount) || 0;
                                const yrNet = Math.max(0, yrGross - yrDiscount);
                                const yrDue = Math.max(0, yrNet - yrPaid);

                                return (
                                  <div key={yIdx} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                                    <div className="flex justify-between items-center border-b border-slate-200/80 pb-3">
                                      <div className="flex items-center gap-3">
                                        <span className="w-7 h-7 bg-indigo-600 text-white rounded-lg flex items-center justify-center font-black text-xs">
                                          {yr.year}
                                        </span>
                                        <span className="font-black text-slate-800 text-sm">Academic Year {yr.year}</span>
                                        <span className="text-xs font-semibold text-slate-400">
                                          (Gross: {formatCurrency(yrGross)}
                                          {yrDiscount > 0 ? ` | Disc: -${formatCurrency(yrDiscount)}` : ""}
                                          {` | Net: ${formatCurrency(yrNet)} | Paid: ${formatCurrency(yrPaid)} | Due: ${formatCurrency(yrDue)}`})
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <button 
                                          type="button" 
                                          onClick={() => handleQuickMarkYearPaid(yIdx)}
                                          className="text-[11px] font-bold text-emerald-700 bg-emerald-100/70 hover:bg-emerald-200 px-2.5 py-1 rounded-md transition-all flex items-center gap-1 cursor-pointer"
                                        >
                                          <Check className="w-3 h-3" /> Mark Year Paid
                                        </button>
                                        {editFeeYears.length > 1 && (
                                          <button 
                                            type="button" 
                                            onClick={() => handleRemoveAcademicYear(yIdx)}
                                            className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      {(yr.components || []).map((comp: any, cIdx: number) => (
                                        <div key={cIdx} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                                          <div className="flex justify-between items-center">
                                            <select
                                              value={comp.category || "Tuition Fee"}
                                              onChange={e => {
                                                const catName = e.target.value;
                                                const matched = COURSE_CREATION_CATEGORIES.find(c => c.name === catName);
                                                handleEditFeeChange(yIdx, cIdx, "category", catName);
                                                if (matched && Number(comp.amount || 0) === 0) {
                                                  handleEditFeeChange(yIdx, cIdx, "amount", String(matched.defaultAmount));
                                                }
                                              }}
                                              className="text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 outline-none w-[65%]"
                                            >
                                              {COURSE_CREATION_CATEGORIES.map(cc => (
                                                <option key={cc.code} value={cc.name}>{cc.name}</option>
                                              ))}
                                            </select>
                                            <div className="flex items-center gap-2">
                                              <button 
                                                type="button" 
                                                onClick={() => handleQuickMarkCategoryPaid(yIdx, cIdx)}
                                                className="text-[10px] font-bold text-indigo-600 hover:underline whitespace-nowrap cursor-pointer"
                                              >
                                                Paid = Total
                                              </button>
                                              <button 
                                                type="button" 
                                                onClick={() => handleRemoveFeeComponent(yIdx, cIdx)}
                                                className="text-slate-400 hover:text-rose-500 transition-colors p-1 cursor-pointer"
                                                title="Remove Component"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2">
                                            <div>
                                              <span className="text-[10px] font-bold text-slate-400 uppercase">Total (₹)</span>
                                              <input 
                                                type="number"
                                                value={comp.amount ?? 0}
                                                onChange={e => handleEditFeeChange(yIdx, cIdx, "amount", e.target.value)}
                                                className="w-full mt-0.5 bg-slate-50 border border-slate-200 p-2 rounded-lg font-bold text-slate-800 text-xs"
                                              />
                                            </div>
                                            <div>
                                              <span className="text-[10px] font-bold text-emerald-600 uppercase">Paid (₹)</span>
                                              <input 
                                                type="number"
                                                value={comp.paid ?? 0}
                                                onChange={e => handleEditFeeChange(yIdx, cIdx, "paid", e.target.value)}
                                                className="w-full mt-0.5 bg-slate-50 border border-slate-200 p-2 rounded-lg font-bold text-emerald-700 text-xs"
                                              />
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>

                                    {/* Year Discount & Concession Configuration */}
                                    <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 space-y-2">
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                          <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shadow-sm">
                                            %
                                          </div>
                                          <div>
                                            <span className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                                              Discount / Concession / Scholarship (Year {yr.year})
                                            </span>
                                            <p className="text-[10px] font-semibold text-emerald-700">Direct deduction from this year&apos;s total payable amount</p>
                                          </div>
                                        </div>
                                        {yrDiscount > 0 && (
                                          <span className="text-[10px] font-black text-emerald-800 bg-emerald-200/70 px-2.5 py-0.5 rounded-full">
                                            -{formatCurrency(yrDiscount)} Applied
                                          </span>
                                        )}
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                        <div>
                                          <label className="text-[10px] font-black uppercase text-emerald-800 block mb-1">
                                            Discount Amount (₹)
                                          </label>
                                          <input 
                                            type="number"
                                            min="0"
                                            value={yr.discount ?? 0}
                                            onChange={e => handleEditYearDiscount(yIdx, "discount", e.target.value)}
                                            placeholder="e.g. 15000"
                                            className="w-full bg-white border border-emerald-300 p-2.5 rounded-xl font-black text-emerald-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/30"
                                          />
                                        </div>
                                        <div>
                                          <label className="text-[10px] font-black uppercase text-emerald-800 block mb-1">
                                            Reason / Scheme / Scholarship Note
                                          </label>
                                          <input 
                                            type="text"
                                            value={yr.discountReason ?? ""}
                                            onChange={e => handleEditYearDiscount(yIdx, "discountReason", e.target.value)}
                                            placeholder="e.g. Merit Scholarship / Early Bird / Concession"
                                            className="w-full bg-white border border-emerald-300 p-2.5 rounded-xl font-bold text-slate-800 text-xs outline-none focus:ring-2 focus:ring-emerald-500/30"
                                          />
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <button 
                                      type="button" 
                                      onClick={() => handleAddFeeComponent(yIdx)}
                                      className="w-full mt-2 py-2 border border-dashed border-slate-300 hover:border-indigo-400 text-slate-500 hover:text-indigo-600 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 hover:bg-indigo-50/50 cursor-pointer"
                                    >
                                      <Plus className="w-4 h-4" /> Add Fee Component (From Course Categories)
                                    </button>
                                  </div>
                                );
                              })}

                              <button 
                                type="button" 
                                onClick={handleAddAcademicYear}
                                className="w-full py-3 border-2 border-dashed border-indigo-200 hover:border-indigo-400 text-indigo-600 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 hover:bg-indigo-50/50 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" /> Add Another Academic Year
                              </button>
                            </>
                          )}
                        </div>

                        {/* Footer for Structure Tab */}
                        <div className="px-8 py-4 border-t border-slate-100 flex justify-between items-center bg-slate-50">
                          <button 
                            type="button" 
                            onClick={() => setIsAddFeeModalOpen(false)}
                            className="px-5 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-100 transition-all cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button 
                            type="button" 
                            disabled={isSavingFeeEdit}
                            onClick={handleSaveStudentFeeStructure}
                            className="px-6 py-2.5 bg-indigo-600 text-white font-black rounded-xl text-xs hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                          >
                            {isSavingFeeEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            Save Fee Structure & Updates
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        )}
      </>

      {/* ========================================================================= */}
      {/* MODAL: OTHER FEES & STUDENT ADD-ONS MULTI-SELECT POPUP                    */}
      {/* ========================================================================= */}
      <>
        {isOtherFeesModalOpen && (
          <div className="fixed inset-0 z-60 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div
              className="maya-enter bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 backdrop-blur-xs rounded-xl text-white">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-base tracking-tight">Select Other Fees & Student Add-ons</h3>
                    <p className="text-xs text-amber-100 font-medium">
                      Choose items to include (Uniform, Blazer, Bag, Books, Tie, etc.)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOtherFeesModalOpen(false)}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2 shrink-0">
                <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
                <input
                  type="text"
                  placeholder="Search fee item (e.g. Uniform, Tie, Blazer, Bag, Bus)..."
                  value={otherFeesSearch}
                  onChange={e => setOtherFeesSearch(e.target.value)}
                  className="w-full bg-transparent text-xs font-bold text-slate-800 !outline-none placeholder:text-slate-400"
                />
                {otherFeesSearch && (
                  <button
                    type="button"
                    onClick={() => setOtherFeesSearch("")}
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Selection Items Grid */}
              <div className="p-6 overflow-y-auto flex-1 space-y-4">
                {(() => {
                  // Build other categories pool
                  const pool = [
                    ...COURSE_CREATION_CATEGORIES.filter(c => ['Kit/Uniform', 'Facility/Lab', 'Fine/Penalty'].includes(c.type) || ['tie', 'uniform', 'blazer', 'bag', 'book', 'transport'].some(k => c.code.includes(k) || c.name.toLowerCase().includes(k))),
                    ...categories.filter(c => !['Academic'].includes(c.type) && !COURSE_CREATION_CATEGORIES.some(x => x.code === c.code))
                  ];

                  // Deduplicate by code
                  const uniqueMap = new Map<string, any>();
                  pool.forEach(item => {
                    const code = (item.code || item.name || '').toLowerCase().replace(/[^a-z0-9]/g, '_');
                    if (!uniqueMap.has(code)) {
                      uniqueMap.set(code, {
                        code,
                        name: item.name,
                        amount: Number(item.defaultAmount || item.default_amount || 0),
                        type: item.type || "Add-on"
                      });
                    }
                  });

                  const filteredItems = Array.from(uniqueMap.values()).filter(item =>
                    !otherFeesSearch || item.name.toLowerCase().includes(otherFeesSearch.toLowerCase())
                  );

                  if (filteredItems.length === 0) {
                    return (
                      <div className="py-12 text-center text-slate-400 text-xs italic">
                        No fee categories found matching &quot;{otherFeesSearch}&quot;.
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredItems.map(item => {
                        const selectedMatch = selectedAddonFees.find(x => x.code === item.code);
                        const isSelected = Boolean(selectedMatch);
                        const currentAmount = selectedMatch ? Number(selectedMatch.amount) : Number(item.amount || 0);

                        return (
                          <div
                            key={item.code}
                            onClick={() => {
                              if (isSelected) {
                                setSelectedAddonFees(prev => prev.filter(x => x.code !== item.code));
                              } else {
                                setSelectedAddonFees(prev => [...prev, item]);
                              }
                            }}
                            className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                              isSelected
                                ? "bg-amber-50/80 border-amber-500 shadow-xs"
                                : "bg-white hover:bg-slate-50 border-slate-200"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                                isSelected ? "bg-amber-600 border-amber-600 text-white" : "border-slate-300 bg-white"
                              }`}>
                                {isSelected && <Check className="w-3.5 h-3.5" />}
                              </div>
                              <div className="min-w-0">
                                <span className="font-extrabold text-xs text-slate-900 block truncate">
                                  {item.name}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-400 uppercase">
                                  {item.type}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                              {/* Editable Price Input */}
                              <div className="flex items-center bg-slate-100 border border-slate-200 focus-within:border-amber-500 focus-within:bg-white rounded-lg px-2 py-0.5 transition-colors">
                                <span className="text-xs font-black text-slate-500 mr-1">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={currentAmount}
                                  onChange={e => {
                                    const newAmt = Math.max(0, Number(e.target.value) || 0);
                                    // Update in selectedAddonFees if selected, or select it automatically with custom amount
                                    setSelectedAddonFees(prev => {
                                      const exists = prev.some(x => x.code === item.code);
                                      if (exists) {
                                        return prev.map(x => x.code === item.code ? { ...x, amount: newAmt } : x);
                                      } else {
                                        return [...prev, { ...item, amount: newAmt }];
                                      }
                                    });
                                  }}
                                  className="w-18 bg-transparent text-right font-mono font-black text-xs text-slate-900 outline-none"
                                />
                              </div>

                              {/* Edit Global Category button */}
                              <button
                                type="button"
                                title="Edit master rate"
                                onClick={() => {
                                  const catToEdit = categories.find((c: any) =>
                                    c.code === item.code || (c.name && item.name && c.name.toLowerCase() === item.name.toLowerCase())
                                  ) || {
                                    name: item.name,
                                    code: item.code,
                                    type: item.type || "Kit/Uniform",
                                    defaultAmount: item.amount || 0,
                                    frequency: "One-Time"
                                  };
                                  setEditingCategory(catToEdit);
                                  setCategoryForm({
                                    name: catToEdit.name || item.name,
                                    code: catToEdit.code || item.code,
                                    type: catToEdit.type || "Kit/Uniform",
                                    defaultAmount: String(catToEdit.defaultAmount || item.amount || ""),
                                    frequency: catToEdit.frequency || "One-Time",
                                    isMandatory: Boolean(catToEdit.isMandatory),
                                    description: catToEdit.description || ""
                                  });
                                  setIsCategoryModalOpen(true);
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center shrink-0">
                <div>
                  <span className="text-xs font-black text-slate-800">
                    {selectedAddonFees.length} Item{selectedAddonFees.length === 1 ? '' : 's'} Selected
                  </span>
                  {selectedAddonFees.length > 0 && (
                    <span className="text-xs font-mono font-black text-amber-700 ml-2">
                      (Total Add-on: ₹{selectedAddonFees.reduce((sum, i) => sum + (Number(i.amount) || 0), 0).toLocaleString('en-IN')})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {selectedAddonFees.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedAddonFees([])}
                      className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      Deselect All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (payingByHead) {
                        const addons = feePreview.rows.filter(r => r.isAddon && !r.ticked && r.due > 0);
                        setHeadPays(prev => ({ ...prev, ...Object.fromEntries(addons.map(r => [r.key, String(r.due)])) }));
                      }
                      setIsOtherFeesModalOpen(false);
                    }}
                    className="px-5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-colors cursor-pointer"
                  >
                    Apply Selected ({selectedAddonFees.length})
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </>

      {/* ========================================================================= */}
      {/* MODAL 3: SEND OVERDUE REMINDER NOTICE                                     */}
      {/* ========================================================================= */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="maya-enter bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Send Due Reminder Notice</h3>
              <button onClick={() => setIsAlertModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmitAlert} className="space-y-3 text-xs font-semibold">
              {!alertTargetStudent && (
                <div>
                  <label className="block text-slate-500 font-bold mb-1">Select Student</label>
                  <PickerMenu
                    value={alertForm.studentId}
                    options={studentNameOptions()}
                    placeholder="-- Choose Student --"
                    searchLabel="Search students"
                    onChange={id => setAlertForm(prev => ({ ...prev, studentId: id }))}
                    required
                    className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                  />
                </div>
              )}
              <div>
                <label className="block text-slate-500 font-bold mb-1">Title</label>
                <input
                  type="text"
                  value={alertForm.title}
                  onChange={e => setAlertForm(prev => ({ ...prev, title: e.target.value }))}
                  required
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">Message Content</label>
                <textarea
                  value={alertForm.message}
                  onChange={e => setAlertForm(prev => ({ ...prev, message: e.target.value }))}
                  rows={3}
                  required
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsAlertModalOpen(false)} className="px-3.5 py-1.5 text-slate-500 font-bold rounded-xl cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmittingAlert} className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-xs cursor-pointer">
                  {isSubmittingAlert ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Send Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ADD/EDIT CATEGORY MODAL                                          */}
      {/* ========================================================================= */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="maya-enter bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">{editingCategory ? "Edit Fee Item" : "New Fee Item"}</h3>
              <button onClick={() => setIsCategoryModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmitCategory} className="space-y-3 text-xs font-semibold">
              <div>
                <label className="block text-slate-500 font-bold mb-1">Item Name (e.g. Uniform, Blazer, Books)</label>
                <input type="text" value={categoryForm.name} onChange={e => setCategoryForm(prev => ({ ...prev, name: e.target.value }))} required className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900" />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">Standard Rate (INR)</label>
                <input type="number" value={categoryForm.defaultAmount} onChange={e => setCategoryForm(prev => ({ ...prev, defaultAmount: e.target.value }))} placeholder="e.g. 2500" className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsCategoryModalOpen(false)} className="px-3.5 py-1.5 text-slate-500 font-bold rounded-xl cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmittingCategory} className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs cursor-pointer">
                  {isSubmittingCategory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Rate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: STAFF PAYOUT MODAL                                               */}
      {/* ========================================================================= */}
      {isPayoutModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="maya-enter bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Staff Payout Voucher</h3>
              <button onClick={() => setIsPayoutModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreatePayout} className="space-y-3 text-xs font-semibold">
              <div>
                <label className="block text-slate-500 font-bold mb-1">Staff Member</label>
                <PickerMenu
                  value={payoutForm.payeeId}
                  options={staffOptions()}
                  placeholder="-- Choose Staff Member --"
                  searchLabel="Search staff"
                  onChange={id => {
                    const staff = staffList.find(s => (s._id || s.id) === id);
                    setPayoutForm(prev => ({ ...prev, payeeId: id, designation: staff?.role || "Staff" }));
                  }}
                  required
                  className="p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">Amount (INR)</label>
                <input type="number" value={payoutForm.amount} onChange={e => setPayoutForm(prev => ({ ...prev, amount: e.target.value }))} required className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsPayoutModalOpen(false)} className="px-3.5 py-1.5 text-slate-500 font-bold rounded-xl cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmittingPayout} className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer">
                  {isSubmittingPayout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Voucher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: COURSE FEE EDIT MODAL                                            */}
      {/* ========================================================================= */}
      {isCourseFeeModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="maya-enter bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Course Tuition Fee</h3>
              <button onClick={() => setIsCourseFeeModalOpen(false)} className="p-1 text-slate-400 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={async e => {
              e.preventDefault();
              setIsSavingCourseFee(true);
              try {
                const res = await fetch(`/api/courses/${editingCourse._id || editingCourse.id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ tuitionFee: Number(courseFeeForm.tuitionFee) || 0, applyToStudents: true })
                });
                if (res.ok) {
                  showToast("Course fee updated!");
                  setIsCourseFeeModalOpen(false);
                  fetchData();
                }
              } finally {
                setIsSavingCourseFee(false);
              }
            }} className="space-y-3 text-xs font-semibold">
              <div>
                <label className="block text-slate-500 font-bold mb-1">Total Course Fee (INR)</label>
                <input type="number" value={courseFeeForm.tuitionFee} onChange={e => setCourseFeeForm(prev => ({ ...prev, tuitionFee: e.target.value }))} required className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsCourseFeeModalOpen(false)} className="px-3.5 py-1.5 text-slate-500 font-bold rounded-xl cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSavingCourseFee} className="px-4 py-1.5 bg-blue-600 text-white font-bold rounded-xl cursor-pointer">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
