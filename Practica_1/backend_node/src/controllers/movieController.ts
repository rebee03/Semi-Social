import { Request, Response } from 'express';
import db from '../config/db';
import { uploadToS3, getS3Url } from '../config/s3';

// Get Movies Catalog
export const getMovies = async (req: Request, res: Response): Promise<any> => {
  try {
    const result = await db.query('SELECT * FROM movies');
    
    // Format movies mapping for frontend compatibility
    const formattedMovies = result.rows.map(movie => ({
      id: movie.id,
      titulo: movie.title,
      title: movie.title,
      director: movie.director,
      anio: movie.release_year,
      release_year: movie.release_year,
      poster: movie.poster_url,
      poster_url: getS3Url(movie.poster_url),
      url_contenido: movie.content_url,
      content_url: movie.content_url,
      estado: movie.status,
      status: movie.status
    }));

    res.status(200).json(formattedMovies);
  } catch (error: any) {
    console.error('Error in getMovies controller:', error);
    res.status(500).json({ error: 'Error al obtener las películas', details: error.message });
  }
};

// Create / Upload Movie
export const createMovie = async (req: Request, res: Response): Promise<any> => {
  try {
    const { title, titulo, director, release_year, anio, content_url, url_contenido, status, estado } = req.body;
    
    const finalTitle = title || titulo;
    const finalYear = parseInt(release_year || anio);
    const finalUrl = content_url || url_contenido;
    const finalStatus = (status || estado || 'DISPONIBLE').toUpperCase();
    
    if (!finalTitle || !director || isNaN(finalYear) || !finalUrl) {
      return res.status(400).json({ error: 'Campos requeridos faltantes: title, director, release_year, content_url' });
    }

    if (finalStatus !== 'DISPONIBLE' && finalStatus !== 'PROXIMO_ESTRENO') {
      return res.status(400).json({ error: 'Status debe ser DISPONIBLE o PROXIMO_ESTRENO' });
    }

    let s3Key: string;
    if (req.file) {
      // Upload photo to S3 from file stream
      s3Key = await uploadToS3(req.file, 'Fotos_Peliculas');
    } else if (req.body.poster) {
      // Decode Base64 string and mock standard multer file
      const base64Data = req.body.poster;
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
        originalname: `poster.${extension}`,
        buffer: buffer,
        mimetype: mimetype
      } as Express.Multer.File;

      s3Key = await uploadToS3(mockFile, 'Fotos_Peliculas');
    } else {
      return res.status(400).json({ error: 'El poster de la película es obligatorio (debe ser un archivo o string Base64 en el campo "poster")' });
    }

    const result = await db.query(
      'INSERT INTO movies (title, director, release_year, poster_url, content_url, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [finalTitle, director, finalYear, s3Key, finalUrl, finalStatus]
    );

    res.status(201).json({
      message: 'Película agregada exitosamente',
      movie: {
        id: result.rows[0].id,
        title: finalTitle,
        director,
        release_year: finalYear,
        poster_url: getS3Url(s3Key),
        content_url: finalUrl,
        status: finalStatus
      }
    });

  } catch (error: any) {
    console.error('Error in createMovie controller:', error);
    res.status(500).json({ error: 'Error al agregar la película', details: error.message });
  }
};
