import { JobSnapshot } from "../types/workflow";

type JobProgressProps = {
  job: JobSnapshot | null;
  onCancel?: (jobId: string) => void;
  onRetry?: (jobId: string) => void;
};

export function JobProgress({ job, onCancel, onRetry }: JobProgressProps) {
  if (!job) {
    return null;
  }

  const canCancel = job.status === "queued" || job.status === "running";
  const canRetry = job.status === "failed" || job.status === "cancelled";

  return (
    <div className="job">
      <div className="job__header">
        <strong>{job.type.toUpperCase()} job</strong>
        <span className={`job__status job__status--${job.status}`}>{job.status}</span>
      </div>
      <div className="job__bar">
        <div className="job__bar-fill" style={{ width: `${job.progress}%` }} />
      </div>
      <small className="muted">Attempt {job.attempt}</small>
      <div className="actions">
        <button type="button" className="button button--ghost" disabled={!canCancel} onClick={() => onCancel?.(job.id)}>
          Cancel
        </button>
        <button type="button" className="button" disabled={!canRetry} onClick={() => onRetry?.(job.id)}>
          Retry
        </button>
      </div>
      <small className="muted">{job.error ?? job.message}</small>
    </div>
  );
}
