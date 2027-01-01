import { createApp } from './app.js';
import { log } from './utils/logger.js';

// Entry point: always starts the server (no "run directly" detection, so it behaves the same on Windows, macOS and Linux).
const app = createApp();
app.server.keepAliveTimeout = 65000;
app.server.headersTimeout = 66000;
app.server.on('error', e => { log.error(e.code === 'EADDRINUSE' ? `Port ${app.cfg.port} is already in use — set another with PORT=4000` : e.message); process.exit(1); });
app.ready.then(n => {
  if (n) log.info(`restored ${n} saved table(s)`);
  app.server.listen(app.cfg.port, () => log.info(`Kachuful running → http://localhost:${app.cfg.port}${app.manager.store ? ' (tables are saved)' : ' (tables kept in memory only)'}`));
});

const stop = () => { log.info('shutting down'); app.close().then(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
