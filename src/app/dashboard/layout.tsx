"use client";

import AdminSidebar, { menuItems } from "@/components/AdminSidebar";
import Link from "next/link";
import { Bell, Menu, Search, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [userProfile, setUserProfile] = useState<{name: string, role: string, photo: string} | null>(null);

  const palette = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = () => { setMenuOpen(true); drawer.current?.showModal(); };
  const destinations = menuItems.flatMap(group => group.items);
  const current = destinations.filter(item => pathname === item.path || pathname.startsWith(item.path + "/"))
    .sort((a,b) => b.path.length - a.path.length)[0];
  const openSearch = () => { setSearch(""); palette.current?.showModal(); };
  useEffect(() => {
    document.title = "Admin Portal | Maya ERP";
  }, []);

  useEffect(() => {
    // Instant hydration from localStorage while /api/auth/me refreshes in background
    try {
      const cachedRaw = localStorage.getItem('mayaerp_user');
      if (cachedRaw) {
        const u = JSON.parse(cachedRaw);
        if (u && (u.firstName || u.name)) {
          const full = u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim();
          setUserProfile({
            name: full,
            role: u.role || 'Admin',
            photo: u.profilePhoto || ""
          });
        }
      }
    } catch {}

    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data && data.firstName) {
          setUserProfile({
            name: `${data.firstName} ${data.lastName}`,
            role: data.role,
            photo: data.profilePhoto || ""
          });
        }
      })
      .catch(err => console.error(err));
  }, []);
  
  // Do not show sidebar and top header on specific full-screen pages
  const hideSidebarRoutes = [
    "/dashboard/users/create",
    "/dashboard/students/create",
  ];
  
  // Also hide for dynamic edit routes
  const isHiddenRoute = hideSidebarRoutes.includes(pathname) || 
                        (pathname.startsWith("/dashboard/users/") && pathname !== "/dashboard/users") ||
                        (pathname.startsWith("/dashboard/students/") && pathname !== "/dashboard/students" && pathname !== "/dashboard/students/promote");

  if (isHiddenRoute) {
    return (
      <div className="maya-shell min-h-screen">
        {children}
      </div>
    );
  }

  return (
    <div className="maya-shell flex min-h-screen">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="maya-toolbar">
          <button type="button" className="maya-menu-button" aria-label="Open menu" onClick={openMenu}><Menu size={20}/></button>
          <dialog ref={drawer} className="maya-drawer" aria-label="Menu" onClose={() => setMenuOpen(false)}
            onClick={event => {
              const target = event.target as Element;
              if (target === event.currentTarget || target.closest("a")) drawer.current?.close();
            }}>
            {menuOpen && <>
              <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()}><X size={18}/></button>
              <AdminSidebar />
            </>}
          </dialog>
          <div className="maya-location"><span>Maya ERP</span><span aria-hidden="true">/</span><strong>{current?.name || "Administration"}</strong></div>
          <div className="flex items-center gap-3">
            <button type="button" className="maya-find" aria-label="Find a page" onClick={openSearch}><Search size={16}/> <span>Find a page</span></button>
            <dialog ref={palette} className="maya-palette">
              <div className="flex items-center gap-3"><Search size={18}/><input autoFocus aria-label="Find a page" placeholder="Find a page…" value={search} onChange={event=>setSearch(event.target.value)} />
                <button aria-label="Close navigation" onClick={()=>palette.current?.close()}><X size={18}/></button></div>
              <nav aria-label="Page search results">{destinations.filter(item=>item.name.toLowerCase().includes(search.toLowerCase())).map(item=><Link key={item.path} href={item.path} onClick={()=>palette.current?.close()}><item.icon size={16}/>{item.name}</Link>)}
              {!destinations.some(item=>item.name.toLowerCase().includes(search.toLowerCase())) && <p>No matching pages.</p>}</nav>
              <Link href="/api/auth/logout" onClick={async event=>{event.preventDefault();await fetch("/api/auth/logout",{method:"POST"});localStorage.removeItem("mayaerp_user");location.assign("/login");}}>Sign out</Link>
            </dialog>
            <Link aria-label="Open notice board" className="maya-icon-link" href="/dashboard/notices"><Bell size={18}/></Link>
            <div className="flex items-center gap-3 pl-4 border-l border-blue-100">
              <div className="maya-avatar">
                {userProfile?.photo ? <img src={userProfile.photo} alt="" /> :
                  userProfile?.name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-bold text-slate-800 leading-tight">{userProfile?.name || "Account"}</p>
                <p className="text-xs font-semibold text-slate-500">{userProfile?.role || ""}</p>
              </div>
            </div>
          </div>
        </header>
        
        {/* Main Content Area */}
        <main className="maya-content flex-1 min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
