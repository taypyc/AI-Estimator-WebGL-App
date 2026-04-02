import { JobSnapshot, JobTimelineEvent } from "../types/workflow";

type TimelineRow = JobTimelineEvent & { jobId: string; jobType: string; attempt: number };

type JobTimelineProps = {
  jobs: JobSnapshot[];
};

export function JobTimeline({ jobs }: JobTimelineProps) {
  const rows: TimelineRow[] = jobs
    .flatMap((job) =>
      job.timeline.map((event) => ({
        ...event,
        jobId: job.id,
        jobType: job.type,
        attempt: job.attempt
      }))
    )
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <section className="panel timeline">
      <h3>Job timeline (QA traceability)</h3>
      {rows.length === 0 && <p className="muted">No job events yet.</p>}
      {rows.length > 0 && (
        <ul className="timeline-list">
          {rows.map((row, index) => (
            <li key={`${row.jobId}-${row.at}-${index}`}>
              <div>
                <strong>{new Date(row.at).toLocaleString()}</strong>
                <span className="muted">
                  {" "}
                  | {row.jobType.toUpperCase()} | {row.jobId} | attempt {row.attempt}
                </span>
              </div>
              <div>{row.type.toUpperCase()}: {row.message}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
