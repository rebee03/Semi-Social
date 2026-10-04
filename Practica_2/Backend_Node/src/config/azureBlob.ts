import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';

const cleanEnv = (val?: string): string => {
  if (!val) return '';
  return val.trim().replace(/^["']|["']$/g, '');
};

const connectionString = cleanEnv(process.env.AZURE_STORAGE_CONNECTION_STRING);
const containerName = cleanEnv(process.env.AZURE_STORAGE_CONTAINER_NAME) || 'practica2semi1b1s2026archivosg12';

let containerClient: ContainerClient | null = null;

if (connectionString) {
  try {
    const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
    containerClient = blobServiceClient.getContainerClient(containerName);
    console.log(`[Azure Blob] Initialized container client for: ${containerName}`);
  } catch (error: any) {
    console.error(`[Azure Blob Init Error]:`, error.message);
  }
} else {
  console.log(`[Azure Blob] AZURE_STORAGE_CONNECTION_STRING not set. Using local/fallback mode.`);
}

export const uploadToAzureBlob = async (
  buffer: Buffer,
  originalFilename: string,
  mimeType: string = 'application/octet-stream',
  folder: string = 'uploads'
): Promise<string> => {
  if (containerClient) {
    try {
      const sanitizedName = originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const blobName = `${folder}/${Date.now()}_${sanitizedName}`;
      const blockBlobClient = containerClient.getBlockBlobClient(blobName);

      await blockBlobClient.uploadData(buffer, {
        blobHTTPHeaders: {
          blobContentType: mimeType
        }
      });

      console.log(`[Azure Blob Uploaded]: ${blockBlobClient.url}`);
      return blockBlobClient.url;
    } catch (error: any) {
      console.error(`[Azure Blob Upload Error]:`, error);
      throw error;
    }
  }

  return originalFilename;
};

export const deleteFromAzureBlob = async (blobUrlOrName: string): Promise<boolean> => {
  if (!containerClient || !blobUrlOrName) return false;
  try {
    let blobName = blobUrlOrName;
    if (blobUrlOrName.includes('.blob.core.windows.net/')) {
      const parts = blobUrlOrName.split('.blob.core.windows.net/')[1].split('/');
      parts.shift(); // remove container name
      blobName = parts.join('/');
    }
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.deleteIfExists();
    console.log(`[Azure Blob Deleted]: ${blobName}`);
    return true;
  } catch (error: any) {
    console.error(`[Azure Blob Delete Error]:`, error);
    return false;
  }
};
