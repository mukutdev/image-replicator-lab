import { useState } from "react";
import { usePricing } from "@/config/plans";
import { toast } from "sonner";
import {
  Bell,
  Briefcase,
  Check,
  ChevronRight,
  FileText,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  DataList,
  DataTable,
  EmptyState,
  FilterChip,
  PageContainer,
  PageHeader,
  SectionCard,
  StatCard,
} from "@/components/app";
import { CardSkeleton, StatCardSkeleton, TableSkeleton } from "@/components/app/Skeletons";

/* ---------------------------------------------------------------- tokens */

const brandScale = [
  "--brand-50", "--brand-100", "--brand-200", "--brand-300", "--brand-400",
  "--brand-500", "--brand-600", "--brand-700", "--brand-800",
] as const;

const neutrals = [
  "--background", "--surface", "--muted", "--border", "--input",
  "--ink", "--ink-soft", "--muted-foreground", "--placeholder",
] as const;

const semantics = [
  ["success", "--success-bg", "--success-fg"], ["warning", "--warning-bg", "--warning-fg"],
  ["danger", "--danger-bg", "--danger-fg"], ["info", "--info-bg", "--info-fg"],
  ["featured", "--featured-bg", "--featured-fg"], ["potential", "--match-potential", "--match-potential-foreground"],
] as const;

function Swatch({ token }: { token: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-8 shrink-0 rounded-lg border border-border" style={{ backgroundColor: `var(${token})` }} />
      <span className="text-caption text-muted-foreground">{token}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- tables */

interface DemoRow {
  id: string;
  name: string;
  status: "live" | "review" | "closed";
  applicants: number;
  updated: string;
}

const demoRows: DemoRow[] = [
  { id: "1", name: "Driver, community shuttle", status: "live", applicants: 12, updated: "2 days ago" },
  { id: "2", name: "Hebrew school assistant", status: "review", applicants: 4, updated: "5 days ago" },
  { id: "3", name: "Kosher kitchen prep", status: "closed", applicants: 27, updated: "3 weeks ago" },
];

const statusBadge: Record<DemoRow["status"], "success" | "warning" | "neutral"> = {
  live: "success",
  review: "warning",
  closed: "neutral",
};

/* ---------------------------------------------------------------- gallery */

/** Every component and variant in one page. Reached only by URL, and only by admins. */
export function DesignSystemGallery() {
  const pricing = usePricing();
  const [market, setMarket] = useState("ny");
  const [chip, setChip] = useState("all");
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <PageContainer size="wide">
        <PageHeader
          eyebrow="Internal"
          title="Design system"
          description="Every shared component and variant. Not linked from anywhere and marked noindex."
          actions={<Button variant="outline" onClick={() => toast.success("Copied")}>Copy</Button>}
        />

        <SectionCard title="Colour" description="Brand scale, neutrals and soft semantic pairs.">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">Brand</p>
                {brandScale.map((token) => <Swatch key={token} token={token} />)}
              </div>
              <div className="space-y-2">
                <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">Neutrals</p>
                {neutrals.map((token) => <Swatch key={token} token={token} />)}
              </div>
              <div className="space-y-2">
                <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">Semantic pairs</p>
                {semantics.map(([label, bg, fg]) => (
                  <div key={label} className="flex items-center gap-2">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-caption font-semibold"
                      style={{ backgroundColor: `var(${bg})`, color: `var(${fg})` }}
                    >
                      Aa
                    </span>
                    <span className="text-caption text-muted-foreground">{bg} / {fg}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="success" dot>Live</Badge>
              <Badge variant="warning" dot>In review</Badge>
              <Badge variant="danger" dot>Closed</Badge>
              <Badge variant="info" dot>Paused</Badge>
              <Badge variant="featured" dot>Featured</Badge>
              <Badge variant="neutral" dot>Closed</Badge>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Type" description="One scale, four weights.">
          <div className="space-y-3">
            <p className="text-display font-semibold text-ink">Display 32/40</p>
            <p className="text-h1 font-semibold text-ink">Heading 1 — 24/32</p>
            <p className="text-h2 font-semibold text-ink">Heading 2 — 20/28</p>
            <p className="text-h3 font-semibold text-ink">Heading 3 — 18/26</p>
            <p className="text-body text-foreground">Body 16/24 — Open roles across Jewish communities nationwide.</p>
            <p className="text-body-sm text-foreground">Body SM 14/20 — the default size inside dense panels.</p>
            <p className="text-caption text-muted-foreground">Caption 13/18 — hints, counts and timestamps.</p>
            <p className="text-overline font-semibold uppercase tracking-wide text-primary">Overline 11/14</p>
            <p className="nums text-h1 font-semibold text-ink">1,248</p>
          </div>
        </SectionCard>

        <SectionCard title="Buttons" description="Four sizes, six looks, plus loading and disabled.">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button>Primary</Button>
              <Button variant="success">Post a job</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">Small 32</Button>
              <Button size="default">Default 36</Button>
              <Button size="lg">Large 40</Button>
              <Button size="icon" aria-label="Add"><Plus /></Button>
              <Button size="icon" variant="outline" aria-label="Search"><Search /></Button>
              <Button size="icon" variant="ghost" aria-label="Alerts"><Bell /></Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button loading>Saving</Button>
              <Button variant="outline" loading loadingText="Checking">Checking</Button>
              <Button disabled>Disabled</Button>
              <Button variant="outline" disabled>Disabled</Button>
              <Button variant="outline"><Trash2 className="text-danger-fg" />With icon</Button>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Badges" description="22px tall, soft fill, dark text, optional dot.">
          <div className="flex flex-wrap gap-2">
            <Badge>Default</Badge>
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="brand">Brand</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="danger">Danger</Badge>
            <Badge variant="info">Info</Badge>
            <Badge variant="featured">Featured</Badge>
            <Badge variant="strong">Strong match</Badge>
            <Badge variant="good">Good match</Badge>
            <Badge variant="potential">Potential match</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="neutral" dot>With dot</Badge>
            <Badge variant="success" dot>Live job</Badge>
          </div>
        </SectionCard>

        <SectionCard title="Fields" description="36px tall, 8px radius, strong border, error state.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="demo-name">Full name</Label>
              <Input id="demo-name" placeholder="Rivka Levi" />
              <p className="text-caption text-muted-foreground">Helper text sits under the field.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-email">Email</Label>
              <Input id="demo-email" type="email" defaultValue="not-an-email" aria-invalid />
              <p className="text-caption font-medium text-danger-fg">Enter a valid email address.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-disabled">Disabled</Label>
              <Input id="demo-disabled" disabled placeholder="Locked" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-market">Location</Label>
              <Select value={market} onValueChange={setMarket}>
                <SelectTrigger id="demo-market" className="w-full">
                  <SelectValue placeholder="Choose a location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ny">New York, NY</SelectItem>
                  <SelectItem value="nj">Newark, NJ</SelectItem>
                  <SelectItem value="la">Los Angeles, CA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="demo-notes">Notes</Label>
              <Textarea id="demo-notes" placeholder="Anything the applicant should know" />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Cards" description="White surface, 1px border, 12px radius, card shadow.">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Card title</CardTitle>
                <p className="text-sm text-muted-foreground">Header separated by a 1px border.</p>
              </CardHeader>
              <CardContent className="text-sm text-foreground">Body content with 16px gutters.</CardContent>
              <CardFooter className="justify-between">
                <span className="text-caption text-muted-foreground">Footer</span>
                <Button size="sm" variant="outline">Action</Button>
              </CardFooter>
            </Card>
            <Card interactive className="cursor-pointer">
              <CardHeader>
                <CardTitle>Interactive card</CardTitle>
                <p className="text-sm text-muted-foreground">Hover lifts to the raised shadow on desktop.</p>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-sm text-ink">
                Open <ChevronRight className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <StatCard label="Live jobs" value={7} icon={Briefcase} />
            <StatCard label="Applications" value={128} icon={FileText} trend={{ value: "+12 this week", direction: "up" }} />
            <StatCard label="New applicants" value={9} icon={Users} hint="Waiting for a first answer" />
            <StatCard label="Interviews" value={3} icon={Check} trend={{ value: "unchanged", direction: "flat" }} onClick={() => toast("Stat clicked")} />
          </div>
        </SectionCard>

        <SectionCard title="Lists" description="Label/value rows and a table that stacks on phones.">
          <div className="space-y-4">
            <DataList
              rows={[
                { label: "Plan", value: pricing.posts.standard.name },
                { label: "Interviews used", value: `18 of ${pricing.posts.standard.interviews}` },
                { label: "Next charge", value: "Nov 30, 2026" },
              ]}
            />
            <DataTable
              caption="Demo jobs"
              columns={[
                { key: "name", header: "Job", primary: true, cell: (r) => <span className="font-medium text-ink">{r.name}</span> },
                { key: "status", header: "Status", cell: (r) => <Badge variant={statusBadge[r.status]}>{r.status}</Badge> },
                { key: "applicants", header: "Applicants", cell: (r) => <span className="nums">{r.applicants}</span> },
                { key: "updated", header: "Updated", cell: (r) => <span className="text-muted-foreground">{r.updated}</span> },
              ]}
              rows={demoRows}
              keyOf={(r) => r.id}
              onRowClick={(r) => toast(`Opened ${r.name}`)}
            />
          </div>
        </SectionCard>

        <SectionCard title="Tabs and chips" description="Underline tabs, selectable filter chips.">
          <div className="space-y-5">
            <Tabs defaultValue="overview">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="applicants">Applicants <span className="nums text-caption">12</span></TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>
              <TabsContent value="overview" className="text-sm text-muted-foreground">Tab panel content.</TabsContent>
              <TabsContent value="applicants" className="text-sm text-muted-foreground">Applicant panel content.</TabsContent>
              <TabsContent value="settings" className="text-sm text-muted-foreground">Settings panel content.</TabsContent>
            </Tabs>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Demo filters">
              {["all", "applied", "interview", "not a fit"].map((value) => (
                <FilterChip key={value} role="tab" selected={chip === value} onClick={() => setChip(value)} count={value === "all" ? 3 : 1}>
                  {value}
                </FilterChip>
              ))}
              <FilterChip role="tab" selected={false} loading>
                Loading
              </FilterChip>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Overlays" description="Dialogs and sheets open at 16px radius with the overlay shadow.">
          <div className="flex flex-wrap gap-2">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button variant="outline">Open dialog</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Dialog title</DialogTitle>
                  <DialogDescription>Supporting line under the title.</DialogDescription>
                </DialogHeader>
                <p className="text-sm text-foreground">Body content.</p>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={() => { setOpen(false); toast.success("Saved"); }}>Save</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild><Button variant="outline">Open sheet</Button></SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Sheet title</SheetTitle>
                  <SheetDescription>Slides in from the right.</SheetDescription>
                </SheetHeader>
                <p className="text-sm text-foreground">Body content.</p>
              </SheetContent>
            </Sheet>
            <Button variant="ghost" onClick={() => toast.success("Saved")}>Success toast</Button>
            <Button variant="ghost" onClick={() => toast.error("Could not save")}>Error toast</Button>
            <Button variant="ghost" onClick={() => { toast("One"); toast("Two"); toast("Three"); toast("Four"); }}>
              Four toasts (max 3 shown)
            </Button>
          </div>
        </SectionCard>

        <SectionCard title="Empty and loading" description="EmptyState plus the matching skeletons.">
          <div className="space-y-4">
            <EmptyState
              title="No applicants yet"
              description="Applications will appear here when job seekers apply."
              action={<Button><Plus />Post a job</Button>}
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCardSkeleton />
              <StatCardSkeleton />
              <CardSkeleton />
              <CardSkeleton lines={2} />
            </div>
            <TableSkeleton rows={3} />
          </div>
        </SectionCard>
      </PageContainer>
    </div>
  );
}
