import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export default function AccessLayout({ back, children }: {
  back?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="maya-access">
      <aside>
        <Image className="maya-building" src="/building.png" alt="" fill sizes="(max-width: 800px) 1px, 52vw" />
        <Link href="/" className="maya-identity">
          <img src="/logo.png" alt="" width="46" height="46" />
          Maya ERP
        </Link>
        <div className="maya-campus">
          <p>Maya Group of Institution</p>
          <h2>Campus portal</h2>
        </div>
      </aside>
      <section>
        <div className="maya-access-panel">
          {back && <Link className="maya-back" href={back}><ChevronLeft size={16} />Back</Link>}
          {children}
        </div>
      </section>
    </main>
  );
}
