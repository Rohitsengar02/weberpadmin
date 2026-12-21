import { currentAccount } from "@/lib/adminSession";
import { readQuery } from "@/lib/postgres";
import { readSnapshot } from "@/lib/redis";
import PortalFrame, { type Workspace } from "./PortalFrame";

export default async function PortalWorkspace({portal,children}:{portal:Workspace;children:React.ReactNode}) {
  const user=await currentAccount();
  const catalog=await readSnapshot("portals:tables",async()=>{
    const {rows}=await readQuery("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name=ANY($1::text[])",[["books","library_circulation","exams","notices","inquiries","leave_requests"]]);
    return rows.map(row=>String(row.table_name));
  },false,60).catch(()=>null);
  return <PortalFrame portal={portal} tables={catalog?.data ?? null} name={user?.name || ""} role={user?.role || ""}>{children}</PortalFrame>;
}
