import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
// Every text field's edge and its states (decisions 42 and 56): resting grey; focused a thicker pink edge;
// invalid (aria-invalid) red, with room on the right for the warning mark (FieldBox); disabled sinks into the
// panel colour with the resting edge.
export const FIELD_EDGE =
  "border border-tertiary-edge focus:outline-none focus:border-accent-edge focus:ring-1 focus:ring-inset focus:ring-accent-edge aria-[invalid=true]:border-danger-text aria-[invalid=true]:ring-danger-text aria-[invalid=true]:pr-10 disabled:bg-panel disabled:text-tertiary/60 disabled:cursor-default";
