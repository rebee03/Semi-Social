/**
 * Todas las imágenes (archivo o webcam) se normalizan a este objeto:
 * { dataUrl, base64, contentType, fileName }
 */
const MAX_SIDE = 1280;

export function drawScaled(source, width, height) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToPhoto(canvas, name = 'foto.jpg') {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return {
    dataUrl,
    base64: dataUrl.split(',')[1],
    contentType: 'image/jpeg',
    fileName: name.replace(/\.[^.]+$/, '') + '.jpg',
  };
}

export function fileToPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo debe ser una imagen.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('La imagen no es válida.'));
      img.onload = () => resolve(canvasToPhoto(drawScaled(img, img.naturalWidth, img.naturalHeight), file.name));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function formatDate(value) {
  try {
    return new Date(value).toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return '';
  }
}