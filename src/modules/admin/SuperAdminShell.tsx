import React, { useState } from 'react';
import { SuperAdminOverview } from './SuperAdminOverview';
import { SystemHealthView } from './SystemHealthView';
import { GlobalUserDirectory } from './GlobalUserDirectory';
import { GlobalPropertyGrid } from './GlobalPropertyGrid';
import { 
  HomeIcon, 
  UsersIcon, 
  HomeIcon as BuildingIcon, 
  TrendingUpIcon, 
  SettingsIcon,
  BellIcon,
  SignOutIcon,
  ShieldCheckIcon,
  AlertCircleIcon
} from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';
import { useNavigate } from 'react-router-dom';

type ViewType = 'overview' | 'admins' | 'properties' | 'tenants' | 'revenue' | 'system';

export const SuperAdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<ViewType>('overview');

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  return (
    <div className="os-container">
      <aside className="os-sidebar super-admin">
        <div className="os-logo">
          <span className="logo-icon sa">SA</span>
          <span className="logo-text">Super Console</span>
        </div>

        <nav className="os-nav">
          <NavItem 
            icon={<TrendingUpIcon />} label="Global Stats" 
            active={activeView === 'overview'} 
            onClick={() => setActiveView('overview')} 
          />
          <NavItem 
            icon={<ShieldCheckIcon />} label="System Admins" 
            active={activeView === 'admins'} 
            onClick={() => setActiveView('admins')} 
          />
          <NavItem 
            icon={<BuildingIcon />} label="Property Grid" 
            active={activeView === 'properties'} 
            onClick={() => setActiveView('properties')} 
          />
          <NavItem 
            icon={<UsersIcon />} label="User Directory" 
            active={activeView === 'tenants'} 
            onClick={() => setActiveView('tenants')} 
          />
          <NavItem 
            icon={<AlertCircleIcon />} label="System Health" 
            active={activeView === 'system'} 
            onClick={() => setActiveView('system')} 
          />
        </nav>

        <div className="os-sidebar-footer">
          <NavItem 
            icon={<SettingsIcon />} label="Global Settings" 
            active={activeView === 'system'} 
            onClick={() => setActiveView('system')} 
          />
        </div>
      </aside>

      <main className="os-main">
        <header className="os-header">
          <div className="os-header-left">
            <h1 className="os-page-title">{activeView.charAt(0).toUpperCase() + activeView.slice(1)}</h1>
          </div>
          <div className="os-header-right">
            <button className="icon-btn" title="Logout" onClick={handleLogout}><SignOutIcon /></button>
            <button className="icon-btn"><BellIcon /></button>
            <div className="os-user-profile">
              <div className="avatar sa">{userProfile?.name?.charAt(0).toUpperCase() || 'S'}</div>
              <div className="user-info">
                <span className="user-name">{userProfile?.name || 'Super Admin'}</span>
                <span className="user-role">Master Access</span>
              </div>
            </div>
          </div>
        </header>

        <section className="os-content-scroll">
          <div style={{ padding: 32 }}>
            {activeView === 'overview' && <SuperAdminOverview />}
            {activeView === 'admins' && <GlobalUserDirectory initialRole="admin" />}
            {activeView === 'properties' && <GlobalPropertyGrid />}
            {activeView === 'tenants' && <GlobalUserDirectory initialRole="tenant" />}
            {activeView === 'system' && <SystemHealthView />}
          </div>
        </section>
      </main>

      <style>{`
        .os-container { display: flex; height: 100vh; background: #f8fafc; }
        .os-sidebar.super-admin { width: 280px; background: #020617; color: white; display: flex; flex-direction: column; padding: 24px 16px; }
        .os-logo { display: flex; align-items: center; gap: 12px; margin-bottom: 40px; padding: 0 12px; }
        .logo-icon.sa { background: #ef4444; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1rem; color: white; }
        .logo-text { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.5px; }
        .os-nav { flex: 1; display: flex; flex-direction: column; gap: 4px; }
        .os-nav-item { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 10px; cursor: pointer; transition: all 0.2s; color: #94a3b8; font-size: 0.95rem; font-weight: 500; }
        .os-nav-item:hover { background: rgba(255,255,255,0.05); color: white; }
        .os-nav-item.active { background: #ef4444; color: white; }
        .os-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
        .os-header { height: 80px; background: white; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; padding: 0 40px; }
        .os-page-title { font-size: 1.5rem; font-weight: 700; color: #1e293b; margin: 0; }
        .os-header-right { display: flex; align-items: center; gap: 24px; }
        .os-user-profile { display: flex; align-items: center; gap: 12px; }
        .avatar.sa { width: 40px; height: 40px; background: #fee2e2; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #ef4444; font-weight: 600; font-size: 0.85rem; }
        .user-name { display: block; font-size: 0.9rem; font-weight: 600; color: #1e293b; }
        .user-role { display: block; font-size: 0.75rem; color: #64748b; }
        .os-content-scroll { flex: 1; overflow-y: auto; }
        .icon-btn { background: none; border: none; color: #64748b; cursor: pointer; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; transition: background 0.2s; }
        .icon-btn:hover { background: #f1f5f9; color: #1e293b; }
      `}</style>
    </div>
  );
};

const NavItem: React.FC<{ icon: React.ReactNode; label: string; active: boolean; onClick: () => void }> = ({ icon, label, active, onClick }) => (
  <div className={`os-nav-item ${active ? 'active' : ''}`} onClick={onClick} role="button" tabIndex={0}>
    {icon}
    <span>{label}</span>
  </div>
);
