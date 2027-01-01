import React, { useState, useEffect } from 'react';
import { MaintenanceRequest } from '../../types';
import { getTenantRequests } from '../../services/maintenanceService';
import { useAuth } from '../../contexts/AuthContext';
import { MaintenanceStatus } from '../../features/lifecycle/types';
import { PlusIcon, ClockIcon } from '../../components/Icons';
import { useNavigate } from 'react-router-dom';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

export const MaintenanceView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.id) {
      loadRequests();
    }
  }, [userProfile]);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await getTenantRequests(userProfile!.id);
      setRequests(data);
    } catch (err) {
      console.error(err);
      setError('Your maintenance requests could not be loaded.');
    }
    setLoading(false);
  };

  return (
    <div className="tenant-maintenance">
      <div className="tm-header">
        <p>Report issues in your unit and track repair progress.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/maintenance')}><PlusIcon size={18} /> New Request</button>
      </div>

      <div className="tm-list">
        {loading ? (
          <LoadingState label={t('loadingRequests')} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadRequests} />
        ) : requests.length === 0 ? (
          <EmptyState title={t('noMaintenanceYet')} message="Report an issue and track the repair here." actionLabel="New request" onAction={() => navigate('/maintenance')} />
        ) : (
          <div className="tm-grid">
            {requests.map(req => (
              <div key={req.id} className="tm-card">
                <div className="tm-card-header">
                  <span className={`status-pill ${req.status}`}>{req.status.replace('_', ' ')}</span>
                  <span className="tm-date">{req.createdAt}</span>
                </div>
                <h4>{req.title}</h4>
                <p>{req.description}</p>
                {req.timeline && (
                  <div className="tm-timeline">
                    <ClockIcon size={14} />
                    <span>{req.timeline}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .tenant-maintenance { max-width: 900px; }
        .tm-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; }
        .tm-header p { color: #64748b; margin: 0; }
        
        .tm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
        .tm-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; }
        .tm-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .tm-card h4 { margin: 0 0 8px 0; font-size: 0.875rem; color: #1e293b; }
        .tm-card p { font-size: 0.8125rem; color: #64748b; line-height: 1.5; margin-bottom: 16px; }
        
        .tm-timeline { display: flex; align-items: center; gap: 8px; font-size: 0.8125rem; color: var(--terra-600); font-weight: 600; background: var(--terra-50); padding: 8px 12px; border-radius: 8px; }
        
        .status-pill { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; padding: 2px 10px; border-radius: 4px; }
        .status-pill.open { background: #fee2e2; color: #991b1b; }
        .status-pill.resolved { background: #dcfce7; color: #166534; }
      `}</style>
    </div>
  );
};
