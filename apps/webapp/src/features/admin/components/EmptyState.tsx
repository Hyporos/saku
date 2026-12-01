import type { ReactNode } from "react";
import { FaExclamationTriangle } from "react-icons/fa";
import { Button } from "../../../components/Button";
import { cn } from "../../../lib/utils";

interface EmptyStateProps {
  icon: ReactNode;
  message: ReactNode;
  /** A button under the message, such as Retry. */
  action?: ReactNode;
  /** Error blocks are announced. */
  role?: "alert" | "status";
  className?: string;
}

/** Centered icon + message, sized to fill the table scroll area. The empty, not found and error blocks of every panel. */
export const EmptyState = ({ icon, message, action, role, className }: EmptyStateProps) => (
  <div role={role} className={cn("h-full flex flex-col items-center justify-center gap-3 text-tertiary/50 text-center", className)}>
    {icon}
    <p className="text-sm">{message}</p>
    {action}
  </div>
);

/** The list error block: what failed, and Retry when it can be tried again. */
export const ErrorState = ({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) => (
  <EmptyState
    role="alert"
    icon={<FaExclamationTriangle size={24} />}
    message={message}
    action={onRetry && <Button size="sm" onClick={onRetry}>Retry</Button>}
    className={className}
  />
);
