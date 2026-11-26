import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { myWeeklyEmail, setMyWeeklyEmail, weeklyEmailKey } from "@/lib/weekly-email";

export function WeeklyEmailSwitch({ userId }: { userId: string }) {
  const client = useQueryClient();
  const lock = useRef(false);
  const key = weeklyEmailKey(userId);
  const preference = useQuery({ queryKey: key, queryFn: myWeeklyEmail, retry: false });
  const save = useMutation({
    mutationFn: setMyWeeklyEmail,
    onSuccess: (data) => { client.setQueryData(key, data); toast.success("Saved"); },
    onError: (error) => toast.error(error.message),
    onSettled: () => { lock.current = false; },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="weekly-jobs-email" className="text-sm font-medium text-foreground">
          Weekly jobs email — the week's new jobs every Sunday
        </label>
        {preference.isPending ? <Skeleton className="h-5 w-9 shrink-0" /> : (
          <Switch id="weekly-jobs-email" checked={preference.data?.subscribed ?? false}
            disabled={!preference.data || preference.isFetching || save.isPending}
            onCheckedChange={(on) => {
              if (lock.current) return;
              lock.current = true;
              save.mutate(on);
            }} />
        )}
      </div>
      {preference.error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">{preference.error.message}</p>
          <Button variant="outline" size="sm" disabled={preference.isFetching} onClick={() => void preference.refetch()}>Try again</Button>
        </div>
      ) : null}
      {save.error ? <p role="alert" className="text-sm text-destructive">{save.error.message}</p> : null}
    </div>
  );
}