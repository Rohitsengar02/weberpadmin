import { Client } from "pg";
import { Client as NeonClient } from "@neondatabase/serverless";

type Listener = (event: "ready" | "changed" | "closed") => void;
const listeners = new Set<Listener>();
let connection: Client | undefined;
let ready = false;

function emit(event: Parameters<Listener>[0]) {
  for (const listener of [...listeners]) listener(event);
}

async function start(connectionString: string) {
  const Driver = process.env.POSTGRES_TRANSPORT === "neon-websocket" ? (NeonClient as unknown as typeof Client) : Client;
  const client = new Driver({ connectionString, connectionTimeoutMillis: 8000 });
  connection = client;
  function disconnected() {
    if (connection !== client) return;
    connection = undefined;
    ready = false;
    emit("closed");
  }
  client.on("error", disconnected);
  client.on("end", disconnected);
  client.on("notification", message => {
    if (connection === client && message.channel === "webadmin_users_changed") emit("changed");
  });
  try {
    await client.connect();
    await client.query("LISTEN webadmin_users_changed");
    if (connection !== client) return;
    ready = true;
    emit("ready");
  } catch {
    disconnected();
    await client.end().catch(() => {});
  }
}

export function subscribeToUserChanges(connectionString: string, listener: Listener) {
  listeners.add(listener);
  if (!connection) void start(connectionString);
  else if (ready) listener("ready");

  return () => {
    listeners.delete(listener);
    if (!listeners.size && connection) {
      const client = connection;
      connection = undefined;
      ready = false;
      void client.end().catch(() => {});
    }
  };
}
