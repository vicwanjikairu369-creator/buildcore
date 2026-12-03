import React from "react";

// --- Types ---
export type StepperStep = {
  id: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  /** Force this step to show as completed (overrides parent's completedSteps) */
  completed?: boolean;
  /** Force this step to show as error */
  error?: boolean;
  /** Optional custom content rendered below the title/description */
  content?: React.ReactNode;
};

type StepperProps = {
  steps: StepperStep[];
  /** The 1-based index of the active step (0-based internally handled safely) */
  activeStep?: number;
  /** IDs of completed steps */
  completedSteps?: string[];
  /** Orientation of the stepper */
  orientation?: "horizontal" | "vertical";
  /** Callback when a step marker/label is clicked */
  onStepClick?: (step: StepperStep, index: number) => void;
  /** Only allow clicking steps that are completed or the active step */
  clickableCompletedOnly?: boolean;
  /** Custom class for the wrapper */
  className?: string;
};

// --- Marker renderer ---
const StepMarker = ({
  index,
  step,
  state,
  clickable,
  onClick,
}: {
  index: number;
  step: StepperStep;
  state: "completed" | "active" | "upcoming" | "error";
  clickable: boolean;
  onClick?: () => void;
}) => {
  const baseClass =
    "shrink-0 flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-2";

  const stateClass = {
    completed: "bg-[#16A36A] text-white",
    active: "bg-[#0866FF] text-white ring-4 ring-[#0866FF]/20",
    upcoming: "bg-white border-2 border-[#E4E6EB] text-[#65676B]",
    error: "bg-[#D92D20] text-white",
  }[state];

  const content = (() => {
    if (step.icon && state === "upcoming") return step.icon;
    if (state === "completed") {
      return (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      );
    }
    if (state === "error") {
      return (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      );
    }
    return index + 1;
  })();

  if (clickable) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Go to step ${index + 1}: ${step.title}`}
        className={`${baseClass} ${stateClass} cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`${baseClass} ${stateClass}`}
      aria-hidden="true"
    >
      {content}
    </div>
  );
};

// --- Connector renderer ---
const Connector = ({
  orientation,
  state,
}: {
  orientation: "horizontal" | "vertical";
  state: "completed" | "upcoming";
}) => {
  const lineColor = state === "completed" ? "bg-[#16A36A]" : "bg-[#E4E6EB]";
  if (orientation === "horizontal") {
    return <div className={`hidden md:block flex-1 h-0.5 ${lineColor} transition-colors`} aria-hidden="true" />;
  }
  return <div className={`w-0.5 flex-1 min-h-[24px] ${lineColor} transition-colors`} aria-hidden="true" />;
};

// --- Main Component ---
export function Stepper({
  steps,
  activeStep = 0,
  completedSteps = [],
  orientation = "horizontal",
  onStepClick,
  clickableCompletedOnly = false,
  className = "",
}: StepperProps) {
  // Guard against invalid activeStep
  const safeActive = Math.max(0, Math.min(activeStep, steps.length - 1));

  const getStepState = (step: StepperStep, index: number): "completed" | "active" | "upcoming" | "error" => {
    if (step.error) return "error";
    if (step.completed || completedSteps.includes(step.id)) return "completed";
    if (index === safeActive) return "active";
    return "upcoming";
  };

  const isStepClickable = (step: StepperStep, index: number, state: string): boolean => {
    if (!onStepClick) return false;
    if (step.error) return true; // Allow click to go back and fix
    if (clickableCompletedOnly) return state === "completed";
    return true;
  };

  const isHorizontal = orientation === "horizontal";

  // --- Horizontal layout (default on desktop, vertical on mobile) ---
  if (isHorizontal) {
    return (
      <div className={className}>
        {/* Desktop horizontal */}
        <ol className="hidden md:flex items-center w-full" aria-label="Progress steps">
          {steps.map((step, index) => {
            const state = getStepState(step, index);
            const clickable = isStepClickable(step, index, state);
            const isLast = index === steps.length - 1;

            return (
              <React.Fragment key={step.id}>
                <li
                  className="flex flex-col items-center text-center min-w-0 shrink-0 w-32"
                  aria-current={state === "active" ? "step" : undefined}
                >
                  <StepMarker
                    index={index}
                    step={step}
                    state={state}
                    clickable={clickable}
                    onClick={() => onStepClick?.(step, index)}
                  />
                  <div className="mt-2 px-1">
                    <p
                      className={`text-xs font-semibold truncate ${
                        state === "upcoming"
                          ? "text-[#65676B]"
                          : state === "error"
                          ? "text-[#D92D20]"
                          : "text-[#171717]"
                      }`}
                    >
                      {step.title}
                    </p>
                    {step.description && (
                      <p className="text-[10px] text-[#65676B] mt-0.5 line-clamp-2">
                        {step.description}
                      </p>
                    )}
                    {step.content && <div className="mt-1">{step.content}</div>}
                  </div>
                </li>
                {!isLast && (
                  <li className="flex-1 flex items-center self-start mt-4 px-1" aria-hidden="true">
                    <Connector orientation="horizontal" state={state === "completed" ? "completed" : "upcoming"} />
                  </li>
                )}
              </React.Fragment>
            );
          })}
        </ol>

        {/* Mobile vertical fallback */}
        <div className="md:hidden">
          <Stepper steps={steps} activeStep={activeStep} completedSteps={completedSteps} orientation="vertical" onStepClick={onStepClick} clickableCompletedOnly={clickableCompletedOnly} />
        </div>
      </div>
    );
  }

  // --- Vertical layout ---
  return (
    <ol className={`flex flex-col ${className}`} aria-label="Progress steps">
      {steps.map((step, index) => {
        const state = getStepState(step, index);
        const clickable = isStepClickable(step, index, state);
        const isLast = index === steps.length - 1;

        return (
          <li
            key={step.id}
            className="flex gap-3"
            aria-current={state === "active" ? "step" : undefined}
          >
            {/* Marker + connector column */}
            <div className="flex flex-col items-center shrink-0">
              <StepMarker
                index={index}
                step={step}
                state={state}
                clickable={clickable}
                onClick={() => onStepClick?.(step, index)}
              />
              {!isLast && (
                <div className="flex-1 py-1 w-full flex justify-center" aria-hidden="true">
                  <div className={`w-0.5 h-full min-h-[28px] ${state === "completed" ? "bg-[#16A36A]" : "bg-[#E4E6EB]"}`} />
                </div>
              )}
            </div>

            {/* Content column */}
            <div className={`flex-1 ${isLast ? "" : "pb-6"}`}>
              <div className="pt-1.5">
                <p
                  className={`text-sm font-semibold ${
                    state === "upcoming"
                      ? "text-[#65676B]"
                      : state === "error"
                      ? "text-[#D92D20]"
                      : "text-[#171717]"
                  }`}
                >
                  {step.title}
                </p>
                {step.description && (
                  <p className="text-xs text-[#65676B] mt-0.5">{step.description}</p>
                )}
                {step.content && <div className="mt-2">{step.content}</div>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}