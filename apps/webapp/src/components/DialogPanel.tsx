import { type HTMLAttributes } from "react";
import { dialogProps, useDialog } from "../hooks/useDialog";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface DialogPanelProps extends HTMLAttributes<HTMLDivElement> {
  // Stays mounted while it animates out, so `open` turns the dialog behaviour off before it unmounts
  open?: boolean;
  onClose: () => void;
}

// The panel of a modal, drawer or overlay: one place for its dialog semantics and keyboard handling
const DialogPanel = ({ open = true, onClose, className, children, ...rest }: DialogPanelProps) => {
  const ref = useDialog(open, onClose);
  return (
    <div ref={ref} {...dialogProps} className={cn("focus:outline-none", className)} {...rest}>
      {children}
    </div>
  );
};

export default DialogPanel;
