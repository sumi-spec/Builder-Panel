import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeNotifications } from '@/services/firestore/notificationsService';
import { AppShell } from '@/components/layout/AppShell';
import { AdminShell } from '@/components/layout/AdminShell';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { Skeleton } from '@/components/ui/skeleton';

const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const AcceptInvitationPage = lazy(() =>
  import('@/features/team/AcceptInvitationPage').then((m) => ({ default: m.AcceptInvitationPage })),
);
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ProjectsPage = lazy(() =>
  import('@/features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const ProjectDetailPage = lazy(() =>
  import('@/features/projects/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })),
);
const MaterialsPage = lazy(() =>
  import('@/features/materials/MaterialsPage').then((m) => ({ default: m.MaterialsPage })),
);
const QuotationsPage = lazy(() =>
  import('@/features/quotations/QuotationsPage').then((m) => ({ default: m.QuotationsPage })),
);
const OrdersPage = lazy(() =>
  import('@/features/orders/OrdersPage').then((m) => ({ default: m.OrdersPage })),
);
const ExpensesPage = lazy(() =>
  import('@/features/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage })),
);
const TeamPage = lazy(() =>
  import('@/features/team/TeamPage').then((m) => ({ default: m.TeamPage })),
);
const DocumentsPage = lazy(() =>
  import('@/features/documents/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
);
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AIAssistantPage = lazy(() =>
  import('@/features/ai/AIAssistantPage').then((m) => ({ default: m.AIAssistantPage })),
);
const CalculatorsPage = lazy(() =>
  import('@/features/ai/CalculatorsPage').then((m) => ({ default: m.CalculatorsPage })),
);

// Admin Pages
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminBuildersPage = lazy(() =>
  import('@/features/admin/AdminBuildersPage').then((m) => ({ default: m.AdminBuildersPage })),
);
const AdminCatalogPage = lazy(() =>
  import('@/features/admin/AdminCatalogPage').then((m) => ({ default: m.AdminCatalogPage })),
);
const AdminQuotationsPage = lazy(() =>
  import('@/features/admin/AdminQuotationsPage').then((m) => ({ default: m.AdminQuotationsPage })),
);
const AdminOrdersPage = lazy(() =>
  import('@/features/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })),
);
const AdminAuditPage = lazy(() =>
  import('@/features/admin/AdminAuditPage').then((m) => ({ default: m.AdminAuditPage })),
);

function RouteFallback() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </div>
  );
}

function BuilderLayout({ children }: { children: React.ReactNode }) {
  const { firebaseUser, userProfile, role, isAdmin, signOut } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!firebaseUser) {
      setUnreadCount(0);
      return;
    }
    return subscribeNotifications(firebaseUser.uid, (items) => {
      setUnreadCount(items.filter((i) => !i.isRead).length);
    });
  }, [firebaseUser]);

  return (
    <AppShell
      userDisplayName={userProfile?.displayName || 'Builder'}
      userRoleLabel={role.replace(/_/g, ' ')}
      unreadNotifications={unreadCount}
      isAdminUser={isAdmin}
      onSignOut={() => void signOut()}
    >
      {children}
    </AppShell>
  );
}

function AdminLayout({ children }: { children: React.ReactNode }) {
  const { userProfile, signOut } = useAuth();
  return (
    <AdminShell
      adminName={userProfile?.displayName || 'BuildMore Admin'}
      onSignOut={() => void signOut()}
    >
      {children}
    </AdminShell>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitationPage />} />

        {/* Builder Workspace Routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <DashboardPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <ProjectsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:projectId"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <ProjectDetailPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/materials"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <MaterialsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotations"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <QuotationsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <OrdersPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <ExpensesPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/team"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <TeamPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/documents"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <DocumentsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <AIAssistantPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/calculators"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <CalculatorsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <NotificationsPage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <BuilderLayout>
                <ProfilePage />
              </BuilderLayout>
            </ProtectedRoute>
          }
        />

        {/* Separate Admin Console Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminDashboardPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/builders"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminBuildersPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/catalog"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminCatalogPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/quotations"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminQuotationsPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminOrdersPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audits"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'buildmore_staff']}>
              <AdminLayout>
                <AdminAuditPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
