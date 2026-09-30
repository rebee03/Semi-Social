import { Request, Response } from 'express';
import db from '../config/db';
import { uploadToS3, uploadBufferToS3, getS3Url, deleteFromS3 } from '../config/s3';
import { getUserId } from './authController';

// 1. Get all files for a user
export const getFiles = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query(
      'SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
      [userId]
    );

    const formattedFiles = result.rows.map((file) => ({
      ...file,
      file_url_full: getS3Url(file.file_url)
    }));

    return res.status(200).json(formattedFiles);
  } catch (error: any) {
    console.error('Error in getFiles controller:', error);
    return res.status(500).json({ error: 'Error al obtener los archivos', details: error.message });
  }
};

// 2. Get file by ID
export const getFileById = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query(
      'SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    const file = result.rows[0];
    return res.status(200).json({
      ...file,
      file_url_full: getS3Url(file.file_url)
    });
  } catch (error: any) {
    console.error('Error in getFileById controller:', error);
    return res.status(500).json({ error: 'Error al obtener el archivo', details: error.message });
  }
};

// 3. Upload File (Supports Multipart or Base64 / Text Content)
export const uploadFile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    let s3Key: string = '';
    let originalName: string = '';
    let fileType: string = '';
    let fileSize: number = 0;

    if (req.file) {
      // Handle standard Multer file upload
      originalName = req.file.originalname;
      fileType = req.file.mimetype || 'application/octet-stream';
      fileSize = req.file.size;
      s3Key = await uploadToS3(req.file, 'Archivos');
    } else if (req.body.file_base64 || req.body.file || req.body.file_content) {
      // Handle Base64 / Text content from JSON
      const rawContent = req.body.file_base64 || req.body.file || req.body.file_content;
      originalName = req.body.filename || req.body.original_name || `document_${Date.now()}.txt`;
      fileType = req.body.file_type || req.body.mimetype || 'text/plain';

      let buffer: Buffer;
      if (typeof rawContent === 'string' && rawContent.startsWith('data:')) {
        const matches = rawContent.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          fileType = matches[1];
          buffer = Buffer.from(matches[2], 'base64');
        } else {
          buffer = Buffer.from(rawContent, 'utf-8');
        }
      } else if (typeof rawContent === 'string' && req.body.is_base64) {
        buffer = Buffer.from(rawContent, 'base64');
      } else {
        buffer = Buffer.from(rawContent, 'utf-8');
      }

      fileSize = buffer.length;
      s3Key = await uploadBufferToS3(buffer, originalName, fileType, 'Archivos');
    } else {
      return res.status(400).json({ error: 'Debe proporcionar un archivo (multipart) o contenido en Base64/Texto' });
    }

    const filename = originalName;

    // Save record to DB
    const result = await db.query(
      'INSERT INTO files (user_id, filename, original_name, file_type, file_url, file_size) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [userId, filename, originalName, fileType, s3Key, fileSize]
    );

    const savedFile = result.rows[0];

    return res.status(201).json({
      message: 'Archivo cargado exitosamente',
      file: {
        ...savedFile,
        file_url_full: getS3Url(savedFile.file_url)
      }
    });
  } catch (error: any) {
    console.error('Error in uploadFile controller:', error);
    return res.status(500).json({ error: 'Error al cargar el archivo', details: error.message });
  }
};

// 4. View File Details / Link
export const getFileContent = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query(
      'SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    const file = result.rows[0];
    const fullUrl = getS3Url(file.file_url);

    return res.status(200).json({
      ...file,
      file_url_full: fullUrl,
      view_url: fullUrl
    });
  } catch (error: any) {
    console.error('Error in getFileContent controller:', error);
    return res.status(500).json({ error: 'Error al visualizar el archivo', details: error.message });
  }
};

// 5. Delete File
export const deleteFile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query('SELECT file_url FROM files WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    const fileKey = result.rows[0].file_url;

    // Delete from DB
    await db.query('DELETE FROM files WHERE id = $1 AND user_id = $2', [id, userId]);

    // Attempt to delete from S3
    if (fileKey) {
      await deleteFromS3(fileKey);
    }

    return res.status(200).json({
      message: 'Archivo eliminado exitosamente',
      id: parseInt(id, 10)
    });
  } catch (error: any) {
    console.error('Error in deleteFile controller:', error);
    return res.status(500).json({ error: 'Error al eliminar el archivo', details: error.message });
  }
};
