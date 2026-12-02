import type {
  AnnuityPolicy,
  PayoutFrequency,
  ScheduleInput,
  ScheduleResult,
  ScheduleRow,
} from "../types/annuity";

const PERIODS_PER_YEAR: Record<PayoutFrequency, number> = {
  MONTHLY: 12,
  QUARTERLY: 4,
  ANNUAL: 1,
};

export function toCents(amount: number | string): number {
  const n = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function calculatePayoutSchedule(input: ScheduleInput): ScheduleResult {
  const principalCents = Math.max(0, toCents(input.principal));
  const perYear = PERIODS_PER_YEAR[input.frequency];
  const totalPeriods = Math.max(1, Math.round(input.termInYears * perYear));
  const rate = Math.max(0, input.annualInterestRate) / 100 / perYear;

  if (principalCents === 0) {
    return {
      paymentCents: 0,
      totalPeriods,
      totalPaidCents: 0,
      totalInterestCents: 0,
      rows: [],
    };
  }

  let basePaymentCents: number;
  if (rate === 0) {
    basePaymentCents = Math.floor(principalCents / totalPeriods);
  } else {
    const factor = Math.pow(1 + rate, totalPeriods);
    basePaymentCents = Math.round((principalCents * (rate * factor)) / (factor - 1));
  }

  let remaining = principalCents;
  let totalPaidCents = 0;
  let totalInterestCents = 0;
  const rows: ScheduleRow[] = [];

  for (let period = 1; period <= totalPeriods; period++) {
    const interestCents = rate === 0 ? 0 : Math.round(remaining * rate);
    const isLast = period === totalPeriods;

    const principalPortion = isLast
      ? remaining
      : Math.max(0, Math.min(remaining, basePaymentCents - interestCents));
    const paymentCents = isLast ? principalPortion + interestCents : basePaymentCents;

    remaining = Math.max(0, remaining - principalPortion);
    totalPaidCents += paymentCents;
    totalInterestCents += interestCents;

    rows.push({
      period,
      paymentCents,
      principalCents: principalPortion,
      interestCents,
      remainingCents: remaining,
    });
  }

  return {
    paymentCents: rows[0]?.paymentCents ?? basePaymentCents,
    totalPeriods,
    totalPaidCents,
    totalInterestCents,
    rows,
  };
}

// Fallback policies shown locally when the backend server isn't running
export const FALLBACK_POLICIES: AnnuityPolicy[] = [
  {
    id: 1,
    policy_number: "ANN-1001",
    holder_name: "Sarah Chen",
    monthly_payout: "2150.00",
    frequency: "MONTHLY",
    principal: 320000,
    annual_rate: 5.0,
    term_years: 20,
    status: "ACTIVE",
  },
  {
    id: 2,
    policy_number: "ANN-1002",
    holder_name: "Robert Alvarez",
    monthly_payout: "3400.00",
    frequency: "MONTHLY",
    principal: 450000,
    annual_rate: 4.75,
    term_years: 15,
    status: "ACTIVE",
  },
  {
    id: 3,
    policy_number: "ANN-1003",
    holder_name: "Maya Patel",
    monthly_payout: "4800.00",
    frequency: "QUARTERLY",
    principal: 600000,
    annual_rate: 5.25,
    term_years: 20,
    status: "ACTIVE",
  },
  {
    id: 4,
    policy_number: "ANN-1004",
    holder_name: "James Carter",
    monthly_payout: "1750.00",
    frequency: "MONTHLY",
    principal: 210000,
    annual_rate: 4.25,
    term_years: 15,
    status: "SUSPENDED",
  },
  {
    id: 5,
    policy_number: "ANN-1005",
    holder_name: "Linda Brooks",
    monthly_payout: "1450.00",
    frequency: "ANNUAL",
    principal: 180000,
    annual_rate: 4.0,
    term_years: 10,
    status: "MATURED",
  },
];
