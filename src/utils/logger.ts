export interface LoggerOptions {
  enabled: boolean;
  prefix?: string;
}

export class Logger {
  private enabled: boolean;
  private prefix: string;

  constructor(options: LoggerOptions) {
    this.enabled = options.enabled;
    this.prefix = options.prefix || "";
  }

  log(...args: any[]): void {
    if (this.enabled) {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] ${this.prefix}`, ...args);
    }
  }

  error(...args: any[]): void {
    if (this.enabled) {
      const timestamp = new Date().toISOString();
      console.error(`[${timestamp}] ${this.prefix} ERROR:`, ...args);
    }
  }

  warn(...args: any[]): void {
    if (this.enabled) {
      const timestamp = new Date().toISOString();
      console.warn(`[${timestamp}] ${this.prefix} WARN:`, ...args);
    }
  }

  info(...args: any[]): void {
    if (this.enabled) {
      const timestamp = new Date().toISOString();
      console.info(`[${timestamp}] ${this.prefix} INFO:`, ...args);
    }
  }
}