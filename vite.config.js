import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Serves the files in /api during `npm run dev` and `npm run preview`,
// the same way Vercel serves them in production.
function localApi() {
  const mount = (server, load) => {
    server.middlewares.use('/api', async (req, res, next) => {
      const name = (req.url || '').split('?')[0].replace(/^\/+/, '');
      if (!/^[a-z]+$/.test(name)) return next();
      try {
        const mod = await load(`/api/${name}.js`);
        await mod.default(req, res);
      } catch (e) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: `No API route: ${name}` }));
      }
    });
  };
  return {
    name: 'local-api',
    configureServer(server) {
      mount(server, (p) => server.ssrLoadModule(p));
    },
    configurePreviewServer(server) {
      mount(server, (p) => import(new URL('.' + p, import.meta.url).href));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.SARVAM_API_KEY) process.env.SARVAM_API_KEY = env.SARVAM_API_KEY;
  return {
    plugins: [react(), localApi(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  };
});
