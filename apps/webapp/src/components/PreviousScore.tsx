import { IconChevronDown, IconChevronUp, IconEqual } from "./icons";
import { cva, VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

const previousScoreVariants = cva(
  "flex justify-between items-center bg-background text-sm font-light drop-shadow-[0_0_4px_rgba(0,0,0,0.25)] rounded px-4 py-2 mr-3",
  {
    variants: {
      state: {
        uptrend: "bg-gradient-to-r from-background to-[#00FF0A]/[2.5%]",
        downtrend: "bg-gradient-to-r from-background to-[#FF0000]/[2.5%]",
        invalid: "bg-gradient-to-r from-background to-[#FFFFFF]/[2.5%]",
      },
    },
  }
);

interface PreviousScoreProps
  extends VariantProps<typeof previousScoreVariants> {
    date: string;
    score: number;
  }

const PreviousScore = ({ state, date, score }: PreviousScoreProps) => {
  const getTrendIcon = () => {
    if (state === "uptrend") return <IconChevronUp size="nav" className="text-success" />;
    if (state === "downtrend") return <IconChevronDown size="nav" className="text-danger" />;
    if (state === "invalid") return <IconEqual size="nav" className="text-tertiary/50" />;
  };

  return (
    <div className={cn(previousScoreVariants({ state }))}>
      <p className="text-tertiary">{date}</p>
      <div className="flex items-center gap-3">
        <p>{score.toLocaleString()}</p>
        <div className="bg-tertiary/15 rounded-full w-px h-[16px]" />
        {getTrendIcon()}
      </div>
    </div>
  );
};

export { PreviousScore };
