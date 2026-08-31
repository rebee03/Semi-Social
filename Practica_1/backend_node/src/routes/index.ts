import { Router } from 'express';
import multer from 'multer';
import { register, login, getProfile, updateProfile } from '../controllers/authController';
import { getMovies, createMovie } from '../controllers/movieController';
import { getPlaylist, addToPlaylist, removeFromPlaylist } from '../controllers/playlistController';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Health Check Routes
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', backend: 'node' });
});

router.get('/', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    backend: 'node', 
    message: 'Welcome to CloudCinema Node REST API (PostgreSQL TypeScript Edition)' 
  });
});

// Authentication & Profile Routes
router.post('/register', upload.single('foto_perfil'), register);
router.post('/login', login);
router.get('/profile', getProfile);
router.put('/profile', upload.single('foto_perfil'), updateProfile);

// Movies Catalog Route
router.get('/movies', getMovies);
router.post('/movies', upload.single('poster'), createMovie);

// Playlist Routes
router.get('/playlist', getPlaylist);
router.post('/playlist', addToPlaylist);
router.delete('/playlist', removeFromPlaylist);

export default router;
