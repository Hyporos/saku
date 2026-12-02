import { IconChartLine, IconList, IconUser, IconWarning } from "../components/icons";
import { useState, type ReactNode } from "react";
import { PreviousScore } from "../components/PreviousScore";
import Graph from "../components/Graph";
import { Bar } from "../components/Skeleton";
import Select from "../components/Select";
import { Button } from "../components/Button";
import { EmptyState } from "../features/admin/components/EmptyState";
import useCharacter from "../hooks/useCharacter";
import useMemberCharacters from "../hooks/useMemberCharacters";
import { useAuth } from "../context/auth";
import { formatWeek, getCulvertWednesday } from "../lib/culvertWeek";
import { cn } from "../lib/utils";
import Divider from "../components/Divider";
import { usePageTitle } from "../hooks/usePageTitle";
import {
  byWeek,
  lifetimeScore,
  participation,
  personalBest,
  scoreForWeek,
  trend,
} from "../lib/characterStats";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The member page: the signed-in person's own characters and their culvert scores. Every box has a
// fixed height, so the loading placeholder, the empty states and the real page take the same space.

const PANEL = "bg-panel rounded-panel";
const DIVIDER = <Divider className="flex-shrink-0" />;

const Page = ({ children, busy }: { children: ReactNode; busy?: boolean }) => (
  <section aria-busy={busy || undefined} className="flex flex-1 min-h-0 overflow-y-auto">
    <div className="flex flex-col lg:flex-row lg:justify-center gap-6 p-4 md:p-12 w-full h-fit">{children}</div>
  </section>
);

// A message in place of the page: nothing linked, or a failed load
const Notice = ({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) => (
  <Page>
    <div className={cn(PANEL, "flex flex-col items-center justify-center gap-3 text-center text-tertiary/50 px-6 py-12 w-full lg:max-w-[945px]")}>
      {icon}
      <div className="text-sm leading-relaxed max-w-sm">{children}</div>
      {action}
    </div>
  </Page>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface StatProps {
  label: string;
  value: string | null;
  loading: boolean;
}

// One of the two smaller figures beside this week's score
const SmallFigure = ({ label, value, loading }: StatProps) => (
  <div className="flex flex-col gap-0.5 min-w-0">
    <h3 className="text-sm leading-4 text-tertiary truncate">{label}</h3>
    {loading ? (
      <span className="flex items-center h-5"><Bar className="h-2.5 w-16" /></span>
    ) : value === null ? (
      <p className="text-sm leading-5 text-tertiary/60">None yet</p>
    ) : (
      <p className="text-base leading-5 text-accent tabular-nums truncate">{value}</p>
    )}
  </div>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface CharacterViewProps {
  names: string[];
  selected: string;
  onSelect: (name: string) => void;
}

const CharacterView = ({ names, selected, onSelect }: CharacterViewProps) => {
  const { status, character, rankingStatus, ranking, retry } = useCharacter(selected);

  if (status === "error") {
    return (
      <Notice
        icon={<IconWarning size="state" />}
        action={<Button size="sm" onClick={retry}>Retry</Button>}
      >
        <p role="alert">Couldn't load {selected}'s scores.</p>
      </Notice>
    );
  }

  const loading = status === "loading";
  const scores = byWeek(character?.scores ?? []);
  const week = getCulvertWednesday();
  const current = scoreForWeek(scores, week);
  const best = personalBest(scores);
  const rate = participation(scores);
  const rankingLine =
    ranking && ranking.level !== null
      ? `Level ${ranking.level}${ranking.characterClassName ? ` ${ranking.characterClassName}` : ""}`
      : null;

  return (
    <Page busy={loading}>
      <div className="flex flex-col gap-6 w-full lg:max-w-[545px]">
        {/* Character */}
        <div className={cn(PANEL, "flex items-center gap-4 sm:gap-8 px-4 sm:px-8 py-4 h-[105px]")}>
          {ranking?.characterImgURL ? (
            <img src={ranking.characterImgURL} alt="" className="w-[72px] h-[72px] object-contain flex-shrink-0" />
          ) : (
            <div aria-hidden className={cn("w-[72px] h-[72px] rounded-control bg-tertiary/10 flex-shrink-0", rankingStatus === "loading" && "animate-pulse")} />
          )}
          <div className="flex flex-col justify-center gap-1 min-w-0 flex-1">
            {names.length > 1 ? (
              <Select
                label="Character"
                asTitle
                className="max-w-full self-start"
                value={selected}
                onChange={onSelect}
                options={names.map((name) => ({ label: name, value: name }))}
              />
            ) : (
              <h1 className="text-xl font-medium text-accent truncate">{character?.name ?? selected}</h1>
            )}
            {rankingStatus === "loading" ? (
              <Bar className="h-4 w-32" />
            ) : (
              <p className={cn("text-sm truncate", !rankingLine && "text-tertiary/60")}>
                {rankingLine ?? (rankingStatus === "error" ? "Couldn't reach the rankings for level and class" : "Level and class not on the rankings")}
              </p>
            )}
            {loading ? (
              <Bar className="h-4 w-40" />
            ) : (
              <p className="text-sm text-tertiary truncate">
                Member since <span className="text-accent">{character?.memberSince}</span>
              </p>
            )}
          </div>
        </div>

        {/* This week's score large, the other two beside it (decision 55) */}
        <div className={cn(PANEL, "flex items-stretch gap-4 p-4 h-[120px]")}>
          <div className="flex-[1.2] min-w-0 flex flex-col justify-center gap-2">
            <h2 className="text-lg md:text-xl font-medium leading-tight">Current Score</h2>
            {loading ? (
              <span className="flex items-center h-10"><Bar className="h-6 w-28" /></span>
            ) : current === null ? (
              <p className="text-tertiary/60 leading-10">None yet</p>
            ) : (
              <p className="text-4xl leading-10 text-accent tabular-nums truncate">{current.toLocaleString()}</p>
            )}
          </div>
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-3 pl-4 border-l border-tertiary/20">
            <SmallFigure label="Personal Best" value={best === null ? null : best.toLocaleString()} loading={loading} />
            <SmallFigure
              label="Participation Rate"
              value={rate ? `${rate.played}/${rate.total} (${rate.percent}%)` : null}
              loading={loading}
            />
          </div>
        </div>

        {/* Culvert graph */}
        <div className={cn(PANEL, "flex flex-col items-center gap-6 p-6 md:p-8 h-[360px]")}>
          <h2 className="text-xl font-medium">Culvert Graph</h2>
          {DIVIDER}
          <div className="flex flex-1 min-h-0 w-full">
            {loading ? (
              <Bar className="w-full h-full" />
            ) : scores.length ? (
              <Graph scores={scores} />
            ) : (
              <div className="w-full h-full">
                <EmptyState icon={<IconChartLine size="state" />} message="No scores yet" />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 w-full lg:max-w-[375px]">
        {/* Previous scores */}
        <div className={cn(PANEL, "flex flex-col items-center gap-4 p-6 md:p-8 h-[489px] lg:h-[633px]")}>
          <h2 className="text-xl font-medium">Previous Scores</h2>
          {DIVIDER}
          <div className="flex flex-col gap-3 overflow-y-auto w-full flex-1 min-h-0">
            {loading ? (
              Array.from({ length: 6 }, (_, i) => <Bar key={i} className="h-9 w-full flex-shrink-0" />)
            ) : scores.length ? (
              scores
                .map((score, index) => (
                  <PreviousScore key={score.date} state={trend(scores, index)} date={formatWeek(score.date)} score={score.score} />
                ))
                .reverse()
            ) : (
              <EmptyState icon={<IconList size="state" />} message="No scores yet" />
            )}
          </div>
          {DIVIDER}
          <p className="text-lg">
            Lifetime Score:{" "}
            {loading ? <Bar className="inline-block align-middle h-4 w-16" /> : <span className="text-accent">{lifetimeScore(scores).toLocaleString()}</span>}
          </p>
        </div>

      </div>
    </Page>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Dashboard = () => {
  const { user } = useAuth();
  const { status, names, retry } = useMemberCharacters(user?.id);
  const [picked, setPicked] = useState("");
  usePageTitle("My dashboard");

  if (status === "error") {
    return (
      <Notice
        icon={<IconWarning size="state" />}
        action={<Button size="sm" onClick={retry}>Retry</Button>}
      >
        <p role="alert">Couldn't load your characters.</p>
      </Notice>
    );
  }

  if (status === "ready" && names.length === 0) {
    return (
      <Notice icon={<IconUser size="state" />}>
        <p className="text-white/90">No character is linked to your Discord account yet.</p>
        <p className="mt-1">
          {user?.isBee ? "Link one from the admin panel to see its scores here." : "Ask a bee to link yours, then its scores show up here."}
        </p>
      </Notice>
    );
  }

  // Until the names arrive, the character view shows its placeholder for an empty name
  const selected = names.includes(picked) ? picked : names[0] ?? "";
  return <CharacterView names={names} selected={selected} onSelect={setPicked} />;
};

export default Dashboard;
