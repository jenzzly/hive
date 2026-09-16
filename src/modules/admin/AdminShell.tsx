import React, { useState } from 'react';
import { AdminOverview } from './OverviewView';
import { ModerationView } from './ModerationView';
import { ComplianceView } from './ComplianceView';
import { AdminUsersView } from './UsersView';
import { 
  HomeIcon, 
  UsersIcon, 
  HomeIcon as BuildingIcon, 
  AlertCircleIcon, 
  SettingsIcon,
  BellIcon,
  CheckCircleIcon,
  SignOutIcon
} from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';
import { useNavigate } from 'react-router-dom';

type ViewType = 'overview' | 'moderation' | 'users' | 'payments' | 'compliance';

export const AdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<ViewType>('overview');

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  return (
    <div className="os-container">
      <aside className="os-sidebar admin">
        <div className="os-logo">
          <span className="logo-icon">T</span>
          <span className="logo-text">Admin Center</span>
        </div>

        <nav className="os-nav">
          <NavItem 
            icon={<HomeIcon />} label="Insights" 
            active={activeView === 'overview'} 
            onClick={() => setActiveView('overview')} 
          />
          <NavItem 
            icon={<BuildingIcon />} label="Moderation" 
            active={activeView === 'moderation'} 
            onClick={() => setActiveView('moderation')} 
          />
          <NavItem 
            icon={<UsersIcon />} label="User Management" 
            active={activeView === 'users'} 
            onClick={() => setActiveView('users')} 
          />
          <NavItem 
            icon={<AlertCircleIcon />} label="Disputes" 
            active={activeView === 'payments'} 
            onClick={() => setActiveView('payments')} 
          />
          <NavItem 
            icon={<CheckCircleIcon />} label="Compliance (EBM)" 
            active={activeView === 'compliance'} 
            onClick={() => setActiveView('compliance')} 
          />
        </nav>

        <div className="os-sidebar-footer">
          <NavItem 
            icon={<SettingsIcon />} label="System Settings" 
            active={activeView === 'settings' as any} 
            onClick={() => setActiveView('settings' as any)} 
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
              <div className="avatar ad">{userProfile?.name?.charAt(0).toUpperCase() || 'A'}</div>
              <div className="user-info">
                <span className="user-name">{userProfile?.name || 'Admin'}</span>
                <span className="user-role">{userProfile?.role || 'Moderator'}</span>
              </div>
            </div>
          </div>
        </header>

        <section className="os-content-scroll">
          <div style={{ padding: 32 }}>
            {activeView === 'overview' && <AdminOverview />}
            {activeView === 'moderation' && <ModerationView />}
            {activeView === 'users' && <AdminUsersView />}
            {activeView === 'compliance' && <ComplianceView />}
          </div>
        </section>
      </main>

      <style>{`
        .os-container { display: flex; height: 100vh; background: #f8fafc; }
        .os-sidebar.admin { width: 280px; background: #334155; color: white; display: flex; flex-direction: column; padding: 24px 16px; }
        .os-logo { display: flex; align-items: center; gap: 12px; margin-bottom: 40px; padding: 0 12px; }
        .logo-icon { background: #f59e0b; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.2rem; color: white; }
        .logo-text { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.5px; }
        .os-nav { flex: 1; display: flex; flex-direction: column; gap: 4px; }
        .os-nav-item { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 10px; cursor: pointer; transition: all 0.2s; color: #cbd5e1; font-size: 0.95rem; font-weight: 500; }
        .os-nav-item:hover { background: rgba(255,255,255,0.05); color: white; }
        .os-nav-item.active { background: #f59e0b; color: white; }
        .os-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
        .os-header { height: 80px; background: white; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; padding: 0 40px; }
        .os-page-title { font-size: 1.5rem; font-weight: 700; color: #1e293b; margin: 0; }
        .os-header-right { display: flex; align-items: center; gap: 24px; }
        .os-user-profile { display: flex; align-items: center; gap: 12px; }
        .avatar.ad { width: 40px; height: 40px; background: #fef3c7; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #d97706; font-weight: 600; font-size: 0.85rem; }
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
  <div className={`os-nav-item ${active ? 'active' : ''}`} onClick={onClick}>
    {icon}
    <span>{label}</span>
  </div>
);
