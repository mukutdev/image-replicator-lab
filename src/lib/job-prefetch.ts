/** One quiet detail read after sustained intent; leaving cancels pending work. */
export function createJobPrefetch(fetch: (slug: string) => Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  const cancel = () => { if (timer) clearTimeout(timer); timer = undefined; };
  return {
    cancel,
    schedule(slug: string) {
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        if (busy) return;
        busy = true;
        void fetch(slug).catch(() => {}).finally(() => { busy = false; });
      }, 150);
    },
  };
}