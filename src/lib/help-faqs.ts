/** Help page questions by audience. */
export const faqs = [
  { role: "Job seekers", items: [
    ["How do job matches work?", "Strong, Good and Potential matches are based on work history, skills, location and your chosen job fields. Upload your resume and keep your profile up to date."],
    ["Who can see my profile and contact details?", "Let employers find me allows employers to find your first name and last initial, headline, city, skills and work history. Your full name and resume are shared when you apply. Share my phone and email controls whether employers you apply to can see those contact details."],
    ["How do I follow an application?", "Open Applications to see Applied, Reviewed, Interview, Hired or Not a fit. Employers update these statuses; opening an application does not change its status."],
  ] },
  { role: "Employers", items: [
    ["How do I post a job and when will it appear?", "Complete your company profile, then choose Post new job. Submitted jobs are reviewed by our team, usually within a few hours. We email you when your post is live. The posting step shows your free-post eligibility and next available date. Free posts must show salary."],
    ["Where are payments and receipts?", "Paid posts use secure checkout. Follow the payment confirmation back to your account; your recorded receipts are available in Billing. If a paid post needs changes, edit and resubmit it without paying again."],
    ["Where do I find suggested candidates?", "Open Suggested candidates or select a live job in Applicants and choose the Suggested candidates tab. Find candidates searches job seekers who chose to be found. Free accounts can contact up to 10 new job seekers a month. Existing contacts and applicants remain available; paid posts and monthly plans allow more new contacts."],
  ] },
  { role: "Admins", adminOnly: true, items: [
    ["Where do I review jobs and applications?", "Use Jobs for the review queue and Applications for application activity. Pricing, Markets and Categories are grouped under Settings."],
    ["Where do I review messaging safety?", "Messages lists flagged messages. Audit log shows recorded account activity. Unavailable reports are not shown in the menu."],
  ] },
  { role: "Messaging safety", items: [
    ["How do I stay safe in messages?", "Keep conversations on JobsAnytime. Do not send payment details, passwords or sensitive personal information. You can block a conversation; messages flagged by safety checks can be reviewed by an admin. Contact support if something feels wrong."],
  ] },
] as const;

/** Admin questions only for signed-in admins; everyone else sees job seeker, employer and safety help. */
export function visibleFaqs(roles: readonly string[] = []) {
  return faqs.filter((g) => !("adminOnly" in g && g.adminOnly) || roles.includes("admin"));
}
