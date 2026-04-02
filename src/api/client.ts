import { FailureSimulationState, JobSnapshot, JobType, UploadedDrawing } from "../types/workflow";

type RequestInitJson = Omit<RequestInit, "body"> & {
  body?: unknown;
};

async function request<T>(path: string, init?: RequestInitJson): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function createUploadJob(files: UploadedDrawing[]): Promise<JobSnapshot> {
  return request<JobSnapshot>("/api/jobs/upload", { method: "POST", body: { files } });
}

export async function createQuantifyJob(uploadJobId: string): Promise<JobSnapshot> {
  return request<JobSnapshot>("/api/jobs/quantify", { method: "POST", body: { uploadJobId } });
}

export async function createGenerateJob(input: {
  quantifyJobId: string;
  branchStrategy: string;
  includeUpsizing: boolean;
}): Promise<JobSnapshot> {
  return request<JobSnapshot>("/api/jobs/generate", { method: "POST", body: input });
}

export async function createExportJob(generateJobId: string): Promise<JobSnapshot> {
  return request<JobSnapshot>("/api/jobs/export", { method: "POST", body: { generateJobId } });
}

export async function getJob(jobId: string): Promise<JobSnapshot> {
  return request<JobSnapshot>(`/api/jobs/${jobId}`);
}

export async function getJobs(): Promise<JobSnapshot[]> {
  return request<JobSnapshot[]>("/api/jobs");
}

export async function cancelJob(jobId: string): Promise<JobSnapshot> {
  return request<JobSnapshot>(`/api/jobs/${jobId}/cancel`, { method: "POST" });
}

export async function retryJob(jobId: string): Promise<JobSnapshot> {
  return request<JobSnapshot>(`/api/jobs/${jobId}/retry`, { method: "POST" });
}

export async function getFailureSimulation(): Promise<FailureSimulationState> {
  return request<FailureSimulationState>("/api/simulations/fail-next");
}

export async function setFailNextJob(type: JobType, enabled: boolean): Promise<FailureSimulationState> {
  return request<FailureSimulationState>("/api/simulations/fail-next", {
    method: "POST",
    body: { type, enabled }
  });
}
