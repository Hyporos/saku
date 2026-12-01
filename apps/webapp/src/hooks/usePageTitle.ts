import { useEffect } from "react";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const SITE_NAME = "Saku";

/** The tab's title for a page: "Characters · Saku", or just "Saku" with no page name. */
export const pageTitle = (page?: string | null) => (page ? `${page} · ${SITE_NAME}` : SITE_NAME);

export const usePageTitle = (page?: string | null) => {
  useEffect(() => {
    document.title = pageTitle(page);
  }, [page]);
};
