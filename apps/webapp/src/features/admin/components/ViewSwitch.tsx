import { useRef, type KeyboardEvent } from "react";
import { cn } from "../../../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ViewSwitchOption<T extends string> {
  value: T;
  label: string;
  /** Shown beside the label; null while it is still loading. */
  count: number | null;
}

interface ViewSwitchProps<T extends string> {
  /** The group's accessible name. */
  label: string;
  options: ViewSwitchOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Picks one of a few views of the same list: a radio group, so Tab reaches the chosen one and the
 * arrow keys (and Home and End) move the choice. Touch gets the 44px hit area of `hit-area`.
 */
export const ViewSwitch = <T extends string>({ label, options, value, onChange }: ViewSwitchProps<T>) => {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const select = (index: number) => {
    const next = options[(index + options.length) % options.length];
    onChange(next.value);
    refs.current[(index + options.length) % options.length]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = options.findIndex((o) => o.value === value);
    const moves: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowDown: current + 1,
      ArrowLeft: current - 1,
      ArrowUp: current - 1,
      Home: 0,
      End: options.length - 1,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    select(moves[e.key]);
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-control border border-tertiary/20 bg-background p-0.5"
    >
      {options.map((option, i) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "hit-area relative inline-flex h-[28px] items-center gap-2 rounded-md px-3 text-xs transition-colors",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50",
              checked ? "bg-accent/10 text-accent" : "text-tertiary hover:text-white"
            )}
          >
            {option.label}
            <span
              className={cn(
                "min-w-[2ch] rounded-full px-1.5 text-center text-[11px] leading-4",
                checked ? "bg-accent/15" : "bg-tertiary/10 text-tertiary/70"
              )}
            >
              {option.count ?? "…"}
            </span>
          </button>
        );
      })}
    </div>
  );
};
