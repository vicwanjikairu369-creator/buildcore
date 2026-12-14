"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  BadgeCheck,
  FolderKanban,
  Inbox,
  Package,
  Building2,
  GraduationCap,
  MonitorCog,
  Scale,
  Landmark,
  MessageSquareWarning,
  FileText,
  BrainCircuit,
  Languages,
  Bell,
  ScrollText,
  Settings,
} from "lucide-react";
import { signOut } from "@/lib/auth/auth-client";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardSidebar, type DashboardNavSection } from "@/components/dashboard/DashboardSidebar";

interface AdminShellProps {
  children: React.ReactNode;
  user: { name: string; email: string; avatarUrl?: string };
  notifications: { id: string; title: string; timestamp: string; href?: string; read?: boolean }[];
}

export function AdminShell({ children, user, notifications }: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections: DashboardNavSection[] = [
    {
      title: "Administration",
      items: [
        { id: "overview", label: "Overview", href: "/admin", icon: <LayoutDashboard size={18} /> },
        { id: "users", label: "Users & Accounts", href: "/admin/users", icon: <Users size={18} /> },
        { id: "verification", label: "Professional Verification", href: "/admin/professional-verification", icon: <BadgeCheck size={18} /> },
        { id: "divisions", label: "Divisions", href: "/admin/divisions", icon: <Building2 size={18} /> },
        { id: "projects", label: "Projects", href: "/admin/projects", icon: <FolderKanban size={18} /> },
        { id: "enquiries", label: "Service Enquiries", href: "/admin/enquiries", icon: <Inbox size={18} /> },
      ],
    },
    {
      title: "Platform",
      items: [
        { id: "supply", label: "BuildCore Supply", href: "/admin/supply", icon: <Package size={18} />, disabled: true },
        { id: "properties", label: "BuildCore Properties", href: "/admin/moderation", icon: <Building2 size={18} /> },
        { id: "academy", label: "Academy", href: "/admin/academy", icon: <GraduationCap size={18} />, disabled: true },
        { id: "digital", label: "Digital Solutions", href: "/admin/digital-solutions", icon: <MonitorCog size={18} />, disabled: true },
        { id: "legal", label: "Legal Services", href: "/admin/legal-services", icon: <Scale size={18} />, disabled: true },
        { id: "payments", label: "Payments & Finance", href: "/admin/payments", icon: <Landmark size={18} /> },
      ],
    },
    {
      title: "Operations",
      items: [
        { id: "moderation", label: "Reviews & Moderation", href: "/admin/moderation", icon: <MessageSquareWarning size={18} /> },
        { id: "disputes", label: "Disputes & Complaints", href: "/admin/disputes", icon: <Scale size={18} /> },
        { id: "content", label: "Content Management", href: "/admin/content", icon: <FileText size={18} />, disabled: true },
        { id: "intelligence", label: "BuildCore Intelligence", href: "/admin/intelligence", icon: <BrainCircuit size={18} /> },
        { id: "translations", label: "Translations & Languages", href: "/admin/translations", icon: <Languages size={18} />, disabled: true },
        { id: "notifications", label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { id: "audit", label: "Audit Logs", href: "/admin/audit", icon: <ScrollText size={18} /> },
        { id: "settings", label: "System Settings", href: "/admin/settings", icon: <Settings size={18} />, disabled: true },
      ],
    },
  ];

  async function logout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  const pageTitle = pathname === "/admin" ? "Overview" : sections.flatMap((section) => section.items).find((item) => item.href && pathname.startsWith(item.href) && item.href !== "/admin")?.label ?? "Admin";

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-[#171717]">
      <DashboardSidebar
        sections={sections}
        user={{ name: user.name, roleLabel: "Administrator", avatarUrl: user.avatarUrl }}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        onLogout={logout}
        ariaLabel="Admin navigation"
        persistCollapse
        className="fixed inset-y-0 left-0 z-40 w-72 md:w-[260px]"
      />
      <div className="md:ml-[260px]">
        <DashboardHeader
          user={{ name: user.name, email: user.email, roleLabel: "Administrator", avatarUrl: user.avatarUrl }}
          pageTitle={pageTitle}
          breadcrumbs={[{ label: "Admin", href: "/admin" }, ...(pathname === "/admin" ? [] : [{ label: pageTitle }])]}
          showSearch
          onOpenSearch={() => router.push("/search")}
          notifications={notifications}
          onNotificationsOpen={() => router.push("/notifications")}
          onNotificationClick={(notification) => router.push(notification.href ?? "/notifications")}
          onToggleMobileNav={() => setMobileOpen(true)}
          onLogout={logout}
        />
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
