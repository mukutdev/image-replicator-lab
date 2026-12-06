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
    { target: '[data-tour="message-reply"]', title: "Keep conversations safe", body: "Never ask for passwords, bank details or a Social Security number in chat. Keep questions about the job." },
  ]),
  tour("employer-screening", "Candidate screening", "/employer/interviews", [
    step("screening-jobs", "Choose a job to screen", "Open a live job to turn on questions or review its results."),
    step("screening-types", "Choose the answer format", "Use written questions or an available voice/video interview. Check the allowance shown for this job."),
    step("screening-questions", "Ask useful questions", "Write short, job-related questions or request AI suggestions. Review the wording before saving."),
    step("screening-results-tab", "Review completed answers", "Open Results to see answers, scorecards and summaries. Listen or read before making your decision."),
    step("screening-results", "Open a scorecard", "See the answers and evidence behind each summary. AI helps you review; you make the hiring decision."),
    step("screening-compare", "Compare fairly", "Select ready interviews to compare the same requirements side by side."),
    { target: 'a[href="/employer/billing"]', title: "Check your interview credit", body: "Billing shows interview credit and available top-ups. Check the job's allowance before inviting more people." },
  ]),
  tour("employer-billing", "Billing and receipts", "/employer/billing", [
    step("billing-plan", "Your plan", "See your current plan or compare available monthly plans. The page shows the latest terms and limits."),
    step("billing-pack", "Your pack posts", "Check how many pack posts remain. Use one when you publish a job."),
    step("billing-credit", "Interview credit", "See your balance and add credit when needed. You can set an email alert for a low balance."),
    step("billing-receipts", "Keep your receipts", "Open a receipt for a completed payment. Unfinished payments stay separate from paid ones."),
    step("billing-cancel", "Manage renewal", "Cancel an active plan here when available. Review the end date in the confirmation first."),
  ]),
  tour("employer-company", "Company profile", "/employer/company", [
    step("company-logo", "Make your company recognizable", "Add your company logo so job seekers can recognize who is hiring."),
    step("company-details", "Tell people about your company", "Check your name, website and description. Clear details help people understand the workplace."),
    step("company-preview", "See the public view", "This preview shows how your company details look to job seekers."),
  ]),
  tour("employer-clients", "Agency clients", "/employer/clients", [
    { title: "Keep your clients organised", body: "Agency accounts can keep the companies they hire for together here. Client details are for your team." },
    step("clients-add", "Add a client", "Add the company you hire for. You can choose that client when posting a job."),
    step("clients-list", "See each client's hiring", "Check their jobs and applicant activity. Open a client action to update their details."),
  ], true),
  tour("employer-referrals", "Referral bonuses", "/employer/referrals", [
    { title: "Thank someone for a successful referral", body: "When you hire a referred person, you pay the bonus here through JobsAnytime. We hold it for 30 days, then pay the referrer; if the hire leaves within 30 days, you get it back." },
    step("referral-list", "Know what is due", "Review who referred each person and the bonus status. Due bonuses appear first."),
    step("referral-paid", "Pay the bonus", "Choose Pay bonus to pay it by card. JobsAnytime pays the referrer after 30 days."),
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
    step("profile-photo", "Add a photo if you like", "A photo is optional. Employers see it only after you apply to their job."),
    step("profile-about", "Headline and details", "Say in a line what you do. Tap Edit to change your name, city or headline."),
    step("profile-summary", "Your summary", "A few sentences about you and the work you enjoy."),
    step("profile-experience", "Experience", "Add the jobs you've had. They help us suggest the right work."),
    step("profile-education", "Education", "Add your studies or training."),
    step("profile-skills", "Skills", "List what you're good at so employers can find you."),
    step("profile-resume", "Your resume", "Upload a resume or build one. Employers get it when you apply."),
    step("profile-privacy", "Contact and privacy", "Choose \"Employers can find me\" and \"Share phone and email\". Tap Edit to change them."),
    step("profile-preferences", "Job preferences", "Pick the fields you want to work in, so suggestions fit you better."),
  ]),
  seeker("seeker-resume", "Resume builder", "/candidate/resume", [
    step("resume-template", "Pick a template", "Choose a look and colour. You can change it any time."),
    step("resume-sections", "Fill in each section", "Jump to any section from this list and fill it in."),
    step("resume-improve", "Improve it with AI", "Ask AI for better wording. You approve or skip each change; nothing changes without you."),
    step("resume-download", "Download or use it", "Download a PDF. Open the arrow to choose \"Use as my resume when I apply\"."),
  ]),
  seeker("seeker-applications", "Your applications", "/candidate/applications", [
    step("application-status", "What the status means", "Applied means it was sent, and the date line shows when the employer viewed it. Shortlisted means they picked you for a closer look. Interview, Hired and Not a fit show their decision."),
    step("application-timeline", "Follow the timeline", "Each step lights up as your application moves, with the date it happened."),
    step("application-withdraw", "Changed your mind?", "Open this menu to withdraw an application that hasn't been decided yet."),
  ]),
  seeker("seeker-saved", "Saved jobs", "/candidate/saved", [
    step("saved-list", "Your saved jobs", "Jobs you saved with the heart are kept here. Open one to apply; closed jobs are marked."),
    step("save-job", "Remove a job", "Tap the heart again to remove a job you no longer want."),
  ]),
  seeker("seeker-invites", "Invites", "/candidate/invites", [
    step("invite-list", "Invites from employers", "Employers who think you may fit can invite you. Open one to read the job; apply only if it suits you."),
    step("save-job", "Save for later", "Not sure yet? Save the job and decide later."),
  ]),
  seeker("seeker-alerts", "Job alerts", "/candidate/alerts", [
    step("alert-create", "Create an alert", "Pick a category and area, and we'll email you new jobs."),
    step("alert-frequency", "Instant or daily", "Choose to hear right away or in one daily email."),
    step("alert-actions", "Stop any time", "Turn off or delete an alert here, or use the unsubscribe link in any alert email."),
  ]),
  seeker("seeker-referrals", "Referrals", "/referrals", [
    step("seeker-referral-totals", "Your bonuses", "See what you've earned, what's paid and what's still due. JobsAnytime pays you 30 days after the hire."),
    step("seeker-referral-list", "People you referred", "Each referral shows the job, the person and where it stands."),
    step("seeker-referral-links", "Your links", "Your referral links for jobs with a bonus. Share one to refer someone."),
  ]),
  seeker("seeker-messages", "Messages", "/candidate/messages", [
    step("message-list", "Your conversations", "Choose a conversation to read it. Unread messages are marked."),
    step("message-reply", "Reply here — and stay safe", "Never send bank details, passwords or your Social Security number in chat."),
  ]),
  seeker("seeker-interview", "Your interview", "/candidate", [
    step("interview-intro", "How this interview works", "A few short questions by voice, video or writing. You get one retake per question."),
    step("interview-consent", "Agree to start", "Tick the box so your answers can be shared with this employer."),
    step("interview-question", "Answer each question", "Read the question, then answer. When you finish, the employer reviews it and makes the decision."),
  ], "/candidate/interview/"),
  seeker("seeker-settings", "Settings", "/candidate/settings", [
    step("settings-name", "Your name", "This is the name employers see when you apply."),
    step("settings-signin", "Sign-in", "You sign in with a code sent to your email. You can also add a password."),
    step("settings-email", "Emails you get", "Turn the weekly jobs email on or off."),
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
    step("admin-queue", "Approval queue", "New posts wait here until an admin checks them. Click a row to see the details."),
    step("admin-approve", "Approve", "Approve to publish the job right away."),
    step("admin-reject", "Reject with a reason", "Choose a reason. The employer sees it so they can fix the post."),
    step("admin-job-post", "Featured and paid posts", "This shows whether a post is Featured, paid or free."),
    step("admin-job-filters", "All jobs", "Search and filter every job by status or type, including imported ones."),
  ]),
  admin("admin-seekers", "Job seekers", "/admin/candidates", [
    step("admin-user-search", "Search", "Find someone by name or email."),
    step("admin-user-status", "Status filter", "Show active, suspended or removed accounts."),
    step("admin-user-list", "Open details", "Click a person to open their profile and resume."),
    step("admin-view-resume", "View resume", "Opens their resume with a short-lived link."),
    step("admin-user-actions", "Block or remove", "Suspend or remove an account only when needed. Read the confirmation first."),
  ]),
  admin("admin-employers", "Employers", "/admin/employers", [
    step("admin-user-list", "The employer list", "Every company and agency. Click one to open its details."),
    { target: 'a[href="/admin/agency-verification"]', title: "Verify agencies", body: "Agency plans need approval. Review requests on Agency verification." },
    step("admin-employer-offer", "Interview credit and pack posts", "Open an employer to add interview credit or free pack posts to their account."),
    step("admin-user-actions", "Suspend or remove", "Use this menu only when needed. Read the confirmation first."),
  ]),
  admin("admin-agency", "Agency verification", "/admin/agency-verification", [
    step("admin-agency-tabs", "Requests by status", "See requested, verified and rejected agencies."),
    step("admin-agency-decide", "Approve or reject", "Check the request, then approve or reject with a short note."),
  ]),
  admin("admin-applications", "Applications", "/admin/applications", [
    step("admin-app-status", "Filter by status", "Narrow the list to one status."),
    step("admin-view-resume", "View resume", "Open the person's resume with a short-lived link."),
    step("admin-app-job", "Open the job", "Open the job they applied to."),
  ]),
  admin("admin-payments", "Payments", "/admin/payments", [
    step("admin-pay-summary", "Totals", "Money paid, number of payments and promo discounts for the period."),
    step("admin-pay-filters", "Find a payment", "Search and filter by status, type and period."),
    step("admin-pay-stripe", "Refunds in Stripe", "Open the payment in Stripe to make a refund."),
  ]),
  admin("admin-subscriptions", "Subscriptions", "/admin/subscriptions", [
    step("admin-subs-list", "Monthly plans", "Every employer plan, with price and posts used."),
    step("admin-subs-status", "Plan states", "Shows whether a plan is on trial, active, ending or ended."),
  ]),
  admin("admin-pricing", "Pricing and packages", "/admin/pricing", [
    step("admin-price-group", "Prices", "Live prices for each package. Changes show on the posting step and plans page."),
    step("admin-plan-limits", "Plan limits", "Set posts, trial days and who can buy each plan."),
    step("admin-price-history", "Recent changes", "Every price change, with who made it."),
  ]),
  admin("admin-categories", "Categories", "/admin/categories", [
    step("admin-cat-add", "Add a category", "Create a new category for jobs."),
    step("admin-cat-tools", "Search and hidden", "Find a category, or show hidden ones."),
    step("admin-cat-popular", "Popular", "Star a category to show it as popular."),
    step("admin-cat-edit", "Rename, hide and keywords", "Edit to rename or hide it, and add keywords that power search suggestions."),
  ]),
  admin("admin-markets", "Locations and markets", "/admin/markets", [
    step("admin-market-list", "Markets", "The communities jobs reach, with live job counts. This list is read-only."),
  ]),
  admin("admin-ai-content", "AI content review", "/admin/ai-content", [
    step("admin-ai-tabs", "Review by type", "Choose a type to see text AI helped write."),
    step("admin-ai-period", "AI usage", "See how much AI was used over a period."),
  ]),
  admin("admin-seo", "SEO pages", "/admin/seo", [
    step("admin-seo-main", "Main pages", "Titles and descriptions search engines show. Keep them short and accurate."),
    step("admin-seo-categories", "Category pages", "Choose a category or subcategory page to edit."),
    step("admin-seo-locations", "Location pages", "Choose a location page to edit."),
  ]),
  admin("admin-reports", "Reports and moderation", "/admin/reports", [
    { target: 'a[href="/admin/messages"]', title: "Flagged messages", body: "Report moderation isn't open yet. Messages flagged for safety are reviewed on Flagged messages." },
  ]),
  admin("admin-alerts", "Job alerts", "/admin/alerts", [
    step("admin-alert-totals", "Alert totals", "How many alerts are active, waiting, unsubscribed and sent."),
    step("admin-alert-top", "Top categories", "The categories people most want alerts for."),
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