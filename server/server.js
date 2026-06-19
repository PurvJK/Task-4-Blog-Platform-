import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { authRouter } from './routes/auth.js';
import { postsRouter } from './routes/posts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDirectory = path.resolve(__dirname, '..');
const envPath = path.resolve(rootDirectory, '.env');

dotenv.config({ path: envPath });

const distDirectory = path.join(rootDirectory, 'dist');

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'inkline-blog-platform-api' });
});

app.use('/api/auth', authRouter);
app.use('/api/posts', postsRouter);

if (fs.existsSync(distDirectory)) {
  app.use(express.static(distDirectory));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDirectory, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
});

function listenWithFallback(currentPort, attemptsLeft = 5) {
  const server = app.listen(currentPort, () => {
    console.log(`Inkline API listening on port ${currentPort}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' && attemptsLeft > 0) {
      const nextPort = currentPort + 1;
      console.warn(`Port ${currentPort} is busy, retrying on ${nextPort}`);
      server.close(() => {
        listenWithFallback(nextPort, attemptsLeft - 1);
      });
      return;
    }

    console.error('Failed to start server', error);
    process.exit(1);
  });
}

async function startServer() {
  await connectDatabase();
  listenWithFallback(port);
}

startServer().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
