import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { SettingsProvider } from './contexts/SettingsContext';
import Navbar from './components/Navbar';
import { RoleAppShell, isAppRoute } from './components/JourneyNav';
import Footer from './components/Footer';
import Home from './pages/Home';
import PropertyDetail from './pages/PropertyDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import { OwnerShell } from './modules/owner/OwnerShell';
import { TenantShell } from './modules/tenant/TenantShell';
import { AdminShell } from './modules/admin/AdminShell';
import { SuperAdminShell } from './modules/admin/SuperAdminShell';
import MaintenancePage from './pages/MaintenancePage';
import SettingsPage from './pages/SettingsPage';
import OwnerAnalyticsPage from './pages/OwnerAnalyticsPage';
import SuperAdminReportsPage from './pages/SuperAdminReportsPage';
import MessagesPage from './pages/MessagesPage';
import ForgotPassword from './pages/ForgotPassword';
import AccountReset from './pages/AccountReset';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import TenantAnalyticsPage from './pages/TenantAnalyticsPage';
import Company from './pages/Company';
import OwnerPublicPage from './pages/OwnerPublicPage';


// Transitional role aliases (target model: renter / owner / systemAdmin).
// Existing docs still hold tenant/admin/superAdmin; accept both spellings
// everywhere a route is guarded until the data migration lands.
export function normalizeRole(role: string): string {
  if (role === 'renter') return 'tenant';
  if (role === 'systemAdmin') return 'superAdmin';
  return role;
}

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { userProfile, loading } = useAuth();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!userProfile) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(normalizeRole(userProfile.role))) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function NotFound() {
  return (
    <div className="container page">
      <div className="empty-state">
        <h1>Page not found</h1>
        <p>That link does not exist or has moved.</p>
        <p style={{ marginTop: 16 }}><a className="btn btn-primary" href="/">Browse homes</a></p>
      </div>
    </div>
  );
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { userProfile, loading } = useAuth();
  if (loading) return null; // or spinner
  if (userProfile) {
    const role = normalizeRole(userProfile.role);
    if (role === 'superAdmin') return <Navigate to="/super-admin" replace />;
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'owner') return <Navigate to="/dashboard" replace />;
    if (role === 'tenant') return <Navigate to="/my-rent" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const location = useLocation();
  // One navigation system per context: marketplace chrome (Navbar +
  // Footer) on public pages only; AppShell alone inside the app.
  const inApp = isAppRoute(location.pathname);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {!inApp && <Navbar />}
      <main style={{ flex: 1 }}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Home />} />
          <Route path="/property/:id" element={<PropertyDetail />} />
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
          <Route path="/account_reset" element={<AccountReset />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/about" element={<Company />} />
          <Route path="/work" element={<Company />} />
          <Route path="/careers" element={<Company />} />
          <Route path="/partnership" element={<Company />} />
          <Route path="/p/:slug" element={<OwnerPublicPage />} />


          {/* Any logged-in user */}
          <Route path="/settings" element={<ProtectedRoute><RoleAppShell active="settings" title="Settings"><SettingsPage /></RoleAppShell></ProtectedRoute>} />

          {/* Owner + above */}
          <Route path="/dashboard" element={
            <ProtectedRoute roles={['owner', 'admin', 'superAdmin']}>
              <OwnerShell />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute roles={['owner', 'admin', 'superAdmin']}>
              <RoleAppShell active="analytics" title="Analytics"><OwnerAnalyticsPage /></RoleAppShell>
            </ProtectedRoute>
          } />
          <Route path="/maintenance" element={
            <ProtectedRoute roles={['tenant', 'owner', 'admin', 'superAdmin']}>
              <RoleAppShell active="maintenance" title="Maintenance"><MaintenancePage /></RoleAppShell>
            </ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute roles={['tenant', 'owner', 'admin', 'superAdmin']}>
              <RoleAppShell active="messages" title="Messages"><MessagesPage /></RoleAppShell>
            </ProtectedRoute>
          } />

          {/* Admin */}
          <Route path="/admin" element={
            <ProtectedRoute roles={['admin', 'superAdmin']}>
              <AdminShell />
            </ProtectedRoute>
          } />

          {/* SuperAdmin */}
          <Route path="/super-admin" element={
            <ProtectedRoute roles={['superAdmin']}>
              <SuperAdminShell />
            </ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute roles={['admin', 'superAdmin']}>
              <RoleAppShell active="reports" title="Reports"><SuperAdminReportsPage /></RoleAppShell>
            </ProtectedRoute>
          } />

          {/* Friendly aliases — /owner 404'd live; land on the dashboard */}
          <Route path="/owner" element={<Navigate to="/dashboard" replace />} />
          <Route path="/renter" element={<Navigate to="/my-rent" replace />} />

          {/* Tenant — my-rent replaces my-property */}
          <Route path="/my-property" element={<Navigate to="/my-rent" replace />} />
          <Route path="/my-rent" element={
            <ProtectedRoute roles={['tenant']}>
              <TenantShell />
            </ProtectedRoute>
          } />
          
          <Route path="/tenant-analytics" element={
            <ProtectedRoute roles={['tenant']}>
              <RoleAppShell active="overview" title="My home"><TenantAnalyticsPage /></RoleAppShell>
            </ProtectedRoute>
          } />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!inApp && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <SettingsProvider>
            <AppRoutes />
          </SettingsProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}