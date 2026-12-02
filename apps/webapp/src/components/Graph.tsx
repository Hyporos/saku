import {
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  TooltipProps,
  Area,
  ResponsiveContainer,
} from "recharts";
import {
  ValueType,
  NameType,
} from "recharts/types/component/DefaultTooltipContent";
import type { WeekScore } from "../lib/characterStats";
import { formatWeek } from "../lib/culvertWeek";

interface GraphProps {
  /** One character's scores, oldest first. */
  scores: WeekScore[];
}

const Graph = ({ scores }: GraphProps) => {
  // The last 8 weeks
  const graphData = scores.slice(-8).map((score) => ({
    date: formatWeek(score.date),
    score: score.score,
  }));

  // Render a custom tooltip for the graph
  const CustomTooltip = ({
    active,
    payload,
    label,
  }: TooltipProps<ValueType, NameType>) => {
    // If props do not exist, return null
    if (!active || !payload || payload.length === 0) {
      return null;
    }

    return (
      <div className="flex flex-col bg-background rounded-control shadow-popover space-y-1 p-4">
        <p className="text-tertiary font-light">{label}</p>
        <p className="text-accent text-sm font-light">Score : {payload[0].value}</p>
      </div>
    );
  };

  // A picture to a screen reader: the Previous Scores list beside it reads out the numbers
  return (
    <div role="img" aria-label="Culvert scores, last 8 weeks" className="w-full h-full">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        width={500}
        height={400}
        data={graphData}
        margin={{
          top: 10,
          right: 20,
          left: 0,
          bottom: 0,
        }}
      >
        <defs>
          <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FFBDD599" stopOpacity={0.6} />
            <stop offset="95%" stopColor="#FFBDD599" stopOpacity={0.4} />
          </linearGradient>
        </defs>
        <RechartsTooltip
          cursor={{ stroke: "#C2C2C299", strokeWidth: 1.5 }}
          content={<CustomTooltip />}
        />
        <CartesianGrid stroke="#C2C2C215" />
        <XAxis
          dataKey="date"
          stroke="#C2C2C299"
          tickMargin={10}
          tick={{ fontSize: 14 }}
        />
        <YAxis
          dataKey="score"
          stroke="#C2C2C299"
          tickMargin={10}
          tick={{ fontSize: 14 }}
          domain={[
            0,
            Math.ceil(
              Math.max(...graphData.map((score) => score.score), 0) /
                5000
            ) * 5000,
          ]}
        />
        {/* The line and its fill draw in from the left as the scores land; with Reduce motion they just appear */}
        <Area
          className="animate-draw"
          isAnimationActive={false}
          dataKey="score"
          stroke="#FFBDD599"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#gradient)"
          dot={{
            stroke: "#FFBDD5",
            r: 0.5,
          }}
          activeDot={{
            stroke: "#FFBDD5",
            r: 1.5,
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
    </div>
  );
};

export default Graph;
