import { NextResponse } from "next/server";
import { libraryRequest } from "@/lib/library";
import { query } from "@/lib/postgres";

const defaults = { maxBooksStudent:5,maxBooksFaculty:10,issueDurationDays:14,fineRatePerDay:5,
  maxFineLimit:500,allowRenewals:false,strictFine:true,autoReminders:true };
const keys = Object.keys(defaults) as (keyof typeof defaults)[];
const columns = keys.map(k=>k.replace(/[A-Z]/g,c=>"_"+c.toLowerCase()));
const fields = columns.map((col,i)=>`${col} AS "${keys[i]}"`).join(",");

export function GET() {
  return libraryRequest(async () => {
    const {rows:[settings]}=await query(`SELECT id AS "_id", ${fields},updated_at AS "updatedAt" FROM library_settings LIMIT 1`);
    return NextResponse.json(settings || defaults);
  });
}

export function POST(req: Request) {
  return libraryRequest(async () => {
    const body=await req.json();
    const changes=columns.filter((_,i)=>body[keys[i]]!==undefined);
    const assignments=[...changes.map(c=>`${c}=excluded.${c}`),"updated_at=now()"];
    const {rows:[settings]}=await query(`INSERT INTO library_settings(id,${columns.join(",")},updated_at)
      VALUES(gen_random_uuid()::text,${keys.map((_,i)=>'$'+(i+1)).join(",")},now())
      ON CONFLICT ((true)) DO UPDATE SET ${assignments.join(",")}
      RETURNING id AS "_id",${fields},updated_at AS "updatedAt"`,keys.map(k=>body[k] ?? defaults[k]));
    return NextResponse.json(settings);
  });
}
