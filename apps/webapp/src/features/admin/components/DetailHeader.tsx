import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconMore, IconUser } from "../../../components/icons";
import { Button } from "../../../components/Button";
import { Bar } from "../../../components/Skeleton";
import { usePresence } from "../../../hooks/usePresence";
import { useMenuKeys } from "../../../hooks/useMenuKeys";
import { cn } from "../../../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// One header for a user and a character (decision 50): the 56px picture (round for a user, square for a
// character's art), the name, one grey line, and the actions in the same place: buttons on a computer,
// the three-dot menu on a phone.

export interface DetailAction {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** A red action (Unlink, Delete): last, under a line in the phone's menu. */
  danger?: boolean;
}

interface DetailHeaderProps {
  picture: { src: string | null; alt: string; shape: "round" | "square"; loading?: boolean };
  name: ReactNode;
  /** The one grey line under the name: the nickname, or the level and class. */
  line?: ReactNode;
  actions: DetailAction[];
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Picture = ({ src, alt, shape, loading }: DetailHeaderProps["picture"]) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const box = cn("w-14 h-14 shrink-0 bg-background", shape === "round" ? "rounded-full" : "rounded-control");
  if (loading) return <Bar className={cn("w-14 h-14 shrink-0", shape === "round" ? "rounded-full" : "rounded-control")} />;
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className={cn(box, shape === "round" ? "object-cover" : "object-contain")}
      />
    );
  }
  return (
    <div className={cn(box, "flex items-center justify-center")}>
      <IconUser size={shape === "round" ? 20 : 24} className="text-tertiary/50" />
    </div>
  );
};

// The phone's three-dot menu: the same actions, the red one last under a line
const ActionsMenu = ({ actions }: { actions: DetailAction[] }) => {
  const [open, setOpen] = useState(false);
  const { mounted, shown } = usePresence(open, "popover");
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useMenuKeys({ open: mounted && open, menuRef, onClose: close, triggerRef: ref });

  const plain = actions.filter((a) => !a.danger);
  const danger = actions.filter((a) => a.danger);
  const item = (a: DetailAction) => (
    <Button
      key={a.label}
      variant={a.danger ? "danger" : "tertiary"}
      role="menuitem"
      onClick={(e) => { e.stopPropagation(); close(); a.onClick(); }}
      className={cn(
        "w-full justify-start h-auto px-4 py-2 text-sm gap-2.5",
        a.danger && "bg-transparent hover:bg-danger/10 border-transparent"
      )}
    >
      <span className={cn("flex-shrink-0 inline-flex", !a.danger && "text-tertiary-heading")}>{a.icon}</span> {a.label}
    </Button>
  );

  return (
    <div ref={ref} className="relative md:hidden">
      <Button
        variant="secondary"
        size="mobile"
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        title="Actions"
        aria-label="Actions"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(open && "bg-tertiary/[8%] border-tertiary/40 text-white")}
      >
        <IconMore size="button" />
      </Button>
      {mounted && (
        <div
          ref={menuRef}
          role="menu"
          className={cn(
            "absolute right-0 top-full mt-1.5 z-popover bg-panel border border-tertiary/[8%] rounded-panel shadow-popover p-1 min-w-[150px] transition-opacity duration-popover",
            shown ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
        >
          {plain.map(item)}
          {plain.length > 0 && danger.length > 0 && <div className="mx-3 h-px bg-tertiary/[8%] my-1" />}
          {danger.map(item)}
        </div>
      )}
    </div>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const DetailHeader = ({ picture, name, line, actions }: DetailHeaderProps) => (
  <div className="bg-panel rounded-panel px-4 md:px-6 py-5 flex items-center gap-5">
    <Picture {...picture} />
    <div className="flex-1 min-w-0 flex flex-col gap-2">
      <div className="flex items-center gap-2.5 min-w-0 h-7">{name}</div>
      {line && <div className="text-sm text-tertiary-heading min-w-0 truncate min-h-5">{line}</div>}
    </div>
    <div className="hidden md:flex items-center gap-2 shrink-0">
      {actions.map((a) => (
        <Button
          key={a.label}
          variant={a.danger ? "danger" : "secondary"}
          size="sm"
          icon={a.icon}
          onClick={(e) => { e.stopPropagation(); a.onClick(); }}
        >
          {a.label}
        </Button>
      ))}
    </div>
    <ActionsMenu actions={actions} />
  </div>
);

/** The header's shape as grey bars, while the page loads. */
export const DetailHeaderSkeleton = () => (
  <div aria-busy className="bg-panel rounded-panel px-4 md:px-6 py-5 flex items-center gap-5">
    <Bar className="w-14 h-14 rounded-control shrink-0" />
    <div className="flex-1 min-w-0 flex flex-col gap-2">
      <span className="flex items-center h-7"><Bar className="h-3.5 w-28" /></span>
      <span className="flex items-center h-5"><Bar className="h-2.5 w-24" /></span>
    </div>
  </div>
);
