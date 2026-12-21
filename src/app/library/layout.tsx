import PortalWorkspace from "@/components/PortalWorkspace";

export const metadata = { title: "Library Portal | Maya ERP" };

export default function Layout({children}: {children: React.ReactNode}) {
  return <PortalWorkspace portal="library">{children}</PortalWorkspace>;
}
