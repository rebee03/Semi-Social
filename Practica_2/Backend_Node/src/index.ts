import dotenv from 'dotenv';
// Load environment variables before initializing components
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import router from './routes';
import db, { testDbConnection } from './config/db';

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Mount aggregate router
app.use('/', router);

// Global 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Ruta no encontrada',
    method: req.method,
    path: req.originalUrl
  });
});

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: 'Error interno del servidor',
    details: err.message || 'Error no especificado'
  });
});

// Start HTTP Server
app.listen(port, '0.0.0.0', async () => {
  console.log(`====================================================`);
  console.log(` TaskFlow + CloudDrive Node.js Backend (TypeScript) `);
  console.log(` Listening on port: ${port}                        `);
  console.log(` Status endpoint: http://0.0.0.0:${port}/health      `);
  console.log(`====================================================`);
  await testDbConnection();
});

