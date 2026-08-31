import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3Config: any = {
  region: process.env.AWS_REGION || 'us-east-1'
};

// Only pass credentials if they are provided and are not placeholders
if (process.env.AWS_ACCESS_KEY_ID && 
    process.env.AWS_SECRET_ACCESS_KEY && 
    !process.env.AWS_ACCESS_KEY_ID.startsWith('your_')) {
  s3Config.credentials = {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN || undefined
  };
}

const s3 = new S3Client(s3Config);

export const getS3Url = (key: string | null): string | null => {
  if (!key) return null;
  if (key.startsWith('http://') || key.startsWith('https://')) return key;
  return `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;
};

export const uploadToS3 = async (file: Express.Multer.File, folder: string): Promise<string> => {
  const extension = file.originalname.split('.').pop() || 'jpg';
  const filename = `${folder}/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${extension}`;
  
  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: filename,
    Body: file.buffer,
    ContentType: file.mimetype
  };

  await s3.send(new PutObjectCommand(params));
  return filename;
};

export default s3;
