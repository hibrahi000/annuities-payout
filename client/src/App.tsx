import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AnnuityPolicy,
  PayoutFrequency,
  PolicyStatus,
} from "./types/annuity";
import {
  calculatePayoutSchedule,
  FALLBACK_POLICIES,
  formatMoney,
  toCents,
} from "./utils/payoutMath";

const API_URL = "http://localhost:4000";

type StatusFilter = "ALL" | PolicyStatus;

export default function App() {
  const [policies, setPolicies] = useState<AnnuityPolicy[]>(FALLBACK_POLICIES);
  const [apiOnline, setApiOnline] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selectedId, setSelectedId] = useState<number>(FALLBACK_POLICIES[0].id);

  // Payout calculator state
  const [principal, setPrincipal] = useState<number>(320000);
  const [annualRate, setAnnualRate] = useState<number>(5.0);
  const [termYears, setTermYears] = useState<number>(20);
  const [frequency, setFrequency] = useState<PayoutFrequency>("MONTHLY");
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  const fetchPolicies = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/policies`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { policies?: AnnuityPolicy[] };
      setPolicies(data.policies ?? []);
      setApiOnline(true);
    } catch {
      setPolicies(FALLBACK_POLICIES);
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    void fetchPolicies();
  }, [fetchPolicies]);

  const activePolicies = useMemo(
    () => policies.filter((p) => p.status === "ACTIVE"),
    [policies]
  );

  const monthlyTotalCents = useMemo(
    () => activePolicies.reduce((sum, p) => sum + toCents(p.monthly_payout), 0),
    [activePolicies]
  );

  const filteredPolicies = useMemo(
    () =>
      statusFilter === "ALL"
        ? policies
        : policies.filter((p) => p.status === statusFilter),
    [policies, statusFilter]
  );

  const schedule = useMemo(
    () =>
      calculatePayoutSchedule({
        principal,
        annualInterestRate: annualRate,
        termInYears: termYears,
        frequency,
      }),
    [principal, annualRate, termYears, frequency]
  );

  function loadPolicyIntoCalculator(policy: AnnuityPolicy) {
    setSelectedId(policy.id);
    if (policy.principal) setPrincipal(policy.principal);
    if (policy.annual_rate !== undefined) setAnnualRate(policy.annual_rate);
    if (policy.term_years !== undefined) setTermYears(policy.term_years);
    setFrequency(policy.frequency ?? "MONTHLY");
  }

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-badge">AP</div>
            <h1>Annuities Payout</h1>
          </div>

          <div className="api-status">
            <span className={`dot ${apiOnline ? "online" : "offline"}`} />
            <span>
              {apiOnline ? "API connected" : "Local preview (API offline)"}
            </span>
            {!apiOnline && (
              <button
                type="button"
                className="link-btn"
                onClick={() => void fetchPolicies()}
              >
                Retry
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="page">
        <section className="summary-row">
          <div className="summary-card">
            <div className="summary-label">Active Policies</div>
            <div className="summary-value num">
              {activePolicies.length} / {policies.length}
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-label">Monthly Payout Total</div>
            <div className="summary-value num">
              {formatMoney(monthlyTotalCents)}
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-label">Estimated Annual Payout</div>
            <div className="summary-value num">
              {formatMoney(monthlyTotalCents * 12)}
            </div>
          </div>
        </section>

        <section className="content-grid">
          {/* Policies List */}
          <div className="card">
            <div className="card-head">
              <h2>Policies</h2>
              <div className="filter-bar">
                {(["ALL", "ACTIVE", "SUSPENDED", "MATURED"] as const).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      className={`filter-btn ${statusFilter === status ? "active" : ""}`}
                      onClick={() => setStatusFilter(status)}
                    >
                      {status === "ALL"
                        ? "All"
                        : status.charAt(0) + status.slice(1).toLowerCase()}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Policy #</th>
                    <th>Holder</th>
                    <th className="right">Monthly</th>
                    <th>Status</th>
                    <th className="right" />
                  </tr>
                </thead>
                <tbody>
                  {filteredPolicies.map((p) => (
                    <tr
                      key={p.id}
                      className={selectedId === p.id ? "selected" : ""}
                    >
                      <td className="mono">{p.policy_number}</td>
                      <td>{p.holder_name}</td>
                      <td className="right num">
                        {formatMoney(toCents(p.monthly_payout))}
                      </td>
                      <td>
                        <span
                          className={`status-tag ${p.status.toLowerCase()}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="right">
                        <button
                          type="button"
                          className="btn-outline"
                          onClick={() => loadPolicyIntoCalculator(p)}
                        >
                          Estimate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payout Estimator */}
          <div className="card">
            <div className="card-head">
              <h2>Payout Estimator</h2>
            </div>

            <div className="card-body">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="principal">Principal ($)</label>
                  <input
                    id="principal"
                    type="number"
                    min={0}
                    step={5000}
                    value={principal}
                    onChange={(e) => setPrincipal(Number(e.target.value) || 0)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="rate">Annual Rate (%)</label>
                  <input
                    id="rate"
                    type="number"
                    min={0}
                    max={25}
                    step={0.25}
                    value={annualRate}
                    onChange={(e) => setAnnualRate(Number(e.target.value) || 0)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="term">Term (Years)</label>
                  <input
                    id="term"
                    type="number"
                    min={1}
                    max={40}
                    value={termYears}
                    onChange={(e) =>
                      setTermYears(Math.max(1, Number(e.target.value) || 1))
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="frequency">Frequency</label>
                  <select
                    id="frequency"
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as PayoutFrequency)
                    }
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="ANNUAL">Annual</option>
                  </select>
                </div>
              </div>

              <div className="result-box">
                <div className="result-label">
                  Estimated {frequency.toLowerCase()} payout
                </div>
                <div className="result-amount num">
                  {formatMoney(schedule.paymentCents)}
                </div>
                <div className="result-meta num">
                  <span>
                    Total payout: <strong>{formatMoney(schedule.totalPaidCents)}</strong>
                  </span>
                  <span>
                    Interest: <strong>{formatMoney(schedule.totalInterestCents)}</strong>
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span className="muted num">
                  {schedule.totalPeriods} scheduled payments
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setShowSchedule((prev) => !prev)}
                >
                  {showSchedule ? "Hide schedule" : "View schedule"}
                </button>
              </div>

              {showSchedule && (
                <div className="schedule-box">
                  <table className="num">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th className="right">Payment</th>
                        <th className="right">Principal</th>
                        <th className="right">Interest</th>
                        <th className="right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedule.rows.slice(0, 24).map((row) => (
                        <tr key={row.period}>
                          <td>{row.period}</td>
                          <td className="right">
                            {formatMoney(row.paymentCents)}
                          </td>
                          <td className="right">
                            {formatMoney(row.principalCents)}
                          </td>
                          <td className="right">
                            {formatMoney(row.interestCents)}
                          </td>
                          <td className="right">
                            {formatMoney(row.remainingCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
