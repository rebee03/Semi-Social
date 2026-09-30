import { Router } from 'express';
import multer from 'multer';
import {
  getFiles,
  getFileById,
  uploadFile,
  getFileContent,
  deleteFile
} from '../controllers/fileController';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit for files
});

router.get('/', getFiles);
router.get('/:id', getFileById);
router.get('/:id/content', getFileContent);
router.post('/', upload.single('file'), uploadFile);
router.post('/upload', upload.single('file'), uploadFile);
router.delete('/:id', deleteFile);

export default router;
