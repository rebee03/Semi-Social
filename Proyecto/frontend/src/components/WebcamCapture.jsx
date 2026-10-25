import { useEffect, useRef, useState } from 'react';
import { canvasToPhoto, drawScaled } from '../utils/photo';

export default function WebcamCapture({ onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      // getUserMedia solo existe en contextos seguros (HTTPS o localhost)
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('La cámara solo funciona en sitios HTTPS o en localhost. Usa "Subir archivo".');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
      } catch (e) {
        setError('No se pudo acceder a la cámara: ' + e.message);
      }
    }
    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const v = videoRef.current;
    onCapture(canvasToPhoto(drawScaled(v, v.videoWidth, v.videoHeight), 'webcam.jpg'));
  }

  if (error) return <p className="alert">{error}</p>;
  return (
    <div className="webcam">
      <video ref={videoRef} playsInline muted />
      <button type="button" className="btn" disabled={!ready} onClick={capture}>
        {ready ? 'Tomar foto' : 'Iniciando cámara…'}
      </button>
    </div>
  );
}
