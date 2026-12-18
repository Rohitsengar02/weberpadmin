import { NextResponse } from "next/server";
import { currentAccount } from "./adminSession";
import { query } from "./postgres";
import { domainError } from "./domainError";

export async function libraryRequest(handler: () => Promise<Response>) {
  const account = await currentAccount();
  if (!account || !["admin","super admin","library","librarian","office"].includes(account.role?.toLowerCase())) {
    return NextResponse.json({message:"Access denied"}, {status:403});
  }
  try { return await handler(); } catch (error) {
    const code = (error as {code?:string}).code;
    if (code === "23503" || code === "23505") return NextResponse.json({message:"Conflicting or referenced record"}, {status:409});
    if (["23502","23514","22P02","22007"].includes(code || "")) return NextResponse.json({message:"Invalid library record"}, {status:400});
    return domainError(error);
  }
}

export const bookFields = `id AS "_id",title,author,isbn,category,total,available,shelf,publisher,
  price::float8 AS price,cover,remarks,description,created_at AS "createdAt",updated_at AS "updatedAt"`;
export const bookColumns = ["title","author","isbn","category","total","available","shelf","publisher","price","cover","remarks","description"];

export async function updateBook(id: string, data: Record<string,unknown>) {
  const keys = bookColumns.filter(key => data[key] !== undefined);
  if (!keys.length) return NextResponse.json({message:"No book fields supplied"}, {status:400});
  const assignments = keys.map((key,i) => `${key}=$${i+2}`);
  const { rows: [book] } = await query(
    `UPDATE books SET ${assignments.join(",")},updated_at=now() WHERE id=$1 RETURNING ${bookFields}`,
    [id,...keys.map(k=>data[k])]
  );
  return book ? NextResponse.json(book) : NextResponse.json({message:"Book not found"}, {status:404});
}

export async function deleteBook(id: string | null) {
  const { rows: [book] } = await query(`DELETE FROM books WHERE id=$1 RETURNING ${bookFields}`,[id]);
  return book ? NextResponse.json({message:"Book removed successfully",book}) : NextResponse.json({message:"Book not found"},{status:404});
}
