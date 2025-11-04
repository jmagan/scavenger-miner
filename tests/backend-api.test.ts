import { BackendAPI } from '../src/services/backend-api.js';
import { describe, test, expect, beforeAll } from 'bun:test';

describe('BackendAPI Integration', () => {
  let backendAPI: BackendAPI;

  beforeAll(() => {
    // Use test values - in real tests these would come from test environment
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000/api';
    const apiKey = process.env.API_KEY || 'test-api-key';

    backendAPI = new BackendAPI(backendUrl, apiKey);
  });

  test('should create BackendAPI instance', () => {
    expect(backendAPI).toBeDefined();
  });

  test('should handle getNextChallenges with invalid machine ID', async () => {
    try {
      await backendAPI.getNextChallenges('invalid-machine-id');
      // If no error is thrown, this test should fail
      expect(true).toBe(false);
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      if (error instanceof Error) {
        expect(error.message).toContain('Backend API error');
      }
    }
  });
});
