import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { 
  TrendingUpIcon, 
  UsersIcon, 
  HomeIcon, 
  AlertCircleIcon,
  CheckCircleIcon
} from '../../components/Icons';
import { formatCurrency } from '../../utils/format';

export const OverviewView: React.FC = () => {
  const { userProfile } = useAuth();

  return (
    <div className="overview-view">
      <div className="ov-welcome">
        <h2>Good morning, {userProfile?.name?.split(' ')[0] || 'User'}!</h2>
        <p>Here is what's happening across your properties today.</p>
      </div>

      <div className="ov-stats-row">
        <StatCard 
          label="Active Leases" 
          value="24" 
          trend="+3 this month" 
          icon={<UsersIcon size={20} />} 
          color="#3b82f6"
        />
        <StatCard 
          label="Net Revenue" 
          value={formatCurrency(1250000, 'RWF')} 
          trend="+8% vs last month" 
          icon={<TrendingUpIcon size={20} />} 
          color="#10b981"
        />
        <StatCard 
          label="Open Maintenance" 
          value="6" 
          trend="2 urgent" 
          icon={<ToolsIcon size={20} />} 
          color="#ef4444"
        />
        <StatCard 
          label="Total Units" 
          value="48" 
          trend="92% occupied" 
          icon={<HomeIcon size={20} />} 
          color="#6366f1"
        />
      </div>

      <div className="ov-grid">
        <div className="ov-card main">
          <div className="card-header">
            <h3>Recent Activity</h3>
            <button className="btn btn-ghost btn-sm">View All</button>
          </div>
          <div className="activity-list">
            <ActivityItem 
              type="payment"
              title="Rent payment verified"
              desc="Unit 101 - Kigali Heights"
              time="2 hours ago"
              icon={<CheckCircleIcon size={16} />}
              color="#10b981"
            />
            <ActivityItem 
              type="lease"
              title="New lease signed"
              desc="Apt 4B - Silver Towers"
              time="5 hours ago"
              icon={<FileTextIcon size={16} />}
              color="#3b82f6"
            />
            <ActivityItem 
              type="maintenance"
              title="Maintenance request"
              desc="Water leak in Unit 202"
              time="Yesterday"
              icon={<AlertCircleIcon size={16} />}
              color="#ef4444"
            />
          </div>
        </div>

        <div className="ov-card sidebar">
          <h3>Quick Actions</h3>
          <div className="quick-actions">
            <button className="qa-btn">
              <span className="qa-icon">+</span>
              <span>New Lease</span>
            </button>
            <button className="qa-btn">
              <span className="qa-icon">↑</span>
              <span>Upload EBM</span>
            </button>
            <button className="qa-btn">
              <span className="qa-icon">🔧</span>
              <span>Assign Vendor</span>
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .overview-view { padding: 32px; }
        .ov-welcome { margin-bottom: 32px; }
        .ov-welcome h2 { font-size: 1.75rem; font-weight: 800; color: #1e293b; margin: 0 0 4px 0; }
        .ov-welcome p { color: #64748b; margin: 0; }
        
        .ov-stats-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 24px; margin-bottom: 40px; }
        .ov-stat-card {
          background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px;
          display: flex; flex-direction: column; gap: 12px;
        }
        .sc-icon { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
        .sc-label { font-size: 0.85rem; color: #64748b; font-weight: 600; }
        .sc-value { font-size: 1.5rem; font-weight: 800; color: #1e293b; }
        .sc-trend { font-size: 0.75rem; color: #10b981; font-weight: 500; }
        
        .ov-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        .ov-card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
        .card-header h3 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #1e293b; }
        
        .activity-list { display: flex; flex-direction: column; gap: 20px; }
        .activity-item { display: flex; gap: 16px; align-items: flex-start; }
        .ai-icon { 
          width: 32px; height: 32px; border-radius: 8px; 
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .ai-content { flex: 1; }
        .ai-title { font-size: 0.95rem; font-weight: 600; color: #1e293b; margin-bottom: 2px; }
        .ai-desc { font-size: 0.85rem; color: #64748b; margin-bottom: 4px; }
        .ai-time { font-size: 0.75rem; color: #94a3b8; }
        
        .quick-actions { display: flex; flex-direction: column; gap: 12px; margin-top: 20px; }
        .qa-btn {
          display: flex; align-items: center; gap: 12px; padding: 14px;
          background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;
          cursor: pointer; transition: all 0.2s; font-weight: 600; color: #475569;
          text-align: left;
        }
        .qa-btn:hover { background: #f1f5f9; border-color: #cbd5e1; color: #1e293b; }
        .qa-icon { 
          width: 24px; height: 24px; background: white; border-radius: 6px;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; color: var(--terra-600); box-shadow: 0 2px 4px rgba(0,0,0,0.05);
        }
      `}</style>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: string; trend: string; icon: React.ReactNode; color: string }> = ({ label, value, trend, icon, color }) => (
  <div className="ov-stat-card">
    <div className="sc-icon" style={{ background: color + '15', color }}>{icon}</div>
    <div className="sc-info">
      <div className="sc-label">{label}</div>
      <div className="sc-value">{value}</div>
      <div className="sc-trend">{trend}</div>
    </div>
  </div>
);

const ActivityItem: React.FC<{ type: string; title: string; desc: string; time: string; icon: React.ReactNode; color: string }> = ({ title, desc, time, icon, color }) => (
  <div className="activity-item">
    <div className="ai-icon" style={{ background: color + '15', color }}>{icon}</div>
    <div className="ai-content">
      <div className="ai-title">{title}</div>
      <div className="ai-desc">{desc}</div>
      <div className="ai-time">{time}</div>
    </div>
  </div>
);

const ToolsIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
  </svg>
);

const FileTextIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
    <polyline points="14 2 14 8 20 8"></polyline>
    <line x1="16" y1="13" x2="8" y2="13"></line>
    <line x1="16" y1="17" x2="8" y2="17"></line>
    <polyline points="10 9 9 9 8 9"></polyline>
  </svg>
);
