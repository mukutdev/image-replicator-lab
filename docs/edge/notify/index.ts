import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { button, esc, layout, quote, strong } from "./email.ts";
import { sendMail } from "./mailer.ts";

// Sends one queued notification (public.notification_queue) by email through Brevo.
// Safe to call publicly: it only ever sends a notification the database queued, once.
// v32 (Dec 16, Aron): application copies go to adport26@gmail.com for every job; job alert boxes are fully clickable.
// v35 (Dec 20, Aron): new-applicant emails set Reply-To to the applicant and show their email, so employer replies reach the candidate.
// v37 (Jan 1, 2027, Aron): free_post_followup — 24 h after a free post goes live, offer the WhatsApp Blast.
// v25 (Dec 7, Aron): application_created also sends the job seeker a warm "Application received" email.
const SITE = Deno.env.get("SITE_URL") ?? "https://jobsanytime.mukutdev.site";
const SENDER_EMAIL = Deno.env.get("BREVO_SENDER_EMAIL") ?? "noreply@jobsanytime.ai";
const COPY_EMAIL = (Deno.env.get("APPLICATION_COPY_EMAIL") ?? "adport26@gmail.com").trim();
const WHATSAPP_CHAT = "https://wa.me/13292363223";


const FONT = "'Figtree','Segoe UI',Helvetica,Arial,sans-serif";
const money = (n: number) => n >= 1000 ? `$${Math.round(n / 100) / 10}K`.replace(".0K", "K") : `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
// Name job seekers see for a job: the employer label (imported jobs: real name or "Private employer"), else the company.
// deno-lint-ignore no-explicit-any
const shownEmployer = (j: any, fallback: string) => (j?.employer_label as string | null) || (j?.companies?.name as string | null) || fallback;
// deno-lint-ignore no-explicit-any
function salaryText(j: any): string {
  if (j?.hide_salary || j?.salary_min == null) return "";
  const per = j.salary_period ? ` / ${j.salary_period}` : "";
  const fmt = (v: number) => (j.salary_period === "year" ? money(v) : `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`);
  return j.salary_max != null && j.salary_max !== j.salary_min ? `${fmt(j.salary_min)} – ${fmt(j.salary_max)}${per}` : `${fmt(j.salary_min)}${per}`;
}
// deno-lint-ignore no-explicit-any
function jobCard(j: any): string {
  const where = [j.city, j.state].filter(Boolean).join(", ") + (j.work_arrangement === "remote" ? " · Remote" : j.work_arrangement === "hybrid" ? " · Hybrid" : "");
  const pay = salaryText(j);
  // v32 (Dec 16, Aron): the whole box is one link, not only the title.
  const url = esc(`${SITE}/jobs/${j.slug}`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 0;border:1px solid #E5E9F0;border-radius:12px;">
  <tr><td style="padding:0;font-family:${FONT};">
    <a href="${url}" target="_blank" style="display:block;padding:14px 16px;text-decoration:none;color:#0F172A;border-radius:12px;">
      <span style="display:block;font-size:16px;font-weight:700;color:#0F172A;">${esc(j.title)}</span>
      <span style="display:block;font-size:14px;color:#475569;padding-top:4px;">${esc(shownEmployer(j, ""))}${where ? ` · ${esc(where)}` : ""}</span>
      ${pay ? `<span style="display:block;font-size:14px;color:#0F172A;font-weight:600;padding-top:4px;">${esc(pay)}</span>` : ""}
      <span style="display:block;font-size:14px;color:#2563EB;font-weight:600;padding-top:8px;">View job &rarr;</span>
    </a>
  </td></tr></table>`;
}
const unsubFooter = (url: string) => `You&rsquo;re receiving this because you asked for job alerts on JobsAnytime.<br><a href="${esc(url)}" target="_blank" style="color:#64748B;text-decoration:underline;">Unsubscribe from this alert</a>`;
const link = (label: string, url: string) => `<a href="${esc(url)}" target="_blank" style="color:#2563EB;text-decoration:underline;">${esc(label)}</a>`;

type Attachment = { content: string; name: string };
type Mail = { to: { email: string; name?: string }[]; subject: string; html: string; headers?: Record<string, string>; attachment?: Attachment[]; replyTo?: { email: string; name?: string } };

const RESUME_MAX_BYTES = 5 * 1024 * 1024;
const RESUME_TYPES = ["pdf", "doc", "docx"];

// The applicant's current resume as an email attachment (PDF/Word, max 5 MB). Never blocks the email.
// deno-lint-ignore no-explicit-any
async function resumeAttachment(db: any, candidateId: string, personName: string): Promise<Attachment[] | undefined> {
  try {
    const { data: cp } = await db.from("candidate_profiles").select("resume_path, resume_file_name").eq("user_id", candidateId).maybeSingle();
    const path = cp?.resume_path as string | null;
    if (!path) return undefined;
    const ext = (path.split(".").pop() ?? "").toLowerCase();
    if (!RESUME_TYPES.includes(ext)) return undefined;
    const { data: blob, error } = await db.storage.from("resumes").download(path);
    if (error || !blob || blob.size === 0 || blob.size > RESUME_MAX_BYTES) return undefined;
    const clean = (s: string) => s.replace(/[^\w .()-]/g, "").replace(/\s+/g, " ").trim();
    let name = clean(String(cp?.resume_file_name ?? ""));
    if (!name) name = clean(`${personName || "Applicant"} - Resume.${ext}`);
    if (!name.toLowerCase().endsWith(`.${ext}`)) name = `${name.replace(/\.[a-z0-9]{1,5}$/i, "")}.${ext}`;
    name = name.length > 90 ? `${name.slice(0, 80)}.${ext}` : name;
    return [{ content: encodeBase64(new Uint8Array(await blob.arrayBuffer())), name }];
  } catch {
    return undefined;
  }
}

// Job seeker's "Application received" email (Aron's wording, Dec 7). If the job has the AI interview step,
// "nothing else to do" would be wrong, so that line says the interview link comes by email instead.
// deno-lint-ignore no-explicit-any
async function applicantReceipt(db: any, app: any, job: any, to: { email: string; name?: string }, fullName: string): Promise<Mail> {
  const first = fullName.split(/\s+/)[0] || "there";
  const title = String(job?.title ?? "the job");
  const { data: cp } = await db.from("candidate_profiles").select("resume_path").eq("user_id", app.candidate_id).maybeSingle();
  const hasResume = !!cp?.resume_path;
  const { data: ps } = await db.from("prescreen_sessions").select("id").eq("job_id", app.job_id).eq("candidate_id", app.candidate_id).limit(1);
  const interview = !!ps?.length;
  const next = interview
    ? "this employer asks every applicant a few short interview questions, and we&rsquo;ll email you the link separately. After that, the employer reviews the applications and reaches out directly if they&rsquo;d like to speak with you."
    : "the employer reviews the applications and reaches out directly if they&rsquo;d like to speak with you. There&rsquo;s nothing else you need to do for this job.";
  const resumeTip = hasResume
    ? `Make sure your ${link("resume is on your profile", `${SITE}/candidate/resume`)} &mdash; employers search it every day.`
    : `Make sure your resume is on your profile &mdash; employers search it every day. No resume yet? ${link("Build one free", `${SITE}/candidate/resume?start=guided`)} in under two minutes on JobsAnytime.net.`;
  const extra = `<p style="margin:16px 0 0;"><strong style="color:#0F172A;">Here&rsquo;s what happens next:</strong> ${next}</p>
    <p style="margin:16px 0 0;">Two quick things that help you get found for the next one:</p>
    <ul style="margin:8px 0 0;padding-left:20px;"><li style="margin:0 0 8px;">${resumeTip}</li><li>Turn on ${link("job alerts", `${SITE}/candidate/alerts`)}, so new jobs that match you reach you first.</li></ul>`;
  return {
    to: [to], subject: `Application received — ${title} (via JobsAnytime)`,
    html: layout({ site: SITE, preheader: `Your application for ${title} is in front of the employer.`, eyebrow: "Application received", title: "Thank you for applying",
      intro: `Hi ${esc(first)},<br><br>Thank you for applying for the ${strong(title)} position through JobsAnytime. Your application${hasResume ? " and resume are" : " is"} now in front of the employer.`,
      extra, action: button("View my applications", `${SITE}/candidate/applications`),
      note: `Questions? ${link("Message us on WhatsApp", WHATSAPP_CHAT)} &mdash; we&rsquo;re a real team, right here in the community.<br><br>Thank you for trusting JobsAnytime with your search.<br>&mdash; The JobsAnytime Team &middot; Hiring Just Got Easier.` }),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const { queue_id } = await req.json().catch(() => ({}));
  if (typeof queue_id !== "string" || !/^[0-9a-f-]{36}$/i.test(queue_id)) return Response.json({ ok: false }, { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: item } = await db.from("notification_queue").select("*").eq("id", queue_id).is("sent_at", null).maybeSingle();
  if (!item || item.attempts >= 3) return Response.json({ ok: true, skipped: true });
  await db.from("notification_queue").update({ attempts: item.attempts + 1 }).eq("id", item.id);

  try {
    const mails = await build(db, item);
    for (const m of mails) {
      if (!m.to.length) continue;
      // Zoho CPaaS first (when ZEPTO_API_KEY is set), Brevo as backup — see mailer.ts.
      await sendMail({ from: { name: "JobsAnytime", email: SENDER_EMAIL }, to: m.to, subject: m.subject, html: m.html, tag: item.kind, headers: m.headers, attachments: m.attachment, ...(m.replyTo ? { replyTo: m.replyTo } : {}) });
    }
    await db.from("notification_queue").update({ sent_at: new Date().toISOString(), error: mails.length ? null : "skipped" }).eq("id", item.id);
    return Response.json({ ok: true, sent: mails.reduce((n, m) => n + m.to.length, 0) });
  } catch (e) {
    await db.from("notification_queue").update({ error: String((e as Error).message ?? e).slice(0, 500) }).eq("id", item.id);
    return Response.json({ ok: false, error: "send failed" }, { status: 500 });
  }
});

// deno-lint-ignore no-explicit-any
async function build(db: any, item: any): Promise<Mail[]> {
  const profileEmail = async (userId: string | null) => {
    if (!userId) return null;
    const { data } = await db.from("profiles").select("email, full_name").eq("id", userId).maybeSingle();
    return data?.email ? { email: data.email as string, name: (data.full_name as string) || undefined } : null;
  };
  const jobWithCompany = async (jobId: string) => {
    const { data } = await db.from("jobs").select("id, title, slug, status, rejection_reason, paid_at, created_by, company_id, employer_label, companies(name, owner_id)").eq("id", jobId).maybeSingle();
    return data;
  };
  // deno-lint-ignore no-explicit-any
  const employerRecipient = async (job: any) => (await profileEmail(job?.companies?.owner_id)) ?? (await profileEmail(job?.created_by));

  switch (item.kind) {
    case "test": {
      const to = String(item.data?.to ?? "");
      return [{ to: to ? [{ email: to }] : [], subject: "JobsAnytime email test", html: layout({ site: SITE, preheader: "Notifications are working.", eyebrow: "Test", title: "Notifications are working", intro: "This is a test email from JobsAnytime. If you can read this, job and application emails will reach people too." }) }];
    }
    case "application_created": {
      const { data: app } = await db.from("applications").select("id, job_id, candidate_id, note").eq("id", item.ref_id).maybeSingle();
      if (!app) return [];
      const job = await jobWithCompany(app.job_id);
      const to = await employerRecipient(job);
      const cand = await db.from("profiles").select("full_name").eq("id", app.candidate_id).maybeSingle();
      const fullName = String(cand.data?.full_name ?? "").trim();
      const who = fullName ? strong(fullName) : "A new candidate";
      const attachment = await resumeAttachment(db, app.candidate_id, fullName);
      // v35 (Dec 20): employer copies carry Reply-To = the applicant, so hitting Reply writes to the candidate directly.
      const seeker = await profileEmail(app.candidate_id);
      const replyTo = seeker ? { email: seeker.email, ...(fullName ? { name: fullName } : {}) } : undefined;
      const firstName = fullName.split(/\s+/)[0] || "the applicant";
      const contact = seeker
        ? `<p style="margin:16px 0 0;"><strong style="color:#0F172A;">Applicant&rsquo;s email:</strong> <a href="mailto:${esc(seeker.email)}" style="color:#2563EB;text-decoration:underline;">${esc(seeker.email)}</a></p>`
        : "";
      const mail = (recipient: { email: string; name?: string }): Mail => ({
        to: [recipient], subject: `New applicant for ${job?.title ?? "your job"}${fullName ? `: ${fullName}` : ""}`,
        html: layout({ site: SITE, preheader: `Someone applied to ${job?.title ?? "your job"}.`, eyebrow: "New applicant", title: "You have a new applicant",
          intro: `${who} applied to ${strong(job?.title)}${job?.companies?.name ? ` at ${strong(job.companies.name)}` : ""}.${attachment ? " Their resume is attached to this email." : ""}`,
          extra: contact + (app.note ? quote(app.note) : ""), action: button("Review applicants", `${SITE}/employer/applicants?job=${app.job_id}`),
          note: replyTo
            ? `To contact ${esc(firstName)}, just reply to this email: your reply goes straight to them. Reply quickly: candidates are most responsive in the first day or two.`
            : "Reply quickly: candidates are most responsive in the first day or two." }),
        ...(attachment ? { attachment } : {}),
        ...(replyTo ? { replyTo } : {}),
      });
      // v36 (Dec 26, Aron #2): a job with its own "send applications to" address (the recruiter for that job) goes ONLY there;
      // the account email gets applications only for jobs without one.
      const { data: fwd } = await db.rpc("job_applications_email_for_notify", { _job_id: app.job_id });
      const jobEmail = typeof fwd === "string" && fwd.includes("@") ? fwd.trim() : "";
      const out: Mail[] = jobEmail ? [mail({ email: jobEmail })] : to ? [mail(to)] : [];
      // v32 (Aron, Dec 16): every application on every job (site jobs and employer jobs) is copied to ONE address,
      // APPLICATION_COPY_EMAIL (default adport26@gmail.com), so results can be followed live. Site's own jobs no longer go to the admins.
      const ownerId = job?.companies?.owner_id as string | undefined;
      const sent = new Set(out.map((m) => m.to[0].email.toLowerCase()));
      if (ownerId && out.length && to) {
        const { data: ownerIsAdmin } = await db.from("user_roles").select("user_id").eq("user_id", ownerId).eq("role", "admin").limit(1);
        if (ownerIsAdmin?.length && out[0].to[0].email.toLowerCase() === to.email.toLowerCase()) { out.shift(); sent.delete(to.email.toLowerCase()); }
      }
      if (COPY_EMAIL && !sent.has(COPY_EMAIL.toLowerCase())) out.push(mail({ email: COPY_EMAIL }));
      // The job seeker: "Application received" (Aron, Dec 7). Last, so a failure never re-sends employer copies first.
      if (seeker) out.push(await applicantReceipt(db, app, job, seeker, fullName));
      return out;
    }
    case "application_status": {
      const { data: app } = await db.from("applications").select("id, job_id, candidate_id, status").eq("id", item.ref_id).maybeSingle();
      if (!app) return [];
      const job = await jobWithCompany(app.job_id);
      const to = await profileEmail(app.candidate_id);
      const company = shownEmployer(job, "The employer");
      const status = String(item.data?.status ?? app.status);
      const copy: Record<string, { subject: string; title: string; intro: string; note: string }> = {
        interview: { subject: `Interview request: ${job?.title}`, title: "Good news, they want to talk", intro: `${strong(company)} moved your application for ${strong(job?.title)} to ${strong("Interview")}. Expect them to reach out soon.`, note: "Keep an eye on your email and phone, and check your messages on JobsAnytime." },
        hired: { subject: `Congratulations: ${job?.title}`, title: "Congratulations!", intro: `${strong(company)} marked you as ${strong("Hired")} for ${strong(job?.title)}. Mazel tov on the new role!`, note: "Wishing you a great start." },
        not_a_fit: { subject: `Update on your application: ${job?.title}`, title: "An update on your application", intro: `${strong(company)} has decided not to move forward with your application for ${strong(job?.title)}.`, note: "Don&rsquo;t be discouraged: new jobs are posted every day, and your profile stays ready for the next one." },
      };
      const c = copy[status];
      if (!c || !to) return [];
      let extra = "";
      if (status === "not_a_fit") {
        // Reason and note reach the job seeker only when the employer chose to share them.
        const { data: fb } = await db.from("application_feedback").select("reason, note, shared").eq("application_id", app.id).maybeSingle();
        if (fb?.shared) {
          const reasons: Record<string, string> = {
            position_filled: "The position has been filled.",
            more_experience: "They were looking for someone with more experience for this role.",
            different_skills: "They needed a different set of skills for this role.",
            schedule_location: "The schedule or location wasn't the right match.",
          };
          const line = reasons[fb.reason as string];
          if (line) extra += `<p style="margin:16px 0 0;">${esc(line)}</p>`;
          if (fb.note) extra += `<p style="margin:16px 0 0;font-size:14px;color:#64748B;">A note from ${esc(company)}:</p>` + quote(fb.note);
        }
      }
      return [{ to: [to], subject: c.subject, html: layout({ site: SITE, preheader: c.title, eyebrow: "Application update", title: c.title, intro: c.intro, extra, action: button(status === "not_a_fit" ? "Browse new jobs" : "View my applications", status === "not_a_fit" ? `${SITE}/jobs` : `${SITE}/candidate/applications`), note: c.note }) }];
    }
    case "prescreen_invite": {
      const { data: s } = await db.from("prescreen_sessions").select("id, job_id, candidate_id, mode, status").eq("id", item.ref_id).maybeSingle();
      if (!s || s.status !== "invited") return [];
      const job = await jobWithCompany(s.job_id);
      if (!job || job.status !== "active") return [];
      const to = await profileEmail(s.candidate_id);
      if (!to) return [];
      const { count } = await db.from("prescreen_questions").select("id", { count: "exact", head: true }).eq("job_id", s.job_id);
      const company = shownEmployer(job, "The employer");
      const what = s.mode === "written" ? `${count ?? "a few"} short written question${count === 1 ? "" : "s"}` : "a short voice or video interview (about 10 minutes)";
      return [{ to: [to], subject: `Next step for ${job.title}: a short interview`, html: layout({ site: SITE, preheader: `${company} would like to learn a bit more about you.`, eyebrow: "Next step", title: "One quick next step",
        intro: `Thanks for applying to ${strong(job.title)}. ${strong(company)} asks every applicant to answer ${esc(what)}.`,
        action: button("Start when you're ready", `${SITE}/candidate/interview/${s.id}`),
        note: "Find a quiet spot. You can see each question before you answer, and you get one retake per question." }) }];
    }
    case "prescreen_completed": {
      const { data: s } = await db.from("prescreen_sessions").select("id, job_id, candidate_id, status").eq("id", item.ref_id).maybeSingle();
      if (!s || !["processed", "failed"].includes(s.status)) return [];
      const job = await jobWithCompany(s.job_id);
      const to = await employerRecipient(job);
      if (!job || !to) return [];
      const { data: p } = await db.from("profiles").select("full_name").eq("id", s.candidate_id).maybeSingle();
      const who = String(p?.full_name ?? "").trim() || "An applicant";
      return [{ to: [to], subject: `${who} finished the interview for ${job.title}`, html: layout({ site: SITE, preheader: "Answers and a short summary are ready.", eyebrow: "Interview done", title: "An interview is ready to review",
        intro: `${strong(who)} answered the interview questions for ${strong(job.title)}.`,
        action: button("Review answers", `${SITE}/employer/interviews?job=${job.id}`),
        note: s.status === "processed" ? "You&rsquo;ll find a short summary and a scorecard for each requirement, with the answers to play or read." : "The summary isn&rsquo;t ready this time, but you can play or read every answer." }) }];
    }
    case "job_closed_update": {
      const { data: app } = await db.from("applications").select("id, job_id, candidate_id, status").eq("id", item.ref_id).maybeSingle();
      if (!app || !["applied", "reviewed"].includes(app.status)) return [];
      const job = await jobWithCompany(app.job_id);
      const to = await profileEmail(app.candidate_id);
      if (!job || !to) return [];
      const company = shownEmployer(job, "The employer");
      return [{ to: [to], subject: `Update: ${job.title} is now closed`, html: layout({ site: SITE, preheader: `${company} closed this job post.`, eyebrow: "Application update", title: "This job is now closed",
        intro: `${strong(company)} has closed the job post for ${strong(job.title)}, so they are no longer reviewing applications for it.`,
        action: button("Browse new jobs", `${SITE}/jobs`),
        note: "Thank you for applying. New jobs are posted every day, and your profile stays ready for the next one." }) }];
    }
    case "applicants_waiting": {
      const { data: co } = await db.from("companies").select("id, name, owner_id").eq("id", item.ref_id).maybeSingle();
      const to = await profileEmail(co?.owner_id ?? null);
      if (!co || !to) return [];
      const waiting = Number(item.data?.waiting ?? 0);
      if (!waiting) return [];
      const jobs: { title?: string }[] = Array.isArray(item.data?.jobs) ? item.data.jobs : [];
      const list = jobs.length ? `<ul style="margin:16px 0 0;padding-left:20px;">${jobs.map((j) => `<li>${esc(j.title ?? "")}</li>`).join("")}</ul>` : "";
      return [{ to: [to], subject: `${waiting} applicant${waiting === 1 ? " is" : "s are"} waiting for your answer`, html: layout({ site: SITE, preheader: "A quick answer helps your company's reputation.", eyebrow: "Applicants waiting", title: `${waiting} applicant${waiting === 1 ? " is" : "s are"} waiting`,
        intro: `${waiting === 1 ? "One person has" : `${waiting} people have`} been waiting more than a week to hear back about:`, extra: list,
        action: button("Review applicants", `${SITE}/employer/applicants`),
        note: "If someone isn&rsquo;t the right fit, one click on &ldquo;Not a fit&rdquo; lets them know kindly. You can add a reason if you like." }) }];
    }
    case "job_submitted": {
      const job = await jobWithCompany(item.ref_id);
      if (!job) return [];
      const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
      const to = [];
      for (const a of admins ?? []) { const p = await profileEmail(a.user_id); if (p) to.push(p); }
      return [{ to, subject: `Job waiting for approval: ${job.title}`, html: layout({ site: SITE, preheader: `${job.companies?.name ?? "An employer"} submitted a job for review.`, eyebrow: "Admin", title: "A job is waiting for approval",
        intro: `${strong(job.companies?.name ?? "An employer")} submitted ${strong(job.title)} for review.`, action: button("Review in Admin", `${SITE}/admin/jobs`), note: "Approve it to publish it right away, or reject it with a short reason the employer will see." }) }];
    }
    case "job_approved": {
      const job = await jobWithCompany(item.ref_id);
      const to = await employerRecipient(job);
      if (!job || !to) return [];
      return [{ to: [to], subject: `Your job is live: ${job.title}`, html: layout({ site: SITE, preheader: "Your job post was approved and is now live.", eyebrow: "Job approved", title: "Your job is live",
        intro: `${strong(job.title)} was approved and is now visible to job seekers on JobsAnytime.`, action: button("View your job", `${SITE}/jobs/${job.slug}`), note: "We&rsquo;ll email you as soon as someone applies." }) }];
    }
    case "payment_receipt": {
      const { data: pay } = await db.from("payments").select("id, job_id, user_id, company_id, product, amount_cents, discount_cents, currency, paid_at, livemode, stripe_payment_intent").eq("id", item.ref_id).maybeSingle();
      if (!pay) return [];
      const job = pay.job_id ? await jobWithCompany(pay.job_id) : null;
      const to = (await profileEmail(pay.user_id)) ?? (await employerRecipient(job));
      if (!to) return [];
      const amount = `$${(pay.amount_cents / 100).toFixed(2)}`;
      if (pay.product === "credits") {
        const amt = `$${(pay.amount_cents / 100).toFixed(2)}`;
        const cdate = new Date(pay.paid_at ?? Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
        const cref = String(pay.stripe_payment_intent ?? pay.id).slice(-10).toUpperCase();
        const crow = (k: string, v: string, bold = false) => `<tr><td style="padding:9px 0;border-bottom:1px solid #EEF1F6;color:#64748B;font-size:14px;">${esc(k)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #EEF1F6;font-size:${bold ? 16 : 14}px;color:#0F172A;${bold ? "font-weight:700;" : ""}">${esc(v)}</td></tr>`;
        const ctable = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;font-family:'Figtree','Segoe UI',Helvetica,Arial,sans-serif;">
          ${crow("Item", "Interview credit")}${crow("Date", cdate)}${crow("Reference", cref)}${crow("Total paid", `${amt} USD`, true)}
        </table>${pay.livemode ? "" : `<p style="margin:14px 0 0;font-size:12px;color:#94A3B8;">Test payment: no real money was charged.</p>`}`;
        return [{ to: [to], subject: `Payment received: ${amt} interview credit`, html: layout({ site: SITE, preheader: `${amt} of interview credit was added to your account.`, eyebrow: "Payment receipt", title: "Thanks, credit added",
          intro: `${strong(amt)} of interview credit is now in your account. It's used for voice and video interviews after each paid post's included interviews.`, extra: ctable, action: button("View billing", `${SITE}/employer/billing`),
          note: "Keep this email as your receipt. All your payments are also listed under Billing in your employer account." }) }];
      }
      const { data: ps } = await db.from("price_settings").select("label, kind, quantity").eq("key", pay.product).maybeSingle();
      const { data: names } = await db.from("price_settings").select("key, label").in("key", ["post_standard", "post_featured"]);
      const blastName = names?.find((n: { key: string }) => n.key === "post_standard")?.label || "Blast";
      const advancedName = names?.find((n: { key: string }) => n.key === "post_featured")?.label || "Advanced";
      if (ps?.kind === "pack" || ps?.kind === "plan") {
        const amt = `$${(pay.amount_cents / 100).toFixed(2)}`;
        const pdate = new Date(pay.paid_at ?? Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
        const pref = String(pay.stripe_payment_intent ?? pay.id).slice(-10).toUpperCase();
        let renews = "";
        if (ps.kind === "plan") {
          const { data: sub } = await db.from("company_subscriptions").select("current_period_end, cancel_at_period_end").eq("company_id", pay.company_id).order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (sub?.current_period_end && !sub.cancel_at_period_end) renews = new Date(sub.current_period_end).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
        }
        const prow = (k: string, v: string, bold = false) => `<tr><td style="padding:9px 0;border-bottom:1px solid #EEF1F6;color:#64748B;font-size:14px;">${esc(k)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #EEF1F6;font-size:${bold ? 16 : 14}px;color:#0F172A;${bold ? "font-weight:700;" : ""}">${esc(v)}</td></tr>`;
        const ptable = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;font-family:'Figtree','Segoe UI',Helvetica,Arial,sans-serif;">
          ${prow("Item", ps.kind === "plan" ? `${ps.label} plan · monthly` : `${ps.label} · ${ps.quantity ?? 1} ${blastName} posts`)}${prow("Date", pdate)}${renews ? prow("Next payment", renews) : ""}${prow("Reference", pref)}${prow("Total paid", `${amt} USD`, true)}
        </table>${pay.livemode ? "" : `<p style="margin:14px 0 0;font-size:12px;color:#94A3B8;">Test payment: no real money was charged.</p>`}`;
        if (ps.kind === "pack") {
          return [{ to: [to], subject: `Payment received: ${ps.label}`, html: layout({ site: SITE, preheader: `${ps.quantity ?? 1} ${blastName} posts were added to your account.`, eyebrow: "Payment receipt", title: "Thanks, your posts are ready",
            intro: `${strong(`${ps.quantity ?? 1} ${blastName} job posts`)} were added to your account. Use them any time when you post a job; they never expire.`, extra: ptable, action: button("Post a job", `${SITE}/employer/jobs/new`),
            note: "Keep this email as your receipt. All your payments are also listed under Billing in your employer account." }) }];
        }
        if (ps.kind === "plan" && pay.amount_cents === 0 && !(pay.discount_cents > 0)) {
          const ttable = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;font-family:'Figtree','Segoe UI',Helvetica,Arial,sans-serif;">
          ${prow("Plan", `${ps.label} plan · monthly`)}${prow("Trial started", pdate)}${renews ? prow("First payment", renews) : ""}${prow("Paid today", "$0.00 USD", true)}
        </table>${pay.livemode ? "" : `<p style="margin:14px 0 0;font-size:12px;color:#94A3B8;">Test mode: no real money will be charged.</p>`}`;
          return [{ to: [to], subject: `Your free trial has started: ${ps.label} plan`, html: layout({ site: SITE, preheader: `Your ${ps.label} plan free trial has started.`, eyebrow: "Free trial", title: "Your free trial has started",
            intro: `Your ${strong(`${ps.label} plan`)} is active. Nothing is charged today${renews ? `; the first monthly payment is on ${strong(renews)}` : ""}. Cancel any time before then under Billing and you won't be charged.`, extra: ttable, action: button("Post a job", `${SITE}/employer/jobs/new`),
            note: "You can see and cancel your plan any time under Billing in your employer account." }) }];
        }
        return [{ to: [to], subject: `Payment received: ${ps.label} plan`, html: layout({ site: SITE, preheader: `Your ${ps.label} plan is paid.`, eyebrow: "Payment receipt", title: "Thanks, your plan is active",
          intro: `Your ${strong(`${ps.label} plan`)} is paid${renews ? ` and renews on ${strong(renews)}` : ""}. You can post jobs with your plan right away.`, extra: ptable, action: button("View billing", `${SITE}/employer/billing`),
          note: "Keep this email as your receipt. You can cancel any time under Billing; the plan then stays active until the end of the month you paid for." }) }];
      }
      const date = new Date(pay.paid_at ?? Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
      const ref = String(pay.stripe_payment_intent ?? pay.id).slice(-10).toUpperCase();
      const row = (k: string, v: string, bold = false) => `<tr><td style="padding:9px 0;border-bottom:1px solid #EEF1F6;color:#64748B;font-size:14px;">${esc(k)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #EEF1F6;font-size:${bold ? 16 : 14}px;color:#0F172A;${bold ? "font-weight:700;" : ""}">${esc(v)}</td></tr>`;
      const testNote = pay.livemode ? "" : `<p style="margin:14px 0 0;font-size:12px;color:#94A3B8;">Test payment: no real money was charged.</p>`;
      if (pay.product === "addon_featured_upgrade") {
        const utable = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;font-family:'Figtree','Segoe UI',Helvetica,Arial,sans-serif;">
        ${row("Job", job?.title ?? "Job post")}${row("Item", ps?.label ?? `Upgrade to ${advancedName}`)}${row("Date", date)}${row("Reference", ref)}${row("Total paid", `${amount} USD`, true)}
      </table>${testNote}`;
        return [{ to: [to], subject: `Payment received: ${job?.title ?? "your job"} is now ${advancedName}`, html: layout({ site: SITE, preheader: `Thanks! ${job?.title ?? "Your job"} is now an ${advancedName} post.`, eyebrow: "Payment receipt", title: `Thanks, your job is now ${advancedName}`,
          intro: `${strong(job?.title ?? "Your job")} is now an ${strong(advancedName)} post with featured placement until its end date, so more job seekers see it first. The end date didn't change.`, extra: utable, action: button("View my jobs", `${SITE}/employer/jobs`),
          note: "Keep this email as your receipt. All your payments are also listed under Billing in your employer account." }) }];
      }
      const plan = `${pay.product === "featured" ? advancedName : blastName} job post`;
      const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;font-family:'Figtree','Segoe UI',Helvetica,Arial,sans-serif;">
        ${row("Job", job?.title ?? "Job post")}${row("Plan", `${plan} · 30 days`)}${row("Date", date)}${row("Reference", ref)}${row("Total paid", `${amount} USD`, true)}
      </table>${testNote}`;
      return [{ to: [to], subject: `Payment received: ${amount} for ${job?.title ?? "your job post"}`, html: layout({ site: SITE, preheader: `Thanks! We received ${amount} for your job post.`, eyebrow: "Payment receipt", title: "Thanks, payment received",
        intro: `Your ${strong(plan)} is paid. Our team will review ${strong(job?.title ?? "your job")} and publish it, usually the same day.`, extra: table, action: button("View my jobs", `${SITE}/employer/jobs`),
        note: "Keep this email as your receipt. All your payments are also listed under Billing in your employer account." }) }];
    }
    case "alert_confirm": {
      const { data: a } = await db.from("job_alerts").select("id, email, label, category_slug, subcategory_slug, market_slug, frequency, status, confirm_token, unsubscribe_token").eq("id", item.ref_id).maybeSingle();
      if (!a || a.status !== "pending") return [];
      const { data: lbl } = await db.rpc("job_alert_label_for", { _id: a.id });
      const label = (lbl as string) || "new jobs";
      return [{ to: [{ email: a.email }], subject: "Confirm your job alert", html: layout({ site: SITE, preheader: `Confirm to start getting ${label}.`, eyebrow: "Job alert", title: "Confirm your job alert",
        intro: `Please confirm that you want to get ${strong(label)} by email (${a.frequency === "instant" ? "as soon as they're posted" : "once a day"}).`,
        action: button("Confirm my alert", `${SITE}/alerts/confirm?token=${a.confirm_token}`),
        note: "If you didn&rsquo;t ask for this, just ignore this email and you won&rsquo;t hear from us.", footer: "You&rsquo;re receiving this because someone entered this email address for job alerts on JobsAnytime." }) }];
    }
    case "job_alert": {
      const { data: a } = await db.from("job_alerts").select("id, email, status, unsubscribe_token").eq("id", item.ref_id).maybeSingle();
      if (!a || a.status !== "active") return [];
      const { data: j } = await db.from("jobs").select("id, title, slug, city, state, work_arrangement, salary_min, salary_max, salary_period, hide_salary, status, employer_label, companies(name)").eq("id", item.data?.job_id).maybeSingle();
      if (!j || j.status !== "active") return [];
      const { data: lbl } = await db.rpc("job_alert_label_for", { _id: a.id });
      const unsub = `${SITE}/alerts/unsubscribe?token=${a.unsubscribe_token}`;
      return [{ to: [{ email: a.email }], subject: `New job: ${j.title}${j.city ? ` in ${j.city}` : ""}`, headers: { "List-Unsubscribe": `<${unsub}>` },
        html: layout({ site: SITE, preheader: `${j.title} at ${shownEmployer(j, "a local employer")} was just posted.`, eyebrow: "New job for you", title: "A new job matches your alert",
          intro: `A new job matching ${strong(lbl || "your alert")} was just posted:`, extra: jobCard(j), action: button("View job & apply", `${SITE}/jobs/${j.slug}`),
          note: "Good jobs fill fast: applying early helps.", footer: unsubFooter(unsub) }) }];
    }
    case "job_alert_digest": {
      const { data: a } = await db.from("job_alerts").select("id, email, status, unsubscribe_token, category_slug, market_slug").eq("id", item.ref_id).maybeSingle();
      if (!a || a.status !== "active") return [];
      const ids: string[] = Array.isArray(item.data?.job_ids) ? item.data.job_ids.slice(0, 10) : [];
      if (!ids.length) return [];
      const { data: jobs } = await db.from("jobs").select("id, title, slug, city, state, work_arrangement, salary_min, salary_max, salary_period, hide_salary, status, published_at, employer_label, companies(name)").in("id", ids).eq("status", "active");
      if (!jobs?.length) return [];
      const total = Number(item.data?.total ?? jobs.length);
      const { data: lbl } = await db.rpc("job_alert_label_for", { _id: a.id });
      const unsub = `${SITE}/alerts/unsubscribe?token=${a.unsubscribe_token}`;
      const more = total > jobs.length ? `<p style="margin:16px 0 0;font-family:${FONT};font-size:14px;color:#475569;">And ${total - jobs.length} more on JobsAnytime.</p>` : "";
      const q = new URLSearchParams({ ...(a.category_slug ? { category: a.category_slug } : {}), ...(a.market_slug ? { market: a.market_slug } : {}) }).toString();
      return [{ to: [{ email: a.email }], subject: `${total} new job${total === 1 ? "" : "s"} for you: ${lbl || "your alert"}`, headers: { "List-Unsubscribe": `<${unsub}>` },
        html: layout({ site: SITE, preheader: `${total} new job${total === 1 ? "" : "s"} matching your alert.`, eyebrow: "Your daily jobs", title: `${total} new job${total === 1 ? "" : "s"} for you`,
          intro: `New in the last day for ${strong(lbl || "your alert")}:`, extra: jobs.map(jobCard).join("") + more,
          action: button("See all matching jobs", `${SITE}/jobs${q ? `?${q}` : ""}`), footer: unsubFooter(unsub) }) }];
    }
    case "job_invite": {
      const { data: inv } = await db.from("job_invites").select("id, job_id, candidate_id, message, status").eq("id", item.ref_id).maybeSingle();
      if (!inv || inv.status !== "sent") return [];
      const { data: j } = await db.from("jobs").select("id, title, slug, city, state, work_arrangement, salary_min, salary_max, salary_period, hide_salary, status, employer_label, companies(name)").eq("id", inv.job_id).maybeSingle();
      if (!j || j.status !== "active") return [];
      const to = await profileEmail(inv.candidate_id);
      if (!to) return [];
      const company = j.companies?.name ?? "An employer";
      return [{ to: [to], subject: `${company} invited you to apply: ${j.title}`, html: layout({ site: SITE, preheader: `${company} thinks you could be a great fit.`, eyebrow: "Invitation to apply", title: "You're invited to apply",
        intro: `${strong(company)} saw your profile on JobsAnytime and invited you to apply for ${strong(j.title)}.`,
        extra: (inv.message ? quote(inv.message) : "") + jobCard(j), action: button("View job & apply", `${SITE}/jobs/${j.slug}`),
        note: "Not interested? Just ignore this email, or decline the invite in your account. Employers see your full name and resume only after you apply.",
        footer: "You&rsquo;re receiving this because you let employers find your profile on JobsAnytime. You can turn this off under Privacy in your profile." }) }];
    }
    case "new_message": {
      const { data: c } = await db.from("conversations").select("id, company_id, candidate_id, job_id, blocked_by_candidate, employer_read_at, candidate_read_at, last_message_at, companies(name, owner_id), jobs(title)").eq("id", item.ref_id).maybeSingle();
      if (!c) return [];
      const toSide = String(item.data?.to_side ?? "");
      const jobTitle = c.jobs?.title as string | undefined;
      const about = jobTitle ? ` about ${strong(jobTitle)}` : "";
      if (toSide === "candidate") {
        if (c.candidate_read_at && c.candidate_read_at >= c.last_message_at) return [];
        const to = await profileEmail(c.candidate_id);
        if (!to) return [];
        const company = c.companies?.name ?? "An employer";
        return [{ to: [to], subject: `New message from ${company}${jobTitle ? `: ${jobTitle}` : ""}`, html: layout({ site: SITE, preheader: `${company} sent you a message on JobsAnytime.`, eyebrow: "New message", title: "You have a new message",
          intro: `${strong(company)} sent you a message${about}.`, action: button("Read and reply", `${SITE}/candidate/messages?c=${c.id}`),
          note: "For your safety, keep conversations on JobsAnytime and never share bank details, your Social Security number or passwords. JobsAnytime employers never ask you to pay to get a job." }) }];
      }
      if (toSide === "employer") {
        if (c.blocked_by_candidate) return [];
        if (c.employer_read_at && c.employer_read_at >= c.last_message_at) return [];
        const to = await profileEmail(c.companies?.owner_id ?? null);
        if (!to) return [];
        const { data: visible } = await db.from("applications").select("id, jobs!inner(company_id)").eq("candidate_id", c.candidate_id).eq("jobs.company_id", c.company_id).limit(1);
        const { data: p } = await db.from("profiles").select("full_name").eq("id", c.candidate_id).maybeSingle();
        const full = String(p?.full_name ?? "").trim();
        const parts = full.split(/\s+/).filter(Boolean);
        const masked = !parts.length ? "A job seeker" : parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
        const who = visible?.length && full ? full : masked;
        return [{ to: [to], subject: `New message from ${who}${jobTitle ? `: ${jobTitle}` : ""}`, html: layout({ site: SITE, preheader: `${who} replied on JobsAnytime.`, eyebrow: "New message", title: "You have a new message",
          intro: `${strong(who)} sent you a message${about}.`, action: button("Read and reply", `${SITE}/employer/messages?c=${c.id}`),
          note: "Reply quickly: candidates are most responsive in the first day or two." }) }];
      }
      return [];
    }
    case "credits_low": {
      const { data: co } = await db.from("companies").select("id, name, owner_id").eq("id", item.ref_id).maybeSingle();
      const to = await profileEmail(co?.owner_id ?? null);
      if (!co || !to) return [];
      const bal = `$${(Number(item.data?.balance_cents ?? 0) / 100).toFixed(2)}`;
      const thr = `$${(Number(item.data?.threshold_cents ?? 0) / 100).toFixed(0)}`;
      return [{ to: [to], subject: `Interview credit is low: ${bal} left`, html: layout({ site: SITE, preheader: `Your interview credit dropped below ${thr}.`, eyebrow: "Interview credit", title: "Your interview credit is running low",
        intro: `${strong(co.name)} has ${strong(bal)} of interview credit left. Extra voice and video interviews (after each paid post's included interviews) are paid from this credit.`,
        action: button("Add credit", `${SITE}/employer/billing`),
        note: `When the credit runs out, new candidates can't start the interview (their application is still sent). You get this email when the balance drops below ${esc(thr)}; you can change that on the Billing page.` }) }];
    }
    case "plan_payment_failed": {
      const { data: sub } = await db.from("company_subscriptions").select("id, company_id, plan_key, status, plans(label), companies(name, owner_id)").eq("id", item.ref_id).maybeSingle();
      if (!sub || !["past_due", "unpaid"].includes(sub.status)) return [];
      const to = await profileEmail(sub.companies?.owner_id ?? null);
      if (!to) return [];
      const label = sub.plans?.label ?? "monthly";
      return [{ to: [to], subject: `Action needed: your ${label} plan payment didn't go through`, html: layout({ site: SITE, preheader: "Please update your card to keep posting with your plan.", eyebrow: "Billing", title: "Your plan payment didn't go through",
        intro: `We couldn't charge the card for ${strong(sub.companies?.name ?? "your company")}'s ${strong(`${label} plan`)}. Your posts that are already live stay up.`,
        action: button("Update card", `${SITE}/employer/billing`),
        note: "We'll try the card again over the next few days. Until the payment goes through, new posts can't use the plan." }) }];
    }
    case "free_post_followup": {
      // v37 (Jan 1, Aron): 24 h after a free post goes live — offer to send it to the WhatsApp job network.
      // Rechecked here so nothing goes out for a job that was upgraded, paid or closed after it was queued.
      const { data: job } = await db.from("jobs").select("id, title, slug, status, post_type, paid_at, expires_at, created_by, company_id, companies(name, owner_id)").eq("id", item.ref_id).maybeSingle();
      if (!job || job.post_type !== "free" || job.paid_at || job.status !== "active" || (job.expires_at && new Date(job.expires_at).getTime() <= Date.now())) return [];
      const to = await employerRecipient(job);
      if (!to) return [];
      const { data: prices } = await db.from("price_settings").select("key, cents").in("key", ["offer_free_blast", "offer_free_blast_featured"]);
      const cents = (k: string) => Number(prices?.find((x: { key: string }) => x.key === k)?.cents ?? 0);
      const blast = cents("offer_free_blast"), both = cents("offer_free_blast_featured");
      if (blast < 100 && both < 100) return [];
      const usd = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
      const { count: applicants } = await db.from("applications").select("id", { count: "exact", head: true }).eq("job_id", job.id);
      const n = Number(applicants ?? 0);
      const first = String(to.name ?? "").trim().split(/\s+/)[0];
      const offers = [blast >= 100 ? `<li style="margin:0 0 8px;">${strong(`Blast – ${usd(blast)}`)}: sent to our WhatsApp job network, where job seekers see new jobs every day.</li>` : "",
        both >= 100 ? `<li>${strong(`Blast + Featured – ${usd(both)}`)}: the WhatsApp network, plus your job pinned at the top of the website.</li>` : ""].join("");
      return [{ to: [to], subject: `Get more applicants for ${job.title}`, html: layout({ site: SITE, preheader: "Send your job to the JobsAnytime WhatsApp network.", eyebrow: "Your free post", title: "Want more applicants?",
        intro: `${first ? `Hi ${esc(first)},<br><br>` : ""}Your free post ${strong(job.title)} has been live for a day${n ? ` and has ${strong(`${n} applicant${n === 1 ? "" : "s"}`)} so far` : ""}. Free posts show only on the website.`,
        extra: `<p style="margin:16px 0 0;">Reach many more people by sending it out to job seekers directly:</p><ul style="margin:8px 0 0;padding-left:20px;">${offers}</ul>`,
        action: button("Get my job blasted", `${SITE}/employer/jobs?offer=${job.id}`),
        note: `It's a one-time payment for this job, no subscription. Questions? ${link("Message us on WhatsApp", WHATSAPP_CHAT)}.` }) }];
    }
    case "job_rejected": {
      const job = await jobWithCompany(item.ref_id);
      const to = await employerRecipient(job);
      if (!job || !to) return [];
      return [{ to: [to], subject: `Your job needs changes: ${job.title}`, html: layout({ site: SITE, preheader: "Your job post needs a few changes before it goes live.", eyebrow: "Job review", title: "Your job needs a few changes",
        intro: `We couldn&rsquo;t publish ${strong(job.title)} yet.`, extra: job.rejection_reason ? quote(job.rejection_reason) : "", action: button("Edit and resubmit", `${SITE}/employer/jobs`), note: job.paid_at ? "Your payment is kept: make the changes and submit it again, there is nothing more to pay. Most posts are reviewed the same day." : "Make the changes and submit it again; most posts are reviewed the same day." }) }];
    }
  }
  return [];
}

