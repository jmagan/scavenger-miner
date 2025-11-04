import winston from 'winston';

const createLogger = (label: string): winston.Logger => {
  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.label({ label }),
      winston.format.errors({ stack: true }),
      winston.format.printf(({ timestamp, level, message, label, stack }) => {
        return `${timestamp} [${label}] ${level.toUpperCase()}: ${message}${
          stack ? '\n' + stack : ''
        }`;
      })
    ),
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.printf(
            ({ timestamp, level, message, label, stack }) => {
              return `${timestamp} [${label}] ${level}: ${message}${
                stack ? '\n' + stack : ''
              }`;
            }
          )
        ),
      }),
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
      new winston.transports.File({
        filename: 'logs/combined.log',
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
    ],
  });
};

export { createLogger };
