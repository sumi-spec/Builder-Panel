import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import type { UserRole } from '@/types/domain';

interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  requireAdminClaim?: boolean;
  fallbackPath?: string;
}

export function RoleGuard({
  allowedRoles,
  requireAdminClaim = false,
  fallbackPath = '/dashboard',
}: RoleGuardProps) {
  const { role, isAdmin, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (requireAdminClaim && !isAdmin) {
    return <Navigate to={fallbackPath} replace />;
  }

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}
