import { WorkflowStep } from "../types/workflow";

type WorkflowStepperProps = {
  activeStep: WorkflowStep;
  onStepClick: (step: WorkflowStep) => void;
  enabledSteps: WorkflowStep[];
};

const steps: Array<{ id: WorkflowStep; label: string }> = [
  { id: "upload", label: "1. Upload PDFs" },
  { id: "quantify", label: "2. AI Quantify" },
  { id: "generate", label: "3. AI Generate" },
  { id: "download", label: "4. Download" }
];

export function WorkflowStepper({
  activeStep,
  onStepClick,
  enabledSteps
}: WorkflowStepperProps) {
  return (
    <div className="stepper">
      {steps.map((step) => {
        const isActive = activeStep === step.id;
        const isEnabled = enabledSteps.includes(step.id);
        return (
          <button
            key={step.id}
            type="button"
            disabled={!isEnabled}
            onClick={() => onStepClick(step.id)}
            className={`step ${isActive ? "step--active" : ""}`}
          >
            {step.label}
          </button>
        );
      })}
    </div>
  );
}
