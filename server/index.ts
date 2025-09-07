import express from 'express';
import { createServer as createViteServer } from 'vite';
import routes from './routes.js';

const app = express();
const port = 5000;

app.use(express.json({ limit: '50mb' })); // For audio data
app.use(express.urlencoded({ extended: true }));

// API routes
app.use(routes);

async function createServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
    root: './client',
    resolve: {
      alias: {
        '@': '/client/src',
        '@shared': '/shared',
        '@assets': '/attached_assets',
      },
    },
  });

  app.use(vite.ssrFixStacktrace);
  app.use(vite.middlewares);

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch(console.error);