import http from "http";
import { Server as SocketIOServer } from "socket.io";

import { Logger } from "./utils";
import { registerEvents } from "./events";
import { ServerConfig, RootConfig } from "./config";


export function createServer(config: ServerConfig, events: RootConfig["events"]) {
  const server = http.createServer();
  const io = new SocketIOServer(server, { 
    path: config.path || "/ws",
    cors: { origin: "*" }
  });

  const logger = new Logger({
    enabled: config.log ?? true,
    prefix: "[json-ws-server]"
  });

  registerEvents(io, events, logger, config.broadcastDefault ?? false);

  server.listen(config.port, () => {
    logger.info(`Mock WS server running on ws://localhost:${config.port}${config.path || "/ws"}`);
  });

  // Handle graceful shutdown
  const gracefulShutdown = () => {
    logger.info("Shutting down server...");

    io.close(() => {
      logger.info("Socket.IO server closed");
    });
    
    server.close(() => {
      logger.info("HTTP server closed");
      process.exit(0);
    });
    
    // Force close after 5 seconds if graceful shutdown fails
    setTimeout(() => {
      logger.warn("Force closing server");
      process.exit(1);
    }, 5000);
  };

  process.on("SIGINT", gracefulShutdown);
  process.on("SIGTERM", gracefulShutdown);
}