import { IconCheck, IconClose, IconInfo } from "./icons";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { useNotificationList, useNotifications, type NotificationItem, type NotificationType } from "../context/notifications";
import { Button } from "./Button";
import { DURATION, EASING } from "../lib/tokens";
import { prefersReducedMotion } from "../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const ICON: Record<NotificationType, React.ElementType> = {
  success: IconCheck,
  error:   IconClose,
  info:    IconInfo,
};

const STYLES: Record<NotificationType, { icon: string; bar: string; ring: string }> = {
  // Green means done (decision 44): the tick, its ring and the time line
  success: {
    icon: "text-success",
    bar:  "bg-success",
    ring: "bg-success/[12%]",
  },
  error: {
    icon: "text-danger-light",
    bar:  "bg-danger",
    ring: "bg-danger/10",
  },
  info: {
    icon: "text-tertiary-heading",
    bar:  "bg-tertiary/40",
    ring: "bg-tertiary/10",
  },
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Toast = ({ item, onDismiss }: { item: NotificationItem; onDismiss: () => void }) => {
  const [visible, setVisible] = useState(false);
  // Hovered or focused: the countdown waits until the person is done with it
  const [held, setHeld] = useState(false);
  const { pause, resume } = useNotifications();
  const hold = (on: boolean) => {
    setHeld(on);
    if (on) pause(item.id);
    else resume(item.id);
  };
  const Icon = ICON[item.type];
  const style = STYLES[item.type];

  // Trigger enter animation on mount
  useEffect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  }, []);

  const isOut = item.exiting || !visible;

  return (
    <div
      onMouseEnter={() => hold(true)}
      onMouseLeave={() => hold(false)}
      onFocus={() => hold(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hold(false); }}
      className={cn(
        "relative flex items-start max-md:items-center gap-3 w-full md:w-[320px] bg-panel border border-tertiary/[8%] rounded-panel px-4 py-3.5 shadow-dialog overflow-hidden",
        "transition-opacity duration-message",
        isOut ? "opacity-0 pointer-events-none" : "opacity-100"
      )}
    >
      {/* Progress bar */}
      {(item.duration ?? 4000) > 0 && (
        <ProgressBar
          duration={item.duration ?? 4000}
          color={style.bar}
          paused={!!item.exiting || held}
        />
      )}

      {/* Icon */}
      <div className={cn("flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center md:mt-0.5", style.ring)}>
        <Icon size={12} className={style.icon} />
      </div>

      {/* Message */}
      <p className="text-sm text-white/90 leading-relaxed flex-1 md:pt-0.5 pr-4">{item.message}</p>

      {item.action && (
        <Button size="sm" variant="primary" onClick={item.action.onClick} className="self-center flex-shrink-0 mr-4">
          {item.action.label}
        </Button>
      )}

      {/* Close button */}
      <Button
        variant="tertiary"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="hit-area absolute top-3 right-3 h-auto w-auto p-0 border-0 text-tertiary/50 hover:text-white"
      >
        <IconClose size="button" />
      </Button>
    </div>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const ProgressBar = ({
  duration,
  color,
  paused,
}: {
  duration: number;
  color: string;
  paused: boolean;
}) => {
  // Shrinks from the right with a transform; hidden when motion is reduced, where it could only jump to empty
  return (
    <div aria-hidden className="absolute bottom-0 left-0 right-0 h-[2px] bg-tertiary/10 motion-reduce:hidden">
      <div
        className={cn("h-full rounded-full origin-left animate-countdown", color)}
        style={{
          animationDuration: `${duration}ms`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
    </div>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** Renders all active notifications stacked in the bottom-right corner; on a phone across the width (decision 56). */
const Notifications = () => {
  const notifications = useNotificationList();
  const { dismiss } = useNotifications();
  const itemRefs = useRef(new Map<string, HTMLDivElement>());
  const previousTops = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const nextTops = new Map<string, number>();
    const still = prefersReducedMotion();

    notifications.forEach((item) => {
      const el = itemRefs.current.get(item.id);
      if (!el) return;

      const currentTop = el.getBoundingClientRect().top;
      nextTops.set(item.id, currentTop);

      const prevTop = previousTops.current.get(item.id);
      if (prevTop === undefined) return;

      const deltaY = prevTop - currentTop;
      if (deltaY === 0 || still) return;

      el.style.transition = "none";
      el.style.transform = `translateY(${deltaY}px)`;

      requestAnimationFrame(() => {
        el.style.transition = `transform ${DURATION.message}ms ${EASING}`;
        el.style.transform = "translateY(0)";
      });
    });

    previousTops.current = nextTops;
  }, [notifications]);

  const live = notifications.filter((n) => !n.exiting);

  return (
    <>
    {/* Screen readers hear each toast from regions that exist before it arrives; errors interrupt */}
    <div className="sr-only" aria-live="polite">
      {live.filter((n) => n.type !== "error").map((n) => <p key={n.id}>{n.message}</p>)}
    </div>
    <div className="sr-only" aria-live="assertive">
      {live.filter((n) => n.type === "error").map((n) => <p key={n.id}>{n.message}</p>)}
    </div>
    <div className="toast-stack fixed bottom-5 right-4 left-4 md:left-auto md:right-5 z-toast flex flex-col gap-3 pointer-events-none">
      {notifications.map((item) => (
        <div
          key={item.id}
          ref={(el) => {
            if (el) itemRefs.current.set(item.id, el);
            else itemRefs.current.delete(item.id);
          }}
          className="pointer-events-auto"
        >
          <Toast
            item={item}
            onDismiss={() => {
              item.onClose?.();
              dismiss(item.id);
            }}
          />
        </div>
      ))}
    </div>
    </>
  );
};

export default Notifications;
