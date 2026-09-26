import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create an account — JobsAnytime" },
      {
        name: "description",
        content: "Join JobsAnytime as a candidate or an employer in the NY/NJ tristate area.",
      },
      { property: "og:title", content: "Create an account — JobsAnytime" },
      { property: "og:description", content: "Get matched to roles or candidates near you." },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <h1 className="text-xl font-bold">Create your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Accounts arrive in a later step — this screen is layout only for now.
        </p>
        <form className="mt-8 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" placeholder="Shira Feldman" disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input id="signup-email" type="email" placeholder="you@example.com" disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-password">Password</Label>
            <Input id="signup-password" type="password" placeholder="••••••••" disabled />
          </div>
          <Button
            type="button"
            className="w-full bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            Create account
          </Button>
        </form>
        <p className="mt-6 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
            Sign in
          </Link>
        </p>
      </div>
    </PublicLayout>
  );
}
