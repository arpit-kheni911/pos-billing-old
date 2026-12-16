import type { AuthUser } from '../store/slices/authSlice';

export function hasPermission(user: AuthUser | null, perm: string): boolean {
  if (!user?.permissions) return false;
  return user.permissions.includes(perm);
}

export function isSuperAdmin(user: AuthUser | null): boolean {
  if (!user) return false;
  const role = (user.role_short_name || user.role_name || '').toLowerCase();
  return (
    role === 'super_admin' ||
    role === 'superadmin' ||
    role === 'admin' ||
    role.includes('super')
  );
}
