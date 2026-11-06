import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getInterviewMediaUrl, type MyPrescreen } from "@/lib/prescreen";
import { supabase } from "@/integrations/supabase/client";
export function InterviewReview({ userId, sessionId, p }: { userId: string; sessionId: string; p: MyPrescreen }) {
  const media = useQuery({ queryKey: ["candidate", "review-media", userId, sessionId], queryFn: async () => {
    const { data, error } = await supabase.from("prescreen_answers").select("id, media_path").eq("session_id", sessionId);
    if (error) throw new Error(error.message);
    return data ?? [];
  } });
  return <ul className="divide-y divide-border text-left">{p.questions.map(q => {
    const a = p.answers.find(a => a.question_id === q.id);
    const follows = p.answers.filter(f => f.follow_up_of === a?.id);
    return <li key={q.id} className="space-y-3 py-4"><ReviewAnswer text={q.text} answer={a} path={media.data?.find(m => m.id === a?.id)?.media_path ?? null} userId={userId} kind={p.media === "video" ? "video" : "voice"} />{follows.map(f => <div key={f.id} className="ml-7 border-l-2 border-border pl-3"><p className="mb-1 text-xs font-semibold text-primary">Quick follow-up</p><ReviewAnswer text={f.prompt} answer={f} path={media.data?.find(m => m.id === f.id)?.media_path ?? null} userId={userId} kind={p.media === "video" ? "video" : "voice"} /></div>)}</li>;
  })}{media.isError ? <li className="py-2 text-xs text-destructive">Recordings couldn't be loaded for playback.</li> : null}</ul>;
}
function ReviewAnswer({ text, answer, path, userId, kind }: { text: string; answer: MyPrescreen["answers"][number] | undefined; path: string | null; userId: string; kind: "voice" | "video" }) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const media = useRef<HTMLMediaElement | null>(null);
  const play = async () => {
    if (!path) return;
    if (url && media.current) { if (playing) media.current.pause(); else await media.current.play(); return; }
    try { setUrl(await getInterviewMediaUrl(path)); } catch { setError(true); }
  };
  return <div className="space-y-2"><div className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald" /><p className="min-w-0 flex-1 text-sm font-medium text-ink">{text}{!answer ? <span className="ml-2 text-xs text-muted-foreground">Skipped</span> : null}</p>{path ? <Button variant="ghost" size="icon" aria-label={`${playing ? "Pause" : "Play"} answer to ${text}`} title={playing ? "Pause answer" : "Play answer"} onClick={() => void play()}>{playing ? <Pause /> : <Play />}</Button> : null}</div>{answer?.written_text ? <p className="ml-6 whitespace-pre-line text-sm text-muted-foreground">{answer.written_text}</p> : null}{url ? kind === "video" ? <video ref={v => { media.current = v; }} src={url} controls autoPlay playsInline className="aspect-video w-full rounded-lg" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /> : <audio ref={v => { media.current = v; }} src={url} autoPlay controls className="w-full" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /> : null}{error ? <p className="text-xs text-destructive">Couldn't play this answer.</p> : null}</div>;
}
