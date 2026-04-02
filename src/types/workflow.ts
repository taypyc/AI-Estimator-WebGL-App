export type WorkflowStep = "upload" | "quantify" | "generate" | "download";

export type UploadedDrawing = {
  id: string;
  name: string;
  size: number;
};

export type FixtureCount = {
  name: string;
  count: number;
  unitCost: number;
};

export type JobType = "upload" | "quantify" | "generate" | "export";

export type JobStatus = "queued" | "running" | "completed" | "failed" | "cancelled";

export type JobTimelineEvent = {
  at: string;
  type: "created" | "queued" | "running" | "completed" | "failed" | "cancelled" | "retried";
  message: string;
};

export type UploadResult = {
  preparedSheets: number;
  scheduleExtractions: number;
};

export type QuantifyResult = {
  fixtureCounts: FixtureCount[];
};

export type GenerateResult = {
  routedBranches: number;
  sizedConductors: number;
};

export type ExportResult = {
  excelUrl: string;
  markupPdfUrl: string;
};

export type JobResult = UploadResult | QuantifyResult | GenerateResult | ExportResult;

export type JobSnapshot = {
  id: string;
  type: JobType;
  status: JobStatus;
  progress: number;
  message: string;
  attempt: number;
  timeline: JobTimelineEvent[];
  result?: JobResult;
  error?: string;
};

export type FailureSimulationState = Record<JobType, boolean>;
