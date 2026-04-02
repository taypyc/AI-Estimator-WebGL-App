import { FailureSimulationState, JobType } from "../types/workflow";

type FailureSimulationPanelProps = {
  state: FailureSimulationState;
  onToggle: (type: JobType, enabled: boolean) => void;
};

const types: JobType[] = ["upload", "quantify", "generate", "export"];

export function FailureSimulationPanel({ state, onToggle }: FailureSimulationPanelProps) {
  return (
    <section className="panel simulation">
      <h3>Failure simulation controls</h3>
      <p className="muted">Demo retry flow by forcing the next job of a type to fail.</p>
      <div className="simulation-grid">
        {types.map((type) => (
          <label key={type} className="checkbox">
            <input type="checkbox" checked={state[type]} onChange={(event) => onToggle(type, event.target.checked)} />
            Fail next {type} job
          </label>
        ))}
      </div>
    </section>
  );
}
