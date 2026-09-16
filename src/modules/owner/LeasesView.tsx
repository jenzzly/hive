import React, { useState, useEffect } from 'react';
import { Lease } from '../../features/contracts/types';
import { LeaseService } from '../../features/contracts/leaseService';
import { useAuth } from '../../contexts/AuthContext';
import { LeaseStatus } from '../../features/lifecycle/types';
import { formatCurrency } from '../../utils/format';
import { FileTextIcon, CalendarIcon, UserIcon } from '../../components/Icons';

export const LeasesView: React.FC = () => {
  const { userProfile } = useAuth();
  const [leases, setLeases] = useState<Lease[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<LeaseStatus | 'all'>('all');

  useEffect(() => {
    if (userProfile?.id) {
      loadLeases();
    }
  }, [userProfile]);

  const loadLeases = async () => {
    setLoading(true);
    try {
      const data = await LeaseService.getLeases('ownerId', userProfile!.id);
      setLeases(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const filteredLeases = filter === 'all' ? leases : leases.filter(l => l.status === filter);

  return (
    <div className="leases-view">
      <div className="lv-filters">
        {['all', LeaseStatus.ACTIVE, LeaseStatus.DRAFT, LeaseStatus.ON_NOTICE, LeaseStatus.EXPIRED].map(s => (
          <button 
            key={s} 
            className={`filter-tab ${filter === s ? 'active' : ''}`}
            onClick={() => setFilter(s as any)}
          >
            {s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="lv-table-container">
        {loading ? (
          <div className="uo-loading"><div className="spinner" /></div>
        ) : filteredLeases.length === 0 ? (
          <div className="uo-empty">No leases found for this category.</div>
        ) : (
          <table className="lv-table">
            <thead>
              <tr>
                <th>Unit & Tenant</th>
                <th>Status</th>
                <th>Rent</th>
                <th>Duration</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeases.map(lease => (
                <tr key={lease.id}>
                  <td>
                    <div className="td-unit">
                      <span className="unit-name">Unit {lease.unitId}</span>
                      <span className="tenant-name"><UserIcon size={12} /> Tenant ID: {lease.tenantId}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill ${lease.status.toLowerCase()}`}>
                      {lease.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div className="td-rent">
                      <strong>{formatCurrency(lease.rentAmount, lease.currency)}</strong>
                      <span>Deposit: {formatCurrency(lease.depositAmount, lease.currency)}</span>
                    </div>
                  </td>
                  <td>
                    <div className="td-dates">
                      <span><CalendarIcon size={12} /> {lease.startDate}</span>
                      <span className="date-sep">to</span>
                      <span>{lease.endDate}</span>
                    </div>
                  </td>
                  <td>
                    <button className="btn btn-ghost btn-sm">View Agreement</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <style>{`
        .leases-view { padding: 32px; }
        .lv-filters { display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
        .filter-tab {
          padding: 8px 16px; border: none; background: none; cursor: pointer;
          color: #64748b; font-weight: 500; font-size: 0.9rem; border-radius: 8px;
        }
        .filter-tab:hover { background: #f1f5f9; color: #1e293b; }
        .filter-tab.active { background: #f1f5f9; color: var(--terra-600); }
        
        .lv-table-container { background: white; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
        .lv-table { width: 100%; border-collapse: collapse; text-align: left; }
        .lv-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
        .lv-table td { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .td-unit .unit-name { display: block; font-weight: 600; color: #1e293b; margin-bottom: 4px; }
        .td-unit .tenant-name { font-size: 0.8rem; color: #64748b; display: flex; align-items: center; gap: 4px; }
        
        .status-pill {
          font-size: 0.7rem; font-weight: 700; text-transform: uppercase;
          padding: 4px 10px; border-radius: 20px;
        }
        .status-pill.active { background: #dcfce7; color: #166534; }
        .status-pill.draft { background: #f1f5f9; color: #475569; }
        .status-pill.on_notice { background: #fef9c3; color: #854d0e; }
        
        .td-rent strong { display: block; color: #1e293b; }
        .td-rent span { font-size: 0.75rem; color: #64748b; }
        
        .td-dates { font-size: 0.85rem; color: #475569; }
        .date-sep { margin: 0 8px; color: #94a3b8; font-size: 0.7rem; }
      `}</style>
    </div>
  );
};
