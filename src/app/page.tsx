import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AccessLayout from "@/components/AccessLayout";

export default function Home() {
  return (
    <AccessLayout>
      <h1>Welcome to Maya ERP</h1>
      <p>Access admissions, academics, fees and campus services with your institute account.</p>
      <Link className="maya-continue" href="/role-selection">Get started <ArrowRight size={18} /></Link>
    </AccessLayout>
  );
}
