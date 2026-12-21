import Link from "next/link";
import { notFound } from "next/navigation";
import { currentAccount } from "@/lib/adminSession";
import { readQuery } from "@/lib/postgres";

export default async function ClassMember({params}:{params:Promise<{id:string}>}) {
  const actor=await currentAccount();
  if (!actor) notFound();
  const {id}=await params;
  const {rows:[row]}=await readQuery(`SELECT concat_ws(' ',s.first_name,s.last_name) AS name,s.student_id,
    c.name AS course,b.name AS branch,s.selected_semester,s.selected_section
    FROM students s JOIN courses c ON c.id=s.selected_program JOIN branches b ON b.id=s.selected_branch
    WHERE s.id=$1 AND EXISTS(SELECT 1 FROM timetables t WHERE t.course_id=c.id AND t.branch_id=b.id
    AND t.target_type='Class' AND (t.semester IS NULL OR t.semester=s.selected_semester)
    AND s.selected_section=coalesce(nullif(t.section,''),'Section A')
    AND t.schedule @> jsonb_build_array(jsonb_build_object('slots',jsonb_build_array(jsonb_build_object('facultyUserId',$2::text)))))`,[id,actor.id]);
  if (!row) notFound();
  return <article className="campus-message"><Link href="/staff/students">← My students</Link><h1>{row.name}</h1><p>{row.student_id}</p>
    <dl>{[["Course",row.course],["Branch",row.branch],["Semester",row.selected_semester],["Section",row.selected_section]].map(([label,value])=><div className="flex justify-between gap-3 border-t p-3" key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl></article>;
}
