import { config } from '../config.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const threshold = LEVELS[config.logLevel] ?? LEVELS.info;

function emit(level, msg, fields = {}) {
  if (LEVELS[level] > threshold) return;
  const line = { ts: new Date().toISOString(), level, msg, ...fields };
  const text = JSON.stringify(line);
  if (level === 'error') console.error(text);
  else console.log(text);
}

export const logger = {
  error: (msg, f) => emit('error', msg, f),
  warn: (msg, f) => emit('warn', msg, f),
  info: (msg, f) => emit('info', msg, f),
  debug: (msg, f) => emit('debug', msg, f),
};
