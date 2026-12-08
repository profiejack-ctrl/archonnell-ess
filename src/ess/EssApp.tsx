import { lazy, Suspense, type ReactNode } from 'react';
import { createHashRouter, Navigate, RouterProvider, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '../hooks/AuthContext';
import AppLayout from '../layouts/AppLayout';
import { MOVED_ROUTES } from '../routes';
import LoginPage from '../pages/LoginPage';
import UnauthorizedPage from '../pages/UnauthorizedPage';
import RouteError from '../components/RouteError';
import { Page, PageHeader } from '../components/ui';

const ProfilePage = lazy(() => import('../modules/ess/ProfilePage'));
const MyDocumentPage = lazy(() => import('../modules/ess/MyDocumentPage'));
const MyPayslipPage = lazy(() => import('../modules/ess/MyPayslipPage'));
const MyPerformancePage = lazy(() => import('../modules/ess/MyPerformancePage'));
const MyAttendancePage = lazy(() => import('../modules/ess/MyAttendancePage'));
const MyLeavePage = lazy(() => import('../modules/ess/MyLeavePage'));
const SettingsPage = lazy(() => import('../modules/ess/SettingsPage'));

function Loading() {
    return (
        <div className="chart-state-box" style={{ minHeight: '100vh' }}>
            <div className="chart-spinner"></div>
        </div>
    );
}

function PageLoading() {
    return (
        <div className="chart-state-box" style={{ minHeight: 160 }}>
            <div className="chart-spinner"></div>
        </div>
    );
}

function RequireAuth({ children }: { children: ReactNode }) {
    const { session, loading, expired } = useAuth();
    const location = useLocation();
    if (loading) return <Loading />;
    if (!session) return <Navigate to={expired ? '/login?msg=timeout' : '/login'} replace state={{ from: location.pathname }} />;
    return <>{children}</>;
}

function MyAttendanceWrapper() {
    return (
        <Page id="my-attendance">
            <PageHeader title="My Attendance & Schedule" subtitle="View your daily attendance logs, clock in/out, and assigned shift schedule." />
            <MyAttendancePage />
        </Page>
    );
}

function MyLeaveWrapper() {
    return (
        <Page id="my-leave">
            <PageHeader title="My Leave" subtitle="Check your leave balances and submit or track leave requests." />
            <MyLeavePage />
        </Page>
    );
}

const page = (path: string, element: ReactNode) => ({
    path,
    errorElement: <RouteError />,
    element: <Suspense fallback={<PageLoading />}>{element}</Suspense>,
});

const router = createHashRouter([
    { path: '/login', element: <LoginPage />, errorElement: <RouteError /> },
    { path: '/unauthorized', element: <UnauthorizedPage />, errorElement: <RouteError /> },
    {
        element: <RequireAuth><AppLayout /></RequireAuth>,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <Navigate to="/employee-self-service" replace /> },
            page('/employee-self-service', <ProfilePage />),
            page('/my-document', <MyDocumentPage />),
            page('/my-payslip', <MyPayslipPage />),
            page('/my-performance', <MyPerformancePage />),
            page('/my-attendance', <MyAttendanceWrapper />),
            page('/my-leave', <MyLeaveWrapper />),
            page('/settings', <SettingsPage />),
            ...Object.entries(MOVED_ROUTES).map(([from, to]) => ({ path: from, element: <Navigate to={to} replace /> })),
            { path: '*', element: <Navigate to="/employee-self-service" replace /> },
        ],
    },
]);

export default function EssApp() {
    return (
        <AuthProvider>
            <RouterProvider router={router} />
        </AuthProvider>
    );
}
