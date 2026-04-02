import { JobSnapshot } from "../types/workflow";
import { JobProgress } from "./JobProgress";

type DownloadPanelProps = {
  canDownload: boolean;
  onRunExport: () => void;
  exportJob: JobSnapshot | null;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
};

export function DownloadPanel({
  canDownload,
  onRunExport,
  exportJob,
  onCancelJob,
  onRetryJob
}: DownloadPanelProps) {
  const exportResult = exportJob?.status === "completed" ? exportJob.result : undefined;

  return (
    <section className="panel">
      <h2>Download deliverables</h2>
      <p className="muted">
        Export quantity and cost reports to Excel and get marked-up PDF drawings with properties.
      </p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={!canDownload || exportJob?.status === "running" || exportJob?.status === "queued"}
          onClick={onRunExport}
        >
          Download Excel report
        </button>
        <button
          type="button"
          className="button button--ghost"
          disabled={!canDownload || exportJob?.status !== "completed"}
        >
          Download marked-up PDF set
        </button>
      </div>
      <JobProgress job={exportJob} onCancel={onCancelJob} onRetry={onRetryJob} />
      {exportResult && "excelUrl" in exportResult && (
        <small className="muted">
          Ready: <a href={exportResult.excelUrl}>Excel</a> | <a href={exportResult.markupPdfUrl}>Markup PDF</a>
        </small>
      )}
      {!canDownload && (
        <small className="muted">Finish AI Quantify and AI Generate steps to unlock exports.</small>
      )}
    </section>
  );
}
