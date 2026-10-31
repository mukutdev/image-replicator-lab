import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorRouteComponent,
  useHydrated,
} from "@tanstack/react-router";
import { Suspense, useEffect, type ReactNode } from "react";
import { PageSkeleton } from "@/components/motion/Skeletons";

import { Toaster } from "@/components/ui/sonner";
import appCss from "../styles.css?url";
import { reportError } from "../lib/error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { NavigationFeedback } from "@/components/navigation/NavigationFeedback";
import { isPublicQuery, startPublicPersistence } from "@/lib/query-cache";
import figtreeFont from "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "JobsAnytime | Jobs and Hiring in Jewish Communities Nationwide" },
      {
        name: "description",
        content: "Find jobs matched to you and get alerts on WhatsApp. Employers post a job and JobsAnytime's AI finds the right candidates.",
      },
      { name: "author", content: "JobsAnytime" },
      { name: "theme-color", content: "#0B1B3F" },
      { property: "og:site_name", content: "JobsAnytime" },
      { property: "og:title", content: "JobsAnytime | Jobs and Hiring in Jewish Communities Nationwide" },
      {
        property: "og:description",
        content: "Find jobs matched to you and get alerts on WhatsApp. Employers post a job and JobsAnytime's AI finds the right candidates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preload", as: "font", href: figtreeFont, type: "font/woff2", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  wrapInSuspense: false,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent as unknown as ErrorRouteComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated) return;
    // Let selectively hydrated route subtrees finish before restoring cached records.
    let stop: (() => void) | undefined;
    const timer = setTimeout(() => { stop = startPublicPersistence(queryClient); }, 250);
    return () => { clearTimeout(timer); stop?.(); };
  }, [queryClient, hydrated]);
  useEffect(() => {
    let currentUser: string | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      if (event === "SIGNED_OUT" || session?.user.id !== currentUser) {
        void queryClient.cancelQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
        queryClient.removeQueries({ predicate: (q) => !isPublicQuery(q.queryKey) });
      }
      currentUser = session?.user.id;
      void router.invalidate();
      if (event === "SIGNED_OUT") queryClient.removeQueries({ queryKey: ["session-info"] });
      else void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <NavigationFeedback />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      <Toaster />
    </QueryClientProvider>
  );
}
