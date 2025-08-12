import fs from "fs";
import path from "path";


export interface ServerConfig {
  port: number;
  path?: string;
  log?: boolean;
  broadcastDefault?: boolean;
  // connectTimeout?: number;
  // connectionStateRecoveryDuration?: number;
}

export interface RootConfig {
  config: ServerConfig;
  events: any[];
}

export function loadConfig(filePath: string): RootConfig {
  const absolutePath = path.resolve(filePath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Config file not found: ${absolutePath}`);
  }

  const raw = fs.readFileSync(absolutePath, "utf-8");
  const parsed: RootConfig = JSON.parse(raw);

  if (!parsed.config || typeof parsed.config.port !== "number") {
    throw new Error("Invalid config: 'config.port' is required and must be a number");
  }

  if (!Array.isArray(parsed.events)) {
    throw new Error("Invalid config: 'events' must be an array");
  }

  return parsed;
}
