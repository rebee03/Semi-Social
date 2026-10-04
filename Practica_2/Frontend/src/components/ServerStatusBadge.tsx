import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Activity, Server, Settings, RefreshCw } from 'lucide-react';
import { Modal } from './Modal';

export const ServerStatusBadge: React.FC = () => {
  const { apiUrl, updateApiUrl, serverHealth, isCheckingHealth, refreshHealth } = useAuth();
  const [isConfigOpen, setIsConfigOpen] = useState<boolean>(false);
  const [tempUrl, setTempUrl] = useState<string>(apiUrl);

  const isOnline = serverHealth && serverHealth.status === 'ok';
  const isNode = serverHealth?.backend === 'node';
  const isPython = serverHealth?.backend === 'python';

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateApiUrl(tempUrl);
    setIsConfigOpen(false);
  };

  const setPreset = (url: string) => {
    setTempUrl(url);
  };

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          background: 'rgba(15, 23, 42, 0.65)',
          padding: '0.35rem 0.75rem',
          borderRadius: 'var(--radius-full)',
          border: '1px solid var(--border-color)',
          fontSize: '0.825rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: isOnline ? '#10b981' : '#ef4444',
              boxShadow: isOnline ? '0 0 8px #10b981' : 'none'
            }}
          />
          {isOnline ? (
            <span
              className={isNode ? 'badge badge-node' : isPython ? 'badge badge-python' : 'badge badge-success'}
              style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}
            >
              {serverHealth?.backend.toUpperCase()} BACKEND
            </span>
          ) : (
            <span style={{ color: '#f87171', fontWeight: 600 }}>OFFLINE</span>
          )}
        </div>

        <button
          onClick={() => refreshHealth()}
          title="Recargar estado del servidor"
          className="btn-secondary btn-icon"
          style={{ padding: '0.2rem', borderRadius: '50%' }}
        >
          <RefreshCw size={13} className={isCheckingHealth ? 'animate-spin' : ''} />
        </button>

        <button
          onClick={() => {
            setTempUrl(apiUrl);
            setIsConfigOpen(true);
          }}
          title="Configurar URL de API / Load Balancer"
          className="btn-secondary btn-icon"
          style={{ padding: '0.2rem', borderRadius: '50%' }}
        >
          <Settings size={13} />
        </button>
      </div>

      {/* API Config Modal */}
      <Modal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Configuración de Conexión del Backend"
      >
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">URL del Backend / Load Balancer</label>
            <input
              type="text"
              className="form-input"
              placeholder="http://localhost:3000 o IP del Load Balancer"
              value={tempUrl}
              onChange={(e) => setTempUrl(e.target.value)}
              required
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Permite alternar entre servidores locales, AWS Load Balancer o Azure Load Balancer.
            </span>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>
              Presets Rápidos:
            </label>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setPreset('http://localhost:3000')}
              >
                Node.js Local (:3000)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setPreset('http://localhost:5000')}
              >
                Python Local (:5000)
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsConfigOpen(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Guardar y Conectar
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
