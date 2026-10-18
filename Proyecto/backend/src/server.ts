import { createServer } from 'node:http';
import { app } from './app';
import { closePool } from './database/pool';
import { env } from './config/env';
import { registerChatGateway } from './realtime/chat.gateway';

const httpServer = createServer(app);
const io = registerChatGateway(httpServer);

httpServer.listen(env.PORT, env.HOST, () => {
  console.log(`Semi-Social backend escuchando en http://${env.HOST}:${env.PORT}`);
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`Recibida senal ${signal}; cerrando recursos...`);

  await new Promise<void>((resolve) => {
    io.close(() => resolve());
  });
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => (error ? reject(error) : resolve()));
  });
  await closePool();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
