import { useState } from 'react';
import WebcamCapture from './WebcamCapture';
import { fileToPhoto } from '../utils/photo';

/** Selector de imagen: archivo del equipo o webcam. value/onChange usan el objeto de utils/photo.js */
export default function PhotoInput({ value, onChange, label = 'Foto', defaultMode = 'file', hint }) {
  const [mode, setMode] = useState(defaultMode);
  const [error, setError] = useState('');

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      onChange(await fileToPhoto(file));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="field photo-input">
      <span className="label">{label}</span>
      {hint && <span className="hint">{hint}</span>}
      {value ? (
        <div className="photo-preview">
          <img src={value.dataUrl} alt="Vista previa" />
          <button type="button" className="btn btn-ghost" onClick={() => onChange(null)}>Cambiar foto</button>
        </div>
      ) : (
        <>
          <div className="segmented" role="tablist">
            <button type="button" className={mode === 'file' ? 'active' : ''} onClick={() => setMode('file')}>Subir archivo</button>
            <button type="button" className={mode === 'camera' ? 'active' : ''} onClick={() => setMode('camera')}>Usar cámara</button>
          </div>
          {mode === 'file' ? (
            <label className="dropzone">
              <input type="file" accept="image/*" onChange={handleFile} />
              <span>Haz clic para elegir una imagen</span>
            </label>
          ) : (
            <WebcamCapture onCapture={onChange} />
          )}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
