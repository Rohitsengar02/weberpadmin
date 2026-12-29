"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { preload } from "react-dom";
import { BookOpen, Bus, FileText, GraduationCap, IndianRupee, RotateCw, UserPlus, Users } from "lucide-react";
import { useLiveFetch } from "@/lib/liveData";
import CollectionChart, { type Bar } from "./CollectionChart";
import { compactINR, count, dayLabel, fullINR, indiaDay } from "./format";
import styles from "./dashboard.module.css";

type Report = {
  kpis: {
    totalStudents: number; totalStaff: number; totalCourses: number; totalBuses: number; fleetCapacity: number;
    totalRevenue: number; totalGrossFee: number; totalOutstanding: number; collectionRate: number;
  };
  feeTrendDaily: { date?: string; amount: number; count: number }[];
  feeData: { name: string; amount?: number; value: number }[];
  studentsByCourseData: { name: string; value: number }[];
  applicationStatusCounts: { name: string | null; value: number }[];
  recentApplications: { _id: string; firstName: string; lastName?: string; programName?: string; status?: string; createdAt: string }[];
  recentTransactions: { id: string; studentId?: string; studentName: string; courseName?: string; amount: number; paymentMethod?: string; paymentDate: string }[];
  importantNotices: { _id: string; title: string; description: string; createdAt: string }[] | null;
  updatedAt: string;
};
type Range = "days" | "months";

/** Every day of the last 30 and every month of the last 12, including those without receipts. */
function collections(daily: Report["feeTrendDaily"]) {
  const today = indiaDay(new Date());
  const byDay = new Map<string, { amount: number; count: number }>();
  const byMonth = new Map<string, { amount: number; count: number }>();
  for (const { date, amount, count: receipts } of daily) {
    if (!date) continue;
    byDay.set(date, { amount, count: receipts });
    const month = byMonth.get(date.slice(0, 7)) ?? { amount: 0, count: 0 };
    byMonth.set(date.slice(0, 7), { amount: month.amount + amount, count: month.count + receipts });
  }
  const none = { amount: 0, count: 0 };
  const [year, month, day] = today.split("-").map(Number);
  const days: Bar[] = Array.from({ length: 30 }, (_, index) => {
    const key = new Date(Date.UTC(year, month - 1, day - 29 + index)).toISOString().slice(0, 10);
    return { key, tick: dayLabel(key, { day: "numeric", month: "short" }),
      label: dayLabel(key, { weekday: "short", day: "numeric", month: "short", year: "numeric" }), ...(byDay.get(key) ?? none) };
  });
  const months: Bar[] = Array.from({ length: 12 }, (_, index) => {
    const first = new Date(Date.UTC(year, month - 12 + index, 1)).toISOString().slice(0, 10);
    return { key: first, tick: dayLabel(first, { month: "short" }),
      label: dayLabel(first, { month: "long", year: "numeric" }), ...(byMonth.get(first.slice(0, 7)) ?? none) };
  });
  return { days, months };
}

const Wait = ({ width = "5ch" }: { width?: string }) => <span className={`${styles.wait} animate-pulse`} style={{ width }} aria-hidden="true" />;

function Panel({ title, href, link, className, children }: {
  title: string; href?: string; link?: string; className?: string; children: ReactNode;
}) {
  return (
    <section className={`${styles.panel} ${className ?? ""}`}>
      <header><h2>{title}</h2>{href && <Link href={href}>{link}</Link>}</header>
      {children}
    </section>
  );
}

function Ranked({ rows, format, empty }: { rows: { name: string; value: number }[]; format: (value: number) => string; empty: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const highest = Math.max(...rows.map(row => row.value));
  if (!total) return <p className={styles.empty}>{empty}</p>;
  return (
    <ul className={styles.ranked}>
      {rows.map(row => (
        <li key={row.name}>
          <span>{row.name}</span>
          <strong>{format(row.value)}</strong>
          <small>{Math.round(row.value / total * 100)}%</small>
          <i><b style={{ width: `${row.value / highest * 100}%` }} /></i>
        </li>
      ))}
    </ul>
  );
}

const Rows = ({ of }: { of: number }) => (
  <div className={`${styles.rows} animate-pulse`} aria-hidden="true">{Array.from({ length: of }, (_, key) => <span key={key} />)}</div>
);

const statusTone = (status = "Pending") => ["Approved", "Accepted"].includes(status) ? "good" : status === "Rejected" ? "bad" : "open";
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function Dashboard() {
  // Lets the browser ask for the report while the page's scripts are still downloading.
  if (typeof window === "undefined") preload("/api/reports", { as: "fetch", crossOrigin: "anonymous" });

  const [liveFetch, live] = useLiveFetch();
  const [data, setData] = useState<Report | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [chosenRange, setRange] = useState<Range | null>(null);

  async function loadReport(refresh = false) {
    setRefreshing(refresh);
    setFailed(false);
    try {
      const response = await liveFetch("/api/reports", refresh);
      if (!response.ok) throw new Error("Report unavailable");
      setData(await response.json());
    } catch {
      setFailed(true);
    } finally {
      setRefreshing(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- load again only when newer data arrived
  useEffect(() => { void loadReport(); }, [live]);

  const { days, months } = useMemo(() => collections(data?.feeTrendDaily ?? []), [data]);
  const kpis = data?.kpis;
  const range = chosenRange ?? (days.some(day => day.amount) ? "days" : "months");
  const [lastMonth, thisMonth] = months.slice(-2);

  const programs = (data?.studentsByCourseData ?? []).map(({ name, value }) => ({ name, value }));
  const otherStudents = (kpis?.totalStudents ?? 0) - programs.reduce((sum, row) => sum + row.value, 0);
  if (otherStudents > 0) programs.push({ name: "All other programs", value: otherStudents });

  const allHeads = (data?.feeData ?? []).map(row => ({ name: row.name, value: row.amount ?? row.value * 1e5 }));
  const heads = allHeads.length > 7 ? allHeads.slice(0, 6) : allHeads;
  if (allHeads.length > 7) heads.push({ name: "All other heads", value: allHeads.slice(6).reduce((sum, row) => sum + row.value, 0) });

  const applications = data?.applicationStatusCounts ?? [];
  const totalApplications = applications.reduce((sum, row) => sum + row.value, 0);
  const waiting = applications.filter(row => !row.name || row.name === "Pending" || row.name === "Reviewed").reduce((sum, row) => sum + row.value, 0);

  if (failed && !data) {
    return (
      <div role="alert" className={styles.failure}>
        <h1>The dashboard could not load</h1>
        <p>The server did not send the campus figures. Your records are not affected.</p>
        <button type="button" onClick={() => void loadReport(true)}>Try again</button>
      </div>
    );
  }

  const stats = [
    { name: "Students", value: kpis?.totalStudents, icon: GraduationCap, path: "students" },
    { name: "Applications to review", value: waiting, icon: FileText, path: "admissions" },
    { name: "Staff and users", value: kpis?.totalStaff, icon: Users, path: "users" },
    { name: "Courses", value: kpis?.totalCourses, icon: BookOpen, path: "academics" },
    { name: "Buses", value: kpis?.totalBuses, icon: Bus, path: "transport", detail: kpis?.fleetCapacity ? `${count(kpis.fleetCapacity)} seats` : "" }
  ];

  return (
    <div className={styles.dashboard} aria-busy={!data} data-ready={data ? "" : undefined}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <div className={styles.heroTop}>
            <h1>Campus overview</h1>
            <p>{data ? dayLabel(indiaDay(new Date()), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : <Wait width="16ch" />}</p>
          </div>
          <div className={styles.position}>
            <p className={styles.collected}>
              <strong title={kpis && fullINR(kpis.totalRevenue)}>{kpis ? compactINR(kpis.totalRevenue) : <Wait />}</strong>
              <span>{kpis ? <>collected of {compactINR(kpis.totalGrossFee)} in fees</> : <Wait width="14ch" />}</span>
            </p>
            <div className={styles.meter} role="img" aria-label={kpis ? `${kpis.collectionRate}% of fees collected` : "Loading"}>
              <i style={{ width: `${kpis?.collectionRate ?? 0}%` }} />
            </div>
            <p className={styles.meterKey}>
              <span>{kpis ? `${kpis.collectionRate}% collected` : <Wait width="9ch" />}</span>
              <span>{kpis ? <><b title={fullINR(kpis.totalOutstanding)}>{compactINR(kpis.totalOutstanding)}</b> outstanding</> : <Wait width="12ch" />}</span>
            </p>
          </div>
          <div className={styles.actions}>
            <Link href="/dashboard/finance"><IndianRupee size={16} />Collect fee</Link>
            <Link href="/dashboard/students/create"><UserPlus size={16} />Add student</Link>
            <button type="button" onClick={() => void loadReport(true)} disabled={refreshing || !data}>
              <RotateCw size={16} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>
        <div className={styles.photo}>
          <Image src="/building.png" alt="Maya Group of Institution campus building" fill sizes="(max-width: 700px) 1px, 760px" />
        </div>
      </section>
      {failed && <p role="alert" className={styles.notice}>Refresh failed. These are the last figures received.</p>}

      <nav className={styles.stats} aria-label="Campus totals">
        {stats.map(({ name, value, icon: Icon, path, detail }) => (
          <Link key={name} href={`/dashboard/${path}`}>
            <Icon size={20} aria-hidden="true" />
            <span>{name}</span>
            <strong>{data ? count(value) : <Wait width="3ch" />}{data && detail && <small>{detail}</small>}</strong>
          </Link>
        ))}
      </nav>

      <div className={styles.main}>
        <section className={styles.panel}>
          <header>
            <h2>Fee receipts</h2>
            <div className={styles.toggle} role="group" aria-label="Period">
              {([["days", "30 days"], ["months", "12 months"]] as const).map(([key, label]) =>
                <button key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)}>{label}</button>)}
            </div>
          </header>
          <dl className={styles.periods}>
            {([["Today", days[29]], ["This month", thisMonth], ["Last month", lastMonth]] as const).map(([name, period]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd title={data ? fullINR(period.amount) : undefined}>{data ? compactINR(period.amount) : <Wait />}</dd>
                <dd>{data ? `${count(period.count)} ${period.count === 1 ? "receipt" : "receipts"}` : <Wait width="8ch" />}</dd>
              </div>
            ))}
          </dl>
          {data ? <CollectionChart key={range} bars={range === "days" ? days : months} tickEvery={range === "days" ? 7 : 1}
            caption={range === "days" ? "Fees received each day in the last 30 days" : "Fees received each month in the last 12 months"} />
            : <div className={`${styles.chartWait} animate-pulse`} aria-hidden="true" />}
        </section>

        <Panel title="Latest receipts" href="/dashboard/finance" link="Open finance">
          {!data ? <Rows of={6} /> : data.recentTransactions.length ? (
            <ul className={styles.list}>
              {data.recentTransactions.slice(0, 6).map(receipt => {
                const body = <>
                  <span>{receipt.studentName}</span>
                  <strong>{fullINR(receipt.amount)}</strong>
                  <small>{receipt.courseName || "No course"}</small>
                  <small>{[receipt.paymentMethod, shortDate(receipt.paymentDate)].filter(Boolean).join(", ")}</small>
                </>;
                return <li key={receipt.id}>{receipt.studentId ? <Link href={`/dashboard/students/${receipt.studentId}`}>{body}</Link> : <div>{body}</div>}</li>;
              })}
            </ul>
          ) : <p className={styles.empty}>No receipts yet. They appear here when a fee is collected.</p>}
        </Panel>
      </div>

      <div className={styles.lower}>
        <Panel title="Students by program" href="/dashboard/students" link="All students">
          {data ? <Ranked rows={programs} format={count} empty="No students yet." /> : <Rows of={6} />}
        </Panel>
        <Panel title="Receipts by fee head">
          {data ? <Ranked rows={heads} format={compactINR} empty="No completed receipts yet." /> : <Rows of={6} />}
        </Panel>
        <Panel title="Applications" href="/dashboard/admissions" link="All applications" className={styles.applications}>
          {!data ? <Rows of={5} /> : totalApplications ? <>
            <p className={styles.statuses}>
              {applications.map(row => <span key={row.name ?? "none"} data-tone={statusTone(row.name ?? undefined)}><b>{count(row.value)}</b> {row.name || "No status"}</span>)}
            </p>
            <ul className={styles.list}>
              {data.recentApplications.slice(0, 5).map(application => (
                <li key={application._id}><Link href={`/dashboard/admissions/${application._id}`}>
                  <span>{application.firstName} {application.lastName}</span>
                  <em data-tone={statusTone(application.status)}>{application.status || "Pending"}</em>
                  <small>{application.programName || "No program chosen"}</small>
                  <small>{shortDate(application.createdAt)}</small>
                </Link></li>
              ))}
            </ul>
          </> : <p className={styles.empty}>No applications yet.</p>}
        </Panel>
      </div>

      {/* null means this installation has no notices table yet. */}
      {data?.importantNotices && (
        <Panel title="Notices" href="/dashboard/notices" link="Notice board">
          {data.importantNotices.length ? (
            <ul className={styles.notices}>
              {data.importantNotices.slice(0, 3).map(notice => (
                <li key={notice._id}><strong>{notice.title}</strong><small>{shortDate(notice.createdAt)}</small><p>{notice.description}</p></li>
              ))}
            </ul>
          ) : <p className={styles.empty}>No notices posted.</p>}
        </Panel>
      )}
      {data && <p className={styles.updated}>Updated {new Date(data.updatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</p>}
    </div>
  );
}
