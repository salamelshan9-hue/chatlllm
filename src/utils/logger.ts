/* Minimal logging utility */

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function format(level: LogLevel, message: string): string {
  return `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`;
}

export const logger = {
  info(message: string, ...meta: unknown[]): void {
    console.log(format('info', message), ...meta);
  },
  warn(message: string, ...meta: unknown[]): void {
    console.warn(format('warn', message), ...meta);
  },
  error(message: string, ...meta: unknown[]): void {
    console.error(format('error', message), ...meta);
  },
  debug(message: string, ...meta: unknown[]): void {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(format('debug', message), ...meta);
    }
  },
};
