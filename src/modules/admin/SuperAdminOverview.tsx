import React from 'react';
import { 
  TrendingUpIcon, 
  UsersIcon, 
  HomeIcon, 
  ShieldCheckIcon,
  AlertCircleIcon
} from '../../components/Icons';
import { formatCurrency } from '../../utils/format';

export const SuperAdminOverview: React.FC = () => {
  return (
    <div className="super-admin-overview">
      <div className="sa-stats-row">
        <StatCard 
          label="Platform GMV" 
          value={formatCurrency(154000000, 'RWF')} 
          trend="+22% MoM" 
          icon={<TrendingUpIcon />} 
          color="#10b981"
        />
        <StatCard 
          label="Total Properties" 
          value="412" 
          trend="18 pending" 
          icon={<HomeIcon />} 
          color="#3b82f6"
        />
        <StatCard 
          label="Total Users" 
          value="2,840" 
          trend="+120 this week" 
          icon={<UsersIcon />} 
          color="#6366f1"
        />
        <StatCard 
          label="System Load" 
          value="Optimal" 
          trend="99.9% Uptime" 
          icon={<ShieldCheckIcon />} 
          color="#0891b2"
        />
      </div>

      <div className="sa-grid">
        <div className="sa-card main">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h3 style={{ margin: 0 }}>Revenue Growth (Global)</h3>
            <button className="btn btn-secondary btn-sm">Export Global PDF</button>
          </div>
          <div className="chart-placeholder">
            {/* Legend or Sparklines */}
            <div className="revenue-breakdown">
              <div className="rb-item">
                <span className="rb-label">Rent Volume</span>
                <span className="rb-value">RWF 142M</span>
              </div>
              <div className="rb-item">
                <span className="rb-label">Service Fees</span>
                <span className="rb-value">RWF 12M</span>
              </div>
            </div>
          </div>
        </div>

        <div className="sa-card sidebar">
          <h3>Critical Alerts</h3>
          <div className="alerts-stack">
            <div className="alert error">
              <AlertCircleIcon size={16} />
              <span>Database latency high in Rwanda-East-1</span>
            </div>
            <div className="alert warning">
              <AlertCircleIcon size={16} />
              <span>5 Owners failed compliance check</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .sa-stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; margin-bottom: 32px; }
        .stat-card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; }
        .sc-label { font-size: 0.8rem; color: #64748b; font-weight: 600; margin-bottom: 8px; }
        .sc-value { font-size: 1.5rem; font-weight: 800; color: #1e293b; margin-bottom: 4px; }
        .sc-trend { font-size: 0.75rem; color: #10b981; font-weight: 600; }
        
        .sa-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        .sa-card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; }
        .sa-card h3 { margin: 0 0 20px 0; font-size: 1.1rem; font-weight: 700; }
        
        .revenue-breakdown { display: flex; flex-direction: column; gap: 16px; margin-top: 20px; }
        .rb-item { display: flex; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid #f1f5f9; }
        .rb-label { color: #64748b; font-size: 0.9rem; }
        .rb-value { font-weight: 700; color: #1e293b; }
        
        .alerts-stack { display: flex; flex-direction: column; gap: 12px; }
        .alert { padding: 12px; border-radius: 12px; font-size: 0.85rem; display: flex; gap: 10px; align-items: flex-start; }
        .alert.error { background: #fef2f2; color: #991b1b; }
        .alert.warning { background: #fff7ed; color: #9a3412; }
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
