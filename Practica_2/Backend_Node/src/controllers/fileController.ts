import { Request, Response } from 'express';
import db from '../config/db';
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

    return res.status(200).json(result.rows);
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

    return res.status(200).json(result.rows[0]);
  } catch (error: any) {
    console.error('Error in getFileById controller:', error);
    return res.status(500).json({ error: 'Error al obtener el archivo', details: error.message });
  }
};

// 3. Upload / Register File
export const uploadFile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    let originalName: string = '';
    let fileType: string = '';
    let fileSize: number = 0;
    let fileUrl: string = '';

    if (req.file) {
      originalName = req.file.originalname;
      fileType = req.file.mimetype || 'application/octet-stream';
      fileSize = req.file.size;
      fileUrl = req.file.originalname;
    } else {
      const { filename, original_name, file_type, file_content, file_url, file_size } = req.body;
      originalName = filename || original_name || `document_${Date.now()}.txt`;
      fileType = file_type || 'text/plain';
      fileSize = file_size || (file_content ? Buffer.byteLength(file_content, 'utf8') : 0);
      fileUrl = file_url || file_content || originalName;
    }

    const filename = originalName;

    // Save record to DB
    const result = await db.query(
      'INSERT INTO files (user_id, filename, original_name, file_type, file_url, file_size) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [userId, filename, originalName, fileType, fileUrl, fileSize]
    );

    const savedFile = result.rows[0];

    return res.status(201).json({
      message: 'Archivo cargado exitosamente',
      file: savedFile
    });
  } catch (error: any) {
    console.error('Error in uploadFile controller:', error);
    return res.status(500).json({ error: 'Error al cargar el archivo', details: error.message });
  }
};

// 4. View File Details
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

    return res.status(200).json({
      ...file,
      view_url: file.file_url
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

    const result = await db.query('DELETE FROM files WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    return res.status(200).json({
      message: 'Archivo eliminado exitosamente',
      id: parseInt(String(id), 10)
    });
  } catch (error: any) {
    console.error('Error in deleteFile controller:', error);
    return res.status(500).json({ error: 'Error al eliminar el archivo', details: error.message });
  }
};
