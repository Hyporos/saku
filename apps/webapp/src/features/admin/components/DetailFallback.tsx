import { Bar } from "../../../components/Skeleton";
import { IconBack } from "../../../components/icons";
import type { ReactNode } from "react";
import { Button } from "../../../components/Button";
import { useAdminContext } from "../context";
import { EmptyState, ErrorState } from "./EmptyState";
import { DetailHeaderSkeleton } from "./DetailHeader";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** The Back link at the top of a detail page. */
export const DetailBack = ({ onBack }: { onBack?: () => void }) => {
  const { backTargetLabel, goBackFromTrail } = useAdminContext();
  return (
    <Button
      variant="tertiary"
      size="md"
      onClick={onBack ?? goBackFromTrail}
      icon={<IconBack size="button" />}
      className="self-start h-auto px-0 py-1"
    >
      {`Back to ${backTargetLabel}`}
    </Button>
  );
};

/** A detail page on its way: its header (picture, name, one line) and the info rows, as grey bars. */
const DetailSkeleton = () => (
  <>
    <DetailHeaderSkeleton />
    <div aria-hidden className="bg-panel rounded-panel">
      {[4.5, 4.5, 6, 3, 3].map((w, i) => (
        <div key={i} className="flex items-center gap-3 px-4 md:px-6 py-3.5 border-t border-tertiary/[6%] first:border-t-0">
          <span className="flex items-center h-5 w-40 shrink-0"><Bar className="h-2.5 w-20" /></span>
          <Bar className="h-2.5" style={{ width: `${w}rem` }} />
        </div>
      ))}
    </div>
  </>
);

interface DetailFallbackProps {
  /** The icon and line shown when the address names nothing that exists. */
  notFound: { icon: ReactNode; message: string };
}

/** A detail page opened by its address before the data has come, or for a record that is gone. */
export const DetailFallback = ({ notFound }: DetailFallbackProps) => {
  const { usersLoading, usersError, userData, refreshUsers } = useAdminContext();
  const loading = usersLoading || (userData.length === 0 && !usersError);

  return (
    <div className="flex flex-col gap-6">
      <DetailBack />
      {loading ? (
        <DetailSkeleton />
      ) : (
      <div className="bg-panel rounded-panel flex flex-col min-h-[240px]">
        {usersError ? (
          <ErrorState message="Couldn't load this list." onRetry={() => refreshUsers()} className="flex-1 py-12" />
        ) : (
          <EmptyState icon={notFound.icon} message={notFound.message} className="flex-1 py-12" />
        )}
      </div>
      )}
    </div>
  );
};
