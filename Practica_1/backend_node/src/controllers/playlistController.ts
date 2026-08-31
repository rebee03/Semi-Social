import { Request, Response } from 'express';
import db from '../config/db';
import { getS3Url } from '../config/s3';

const getUserId = (req: Request): any => {
  return req.headers['x-user-id'] || req.query.userId || req.body.userId;
};

// 1. Get Playlist
export const getPlaylist = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'Se requiere el ID de usuario (userId)' });
    }

    const result = await db.query(
      `SELECT m.*, p.added_at 
       FROM playlist p 
       JOIN movies m ON p.movie_id = m.id 
       WHERE p.user_id = $1 
       ORDER BY p.added_at DESC`,
      [userId]
    );

    const formattedPlaylist = result.rows.map(movie => ({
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
      status: movie.status,
      added_at: movie.added_at
    }));

    res.status(200).json(formattedPlaylist);

  } catch (error: any) {
    console.error('Error in getPlaylist controller:', error);
    res.status(500).json({ error: 'Error al obtener la lista de reproducción', details: error.message });
  }
};

// 2. Add Movie to Playlist
export const addToPlaylist = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const { movieId } = req.body;

    if (!userId || !movieId) {
      return res.status(400).json({ error: 'Se requieren userId y movieId' });
    }

    // Check if movie exists
    const movieResult = await db.query('SELECT id, status FROM movies WHERE id = $1', [movieId]);
    if (movieResult.rows.length === 0) {
      return res.status(404).json({ error: 'Película no encontrada' });
    }

    // Requirement: movie must be "DISPONIBLE" to add to playlist
    if (movieResult.rows[0].status.toUpperCase() !== 'DISPONIBLE') {
      return res.status(400).json({ error: 'No se puede agregar a la lista de reproducción una película en estado "PROXIMO_ESTRENO"' });
    }

    // Check if already in playlist
    const existing = await db.query('SELECT user_id FROM playlist WHERE user_id = $1 AND movie_id = $2', [userId, movieId]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'La película ya está en tu lista de reproducción' });
    }

    // Insert into playlist
    await db.query('INSERT INTO playlist (user_id, movie_id) VALUES ($1, $2)', [userId, movieId]);

    res.status(201).json({ message: 'Película agregada exitosamente a la lista de reproducción' });

  } catch (error: any) {
    console.error('Error in addToPlaylist controller:', error);
    res.status(500).json({ error: 'Error al agregar la película a la lista de reproducción', details: error.message });
  }
};

// 3. Remove Movie from Playlist
export const removeFromPlaylist = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = getUserId(req);
    const movieId = req.query.movieId || req.body.movieId;

    if (!userId || !movieId) {
      return res.status(400).json({ error: 'Se requieren userId y movieId' });
    }

    const result = await db.query('DELETE FROM playlist WHERE user_id = $1 AND movie_id = $2', [userId, movieId]);
    
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'La película no se encontraba en la lista de reproducción' });
    }

    res.status(200).json({ message: 'Película eliminada exitosamente de la lista de reproducción' });

  } catch (error: any) {
    console.error('Error in removeFromPlaylist controller:', error);
    res.status(500).json({ error: 'Error al eliminar la película de la lista de reproducción', details: error.message });
  }
};
