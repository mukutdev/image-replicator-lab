import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { PageSkeleton } from "@/components/motion/Skeletons";
import { configureListCaches, connectRelatedInvalidation, queryDefaults } from "@/lib/query-cache";

export const getRouter = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: queryDefaults } });
  configureListCaches(queryClient);
  connectRelatedInvalidation(queryClient);

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: PageSkeleton,
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  });

  // Pending UI is synchronous shared code, not another chunk that can itself go blank.
  for (const route of Object.values(router.routesById)) {
    if (!route.options.pendingComponent) {
      route.options.pendingComponent = () => <PageSkeleton path={route.fullPath} />;
    }
  }

  return router;
};
