import React, { useState } from 'react';
import { db } from '../../services/firebase';
import { collection, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { PropertyLifecycle } from '../lifecycle/types';

interface PropertyFormProps {
  property?: any; // For editing
  onClose: () => void;
  onSuccess: () => void;
}

export const PropertyForm: React.FC<PropertyFormProps> = ({ property, onClose, onSuccess }) => {
  const { userProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: property?.title || '',
    description: property?.description || '',
    location: property?.location || '',
    category: property?.category || 'residential',
    propertyType: property?.propertyType || 'apartment',
    floors: property?.floors || 1,
    totalArea: property?.totalArea || 0,
    yearBuilt: property?.yearBuilt || new Date().getFullYear(),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.id) return;

    setLoading(true);
    try {
      if (property) {
        // Update existing building
        const propRef = doc(db, 'properties', property.id);
        await updateDoc(propRef, {
          ...formData,
          updatedAt: serverTimestamp(),
        });
      } else {
        // Create new building
        await addDoc(collection(db, 'properties'), {
          ...formData,
          ownerId: userProfile.id,
          status: 'available',
          lifecycleStatus: PropertyLifecycle.ACTIVE,
          metadata: {
            totalUnits: 0,
            occupiedUnits: 0,
          },
          images: [],
          amenities: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      alert('Failed to save property. Please check your connection.');
    }
    setLoading(false);
  };

  return (
    <div className="prop-form-overlay">
      <div className="prop-form-card">
        <header className="pf-header">
          <div className="pf-title">
            <h2>{property ? 'Edit Building' : 'Register New Building'}</h2>
            <p>Establish a new property in your portfolio.</p>
          </div>
          <button className="pf-close" onClick={onClose}>✕</button>
        </header>

        <form onSubmit={handleSubmit} className="pf-body">
          <div className="pf-grid">
            <section className="pf-section">
              <label className="pf-label">Building Identity</label>
              <div className="pf-group">
                <input 
                  required
                  placeholder="Official Building Name (e.g. Centenary House)"
                  className="pf-input"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                />
              </div>
              <div className="pf-group" style={{ marginTop: 16 }}>
                <input 
                  required
                  placeholder="Street Address, City (e.g. KG 11 Ave, Kimihurura)"
                  className="pf-input"
                  value={formData.location}
                  onChange={e => setFormData({ ...formData, location: e.target.value })}
                />
              </div>
            </section>

            <section className="pf-section">
              <label className="pf-label">Classification</label>
              <div className="pf-row">
                <div className="pf-group">
                  <select 
                    className="pf-input"
                    value={formData.category}
                    onChange={e => setFormData({ ...formData, category: e.target.value })}
                  >
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                    <option value="mixed-use">Mixed Use</option>
                  </select>
                </div>
                <div className="pf-group">
                  <select 
                    className="pf-input"
                    value={formData.propertyType}
                    onChange={e => setFormData({ ...formData, propertyType: e.target.value })}
                  >
                    <option value="apartment">Apartment Block</option>
                    <option value="office">Office Building</option>
                    <option value="retail">Retail Center</option>
                    <option value="warehouse">Warehouse</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="pf-section">
              <label className="pf-label">Technical Details</label>
              <div className="pf-row">
                <div className="pf-group">
                  <div className="pf-field-wrap">
                    <span className="pf-field-icon">🏢</span>
                    <input 
                      type="number"
                      placeholder="Floors"
                      className="pf-input has-icon"
                      value={formData.floors}
                      onChange={e => setFormData({ ...formData, floors: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="pf-group">
                  <div className="pf-field-wrap">
                    <span className="pf-field-icon">📐</span>
                    <input 
                      type="number"
                      placeholder="Total m²"
                      className="pf-input has-icon"
                      value={formData.totalArea}
                      onChange={e => setFormData({ ...formData, totalArea: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="pf-group">
                  <div className="pf-field-wrap">
                    <span className="pf-field-icon">🏗️</span>
                    <input 
                      type="number"
                      placeholder="Year"
                      className="pf-input has-icon"
                      value={formData.yearBuilt}
                      onChange={e => setFormData({ ...formData, yearBuilt: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="pf-section">
              <label className="pf-label">Brief Overview</label>
              <textarea 
                placeholder="Describe the building's amenities, security, and accessibility..."
                className="pf-input"
                style={{ minHeight: 120 }}
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
            </section>
          </div>

          <footer className="pf-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Discard Changes</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Processing Registry...' : (property ? 'Save Changes' : 'Initialize Property')}
            </button>
          </footer>
        </form>
      </div>

      <style>{`
        .prop-form-overlay {
          position: fixed; top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(15, 23, 42, 0.4); backdrop-filter: blur(12px);
          display: flex; align-items: center; justify-content: center; z-index: 2500;
          padding: 24px;
        }
        .prop-form-card {
          background: white; width: 100%; max-width: 700px; border-radius: 32px;
          box-shadow: 0 50px 100px -20px rgba(0, 0, 0, 0.3);
          overflow: hidden; animation: pf-pop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        @keyframes pf-pop {
          from { transform: scale(0.9); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .pf-header {
          padding: 40px; background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: flex-start;
        }
        .pf-title h2 { margin: 0 0 6px 0; font-size: 1.25rem; font-weight: 900; color: #0f172a; letter-spacing: -0.5px; }
        .pf-title p { margin: 0; color: #64748b; font-size: 0.875rem; font-weight: 500; }
        .pf-close { background: white; border: none; width: 40px; height: 40px; border-radius: 14px; color: #64748b; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05); transition: all 0.2s; }
        .pf-close:hover { background: #fee2e2; color: #ef4444; transform: scale(1.1); }
        
        .pf-body { padding: 40px; }
        .pf-grid { display: flex; flex-direction: column; gap: 32px; }
        .pf-section { display: flex; flex-direction: column; gap: 14px; }
        .pf-label { font-size: 0.75rem; font-weight: 800; color: var(--terra-500); text-transform: uppercase; letter-spacing: 1px; }
        .pf-row { display: flex; gap: 16px; }
        .pf-group { flex: 1; }
        
        .pf-input {
          width: 100%; padding: 16px 20px; border: 2px solid #f1f5f9; border-radius: 16px;
          font-size: 0.875rem; font-weight: 600; transition: all 0.2s; background: #f8fafc; color: #1e293b;
        }
        .pf-input:focus { outline: none; border-color: var(--terra-500); background: white; box-shadow: 0 0 0 5px rgba(var(--terra-rgb), 0.1); }
        .pf-input.has-icon { padding-left: 52px; }
        
        .pf-field-wrap { position: relative; }
        .pf-field-icon { position: absolute; left: 18px; top: 50%; transform: translateY(-50%); font-size: 1rem; }
        
        .pf-footer { display: flex; justify-content: flex-end; gap: 20px; margin-top: 40px; }
        .pf-footer .btn { padding: 16px 32px; border-radius: 16px; font-weight: 800; font-size: 0.875rem; }
      `}</style>
    </div>
  );
};
