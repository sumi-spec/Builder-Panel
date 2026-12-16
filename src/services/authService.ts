import type { UserRole } from '@/types/domain';

const ADMIN_ROLES: readonly UserRole[] = ['super_admin', 'buildmore_staff'];
const BUILDER_ROLES: readonly UserRole[] = [
  'builder_owner',
  'project_manager',
  'site_engineer',
  'accountant',
];

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role != null && ADMIN_ROLES.includes(role);
}

export function isBuilderRole(role: UserRole | null | undefined): boolean {
  return role != null && BUILDER_ROLES.includes(role);
}
