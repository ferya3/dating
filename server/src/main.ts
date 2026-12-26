import { buildApp, cleanup } from './app.ts';
import { config } from './config.ts';
import { pool } from './db.ts';

const app = await buildApp({ logger: true });
const job = () => cleanup().catch((e) => app.log.error(e, 'cleanup failed'));
job();
setInterval(job, 3_600_000).unref();
await app.listen({ port: config.port, host: config.host });

for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, async () => { await app.close(); await pool.end(); process.exit(0); });
