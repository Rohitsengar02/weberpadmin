import { readQuery } from "@/lib/postgres";
import { currentAccount } from "@/lib/adminSession";
import { portalFor } from "@/lib/portals";
import { notFound } from "next/navigation";

export default async function StudentLookup({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const user=await currentAccount();
  if (!user || !["library","dashboard"].includes(portalFor(user.role) || "")) notFound();
  const term=String((await searchParams).q || "").trim().slice(0,120);
  const result=await readQuery(`SELECT student_id,admission_number,concat_ws(' ',first_name,last_name) AS name,
    course_name,selected_semester FROM students WHERE $1='' OR
    strpos(lower(concat_ws(' ',student_id,admission_number,first_name,last_name)),lower($1))>0
    ORDER BY first_name,last_name,id LIMIT 31`,[term]);
  return <section className="campus-message"><h1>Student lookup</h1><p>Find an enrolled student by name, student ID or admission number.</p>
    <form className="flex gap-2 flex-wrap"><input name="q" aria-label="Name or student ID" defaultValue={term} placeholder="Name or student ID" className="rounded-lg border p-2"/>
    <button className="rounded-lg bg-blue-700 text-white px-4">Search</button></form>
    <ul className="mt-5 divide-y divide-blue-100">{result.rows.slice(0,30).map((row,i)=><li key={i} className="py-3"><strong>{row.name}</strong><div>{[row.student_id || row.admission_number,row.course_name,row.selected_semester && "Semester "+row.selected_semester].filter(Boolean).join(" · ")}</div></li>)}</ul>
    {!result.rows.length && <p>No matching students.</p>}{result.rows.length>30 && <p>Showing the first 30 results. Refine your search to see other students.</p>}</section>;
}
