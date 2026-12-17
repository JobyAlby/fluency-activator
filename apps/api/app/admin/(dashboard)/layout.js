import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  History,
  Layers,
  LayoutDashboard,
  Users,
  Volume2,
} from "lucide-react";
import { getServerAuthContext } from "../../../lib/auth-guard.mjs";
import { SignOutButton } from "./SignOutButton";

const navItems = [
  { href: "/admin", label: "Overview", Icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", Icon: Users },
  { href: "/admin/curriculum", label: "Curriculum", Icon: Layers },
  { href: "/admin/exercises", label: "Exercises", Icon: BookOpen },
  { href: "/admin/audio", label: "Audio Studio", Icon: Volume2 },
  { href: "/admin/assessments", label: "Assessments", Icon: ClipboardCheck },
  { href: "/admin/analytics", label: "Analytics", Icon: BarChart3 },
  { href: "/admin/import", label: "Bulk Import", Icon: FileSpreadsheet },
  { href: "/admin/audit", label: "Audit Log", Icon: History },
];

export default async function AdminDashboardLayout({ children }) {
  const context = await getServerAuthContext(await headers());
  if (!context || context.user.role !== "ADMIN" || context.user.status === "SUSPENDED") {
    redirect("/admin/login");
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-title">Fluency Activator</div>
          <div className="admin-brand-sub">Admin Studio · {context.user.name}</div>
        </div>

        <nav className="admin-nav">
          {navItems.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="admin-nav-link">
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 12 }}>
          <SignOutButton />
        </div>
      </aside>

      <main className="admin-main">{children}</main>
    </div>
  );
}
