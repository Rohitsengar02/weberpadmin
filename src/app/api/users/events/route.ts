import { accountManagementRole } from "@/lib/users";
import { subscribeToUserChanges } from "@/lib/userChanges";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const directUrl = process.env.POSTGRES_LISTEN_URL;
  if (!directUrl) return new Response(null, { status: 204 });
  if (!await accountManagementRole()) return new Response(null, { status: 403 });

  const encoder = new TextEncoder();
  let cleanup: () => void = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let unsubscribe: () => void = () => {};
      // Reconnect periodically to recheck access and recover missed invalidations.
      const timeout = setTimeout(close, 55000);
      function release() {
        if (closed) return;
        closed = true;
        clearTimeout(timeout);
        request.signal.removeEventListener("abort", close);
        unsubscribe();
      }
      function close() {
        if (closed) return;
        release();
        controller.close();
      }
      cleanup = release;
      if (request.signal.aborted) return close();
      request.signal.addEventListener("abort", close, { once: true });
      controller.enqueue(encoder.encode("retry: 3000\n\n"));
      unsubscribe = subscribeToUserChanges(directUrl, event => {
        if (event === "closed") return close();
        if (!closed) controller.enqueue(encoder.encode(`data: ${event}\n\n`));
      });
    },
    cancel() { cleanup(); }
  });
  return new Response(stream, { headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "private, no-store",
    "X-Accel-Buffering": "no"
  } });
}
