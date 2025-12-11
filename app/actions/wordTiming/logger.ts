/**
 * Re-export logger from shared location
 * This maintains backward compatibility while using the shared logger
 */
export { logger, logHelpers, consoleAdapter } from '@/services/wordTiming/shared/logger';
