"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLiveFetch } from "@/lib/liveData";
import Image from "next/image";
import Link from "next/link";
import { 
  Users, 
  GraduationCap, 
  CreditCard,
  BookOpen,
  CalendarDays,
  Megaphone,
  UserPlus,
  Settings,
  FileText,
  Bus,
  ArrowUpRight,
  RotateCw,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Wallet,
  ChevronRight,
  Clock,
  Sparkles,
  PieChart as PieChartIcon
} from "lucide-react";
const InflowChart = dynamic(() => import("./Charts").then(module => module.InflowChart), {
  ssr: false,
  loading: () => <div className="h-full rounded-xl bg-blue-50 motion-safe:animate-pulse" />
});
const BreakdownChart = dynamic(() => import("./Charts").then(module => module.BreakdownChart), { ssr: false });

export default function Dashboard() {
  const [liveFetch, live] = useLiveFetch();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [feeChartFilter, setFeeChartFilter] = useState<"Daily Inflow" | "Monthly Overview">("Daily Inflow");

  // Helper currency formatters
  const formatINR = (amt: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amt || 0);
  };

  const formatLakhs = (amt: number) => {
    if (!amt) return '₹0';
    if (amt >= 10000000) {
      return `₹${(amt / 10000000).toFixed(2)} Cr`;
    }
    return `₹${(amt / 100000).toFixed(2)} L`;
  };

  const [failed, setFailed] = useState(false);

  async function fetchDashboardData(forceRefresh = false) {
    setIsRefreshing(true);
    setFailed(false);
    try {
      const response = await liveFetch("/api/reports", forceRefresh);
      if (!response.ok) throw new Error("Report unavailable");
      const report = await response.json();
      setData(report);
      setLastUpdated(new Date(report.updatedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    try { localStorage.removeItem("admin_dashboard_cache_v2"); } catch {}
    void fetchDashboardData();
  }, [live]);

  if (failed && !data) {
    return <div role="alert" className="bg-white rounded-xl p-6">
      Campus data is unavailable. <button className="text-blue-700 underline" onClick={() => {
        setLoading(true);
        void fetchDashboardData(true);
      }}>Try again</button>
    </div>;
  }

  const today = new Date().toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric', 
    weekday: 'long' 
  });

  // If loading and no cache exists yet, render full Skeleton UI
  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  // Extract data with safe fallbacks
  const kpis = data?.kpis || {};
  const feeData = data?.feeData || [];
  const studentsByCourseData = data?.studentsByCourseData || [];
  const importantNotices = data?.importantNotices || [];
  const recentTransactions = data?.recentTransactions || [];
  const dailyFees: {amount:number;count:number;name:string}[] = data?.feeTrendDaily || [];
  const peakDay = dailyFees.reduce<(typeof dailyFees)[number] | undefined>((peak, day) => !peak || day.amount > peak.amount ? day : peak, undefined);
  const dailyMean = dailyFees.length ? dailyFees.reduce((sum, day) => sum + day.amount, 0) / dailyFees.length : 0;
  const collectionRate = kpis.collectionRate || (kpis.totalGrossFee > 0 ? Math.round((kpis.totalRevenue / kpis.totalGrossFee) * 100) : 0);

  return (
    <div className="maya-overview max-w-[1600px] mx-auto space-y-5 pb-12">
      
      {/* Executive Header */}
      <header className="maya-page-heading">
        <Image className="maya-overview-photo" src="/building.png" alt="" fill sizes="(max-width: 700px) 1px, 540px" />
        <div><p className="maya-date">{today}</p><h1>Campus overview</h1></div>
        <div className="maya-heading-actions">
          {lastUpdated && <span>Updated {lastUpdated}</span>}
          <button onClick={()=>fetchDashboardData(true)} disabled={isRefreshing}><RotateCw size={15} className={isRefreshing ? "animate-spin" : ""}/>Refresh</button>
        </div>
      </header>
      {failed && <p role="alert">Refresh failed. Showing the last available report.</p>}
      <div className="maya-metrics">
        {[
          { name: "Students", value: kpis.totalStudents, icon: GraduationCap, path: "students" },
          { name: "Fees collected", value: formatLakhs(kpis.totalRevenue), icon: CreditCard, path: "finance" },
          { name: "Outstanding", value: formatLakhs(kpis.totalOutstanding), icon: Wallet, path: "finance" },
          { name: "Buses", value: kpis.totalBuses, icon: Bus, path: "transport", detail: (kpis.fleetCapacity ?? 0) + " seats" },
          { name: "Staff & faculty", value: kpis.totalStaff, icon: Users, path: "users" },
          { name: "Courses", value: kpis.totalCourses, icon: BookOpen, path: "academics" }
        ].map(({ name, value, icon: Icon, path, detail }) => (
          <Link key={name} href={`/dashboard/${path}`}>
            <div><Icon size={19} /><ArrowUpRight size={15} /></div>
            <p>{name}</p>
            <strong>{(value ?? 0).toLocaleString("en-IN")}</strong>
            {detail && <small>{detail}</small>}
          </Link>
        ))}
      </div>

      {/* Financial Health & Target Progress Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="w-4 h-4" />
              </span>
              <h3 className="text-base font-black text-slate-800 tracking-tight">Fee collection</h3>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Assessed <strong className="text-slate-700">{formatINR(kpis.totalGrossFee)}</strong> across {(kpis.totalStudents ?? 0).toLocaleString("en-IN")} student records.
            </p>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500" />
              <span className="text-xs font-bold text-slate-600">Collected: {formatINR(kpis.totalRevenue)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-400" />
              <span className="text-xs font-bold text-slate-600">Pending: {formatINR(kpis.totalOutstanding)}</span>
            </div>
            <Link
              href="/dashboard/finance"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Collect Fee</span>
            </Link>
          </div>
        </div>

        {/* Multi-segment progress bar */}
        <div className="mt-5 space-y-2">
          <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden flex p-0.5 border border-slate-200/60">
            <div 
              style={{ width: `${Math.max(4, collectionRate)}%` }} 
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-1000 shadow-sm"
              title={`Collected: ${collectionRate}%`}
            />
            <div 
              style={{ width: `${Math.max(0, 100 - collectionRate)}%` }} 
              className="h-full bg-slate-200/70 rounded-full ml-1"
              title={`Pending: ${100 - collectionRate}%`}
            />
          </div>
          <div className="flex justify-between items-center text-[11px] font-bold text-slate-400">
            <span className="text-emerald-600 font-extrabold">{collectionRate}% Realized</span>
            <span>{100 - collectionRate}% Outstanding Collection</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Charts & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column (2 spans) - Fee Collection & Cash Inflow Trends Chart */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-lg bg-emerald-50 text-emerald-600">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <h3 className="text-lg font-black text-slate-800 tracking-tight">
                    Collection trend
                  </h3>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  Completed fee payments
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(["Daily Inflow", "Monthly Overview"] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setFeeChartFilter(tab)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                      feeChartFilter === tab 
                        ? "bg-white text-emerald-700 shadow-sm" 
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="h-[270px] w-full">
              <InflowChart series={feeChartFilter === "Daily Inflow" ? dailyFees : data?.feeTrendMonthly || []} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-100">
            <div>
              <p className="text-slate-500 text-xs font-semibold mb-1">Total Fee Collected</p>
              <p className="text-2xl font-black text-slate-800 tracking-tight">{formatINR(kpis.totalRevenue || 0)}</p>
              <p className="text-[11px] text-emerald-600 font-bold">{dailyFees.reduce((sum, day) => sum + day.count, 0)} completed transactions</p>
            </div>
            <div className="border-l border-slate-100 pl-4">
              <p className="text-slate-500 text-xs font-semibold mb-1">Peak Single-Day</p>
              <p className="text-2xl font-black text-emerald-600 tracking-tight">{formatINR(peakDay?.amount || 0)}</p>
              <p className="text-[11px] text-slate-400 font-medium">{peakDay ? peakDay.name : "No receipts"}</p>
            </div>
            <div className="border-l border-slate-100 pl-4">
              <p className="text-slate-500 text-xs font-semibold mb-1">Average collection day</p>
              <p className="text-2xl font-black text-indigo-600 tracking-tight">{formatINR(dailyMean)}</p>
              <p className="text-[11px] text-slate-400 font-medium">Days with receipts</p>
            </div>
          </div>
        </div>

        {/* Right Column - Live Audit Stream & Notices */}
        <div className="space-y-6 flex flex-col justify-between">
          
          {/* Live Recent Transactions & Receipts */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <h3 className="text-base font-black text-slate-800 tracking-tight">Recent receipts</h3>
                </div>
                <Link href="/dashboard/finance" className="text-indigo-600 text-xs font-bold hover:underline flex items-center gap-0.5">
                  View All Ledgers <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {recentTransactions.length > 0 ? (
                  recentTransactions.slice(0, 5).map((txn: any) => (
                    <div 
                      key={txn.id || txn.txnId} 
                      className="p-3 rounded-2xl bg-slate-50/70 hover:bg-indigo-50/50 border border-slate-100 hover:border-indigo-100 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                          ₹
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {txn.studentName}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium">
                            <span className="text-indigo-600 font-semibold">{txn.courseName || 'General'}</span>
                            <span>•</span>
                            <span>{txn.paymentMethod || 'Cash'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-xs font-extrabold text-emerald-600">
                          +{formatINR(txn.amount)}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-400">
                          {txn.receiptNumber ? txn.receiptNumber.slice(0, 14) : 'Verified'}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 text-center py-8">No recent transactions recorded.</p>
                )}
              </div>
            </div>

            <Link
              href="/dashboard/finance"
              className="mt-4 block w-full py-2.5 text-center text-xs font-bold text-indigo-600 bg-indigo-50/60 hover:bg-indigo-100/80 rounded-xl transition-colors"
            >
              Open Full Finance Ledger →
            </Link>
          </div>

          {/* Important Notices Board */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-black text-slate-800 tracking-tight flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-orange-500" />
                Campus Notices
              </h3>
              <Link href="/dashboard/notices" className="text-indigo-600 text-xs font-bold hover:underline">
                View All
              </Link>
            </div>
            
            <div className="space-y-3">
              {data?.importantNotices === null ? (
                <p className="text-sm text-slate-500">Notices are awaiting PostgreSQL migration.</p>
              ) : importantNotices.length > 0 ? (
                importantNotices.slice(0, 3).map((notice: any) => (
                  <div key={notice._id || notice.id} className="p-3 rounded-xl bg-slate-50/60 border border-slate-100 flex items-start gap-3">
                    <span className="w-2 h-2 rounded-full bg-orange-400 mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-start gap-2">
                        <p className="text-xs font-bold text-slate-800 truncate">{notice.title}</p>
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">
                          {new Date(notice.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{notice.description}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-slate-50/60 border border-slate-100 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800">No recent notices</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">New notices will appear here.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* Visual Analytics Grid: Fee Breakdown & Course Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 1. Fee Collection Breakdown Donut */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7 flex flex-col md:flex-row items-center gap-6">
          <div className="w-full md:w-1/2">
            <h3 className="text-base font-black text-slate-800 mb-1">Fee Distribution by Head</h3>
            <p className="text-xs text-slate-400 font-medium mb-4">Realized collection across categories</p>
            
            <div className="h-[210px] w-full relative">
              <BreakdownChart series={feeData} kind="fees" />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-black text-slate-800">{formatLakhs(kpis.totalRevenue)}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Collected</span>
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/2 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-slate-100 md:pl-6">
            <div className="space-y-3.5">
              {feeData.map((item: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{backgroundColor: item.color}} />
                    <span className="text-xs font-bold text-slate-700">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-extrabold text-slate-800">₹{item.value}L</span>
                    <span className="text-[11px] font-bold text-slate-400 w-12 text-right">{item.percent}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Students by Course Distribution */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-7 flex flex-col md:flex-row items-center gap-6">
          <div className="w-full md:w-1/2">
            <h3 className="text-base font-black text-slate-800 mb-1">Enrollment by Program</h3>
            <p className="text-xs text-slate-400 font-medium mb-4">Most enrolled programs</p>
            
            <div className="h-[210px] w-full relative">
              <BreakdownChart series={studentsByCourseData} kind="students" />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-black text-slate-800">{(kpis.totalStudents ?? 0).toLocaleString()}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Students</span>
              </div>
            </div>
          </div>

          <div className="w-full md:w-1/2 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-slate-100 md:pl-6 max-h-[240px] overflow-y-auto pr-1">
            <div className="space-y-2.5">
              {studentsByCourseData.map((item: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{backgroundColor: item.color}} />
                    <span className="text-xs font-bold text-slate-700">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-extrabold text-slate-800">{item.value}</span>
                    <span className="text-[11px] font-bold text-slate-400 w-12 text-right">{item.percent}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* Quick Action Navigation Dock */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3 px-2">
          <p className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            Quick Administration Portals
          </p>
          <span className="text-[11px] font-bold text-slate-400">One-click management</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          
          <Link href="/dashboard/students" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-indigo-50/80 border border-slate-100 hover:border-indigo-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-indigo-600">Students</span>
            <span className="text-[10px] text-slate-400 font-medium">301 Profiles</span>
          </Link>

          <Link href="/dashboard/finance" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-emerald-50/80 border border-slate-100 hover:border-emerald-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <CreditCard className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-emerald-600">Collect Fee</span>
            <span className="text-[10px] text-slate-400 font-medium">Instant Receipts</span>
          </Link>

          <Link href="/dashboard/transport" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-amber-50/80 border border-slate-100 hover:border-amber-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <Bus className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-amber-600">Transport</span>
            <span className="text-[10px] text-slate-400 font-medium">4 Bus Routes</span>
          </Link>

          <Link href="/dashboard/academics" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-purple-50/80 border border-slate-100 hover:border-purple-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-purple-600">Academics</span>
            <span className="text-[10px] text-slate-400 font-medium">12 Courses</span>
          </Link>

          <Link href="/dashboard/users" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-blue-50/80 border border-slate-100 hover:border-blue-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600">Staff & Users</span>
            <span className="text-[10px] text-slate-400 font-medium">Directory</span>
          </Link>

          <Link href="/dashboard/reports" className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-rose-50/80 border border-slate-100 hover:border-rose-200 transition-all group flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform mb-2">
              <PieChartIcon className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-800 group-hover:text-rose-600">Reports</span>
            <span className="text-[10px] text-slate-400 font-medium">Export CSV/PDF</span>
          </Link>

        </div>
      </div>

    </div>
  );
}

/**
 * Premium Animated Skeleton UI Layout
 */
function DashboardSkeleton() {
  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-12 animate-pulse">
      
      {/* Header Skeleton */}
      <div className="bg-slate-900/90 p-7 rounded-3xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-40 bg-slate-800 rounded-full" />
          <div className="h-8 w-64 bg-slate-700 rounded-xl" />
          <div className="h-3.5 w-80 bg-slate-800 rounded-lg" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-10 w-28 bg-slate-800 rounded-xl" />
          <div className="h-10 w-44 bg-slate-800 rounded-xl" />
        </div>
      </div>

      {/* 6-Card KPI Deck Skeleton */}
      <div className="maya-metrics grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="bg-white rounded-2xl border border-slate-100 p-5 h-[155px] flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <div className="w-10 h-10 rounded-xl bg-slate-100" />
              <div className="w-12 h-4 rounded-full bg-slate-100" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3 w-16 bg-slate-100 rounded" />
              <div className="h-7 w-24 bg-slate-200 rounded-lg" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Financial Health Progress Skeleton */}
      <div className="bg-white rounded-3xl border border-slate-100 p-7 space-y-4">
        <div className="flex justify-between items-center">
          <div className="h-5 w-52 bg-slate-200 rounded-lg" />
          <div className="h-8 w-32 bg-slate-100 rounded-xl" />
        </div>
        <div className="h-3.5 w-full bg-slate-100 rounded-full" />
        <div className="flex justify-between">
          <div className="h-3 w-28 bg-slate-100 rounded" />
          <div className="h-3 w-28 bg-slate-100 rounded" />
        </div>
      </div>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-7 space-y-6">
          <div className="flex justify-between">
            <div className="h-6 w-48 bg-slate-200 rounded-lg" />
            <div className="h-8 w-32 bg-slate-100 rounded-xl" />
          </div>
          <div className="h-[270px] bg-slate-50 rounded-2xl" />
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div className="h-10 bg-slate-100 rounded-xl" />
            <div className="h-10 bg-slate-100 rounded-xl" />
            <div className="h-10 bg-slate-100 rounded-xl" />
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-3">
            <div className="h-5 w-36 bg-slate-200 rounded-lg" />
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-12 bg-slate-50 rounded-2xl" />
            ))}
          </div>
          <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-3">
            <div className="h-5 w-36 bg-slate-200 rounded-lg" />
            {[1, 2].map(i => (
              <div key={i} className="h-12 bg-slate-50 rounded-2xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Visual Analytics Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-7 space-y-4">
          <div className="h-5 w-40 bg-slate-200 rounded-lg" />
          <div className="h-44 bg-slate-50 rounded-2xl" />
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 p-7 space-y-4">
          <div className="h-5 w-40 bg-slate-200 rounded-lg" />
          <div className="h-44 bg-slate-50 rounded-2xl" />
        </div>
      </div>

    </div>
  );
}
