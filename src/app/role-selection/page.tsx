import Link from "next/link";
import { BookOpen, Briefcase, ChevronRight, FlaskConical, Settings, Users } from "lucide-react";
import AccessLayout from "@/components/AccessLayout";

const roles = [
  { title: "Admin", icon: Settings },
  { title: "Office", icon: Briefcase },
  { title: "Staff", icon: Users },
  { title: "Library", icon: BookOpen },
  { title: "Lab", icon: FlaskConical },
];

export default function RoleSelectionScreen() {
  return (
    <AccessLayout back="/">
      <h1>Choose your portal</h1>
      <p>Select your role to sign in.</p>
      <nav aria-label="Campus portals">
        {roles.map(({ title, icon: Icon }) => (
          <Link key={title} href={`/login?role=${title}`}>
            <Icon size={20} />{title}<ChevronRight size={18} className="ml-auto" />
          </Link>
        ))}
      </nav>
    </AccessLayout>
  );
}
