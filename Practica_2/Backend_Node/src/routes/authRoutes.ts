import { Router } from 'express';
import multer from 'multer';
import { register, login, getProfile, updateProfile } from '../controllers/authController';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

router.post('/register', upload.single('foto_perfil'), register);
router.post('/login', login);
router.get('/profile', getProfile);
router.put('/profile', upload.single('foto_perfil'), updateProfile);

export default router;
