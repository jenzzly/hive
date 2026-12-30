import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { SettingsProvider } from './contexts/SettingsContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import PropertyDetail from './pages/PropertyDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import { OwnerShell } from './modules/owner/OwnerShell';
import { TenantShell } from './modules/tenant/TenantShell';
import OwnerDashboard from './pages/OwnerDashboard'; // Keeping as reference or for specific sub-views
import { AdminShell } from './modules/admin/AdminShell';
import { SuperAdminShell } from './modules/admin/SuperAdminShell';
import AdminDashboard from './pages/AdminDashboard';
import TenantDashboard from './pages/TenantDashboard';
import MaintenancePage from './pages/MaintenancePage';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import SettingsPage from './pages/SettingsPage';
import OwnerAnalyticsPage from './pages/OwnerAnalyticsPage';
import PlatformAnalyticsPage from './pages/PlatformAnalyticsPage';
import SuperAdminReportsPage from './pages/SuperAdminReportsPage';
import MessagesPage from './pages/MessagesPage';
import ForgotPassword from './pages/ForgotPassword';
import AccountReset from './pages/AccountReset';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import TenantAnalyticsPage from './pages/TenantAnalyticsPage';
import Company from './pages/Company';
import OwnerPublicPage from './pages/OwnerPublicPage';


function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { userProfile, loading } = useAuth();
  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!userProfile) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(userProfile.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { userProfile, loading } = useAuth();
  if (loading) return null; // or spinner
  if (userProfile) {
    if (userProfile.role === 'superAdmin') return <Navigate to="/super-admin" replace />;
    if (userProfile.role === 'admin') return <Navigate to="/admin" replace />;
    if (userProfile.role === 'owner') return <Navigate to="/dashboard" replace />;
    if (userProfile.role === 'tenant') return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar />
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
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          {/* Owner + above */}
          <Route path="/dashboard" element={
            <ProtectedRoute roles={['owner', 'admin', 'superAdmin']}>
              <OwnerShell />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute roles={['owner', 'admin', 'superAdmin']}>
              <OwnerAnalyticsPage />
            </ProtectedRoute>
          } />
          <Route path="/maintenance" element={
            <ProtectedRoute roles={['tenant', 'owner', 'admin', 'superAdmin']}>
              <MaintenancePage />
            </ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute roles={['tenant', 'owner', 'admin', 'superAdmin']}>
              <MessagesPage />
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
              <SuperAdminReportsPage />
            </ProtectedRoute>
          } />

          {/* Tenant — my-rent replaces my-property */}
          <Route path="/my-property" element={<Navigate to="/my-rent" replace />} />
          <Route path="/my-rent" element={
            <ProtectedRoute roles={['tenant']}>
              <TenantShell />
            </ProtectedRoute>
          } />
          
          <Route path="/tenant-analytics" element={
            <ProtectedRoute roles={['tenant']}>
              <TenantAnalyticsPage />
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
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