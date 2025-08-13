import fs from "fs";
import path from "path";

/**
 * WebSocket server configuration.
 */
export interface ServerConfig {
  /** TCP port to listen on. */
  port: number;
  /** Path for WebSocket connections (default: "/ws"). */
  path?: string;
  /** Enable or disable logging (default: true). */
  log?: boolean;
  /** Default broadcast setting for events (default: false). */
  broadcastDefault?: boolean;
  /** Time (ms) to wait for a client to connect before closing the connection (default: 5000). */
  connectTimeout?: number;
  /** Duration (ms) for connection state recovery (default: 60000). */
  connectionStateRecoveryDuration?: number;
}

/**
 * Event definition for WebSocket interactions.
 */
export interface EventDefinition {
  /** Optional event name (for logging/debugging). */
  name?: string;
  /** The trigger type for this event. */
  trigger: "onConnect" | "onMessage" | "interval";
  /** Match criteria for incoming messages (required for `onMessage` triggers). */
  match?: Record<string, unknown>;
  /** The payload to send when this event is triggered. */
  payload: Record<string, unknown>;
  /** Whether to reply only to the triggering client (default: false). */
  reply?: boolean;
  /** Whether to broadcast to all connected clients (default: false). */
  broadcast?: boolean;
  /** Interval in milliseconds (required for `interval` triggers). */
  intervalMs?: number;
}

/**
 * Root configuration structure.
 */
export interface RootConfig {
  /** Server configuration options. */
  config: ServerConfig;
  /** Array of event definitions. */
  events: EventDefinition[];
}

/**
 * Loads and validates a WebSocket server configuration file.
 *
 * @param {string} filePath - Path to the JSON configuration file.
 * @returns {RootConfig} The validated and normalized configuration.
 * @throws {Error} If the file is missing, invalid, or contains bad data.
 */
export function loadConfig(filePath: string): RootConfig {
  const absolutePath = path.resolve(filePath);
  const parsed = parseConfigFile(absolutePath);

  return {
    config: validateAndApplyDefaultsForServer(parsed.config),
    events: validateAndApplyDefaultsForEvents(parsed.events),
  };
}

/**
 * Reads and parses the JSON configuration file.
 *
 * @param {string} absolutePath - Absolute path to the configuration file.
 * @returns {RootConfig} The parsed configuration object.
 * @throws {Error} If the file does not exist or cannot be parsed as JSON.
 */
function parseConfigFile(absolutePath: string): RootConfig {
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Config file not found: ${absolutePath}`);
  }

  const raw = fs.readFileSync(absolutePath, "utf-8");

  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse config JSON: ${(err as Error).message}`);
  }
}

/**
 * Validates the server configuration and applies default values for missing fields.
 *
 * @param {Partial<ServerConfig> | undefined} config - The raw server config from the file.
 * @returns {ServerConfig} The validated server configuration.
 * @throws {Error} If required fields are missing or invalid.
 */
function validateAndApplyDefaultsForServer(config: Partial<ServerConfig> | undefined): ServerConfig {
  if (!config) {
    throw new Error("Invalid config: 'config' object is missing");
  }
  if (typeof config.port !== "number") {
    throw new Error("Invalid config: 'config.port' is required and must be a number");
  }

  return {
    port: config.port,
    path: config.path || "/ws",
    log: config.log ?? true,
    broadcastDefault: config.broadcastDefault ?? false,
    connectTimeout: config.connectTimeout ?? 5000,
    connectionStateRecoveryDuration: config.connectionStateRecoveryDuration ?? 60000,
  };
}

/**
 * Validates the event definitions and applies default values for optional fields.
 *
 * @param {unknown} events - The raw events array from the file.
 * @returns {EventDefinition[]} The validated list of event definitions.
 * @throws {Error} If events are missing, not an array, or contain invalid entries.
 */
function validateAndApplyDefaultsForEvents(events: unknown): EventDefinition[] {
  if (!Array.isArray(events)) {
    throw new Error("Invalid config: 'events' must be an array");
  }

  return events.map((event, index) => {
    if (typeof event !== "object" || event === null) {
      throw new Error(`Invalid event at index ${index}: must be an object`);
    }

    const e = event as EventDefinition;

    if (!e.trigger) {
      throw new Error(`Invalid event at index ${index}: 'trigger' is required`);
    }

    if (e.trigger === "onMessage" && !e.match) {
      throw new Error(`Invalid event at index ${index}: 'match' is required for onMessage triggers`);
    }

    return {
      ...e,
      reply: e.reply ?? false,
      broadcast: e.broadcast ?? false,
    };
  });
}
