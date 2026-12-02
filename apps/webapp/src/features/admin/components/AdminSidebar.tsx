import { IconRefresh } from "../../../components/icons";
import { useEffect, useState } from "react";
import { cn } from "../../../lib/utils";
import { slide } from "../../../lib/motion";
import { dialogProps, useDialog } from "../../../hooks/useDialog";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";
import Divider from "../../../components/Divider";
import { useBusy } from "../../../hooks/useBusy";

interface AdminSidebarProps {
  panelId: string;
  isOpen: boolean;
  onClose: () => void;
}

const MOBILE_QUERY = "(max-width: 767px)";

const useIsMobile = () => {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
};

export const AdminSidebar = ({ panelId, isOpen, onClose }: AdminSidebarProps) => {
  const {
    activeSection, navigateToSection, navItems,
    activeToolSection, navigateToToolSection, monitoringItems, toolItems,
    refreshAllData,
  } = useAdminContext();
  const isMobile = useIsMobile();
  const [refreshing, runRefresh] = useBusy();
  const isDrawer = isMobile && isOpen;
  const ref = useDialog<HTMLElement>(isDrawer, onClose);

  // Off-screen on phones while closed: keep its links out of the tab order and the reading order
  const hidden = isMobile && !isOpen;
  useEffect(() => {
    if (ref.current) ref.current.inert = hidden;
  }, [ref, hidden]);

  return (
    <aside
      ref={ref}
      id={panelId}
      aria-label="Admin sections"
      {...(isDrawer ? dialogProps : {})}
      className={cn(
      "bg-panel flex flex-col gap-1 p-4 w-[220px] flex-shrink-0 border-r border-tertiary/[6%]",
      "fixed top-0 left-0 h-full z-panel",
      slide(isOpen, "left"),
      "md:static md:z-auto md:h-auto md:translate-x-0 md:opacity-100 md:visible md:transition-none",
      "focus:outline-none"
    )}>

      <p className="text-xs text-tertiary-heading uppercase tracking-wide px-4 pt-3 pb-2 font-medium">
        Database
      </p>
      {navItems.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => { navigateToSection(id); onClose(); }}
          aria-current={activeSection === id && activeToolSection === null ? "page" : undefined}
          className={cn(
            "hit-area relative flex items-center gap-3 rounded-control px-4 py-2.5 text-sm text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50",
            activeSection === id && activeToolSection === null
              ? "bg-background/80 text-accent"
              : "text-tertiary hover:text-white hover:bg-background/40"
          )}
        >
          <Icon size="nav" className="flex-shrink-0" />
          {label}
        </button>
      ))}

      <Divider className="w-auto mx-2 my-2" />

      <p className="text-xs text-tertiary-heading uppercase tracking-wide px-4 pt-1 pb-2 font-medium">
        Tools
      </p>
      {toolItems.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => { navigateToToolSection(id); onClose(); }}
          aria-current={activeToolSection === id ? "page" : undefined}
          className={cn(
            "hit-area relative flex items-center gap-3 rounded-control px-4 py-2.5 text-sm text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50",
            activeToolSection === id
              ? "bg-background/80 text-accent"
              : "text-tertiary hover:text-white hover:bg-background/40"
          )}
        >
          <Icon size="nav" className="flex-shrink-0" />
          {label}
        </button>
      ))}

      <Divider className="w-auto mx-2 my-2" />

      <p className="text-xs text-tertiary-heading uppercase tracking-wide px-4 pt-1 pb-2 font-medium">
        Monitoring
      </p>
      {monitoringItems.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => { navigateToToolSection(id); onClose(); }}
          aria-current={activeToolSection === id ? "page" : undefined}
          className={cn(
            "hit-area relative flex items-center gap-3 rounded-control px-4 py-2.5 text-sm text-left transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50",
            activeToolSection === id
              ? "bg-background/80 text-accent"
              : "text-tertiary hover:text-white hover:bg-background/40"
          )}
        >
          <Icon size="nav" className="flex-shrink-0" />
          {label}
        </button>
      ))}

      <div className="mt-auto pt-3">
        <Button
          variant="secondary"
          size="full"
          icon={<IconRefresh size="button" />}
          loading={refreshing}
          onClick={() => runRefresh(refreshAllData)}
        >
          Refresh
        </Button>
      </div>
    </aside>
  );
};
