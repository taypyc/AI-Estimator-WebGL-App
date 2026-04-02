import { useMemo, useRef, useState } from "react";
import { JobSnapshot, UploadedDrawing } from "../types/workflow";
import { JobProgress } from "./JobProgress";

type UploadPanelProps = {
  files: UploadedDrawing[];
  onFilesAdded: (files: UploadedDrawing[]) => void;
  onRunUpload: () => void;
  uploadJob: JobSnapshot | null;
  onCancelJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
};

function toDrawing(file: File): UploadedDrawing {
  return {
    id: `${file.name}-${file.lastModified}`,
    name: file.name,
    size: file.size
  };
}

export function UploadPanel({
  files,
  onFilesAdded,
  onRunUpload,
  uploadJob,
  onCancelJob,
  onRetryJob
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const totalMb = useMemo(
    () => (files.reduce((acc, file) => acc + file.size, 0) / 1024 / 1024).toFixed(2),
    [files]
  );

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming) {
      return;
    }

    const pdfs = Array.from(incoming).filter((file) => file.type === "application/pdf");
    const unique = pdfs
      .map(toDrawing)
      .filter((next) => !files.some((current) => current.id === next.id));

    if (unique.length > 0) {
      onFilesAdded([...files, ...unique]);
    }
  };

  return (
    <section className="panel">
      <h2>Upload PDF drawings</h2>
      <p className="muted">
        Drag and drop plan sets. The app prepares sheets and extracts panel and fixture schedules.
      </p>
      <div
        className={`dropzone ${isDragging ? "dropzone--active" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyUp={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            inputRef.current?.click();
          }
        }}
      >
        Drop PDFs here or click to browse
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple
          hidden
          onChange={(event) => handleFiles(event.target.files)}
        />
      </div>
      <div className="file-meta">
        <strong>{files.length}</strong> files, <strong>{totalMb} MB</strong> total
      </div>
      <ul className="file-list">
        {files.map((file) => (
          <li key={file.id}>
            <span>{file.name}</span>
            <small>{(file.size / 1024 / 1024).toFixed(2)} MB</small>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={files.length === 0 || uploadJob?.status === "running" || uploadJob?.status === "queued"}
          onClick={onRunUpload}
        >
          Start automated drawing prep
        </button>
      </div>
      <JobProgress job={uploadJob} onCancel={onCancelJob} onRetry={onRetryJob} />
    </section>
  );
}
