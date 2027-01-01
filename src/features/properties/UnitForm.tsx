import React, { useState } from 'react';
import { db } from '../../services/firebase';
import { collection, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { UnitStatus } from '../lifecycle/types';
import { Unit } from './types';
import type { Currency } from '../../types';

interface UnitFormProps {
  propertyId: string;
  unit?: Unit; // For editing
  onClose: () => void;
  onSuccess: () => void;
}

export const UnitForm: React.FC<UnitFormProps> = ({ propertyId, unit, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    unitNumber: unit?.unitNumber || '',
    title: unit?.title || '',
    description: unit?.description || '',
    baseRent: unit?.baseRent || 0,
    currency: (unit?.currency || 'RWF') as Currency,
    bedrooms: (unit as any)?.bedrooms || 1,
    bathrooms: (unit as any)?.bathrooms || 1,
    area: (unit as any)?.area || 0,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (unit) {
        // Edit existing unit
        const unitRef = doc(db, 'properties', propertyId, 'units', unit.id);
        await updateDoc(unitRef, {
          ...formData,
          updatedAt: serverTimestamp(),
        });
      } else {
        // Add new unit
        const unitsRef = collection(db, 'properties', propertyId, 'units');
        await addDoc(unitsRef, {
          ...formData,
          propertyId,
          status: UnitStatus.AVAILABLE,
          images: [],
          amenities: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      alert('Failed to save unit. Check console for details.');
    }
    setLoading(false);
  };

  return (
    <div className="unit-form-overlay">
      <div className="unit-form-card">
        <header className="uf-header">
          <div className="uf-title">
            <h2>{unit ? 'Edit Unit' : 'Create New Unit'}</h2>
            <p>Configure the details for this living space.</p>
          </div>
          <button className="uf-close" onClick={onClose}>✕</button>
        </header>

        <form onSubmit={handleSubmit} className="uf-body">
          <section className="uf-section">
            <label className="uf-label">Basic Information</label>
            <div className="uf-row">
              <div className="uf-group">
                <input 
                  required
                  placeholder="Unit Number (e.g. 101)"
                  className="uf-input"
                  value={formData.unitNumber}
                  onChange={e => setFormData({ ...formData, unitNumber: e.target.value })}
                />
              </div>
              <div className="uf-group" style={{ flex: 2 }}>
                <input 
                  required
                  placeholder="Listing Title (e.g. Modern Studio)"
                  className="uf-input"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="uf-section">
            <label className="uf-label">Pricing & Size</label>
            <div className="uf-row">
              <div className="uf-group">
                <div className="input-with-label">
                  <span>Rent</span>
                  <input 
                    required type="number"
                    className="uf-input"
                    value={formData.baseRent}
                    onChange={e => setFormData({ ...formData, baseRent: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="uf-group">
                <select 
                  className="uf-input"
                  value={formData.currency}
                  onChange={e => setFormData({ ...formData, currency: e.target.value as Currency })}
                >
                  <option value="RWF">RWF</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="uf-group">
                <div className="input-with-label">
                  <span>m²</span>
                  <input 
                    type="number"
                    className="uf-input"
                    placeholder="Area"
                    value={formData.area}
                    onChange={e => setFormData({ ...formData, area: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="uf-section">
            <label className="uf-label">Room Configuration</label>
            <div className="uf-row">
              <div className="uf-counter-group">
                <span>Bedrooms</span>
                <div className="uf-counter">
                  <button type="button" onClick={() => setFormData(f => ({...f, bedrooms: Math.max(1, f.bedrooms - 1)}))}>-</button>
                  <span>{formData.bedrooms}</span>
                  <button type="button" onClick={() => setFormData(f => ({...f, bedrooms: f.bedrooms + 1}))}>+</button>
                </div>
              </div>
              <div className="uf-counter-group">
                <span>Bathrooms</span>
                <div className="uf-counter">
                  <button type="button" onClick={() => setFormData(f => ({...f, bathrooms: Math.max(1, f.bathrooms - 1)}))}>-</button>
                  <span>{formData.bathrooms}</span>
                  <button type="button" onClick={() => setFormData(f => ({...f, bathrooms: f.bathrooms + 1}))}>+</button>
                </div>
              </div>
            </div>
          </section>

          <section className="uf-section">
            <label className="uf-label">Description</label>
            <textarea 
              placeholder="Highlight the best features of this unit..."
              className="uf-input"
              style={{ minHeight: 100 }}
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
          </section>

          <footer className="uf-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Processing...' : (unit ? 'Update Unit' : 'Add Unit to Building')}
            </button>
          </footer>
        </form>
      </div>

      <style>{`
        .unit-form-overlay {
          position: fixed; top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(2, 6, 23, 0.4); backdrop-filter: blur(12px);
          display: flex; align-items: center; justify-content: center; z-index: 3000;
          padding: 20px;
        }
        .unit-form-card {
          background: white; width: 100%; max-width: 600px; border-radius: 24px;
          box-shadow: 0 40px 100px -20px rgba(0, 0, 0, 0.3);
          overflow: hidden; animation: uf-slide-up 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes uf-slide-up {
          from { transform: translateY(30px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .uf-header {
          padding: 32px; border-bottom: 1px solid #f1f5f9;
          display: flex; justify-content: space-between; align-items: flex-start;
        }
        .uf-title h2 { margin: 0 0 4px 0; font-size: 1.125rem; font-weight: 800; color: #0f172a; }
        .uf-title p { margin: 0; color: #64748b; font-size: 0.875rem; }
        .uf-close { background: #f1f5f9; border: none; width: 32px; height: 32px; border-radius: 50%; color: #64748b; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; }
        .uf-close:hover { background: #e2e8f0; color: #0f172a; transform: rotate(90deg); }
        
        .uf-body { padding: 32px; display: flex; flex-direction: column; gap: 28px; }
        .uf-section { display: flex; flex-direction: column; gap: 12px; }
        .uf-label { font-size: 0.75rem; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
        .uf-row { display: flex; gap: 16px; flex-wrap: wrap; }
        .uf-group { flex: 1; minWidth: 120px; }
        
        .uf-input {
          width: 100%; padding: 14px 18px; border: 2px solid #f1f5f9; border-radius: 14px;
          font-size: 0.875rem; font-weight: 500; transition: all 0.2s; background: #f8fafc;
        }
        .uf-input:focus { outline: none; border-color: var(--terra-500); background: white; box-shadow: 0 0 0 4px rgba(var(--terra-rgb), 0.1); }
        
        .input-with-label { position: relative; }
        .input-with-label span { position: absolute; left: 18px; top: 50%; transform: translateY(-50%); font-size: 0.75rem; font-weight: 700; color: #94a3b8; pointer-events: none; }
        .input-with-label input { padding-left: 60px; }
        
        .uf-counter-group { flex: 1; display: flex; align-items: center; justify-content: space-between; background: #f8fafc; padding: 12px 20px; border-radius: 14px; border: 2px solid #f1f5f9; }
        .uf-counter-group span { font-size: 0.875rem; font-weight: 600; color: #475569; }
        .uf-counter { display: flex; align-items: center; gap: 16px; }
        .uf-counter button { width: 32px; height: 32px; border-radius: 8px; border: none; background: white; box-shadow: 0 2px 4px rgba(0,0,0,0.05); color: #0f172a; font-weight: 800; cursor: pointer; transition: all 0.2s; }
        .uf-counter button:hover { background: var(--terra-500); color: white; transform: scale(1.1); }
        .uf-counter span { font-weight: 800; min-width: 20px; text-align: center; color: #0f172a; }
        
        .uf-footer { display: flex; justify-content: flex-end; gap: 16px; margin-top: 12px; }
        .uf-footer .btn { padding: 14px 28px; border-radius: 14px; font-weight: 700; }
      `}</style>
    </div>
  );
};
