import { ScavengerAPI } from "./scavenger-api.js";
import {
  SolutionResponse,
  ChallengeResponse as ApiChallengeResponse,
  StatisticsResponse,
  Challenge,
} from "./scavenger-api.types.js";
import { ChildProcess, spawn } from "child_process";
import path from "path";

export class Scavenger {
  private scavengerApi: ScavengerAPI;

  constructor(scavengerApi: ScavengerAPI) {
    this.scavengerApi = scavengerApi;
  }

  async getTermsAndConditions(version?: string) {
    return this.scavengerApi.getTandC(version);
  }

  /**
   * Get the current Scavenger Mine challenge
   * @returns Promise<ChallengeResponse>
   */
  async getChallenge(): Promise<Challenge> {
    const response: ApiChallengeResponse =
      await this.scavengerApi.getChallenge();
    if (response && response.code === "active" && "challenge" in response) {
      // Transform API challenge to local Challenge type
      return response.challenge;
    }
    throw new Error("No active challenge available");
  }

  /**
   * Submit a solution to a Scavenger Mine challenge
   * @param address - The Cardano address submitting the solution
   * @param challenge_id - The ID of the challenge being solved
   * @param nonce - The nonce that produces a valid hash (16-character hex string)
   * @returns Promise<SolutionResponse>
   * @throws Error if submission fails (not registered, invalid solution, challenge not found)
   */
  async submitSolution(
    address: string,
    challenge_id: string,
    nonce: string
  ): Promise<SolutionResponse> {
    const maxRetries = 5;
    let lastError: Error;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.scavengerApi.submitSolution(
          address,
          challenge_id,
          nonce
        );
      } catch (error: any) {
        lastError = error;

        // Check if it's a 429 error (Too Many Requests)
        if (
          error?.status === 429 ||
          error?.statusCode === 429 ||
          (error?.message && error.message.includes("429"))
        ) {
          if (attempt < maxRetries) {
            // Calculate exponential backoff delay
            const delayMs = Math.pow(2, attempt) * 100;
            console.log(
              `Rate limited (429), retrying in ${delayMs}ms (attempt ${
                attempt + 1
              }/${maxRetries + 1})`
            );

            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          }
        }

        // If it's not a 429 error, or we've exhausted retries, throw the error
        throw error;
      }
    }

    // This should never be reached, but TypeScript requires it
    throw lastError!;
  }

  solveChallenge(
    rom: string,
    ram: string,
    numThreads?: number,
    solverPath?: string
  ): {
    pid: ChildProcess;
    promise: Promise<{
      nonce: string;
      hash: string;
      address: string;
      challenge_id: string;
    }>;
  } {
    // Use environment variable or provided path, fallback to default

    const binaryPath = solverPath || process.env.CHALLENGE_SOLVER_PATH!;

    // Build arguments for the solver
    const args = [ram, rom];

    if (numThreads !== undefined) {
      args.push(numThreads.toString());
    }

    // Spawn the Rust solver process
    const solver = spawn(binaryPath, args);

    let stdoutData = "";
    let stderrData = "";

    // Collect stdout (final result)
    solver.stdout.on("data", (data) => {
      stdoutData += data.toString();
    });

    // Collect stderr (progress updates)
    solver.stderr.on("data", (data) => {
      stderrData += data.toString();
    });
    return {
      pid: solver,
      promise: new Promise((resolve, reject) => {
        // Handle process completion
        solver.on("close", (code) => {
          if (code === 0) {
            try {
              // Parse the final JSON result from stdout
              const result = JSON.parse(stdoutData.trim());
              if (result.status === "success") {
                resolve({
                  nonce: result.nonce,
                  hash: result.hash,
                  address: result.address,
                  challenge_id: result.challenge_id,
                });
              } else {
                reject(new Error(result.message || "Solver failed"));
              }
            } catch (error) {
              reject(new Error(`Failed to parse solver output: ${error}`));
            }
          } else if (code === 8) {
            reject(
              new Error("Solver process was killed due to a new challenge")
            );
          } else {
            reject(new Error(`Solver exited with code ${code}`));
          }
        });

        // Handle process errors
        solver.on("error", (error) => {
          reject(new Error(`Failed to start solver: ${error.message}`));
        });
      }),
    };
  }
  async getStatistics(address: string): Promise<StatisticsResponse> {
    return this.scavengerApi.getStatistics(address);
  }
}
