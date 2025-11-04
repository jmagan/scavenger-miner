/**
 * Response type for GET /TandC endpoint
 */
export interface TandCResponse {
  version: string;
  content: string;
  message: string;
}

/**
 * Registration receipt object
 */
export interface RegistrationReceipt {
  preimage: string;
  signature: string;
  timestamp: string;
}

/**
 * Response type for POST /register endpoint
 */
export interface RegisterResponse {
  registrationReceipt: RegistrationReceipt;
}

/**
 * Challenge object from GET /challenge
 */
export interface Challenge {
  challenge_id: string;
  day: number;
  challenge_number: number;
  issued_at: string;
  latest_submission: string;
  difficulty: string;
  no_pre_mine: string;
  no_pre_mine_hour: string;
}

/**
 * Response type for GET /challenge endpoint (active mining)
 */
export interface ChallengeActiveResponse {
  code: 'active';
  challenge: Challenge;
  mining_period_ends: string;
  max_day: number;
  total_challenges: number;
  current_day: number;
  next_challenge_starts_at: string;
}

/**
 * Response type for GET /challenge endpoint (before mining)
 */
export interface ChallengeBeforeResponse {
  code: 'before';
  starts_at: string;
}

/**
 * Response type for GET /challenge endpoint (after mining)
 */
export interface ChallengeAfterResponse {
  code: 'after';
}

/**
 * Union type for all possible challenge responses
 */
export type ChallengeResponse =
  | ChallengeActiveResponse
  | ChallengeBeforeResponse
  | ChallengeAfterResponse;

/**
 * Crypto receipt object from POST /solution
 */
export interface CryptoReceipt {
  preimage: string;
  timestamp: string;
  signature: string;
}

/**
 * Response type for POST /solution endpoint
 */
export interface SolutionResponse {
  crypto_receipt: CryptoReceipt;
}

/**
 * Error response from API
 */
export interface ApiErrorResponse {
  message: string;
  error: string;
  statusCode: number;
}

/**
 * Statistics response object
 */
export interface StatisticsResponse {
  global: {
    wallets: number;
    challenges: number;
    total_challenges: number;
    total_crypto_receipts: number;
    recent_crypto_receipts: number;
  };
  local: {
    crypto_receipts: number;
    night_allocation: number;
  };
}

/**
 * Response type for POST /donate_to endpoint (success)
 */
export interface DonateToSuccessResponse {
  status: 'success';
  message: string;
  donation_id: string;
  original_address: string;
  destination_address: string;
  timestamp: string;
  solutions_consolidated: number;
}

/**
 * Response type for POST /donate_to endpoint (before mining)
 */
export interface DonateToBeforeResponse {
  code: 'before';
  starts_at: string;
}

/**
 * Union type for all possible donate_to responses
 */
export type DonateToResponse =
  | DonateToSuccessResponse
  | DonateToBeforeResponse;
