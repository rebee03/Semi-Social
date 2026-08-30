import { Request, Response } from 'express';
import db from '../config/db';
import { uploadToS3, getS3Url } from '../config/s3';
import crypto from 'crypto';

const md5 = (text: string): string => crypto.createHash('md5').update(text).digest('hex');

const getUserId = (req: Request): any => {
  return req.headers['x-user-id'] || req.query.userId || req.body.userId;
};

// 1. Register User
export const register = async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, nombre, password, confirmPassword } = req.body;
    
    // Simple Validations
    if (!email || !nombre || !password || !confirmPassword) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Formato de correo electrónico no válido' });
    }

    // Validate password match
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Las contraseñas no coinciden' });
    }

    // Check unique email
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
    }

    let s3Key: string;

    if (req.file) {
      // Upload photo to S3 from file stream
      s3Key = await uploadToS3(req.file, 'Fotos_Perfil');
    } else if (req.body.foto_perfil) {
      // Decode Base64 string and mock standard multer file
      const base64Data = req.body.foto_perfil;
      const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      let buffer: Buffer;
      let mimetype = 'image/jpeg';
      let extension = 'jpg';
      
      if (matches && matches.length === 3) {
        mimetype = matches[1];
        extension = mimetype.split('/')[1] || 'jpg';
        buffer = Buffer.from(matches[2], 'base64');
      } else {
        buffer = Buffer.from(base64Data, 'base64');
      }

      const mockFile = {
        originalname: `upload.${extension}`,
        buffer: buffer,
        mimetype: mimetype
      } as Express.Multer.File;

      s3Key = await uploadToS3(mockFile, 'Fotos_Perfil');
    } else {
      return res.status(400).json({ error: 'La foto de perfil es obligatoria (debe ser archivo o string Base64)' });
    }

    // Hash password to MD5
    const hashedPassword = md5(password);

    // Insert into DB
    const result = await db.query(
      'INSERT INTO users (email, name, password_md5, profile_photo_url) VALUES ($1, $2, $3, $4) RETURNING id',
      [email, nombre, hashedPassword, s3Key]
    );

    res.status(201).json({
      message: 'Usuario registrado exitosamente',
      user: {
        id: result.rows[0].id,
        email,
        name: nombre,
        profile_photo_url: s3Key,
        profile_photo_url_full: getS3Url(s3Key)
      }
    });

  } catch (error: any) {
    console.error('Error in register controller:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: error.message });
  }
};

// 2. Login User
export const login = async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Correo y contraseña son requeridos' });
    }

    // Verify user exists
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const user = result.rows[0];

    // Verify password MD5
    const hashedPassword = md5(password);
    if (user.password_md5 !== hashedPassword) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    res.status(200).json({
      message: 'Login exitoso',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        profile_photo_url: user.profile_photo_url,
        profile_photo_url_full: getS3Url(user.profile_photo_url)
      }
    });

  } catch (error: any) {
    console.error('Error in login controller:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: error.message });
  }
};

// 3. Get User Profile
export const getProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query('SELECT id, email, name, profile_photo_url FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const user = result.rows[0];
    res.status(200).json({
      id: user.id,
      email: user.email,
      name: user.name,
      nombre: user.name,
      profile_photo_url: user.profile_photo_url,
      profile_photo_url_full: getS3Url(user.profile_photo_url)
    });

  } catch (error: any) {
    console.error('Error in getProfile controller:', error);
    res.status(500).json({ error: 'Error al obtener el perfil', details: error.message });
  }
};

// 4. Update User Profile
export const updateProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { nombre, name, password } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }
    if (!password) {
      return res.status(400).json({ error: 'Se requiere la contraseña actual para guardar los cambios' });
    }

    // Verify identity
    const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const user = result.rows[0];
    const hashedCurrentPassword = md5(password);
    if (user.password_md5 !== hashedCurrentPassword) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta. No se pueden guardar los cambios.' });
    }

    let s3Key = user.profile_photo_url;
    if (req.file) {
      s3Key = await uploadToS3(req.file, 'Fotos_Perfil');
    } else if (req.body.foto_perfil) {
      // Decode Base64 string and mock standard multer file
      const base64Data = req.body.foto_perfil;
      const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      let buffer: Buffer;
      let mimetype = 'image/jpeg';
      let extension = 'jpg';
      
      if (matches && matches.length === 3) {
        mimetype = matches[1];
        extension = mimetype.split('/')[1] || 'jpg';
        buffer = Buffer.from(matches[2], 'base64');
      } else {
        buffer = Buffer.from(base64Data, 'base64');
      }

      const mockFile = {
        originalname: `upload.${extension}`,
        buffer: buffer,
        mimetype: mimetype
      } as Express.Multer.File;

      s3Key = await uploadToS3(mockFile, 'Fotos_Perfil');
    }

    const updatedNombre = name || nombre || user.name;

    // Update DB
    await db.query(
      'UPDATE users SET name = $1, profile_photo_url = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [updatedNombre, s3Key, userId]
    );

    res.status(200).json({
      message: 'Perfil actualizado exitosamente',
      user: {
        id: user.id,
        email: user.email,
        name: updatedNombre,
        nombre: updatedNombre,
        profile_photo_url: s3Key,
        profile_photo_url_full: getS3Url(s3Key)
      }
    });

  } catch (error: any) {
    console.error('Error in updateProfile controller:', error);
    res.status(500).json({ error: 'Error al actualizar el perfil', details: error.message });
  }
};
