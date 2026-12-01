import { FaSpinner } from "react-icons/fa";
import { cn } from "../lib/utils";

interface SpinnerProps {
  size?: number;
  className?: string;
  /** Wrap in a flex-1 box that centers the spinner — for full-panel loading states. */
  center?: boolean;
}

export const Spinner = ({ size = 20, className, center }: SpinnerProps) => {
  const spinner = (
    <span role="status" className="inline-flex items-center gap-2 text-tertiary/50">
      <FaSpinner size={size} aria-hidden className={cn("animate-spin", className)} />
      {/* With motion reduced the icon stands still, so the word says it is loading */}
      <span className="sr-only motion-reduce:not-sr-only motion-reduce:text-sm">Loading</span>
    </span>
  );
  if (!center) return spinner;
  return <div className="flex-1 flex items-center justify-center">{spinner}</div>;
};

export default Spinner;
