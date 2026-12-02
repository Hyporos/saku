import { IconChevronDown } from "./icons";
import { useState, useRef, useEffect, useId, type KeyboardEvent } from "react";
import { cn } from "../lib/utils";
import { Button } from "./Button";
import { usePresence } from "../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface SelectOption {
  label: string;
  value: string;
  // CSS color string — shown as a small circle in the "color" variant
  color?: string;
  // URL — shown as a small avatar image in the "icon" variant
  iconUrl?: string;
}

interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  // What the control picks, for screen readers when no visible label is tied to it ("User", "Category")
  label?: string;
  // "plain" — text only; "color" — colored circle per option; "icon" — small image per option
  variant?: "plain" | "color" | "icon";
  align?: "left" | "right";
  placeholder?: string;
  className?: string;
  // reduces vertical padding to match DatePicker compact
  compact?: boolean;
  // When true: label renders as text-tertiary when the first (default) option is selected, text-white otherwise
  subtle?: boolean;
  // Dimmed and out of reach, like a disabled button
  disabled?: boolean;
  // Red edge and aria-invalid, as the date button shows a date the form refuses
  invalid?: boolean;
  // A small grey word before the choice, in small text ("Sort", decision 49)
  lead?: string;
  // The trigger is the choice itself as a pink title with a small arrow, no box (the dashboard's name, decision 55)
  asTitle?: boolean;
}

const TYPEAHEAD_RESET_MS = 600;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Single-select listbox: focus stays on the trigger and the arrow keys move the active option
const Select = ({
  options,
  value,
  onChange,
  label,
  variant = "plain",
  align = "left",
  placeholder,
  className,
  compact,
  subtle,
  disabled,
  invalid,
  lead,
  asTitle,
}: SelectProps) => {
  const [open, setOpen] = useState(false);
  const { mounted: visible, shown: animating } = usePresence(open, "popover");
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const listId = useId();

  // Close on outside click — use capture phase so it fires before any stopPropagation
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler, true);
    return () => document.removeEventListener("mousedown", handler, true);
  }, []);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, visible]);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  const openList = (at = selectedIndex) => {
    setActive(at >= 0 ? at : 0);
    setOpen(true);
  };

  const choose = (index: number) => {
    const opt = options[index];
    if (opt) onChange(opt.value);
    setOpen(false);
  };

  const typeAhead = (key: string) => {
    const now = Date.now();
    const text = now - typed.current.at > TYPEAHEAD_RESET_MS ? key : typed.current.text + key;
    typed.current = { text, at: now };
    const from = Math.max(0, open ? active : selectedIndex);
    const order = [...options.keys()].map((i) => (i + from + (text.length === 1 ? 1 : 0)) % options.length);
    const hit = order.find((i) => options[i].label.toLowerCase().startsWith(text.toLowerCase()));
    if (hit === undefined) return;
    if (open) setActive(hit);
    else onChange(options[hit].value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        if (!open) return openList();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setActive((i) => Math.min(last, Math.max(0, i + step)));
        return;
      }
      case "Home":
      case "End":
        if (!open) return;
        e.preventDefault();
        setActive(e.key === "Home" ? 0 : last);
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        if (open) choose(active);
        else openList();
        return;
      case "Escape":
        if (!open) return;
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        return;
      case "Tab":
        if (open) setOpen(false);
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeAhead(e.key);
    }
  };

  const optionId = (index: number) => `${listId}-${index}`;
  const shownLabel = selected?.label ?? placeholder ?? "Select…";

  return (
    <div ref={ref} className={cn("relative inline-block", className)}>
      {/* Trigger — Button secondary base */}
      <Button
        type="button"
        variant={asTitle ? "inline" : "secondary"}
        size={compact ? "sm" : "md"}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        // Space opens on keydown; without this its keyup click would close it again
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-label={label ? `${label}: ${shownLabel}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={cn(
          "hit-area",
          asTitle
            ? "max-w-full justify-start text-xl leading-7 font-medium text-accent hover:text-white"
            : "w-full justify-between gap-2.5",
          !asTitle && open && "bg-tertiary/[8%] border-tertiary/40 text-white",
          subtle && selectedIndex === 0 && !open && "text-tertiary",
          subtle && selectedIndex !== 0 && !open && "text-white",
          invalid && "border-danger-text hover:border-danger-text focus-visible:ring-danger-text",
        )}
      >
        {variant === "color" && selected?.color && (
          <span
            className="w-3.5 h-3.5 mb-0.5 rounded-full flex-shrink-0 border border-white/10"
            style={{ backgroundColor: selected.color }}
          />
        )}
        {variant === "icon" && selected?.iconUrl && (
          <img
            src={selected.iconUrl}
            alt=""
            className="w-4 h-4 rounded-full object-cover flex-shrink-0"
          />
        )}
        {lead && <span className="text-xs text-tertiary-heading flex-shrink-0">{lead}</span>}
        <span className={cn("text-left truncate", !asTitle && "flex-1", asTitle ? "" : lead ? "text-xs" : "text-sm")}>{shownLabel}</span>
        <IconChevronDown
          size="chevron"
          aria-hidden
          className={cn(
            "flex-shrink-0 text-current transition-[transform,opacity] duration-fast motion-reduce:transition-none",
            asTitle ? "opacity-70" : "ml-auto opacity-50",
            open && "rotate-180 opacity-80"
          )}
        />
      </Button>

      {/* Listbox — always in the DOM so aria-controls points at something */}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!visible}
        className={cn(
          "absolute top-full mt-1 z-popover bg-panel border border-tertiary/[8%] rounded-panel shadow-popover py-1 min-w-full max-h-64 overflow-y-auto transition-opacity duration-popover",
          align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left",
          animating ? "opacity-100" : "opacity-0"
        )}
      >
        {options.map((opt, i) => (
          <div
            key={opt.value}
            id={optionId(i)}
            data-index={i}
            role="option"
            aria-selected={opt.value === value}
            // Keep focus on the trigger so the keyboard state survives a mouse pick
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => choose(i)}
            className={cn(
              "w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors cursor-pointer select-none",
              opt.value === value
                ? "text-accent bg-accent/10"
                : i === active
                  ? "text-white bg-background/60"
                  : "text-tertiary"
            )}
          >
            {variant === "color" && opt.color && (
              <span
                className="w-3.5 h-3.5 mb-0.5 rounded-full flex-shrink-0 border border-white/10"
                style={{ backgroundColor: opt.color }}
              />
            )}
            {variant === "icon" && opt.iconUrl && (
              <img
                src={opt.iconUrl}
                alt=""
                className="w-4 h-4 rounded-full object-cover flex-shrink-0"
              />
            )}
            {opt.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Select;
