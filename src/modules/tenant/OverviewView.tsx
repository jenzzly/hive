import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { 
  HomeIcon, 
  WalletIcon, 
  ToolsIcon, 
  CheckCircleIcon,
  CalendarIcon
} from '../../components/Icons';
import { formatCurrency } from '../../utils/format';

export const TenantOverview: React.FC = () => {
  const { userProfile } = useAuth();

  return (
    <div className="tenant-overview">
      <div className="to-welcome">
        <h2>Welcome home, {userProfile?.name?.split(' ')[0] || 'User'}!</h2>
        <p>Everything looks good for your stay.</p>
      </div>

      <div className="to-grid">
        {/* Left Column: Primary Info */}
        <div className="to-main">
          <div className="to-card payment-status">
            <div className="card-content">
              <div className="status-header">
                <CheckCircleIcon size={24} color="#10b981" />
                <h3>Rent Paid</h3>
              </div>
              <p>Your payment for May 2026 has been verified.</p>
              <div className="payment-details">
                <div className="pd-item">
                  <span className="pd-label">Amount</span>
                  <span className="pd-value">{formatCurrency(450000, 'RWF')}</span>
                </div>
                <div className="pd-item">
                  <span className="pd-label">Next Due</span>
                  <span className="pd-value">June 1, 2026</span>
                </div>
              </div>
            </div>
            <div className="card-actions">
              <button className="btn btn-ghost">Download EBM Receipt</button>
            </div>
          </div>

          <div className="to-card maintenance-summary">
            <div className="card-header">
              <h3>Maintenance</h3>
              <button className="btn btn-ghost btn-sm">Request Repair</button>
            </div>
            <div className="empty-state">
              <p>No active maintenance requests.</p>
            </div>
          </div>
        </div>

        {/* Right Column: Lease & Quick Info */}
        <div className="to-sidebar">
          <div className="to-card lease-card">
            <h3>My Lease</h3>
            <div className="lease-info">
              <div className="li-row">
                <CalendarIcon size={16} />
                <span>Expires: Dec 31, 2026</span>
              </div>
              <div className="li-row">
                <HomeIcon size={16} />
                <span>Unit: 302 (3rd Floor)</span>
              </div>
            </div>
            <button className="btn btn-secondary btn-full">View Agreement</button>
            <button className="btn btn-danger-ghost btn-full" style={{ marginTop: 8 }}>Give Notice to Vacate</button>
          </div>
        </div>
      </div>

      <style>{`
        .tenant-overview { max-width: 1000px; }
        .to-welcome { margin-bottom: 32px; }
        .to-welcome h2 { font-size: 1.75rem; font-weight: 800; color: #1e293b; margin-bottom: 4px; }
        .to-welcome p { color: #64748b; font-size: 1rem; }
        
        .to-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 24px; }
        .to-card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; }
        .to-card h3 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #1e293b; }
        
        .card-content { padding: 24px; flex: 1; }
        .status-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
        .status-header h3 { color: #166534; }
        
        .payment-details { display: flex; gap: 40px; margin-top: 24px; padding-top: 24px; border-top: 1px solid #f1f5f9; }
        .pd-label { display: block; font-size: 0.75rem; color: #94a3b8; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
        .pd-value { font-size: 1.1rem; font-weight: 700; color: #1e293b; }
        
        .card-actions { padding: 16px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; }
        
        .maintenance-summary { padding: 24px; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
        .empty-state { padding: 40px 0; text-align: center; color: #94a3b8; font-size: 0.9rem; }
        
        .lease-card { padding: 24px; }
        .lease-info { display: flex; flex-direction: column; gap: 12px; margin: 20px 0; }
        .li-row { display: flex; align-items: center; gap: 10px; color: #475569; font-size: 0.9rem; }
        .btn-full { width: 100%; justify-content: center; }
        .btn-danger-ghost { background: none; border: 1px solid transparent; color: #ef4444; font-weight: 600; cursor: pointer; padding: 10px; border-radius: 8px; }
        .btn-danger-ghost:hover { background: #fee2e2; }
      `}</style>
    </div>
  );
};
