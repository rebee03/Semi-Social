import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler } from '../../utils/http';
import { localImageStorage } from './local-adapters';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    callback(null, /^image\/(jpeg|png|gif|webp)$/.test(file.mimetype));
  }
});

router.post('/upload', requireAuth, upload.single('file'), asyncHandler(async (request, response) => {
  if (!request.file) {
    throw new AppError(400, 'Debes adjuntar un archivo de imagen en el campo file', 'IMAGE_REQUIRED');
  }

  const category = request.body.category === 'profile' ? 'profile' : 'post';
  const stored = await localImageStorage.save({
    ownerId: request.authUser?.id as string,
    category,
    filename: request.file.originalname,
    data: request.file.buffer
  });

  response.status(201).json({
    ...stored,
    url: `/media/${stored.key}`,
    provider: 'local-adapter'
  });
}));

export { router as mediaRouter };
