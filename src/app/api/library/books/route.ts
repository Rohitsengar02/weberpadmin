import { NextResponse } from "next/server";
import { bookColumns, bookFields, deleteBook, libraryRequest, updateBook } from "@/lib/library";
import { query } from "@/lib/postgres";
import { compressedJson } from "@/lib/compressedJson";

export function GET(req: Request) {
  return libraryRequest(async () => {
    const p = new URL(req.url).searchParams;
    const { rows } = await query(`SELECT ${bookFields} FROM books
      WHERE ($1::text IS NULL OR concat_ws(' ',title,author,isbn,shelf,publisher) ILIKE '%' || $1 || '%')
        AND ($2::text IS NULL OR $2='All' OR category=$2) AND (NOT $3::boolean OR available>0)
      ORDER BY created_at DESC,id`, [p.get("q"),p.get("category"),p.get("availableOnly")==="true"]);
    return compressedJson(req, rows);
  });
}

export function POST(req: Request) {
  return libraryRequest(async () => {
    const body = await req.json();
    body.total = Number(body.total ?? 1);
    body.available = Math.min(body.total,Number(body.available ?? body.total));
    const { rows: [book] } = await query(`INSERT INTO books(id,${bookColumns.join(",")},created_at,updated_at)
      VALUES(gen_random_uuid()::text,${bookColumns.map((_,i)=>'$'+(i+1)).join(",")},now(),now()) RETURNING ${bookFields}`,
      bookColumns.map(key=>body[key]));
    return NextResponse.json(book,{status:201});
  });
}

export function PUT(req: Request) {
  return libraryRequest(async () => {
    const body = await req.json();
    return updateBook(body._id,body);
  });
}

export function DELETE(req: Request) {
  return libraryRequest(async () => {
    const params = new URL(req.url).searchParams;
    if (params.get("all")==="true") {
      const {rowCount} = await query("DELETE FROM books");
      return NextResponse.json({message:"Books removed",count:rowCount});
    }
    return deleteBook(params.get("id"));
  });
}
