import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { GetChallengesResponse } from '../types.js';
import { createLogger } from '../utils/index.js';

const logger = createLogger('BackendAPI');

/**
 * BackendAPI class for interacting with the Scavenger Mine backend endpoints
 */
export class BackendAPI {
  private client: AxiosInstance;

  constructor(baseURL: string, apiKey: string, config?: AxiosRequestConfig) {
    this.client = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      ...config,
    });
  }

  /**
   * GET /challenges/next - Get next challenges for a machine
   * @param machineId - The machine ID to get challenges for
   * @returns Promise<GetChallengesResponse>
   * @throws Error when request fails
   */
  async getNextChallenges(machineId: string): Promise<GetChallengesResponse> {
    try {
      logger.debug(`Getting next challenges for machine: ${machineId}`);

      const response = await this.client.get<GetChallengesResponse>(
        '/challenges/next',
        {
          params: { machineId },
        }
      );

      logger.debug(
        `Received ${response.data.data.challenges.length} challenges`
      );
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.error || error.message;
        logger.error(`Failed to get challenges: ${errorMessage}`);
        throw new Error(`Backend API error: ${errorMessage}`);
      }

      logger.error('Unexpected error getting challenges:', error);
      throw error;
    }
  }

  /**
   * POST /challenges/assign - Assign a challenge using ROM/RAM
   * @param rom - Challenge data
   * @param ram - Address data
   * @param machineId - Machine ID for assignment
   * @returns Promise<any>
   * @throws Error when request fails
   */
  async assignChallenge(
    rom: string,
    ram: string,
    machineId: string
  ): Promise<any> {
    try {
      logger.debug('Assigning challenge using ROM/RAM');

      const response = await this.client.post('/challenges/assign', {
        rom,
        ram,
        machineId,
      });

      logger.debug('Challenge assigned successfully');
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.error || error.message;
        logger.error(`Failed to assign challenge: ${errorMessage}`);
        throw new Error(`Backend API error: ${errorMessage}`);
      }

      logger.error('Unexpected error assigning challenge:', error);
      throw error;
    }
  }

  /**
   * POST /challenges/submit - Submit solution using ROM/RAM
   * @param rom - Challenge data
   * @param ram - Address data
   * @param nonce - Solution nonce
   * @param hash - Computed hash
   * @returns Promise<any>
   * @throws Error when request fails
   */
  async submitSolution(
    rom: string,
    ram: string,
    nonce: string,
    hash: string
  ): Promise<any> {
    try {
      logger.debug('Submitting solution using ROM/RAM');

      const response = await this.client.post('/challenges/submit', {
        rom,
        ram,
        nonce,
        hash,
      });

      logger.debug('Solution submitted successfully');
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.error || error.message;
        logger.error(`Failed to submit solution: ${errorMessage}`);
        throw new Error(`Backend API error: ${errorMessage}`);
      }

      logger.error('Unexpected error submitting solution:', error);
      throw error;
    }
  }

  /**
   * POST /challenges/mark-failed - Mark challenge as failed using ROM/RAM
   * @param rom - Challenge data
   * @param ram - Address data
   * @param reason - Failure reason
   * @returns Promise<any>
   * @throws Error when request fails
   */
  async markChallengeFailed(
    rom: string,
    ram: string,
    reason: string
  ): Promise<any> {
    try {
      logger.debug('Marking challenge as failed using ROM/RAM');

      const response = await this.client.post('/challenges/mark-failed', {
        rom,
        ram,
        reason,
      });

      logger.debug('Challenge marked as failed successfully');
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.error || error.message;
        logger.error(`Failed to mark challenge as failed: ${errorMessage}`);
        throw new Error(`Backend API error: ${errorMessage}`);
      }

      logger.error('Unexpected error marking challenge as failed:', error);
      throw error;
    }
  }

  /**
   * POST /challenges/status - Get challenge status using ROM/RAM
   * @param rom - Challenge data
   * @param ram - Address data
   * @returns Promise<any>
   * @throws Error when request fails
   */
  async getChallengeStatus(rom: string, ram: string): Promise<any> {
    try {
      logger.debug('Getting challenge status using ROM/RAM');

      const response = await this.client.post('/challenges/status', {
        rom,
        ram,
      });

      logger.debug('Challenge status retrieved successfully');
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.error || error.message;
        logger.error(`Failed to get challenge status: ${errorMessage}`);
        throw new Error(`Backend API error: ${errorMessage}`);
      }

      logger.error('Unexpected error getting challenge status:', error);
      throw error;
    }
  }
}
