import { loadConfig } from "./config.js";
import { buildServer } from "./server.js";

async function main() {
  const config = loadConfig();
  const { app, state, redis } = await buildServer(config, {
    enableLogger: true,
  });

  if (redis) {
    try {
      await redis.connect();
    } catch {
      app.log.warn("Continuing without active Redis connection (local skeleton)");
    }
  }

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    state.maintenanceMode = true;
    app.log.info({ signal }, "Graceful shutdown initiated; draining connections");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));

  await app.listen({ host: config.API_HOST, port: config.API_PORT });
}

main().catch((err) => {
  console.error("Failed to start API server:", err);
  process.exit(1);
});
