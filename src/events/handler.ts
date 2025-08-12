import { Server as SocketIOServer, Socket } from "socket.io";

import { Logger } from "../utils";
import { buildPayload } from "./parser";


export interface EventDefinition {
  name?: string;
  trigger: "onConnect" | "onMessage" | "interval";
  match?: Record<string, any>;
  payload: any;
  reply?: boolean;
  broadcast?: boolean;
  intervalMs?: number;
}

export function registerEvents(
  io: SocketIOServer,
  events: EventDefinition[],
  logger: Logger,
  broadcastDefault: boolean
) {
  const intervals: NodeJS.Timeout[] = [];

  const onConnectEvents = events.filter((e) => e.trigger === "onConnect");
  const onMessageEvents = events.filter((e) => e.trigger === "onMessage");
  const intervalEvents = events.filter((e) => e.trigger === "interval");


  io.on("connection", (socket: Socket) => {
    logger.info(`Client connected: ${socket.id}`);

    // register the onConnected events
    for (const event of onConnectEvents) {
      const payload = buildPayload(event.payload);
      socket.emit(payload.event || event.name || "unnamed-event", payload);
      logger.log(`→ [${event.name || "unnamed-event"}] to ${socket.id}`, payload);
    }

    // register all other events
    socket.onAny((eventName, params) => {
      logger.log(`← ${eventName} from ${socket.id}`, params);

      for (const event of onMessageEvents) {
        const match = event.match || {};
        const matches = Object.entries(match).every(([key, val]) => {
            if (key === "event") {
              return val === eventName;
            }
            return params?.[key] === val;
        });

        if (matches) {
          const payload = buildPayload(event.payload, params);

          if (event.broadcast || (!event.reply && broadcastDefault)) {
            socket.broadcast.emit(payload.event || event.name || eventName, payload);
            logger.log(`→ [${event.name || eventName}] broadcast`, payload);
          } else {
            socket.emit(payload.event || event.name || eventName, payload);
            logger.log(`→ [${event.name || eventName}] reply to ${socket.id}`, payload);
          }
        }
      }
    });

    socket.on("disconnect", () => {
      logger.info(`Client disconnected: ${socket.id}`);
    });
  });

  // TODO: default intervalMS to 5000
  for (const event of intervalEvents) {
    if (!event.intervalMs) {
      logger.warn(`Interval event "${event.name}" has no intervalMs, skipping`);
      continue;
    }

    // emit interval based events
    const interval = setInterval(() => {
      const payload = buildPayload(event.payload);
      io.emit(payload.event || event.name || "unnamed-interval-event", payload);
      logger.log(`→ [${event.name || "unnamed-interval-event"}] interval`, payload);
    }, event.intervalMs);
    
    intervals.push(interval);
  }

  // Cleanup function
  const cleanup = () => {
    intervals.forEach(clearInterval);
    logger.info(`Cleared ${intervals.length} intervals`);
  };

  // Expose cleanup function on the io instance for server shutdown
  (io as any).cleanup = cleanup;

  // Also handle process signals here for immediate cleanup
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}