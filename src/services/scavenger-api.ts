import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  TandCResponse,
  RegisterResponse,
  ChallengeResponse,
  SolutionResponse,
  StatisticsResponse,
  DonateToResponse,
} from './scavenger-api.types.js';

/**
 * ScavengerAPI class for interacting with the Scavenger API endpoints
 */
export class ScavengerAPI {
  private client: AxiosInstance;
  private tandcCache: Map<string, TandCResponse> = new Map();
  private statisticsBaseURL = 'https://sm.midnight.gd/api';

  constructor(baseURL: string, config?: AxiosRequestConfig) {
    this.client = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
      ...config,
    });
  }

  /**
   * GET /TandC - Obtain the Token End User Agreement (terms and conditions)
   * @param version - Optional version string (default: "1-0")
   * @returns Promise<TandCResponse>
   * @throws ApiErrorResponse when version not found (404)
   *
   * Available days: 0, 1-21, 22
   *
   * Response is cached to avoid unnecessary API calls.
   *
   * Example response:
   * {
   *   "version": "1-0",
   *   "content": "**TOKEN END-USER TERMS**\n\nLast updated: 15 Aug 2025...",
   *   "message": "I agree to abide by the terms and conditions as described in version 1-0..."
   * }
   */
  async getTandC(version?: string): Promise<TandCResponse> {
    const cacheKey = version || 'default';

    // Check cache first
    if (this.tandcCache.has(cacheKey)) {
      return this.tandcCache.get(cacheKey)!;
    }

    // Fetch from API
    const endpoint = version ? `/TandC/${version}` : '/TandC';
    const response = await this.get<TandCResponse>(endpoint);

    // Store in cache
    this.tandcCache.set(cacheKey, response);

    return response;
  }

  /**
   * Clear the TandC cache
   * @param version - Optional version to clear specific cache entry, or clear all if not provided
   */
  clearTandCCache(version?: string): void {
    if (version) {
      this.tandcCache.delete(version);
    } else {
      this.tandcCache.clear();
    }
  }

  /**
   * POST /register - Register a Destination address to participate in Scavenger Mine
   * @param address - Standard Cardano payment address
   * @param signature - Standard CIP 8/30 signature over the T&C message
   * @param pubkey - 64 character hex encoded public key associated with the address
   * @returns Promise<RegisterResponse>
   * @throws ApiErrorResponse on validation failures (400) or other errors
   *
   * Available days: 0, 1-21, 22
   *
   * The signature must be over the message returned from GET /TandC:
   * "I agree to abide by the terms and conditions as described in version 1-0
   * of the Midnight scavenger mining process: <hash>"
   *
   * Example response:
   * {
   *   "registrationReceipt": {
   *     "preimage": "addr1qq4dl3nhr0axurgcrpun9xyp04pd2r2dwu5x7eeam98psv6...",
   *     "signature": "8d622d59ef73f49c16d627994dfde8f7632fde5d064c32acfde4a5427f5d10dd...",
   *     "timestamp": "2025-10-29T20:45:35.425Z"
   *   }
   * }
   *
   * Possible errors:
   * - 400: Invalid pubkey format (must be 64-character hex)
   * - 400: Wrong network (mainnet/preprod mismatch)
   * - 400: Signature verification failed
   */
  async register(
    address: string,
    signature: string,
    pubkey: string
  ): Promise<RegisterResponse> {
    const endpoint = `/register/${address}/${signature}/${pubkey}`;
    return this.post<RegisterResponse>(endpoint, {});
  }

  /**
   * GET /challenge - Get the current Scavenger Mine challenge
   * @returns Promise<ChallengeResponse>
   *
   * Available days: 1-21
   *
   * Response varies based on mining status:
   * - 'before': Mining hasn't started yet, returns starts_at timestamp
   * - 'active': Mining is active, returns full challenge data
   * - 'after': Mining has completed for this period
   *
   * Active response example:
   * {
   *   "code": "active",
   *   "challenge": {
   *     "challenge_id": "4418e7ae-76f4-4c2a-96e6-f2c0b2c1a2e6",
   *     "day": 2,
   *     "challenge_number": 3,
   *     "issued_at": "2025-10-30T14:00:00.000Z",
   *     "latest_submission": "2025-10-30T14:30:45.123Z",
   *     "difficulty": "000000000000000000000000ffffffffffffffffffffffffffffffffffffffff",
   *     "no_pre_mine": "000000000000000000000000ffffffffffffffffffffffffffffffffffffffff",
   *     "no_pre_mine_hour": "000000000000000000000000ffffffffffffffffffffffffffffffffffffffff"
   *   },
   *   "mining_period_ends": "2025-11-19T23:59:59.999Z",
   *   "max_day": 21,
   *   "total_challenges": 126,
   *   "current_day": 2,
   *   "next_challenge_starts_at": "2025-10-30T18:00:00.000Z"
   * }
   *
   * Before response example:
   * {
   *   "code": "before",
   *   "starts_at": "2025-10-30T00:00:00.000Z"
   * }
   *
   * After response example:
   * {
   *   "code": "after"
   * }
   */
  async getChallenge(): Promise<ChallengeResponse> {
    return this.get<ChallengeResponse>('/challenge');
  }

  /**
   * POST /solution - Submit a solution to a challenge
   * @param address - Standard Cardano address that has been registered
   * @param challenge_id - Challenge ID exactly as supplied by GET /challenge
   * @param nonce - Hex encoded 64 bit number (16 characters)
   * @returns Promise<SolutionResponse>
   * @throws ApiErrorResponse on validation failures (400, 404) or other errors
   *
   * Available days: 1-21
   *
   * Example response:
   * {
   *   "crypto_receipt": {
   *     "preimage": "0019c96b6a30ee38addr_test1qq4dl3nhr0axurgcrpun9xyp04pd2r2dwu5x7...",
   *     "timestamp": "2025-10-18T09:01:51.249Z",
   *     "signature": "4904f6d82f7075ac21dec9e9c29f6e68d9f36608cc7e7f7912cc62eb4b1b7c..."
   *   }
   * }
   *
   * Possible errors:
   * - 400: Solution validation failed: Address is not registered
   * - 404: Challenge not found: <supplied id>
   * - 400: Solution validation failed: Solution does not meet difficulty
   */
  async submitSolution(
    address: string,
    challenge_id: string,
    nonce: string
  ): Promise<SolutionResponse> {
    const endpoint = `/solution/${address}/${challenge_id}/${nonce}`;
    return this.post<SolutionResponse>(endpoint, {});
  }

  /**
   * GET /statistics/{address} - Get global and local statistics for an address
   * @param address - Standard Cardano address
   * @returns Promise<StatisticsResponse>
   *
   * Note: This endpoint uses a different base URL (https://sm.midnight.gd/api)
   *
   * Example response:
   * {
   *   "global": {
   *     "wallets": 3852084,
   *     "challenges": 45,
   *     "total_challenges": 504,
   *     "total_crypto_receipts": 19758155,
   *     "recent_crypto_receipts": 158841
   *   },
   *   "local": {
   *     "crypto_receipts": 2,
   *     "night_allocation": 0
   *   }
   * }
   */
  async getStatistics(address: string): Promise<StatisticsResponse> {
    const url = `${this.statisticsBaseURL}/statistics/${address}`;
    const response = await axios.get<StatisticsResponse>(url);
    return response.data;
  }

  /**
   * POST /donate_to - Re-assign the solutions found by one address to another address
   * @param destinationAddress - A previously registered Cardano address that will ultimately receive the NIGHT tokens
   * @param originalAddress - A previously registered Cardano address that will donate its tokens to the destination address
   * @param signature - A CIP 8/30 compatible signature over the message: "Assign accumulated Scavenger rights to: <destination address>"
   * @returns Promise<DonateToResponse>
   * @throws ApiErrorResponse on validation failures (400, 404, 409) or other errors
   *
   * Available days: 1-21, 22
   *
   * This endpoint allows consolidation of solutions from multiple addresses into a single address.
   * Consolidation can occur at any time during mining and up to 24 hours after mining has closed.
   * Consolidation applies to all claims of the original_address both past and future.
   *
   * To undo a donation assignment, call this method with the same address for both parameters
   * (donate to self), which will revoke the assignment.
   *
   * Note: Only simple (one level) donating from one address to another is allowed.
   * Any attempt to create chains of addresses will be rejected.
   *
   * Example success response:
   * {
   *   "status": "success",
   *   "message": "Successfully assigned accumulated Scavenger rights from addr1q... to addr1q...",
   *   "donation_id": "123e4567-e89b-12d3-a456-426614174000",
   *   "original_address": "addr1q...",
   *   "destination_address": "addr1q...",
   *   "timestamp": "2025-08-15T10:30:00.000Z",
   *   "solutions_consolidated": 2
   * }
   *
   * Example revocation response (donating to self):
   * {
   *   "status": "success",
   *   "message": "Successfully undid donation assignment for addr1q...",
   *   "original_address": "addr1q...",
   *   "destination_address": "addr1q...",
   *   "timestamp": "2025-10-16T14:11:02.200Z",
   *   "solutions_consolidated": 0
   * }
   *
   * Possible errors:
   * - 400: Invalid CIP-30 signature - Message in signature does not match provided message
   * - 404: Original address is not registered
   * - 409: Original address already has an active donation assignment to another address
   */
  async donateTo(
    destinationAddress: string,
    originalAddress: string,
    signature: string
  ): Promise<DonateToResponse> {
    const endpoint = `/donate_to/${destinationAddress}/${originalAddress}/${signature}`;
    return this.post<DonateToResponse>(endpoint, {});
  }

  /**
   * GET request to the API
   */
  async get<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(endpoint, config);
    return response.data;
  }

  /**
   * POST request to the API
   */
  async post<T>(
    endpoint: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.post<T>(endpoint, data, config);
    return response.data;
  }

  /**
   * PUT request to the API
   */
  async put<T>(
    endpoint: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.put<T>(endpoint, data, config);
    return response.data;
  }

  /**
   * PATCH request to the API
   */
  async patch<T>(
    endpoint: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await this.client.patch<T>(endpoint, data, config);
    return response.data;
  }

  /**
   * DELETE request to the API
   */
  async delete<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<T>(endpoint, config);
    return response.data;
  }

  /**
   * Set authorization token
   */
  setAuthToken(token: string): void {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  /**
   * Remove authorization token
   */
  removeAuthToken(): void {
    delete this.client.defaults.headers.common['Authorization'];
  }
}
