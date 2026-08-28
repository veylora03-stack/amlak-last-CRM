// ── A4 FIX: Structured logging helper ──
// Provides log levels, timestamp, module context, and consistent formatting
// Replaces raw console.error/console.log calls for better observability in production

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  module: string;
  message: string;
  timestamp: string;
  details?: unknown;
  reqId?: string;
  duration?: number;
}

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

// Current log level — configurable via LOG_LEVEL env var
const currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || (process.env.NODE_ENV === 'production' ? 'warn' : 'debug');

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[currentLevel];
}

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatEntry(entry: LogEntry): string {
  const parts = [
    `[${entry.timestamp}]`,
    `[${entry.level.toUpperCase()}]`,
    `[${entry.module}]`,
    entry.message,
  ];
  if (entry.reqId) parts.push(`(req:${entry.reqId})`);
  if (entry.duration) parts.push(`(${entry.duration}ms)`);
  const base = parts.join(' ');
  if (entry.details) {
    return `${base} | ${JSON.stringify(entry.details)}`;
  }
  return base;
}

/** Create a module-scoped logger instance */
export function createLogger(module: string) {
  return {
    debug(message: string, details?: unknown) {
      if (shouldLog('debug')) {
        console.log(formatEntry({ level: 'debug', module, message, timestamp: formatTimestamp(), details }));
      }
    },
    info(message: string, details?: unknown) {
      if (shouldLog('info')) {
        console.info(formatEntry({ level: 'info', module, message, timestamp: formatTimestamp(), details }));
      }
    },
    warn(message: string, details?: unknown) {
      if (shouldLog('warn')) {
        console.warn(formatEntry({ level: 'warn', module, message, timestamp: formatTimestamp(), details }));
      }
    },
    error(message: string, details?: unknown) {
      if (shouldLog('error')) {
        console.error(formatEntry({ level: 'error', module, message, timestamp: formatTimestamp(), details }));
      }
    },
    /** Log with request correlation ID and optional duration */
    request(reqId: string, method: string, path: string, status: number, duration: number) {
      if (shouldLog('info')) {
        console.info(formatEntry({
          level: 'info',
          module,
          message: `${method} ${path} → ${status}`,
          timestamp: formatTimestamp(),
          reqId,
          duration,
        }));
      }
    },
  };
}

// ── Global logger for startup/shutdown messages ──
export const globalLogger = createLogger('CRM');
