import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
// Every text field's edge and its states (decision 24): resting, focused, invalid (aria-invalid), disabled.
export const FIELD_EDGE =
  "border border-tertiary-edge focus:outline-none focus:border-accent-edge aria-[invalid=true]:border-danger-text disabled:border-tertiary-edge-off disabled:text-tertiary/60 disabled:cursor-default";
