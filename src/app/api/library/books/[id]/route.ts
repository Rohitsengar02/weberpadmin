import { libraryRequest, updateBook, deleteBook } from "@/lib/library";
type Context = { params: Promise<{id:string}> };
export function PATCH(req: Request, {params}: Context) {
  return libraryRequest(async () => updateBook((await params).id,await req.json()));
}
export function DELETE(req: Request, {params}: Context) {
  return libraryRequest(async () => deleteBook((await params).id));
}
