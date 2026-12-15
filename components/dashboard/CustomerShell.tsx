"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Inbox,
  FolderKanban,
  MessageSquare,
  CreditCard,
  Bookmark,
  Bell,
  Settings,
  UserRound,
} from "lucide-react";
import { signOut } from "@/lib/auth/auth-client";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardSidebar, type DashboardNavSection } from "@/components/dashboard/DashboardSidebar";

interface CustomerShellProps {
  children: React.ReactNode;
  user: { name: string; email: string; avatarUrl?: string };
  notifications: { id: string; title: string; timestamp: string; href?: string; read?: boolean }[];
}

export function CustomerShell({ children, user, notifications }: CustomerShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections: DashboardNavSection[] = [
    {
      title: "Customer",
      items: [
        { id: "overview", label: "Overview", href: "/dashboard", icon: <LayoutDashboard size={18} /> },
        { id: "discover", label: "Discover services", href: "/search", icon: <Search size={18} /> },
        { id: "requests", label: "My requests", href: "/dashboard#customer-enquiries", icon: <Inbox size={18} /> },
        { id: "projects", label: "My projects", href: "/projects", icon: <FolderKanban size={18} /> },
        { id: "messages", label: "Messages", href: "/messages", icon: <MessageSquare size={18} /> },
        { id: "payments", label: "Payments & invoices", href: "/payments", icon: <CreditCard size={18} /> },
        { id: "saved", label: "Saved listings", href: "/saved-listings", icon: <Bookmark size={18} /> },
        { id: "notifications", label: "Notifications", href: "/notifications", icon: <Bell size={18} /> },
      ],
    },
    {
      title: "Account",
      items: [
        { id: "profile", label: "My profile", href: "/settings/profile", icon: <UserRound size={18} /> },
        { id: "settings", label: "Account settings", href: "/settings", icon: <Settings size={18} /> },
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
    .find((item) => item.href?.split("#")[0] === pathname)?.label ?? "Customer overview";

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-[#171717]">
      <DashboardSidebar
        sections={sections}
        user={{ name: user.name, roleLabel: "Customer", avatarUrl: user.avatarUrl }}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        onLogout={logout}
        ariaLabel="Customer navigation"
        persistCollapse
        className="fixed inset-y-0 left-0 z-40 w-72 md:w-[260px]"
      />
      <div className="md:ml-[260px]">
        <DashboardHeader
          user={{ name: user.name, email: user.email, roleLabel: "Customer", avatarUrl: user.avatarUrl }}
          pageTitle={pageTitle}
          breadcrumbs={[{ label: "Customer", href: "/dashboard" }, ...(pathname === "/dashboard" ? [] : [{ label: pageTitle }])]}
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
