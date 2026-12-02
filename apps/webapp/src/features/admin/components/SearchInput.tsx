import { IconClose, IconSearch } from "../../../components/icons";
import { Button } from "../../../components/Button";
import { cn } from "../../../lib/utils";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Overrides the default input sizing (`flex-1 min-w-0`). */
  inputClassName?: string;
}

// On the bar that holds a SearchInput: the keyboard focus ring goes round the whole bar
export const SEARCH_BAR_RING =
  "has-[input:focus-visible]:ring-1 has-[input:focus-visible]:ring-inset has-[input:focus-visible]:ring-accent/50";

/**
 * Search icon + text input, meant to sit inside a ListPanel filter bar alongside
 * optional trailing controls (date pickers, filter dropdowns).
 */
export const SearchInput = ({ value, onChange, placeholder, inputClassName }: SearchInputProps) => (
  <>
    <IconSearch size="button" className="text-tertiary/50 flex-shrink-0" />
    <input
      type="text"
      placeholder={placeholder}
      aria-label={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && value) {
          e.preventDefault();
          onChange("");
        }
      }}
      className={cn(
        "bg-transparent text-sm text-white placeholder-tertiary/50 focus:outline-none",
        inputClassName ?? "flex-1 min-w-0"
      )}
    />
    {value && (
      <Button
        variant="inline"
        onClick={() => onChange("")}
        aria-label="Clear search"
        title="Clear"
        icon={<IconClose size="button" />}
        className="text-tertiary/50 hover:text-white shrink-0"
      />
    )}
  </>
);
