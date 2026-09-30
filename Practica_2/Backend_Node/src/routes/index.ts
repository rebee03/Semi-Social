import { Router } from 'express';
import authRoutes from './authRoutes';
import taskRoutes from './taskRoutes';
import fileRoutes from './fileRoutes';

const router = Router();

// Health Check & Root Info Routes
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    backend: 'node',
    runtime: 'Node.js (TypeScript Express)',
    timestamp: new Date().toISOString()
  });
});

router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    backend: 'node',
    app: 'TaskFlow + CloudDrive REST API',
    version: '1.0.0',
    endpoints: {
      health: 'GET /health',
      auth: ['POST /register', 'POST /login', 'GET /profile', 'PUT /profile'],
      tasks: ['GET /tasks', 'POST /tasks', 'GET /tasks/:id', 'PUT /tasks/:id', 'PATCH /tasks/:id/complete', 'DELETE /tasks/:id'],
      files: ['GET /files', 'POST /files', 'GET /files/:id', 'GET /files/:id/content', 'DELETE /files/:id']
    }
  });
});

// Authentication routes (accessible at /register, /login, /profile or /auth/...)
router.use('/', authRoutes);
router.use('/auth', authRoutes);

// Tasks routes (accessible at /tasks)
router.use('/tasks', taskRoutes);

// Files routes (accessible at /files)
router.use('/files', fileRoutes);

export default router;
