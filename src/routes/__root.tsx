// @refresh reset
// Auth hook migrations must remount the root, not retain an obsolete hook sequence.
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
  redirect,
} from "@tanstack/react-router";
import { legacyRedirect } from "@/lib/legacy-redirects";
import { Suspense, useEffect, type ReactNode } from "react";
import { PageSkeleton } from "@/components/motion/Skeletons";

import { Toaster } from "@/components/ui/sonner";
import { SiteNotice } from "@/components/app/SiteNotice";
import appCss from "../styles.css?url";
import { reportError } from "../lib/error-reporting";
import { isChunkLoadError, reloadOnceForNewVersion } from "../lib/chunk-reload";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { QuickApplySender } from "@/components/jobsanytime/QuickApplySender";
import { TourRoot } from "@/components/tours/TourRoot";
import { NavigationFeedback } from "@/components/navigation/NavigationFeedback";
import { startPublicPersistence } from "@/lib/query-cache";
import { SEO_INDEXING } from "@/config/seo";
import { SITE_URL } from "@/config/site";
import figtreeFont from "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?url";
import { loadCategories, useCategories } from "@/config/categories";
import { toast } from "sonner";
import { loadAnalyticsTags, trackPageView } from "@/lib/site-analytics";
import { installSupabaseFallback } from "@/lib/supabase-fallback";

// Before any database request: retry through jobsanytime.net/sb/ on networks that block the database address.
if (typeof window !== "undefined") installSupabaseFallback();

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
    // Old page code after a publish: reload once to get the new version instead of showing the error.
    if (isChunkLoadError(error) && reloadOnceForNewVersion()) return;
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
              if (isChunkLoadError(error)) { window.location.reload(); return; }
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
  // Old WordPress addresses (jobsanytime.net before the move) → the matching new page.
  beforeLoad: ({ location }) => { const to = legacyRedirect(location.pathname); if (to) throw redirect({ href: to, statusCode: 301 }); },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Staging: keep every page out of search indexes until launch (SEO_INDEXING in src/config/seo.ts).
      ...(SEO_INDEXING ? [] : [{ name: "robots", content: "noindex, nofollow" }]),
      { title: "JobsAnytime — Jewish Jobs in NY & NJ | Post a free job" },
      {
        name: "description",
        content: "Find jobs or hire in Brooklyn, Lakewood, Monsey and beyond. Post a job free in minutes.",
      },
      { name: "author", content: "JobsAnytime" },
      { name: "theme-color", content: "#3D9FBA" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "JobsAnytime" },
      { property: "og:site_name", content: "JobsAnytime" },
      { property: "og:title", content: "JobsAnytime: Jobs across Jewish communities" },
      {
        property: "og:description",
        content: "Find jobs or hire in Brooklyn, Lakewood, Monsey and beyond. Post a job free in minutes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "JobsAnytime: Jobs across Jewish communities" },
      { name: "twitter:description", content: "Find jobs or hire in Brooklyn, Lakewood, Monsey and beyond. Post a job free in minutes." },
    ],
    links: [
      { rel: "preload", as: "font", href: figtreeFont, type: "font/woff2", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/x-icon", sizes: "16x16 32x32 48x48", href: "/favicon.ico" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "JobsAnytime", url: SITE_URL }) }],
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

/** First stop in the tab order on every page; jumps to <main id="main-content"> (or the first <main>). */
function SkipLink() {
  return (
    <a
      href="#main-content"
      className="skip-link"
      onClick={(e) => {
        const target = document.getElementById("main-content") ?? document.querySelector<HTMLElement>("main");
        if (!target) return;
        e.preventDefault();
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus();
        target.scrollIntoView({ block: "start" });
      }}
    >
      Skip to main content
    </a>
  );
}

function RootComponent() {
  useCategories();
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const hydrated = useHydrated();
  useEffect(() => {
    // Vite fires this when a page's code file can't load (usually right after a publish).
    const onPreloadError = (e: Event) => { if (reloadOnceForNewVersion()) e.preventDefault(); };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    // Visitor counter (Admin → Analytics) + optional Google Analytics / Lucky Orange; real site addresses only.
    loadAnalyticsTags();
    const track = () => trackPageView(router.state.location.pathname, window.location.search);
    track();
    return router.subscribe("onResolved", track);
  }, [router, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    const showError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't load site settings.");
    void loadCategories(queryClient).catch(showError);
  }, [queryClient, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    // Let selectively hydrated route subtrees finish before restoring cached records.
    let stop: (() => void) | undefined;
    const timer = setTimeout(() => { stop = startPublicPersistence(queryClient); }, 250);
    return () => { clearTimeout(timer); stop?.(); };
  }, [queryClient, hydrated]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
      <TourRoot>
      <SkipLink />
      <NavigationFeedback />
      <SiteNotice />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      <Toaster />
      <QuickApplySender />
      </TourRoot>
      </AuthProvider>
    </QueryClientProvider>
  );
}
