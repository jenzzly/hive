import React, { useState, useEffect } from 'react';
import { Lease } from '../../features/contracts/types';
import { LeaseService } from '../../features/contracts/leaseService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { FileTextIcon, CalendarIcon, ShieldCheckIcon, AlertTriangleIcon } from '../../components/Icons';

export const LeaseView: React.FC = () => {
  const { userProfile } = useAuth();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userProfile?.id) {
      loadLeases();
    }
  }, [userProfile]);

  const loadLeases = async () => {
    setLoading(true);
    try {
      const data = await LeaseService.getLeases('tenantId', userProfile!.id);
      setLeases(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const activeLease = leases.find(l => l.status === 'active' || l.status === 'on_notice');

  return (
    <div className="tenant-lease">
      {!activeLease ? (
        <div className="uo-empty">You don't have an active lease agreement.</div>
      ) : (
        <div className="lease-container">
          <div className="lease-header">
            <div className="lh-main">
              <span className="lh-badge">Active Lease</span>
              <h2>Residential Lease Agreement</h2>
              <p>Unit {activeLease.unitId} • Property ID: {activeLease.propertyId}</p>
            </div>
            <button className="btn btn-secondary">Download PDF</button>
          </div>

          <div className="lease-grid">
            <div className="lease-details">
              <h3>Financial Terms</h3>
              <div className="terms-grid">
                <div className="term-item">
                  <span className="term-label">Monthly Rent</span>
                  <span className="term-value">{formatCurrency(activeLease.rentAmount, activeLease.currency)}</span>
                </div>
                <div className="term-item">
                  <span className="term-label">Security Deposit</span>
                  <span className="term-value">{formatCurrency(activeLease.depositAmount, activeLease.currency)}</span>
                </div>
                <div className="term-item">
                  <span className="term-label">Late Fee</span>
                  <span className="term-value">{activeLease.terms?.lateFeePercent || 0}% after {activeLease.terms?.lateFeeGraceDays || 0} days</span>
                </div>
              </div>

              <h3 style={{ marginTop: 32 }}>Key Dates</h3>
              <div className="terms-grid">
                <div className="term-item">
                  <span className="term-label">Start Date</span>
                  <span className="term-value">{activeLease.startDate}</span>
                </div>
                <div className="term-item">
                  <span className="term-label">End Date</span>
                  <span className="term-value">{activeLease.endDate}</span>
                </div>
                <div className="term-item">
                  <span className="term-label">Notice Period</span>
                  <span className="term-value">{activeLease.terms?.noticePeriodDays || 30} Days</span>
                </div>
              </div>
            </div>

            <div className="lease-actions">
              <div className="action-card warning">
                <div className="ac-header">
                  <AlertTriangleIcon size={20} />
                  <h4>Vacate Premises</h4>
                </div>
                <p>If you wish to terminate your lease, you must provide {activeLease.terms?.noticePeriodDays || 30} days notice.</p>
                <button className="btn btn-danger-ghost btn-full">Submit Notice</button>
              </div>

              <div className="action-card info">
                <div className="ac-header">
                  <ShieldCheckIcon size={20} />
                  <h4>Insurance</h4>
                </div>
                <p>Ensure you have active renter's insurance as per your agreement.</p>
                <button className="btn btn-ghost btn-full">Upload Proof</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .tenant-lease { max-width: 1000px; }
        .lease-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; }
        .lh-badge { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 4px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; margin-bottom: 8px; display: inline-block; }
        .lh-main h2 { margin: 0 0 4px 0; font-size: 1.5rem; color: #1e293b; }
        .lh-main p { color: #64748b; margin: 0; }
        
        .lease-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 32px; }
        .lease-details { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 32px; }
        .lease-details h3 { font-size: 1.1rem; color: #1e293b; margin-bottom: 20px; }
        .terms-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 24px; }
        .term-label { display: block; font-size: 0.75rem; color: #94a3b8; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
        .term-value { font-size: 1rem; font-weight: 700; color: #334155; }
        
        .lease-actions { display: flex; flex-direction: column; gap: 20px; }
        .action-card { padding: 20px; border-radius: 16px; border: 1px solid #e2e8f0; }
        .action-card.warning { background: #fff7ed; border-color: #ffedd5; }
        .action-card.info { background: #f0f9ff; border-color: #e0f2fe; }
        .ac-header { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
        .ac-header h4 { margin: 0; font-size: 0.95rem; color: #1e293b; }
        .action-card p { font-size: 0.85rem; color: #475569; margin-bottom: 16px; line-height: 1.5; }
        .btn-full { width: 100%; justify-content: center; }
      `}</style>
    </div>
  );
};
