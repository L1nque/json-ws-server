import { Logger } from "./utils";
import { loadConfig } from "./config";
import { createServer } from "./server";


const configPath = process.argv[2] || "events.json";

try {
  const { config, events } = loadConfig(configPath);
  createServer(config, events, configPath, false);
} catch (err) {
  const logger = new Logger({ enabled: true, prefix: "[json-ws-server]" });
  logger.error("Failed to start server:", err);
  process.exit(1);
}