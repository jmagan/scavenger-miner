import morgan from 'morgan';
import dotenv from 'dotenv';
import { createLogger } from './utils/index.js';
import { ScavengerAPI } from './services/scavenger-api.js';
import { Manager } from './services/manager.js';
import { Scavenger } from './services/scavenger.js';
import { BackendAPI } from './services/backend-api.js';

dotenv.config();

const logger = createLogger('Client');

const manager = new Manager(
  new Scavenger(new ScavengerAPI('https://scavenger.prod.gd.midnighttge.io')),
  new BackendAPI(
    process.env.BACKEND_URL || 'http://localhost:3000/api',
    process.env.API_KEY || ''
  )
);
manager.start();
// Graceful shutdown
const gracefulShutdown = async (): Promise<void> => {
  manager.stop();
  logger.info('Shutting down server...');
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
