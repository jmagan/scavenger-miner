export interface ChallengeItem {
  ram: string;
  rom: string;
}

export interface GetChallengesResponse {
  success: boolean;
  data: {
    challenges: ChallengeItem[];
    machineId: string;
    count: number;
    message?: string;
  };
  timestamp: string;
}
