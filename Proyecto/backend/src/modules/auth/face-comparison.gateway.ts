import {
  CompareFacesCommand,
  type CompareFacesCommandInput,
  type CompareFacesCommandOutput,
  RekognitionClient
} from '@aws-sdk/client-rekognition';
import { env } from '../../config/env';
import { AppError } from '../../utils/http';

const MAX_FACE_IMAGE_BYTES = 5 * 1024 * 1024;

interface FaceComparisonClient {
  compare(input: CompareFacesCommandInput): Promise<CompareFacesCommandOutput>;
}

class AwsFaceComparisonClient implements FaceComparisonClient {
  private readonly client = new RekognitionClient({ region: env.REKOGNITION_REGION });

  compare(input: CompareFacesCommandInput): Promise<CompareFacesCommandOutput> {
    return this.client.send(new CompareFacesCommand(input));
  }
}

export function decodeFaceImage(image: string): Buffer {
  const dataUrl = image.match(/^data:image\/jpe?g;base64,(.+)$/i);
  if (image.startsWith('data:') && !dataUrl) {
    throw new AppError(400, 'La imagen facial debe ser JPEG', 'INVALID_FACE_IMAGE');
  }

  const base64 = dataUrl?.[1] ?? image;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 === 1) {
    throw new AppError(400, 'La imagen facial no contiene base64 valido', 'INVALID_FACE_IMAGE');
  }
  if (base64.length > Math.ceil(MAX_FACE_IMAGE_BYTES * 4 / 3) + 4) {
    throw new AppError(413, 'La imagen facial supera el limite de 5 MB', 'FACE_IMAGE_TOO_LARGE');
  }

  const bytes = Buffer.from(base64, 'base64');
  const normalizedInput = base64.replace(/=+$/, '');
  const normalizedOutput = bytes.toString('base64').replace(/=+$/, '');
  if (
    bytes.length === 0
    || bytes.length > MAX_FACE_IMAGE_BYTES
    || normalizedInput !== normalizedOutput
    || bytes[0] !== 0xff
    || bytes[1] !== 0xd8
    || bytes[2] !== 0xff
  ) {
    throw new AppError(400, 'La imagen facial debe ser un JPEG valido', 'INVALID_FACE_IMAGE');
  }

  return bytes;
}

export class FaceComparisonGateway {
  constructor(
    private readonly client: FaceComparisonClient = new AwsFaceComparisonClient(),
    private readonly bucket = env.PROFILE_IMAGE_BUCKET,
    private readonly threshold = env.FACE_MATCH_THRESHOLD
  ) {}

  async matches(profileImageKey: string, targetImage: Buffer): Promise<boolean> {
    if (!this.bucket) {
      throw new AppError(
        503,
        'El bucket de fotos de perfil no esta configurado',
        'PROFILE_BUCKET_NOT_CONFIGURED'
      );
    }

    try {
      const result = await this.client.compare({
        SourceImage: { S3Object: { Bucket: this.bucket, Name: profileImageKey } },
        TargetImage: { Bytes: targetImage },
        SimilarityThreshold: this.threshold
      });
      const matches = result.FaceMatches ?? [];
      const detectedFaces = matches.length + (result.UnmatchedFaces?.length ?? 0);
      return detectedFaces === 1
        && matches.length === 1
        && (matches[0].Similarity ?? 0) >= this.threshold;
    } catch (error) {
      if (error instanceof AppError) throw error;
      const name = error instanceof Error ? error.name : 'UnknownError';
      if (name === 'InvalidParameterException') {
        throw new AppError(401, 'No se detecto un rostro valido', 'FACE_NOT_DETECTED');
      }
      if (name === 'ImageTooLargeException') {
        throw new AppError(413, 'La imagen facial supera el limite permitido', 'FACE_IMAGE_TOO_LARGE');
      }
      if (name === 'ThrottlingException') {
        throw new AppError(503, 'Rekognition esta temporalmente ocupado', 'REKOGNITION_THROTTLED');
      }
      console.error('Error de Rekognition en login facial:', {
        name,
        message: error instanceof Error ? error.message : String(error)
      });
      throw new AppError(
        502,
        'No se pudo verificar el rostro con Rekognition',
        'FACE_COMPARISON_FAILED'
      );
    }
  }
}
