import React, { useState, useEffect } from 'react';
import { RentPayment } from '../../types';
import { db } from '../../services/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { formatCurrency } from '../../utils/format';
import { CheckCircleIcon, AlertCircleIcon, FileTextIcon } from '../../components/Icons';

export const ComplianceView: React.FC = () => {
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadComplianceData();
  }, []);

  const loadComplianceData = async () => {
    setLoading(true);
    try {
      // Query all payments that require EBM but don't have it
      const q = query(collection(db, 'payments'), where('status', '==', 'verified'));
      const snap = await getDocs(q);
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="compliance-view">
      <div className="cv-summary">
        <div className="cv-stat">
          <span className="cv-label">Compliance Rate</span>
          <span className="cv-value">84%</span>
        </div>
        <div className="cv-stat">
          <span className="cv-label">Missing EBMs</span>
          <span className="cv-value text-red">12</span>
        </div>
      </div>

      <div className="cv-table-container">
        <table className="cv-table">
          <thead>
            <tr>
              <th>Payment ID</th>
              <th>Owner</th>
              <th>Amount</th>
              <th>EBM Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {payments.map(pay => (
              <tr key={pay.id}>
                <td>{pay.id.substring(0, 8)}...</td>
                <td>{pay.ownerId}</td>
                <td>{formatCurrency(pay.amount, pay.currency)}</td>
                <td>
                  {pay.ebmUrl ? (
                    <span className="badge badge-green">Compliant</span>
                  ) : (
                    <span className="badge badge-red">Missing EBM</span>
                  )}
                </td>
                <td>
                  <button className="btn btn-ghost btn-sm">Notify Owner</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <style>{`
        .compliance-view { }
        .cv-summary { display: flex; gap: 32px; margin-bottom: 32px; }
        .cv-stat { background: white; padding: 20px 32px; border-radius: 16px; border: 1px solid #e2e8f0; flex: 1; }
        .cv-label { display: block; font-size: 0.8rem; color: #64748b; font-weight: 600; margin-bottom: 4px; }
        .cv-value { font-size: 1.5rem; font-weight: 800; color: #1e293b; }
        .text-red { color: #ef4444; }
        
        .cv-table-container { background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; }
        .cv-table { width: 100%; border-collapse: collapse; text-align: left; }
        .cv-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
        .cv-table td { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .badge-red { background: #fee2e2; color: #991b1b; }
      `}</style>
    </div>
  );
};
