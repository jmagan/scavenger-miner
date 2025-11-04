import { Scavenger } from './scavenger.js';
import { createLogger } from '../utils/index.js';
import { BackendAPI } from './backend-api.js';

import { Worker } from './worker.js';
import { ChallengeItem } from '../types.js';

const logger = createLogger('ManagerService');

export class Manager {
  private scavengerService: Scavenger;
  private backendAPI: BackendAPI;
  private challengeChecker: ChallengeChecker;
  private running: boolean = false;
  private workers: Array<Worker> = [];
  private challengeItems: Array<ChallengeItem> = [];
  private machineId: string;
  private startedAt: Date | null = null;
  private totalSolutionsFound: number = 0;
  private pollingForChallenges: boolean = false;
  private pollingTimeoutId?: NodeJS.Timeout;
  private consecutiveFailures: number = 0;
  private baseRetryDelay: number = 5000; // 5 seconds
  private maxRetryDelay: number = 30000; // 30 seconds maximum delay

  constructor(scavengerService: Scavenger, backendAPI?: BackendAPI) {
    this.scavengerService = scavengerService;

    // Initialize backend API if not provided
    if (backendAPI) {
      this.backendAPI = backendAPI;
    } else {
      const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000/api';
      const apiKey = process.env.API_KEY;

      if (!apiKey) {
        throw new Error('API_KEY environment variable is not set');
      }

      this.backendAPI = new BackendAPI(backendUrl, apiKey);
    }

    this.challengeChecker = new ChallengeChecker(
      this.scavengerService,
      this.onNewChallenge.bind(this)
    );
    if (process.env.MACHINE_ID === undefined) {
      throw new Error('MACHINE_ID environment variable is not set');
    }
    this.machineId = process.env.MACHINE_ID;

    if (process.env.WORKER_NUMBER === undefined) {
      throw new Error('WORKER_NUMBER environment variable is not set');
    }
    const workerNumber = parseInt(process.env.WORKER_NUMBER);

    for (let i = 0; i < workerNumber; i++) {
      logger.info(`Initializing Worker ${i}`);
      this.workers.push(
        new Worker(
          this.scavengerService,
          this.backendAPI,
          this.challengeItems,
          i,
          this.solutionFoundHandler.bind(this),
          this.onExpiredChallenge.bind(this),
          this.emptyQueueHandler.bind(this)
        )
      );
    }
  }

  start() {
    if (this.running) {
      return;
    }

    this.running = true;
    this.startedAt = new Date();
    this.challengeChecker.start();
    for (const worker of this.workers) {
      worker.start();
    }
    logger.info('Starting Manager Service...');
  }

  async stop() {
    this.running = false;
    this.pollingForChallenges = false;

    // Clear any pending polling timeout
    if (this.pollingTimeoutId) {
      clearTimeout(this.pollingTimeoutId);
      this.pollingTimeoutId = undefined;
    }

    this.challengeChecker.stop();
    await this.stopAllWorkers();
    logger.info('Stopping Manager Service...');
  }

  async stopAllWorkers() {
    let stopPromises: Array<Promise<void>> = [];
    for (const worker of this.workers) {
      stopPromises.push(worker.stop());
    }
    await Promise.all(stopPromises);
  }
  async onNewChallenge() {
    try {
      // Stop polling if it's active since we have a new challenge
      if (this.pollingForChallenges) {
        this.stopPollingForChallenges();
      }

      await this.stopAllWorkers();

      // Get challenges from backend API
      logger.info(`Getting challenges for machine ${this.machineId}`);
      const response = await this.backendAPI.getNextChallenges(this.machineId);

      if (!response.success) {
        logger.error('Failed to get challenges from backend:', response);
        return;
      }

      // Transform backend challenges to client format
      const challenges: ChallengeItem[] = response.data.challenges.map(
        (challenge: any) => ({
          ram: challenge.ram,
          rom: challenge.rom,
        })
      );

      this.challengeItems.length = 0; // Clear existing instances
      this.challengeItems.push(...challenges);

      logger.info(
        `Loaded ${challenges.length} active challenges for machine ${this.machineId}`
      );

      // Reset consecutive failures on successful challenge fetch
      this.consecutiveFailures = 0;
    } catch (error) {
      logger.error('Error handling new challenge:', error);
    } finally {
      for (const worker of this.workers) {
        worker.start();
      }
    }
  }

  private onExpiredChallenge = async () => {
    try {
      await this.onNewChallenge();
    } catch (error) {
      logger.error('Error handling expired challenge:', error);
    }
  };

  private solutionFoundHandler = async () => {
    this.totalSolutionsFound += 1;
    const elapsedTimeMs =
      new Date().getTime() - (this.startedAt?.getTime() || 0);
    const elapsedMinutes = elapsedTimeMs / 1000 / 60;
    const elapsedDays = elapsedTimeMs / 1000 / 60 / 60 / 24;

    const ratePerMinute = this.totalSolutionsFound / elapsedMinutes;
    const ratePerDay = this.totalSolutionsFound / elapsedDays;

    logger.info(
      `Total solutions found: ${this.totalSolutionsFound} at a rate of ${ratePerMinute.toFixed(2)} solutions per minute (${ratePerDay.toFixed(2)} solutions per day)`
    );
  };

  private emptyQueueHandler = async () => {
    logger.info(
      'Challenge queue is empty. Stopping all workers and starting to poll for new challenges.'
    );
    await this.stopAllWorkers();

    // Start polling for new challenges if not already polling
    if (!this.pollingForChallenges) {
      this.startPollingForChallenges();
    }
  };

  private startPollingForChallenges = () => {
    if (this.pollingForChallenges || !this.running) {
      return;
    }

    this.pollingForChallenges = true;
    this.consecutiveFailures = 0;
    logger.info('Starting infinite polling for new challenges...');

    // Start polling immediately
    this.pollForChallenges();
  };

  private stopPollingForChallenges = () => {
    this.pollingForChallenges = false;

    if (this.pollingTimeoutId) {
      clearTimeout(this.pollingTimeoutId);
      this.pollingTimeoutId = undefined;
    }

    logger.info('Stopped polling for new challenges.');
  };

  private pollForChallenges = async () => {
    if (!this.pollingForChallenges || !this.running) {
      return;
    }

    try {
      logger.info(
        `Polling for new challenges (consecutive failures: ${this.consecutiveFailures})...`
      );

      // Get challenges from backend API
      const response = await this.backendAPI.getNextChallenges(this.machineId);

      if (!response.success) {
        throw new Error(
          `Failed to get challenges from backend: ${JSON.stringify(response)}`
        );
      }

      // Transform backend challenges to client format
      const challenges: ChallengeItem[] = response.data.challenges.map(
        (challenge: any) => ({
          ram: challenge.ram,
          rom: challenge.rom,
        })
      );

      if (challenges.length > 0) {
        // New challenges found, stop polling and update challenge queue
        logger.info(
          `Found ${challenges.length} new challenges. Stopping polling and resuming work.`
        );

        this.stopPollingForChallenges();
        this.consecutiveFailures = 0;

        // Update challenge items
        this.challengeItems.length = 0; // Clear existing instances
        this.challengeItems.push(...challenges);

        // Restart workers
        for (const worker of this.workers) {
          worker.start();
        }
      } else {
        // No challenges found, continue polling
        this.consecutiveFailures = 0; // Reset consecutive failures on successful call with no challenges
        this.scheduleNextPoll(10000); // Poll again in 10 seconds
      }
    } catch (error) {
      logger.error('Error while polling for challenges:', error);

      this.consecutiveFailures++;

      // Calculate exponential backoff delay with a maximum cap
      const delay = Math.min(
        this.baseRetryDelay * Math.pow(2, this.consecutiveFailures - 1),
        this.maxRetryDelay
      );

      logger.info(
        `Retrying in ${delay}ms (consecutive failures: ${this.consecutiveFailures})...`
      );

      this.scheduleNextPoll(delay);
    }
  };

  private scheduleNextPoll = (delay: number) => {
    if (!this.pollingForChallenges || !this.running) {
      return;
    }

    this.pollingTimeoutId = setTimeout(() => {
      this.pollForChallenges();
    }, delay);
  };
}

class ChallengeChecker {
  private scavengerService: Scavenger;
  private running: boolean = false;
  private intervalId?: NodeJS.Timeout;
  private currentChallengeId: string | null = null;
  private newChallengeCallback?: () => void;

  constructor(scavengerService: Scavenger, newChallengeCallback?: () => void) {
    this.scavengerService = scavengerService;
    this.newChallengeCallback = newChallengeCallback;
  }

  start() {
    if (this.running) {
      return;
    }

    this.running = true;
    this.checkChallenge();
    this.intervalId = setInterval(
      async () => this.checkChallenge(),
      1 * 60 * 1000
    ); // Check every 1 minutes
  }

  stop() {
    this.running = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  checkChallenge = async () => {
    try {
      const newChallenge = await this.scavengerService.getChallenge();
      if (
        this.currentChallengeId === null ||
        newChallenge.challenge_id !== this.currentChallengeId
      ) {
        this.currentChallengeId = newChallenge.challenge_id;
        logger.info(`New challenge detected: ${newChallenge.challenge_id}`);

        if (this.newChallengeCallback) {
          this.newChallengeCallback();
        }
      }
    } catch (error) {
      console.error('Error checking challenge:', error);
    }
  };
}
