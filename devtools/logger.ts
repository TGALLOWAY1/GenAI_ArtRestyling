// /devtools/logger.ts
// Simple logging wrapper using pino with console fallback
// Safe to delete - this tool does not affect core application logic

interface LogLevel {
  (message: string): void;
  (message: string, ...args: any[]): void;
}

interface Logger {
  debug: LogLevel;
  info: LogLevel;
  warn: LogLevel;
  error: LogLevel;
}

// Simple console logger implementation
class ConsoleLogger implements Logger {
  debug(message: string, ...args: any[]) {
    if (process.env.NODE_ENV === 'development' || process.env.DEBUG === '1') {
      console.debug(`[DEBUG] ${message}`, ...args);
    }
  }

  info(message: string, ...args: any[]) {
    console.info(`[INFO] ${message}`, ...args);
  }

  warn(message: string, ...args: any[]) {
    console.warn(`[WARN] ${message}`, ...args);
  }

  error(message: string, ...args: any[]) {
    console.error(`[ERROR] ${message}`, ...args);
  }
}

// Try to use pino if available, fall back to console
let logger: Logger;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pino = require('pino');
  logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    ...(process.env.NODE_ENV === 'development' && {
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname'
        }
      }
    })
  });
} catch {
  // Fallback to console logger
  logger = new ConsoleLogger();
}

export { logger };
export default logger;
