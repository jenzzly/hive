import React, { useState } from 'react';
import { InventoryView } from './InventoryView';
import { LeasesView } from './LeasesView';
import { MaintenanceView } from './MaintenanceView';
import { FinanceView } from './FinanceView';
import { OverviewView } from './OverviewView';
import { 
  HomeIcon, 
  UserIcon, 
  WalletIcon, 
  ToolsIcon, 
  FileTextIcon, 
  SettingsIcon,
  BellIcon,
  SignOutIcon
} from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';
import { useNavigate } from 'react-router-dom';

type ViewType = 'overview' | 'inventory' | 'leases' | 'finance' | 'maintenance' | 'messages' | 'settings';

export const OwnerShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState<ViewType>('overview');

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  return (
    <div className="os-container">
      {/* Sidebar Navigation */}
      <aside className="os-sidebar">
        <div className="os-logo">
          <span className="logo-icon">T</span>
          <span className="logo-text">Terraviser</span>
        </div>

        <nav className="os-nav">
          <NavItem 
            icon={<HomeIcon />} label="Overview" 
            active={activeView === 'overview'} 
            onClick={() => setActiveView('overview')} 
          />
          <NavItem 
            icon={<HomeIcon />} label="Building Inventory" 
            active={activeView === 'inventory'} 
            onClick={() => setActiveView('inventory')} 
          />
          <NavItem 
            icon={<FileTextIcon />} label="Leases & Contracts" 
            active={activeView === 'leases'} 
            onClick={() => setActiveView('leases')} 
          />
          <NavItem 
            icon={<WalletIcon />} label="Finance & EBM" 
            active={activeView === 'finance'} 
            onClick={() => setActiveView('finance')} 
          />
          <NavItem 
            icon={<ToolsIcon />} label="Maintenance" 
            active={activeView === 'maintenance'} 
            onClick={() => setActiveView('maintenance')} 
          />
          <NavItem 
            icon={<UserIcon />} label="Messages" 
            active={activeView === 'messages'} 
            onClick={() => setActiveView('messages')} 
          />
        </nav>

        <div className="os-sidebar-footer">
          <NavItem 
            icon={<SettingsIcon />} label="Settings" 
            active={activeView === 'settings'} 
            onClick={() => setActiveView('settings')} 
          />
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="os-main">
        <header className="os-header">
          <div className="os-header-left">
            <h1 className="os-page-title">{activeView.charAt(0).toUpperCase() + activeView.slice(1)}</h1>
          </div>
          <div className="os-header-right">
            <button className="icon-btn" title="Logout" onClick={handleLogout}><SignOutIcon /></button>
            <button className="icon-btn"><BellIcon /></button>
            <div className="os-user-profile">
              <div className="avatar">{userProfile?.name?.charAt(0).toUpperCase() || 'U'}</div>
              <div className="user-info">
                <span className="user-name">{userProfile?.name || 'User'}</span>
                <span className="user-role">{userProfile?.role || 'Owner'}</span>
              </div>
            </div>
          </div>
        </header>

        <section className="os-content-scroll">
          {activeView === 'overview' && <OverviewView />}
          {activeView === 'inventory' && <InventoryView />}
          {activeView === 'leases' && <LeasesView />}
          {activeView === 'finance' && <FinanceView />}
          {activeView === 'maintenance' && <MaintenanceView />}
          {/* Other views will be lazy loaded here */}
        </section>
      </main>

      <style>{`
        .os-container {
          display: flex; height: 100vh; background: #f8fafc;
        }
        .os-sidebar {
          width: 280px; background: #0f172a; color: white;
          display: flex; flex-direction: column; padding: 24px 16px;
        }
        .os-logo {
          display: flex; align-items: center; gap: 12px; margin-bottom: 40px; padding: 0 12px;
        }
        .logo-icon {
          background: var(--terra-500); width: 32px; height: 32px;
          border-radius: 8px; display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 1.2rem;
        }
        .logo-text { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.5px; }
        
        .os-nav { flex: 1; display: flex; flex-direction: column; gap: 4px; }
        .os-nav-item {
          display: flex; align-items: center; gap: 12px; padding: 12px;
          border-radius: 10px; cursor: pointer; transition: all 0.2s;
          color: #94a3b8; font-size: 0.95rem; font-weight: 500;
        }
        .os-nav-item:hover { background: rgba(255,255,255,0.05); color: white; }
        .os-nav-item.active { background: var(--terra-600); color: white; }
        
        .os-main { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
        .os-header {
          height: 80px; background: white; border-bottom: 1px solid #e2e8f0;
          display: flex; justify-content: space-between; align-items: center; padding: 0 40px;
        }
        .os-page-title { font-size: 1.5rem; font-weight: 700; color: #1e293b; margin: 0; }
        
        .os-header-right { display: flex; align-items: center; gap: 24px; }
        .os-user-profile { display: flex; align-items: center; gap: 12px; }
        .avatar {
          width: 40px; height: 40px; background: #e2e8f0; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          color: #475569; font-weight: 600; font-size: 0.85rem;
        }
        .user-name { display: block; font-size: 0.9rem; font-weight: 600; color: #1e293b; }
        .user-role { display: block; font-size: 0.75rem; color: #64748b; }
        
        .os-content-scroll { flex: 1; overflow-y: auto; }
        .icon-btn {
          background: none; border: none; color: #64748b; cursor: pointer;
          width: 40px; height: 40px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.2s;
        }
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
