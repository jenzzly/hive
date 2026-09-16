import React from 'react';
import { AlertCircleIcon, CheckCircleIcon, ShieldCheckIcon } from '../../components/Icons';

export const SystemHealthView: React.FC = () => {
  return (
    <div className="system-health">
      <div className="sh-status-banner">
        <div className="status-indicator online"></div>
        <div className="status-text">
          <h3>All Systems Operational</h3>
          <p>Global infrastructure is performing within normal parameters.</p>
        </div>
      </div>

      <div className="sh-grid">
        <HealthCard 
          service="Database Cluster" 
          status="Operational" 
          latency="14ms" 
          region="Rwanda-East" 
          health={100} 
        />
        <HealthCard 
          service="Storage (S3)" 
          status="Operational" 
          latency="45ms" 
          region="Global" 
          health={100} 
        />
        <HealthCard 
          service="Email API" 
          status="Operational" 
          latency="120ms" 
          region="Global" 
          health={99.8} 
        />
        <HealthCard 
          service="Payment Gateway" 
          status="Operational" 
          latency="240ms" 
          region="Local" 
          health={100} 
        />
      </div>

      <style>{`
        .sh-status-banner {
          background: #dcfce7; border: 1px solid #bbf7d0; border-radius: 16px;
          padding: 24px; display: flex; align-items: center; gap: 20px; margin-bottom: 32px;
        }
        .status-indicator { width: 12px; height: 12px; border-radius: 50%; }
        .status-indicator.online { background: #10b981; box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.2); }
        .sh-status-banner h3 { margin: 0; font-size: 1.1rem; color: #166534; }
        .sh-status-banner p { margin: 4px 0 0 0; font-size: 0.9rem; color: #166534; opacity: 0.8; }
        
        .sh-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; }
        .health-card { background: white; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; }
        .hc-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
        .hc-service { font-weight: 700; color: #1e293b; }
        .hc-badge { font-size: 0.7rem; font-weight: 700; color: #10b981; background: #f0fdf4; padding: 2px 8px; border-radius: 4px; }
        
        .hc-stats { display: flex; flex-direction: column; gap: 12px; }
        .hc-stat { display: flex; justify-content: space-between; font-size: 0.85rem; }
        .hc-label { color: #64748b; }
        .hc-value { font-weight: 600; color: #334155; }
      `}</style>
    </div>
  );
};

const HealthCard = ({ service, status, latency, region, health }: any) => (
  <div className="health-card">
    <div className="hc-header">
      <span className="hc-service">{service}</span>
      <span className="hc-badge">{status}</span>
    </div>
    <div className="hc-stats">
      <div className="hc-stat">
        <span className="hc-label">Latency</span>
        <span className="hc-value">{latency}</span>
      </div>
      <div className="hc-stat">
        <span className="hc-label">Region</span>
        <span className="hc-value">{region}</span>
      </div>
      <div className="hc-stat">
        <span className="hc-label">Health Score</span>
        <span className="hc-value">{health}%</span>
      </div>
    </div>
  </div>
);
