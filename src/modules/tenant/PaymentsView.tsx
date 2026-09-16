import React, { useState, useEffect } from 'react';
import { RentPayment } from '../../types';
import { getTenantPayments } from '../../services/paymentService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { WalletIcon, FileTextIcon, DownloadIcon } from '../../components/Icons';

export const PaymentsView: React.FC = () => {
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
      // Assuming a getTenantPayments exists or using query
      const data = await getTenantPayments(userProfile!.id);
      setPayments(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="tenant-payments">
      <div className="tp-header">
        <div className="tp-balance-card">
          <span className="bc-label">Current Balance</span>
          <h2 className="bc-value">{formatCurrency(0, 'RWF')}</h2>
          <span className="bc-status">✓ All paid</span>
        </div>
        <button className="btn btn-primary btn-lg">Pay Rent</button>
      </div>

      <div className="tp-history">
        <h3>Payment History</h3>
        <div className="tp-table-container">
          <table className="tp-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Receipts</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(pay => (
                <tr key={pay.id}>
                  <td><strong>{pay.month}</strong></td>
                  <td>{formatCurrency(pay.amount, pay.currency)}</td>
                  <td>
                    <span className={`status-pill ${pay.status.toLowerCase()}`}>
                      {pay.status}
                    </span>
                  </td>
                  <td>
                    <div className="receipt-actions">
                      {pay.proofUrl && <a href={pay.proofUrl} target="_blank" rel="noreferrer" className="receipt-link">Proof</a>}
                      {pay.ebmUrl && <a href={pay.ebmUrl} target="_blank" rel="noreferrer" className="ebm-link">EBM Receipt</a>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`
        .tenant-payments { max-width: 900px; }
        .tp-header { 
          display: flex; justify-content: space-between; align-items: flex-end;
          margin-bottom: 40px; background: #1e293b; padding: 32px; border-radius: 24px; color: white;
        }
        .bc-label { font-size: 0.85rem; color: #94a3b8; font-weight: 600; text-transform: uppercase; }
        .bc-value { font-size: 2.5rem; font-weight: 800; margin: 8px 0; }
        .bc-status { font-size: 0.9rem; color: #10b981; font-weight: 600; }
        
        .tp-history h3 { font-size: 1.25rem; font-weight: 700; color: #1e293b; margin-bottom: 20px; }
        .tp-table-container { background: white; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; }
        .tp-table { width: 100%; border-collapse: collapse; text-align: left; }
        .tp-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
        .tp-table td { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .status-pill { font-size: 0.75rem; font-weight: 700; padding: 4px 12px; border-radius: 20px; text-transform: capitalize; }
        .status-pill.verified { background: #dcfce7; color: #166534; }
        .status-pill.pending { background: #fef9c3; color: #854d0e; }
        
        .receipt-actions { display: flex; gap: 16px; }
        .receipt-link, .ebm-link { font-size: 0.85rem; font-weight: 600; color: var(--terra-600); text-decoration: none; }
        .ebm-link { color: #0891b2; }
        .receipt-link:hover, .ebm-link:hover { text-decoration: underline; }
      `}</style>
    </div>
  );
};
