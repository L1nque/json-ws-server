import fs from "fs";
import http from "http";
import { Server as SocketIOServer } from "socket.io";

import { Logger } from "../utils";
import { registerEvents } from "../events";
import { ServerConfig, RootConfig } from "../config";

/**
 * Creates and starts a mock WebSocket server using the provided configuration and events.
 *
 * @param {ServerConfig} config - The WebSocket server configuration.
 * @param {RootConfig["events"]} events - The list of event definitions to register on the server.
 * @param {string} configFilePath - Path to the configuration file (used for watch mode).
 * @param {boolean} watch - Whether to watch the configuration file for changes and restart on update.
 * @returns {{ server: http.Server, io: SocketIOServer }} The HTTP server and Socket.IO server instances.
 */
export function createServer(
  config: ServerConfig,
  events: RootConfig["events"],
  configFilePath: string,
  watch: boolean
) {
  const logger = createLogger(config);
  const server = http.createServer();
  const io = createSocketServer(server, config);

  registerEvents(io, events, logger, config.broadcastDefault ?? false);

  startHttpServer(server, config, logger);
  setupGracefulShutdown(server, io, logger);
  if (watch) watchConfigFile(configFilePath, logger);

  return { server, io };
}

/**
 * Creates a logger instance for the server.
 *
 * @param {ServerConfig} config - The server configuration.
 * @returns {Logger} Configured Logger instance.
 */
function createLogger(config: ServerConfig) {
  return new Logger({
    enabled: config.log ?? true,
    prefix: "[json-ws-server]"
  });
}

/**
 * Creates a Socket.IO server instance bound to the given HTTP server.
 *
 * @param {http.Server} server - The HTTP server instance.
 * @param {ServerConfig} config - The WebSocket server configuration.
 * @returns {SocketIOServer} Configured Socket.IO server instance.
 */
function createSocketServer(server: http.Server, config: ServerConfig) {
  return new SocketIOServer(server, {
    path: config.path || "/ws",
    cors: { origin: "*" }
  });
}

/**
 * Starts the HTTP server on the configured port.
 *
 * @param {http.Server} server - The HTTP server instance.
 * @param {ServerConfig} config - The WebSocket server configuration.
 * @param {Logger} logger - Logger instance for output.
 */
function startHttpServer(
  server: http.Server,
  config: ServerConfig,
  logger: Logger
) {
  server.listen(config.port, () => {
    logger.info(
      `Mock WS server running on ws://localhost:${config.port}${
        config.path || "/ws"
      }`
    );
  });
}

/**
 * Sets up graceful shutdown handling for the HTTP and WebSocket servers.
 * 
 * Listens for SIGINT and SIGTERM signals, cleans up resources, and exits.
 *
 * @param {http.Server} server - The HTTP server instance.
 * @param {SocketIOServer} io - The Socket.IO server instance.
 * @param {Logger} logger - Logger instance for output.
 */
function setupGracefulShutdown(
  server: http.Server,
  io: SocketIOServer,
  logger: Logger
) {
  const shutdown = async () => {
    logger.info("Shutting down server...");

    try {
      await closeSocketServer(io, logger);
      await closeHttpServer(server, logger);
    } catch (err) {
      logger.error("Error during shutdown:", err);
      process.exit(1);
    }

    if ((io as any).cleanup) {
      (io as any).cleanup();
    }

    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

/**
 * Closes the Socket.IO server if there are active connections.
 *
 * @param {SocketIOServer} io - The Socket.IO server instance.
 * @param {Logger} logger - Logger instance for output.
 * @returns {Promise<void>} Resolves when the server has closed.
 */
async function closeSocketServer(io: SocketIOServer, logger: Logger) {
  if (io.engine.clientsCount > 0) {
    await new Promise<void>((resolve, reject) => {
      io.close((err) => {
        if (err) reject(err);
        else {
          logger.info("Socket.IO server closed");
          resolve();
        }
      });
    });
  }
}

/**
 * Closes the HTTP server if it is currently listening.
 *
 * @param {http.Server} server - The HTTP server instance.
 * @param {Logger} logger - Logger instance for output.
 * @returns {Promise<void>} Resolves when the server has closed.
 */
async function closeHttpServer(server: http.Server, logger: Logger) {
  if (server.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  } else {
    logger.info("HTTP server not listening, skipping close.");
  }
}

/**
 * Watches the configuration file for changes and restarts the server when it changes.
 * 
 * In the current implementation, this simply exits the process with code 0.
 * It is expected that a process manager (like `nodemon`) or wrapper script restarts it.
 *
 * @param {string} configFilePath - Path to the configuration file.
 * @param {Logger} logger - Logger instance for output.
 */
function watchConfigFile(configFilePath: string, logger: Logger) {
  logger.info(`Watching config file for changes: ${configFilePath}`);
  fs.watch(configFilePath, (eventType: fs.WatchEventType, filename) => {
    if (eventType === "change") {
      logger.info(`Config file changed (${filename}). Restarting server...`);
      process.exit(0);
    }
  });
}
