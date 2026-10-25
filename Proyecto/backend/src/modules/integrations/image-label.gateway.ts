import { AppError } from '../../utils/http';

export interface ImageLabelGateway {
  detectLabels(imageKey: string): Promise<string[]>;
}

class PendingImageLabelGateway implements ImageLabelGateway {
  async detectLabels(_imageKey: string): Promise<string[]> {
    throw new AppError(
      503,
      'La deteccion de etiquetas con Rekognition esta pendiente del Integrante 3',
      'REKOGNITION_PENDING'
    );
  }
}

export function getImageLabelGateway(): ImageLabelGateway {
  return new PendingImageLabelGateway();
}
