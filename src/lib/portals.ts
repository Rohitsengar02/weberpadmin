export type Portal = "dashboard" | "staff" | "library" | "lab" | "office";
const roles: Record<string, Portal> = {
  admin: "dashboard", "super admin": "dashboard", office: "office", accountant: "office",
  staff: "staff", faculty: "staff", hod: "staff", teacher: "staff", principal: "staff",
  library: "library", librarian: "library", lab: "lab", "lab assistant": "lab"
};

export function portalFor(role: unknown): Portal | undefined {
  const key = typeof role === "string" ? role.trim().toLowerCase() : "";
  return Object.hasOwn(roles, key) ? roles[key] : undefined;
}

// Route handlers still enforce record ownership and privileged account changes.
export function permitsApi(role: string, url: URL, method: string) {
  const portal = portalFor(role);
  const path = url.pathname.slice(4);
  const read = method === "GET" || method === "HEAD";
  if (!portal) return false;
  if (portal === "dashboard" || (path === "/auth/me" && read)) return true;
  const picker = read && path === "/students" && url.searchParams.get("view") === "picker";
  if (portal === "staff") {
    return path.startsWith("/staff/") || (read && ["/branches", "/courses", "/exams"].includes(path));
  }
  if (portal === "library") {
    return picker || (/^\/library\/(books|circulation|members|stats|issue|verify|return|pay-fine)(\/[^/]+)?$/.test(path)
      && (read || !url.searchParams.has("all")));
  }
  if (portal === "lab") {
    return picker || (read && ["/users/staff", "/branches", "/courses"].includes(path)) ||
      /^\/(labs|lab-inventory|lab-issues|subject-lab-mapping)(\/[^/]+)?$/.test(path);
  }
  if (read && ["/reports", "/branches", "/courses", "/users/staff", "/students"].includes(path)) return true;
  if (path === "/finance/payouts") return read || method === "POST";
  if (["/finance/stats", "/finance/transactions"].includes(path)) return read;
  if (role.trim().toLowerCase() === "accountant") return false;
  if (read && ["/faculty", "/subjects", "/labs/stats", "/lab-issues", "/timetable/list", "/transport/buses"].includes(path)) return true;
  if (path === "/staff/leave") return read || method === "POST";
  if (path === "/admin/notices") return read || method === "POST";
  if (/^\/transport\/bus\/[^/]+$/.test(path)) return method === "DELETE";
  return /^\/(applications|inquiries|users|students)(\/[^/]+)?$/.test(path) ||
    /^\/inquiries\/[^/]+\/status$/.test(path) ||
    ["/attendance", "/attendance/analytics", "/attendance/reset", "/attendance/restore", "/holidays", "/exams", "/timetable"].includes(path);
}
