"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  FolderKanban,
  Inbox,
  Image as ImageIcon,
  BadgeCheck,
  MessageSquare,
  Bell,
  Settings,
  CalendarDays,
  CreditCard,
} from "lucide-react";
import { signOut } from "@/lib/auth/auth-client";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardSidebar, type DashboardNavSection } from "@/components/dashboard/DashboardSidebar";

interface ProfessionalShellProps {
  children: React.ReactNode;
  user: { name: string; email: string; avatarUrl?: string };
  notifications: { id: string; title: string; timestamp: string; href?: string; read?: boolean }[];
}

export function ProfessionalShell({ children, user, notifications }: ProfessionalShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections: DashboardNavSection[] = [
    {
      title: "Professional",
      items: [
        { id: "overview", label: "Overview", href: "/professional", icon: <LayoutDashboard size={18} /> },
        { id: "assignments", label: "Assignments", href: "/professional/assignments", icon: <BriefcaseBusiness size={18} />, disabled: true },
        { id: "projects", label: "My projects", href: "/projects", icon: <FolderKanban size={18} /> },
        { id: "enquiries", label: "Enquiries", href: "/professional/enquiries", icon: <Inbox size={18} /> },
        { id: "availability", label: "Availability", href: "/professional/availability", icon: <CalendarDays size={18} />, disabled: true },
        { id: "portfolio", label: "Portfolio", href: "/professional/portfolio", icon: <ImageIcon size={18} /> },
        { id: "credentials", label: "Credentials", href: "/professional/credentials", icon: <BadgeCheck size={18} /> },
        { id: "messages", label: "Messages", href: "/messages", icon: <MessageSquare size={18} /> },
        { id: "earnings", label: "Payments", href: "/professional/payments", icon: <CreditCard size={18} />, disabled: true },
        { id: "notifications", label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
        { id: "settings", label: "Profile & settings", href: "/settings", icon: <Settings size={18} /> },
      ],
    },
  ];

  async function logout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  const pageTitle = sections
    .flatMap((section) => section.items)
    .find((item) => item.href?.split("#")[0] === pathname)?.label ?? "Professional overview";

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-[#171717]">
      <DashboardSidebar
        sections={sections}
        user={{ name: user.name, roleLabel: "Professional", avatarUrl: user.avatarUrl }}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        onLogout={logout}
        ariaLabel="Professional navigation"
        persistCollapse
        className="fixed inset-y-0 left-0 z-40 w-72 md:w-[260px]"
      />
      <div className="md:ml-[260px]">
        <DashboardHeader
          user={{ name: user.name, email: user.email, roleLabel: "Professional", avatarUrl: user.avatarUrl }}
          pageTitle={pageTitle}
          breadcrumbs={[{ label: "Professional", href: "/professional" }, ...(pathname === "/professional" ? [] : [{ label: pageTitle }])]}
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
