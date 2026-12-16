import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Building2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { to: '/admin', label: 'Admin Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { to: '/admin/builders', label: 'Builder KYC & Accounts', icon: <Building2 className="h-4 w-4" /> },
  { to: '/admin/catalog', label: 'Catalog & Categories', icon: <Package className="h-4 w-4" /> },
  { to: '/admin/quotations', label: 'Quotations Desk', icon: <FileSpreadsheet className="h-4 w-4" /> },
  { to: '/admin/orders', label: 'Orders & Dispatch', icon: <ShoppingCart className="h-4 w-4" /> },
  { to: '/admin/audits', label: 'Audit Logs & Sync', icon: <Activity className="h-4 w-4" /> },
];

interface AdminShellProps {
  children: React.ReactNode;
  adminName?: string;
  onSignOut?: () => void;
}

export function AdminShell({ children, adminName = 'BuildMore Admin', onSignOut }: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderLinks = (onSelect?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {ADMIN_NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onSelect}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm font-semibold transition-colors',
              isActive
                ? 'bg-brand-soft text-brand-ink'
                : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          {item.icon}
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-surface-2 text-foreground flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-surface">
        <div className="flex h-16 items-center border-b border-border px-4">
          <Link to="/admin">
            <BrandLogo subtitle="Admin Console" />
          </Link>
        </div>

        {renderLinks()}

        <div className="border-t border-border p-3 space-y-2">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-surface-2 px-3 py-2 text-xs font-bold text-ink hover:bg-brand-soft hover:text-brand-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Builder Panel
          </Link>
          <div className="flex items-center justify-between rounded-[var(--radius-sm)] bg-surface-2 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-ink">{adminName}</p>
              <p className="text-[11px] text-brand font-semibold">Administrator</p>
            </div>
            {onSignOut && (
              <Button type="button" variant="ghost" size="icon" onClick={onSignOut} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface border-r border-border shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <BrandLogo subtitle="Admin Console" />
              <Button type="button" variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-ink">
              BuildMore Internal Operations
            </span>
          </div>
          <ThemeToggle />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
