import PortalWorkspace from "@/components/PortalWorkspace";

export const metadata = { title: "Office Portal | Maya ERP" };

export default function Layout({children}: {children: React.ReactNode}) {
  return <PortalWorkspace portal="office">{children}</PortalWorkspace>;
}
