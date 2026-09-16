import React, { useState, useEffect } from 'react';
import { MaintenanceRequest } from '../../types';
import { getOwnerRequests, updateMaintenanceRequest } from '../../services/maintenanceService';
import { useAuth } from '../../contexts/AuthContext';
import { MaintenanceStatus } from '../../features/lifecycle/types';
import { ToolsIcon, AlertCircleIcon, CheckCircleIcon } from '../../components/Icons';

export const MaintenanceView: React.FC = () => {
  const { userProfile } = useAuth();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<MaintenanceStatus | 'all'>('all');

  useEffect(() => {
    if (userProfile?.id) {
      loadRequests();
    }
  }, [userProfile]);

  const loadRequests = async () => {
    setLoading(true);
    try {
      // In the new system, we'd query by property/unit, but using existing service for now
      const data = await getOwnerRequests([]); // Need to pass prop IDs normally
      setRequests(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="maintenance-view">
      <div className="mv-summary">
        <div className="mv-stat-box urgent">
          <AlertCircleIcon />
          <div className="stat-info">
            <span className="stat-label">Urgent Repairs</span>
            <span className="stat-value">3</span>
          </div>
        </div>
        <div className="mv-stat-box active">
          <ToolsIcon />
          <div className="stat-info">
            <span className="stat-label">In Progress</span>
            <span className="stat-value">8</span>
          </div>
        </div>
        <div className="mv-stat-box resolved">
          <CheckCircleIcon />
          <div className="stat-info">
            <span className="stat-label">Resolved This Month</span>
            <span className="stat-value">12</span>
          </div>
        </div>
      </div>

      <div className="mv-list">
        {loading ? (
          <div className="uo-loading"><div className="spinner" /></div>
        ) : (
          <div className="maintenance-grid">
            {requests.map(req => (
              <div key={req.id} className="maintenance-card">
                <div className="mc-header">
                  <span className={`priority-tag ${req.priority}`}>{req.priority}</span>
                  <span className="mc-date">{req.createdAt}</span>
                </div>
                <h4 className="mc-title">{req.title}</h4>
                <p className="mc-desc">{req.description}</p>
                <div className="mc-unit">Unit {req.propertyId}</div>
                <div className="mc-footer">
                  <span className={`status-tag ${req.status}`}>{req.status.replace('_', ' ')}</span>
                  <button className="btn btn-ghost btn-sm">Update Status</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .maintenance-view { padding: 32px; }
        .mv-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 24px; margin-bottom: 40px; }
        
        .mv-stat-box {
          background: white; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px;
          display: flex; align-items: center; gap: 20px;
        }
        .mv-stat-box svg { width: 32px; height: 32px; }
        .mv-stat-box.urgent svg { color: #ef4444; }
        .mv-stat-box.active svg { color: #3b82f6; }
        .mv-stat-box.resolved svg { color: #10b981; }
        
        .stat-label { display: block; font-size: 0.75rem; color: #64748b; font-weight: 600; text-transform: uppercase; margin-bottom: 4px; }
        .stat-value { font-size: 1.5rem; font-weight: 700; color: #1e293b; }
        
        .maintenance-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
        .maintenance-card {
          background: white; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px;
          display: flex; flex-direction: column;
        }
        .mc-header { display: flex; justify-content: space-between; margin-bottom: 12px; }
        .priority-tag { font-size: 0.65rem; font-weight: 700; text-transform: uppercase; padding: 2px 8px; border-radius: 4px; }
        .priority-tag.urgent { background: #fee2e2; color: #991b1b; }
        .priority-tag.high { background: #ffedd5; color: #9a3412; }
        
        .mc-title { font-size: 1rem; font-weight: 700; color: #1e293b; margin: 0 0 8px 0; }
        .mc-desc { font-size: 0.85rem; color: #64748b; margin-bottom: 16px; line-height: 1.5; }
        .mc-unit { font-size: 0.75rem; color: #94a3b8; margin-bottom: 20px; font-weight: 600; }
        
        .mc-footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; pt: 16px; margin-top: auto; padding-top: 16px; }
        .status-tag { font-size: 0.7rem; font-weight: 600; color: #64748b; text-transform: capitalize; }
        .status-tag.open { color: #ef4444; }
        .status-tag.in_progress { color: #3b82f6; }
      `}</style>
    </div>
  );
};
