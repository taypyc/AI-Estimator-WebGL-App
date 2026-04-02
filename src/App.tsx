import { useEffect, useMemo, useState } from "react";
import {
  cancelJob,
  createExportJob,
  createGenerateJob,
  createQuantifyJob,
  createUploadJob,
  getFailureSimulation,
  getJobs,
  setFailNextJob,
  retryJob
} from "./api/client";
import { DownloadPanel } from "./components/DownloadPanel";
import { FailureSimulationPanel } from "./components/FailureSimulationPanel";
import { GeneratePanel } from "./components/GeneratePanel";
import { JobTimeline } from "./components/JobTimeline";
import { QuantifyPanel } from "./components/QuantifyPanel";
import { UploadPanel } from "./components/UploadPanel";
import { Viewer3D } from "./components/Viewer3D";
import { WorkflowStepper } from "./components/WorkflowStepper";
import { FailureSimulationState, FixtureCount, JobSnapshot, JobType, UploadedDrawing, WorkflowStep } from "./types/workflow";

const defaultFailureSimulation: FailureSimulationState = {
  upload: false,
  quantify: false,
  generate: false,
  export: false
};

function App() {
  const [step, setStep] = useState<WorkflowStep>("upload");
  const [files, setFiles] = useState<UploadedDrawing[]>([]);
  const [fixtureCounts, setFixtureCounts] = useState<FixtureCount[]>([]);
  const [branchStrategy, setBranchStrategy] = useState("shortest-path");
  const [includeUpsizing, setIncludeUpsizing] = useState(true);
  const [uploadJob, setUploadJob] = useState<JobSnapshot | null>(null);
  const [quantifyJob, setQuantifyJob] = useState<JobSnapshot | null>(null);
  const [generateJob, setGenerateJob] = useState<JobSnapshot | null>(null);
  const [exportJob, setExportJob] = useState<JobSnapshot | null>(null);
  const [allJobs, setAllJobs] = useState<JobSnapshot[]>([]);
  const [failureSimulation, setFailureSimulation] = useState<FailureSimulationState>(defaultFailureSimulation);
  const [error, setError] = useState<string | null>(null);

  const canQuantify = uploadJob?.status === "completed";
  const canGenerate = quantifyJob?.status === "completed";
  const canDownload = generateJob?.status === "completed";

  const enabledSteps: WorkflowStep[] = useMemo(() => {
    const steps: WorkflowStep[] = ["upload"];
    if (canQuantify) {
      steps.push("quantify");
    }
    if (canGenerate) {
      steps.push("generate");
    }
    if (canDownload) {
      steps.push("download");
    }
    return steps;
  }, [canDownload, canGenerate, canQuantify]);

  const syncFromJobs = (jobs: JobSnapshot[]) => {
    setAllJobs(jobs);
    const latestUpload = jobs.find((job) => job.type === "upload") ?? null;
    const latestQuantify = jobs.find((job) => job.type === "quantify") ?? null;
    const latestGenerate = jobs.find((job) => job.type === "generate") ?? null;
    const latestExport = jobs.find((job) => job.type === "export") ?? null;

    setUploadJob(latestUpload);
    setQuantifyJob(latestQuantify);
    setGenerateJob(latestGenerate);
    setExportJob(latestExport);

    if (latestQuantify?.status === "completed" && latestQuantify.result && "fixtureCounts" in latestQuantify.result) {
      setFixtureCounts(latestQuantify.result.fixtureCounts);
    }

    setStep((current) => {
      if (current === "upload" && latestUpload?.status === "completed") {
        return "quantify";
      }
      if (current === "quantify" && latestQuantify?.status === "completed") {
        return "generate";
      }
      if (current === "generate" && latestGenerate?.status === "completed") {
        return "download";
      }
      return current;
    });
  };

  useEffect(() => {
    let mounted = true;

    const tick = async () => {
      try {
        const [jobs, simulation] = await Promise.all([getJobs(), getFailureSimulation()]);
        if (!mounted) {
          return;
        }
        syncFromJobs(jobs);
        setFailureSimulation(simulation);
      } catch (pollError) {
        if (!mounted) {
          return;
        }
        setError(pollError instanceof Error ? pollError.message : "Failed to poll jobs");
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const totalFixtures = fixtureCounts.reduce((sum, row) => sum + row.count, 0);

  const handleStartUpload = async () => {
    try {
      setError(null);
      const job = await createUploadJob(files);
      setUploadJob(job);
      setQuantifyJob(null);
      setGenerateJob(null);
      setExportJob(null);
      setFixtureCounts([]);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to start upload job");
    }
  };

  const handleStartQuantify = async () => {
    if (!uploadJob || uploadJob.status !== "completed") {
      return;
    }

    try {
      setError(null);
      const job = await createQuantifyJob(uploadJob.id);
      setQuantifyJob(job);
      setGenerateJob(null);
      setExportJob(null);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to start quantify job");
    }
  };

  const handleStartGenerate = async () => {
    if (!quantifyJob || quantifyJob.status !== "completed") {
      return;
    }

    try {
      setError(null);
      const job = await createGenerateJob({
        quantifyJobId: quantifyJob.id,
        branchStrategy,
        includeUpsizing
      });
      setGenerateJob(job);
      setExportJob(null);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to start generate job");
    }
  };

  const handleStartExport = async () => {
    if (!generateJob || generateJob.status !== "completed") {
      return;
    }

    try {
      setError(null);
      const job = await createExportJob(generateJob.id);
      setExportJob(job);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to start export job");
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      setError(null);
      const job = await cancelJob(jobId);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
      const latestJobs = await getJobs();
      syncFromJobs(latestJobs);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to cancel job");
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      setError(null);
      const job = await retryJob(jobId);
      setAllJobs((prev) => [job, ...prev.filter((existing) => existing.id !== job.id)]);
      const latestJobs = await getJobs();
      syncFromJobs(latestJobs);
    } catch (jobError) {
      setError(jobError instanceof Error ? jobError.message : "Failed to retry job");
    }
  };

  const handleToggleFailureSimulation = async (type: JobType, enabled: boolean) => {
    try {
      setError(null);
      const state = await setFailNextJob(type, enabled);
      setFailureSimulation(state);
    } catch (simulationError) {
      setError(simulationError instanceof Error ? simulationError.message : "Failed to update failure simulation");
    }
  };

  const handleArmFailNextQuantify = async () => {
    await handleToggleFailureSimulation("quantify", true);
  };

  return (
    <main className="app-shell">
      <header>
        <h1>AI Estimator for Electrical Drawings</h1>
        <p className="muted">
          Interactive WebGL + Three.js estimating workflow for quantity takeoff, routing, and exports.
        </p>
      </header>

      <WorkflowStepper activeStep={step} onStepClick={setStep} enabledSteps={enabledSteps} />
      {error && <div className="error-banner">{error}</div>}
      <FailureSimulationPanel state={failureSimulation} onToggle={handleToggleFailureSimulation} />

      <section className="content">
        <div className="left">
          {step === "upload" && (
            <UploadPanel
              files={files}
              onFilesAdded={setFiles}
              onRunUpload={handleStartUpload}
              uploadJob={uploadJob}
              onCancelJob={handleCancelJob}
              onRetryJob={handleRetryJob}
            />
          )}
          {step === "quantify" && (
            <QuantifyPanel
              fixtureCounts={fixtureCounts}
              onRunQuantify={handleStartQuantify}
              quantifyJob={quantifyJob}
              canRun={canQuantify}
              onCancelJob={handleCancelJob}
              onRetryJob={handleRetryJob}
              isFailNextQuantifyArmed={failureSimulation.quantify}
              onArmFailNextQuantify={handleArmFailNextQuantify}
            />
          )}
          {step === "generate" && (
            <GeneratePanel
              branchStrategy={branchStrategy}
              onBranchStrategyChange={setBranchStrategy}
              includeUpsizing={includeUpsizing}
              onIncludeUpsizingChange={setIncludeUpsizing}
              onRunGenerate={handleStartGenerate}
              generateJob={generateJob}
              canRun={canGenerate}
              onCancelJob={handleCancelJob}
              onRetryJob={handleRetryJob}
            />
          )}
          {step === "download" && (
            <DownloadPanel
              canDownload={canDownload}
              onRunExport={handleStartExport}
              exportJob={exportJob}
              onCancelJob={handleCancelJob}
              onRetryJob={handleRetryJob}
            />
          )}
        </div>
        <div className="right">
          <h3>3D Routing and Fixture Preview</h3>
          <p className="muted">
            Strategy: <strong>{branchStrategy}</strong> | Upsizing:{" "}
            <strong>{includeUpsizing ? "enabled" : "disabled"}</strong>
          </p>
          <Viewer3D fixtureCount={totalFixtures} />
        </div>
      </section>
      <JobTimeline jobs={allJobs} />
    </main>
  );
}

export default App;
