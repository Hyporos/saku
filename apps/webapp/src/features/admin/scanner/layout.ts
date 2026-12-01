import { cn } from "../../../lib/utils";
import { PANEL_HEIGHT } from "../components/ListPanel";

// The two result panels: a list panel's height, held inside the window under the title and the week strip
export const SCANNER_PANEL = cn(PANEL_HEIGHT, "md:max-h-[max(420px,calc(100dvh-18rem))]");
