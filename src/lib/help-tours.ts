import type { NavTo } from "@/components/layout/nav-types";

export type TourRole = "employer" | "candidate" | "admin";
export type TourStep = { target?: string; title: string; body: string; placement?: "top" | "bottom" | "left" | "right" };
export type HelpTour = { id: string; version: number; role: TourRole; name: string; to: NavTo; steps: TourStep[]; agencyOnly?: boolean;
  /** Path prefix for pages with a parameter (a job page); such guides are listed only while their page is open. */
  prefix?: string };
export const TOUR_START_DELAY = 600;
export const TOUR_PADDING = 8;
export const tourSeenKey = (userId: string, tour: Pick<HelpTour, "id" | "version">) => `ja-tour:${userId}:${tour.id}:v${tour.version}`;
const step = (target: string, title: string, body: string): TourStep => ({ target: `[data-tour="${target}"]`, title, body });
const end: TourStep = { title: "You're ready", body: "Take your time. Open the help guide whenever you want another look." };
const tour = (id: string, name: string, to: NavTo, steps: TourStep[], agencyOnly = false, role: TourRole = "employer"): HelpTour => ({ id, name, to, version: 1, role, steps: [...steps, end], agencyOnly });
const seeker = (id: string, name: string, to: NavTo, steps: TourStep[], prefix?: string): HelpTour => ({ ...tour(id, name, to, steps, false, "candidate"), ...(prefix ? { prefix } : {}) });
const admin = (id: string, name: string, to: NavTo, steps: TourStep[]): HelpTour => tour(id, name, to, steps, false, "admin");
const header = (title: string, body: string) => step("page-header", title, body);
const replay = step("help-guide", "Help is always here", "Tap the question mark any time to replay this tour or open another guide.");

export const EMPLOYER_TOURS: HelpTour[] = [
  tour("employer-dashboard", "Your dashboard", "/employer", [
    { title: "Welcome to JobsAnytime", body: "Post jobs for your community, review applicants and keep your hiring conversations in one place." },
    step("post-job", "Start with a job", "Post a new role here. Write it yourself or ask AI to help with a first draft."),
    step("dashboard-stats", "Your hiring at a glance", "See your live jobs, new applicants and interviews. The applicant card also shows this week's activity when available."),
    step("dashboard-attention", "Know what needs an answer", "New applicants, waiting replies and job updates appear here. Open an item to take care of it."),
    step("dashboard-matches", "Find people who may fit", "Open Matches to see suggestions for your live jobs. Review their experience before reaching out."),
    step("dashboard-plan", "Your plan and credits", "Check your plan, remaining pack posts and interview credit. Billing has the full details."),
    step("help-guide", "Help is always here", "Use this question mark to replay a tour or find another guide."),
  ]),
  tour("employer-post", "Post a job", "/employer/jobs/new", [
    step("post-ai", "Describe the job", "Tell us what the person will do, where and what it pays. AI can turn your notes into a job post you can edit."),
    step("post-manual", "Already have a job post?", "Choose this to fill in the details yourself. Your existing wording stays yours."),
    step("post-category", "Choose the right category", "Check the category AI suggested, or choose your own. A subcategory helps the right people find your job."),
    step("post-location", "Where is the job?", "Enter the job's address. Check the community it will reach."),
    step("post-salary", "Add the pay", "Choose the pay period and enter the salary. Free and trial posts show pay; eligible paid posts can hide it at the final step."),
    step("post-applications", "Set your application preferences", "Choose whether applicants need a resume. You can also add an address for application emails."),
    step("post-packages", "Choose how to post", "Compare the available free and paid options, pack posts and monthly plans. Each option shows what it includes."),
    step("post-summary", "Check before you submit", "Review your job and total. Follow the button to submit for review or continue to secure payment."),
  ]),
  tour("employer-jobs", "Manage your jobs", "/employer/jobs", [
    step("jobs-status", "Find jobs by status", "In review means we're checking the post. Live jobs take applications; paused and closed jobs do not."),
    step("jobs-list", "Your job posts", "Each job shows its status and applicant activity. Open a job to review the people who applied."),
    step("jobs-actions", "Make changes when needed", "Use this menu to edit, pause or close a job when those actions are available."),
    step("jobs-applicants", "See who applied", "Check the applicant count and open View applicants to review them."),
    step("jobs-suggested", "Find suggested candidates", "Open this link to see people who may fit this job, even if they haven't applied yet."),
    step("jobs-upgrade", "Give a job more reach", "An eligible job can be upgraded here. Review the current package and payment details before continuing."),
  ]),
  tour("employer-applicants", "Review applicants", "/employer/applicants", [
    step("applicant-job-filter", "Focus on one job", "Choose a job here, or keep all your applicants together."),
    step("applicant-stages", "Keep track of each person", "Move from New to Shortlisted, Interview and Hired. Not a fit lets you give someone a clear answer."),
    step("applicant-open", "Meet an applicant", "Open their name to review their profile, resume, answers and activity."),
    step("applicant-not-fit", "Give a kind answer", "Choose Not a fit when you won't move forward. Add a job-related reason so the person knows where they stand."),
    step("applicant-back", "Correct a stage", "Use the actions menu to move someone back or undo a hire when available. Check the confirmation before saving."),
    step("applicant-message", "Start a conversation", "Message an applicant here to ask a question or arrange the next step."),
    step("candidate-tier", "Understand a match", "Strong, Good and Potential describe how their experience fits. Read the reasons and make your own decision."),
  ]),
  tour("employer-find", "Find candidates", "/employer/candidates", [
    step("candidate-search", "Say who you're looking for", "Search in plain words, such as bookkeeper who knows QuickBooks. Add filters if you want a narrower list."),
    step("candidate-reasons", "Look beyond a title", "Read why a person may fit. Check their skills and work history before reaching out."),
    step("candidate-preview", "A private first look", "People who haven't applied appear with a first name and last initial. Photos and other details stay private until permitted."),
    step("candidate-invite", "Invite them to apply", "Choose a live job and send an invitation. Available contact actions follow your account's allowance."),
    step("candidate-message", "Ask a question", "Use Message when it's available to start a conversation on JobsAnytime."),
  ]),
  tour("employer-suggested", "Suggested candidates", "/employer/matches", [
    step("matches-jobs", "Start with a live job", "Choose a job to see its suggested candidates. Jobs without matches may need more time or clearer details."),
    step("matches-open", "See your matches", "Open this to review people who may fit the job."),
    step("candidate-tier", "Understand a match", "Strong, Good and Potential are a starting point. Read why the person's experience may fit."),
    step("candidate-reasons", "Check the reasons", "Review the person's real skills and work history. A suggestion is not a hiring decision."),
    step("candidate-preview", "Keep a private first look", "Names stay first name and last initial until the person applies. Private details remain protected."),
    step("candidate-invite", "Invite someone to apply", "Send an invitation for your live job when available. They decide whether to apply."),
    step("candidate-message", "Continue the conversation", "Message a person when the action is available. Keep your questions focused on the job."),
  ]),
  tour("employer-messages", "Messages", "/employer/messages", [
    step("message-list", "Your hiring conversations", "Choose a conversation to read it. Unread messages are marked so you can find them quickly."),
    step("message-reply", "Send a reply", "Write your question or next step here. Keep the conversation clear and kind."),
    { title: "Keep conversations safe", body: "Never ask for passwords, bank details or a Social Security number in chat. Keep questions about the job." },
  ]),
  tour("employer-screening", "Candidate screening", "/employer/interviews", [
    step("screening-jobs", "Choose a job to screen", "Open a live job to turn on questions or review its results."),
    step("screening-types", "Choose the answer format", "Use written questions or an available voice/video interview. Check the allowance shown for this job."),
    step("screening-questions", "Ask useful questions", "Write short, job-related questions or request AI suggestions. Review the wording before saving."),
    step("screening-results-tab", "Review completed answers", "Open Results to see answers, scorecards and summaries. Listen or read before making your decision."),
    step("screening-results", "Open a scorecard", "See the answers and evidence behind each summary. AI helps you review; you make the hiring decision."),
    step("screening-compare", "Compare fairly", "Select ready interviews to compare the same requirements side by side."),
    { title: "Check your interview credit", body: "Billing shows interview credit and available top-ups. Check the job's allowance before inviting more people." },
  ]),
  tour("employer-billing", "Billing and receipts", "/employer/billing", [
    step("billing-plan", "Your plan", "See your current plan or compare available monthly plans. The page shows the latest terms and limits."),
    step("billing-pack", "Your pack posts", "Check how many pack posts remain. Use one when you publish a job."),
    step("billing-credit", "Interview credit", "See your balance and add credit when needed. You can set an email alert for a low balance."),
    step("billing-receipts", "Keep your receipts", "Open a receipt for a completed payment. Unfinished payments stay separate from paid ones."),
    step("billing-cancel", "Manage renewal", "Cancel an active plan here when available. Review the end date in the confirmation first."),
  ]),
  tour("employer-company", "Company profile", "/employer/company", [
    step("company-logo", "Make your company recognisable", "Add your company logo so job seekers can recognise who is hiring."),
    step("company-details", "Tell people about your company", "Check your name, website and description. Clear details help people understand the workplace."),
    step("company-preview", "See the public view", "This preview shows how your company details look to job seekers."),
  ]),
  tour("employer-clients", "Agency clients", "/employer/clients", [
    { title: "Keep your clients organised", body: "Agency accounts can keep the companies they hire for together here. Client details are for your team." },
    step("clients-add", "Add a client", "Add the company you hire for. You can choose that client when posting a job."),
    step("clients-list", "See each client's hiring", "Check their jobs and applicant activity. Open a client action to update their details."),
  ], true),
  tour("employer-referrals", "Referral bonuses", "/employer/referrals", [
    { title: "Thank someone for a successful referral", body: "Referral bonuses are paid by you directly to the referrer when the person is hired. JobsAnytime does not pay the bonus." },
    step("referral-list", "Know what is due", "Review who referred each person and the bonus status. Due bonuses appear first."),
    step("referral-paid", "Record your payment", "Pay the referrer directly, then choose Mark paid. Confirm the date so they can see the update."),
  ]),
  tour("employer-ats", "Connect your hiring software", "/employer/settings", [
    step("ats-section", "Keep your hiring tools together", "Connect Crelate or Recruiterflow to send applicants and available resumes to your hiring software."),
    step("ats-key", "Connect securely", "Choose your service and enter its API key. Your sign-in password is not needed here."),
    step("ats-connect", "Check the connection", "Connect your service or check an existing connection. Read any message before trying again."),
  ]),
];

export const SEEKER_TOURS: HelpTour[] = [
  seeker("seeker-dashboard", "Your dashboard", "/candidate", [
    { title: "Welcome to JobsAnytime", body: "This is your home for finding work in your community. Here's a quick look around." },
    step("seeker-recommended", "Jobs picked for you", "Strong, Good and Potential show how well a job fits your profile. Each card says why it was suggested."),
    step("seeker-strength", "Profile strength", "A fuller profile helps you get better matches. Follow the next tip to improve it."),
    step("seeker-applications", "Your applications", "See the jobs you applied to and where each one stands."),
    step("seeker-alerts", "Job alerts", "Get new jobs by email. Set up or change your alerts here."),
    replay,
  ]),
  seeker("seeker-jobs", "Find jobs", "/jobs", [
    step("jobs-search", "Search for a job", "Type a job title or keyword. Suggestions appear as you type, so you can pick one quickly."),
    step("jobs-location", "Choose a location", "Pick a community or area, or keep all locations."),
    step("jobs-filters", "Narrow your list", "Filter by category, job type, remote or hybrid, when it was posted and experience level."),
    step("jobs-results", "Look at a job", "Open a card to read the full job. Tap the heart to save it; Featured jobs are marked."),
    step("jobs-alert", "Get these jobs by email", "Save this search as an email alert so new matching jobs come to you."),
  ]),
  seeker("seeker-job-page", "This job page", "/jobs", [
    step("job-details", "Read the details", "Check the job, location, type and pay before you apply."),
    step("job-apply", "Apply in one tap", "Your saved profile and resume are used. You can add a short note to the employer before sending."),
    step("job-save", "Save it for later", "Not ready yet? Save the job and find it under Saved jobs."),
    step("job-share", "Share or refer", "Send this job to a friend. When the employer offers a referral bonus, you can also get your own referral link."),
  ], "/jobs/"),
  seeker("seeker-profile", "Your profile", "/candidate/profile", [
    header("Your profile", "Employers see this when you apply. Keep it short, clear and up to date."),
    { title: "Add a photo if you like", body: "A photo is optional. Employers see it only after you apply to their job." },
    { title: "Headline and summary", body: "Say in a line or two what you do and what you're looking for." },
    { title: "Experience, education and skills", body: "Add your work history, studies and skills. They help us suggest the right jobs." },
    { title: "Your resume", body: "Upload a resume or build one. Employers get it when you apply." },
    { title: "Contact and privacy", body: "Choose whether employers can find you and whether your phone and email are shared." },
    { title: "Job preferences", body: "Pick the fields and types of work you want, so suggestions fit you better." },
  ]),
  seeker("seeker-resume", "Resume builder", "/candidate/resume", [
    header("Build your resume", "Make a clean resume here, step by step."),
    { title: "Pick a template", body: "Choose a look and colour. You can change it any time." },
    { title: "Fill in each section", body: "Add your details, experience, education and skills. Jump between sections from the side." },
    { title: "Improve it with AI", body: "Ask AI for better wording. You approve or skip each change, nothing is changed without you." },
    { title: "Download or use it", body: "Download a PDF, or choose Use as my resume so it's sent when you apply." },
  ]),
  seeker("seeker-applications", "Your applications", "/candidate/applications", [
    header("Your applications", "Every job you applied to is listed here."),
    { title: "What the status means", body: "Applied means it was sent. Reviewed means the employer looked. Interview, Hired and Not a fit show their decision." },
    { title: "Follow the timeline", body: "Open an application to see each step and when it happened." },
    { title: "Changed your mind?", body: "You can withdraw an application when that option is shown." },
  ]),
  seeker("seeker-saved", "Saved jobs", "/candidate/saved", [
    header("Saved jobs", "Jobs you saved with the heart are kept here."),
    { title: "Apply when ready", body: "Open a saved job to apply. Closed jobs are marked so you don't miss a change." },
    { title: "Clean up your list", body: "Tap the heart again to remove a job you no longer want." },
  ]),
  seeker("seeker-invites", "Invites", "/candidate/invites", [
    header("Invites from employers", "Employers who think you may fit can invite you to apply."),
    { title: "It's your choice", body: "Open an invite to read the job. Apply only if it suits you." },
    { title: "Keep an eye out", body: "New invites also show on your dashboard and in your notifications." },
  ]),
  seeker("seeker-alerts", "Job alerts", "/candidate/alerts", [
    header("Job alerts", "Get new jobs by email without searching every day."),
    { title: "Instant or daily", body: "Choose to hear about new jobs right away or in one daily email." },
    { title: "Stop any time", body: "Turn off or delete an alert here, or use the unsubscribe link in any alert email." },
  ]),
  seeker("seeker-referrals", "Referrals", "/referrals", [
    header("Your referrals", "See the people you referred and how each referral is going."),
    { title: "How bonuses work", body: "Some employers pay a bonus if the person you refer is hired. The employer pays it directly." },
    { title: "Refer from a job", body: "Open a job with a referral bonus and get your own link to share." },
  ]),
  seeker("seeker-messages", "Messages", "/candidate/messages", [
    header("Messages", "Talk with employers about their jobs here."),
    { title: "Reply in one place", body: "Choose a conversation to read and reply. Unread messages are marked." },
    { title: "Stay safe", body: "Never send bank details, passwords or your Social Security number in chat. Report anything that feels wrong." },
  ]),
  seeker("seeker-interview", "Your interview", "/candidate", [
    { title: "How this interview works", body: "The employer asks a few short questions. Answer by voice, video or writing, as shown." },
    { title: "Take your time", body: "Read each question first. You get one retake per question if you want to try again." },
    { title: "Send when done", body: "When you finish, your answers go to the employer. They make the decision." },
  ], "/candidate/interview/"),
  seeker("seeker-settings", "Settings", "/candidate/settings", [
    header("Settings", "Manage your account here."),
    { title: "Sign-in and password", body: "You sign in with a code sent to your email. You can also add a password." },
    { title: "Emails you get", body: "Turn the weekly jobs email on or off." },
  ]),
];

export const ADMIN_TOURS: HelpTour[] = [
  admin("admin-overview", "Overview", "/admin", [
    step("admin-stats", "Key numbers", "Jobs waiting, live jobs, new sign-ups and applications. Click a number to open its list."),
    step("admin-attention", "Needs attention", "Items that need an admin decision. Open each one to take care of it."),
    step("workspace-nav", "Quick links", "Every admin page is in this menu, grouped by area."),
    replay,
  ]),
  admin("admin-jobs", "Jobs", "/admin/jobs", [
    header("Jobs", "Review new posts before they go live."),
    { title: "Approval queue", body: "Jobs waiting for approval are listed first. Open one to check it." },
    { title: "Approve or reject", body: "Approve to publish. When you reject, choose a reason; the employer sees it so they can fix the post." },
    { title: "Featured and imported jobs", body: "See which jobs are Featured, and review jobs imported from WhatsApp the same way." },
  ]),
  admin("admin-seekers", "Job seekers", "/admin/candidates", [
    header("Job seekers", "Everyone who looks for work on JobsAnytime."),
    { title: "Search and filter", body: "Search by name or email and filter by status." },
    { title: "Open details", body: "See a person's profile and open their resume with a short-lived link." },
    { title: "Block or remove", body: "Block or remove an account only when needed. Read the confirmation first." },
  ]),
  admin("admin-employers", "Employers", "/admin/employers", [
    header("Employers", "Companies and agencies that hire on JobsAnytime."),
    { title: "The employer list", body: "Open a company to see its jobs, plan and activity." },
    { title: "Verify agencies", body: "Agency plans need approval. Review requests on the Agency verification page." },
    { title: "Free posts and credit", body: "Grant free posts or credit from the employer's details when available." },
  ]),
  admin("admin-agency", "Agency verification", "/admin/agency-verification", [
    header("Agency verification", "Agencies ask to be verified before using agency plans."),
    { title: "Approve or reject", body: "Check the request, then approve or reject with a short note." },
  ]),
  admin("admin-applications", "Applications", "/admin/applications", [
    header("Applications", "Every application sent on JobsAnytime."),
    { title: "Filter by status", body: "Narrow the list to one status." },
    { title: "View resume and job", body: "Open the person's resume with View resume, or open the job they applied to." },
  ]),
  admin("admin-payments", "Payments", "/admin/payments", [
    header("Payments", "Every completed and unfinished payment."),
    { title: "Refunds", body: "Refunds are made in Stripe. This page shows what was paid." },
  ]),
  admin("admin-subscriptions", "Subscriptions", "/admin/subscriptions", [
    header("Subscriptions", "Monthly plans employers have."),
    { title: "Plan states", body: "See which plans are on trial, active, ending or cancelled." },
  ]),
  admin("admin-pricing", "Pricing and packages", "/admin/pricing", [
    header("Pricing and packages", "Set the names, prices and what each package includes."),
    { title: "Changes show everywhere", body: "What you save here is shown on the posting step and plans page. Check it before saving." },
  ]),
  admin("admin-categories", "Categories", "/admin/categories", [
    header("Categories", "The job categories people browse and search."),
    { title: "Add, rename or hide", body: "Add a category, rename it or hide one you no longer use." },
    { title: "Popular and keywords", body: "Mark popular categories, and add keywords that power the search suggestions." },
  ]),
  admin("admin-markets", "Locations and markets", "/admin/markets", [
    header("Locations and markets", "The communities jobs reach."),
    { title: "Read-only for now", body: "This list shows the markets in use. Employers only see the community their job reaches." },
  ]),
  admin("admin-ai-content", "AI content review", "/admin/ai-content", [
    header("AI content review", "Check text that AI helped write."),
    { title: "Review and decide", body: "Filter by type and open an item to review it." },
  ]),
  admin("admin-seo", "SEO pages", "/admin/seo", [
    header("SEO pages", "Titles and descriptions search engines show for each page."),
    { title: "Edit with care", body: "Choose a page, update its text and save. Keep it short and accurate." },
  ]),
  admin("admin-reports", "Reports and moderation", "/admin/reports", [
    header("Reports and moderation", "Reports from users about jobs, people or messages."),
    { title: "Flagged messages", body: "Messages flagged for safety are reviewed on the Flagged messages page." },
  ]),
  admin("admin-alerts", "Job alerts", "/admin/alerts", [
    header("Job alerts", "Email alerts people set up for new jobs."),
    { title: "Search alerts", body: "Find alerts by email to help someone who asks about theirs." },
  ]),
];

const ALL_TOURS = [...EMPLOYER_TOURS, ...SEEKER_TOURS, ...ADMIN_TOURS];
/** Guides for the menu: prefix-only guides (a job page) appear only while that page is open. */
export const listedGuides = (guides: HelpTour[], current?: HelpTour) => guides.filter(t => !t.prefix || t.id === current?.id);
/** Signed-in job seekers also get tours on public job and referral pages. */
export function tourRoleFor(path: string, roles: readonly string[]): TourRole | null {
  if (path.startsWith("/employer")) return "employer";
  if (path.startsWith("/candidate")) return "candidate";
  if (path.startsWith("/admin")) return "admin";
  const seekerOnly = roles.includes("candidate") && !roles.includes("employer") && !roles.includes("admin");
  return seekerOnly && (path === "/jobs" || path.startsWith("/jobs/") || path === "/referrals") ? "candidate" : null;
}

export function toursForRole(role: TourRole | null, isAgency: boolean) {
  return ALL_TOURS.filter(t => t.role === role && (!t.agencyOnly || isAgency));
}
export function tourForPage(tours: HelpTour[], pathname: string, suggested = false) {
  const path = pathname.replace(/\/$/, "");
  if (path.startsWith("/employer/prescreening/")) return tours.find(t => t.id === "employer-screening");
  if (path === "/employer/applicants" && suggested) return tours.find(t => t.id === "employer-suggested");
  return tours.find(t => t.prefix ? path.startsWith(t.prefix) && path.length > t.prefix.length : t.to === path && !tours.some(o => o.prefix && path.startsWith(o.prefix)));
}

export function availableSteps(steps: TourStep[], visible: (selector: string) => boolean) {
  return steps.filter(s => !s.target || visible(s.target));
}
export type TourRect = { top: number; left: number; width: number; height: number };
export function tourCardPosition(target: TourRect | null, viewport: { width: number; height: number }, cardHeight: number, placement: TourStep["placement"] = "bottom") {
  const width = Math.min(340, viewport.width - 32);
  if (viewport.width < 640) return { top: Math.max(0, viewport.height - cardHeight), left: 0, width: viewport.width };
  const clamp = (n: number, max: number) => Math.max(16, Math.min(n, Math.max(16, max)));
  if (!target) return { top: clamp((viewport.height - cardHeight) / 2, viewport.height - cardHeight - 16), left: (viewport.width - width) / 2, width };
  let top = target.top + target.height + 16;
  let left = target.left + (target.width - width) / 2;
  if (placement === "top" || top + cardHeight > viewport.height - 16) top = target.top - cardHeight - 16;
  if (placement === "left") { left = target.left - width - 16; top = target.top; }
  if (placement === "right") { left = target.left + target.width + 16; top = target.top; }
  return { top: clamp(top, viewport.height - cardHeight - 16), left: clamp(left, viewport.width - width - 16), width };
}

export function createTourMemory(storage: Pick<Storage, "getItem" | "setItem"> | null) {
  const seen = new Set<string>();
  return {
    has(key: string) { try { return seen.has(key) || storage?.getItem(key) === "1"; } catch { return seen.has(key); } },
    mark(key: string) { seen.add(key); try { storage?.setItem(key, "1"); } catch { /* In-memory fallback keeps the current visit quiet. */ } },
  };
}