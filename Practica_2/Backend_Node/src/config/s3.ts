import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

const s3Config: any = {
  region: process.env.AWS_REGION || 'us-east-1'
};

// Only pass credentials if they are provided and are not placeholders
if (
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY &&
  !process.env.AWS_ACCESS_KEY_ID.startsWith('your_')
) {
  s3Config.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN || undefined
  };
}

const s3 = new S3Client(s3Config);

/**
 * Returns full URL for an S3 object key or passes through absolute URLs.
 */
export const getS3Url = (key: string | null): string | null => {
  if (!key) return null;
  if (key.startsWith('http://') || key.startsWith('https://')) return key;
  const bucket = process.env.AWS_BUCKET_NAME || 'practica2semi1b1s2026archivosg12';
  const region = process.env.AWS_REGION || 'us-east-1';
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
};

/**
 * Uploads a Multer file to AWS S3.
 */
export const uploadToS3 = async (file: Express.Multer.File, folder: string): Promise<string> => {
  const extension = file.originalname.split('.').pop() || 'dat';
  const filename = `${folder}/${Date.now()}_${Math.random().toString(36).substring(2, 11)}.${extension}`;

  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: filename,
    Body: file.buffer,
    ContentType: file.mimetype || 'application/octet-stream'
  };

  await s3.send(new PutObjectCommand(params));
  return filename;
};

/**
 * Uploads raw Buffer to AWS S3.
 */
export const uploadBufferToS3 = async (
  buffer: Buffer,
  originalFilename: string,
  mimetype: string,
  folder: string
): Promise<string> => {
  const extension = originalFilename.split('.').pop() || 'dat';
  const filename = `${folder}/${Date.now()}_${Math.random().toString(36).substring(2, 11)}.${extension}`;

  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: filename,
    Body: buffer,
    ContentType: mimetype || 'application/octet-stream'
  };

  await s3.send(new PutObjectCommand(params));
  return filename;
};

/**
 * Deletes an object from AWS S3.
 */
export const deleteFromS3 = async (key: string): Promise<void> => {
  if (!key || key.startsWith('http://') || key.startsWith('https://')) return;
  try {
    const params = {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key
    };
    await s3.send(new DeleteObjectCommand(params));
  } catch (error) {
    console.error(`Error deleting ${key} from S3:`, error);
  }
};

export default s3;
