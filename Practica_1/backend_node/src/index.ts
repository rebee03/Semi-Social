import dotenv from 'dotenv';
// Load environment variables before importing other modules
dotenv.config();

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import router from './routes';

const app = express();
const port = process.env.PORT || 3000;

// Middlwares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Aggregate router mount
app.use('/', router);

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Error no manejado en el servidor', 
    details: err.message 
  });
});

// Start Server
app.listen(port, () => {
  console.log(`Node.js REST API (TypeScript) server is running on port ${port}`);
});
