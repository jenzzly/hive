import React, { useState, useEffect } from 'react';
import { RentPayment } from '../../types';
import { getOwnerPayments, updatePaymentStatus } from '../../services/paymentService';
import { useAuth } from '../../contexts/AuthContext';
import { PaymentStatus } from '../../features/lifecycle/types';
import { formatCurrency } from '../../utils/format';
import { WalletIcon, FileTextIcon, TrendingUpIcon } from '../../components/Icons';

export const FinanceView: React.FC = () => {
  const { userProfile } = useAuth();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userProfile?.id) {
      loadPayments();
    }
  }, [userProfile]);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const data = await getOwnerPayments(userProfile!.id);
      setPayments(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const pendingPayments = payments.filter(p => p.status === 'pending');
  const totalVerified = payments.filter(p => p.status === 'verified' || p.status === 'proof_uploaded' as any).reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="finance-view">
      <div className="fv-stats">
        <div className="fv-stat-card primary">
          <div className="stat-label">Total Revenue (RWF)</div>
          <div className="stat-value">{formatCurrency(totalVerified, 'RWF')}</div>
          <div className="stat-trend"><TrendingUpIcon size={14} /> +12% from last month</div>
        </div>
        <div className="fv-stat-card">
          <div className="stat-label">Pending Verifications</div>
          <div className="stat-value">{pendingPayments.length}</div>
          <div className="stat-desc">Awaiting your approval</div>
        </div>
        <div className="fv-stat-card">
          <div className="stat-label">Occupancy Rate</div>
          <div className="stat-value">92%</div>
          <div className="stat-desc">Target: 95%</div>
        </div>
      </div>

      <div className="fv-content">
        <div className="fv-main">
          <h3 className="section-title">Recent Transactions</h3>
          <div className="fv-table-container">
            <table className="fv-table">
              <thead>
                <tr>
                  <th>Tenant / Unit</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>EBM Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(pay => (
                  <tr key={pay.id}>
                    <td>
                      <div className="td-user">
                        <strong>Tenant ID: {pay.tenantId}</strong>
                        <span>Unit ID: {pay.propertyId}</span>
                      </div>
                    </td>
                    <td>
                      <div className="td-amount">
                        <strong>{formatCurrency(pay.amount, pay.currency)}</strong>
                        <span>{pay.month}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${pay.status.toLowerCase()}`}>
                        {pay.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      {pay.ebmUrl ? (
                        <span className="ebm-tag success">Uploaded</span>
                      ) : (
                        <span className="ebm-tag pending">Required</span>
                      )}
                    </td>
                    <td>
                      <div className="td-actions">
                        <button className="btn btn-ghost btn-sm">Proof</button>
                        {!pay.ebmUrl && <button className="btn btn-secondary btn-sm">+ EBM</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <style>{`
        .finance-view { padding: 32px; }
        .fv-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; margin-bottom: 40px; }
        .fv-stat-card {
          background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px;
        }
        .fv-stat-card.primary { background: #0f172a; color: white; border: none; }
        .fv-stat-card.primary .stat-label { color: #94a3b8; }
        .fv-stat-card.primary .stat-value { color: white; }
        
        .stat-label { font-size: 0.8rem; font-weight: 600; color: #64748b; margin-bottom: 8px; }
        .stat-value { font-size: 1.75rem; font-weight: 700; color: #1e293b; margin-bottom: 8px; }
        .stat-trend { font-size: 0.8rem; color: #10b981; display: flex; align-items: center; gap: 4px; }
        .stat-desc { font-size: 0.8rem; color: #94a3b8; }
        
        .section-title { font-size: 1.1rem; font-weight: 700; color: #1e293b; margin-bottom: 20px; }
        .fv-table-container { background: white; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
        .fv-table { width: 100%; border-collapse: collapse; text-align: left; }
        .fv-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.7rem; text-transform: uppercase; font-weight: 700; }
        .fv-table td { padding: 16px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .td-user strong { display: block; font-size: 0.9rem; color: #1e293b; }
        .td-user span { font-size: 0.75rem; color: #64748b; }
        .td-amount strong { display: block; color: #1e293b; }
        .td-amount span { font-size: 0.75rem; color: #94a3b8; }
        
        .ebm-tag { font-size: 0.65rem; font-weight: 700; padding: 2px 8px; border-radius: 4px; }
        .ebm-tag.success { background: #dcfce7; color: #166534; }
        .ebm-tag.pending { background: #ffedd5; color: #9a3412; }
        
        .td-actions { display: flex; gap: 8px; }
      `}</style>
    </div>
  );
};
