import { PERM } from './hooks/AuthContext';

export const ROUTE_PERMISSIONS: Record<string, string | string[]> = {
    '/employee-self-service': PERM.ESS,
    '/my-document': PERM.ESS,
    '/my-payslip': PERM.ESS,
    '/my-performance': PERM.ESS,
    '/my-attendance': PERM.ESS,
    '/my-leave': PERM.ESS,
    '/settings': PERM.ESS,
};

const TITLES: Record<string, string> = {
    '/employee-self-service': 'Personal & Account Information',
    '/my-document': 'My Document',
    '/my-payslip': 'My Payslip',
    '/my-performance': 'My Performance',
    '/my-attendance': 'My Attendance & Schedule',
    '/my-leave': 'My Leave',
    '/settings': 'Account Security',
};

export function pageTitle(pathname: string): string {
    if (TITLES[pathname]) return TITLES[pathname];
    return pathname.replace(/^\//, '').replaceAll('-', ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export const MOVED_ROUTES: Record<string, string> = {
    '/dashboard': '/employee-self-service',
    '/attendance-schedule': '/my-attendance',
    '/leave-management': '/my-leave',
};

export function canOpen(path: string, can: (permission: string) => boolean): boolean {
    const perm = ROUTE_PERMISSIONS[path];
    if (!perm) return true;
    return Array.isArray(perm) ? perm.some(can) : can(perm);
}
