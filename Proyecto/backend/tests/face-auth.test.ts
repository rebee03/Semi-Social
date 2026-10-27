import type {
  CompareFacesCommandInput,
  CompareFacesCommandOutput
} from '@aws-sdk/client-rekognition';
import { describe, expect, it } from 'vitest';
import {
  decodeFaceImage,
  FaceComparisonGateway
} from '../src/modules/auth/face-comparison.gateway';
import {
  createAccessToken,
  createFaceAccessToken,
  verifyFaceAccessToken
} from '../src/utils/jwt';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
const user = { id: 'user-id', username: 'demo', email: 'demo@example.com' };

describe('facial authentication', () => {
  it('accepts raw base64 and JPEG data URLs', () => {
    const base64 = jpeg.toString('base64');

    expect(decodeFaceImage(base64)).toEqual(jpeg);
    expect(decodeFaceImage(`data:image/jpeg;base64,${base64}`)).toEqual(jpeg);
  });

  it('rejects content that is not a JPEG image', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64');

    expect(() => decodeFaceImage(png)).toThrow('JPEG');
  });

  it('uses the configured bucket and similarity threshold', async () => {
    let received: CompareFacesCommandInput | undefined;
    const client = {
      async compare(input: CompareFacesCommandInput): Promise<CompareFacesCommandOutput> {
        received = input;
        return { FaceMatches: [{ Similarity: 95 }], $metadata: {} };
      }
    };
    const gateway = new FaceComparisonGateway(client, 'profile-bucket', 90);

    await expect(gateway.matches('Fotos_Perfil/demo.jpg', jpeg)).resolves.toBe(true);
    expect(received?.SourceImage?.S3Object).toEqual({
      Bucket: 'profile-bucket',
      Name: 'Fotos_Perfil/demo.jpg'
    });
    expect(received?.SimilarityThreshold).toBe(90);
  });

  it('rejects comparisons below the configured threshold', async () => {
    const client = {
      async compare(): Promise<CompareFacesCommandOutput> {
        return { FaceMatches: [{ Similarity: 89.99 }], $metadata: {} };
      }
    };

    await expect(
      new FaceComparisonGateway(client, 'profile-bucket', 90)
        .matches('Fotos_Perfil/demo.jpg', jpeg)
    ).resolves.toBe(false);
  });

  it('rejects a target image containing more than one face', async () => {
    const client = {
      async compare(): Promise<CompareFacesCommandOutput> {
        return {
          FaceMatches: [{ Similarity: 99 }],
          UnmatchedFaces: [{}],
          $metadata: {}
        };
      }
    };

    await expect(
      new FaceComparisonGateway(client, 'profile-bucket', 90)
        .matches('Fotos_Perfil/demo.jpg', jpeg)
    ).resolves.toBe(false);
  });

  it('accepts only specially marked local tokens as facial tokens', () => {
    expect(verifyFaceAccessToken(createFaceAccessToken(user))).toEqual(user);
    expect(() => verifyFaceAccessToken(createAccessToken(user))).toThrow('facial');
  });
});
