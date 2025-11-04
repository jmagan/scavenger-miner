import { Scavenger } from './scavenger';
import { BackendAPI } from './backend-api';
import { createLogger } from '../utils/index.js';
import { AxiosError } from 'axios';
import { ChildProcess } from 'child_process';
import { ChallengeItem, GetChallengesResponse } from '../types';

export class Worker {
  private scavengerService: Scavenger;
  private backendAPI: BackendAPI;
  private running: boolean = false;
  private challengeItems: Array<ChallengeItem>;
  private status: 'idle' | 'working' | 'stopped' = 'idle';
  private threads: number;
  private index: number;
  private logger: ReturnType<typeof createLogger>;
  private currentProcess: ChildProcess | null = null;
  private abortController: AbortController | null = null;
  private workLoopPromise: Promise<void> | null = null;
  private onSolutionFound?: () => void;
  private onExpiredChallenge?: () => void;
  private onEmptyQueue?: () => void;

  constructor(
    scavengerService: Scavenger,
    backendAPI: BackendAPI,
    challengeItems: Array<ChallengeItem>,
    index: number,
    onSolutionFound?: () => void,
    onExpiredChallenge?: () => void,
    onEmptyQueue?: () => void
  ) {
    this.scavengerService = scavengerService;
    this.backendAPI = backendAPI;
    this.challengeItems = challengeItems;
    this.index = index;
    this.onSolutionFound = onSolutionFound;
    this.onExpiredChallenge = onExpiredChallenge;
    this.onEmptyQueue = onEmptyQueue;
    if (process.env.WORKER_THREADS) {
      this.threads = parseInt(process.env.WORKER_THREADS);
    } else {
      throw new Error('WORKER_THREADS environment variable is not set');
    }
    this.logger = createLogger(`Worker-${this.index}`);
  }

  start() {
    if (this.running) {
      return;
    }

    this.running = true;
    this.status = 'idle';
    this.abortController = new AbortController();

    const workLoop = async () => {
      while (this.running && !this.abortController?.signal.aborted) {
        try {
          await this.step();

          // Check for abort signal during delay
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(resolve, 1000);
            this.abortController?.signal.addEventListener('abort', () => {
              clearTimeout(timeout);
              reject(new Error('Aborted'));
            });
          });
        } catch (error) {
          if (error instanceof Error && error.message === 'Aborted') {
            this.logger.info('Work loop aborted');
            break;
          }
          // Log other errors but continue the loop
          this.logger.error('Error in work loop:', error);
        }
      }
    };

    this.workLoopPromise = workLoop();
  }

  async stop() {
    if (!this.running) {
      return;
    }

    // Signal immediate stop
    this.running = false;
    this.abortController?.abort();

    // Kill the current process if it exists
    if (this.currentProcess) {
      await this.killCurrentProcess();
    }

    // Wait for the workloop to finish
    if (this.workLoopPromise) {
      try {
        await this.workLoopPromise;
      } catch (error) {
        // Ignore abort errors
        if (!(error instanceof Error && error.message === 'Aborted')) {
          this.logger.error('Error in work loop:', error);
        }
      }
      this.workLoopPromise = null;
    }

    this.abortController = null;
    this.status = 'stopped';
  }

  private async killCurrentProcess(): Promise<void> {
    if (!this.currentProcess) return;

    return new Promise((resolve) => {
      if (!this.currentProcess) {
        resolve();
        return;
      }

      const timeout = setTimeout(() => {
        if (this.currentProcess && !this.currentProcess.killed) {
          this.logger.warn('Force killing process with SIGKILL');
          this.currentProcess.kill('SIGKILL');
        }
        resolve();
      }, 5000);

      this.currentProcess.once('exit', () => {
        clearTimeout(timeout);
        resolve();
      });

      try {
        this.currentProcess.kill('SIGTERM');
      } catch (error) {
        this.logger.error('Error stopping current process:', error);
        clearTimeout(timeout);
        resolve();
      }
    });
  }

  async step() {
    let challengeToBeProcessed: ChallengeItem | undefined;
    try {
      if (
        !this.running ||
        this.abortController?.signal.aborted ||
        this.status === 'working'
      ) {
        return;
      }

      this.status = 'working';

      challengeToBeProcessed = this.challengeItems.shift();

      if (!challengeToBeProcessed) {
        this.logger.info('No more challenges to process.');
        this.onEmptyQueue?.();
        return;
      }

      if (challengeToBeProcessed) {
        await this.backendAPI.assignChallenge(
          challengeToBeProcessed.rom,
          challengeToBeProcessed.ram,
          process.env.MACHINE_ID || 'unknown'
        );

        this.logger.info(`Solving challenge`);

        const { pid, promise } = await this.scavengerService.solveChallenge(
          challengeToBeProcessed.rom,
          challengeToBeProcessed.ram,
          this.threads // Number of threads
        );

        this.currentProcess = pid;

        // Add exit event listener to the process
        if (this.currentProcess) {
          this.currentProcess.on('exit', (code, signal) => {
            this.currentProcess = null;
          });
        }

        const result = await promise;

        // Submit solution
        await this.scavengerService.submitSolution(
          result.address,
          result.challenge_id,
          result.nonce
        );

        await this.backendAPI.submitSolution(
          challengeToBeProcessed.rom,
          challengeToBeProcessed.ram,
          result.nonce,
          result.hash
        );

        this.logger.info(`Successfully submitted solution`);

        if (this.onSolutionFound) {
          this.onSolutionFound();
        }

        // Note: submitSolution already marks as solved, no need for separate submission tracking
        // await challengeService.markChallengeSubmitted(
        //   rom,
        //   ram
        // );
      }
    } catch (error) {
      let message = 'unknown error';
      if (error instanceof AxiosError) {
        message = `HTTP ${error.response?.status}: ${error.response?.data.message || error.message}`;
      } else {
        message = String(error);
      }

      if (message.toLowerCase().includes('submission window closed')) {
        this.logger.warn(`Challenge expired`);
        try {
          this.onExpiredChallenge?.();
        } catch (error) {
          this.logger.error('Error updating challenge expired status:', error);
        }
      }

      this.logger.error('Error solving challenge:', message);
      if (challengeToBeProcessed) {
        try {
          await this.backendAPI.markChallengeFailed(
            challengeToBeProcessed.rom,
            challengeToBeProcessed.ram,
            message
          );
        } catch (markError) {
          this.logger.error('Error marking challenge as failed:', message);
        }
      }
    } finally {
      if (this.running && !this.abortController?.signal.aborted) {
        this.status = 'idle';
      }
    }
  }
}
