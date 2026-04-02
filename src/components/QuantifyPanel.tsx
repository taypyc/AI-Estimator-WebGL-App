import { FixtureCount, JobSnapshot } from "../types/workflow";
import { JobProgress } from "./JobProgress";

type QuantifyPanelProps = {
  fixtureCounts: FixtureCount[];
  onRunQuantify: () => void;
  quantifyJob: JobSnapshot | null;
  canRun: boolean;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
  isFailNextQuantifyArmed: boolean;
  onArmFailNextQuantify: () => void;
};

export function QuantifyPanel({
  fixtureCounts,
  onRunQuantify,
  quantifyJob,
  canRun,
  onCancelJob,
  onRetryJob,
  isFailNextQuantifyArmed,
  onArmFailNextQuantify
}: QuantifyPanelProps) {
  const grandTotal = fixtureCounts.reduce((sum, row) => sum + row.count * row.unitCost, 0);

  return (
    <section className="panel">
      <h2>AI Quantify</h2>
      <p className="muted">
        AI finds and classifies devices and fixtures. Use this QA table to verify counts and costs.
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>Fixture Type</th>
            <th>Count</th>
            <th>Unit Cost</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {fixtureCounts.map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{row.count}</td>
              <td>${row.unitCost.toFixed(2)}</td>
              <td>${(row.count * row.unitCost).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="summary">
        <strong>Estimated material subtotal: ${grandTotal.toFixed(2)}</strong>
        <div className="actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onArmFailNextQuantify}
            disabled={isFailNextQuantifyArmed}
          >
            {isFailNextQuantifyArmed ? "Fail next quantify job armed" : "Fail next quantify job"}
          </button>
          <button
            type="button"
            className="button"
            onClick={onRunQuantify}
            disabled={!canRun || quantifyJob?.status === "running" || quantifyJob?.status === "queued"}
          >
            Run AI quantify
          </button>
        </div>
      </div>
      <JobProgress job={quantifyJob} onCancel={onCancelJob} onRetry={onRetryJob} />
    </section>
  );
}
