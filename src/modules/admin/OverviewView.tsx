import React from 'react';
import { 
  TrendingUpIcon, 
  UsersIcon, 
  AlertCircleIcon,
  CheckCircleIcon,
  HomeIcon
} from '../../components/Icons';

export const AdminOverview: React.FC = () => {
  return (
    <div className="admin-overview">
      <div className="ao-stats">
        <StatCard label="Total Revenue" value="RWF 45.2M" trend="+15%" icon={<TrendingUpIcon />} color="#10b981" />
        <StatCard label="Total Users" value="1,240" trend="+42 new" icon={<UsersIcon />} color="#3b82f6" />
        <StatCard label="Active Properties" value="84" trend="12 pending" icon={<HomeIcon />} color="#6366f1" />
        <StatCard label="EBM Compliance" value="98.2%" trend="Stable" icon={<CheckCircleIcon />} color="#0891b2" />
      </div>

      <div className="ao-grid">
        <div className="ao-card">
          <h3>Verification Queue</h3>
          <div className="moderation-list">
            <ModerationItem title="Silver Towers" subtitle="Kigali, Rwanda" type="Property" status="Pending" />
            <ModerationItem title="John Landlord" subtitle="ID: 882910" type="User" status="Verification" />
            <ModerationItem title="Kigali Heights" subtitle="Unit 102" type="Listing" status="Updated" />
          </div>
        </div>

        <div className="ao-card">
          <h3>Platform Alerts</h3>
          <div className="alerts-list">
            <AlertItem type="error" text="3 Payment disputes flagged in the last 24h." />
            <AlertItem type="warning" text="5 Properties missing coordinates for maps." />
            <AlertItem type="info" text="New compliance report generated for Q2." />
          </div>
        </div>
      </div>

      <style>{`
        .admin-overview { }
        .ao-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; margin-bottom: 32px; }
        .stat-card { background: white; padding: 24px; border-radius: 20px; border: 1px solid #e2e8f0; }
        .sc-label { font-size: 0.8rem; color: #64748b; font-weight: 600; margin-bottom: 8px; }
        .sc-value { font-size: 1.5rem; font-weight: 800; color: #1e293b; margin-bottom: 4px; }
        .sc-trend { font-size: 0.75rem; color: #10b981; font-weight: 600; }
        
        .ao-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        .ao-card { background: white; padding: 24px; border-radius: 20px; border: 1px solid #e2e8f0; }
        .ao-card h3 { margin: 0 0 20px 0; font-size: 1.1rem; font-weight: 700; }
        
        .moderation-list { display: flex; flex-direction: column; gap: 16px; }
        .mi-row { display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: 12px; }
        .mi-info h4 { margin: 0; font-size: 0.95rem; }
        .mi-info p { margin: 0; font-size: 0.8rem; color: #64748b; }
        .mi-badge { font-size: 0.7rem; font-weight: 700; background: #fef3c7; color: #d97706; padding: 2px 8px; border-radius: 4px; }
        
        .alerts-list { display: flex; flex-direction: column; gap: 12px; }
        .alert-item { padding: 12px; border-radius: 10px; font-size: 0.85rem; border-left: 4px solid; }
        .alert-item.error { background: #fef2f2; color: #991b1b; border-color: #ef4444; }
        .alert-item.warning { background: #fff7ed; color: #9a3412; border-color: #f59e0b; }
        .alert-item.info { background: #f0f9ff; color: #075985; border-color: #0ea5e9; }
      `}</style>
    </div>
  );
};

const StatCard = ({ label, value, trend, icon, color }: any) => (
  <div className="stat-card">
    <div style={{ color, marginBottom: 12 }}>{icon}</div>
    <div className="sc-label">{label}</div>
    <div className="sc-value">{value}</div>
    <div className="sc-trend">{trend}</div>
  </div>
);

const ModerationItem = ({ title, subtitle, type, status }: any) => (
  <div className="mi-row">
    <div className="mi-info">
      <h4>{title} <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 500 }}>({type})</span></h4>
      <p>{subtitle}</p>
    </div>
    <div className="mi-badge">{status}</div>
  </div>
);

const AlertItem = ({ type, text }: any) => (
  <div className={`alert-item ${type}`}>{text}</div>
);
