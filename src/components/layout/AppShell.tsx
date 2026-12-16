import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Bell,
  Bot,
  Building2,
  Calculator,
  FileSpreadsheet,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export const BUILDER_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/projects', label: 'Projects', icon: <FolderKanban className="h-4 w-4" /> },
  { to: '/materials', label: 'Materials & BOQ', icon: <Package className="h-4 w-4" /> },
  { to: '/quotations', label: 'Quotations', icon: <FileSpreadsheet className="h-4 w-4" /> },
  { to: '/orders', label: 'Orders & Delivery', icon: <ShoppingCart className="h-4 w-4" /> },
  { to: '/expenses', label: 'Budget & Expenses', icon: <Wallet className="h-4 w-4" /> },
  { to: '/team', label: 'Team & Tasks', icon: <Users className="h-4 w-4" /> },
  { to: '/documents', label: 'Documents', icon: <FolderOpen className="h-4 w-4" /> },
  { to: '/ai-assistant', label: 'AI Assistant', icon: <Bot className="h-4 w-4" /> },
  { to: '/calculators', label: 'Qty Calculators', icon: <Calculator className="h-4 w-4" /> },
  { to: '/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/profile', label: 'Builder Profile', icon: <Building2 className="h-4 w-4" /> },
];

interface AppShellProps {
  children: React.ReactNode;
  navItems?: NavItem[];
  subtitle?: string;
  userDisplayName?: string;
  userRoleLabel?: string;
  unreadNotifications?: number;
  isAdminUser?: boolean;
  onSignOut?: () => void;
}

export function AppShell({
  children,
  navItems = BUILDER_NAV_ITEMS,
  subtitle = 'Builder Panel',
  userDisplayName = 'Builder Account',
  userRoleLabel = 'Builder',
  unreadNotifications = 0,
  isAdminUser = false,
  onSignOut,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderLinks = (onSelect?: () => void) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onSelect}
          className={({ isActive }) =>
            cn(
              'flex items-center justify-between rounded-[var(--radius-sm)] px-3 py-2 text-sm font-semibold transition-colors',
              isActive
                ? 'bg-brand-soft text-brand-ink'
                : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          <span className="flex items-center gap-2.5">
            {item.icon}
            <span>{item.label}</span>
          </span>
          {item.to === '/notifications' && unreadNotifications > 0 && (
            <Badge variant="default" className="px-1.5 py-0 text-[10px]">
              {unreadNotifications}
            </Badge>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-surface-2 text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface">
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link to="/dashboard">
            <BrandLogo subtitle={subtitle} />
          </Link>
        </div>

        {renderLinks()}

        <div className="border-t border-border p-3 space-y-2">
          {isAdminUser && (
            <Link
              to="/admin"
              className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-surface-2 px-3 py-2 text-xs font-bold text-ink hover:bg-brand-soft hover:text-brand-ink transition-colors"
            >
              <ShieldCheck className="h-4 w-4 text-brand" />
              Switch to Admin Console
            </Link>
          )}
          <div className="flex items-center justify-between rounded-[var(--radius-sm)] bg-surface-2 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ink">{userDisplayName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{userRoleLabel}</p>
            </div>
            {onSignOut && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface border-r border-border shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <BrandLogo subtitle={subtitle} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            {onSignOut && (
              <div className="border-t border-border p-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start"
                  onClick={onSignOut}
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <a
              href="https://www.buildmore.in/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-semibold text-ink-2 hover:border-brand-line hover:text-brand-ink transition-colors"
            >
              Storefront: buildmore.in
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/notifications" className="relative">
              <Button type="button" variant="ghost" size="icon" aria-label="Notifications">
                <Bell className="h-4 w-4" />
              </Button>
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" />
              )}
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
