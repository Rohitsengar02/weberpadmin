"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { ChevronRight, Menu, LogOut, X } from "lucide-react";

const menus = {
  office: [["","Overview"],["admissions","Admissions"],["students","Students"],["staff","Staff directory"],["attendance","Attendance"],["finance","Fees and payouts"],["timetable","Timetable"],["lab","Laboratories"],["transport","Transport"],["exams","Exams"],["inquiries","Inquiries"],["notices","Notices"],["leaves","My leave"],["reports","Reports"],["settings","Account"]],
  staff: [["","Overview"],["students","My students"],["attendance","Attendance"],["timetable","Timetable"],["exams","Exams"],["notices","Notices"],["leave","My leave"],["profile","My profile"]],
  library: [["","Overview"],["directory","Student lookup"],["books","Book catalog"],["circulation","Issue and return"],["members","Borrowers"],["fines","Fines"]],
  lab: [["","Overview"],["manage","Laboratories"],["inventory","Inventory"],["circulation","Issue and return"],["mapping","Subject assignments"]]
};
export type Workspace = keyof typeof menus;
const requirements: Record<string,string[]> = {
  "/staff/exams":["exams"], "/staff/notices":["notices"], "/staff/leave":["leave_requests"],
  "/office/exams":["exams"], "/office/inquiries":["inquiries"], "/office/notices":["notices"], "/office/leaves":["leave_requests"],
  "/library":["books","library_circulation"], "/library/books":["books"], "/library/members":["library_circulation"],
  "/library/fines":["library_circulation"], "/library/circulation":["library_circulation","books"]
};

export default function PortalFrame({portal,name,role,tables,children}: {
  portal:Workspace; name:string; role:string; tables:string[]|null; children:React.ReactNode
}) {
  const path=usePathname();
  const dialog=useRef<HTMLDialogElement>(null);
  const [error,setError]=useState("");
  const links=menus[portal].filter(([slug])=>role.toLowerCase()!=="accountant" || ["","finance","reports","settings"].includes(slug));
  const current=links.find(([slug])=>slug && path.split("/")[2]===slug)?.[1] || "Overview";
  const label=portal.charAt(0).toUpperCase()+portal.slice(1);
  const needed=requirements[path] || (path.startsWith("/staff/exams/") ? ["exams"] : []);
  const unavailable=needed.length>0 && (!tables || needed.some(t=>!tables.includes(t)));
  async function logout() {
    try {
      const response=await fetch("/api/auth/logout",{method:"POST"});
      if (!response.ok) throw new Error();
      localStorage.removeItem("mayaerp_user");
      location.assign("/role-selection");
    } catch {setError("Sign out failed. Try again.");}
  }
  const navigation=<><div className="campus-brand"><img src="/logo.png" width="40" height="40" alt=""/><div><strong>Maya ERP</strong><small>{label} portal</small></div></div>
    <nav aria-label={label+" navigation"}>{links.map(([slug,title])=>{
      const href="/"+portal+(slug?"/"+slug:"");
      return <Link href={href} key={href} prefetch={false} aria-current={current===title?"page":undefined} onClick={()=>dialog.current?.close()}>{title}<ChevronRight size={14}/></Link>;
    })}</nav>
    <button onClick={logout}><LogOut size={16}/> Sign out</button>{error && <p role="alert">{error}</p>}</>;
  return <div className="campus-frame maya-shell"><aside>{navigation}</aside><dialog ref={dialog} aria-label="Portal navigation"><button aria-label="Close menu" onClick={()=>dialog.current?.close()}><X size={18}/></button>{navigation}</dialog>
    <section><header className="campus-toolbar"><button aria-label="Open menu" onClick={()=>dialog.current?.showModal()}><Menu size={20}/></button><strong>{label} <span>/</span> {current}</strong><small>{name}</small></header>
    <main className="campus-content">{unavailable?<div className="campus-message"><h1>{current}</h1><p>{tables?"This workspace is waiting for its PostgreSQL tables. Your administrator can complete the data setup.":"The database could not be reached. Refresh to try again."}</p>
    {portal==="library" && <Link href="/library/directory">Search enrolled students →</Link>}</div>:children}</main></section></div>;
}
