import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — JobsAnytime" },
      { name: "description", content: "Sign in to your JobsAnytime candidate or employer account." },
      { property: "og:title", content: "Sign in — JobsAnytime" },
      { property: "og:description", content: "Access your matches, applications and messages." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <h1 className="text-xl font-bold">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Accounts arrive in a later step — this screen is layout only for now.
        </p>
        <form className="mt-8 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@example.com" disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" placeholder="••••••••" disabled />
          </div>
          <Button
            type="button"
            className="w-full bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            Sign in
          </Button>
        </form>
        <p className="mt-6 text-sm text-muted-foreground">
          New here?{" "}
          <Link to="/signup" className="font-medium text-primary hover:text-primary-hover">
            Create an account
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
