import PortalWorkspace from "@/components/PortalWorkspace";

export const metadata = { title: "Staff Portal | Maya ERP" };

export default function Layout({children}: {children: React.ReactNode}) {
  return <PortalWorkspace portal="staff">{children}</PortalWorkspace>;
}
