import { JobSnapshot } from "../types/workflow";
import { JobProgress } from "./JobProgress";

type GeneratePanelProps = {
  branchStrategy: string;
  onBranchStrategyChange: (value: string) => void;
  includeUpsizing: boolean;
  onIncludeUpsizingChange: (value: boolean) => void;
  onRunGenerate: () => void;
  generateJob: JobSnapshot | null;
  canRun: boolean;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
};

export function GeneratePanel({
  branchStrategy,
  onBranchStrategyChange,
  includeUpsizing,
  onIncludeUpsizingChange,
  onRunGenerate,
  generateJob,
  canRun,
  onCancelJob,
  onRetryJob
}: GeneratePanelProps) {
  return (
    <section className="panel">
      <h2>AI Generate</h2>
      <p className="muted">
        Configure design rules. AI computes branch routing and wire sizing based on your guidelines.
      </p>
      <div className="form-row">
        <label htmlFor="branch-strategy">Branch routing style</label>
        <select
          id="branch-strategy"
          value={branchStrategy}
          onChange={(event) => onBranchStrategyChange(event.target.value)}
        >
          <option value="shortest-path">Shortest path</option>
          <option value="balanced-load">Balanced load</option>
          <option value="reduce-conduit">Reduce conduit runs</option>
        </select>
      </div>
      <div className="form-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={includeUpsizing}
            onChange={(event) => onIncludeUpsizingChange(event.target.checked)}
          />
          Allow AI wire upsizing for voltage drop
        </label>
      </div>
      <div className="notice">
        Generated output includes route layers, conductor sizes, and annotation properties.
      </div>
      <div className="actions">
        <button
          type="button"
          className="button"
          onClick={onRunGenerate}
          disabled={!canRun || generateJob?.status === "running" || generateJob?.status === "queued"}
        >
          Run AI branch routing and wire sizing
        </button>
      </div>
      <JobProgress job={generateJob} onCancel={onCancelJob} onRetry={onRetryJob} />
    </section>
  );
}
