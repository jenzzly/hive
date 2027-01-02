import { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider, useLang, isLanguage } from './contexts/LanguageContext';
import { SettingsProvider } from './contexts/SettingsContext';
import Navbar from './components/Navbar';
import { RoleAppShell, isAppRoute } from './components/JourneyNav';
import Footer from './components/Footer';
import { LogoMark } from './components/Logo';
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
import Work from './pages/Work';
import Partnership from './pages/Partnership';
import Pricing from './pages/Pricing';
import Help from './pages/Help';
import { normalizeUserRole, type UserRole } from './types';
import OwnerPublicPage from './pages/OwnerPublicPage';


// Canonical roles: renter / owner / systemAdmin. Legacy tenant /
// admin / superAdmin docs normalize to canonical (profile reads
// already normalize; this guards any raw role reaching a route).
export function normalizeRole(role: string): UserRole {
  return normalizeUserRole(role);
}

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { userProfile, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!userProfile) {
    const back = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(back)}`} replace />;
  }
  if (roles && !roles.includes(normalizeRole(userProfile.role))) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function NotFound() {
  const { t } = useLang();
  return (
    <div className="container page">
      <div className="empty-state">
        <LogoMark size={44} className="tv-notfound__logo" />
        <h1>{t('pageNotFound')}</h1>
        <p>{t('pageNotFoundSub')}</p>
        <p style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a className="btn btn-primary" href="/">{t('browseHomes')}</a>
          <a className="btn btn-ghost" href="/help">{t('pgHelp')}</a>
          <a className="btn btn-ghost" href="/pricing">{t('pgPricing')}</a>
        </p>
      </div>
    </div>
  );
}

/** Profile language wins on login (once per user); the selector and
 *  Settings write it back, localStorage covers signed-out use. */
function LanguageProfileSync() {
  const { userProfile } = useAuth();
  const { language, setLanguage } = useLang();
  const syncedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!userProfile || syncedFor.current === userProfile.id) return;
    syncedFor.current = userProfile.id;
    if (isLanguage(userProfile.language) && userProfile.language !== language) {
      setLanguage(userProfile.language);
    }
  }, [userProfile, language, setLanguage]);
  return null;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { userProfile, loading } = useAuth();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (userProfile) {
    const role = normalizeRole(userProfile.role);
    if (role === 'systemAdmin') return <Navigate to="/system-admin" replace />;
    if (role === 'owner') return <Navigate to="/dashboard" replace />;
    if (role === 'renter') return <Navigate to="/my-rent" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const location = useLocation();
  const { t } = useLang();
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
          <Route path="/work" element={<Work />} />
          <Route path="/careers" element={<Work />} />
          <Route path="/partnership" element={<Partnership />} />
          <Route path="/partners" element={<Navigate to="/partnership" replace />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/help" element={<Help />} />
          <Route path="/faq" element={<Navigate to="/help" replace />} />
          <Route path="/contact" element={<Navigate to="/help" replace />} />
          <Route path="/how-it-works" element={<Navigate to="/about" replace />} />
          <Route path="/properties" element={<Navigate to="/" replace />} />
          <Route path="/list-property" element={<Navigate to="/register" replace />} />
          <Route path="/p/:slug" element={<OwnerPublicPage />} />


          {/* Any logged-in user */}
          <Route path="/settings" element={<ProtectedRoute><RoleAppShell active="settings" title={t('settings')}><SettingsPage /></RoleAppShell></ProtectedRoute>} />

          {/* Owner + above */}
          <Route path="/dashboard" element={
            <ProtectedRoute roles={['owner']}>
              <OwnerShell />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute roles={['owner']}>
              <RoleAppShell active="analytics" title={t('analytics')}><OwnerAnalyticsPage /></RoleAppShell>
            </ProtectedRoute>
          } />
          <Route path="/maintenance" element={
            <ProtectedRoute roles={['renter', 'owner', 'systemAdmin']}>
              <RoleAppShell active="maintenance" title={t('maintenance')}><MaintenancePage /></RoleAppShell>
            </ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute roles={['renter', 'owner', 'systemAdmin']}>
              <RoleAppShell active="messages" title={t('messages')}><MessagesPage /></RoleAppShell>
            </ProtectedRoute>
          } />

          {/* System admin — one area; /admin and /super-admin are
              bookmark aliases rendering the same shell. */}
          <Route path="/system-admin" element={
            <ProtectedRoute roles={['systemAdmin']}>
              <SuperAdminShell />
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute roles={['systemAdmin']}>
              <AdminShell />
            </ProtectedRoute>
          } />
          <Route path="/super-admin" element={
            <ProtectedRoute roles={['systemAdmin']}>
              <SuperAdminShell />
            </ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute roles={['systemAdmin']}>
              <RoleAppShell active="reports" title={t('reports')}><SuperAdminReportsPage /></RoleAppShell>
            </ProtectedRoute>
          } />

          {/* Friendly aliases — /owner 404'd live; land on the dashboard */}
          <Route path="/owner" element={<Navigate to="/dashboard" replace />} />
          <Route path="/landlord" element={<Navigate to="/dashboard" replace />} />
          <Route path="/renter" element={<Navigate to="/my-rent" replace />} />
          <Route path="/tenant" element={<Navigate to="/my-rent" replace />} />

          {/* Renter — my-rent replaces my-property */}
          <Route path="/my-property" element={<Navigate to="/my-rent" replace />} />
          <Route path="/my-rent" element={
            <ProtectedRoute roles={['renter']}>
              <TenantShell />
            </ProtectedRoute>
          } />

          <Route path="/renter-analytics" element={
            <ProtectedRoute roles={['renter']}>
              <RoleAppShell active="renter-analytics" title={t('analytics')}><TenantAnalyticsPage /></RoleAppShell>
            </ProtectedRoute>
          } />
          <Route path="/tenant-analytics" element={<Navigate to="/renter-analytics" replace />} />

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
            <LanguageProfileSync />
            <AppRoutes />
          </SettingsProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}