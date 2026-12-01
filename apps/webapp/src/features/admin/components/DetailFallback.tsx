import type { ReactNode } from "react";
import { FaArrowLeft } from "react-icons/fa";
import { Button } from "../../../components/Button";
import Spinner from "../../../components/Spinner";
import { useAdminContext } from "../context";
import { EmptyState, ErrorState } from "./EmptyState";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** The Back link at the top of a detail page. */
export const DetailBack = ({ onBack }: { onBack?: () => void }) => {
  const { backTargetLabel, goBackFromTrail } = useAdminContext();
  return (
    <Button
      variant="tertiary"
      size="md"
      onClick={onBack ?? goBackFromTrail}
      icon={<FaArrowLeft size={12} />}
      className="self-start h-auto px-0 py-1"
    >
      {`Back to ${backTargetLabel}`}
    </Button>
  );
};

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
      <div className="bg-panel rounded-panel flex flex-col min-h-[240px]">
        {loading ? (
          <Spinner center />
        ) : usersError ? (
          <ErrorState message="Couldn't load this list." onRetry={() => refreshUsers()} className="flex-1 py-12" />
        ) : (
          <EmptyState icon={notFound.icon} message={notFound.message} className="flex-1 py-12" />
        )}
      </div>
    </div>
  );
};
