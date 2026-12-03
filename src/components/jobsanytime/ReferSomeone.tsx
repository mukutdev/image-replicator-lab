import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Gift, Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ShareMenu } from "./ShareMenu";
import { getReferralLink, referralSettingsQuery } from "@/lib/referrals";
import { referralLink } from "@/lib/referral-storage";
import { copyText, type SharePayload } from "@/lib/share";
import { rememberReturnTo, useSessionInfo } from "@/lib/auth";
import { PUBLIC_SITE_URL } from "@/config/site";

export function ReferSomeone({ jobId, bonus, eligible, share }: { jobId: string; bonus: number | null; eligible: boolean; share: SharePayload }) {
  const settings = useQuery(referralSettingsQuery());
  const { data: session } = useSessionInfo();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const create = useMutation({ mutationFn: () => getReferralLink(jobId), onSuccess: data => { if (!data) { toast.error("This referral link isn't available. Please try again."); return; } setUrl(referralLink(PUBLIC_SITE_URL, data.job_slug, data.code)); }, onError: e => toast.error(e instanceof Error ? e.message : "Please try again.") });
  if (!eligible || !bonus || !settings.data?.enabled) return null;
  return <><p className="max-w-sm text-xs text-muted-foreground">Bonus paid by the employer if your referral is hired.</p><Button variant="outline" loading={create.isPending} onClick={() => {
    if (!session) { const path = window.location.pathname + window.location.search; rememberReturnTo(path); void navigate({ to: "/login", search: { redirect: path } }); return; }
    create.mutate();
  }}><Gift className="size-4" />Refer someone</Button><Dialog open={!!url} onOpenChange={open => { if (!open) setUrl(""); }}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Refer someone</DialogTitle><DialogDescription>Share this link. If they apply through it and get hired, the employer pays you the bonus directly. JobsAnytime doesn't pay referral bonuses.</DialogDescription></DialogHeader><Input readOnly aria-label="Your referral link" value={url} onFocus={e => e.target.select()} /><div className="flex flex-wrap gap-2"><Button onClick={async () => { if (await copyText(url)) toast.success("Link copied"); else toast.error("Couldn't copy the link. Please select and copy it."); }}><Copy className="size-4" />Copy link</Button><ShareMenu share={{ ...share, url }}><Button variant="outline"><Share2 className="size-4" />Share</Button></ShareMenu><Button asChild variant="link"><Link to="/referrals">See my referrals</Link></Button></div></DialogContent></Dialog></>;
}