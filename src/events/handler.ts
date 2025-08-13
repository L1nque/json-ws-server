import { Server as SocketIOServer, Socket } from "socket.io";

import { Logger } from "../utils";
import { buildPayload } from "./parser";

/**
 * Defines a WebSocket event with its trigger and associated payload.
 */
export interface EventDefinition {
  /** Optional event name for identification and logging */
  name?: string;
  /** Event trigger type */
  trigger: "onConnect" | "onMessage" | "interval";
  /** Criteria to match incoming messages (required for 'onMessage' events) */
  match?: Record<string, any>;
  /** Payload data to send when the event is triggered */
  payload: any;
  /** Whether to reply only to the sender (default: false) */
  reply?: boolean;
  /** Whether to broadcast the event to all clients (default: false) */
  broadcast?: boolean;
  /** Interval in milliseconds for 'interval' triggered events */
  intervalMs?: number;
}

/**
 * Registers event handlers on the Socket.IO server according to event definitions.
 *
 * @param io - The Socket.IO server instance
 * @param events - List of event definitions to register
 * @param logger - Logger instance for logging event activity
 * @param broadcastDefault - Default broadcast behavior for events without explicit flags
 */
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

    registerOnConnect(socket, onConnectEvents, logger);
    registerOnMessage(socket, onMessageEvents, broadcastDefault, logger);

    socket.on("disconnect", () => {
      logger.info(`Client disconnected: ${socket.id}`);
    });
  });

  registerIntervalEvents(io, intervalEvents, logger, intervals);

  // Expose cleanup method on io for clearing intervals on shutdown
  (io as any).cleanup = () => intervals.forEach((interval) => clearInterval(interval));
}

/**
 * Emits all 'onConnect' events to the newly connected client.
 *
 * @param socket - The client socket instance
 * @param events - Array of 'onConnect' event definitions
 * @param logger - Logger instance
 */
function registerOnConnect(
  socket: Socket,
  events: EventDefinition[],
  logger: Logger
) {
  for (const event of events) {
    const payload = buildPayload(event.payload);
    const eventName = payload.event || event.name || "unnamed-event";
    socket.emit(eventName, payload);
    logger.log(`→ [${eventName}] to ${socket.id}`, payload);
  }
}

/**
 * Registers a generic listener on the socket for all incoming messages,
 * matches events based on criteria, and replies or broadcasts accordingly.
 *
 * @param socket - The client socket instance
 * @param events - Array of 'onMessage' event definitions
 * @param broadcastDefault - Default broadcast behavior
 * @param logger - Logger instance
 */
function registerOnMessage(
  socket: Socket,
  events: EventDefinition[],
  broadcastDefault: boolean,
  logger: Logger
) {
  socket.onAny((eventName, params) => {
    logger.log(`← ${eventName} from ${socket.id}`, params);

    for (const event of events) {
      if (!doesMessageMatch(event, eventName, params)) continue;

      const payload = buildPayload(event.payload, params);
      const targetEventName = payload.event || event.name || eventName;

      if (event.broadcast || (!event.reply && broadcastDefault)) {
        socket.broadcast.emit(targetEventName, payload);
        logger.log(`→ [${targetEventName}] broadcast`, payload);
      } else {
        socket.emit(targetEventName, payload);
        logger.log(`→ [${targetEventName}] reply to ${socket.id}`, payload);
      }
    }
  });
}

/**
 * Checks if an incoming message matches the criteria defined in the event.
 *
 * @param event - Event definition with match criteria
 * @param eventName - Name of the incoming event
 * @param params - Parameters/data sent with the event
 * @returns True if the message matches, false otherwise
 */
function doesMessageMatch(
  event: EventDefinition,
  eventName: string,
  params: any
): boolean {
  const match = event.match || {};
  return Object.entries(match).every(([key, val]) =>
    key === "event" ? val === eventName : params?.[key] === val
  );
}

/**
 * Registers and starts interval timers for 'interval' events that emit on a regular schedule.
 *
 * @param io - The Socket.IO server instance
 * @param events - Array of 'interval' event definitions
 * @param logger - Logger instance
 * @param intervals - Array to store active interval timers for cleanup
 */
function registerIntervalEvents(
  io: SocketIOServer,
  events: EventDefinition[],
  logger: Logger,
  intervals: NodeJS.Timeout[]
) {
  for (const event of events) {
    const intervalMs = event.intervalMs ?? 5000;

    const interval = setInterval(() => {
      const payload = buildPayload(event.payload);
      const eventName = payload.event || event.name || "unnamed-interval-event";
      io.emit(eventName, payload);
      logger.log(`→ [${eventName}] interval`, payload);
    }, intervalMs);

    intervals.push(interval);
  }
}
