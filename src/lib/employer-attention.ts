export function expiringJob(jobs: { id: string; status: string; expires_at?: string | null | undefined }[], now = Date.now()) {
  return jobs.find(job => {
    const expiry = job.expires_at ? new Date(job.expires_at).getTime() : NaN;
    return job.status === "active" && expiry > now && expiry <= now + 5 * 86_400_000;
  });
}