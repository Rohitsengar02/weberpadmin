import PortalWorkspace from "@/components/PortalWorkspace";

export const metadata = { title: "Lab Portal | Maya ERP" };

export default function Layout({children}: {children: React.ReactNode}) {
  return <PortalWorkspace portal="lab">{children}</PortalWorkspace>;
}
