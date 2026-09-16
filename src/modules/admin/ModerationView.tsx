import React, { useState, useEffect } from 'react';
import { Property } from '../../features/properties/types';
import { db } from '../../services/firebase';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { CheckCircleIcon, AlertCircleIcon, MoreVerticalIcon } from '../../components/Icons';

export const ModerationView: React.FC = () => {
  const [pendingProperties, setPendingProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPending();
  }, []);

  const loadPending = async () => {
    setLoading(true);
    try {
      // In a real app, status would be 'pending_moderation'
      const q = query(collection(db, 'properties'), where('status', '==', 'available'));
      const snap = await getDocs(q);
      setPendingProperties(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleApprove = async (id: string) => {
    await updateDoc(doc(db, 'properties', id), { verified: true });
    loadPending();
  };

  return (
    <div className="moderation-view">
      <div className="mv-header">
        <p>Review new property listings and verification requests.</p>
      </div>

      <div className="mv-table-container">
        {loading ? (
          <div className="uo-loading"><div className="spinner" /></div>
        ) : (
          <table className="mv-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Owner</th>
                <th>Location</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingProperties.map(prop => (
                <tr key={prop.id}>
                  <td>
                    <div className="td-prop">
                      <strong>{prop.title}</strong>
                      <span>{prop.propertyType}</span>
                    </div>
                  </td>
                  <td>{prop.ownerId}</td>
                  <td>{prop.location}</td>
                  <td>
                    <span className="badge badge-amber">Pending</span>
                  </td>
                  <td>
                    <div className="td-actions">
                      <button className="btn btn-success btn-sm" onClick={() => handleApprove(prop.id)}>Approve</button>
                      <button className="btn btn-danger-ghost btn-sm">Reject</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <style>{`
        .moderation-view { }
        .mv-header { margin-bottom: 24px; color: #64748b; }
        .mv-table-container { background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; }
        .mv-table { width: 100%; border-collapse: collapse; text-align: left; }
        .mv-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
        .mv-table td { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .td-prop strong { display: block; font-size: 0.95rem; color: #1e293b; }
        .td-prop span { font-size: 0.8rem; color: #64748b; }
        
        .td-actions { display: flex; gap: 8px; }
        .btn-success { background: #10b981; color: white; border: none; padding: 6px 12px; border-radius: 6px; font-weight: 600; cursor: pointer; }
        .btn-success:hover { background: #059669; }
      `}</style>
    </div>
  );
};
