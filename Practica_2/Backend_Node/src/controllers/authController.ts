import { Request, Response } from 'express';
import db from '../config/db';
import { uploadToS3, uploadBufferToS3, getS3Url } from '../config/s3';
import crypto from 'crypto';

const md5 = (text: string): string => crypto.createHash('md5').update(text).digest('hex');

export const getUserId = (req: Request): any => {
  return req.headers['x-user-id'] || req.query.userId || req.body.userId;
};

// 1. Register User
export const register = async (req: Request, res: Response): Promise<any> => {
  try {
    const { username, email, password, confirmPassword } = req.body;

    // Validate presence of fields
    if (!username || !email || !password || !confirmPassword) {
      return res.status(400).json({ error: 'Todos los campos son requeridos (username, email, password, confirmPassword)' });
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

    // Check unique username
    const existingUsername = await db.query('SELECT id FROM users WHERE username = $1', [username]);
    if (existingUsername.rows.length > 0) {
      return res.status(400).json({ error: 'El nombre de usuario ya está en uso' });
    }

    // Check unique email
    const existingEmail = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingEmail.rows.length > 0) {
      return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
    }

    let s3Key: string = '';

    if (req.file) {
      // Upload photo to S3 from multipart file
      s3Key = await uploadToS3(req.file, 'Fotos_Perfil');
    } else if (req.body.foto_perfil) {
      // Handle Base64 string if sent via JSON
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

      s3Key = await uploadBufferToS3(buffer, `profile.${extension}`, mimetype, 'Fotos_Perfil');
    } else {
      return res.status(400).json({ error: 'La foto de perfil es obligatoria (debe ser un archivo o string Base64)' });
    }

    // Hash password to MD5
    const hashedPassword = md5(password);

    // Insert into DB
    const result = await db.query(
      'INSERT INTO users (username, email, password_md5, profile_photo_url) VALUES ($1, $2, $3, $4) RETURNING id, created_at',
      [username, email, hashedPassword, s3Key]
    );

    const insertedUser = result.rows[0];

    return res.status(201).json({
      message: 'Usuario registrado exitosamente',
      user: {
        id: insertedUser.id,
        username,
        email,
        profile_photo_url: s3Key,
        profile_photo_url_full: getS3Url(s3Key),
        created_at: insertedUser.created_at
      }
    });
  } catch (error: any) {
    console.error('Error in register controller:', error);
    return res.status(500).json({ error: 'Error interno del servidor', details: error.message });
  }
};

// 2. Login User
export const login = async (req: Request, res: Response): Promise<any> => {
  try {
    const { username, email, username_or_email, password } = req.body;
    const identifier = username || email || username_or_email;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Nombre de usuario/correo y contraseña son requeridos' });
    }

    // Search by username or email
    const result = await db.query(
      'SELECT * FROM users WHERE username = $1 OR email = $1',
      [identifier]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const user = result.rows[0];

    // Verify password MD5
    const hashedPassword = md5(password);
    if (user.password_md5 !== hashedPassword) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    return res.status(200).json({
      message: 'Login exitoso',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        profile_photo_url: user.profile_photo_url,
        profile_photo_url_full: getS3Url(user.profile_photo_url)
      }
    });
  } catch (error: any) {
    console.error('Error in login controller:', error);
    return res.status(500).json({ error: 'Error interno del servidor', details: error.message });
  }
};

// 3. Get User Profile
export const getProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId en headers, query o body)' });
    }

    const result = await db.query(
      'SELECT id, username, email, profile_photo_url, created_at, updated_at FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const user = result.rows[0];
    return res.status(200).json({
      id: user.id,
      username: user.username,
      email: user.email,
      profile_photo_url: user.profile_photo_url,
      profile_photo_url_full: getS3Url(user.profile_photo_url),
      created_at: user.created_at,
      updated_at: user.updated_at
    });
  } catch (error: any) {
    console.error('Error in getProfile controller:', error);
    return res.status(500).json({ error: 'Error al obtener el perfil', details: error.message });
  }
};

// 4. Update User Profile
export const updateProfile = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { username, current_password, new_password } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const user = result.rows[0];

    // Check username uniqueness if changing
    if (username && username !== user.username) {
      const existing = await db.query('SELECT id FROM users WHERE username = $1 AND id != $2', [username, userId]);
      if (existing.rows.length > 0) {
        return res.status(400).json({ error: 'El nombre de usuario ya está en uso' });
      }
    }

    let passwordToSave = user.password_md5;
    if (new_password) {
      if (!current_password) {
        return res.status(400).json({ error: 'Se requiere la contraseña actual para cambiar la contraseña' });
      }
      if (user.password_md5 !== md5(current_password)) {
        return res.status(401).json({ error: 'La contraseña actual es incorrecta' });
      }
      passwordToSave = md5(new_password);
    }

    let s3Key = user.profile_photo_url;
    if (req.file) {
      s3Key = await uploadToS3(req.file, 'Fotos_Perfil');
    } else if (req.body.foto_perfil) {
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

      s3Key = await uploadBufferToS3(buffer, `profile.${extension}`, mimetype, 'Fotos_Perfil');
    }

    const updatedUsername = username || user.username;

    await db.query(
      'UPDATE users SET username = $1, password_md5 = $2, profile_photo_url = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4',
      [updatedUsername, passwordToSave, s3Key, userId]
    );

    return res.status(200).json({
      message: 'Perfil actualizado exitosamente',
      user: {
        id: user.id,
        username: updatedUsername,
        email: user.email,
        profile_photo_url: s3Key,
        profile_photo_url_full: getS3Url(s3Key)
      }
    });
  } catch (error: any) {
    console.error('Error in updateProfile controller:', error);
    return res.status(500).json({ error: 'Error al actualizar el perfil', details: error.message });
  }
};
