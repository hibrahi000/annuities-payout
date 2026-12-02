export type PayoutFrequency = "MONTHLY" | "QUARTERLY" | "ANNUAL";
export type PolicyStatus = "ACTIVE" | "SUSPENDED" | "MATURED";

export interface AnnuityPolicy {
  id: number;
  policy_number: string;
  holder_name: string;
  monthly_payout: string;
  frequency?: PayoutFrequency;
  principal?: number;
  annual_rate?: number;
  term_years?: number;
  status: PolicyStatus;
}

export interface ScheduleInput {
  principal: number;
  annualInterestRate: number;
  termInYears: number;
  frequency: PayoutFrequency;
}

export interface ScheduleRow {
  period: number;
  paymentCents: number;
  principalCents: number;
  interestCents: number;
  remainingCents: number;
}

export interface ScheduleResult {
  paymentCents: number;
  totalPeriods: number;
  totalPaidCents: number;
  totalInterestCents: number;
  rows: ScheduleRow[];
}
