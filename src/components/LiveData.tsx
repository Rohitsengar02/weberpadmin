"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { prefetchData, studentProfileUrls, watchWrites } from "@/lib/liveData";

if (typeof window !== "undefined") watchWrites();

// What each page asks for first, spelled exactly as the page requests it.
const pageData: Record<string, string[]> = {
  "/dashboard": ["/api/reports"],
  "/dashboard/finance": ["/api/finance/bundle"],
  "/dashboard/students": ["/api/students/directory"],
  "/dashboard/admissions": ["/api/applications", "/api/courses"],
  "/dashboard/academics": ["/api/branches", "/api/courses", "/api/students?view=enrollment", "/api/faculty"],
  "/dashboard/academics/timetable": ["/api/timetable/list", "/api/branches", "/api/courses", "/api/faculty"],
  "/dashboard/academics/attendance": ["/api/students?view=picker", "/api/branches", "/api/courses"],
  "/dashboard/users": ["/api/users"],
  "/dashboard/transport": ["/api/transport/buses"],
  "/dashboard/library": ["/api/library/stats", "/api/library/circulation?status=all", "/api/library/books"],
  "/dashboard/lab": ["/api/labs/stats", "/api/lab-issues", "/api/lab-inventory"],
  "/dashboard/lab/manage": ["/api/labs", "/api/users/staff"],
  "/dashboard/lab/inventory": ["/api/labs", "/api/lab-inventory"],
  "/dashboard/notices": ["/api/admin/notices", "/api/courses", "/api/branches"],
  "/dashboard/leaves": ["/api/admin/leaves"],
  "/dashboard/inquiries": ["/api/inquiries"],
  "/dashboard/reports": ["/api/reports"],
  "/office": ["/api/reports"],
  "/office/reports": ["/api/reports"],
  "/office/finance": ["/api/finance/stats", "/api/finance/transactions", "/api/finance/payouts", "/api/users/staff", "/api/branches", "/api/courses"],
  "/office/students": ["/api/students", "/api/branches", "/api/courses"],
  "/office/admissions": ["/api/applications", "/api/courses"],
  "/office/staff": ["/api/users"],
  "/office/transport": ["/api/transport/buses"],
  "/office/inquiries": ["/api/inquiries"],
  "/office/lab": ["/api/labs/stats", "/api/lab-issues"],
  "/office/timetable": ["/api/timetable/list", "/api/branches", "/api/courses", "/api/faculty"],
  "/library": ["/api/library/stats"],
  "/library/books": ["/api/library/books"],
  "/library/circulation": ["/api/students?view=picker", "/api/library/books", "/api/library/circulation"],
  "/library/members": ["/api/library/members"],
  "/library/fines": ["/api/library/circulation"],
  "/lab": ["/api/labs/stats", "/api/lab-issues"],
  "/lab/manage": ["/api/labs", "/api/users/staff"],
  "/lab/inventory": ["/api/lab-inventory", "/api/labs"],
  "/staff": ["/api/staff/dashboard"],
  "/staff/students": ["/api/staff/my-students"],
  "/staff/timetable": ["/api/staff/timetable"],
  "/staff/exams": ["/api/staff/exams"],
  "/staff/leave": ["/api/staff/leave"],
  "/staff/notices": ["/api/staff/notices", "/api/staff/my-students"]
};

// The pages people open most, fetched one at a time once a portal is idle.
const warm: Record<string, string[]> = {
  dashboard: ["/dashboard/finance", "/dashboard/students", "/dashboard/academics", "/dashboard/admissions", "/dashboard/transport", "/dashboard/users"],
  office: ["/office/finance", "/office/admissions", "/office/staff"],
  library: ["/library/books", "/library/fines"],
  lab: ["/lab/inventory"],
  staff: ["/staff/students", "/staff/timetable"]
};

export default function LiveData() {
  const portal = usePathname().split("/")[1];

  // Start loading when a link is pointed at, before it is clicked.
  useEffect(() => {
    // A mouse crossing a list should not load every student it passes.
    let dwell: ReturnType<typeof setTimeout> | undefined;
    const onIntent = (event: Event) => {
      clearTimeout(dwell);
      const target = event.target as Element | null;
      const student = target?.closest?.("[data-student]")?.getAttribute("data-student")
        ?? (target?.closest?.("a[href]") as HTMLAnchorElement | null)?.pathname.match(/^\/dashboard\/students\/([^/]+)$/)?.[1];
      if (student && student !== "create" && student !== "promote") {
        dwell = setTimeout(() => {
          for (const url of Object.values(studentProfileUrls(student))) void prefetchData(url);
        }, 120);
        return;
      }
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.origin !== location.origin || link.pathname === location.pathname) return;
      pageData[link.pathname]?.forEach(url => void prefetchData(url));
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("focusin", onIntent);
    return () => {
      clearTimeout(dwell);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("focusin", onIntent);
    };
  }, []);

  useEffect(() => {
    const pages = Object.hasOwn(warm, portal) ? warm[portal] : undefined;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!pages || connection?.saveData) return;
    let stopped = false;
    const timer = setTimeout(async () => {
      for (const url of new Set(pages.flatMap(page => pageData[page]))) {
        if (stopped) return;
        await prefetchData(url);
      }
    }, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [portal]);

  return null;
}
