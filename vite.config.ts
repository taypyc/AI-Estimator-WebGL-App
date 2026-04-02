import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";

type FixtureCount = { name: string; count: number; unitCost: number };
type JobType = "upload" | "quantify" | "generate" | "export";
type JobStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
type TimelineType = "created" | "queued" | "running" | "completed" | "failed" | "cancelled" | "retried";

type MockJob = {
  id: string;
  type: JobType;
  createdAt: number;
  durationMs: number;
  message: string;
  attempt: number;
  currentStatus: JobStatus;
  statusOverride?: "failed" | "cancelled";
  failAtMs?: number;
  timeline: Array<{ at: string; type: TimelineType; message: string }>;
  dependsOn?: string;
  result: Record<string, unknown>;
  error?: string;
};

const storePath = resolve(process.cwd(), ".mock-jobs.json");
const jobs = new Map<string, MockJob>();
const failNext: Record<JobType, boolean> = {
  upload: false,
  quantify: false,
  generate: false,
  export: false
};

function loadStore(): void {
  if (!existsSync(storePath)) {
    return;
  }
  try {
    const raw = readFileSync(storePath, "utf8");
    const parsed = JSON.parse(raw) as { jobs?: MockJob[]; failNext?: Partial<Record<JobType, boolean>> };
    (parsed.jobs ?? []).forEach((job) => jobs.set(job.id, job));
    Object.assign(failNext, parsed.failNext ?? {});
  } catch {
    // ignore malformed local store and start fresh
  }
}

function saveStore(): void {
  const payload = { jobs: [...jobs.values()], failNext };
  writeFileSync(storePath, JSON.stringify(payload, null, 2), "utf8");
}

function randomId(prefix: JobType): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function getStatus(job: MockJob): { status: JobStatus; progress: number } {
  if (job.statusOverride === "cancelled") {
    return { status: "cancelled", progress: 100 };
  }
  const elapsed = Date.now() - job.createdAt;
  if (job.failAtMs !== undefined && elapsed >= job.failAtMs) {
    return { status: "failed", progress: 100 };
  }
  if (job.statusOverride === "failed" || job.error) {
    return { status: "failed", progress: 100 };
  }

  if (elapsed <= 500) {
    return { status: "queued", progress: 5 };
  }
  if (elapsed >= job.durationMs) {
    return { status: "completed", progress: 100 };
  }
  const runRatio = (elapsed - 500) / (job.durationMs - 500);
  return { status: "running", progress: Math.max(8, Math.round(runRatio * 95)) };
}

function addEvent(job: MockJob, type: TimelineType, message: string): void {
  job.timeline.push({
    at: new Date().toISOString(),
    type,
    message
  });
}

function summarize(job: MockJob, persist = true) {
  const { status, progress } = getStatus(job);
  if (job.currentStatus !== status) {
    addEvent(job, status, `Status changed to ${status}`);
    job.currentStatus = status;
    if (persist) {
      saveStore();
    }
  }
  return {
    id: job.id,
    type: job.type,
    status,
    progress,
    message: job.message,
    attempt: job.attempt,
    timeline: job.timeline,
    result: status === "completed" ? job.result : undefined,
    error: status === "failed" ? job.error ?? "Job failed" : undefined
  };
}

function parseBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk: Buffer | string) => {
      data += chunk.toString();
    });
    req.on("end", () => {
      if (!data) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function createFixtureCounts(): FixtureCount[] {
  return [
    { name: "2x4 LED Troffer", count: 36 + Math.round(Math.random() * 12), unitCost: 128 },
    { name: "Exit Sign Combo", count: 12 + Math.round(Math.random() * 8), unitCost: 74 },
    { name: "Wall Device Box", count: 50 + Math.round(Math.random() * 15), unitCost: 18 },
    { name: "Panelboard Circuits", count: 18 + Math.round(Math.random() * 10), unitCost: 95 }
  ];
}

function isCompleted(job?: MockJob): boolean {
  if (!job) {
    return false;
  }
  return summarize(job, false).status === "completed";
}

function createJob(input: {
  type: JobType;
  durationMs: number;
  message: string;
  result: Record<string, unknown>;
  dependsOn?: string;
}): MockJob {
  const shouldFail = failNext[input.type];
  if (shouldFail) {
    failNext[input.type] = false;
  }

  const job: MockJob = {
    id: randomId(input.type),
    type: input.type,
    createdAt: Date.now(),
    durationMs: input.durationMs,
    message: input.message,
    attempt: 1,
    currentStatus: "queued",
    timeline: [],
    dependsOn: input.dependsOn,
    result: input.result,
    failAtMs: shouldFail ? Math.round(input.durationMs * 0.65) : undefined,
    error: shouldFail ? `Simulated failure for ${input.type} job` : undefined
  };
  addEvent(job, "created", `${job.type.toUpperCase()} job created`);
  addEvent(job, "queued", "Job placed in queue");
  if (shouldFail) {
    addEvent(job, "created", `Failure simulation armed for this ${input.type} job`);
  }
  jobs.set(job.id, job);
  saveStore();
  return job;
}

loadStore();

function mockApiPlugin(): Plugin {
  return {
    name: "mock-estimator-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) {
          next();
          return;
        }

        try {
          const method = req.method ?? "GET";
          const url = req.url.split("?")[0];

          if (method === "GET" && url === "/api/health") {
            send(res, 200, { ok: true });
            return;
          }

          if (method === "GET" && url === "/api/jobs") {
            const snapshots = [...jobs.values()]
              .sort((a, b) => b.createdAt - a.createdAt)
              .map((job) => summarize(job));
            send(res, 200, snapshots);
            return;
          }

          if (method === "GET" && url === "/api/simulations/fail-next") {
            send(res, 200, failNext);
            return;
          }

          if (method === "POST" && url === "/api/simulations/fail-next") {
            const body = (await parseBody(req)) as { type?: JobType; enabled?: boolean };
            if (!body.type || !(body.type in failNext)) {
              send(res, 400, { error: "Valid job type is required" });
              return;
            }
            failNext[body.type] = body.enabled ?? true;
            saveStore();
            send(res, 200, failNext);
            return;
          }

          if (method === "GET" && url.startsWith("/api/jobs/")) {
            const id = url.replace("/api/jobs/", "");
            const job = jobs.get(id);
            if (!job) {
              send(res, 404, { error: "Job not found" });
              return;
            }
            send(res, 200, summarize(job));
            return;
          }

          if (method === "POST" && url === "/api/jobs/upload") {
            const body = (await parseBody(req)) as { files?: Array<{ name: string; size: number }> };
            const files = body.files ?? [];
            if (files.length === 0) {
              send(res, 400, { error: "No PDF files supplied" });
              return;
            }

            const job = createJob({
              type: "upload",
              durationMs: 4500,
              message: "Preparing drawing sheets and extracting schedules",
              result: {
                preparedSheets: files.length * 4,
                scheduleExtractions: files.length * 2
              }
            });
            send(res, 202, summarize(job));
            return;
          }

          if (method === "POST" && url === "/api/jobs/quantify") {
            const body = (await parseBody(req)) as { uploadJobId?: string };
            const uploadJob = body.uploadJobId ? jobs.get(body.uploadJobId) : undefined;
            if (!uploadJob) {
              send(res, 400, { error: "Upload job is required" });
              return;
            }
            if (!isCompleted(uploadJob)) {
              send(res, 409, { error: "Upload job must be completed first" });
              return;
            }

            const job = createJob({
              type: "quantify",
              durationMs: 5200,
              dependsOn: uploadJob.id,
              message: "Running AI quantity and cost classification",
              result: {
                fixtureCounts: createFixtureCounts()
              }
            });
            send(res, 202, summarize(job));
            return;
          }

          if (method === "POST" && url === "/api/jobs/generate") {
            const body = (await parseBody(req)) as {
              quantifyJobId?: string;
              branchStrategy?: string;
              includeUpsizing?: boolean;
            };
            const quantifyJob = body.quantifyJobId ? jobs.get(body.quantifyJobId) : undefined;
            if (!quantifyJob) {
              send(res, 400, { error: "Quantify job is required" });
              return;
            }
            if (!isCompleted(quantifyJob)) {
              send(res, 409, { error: "Quantify job must be completed first" });
              return;
            }

            const job = createJob({
              type: "generate",
              durationMs: 6200,
              dependsOn: quantifyJob.id,
              message: `Generating ${body.branchStrategy ?? "shortest-path"} routing and conductor sizing`,
              result: {
                routedBranches: 22 + Math.round(Math.random() * 10),
                sizedConductors: body.includeUpsizing ? 58 : 43
              }
            });
            send(res, 202, summarize(job));
            return;
          }

          if (method === "POST" && url === "/api/jobs/export") {
            const body = (await parseBody(req)) as { generateJobId?: string };
            const generateJob = body.generateJobId ? jobs.get(body.generateJobId) : undefined;
            if (!generateJob) {
              send(res, 400, { error: "Generate job is required" });
              return;
            }
            if (!isCompleted(generateJob)) {
              send(res, 409, { error: "Generate job must be completed first" });
              return;
            }

            const job = createJob({
              type: "export",
              durationMs: 3200,
              dependsOn: generateJob.id,
              message: "Building Excel and marked-up PDF package",
              result: {
                excelUrl: "/exports/mock-estimate.xlsx",
                markupPdfUrl: "/exports/mock-markup.pdf"
              }
            });
            send(res, 202, summarize(job));
            return;
          }

          if (method === "POST" && url.match(/^\/api\/jobs\/[^/]+\/cancel$/)) {
            const id = url.split("/")[3];
            const job = jobs.get(id);
            if (!job) {
              send(res, 404, { error: "Job not found" });
              return;
            }
            const status = summarize(job, false).status;
            if (status !== "queued" && status !== "running") {
              send(res, 409, { error: "Only running or queued jobs can be cancelled" });
              return;
            }
            job.statusOverride = "cancelled";
            job.currentStatus = "cancelled";
            addEvent(job, "cancelled", "Job cancelled by user");
            saveStore();
            send(res, 200, summarize(job));
            return;
          }

          if (method === "POST" && url.match(/^\/api\/jobs\/[^/]+\/retry$/)) {
            const id = url.split("/")[3];
            const job = jobs.get(id);
            if (!job) {
              send(res, 404, { error: "Job not found" });
              return;
            }
            const status = summarize(job, false).status;
            if (status !== "failed" && status !== "cancelled") {
              send(res, 409, { error: "Only failed or cancelled jobs can be retried" });
              return;
            }
            job.createdAt = Date.now();
            job.statusOverride = undefined;
            job.error = undefined;
            job.attempt += 1;
            job.currentStatus = "queued";
            if (failNext[job.type]) {
              failNext[job.type] = false;
              job.failAtMs = Math.round(job.durationMs * 0.65);
              job.error = `Simulated failure for ${job.type} job`;
              addEvent(job, "retried", `Failure simulation armed for retry of ${job.type} job`);
            } else {
              job.failAtMs = undefined;
            }
            addEvent(job, "retried", "Job retried by user");
            addEvent(job, "queued", "Job placed in queue");
            saveStore();
            send(res, 200, summarize(job));
            return;
          }

          send(res, 404, { error: "Endpoint not found" });
        } catch (error) {
          send(res, 500, {
            error: error instanceof Error ? error.message : "Internal mock API error"
          });
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), mockApiPlugin()]
});
