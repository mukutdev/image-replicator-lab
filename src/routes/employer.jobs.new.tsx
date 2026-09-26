import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/jobsanytime";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/employer/jobs/new")({
  head: () => ({
    meta: [
      { title: "Post a job — JobsAnytime" },
      { name: "description", content: "Create a job post and start receiving matched candidates." },
      { property: "og:title", content: "Post a job — JobsAnytime" },
      { property: "og:description", content: "Reach candidates across New York and New Jersey." },
    ],
  }),
  component: NewJob,
});

function NewJob() {
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Post a job" description="Saving is wired up in the next step." />
      <form className="space-y-4 rounded-xl border border-border bg-surface p-6">
        <div className="space-y-2">
          <Label htmlFor="job-title">Job title</Label>
          <Input id="job-title" placeholder="Registered Nurse" disabled />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="job-city">City</Label>
            <Input id="job-city" placeholder="Lakewood" disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="job-salary">Salary range</Label>
            <Input id="job-salary" placeholder="$70,000 – $95,000" disabled />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="job-description">Description</Label>
          <Textarea id="job-description" rows={5} placeholder="What will this person do?" disabled />
        </div>
        <Button type="button" className="bg-primary text-primary-foreground hover:bg-primary-hover">
          Publish job
        </Button>
      </form>
    </div>
  );
}
