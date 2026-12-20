## 2026-12-20 — Intro video announcement
- Public pages have a slim video bar with a seven-day dismissal and accessible video dialog.
- Video and poster reference owner-supplied files; missing video shows Video coming soon.
- Cleared existing strict type errors without changing tracking or search behavior.
- Notify reference copy matches the requested applicant Reply-To edits; no deployment.

## 2026-12-17 — E80
- WhatsApp group posts: wrong session name fixed (posts failed since launch); every Auto Post run is now checked and a failed send emails the admins (E80).

## 2026-12-17 — E79
- WhatsApp import safety net: n8n records every message (Record Message node) and sends the full text with each job; job-ingest v14 keeps every failed save; ingest-audit (every 10 min) compares jobs in each message with jobs saved and emails the admins about anything missing (E79).

## 2026-12-17 — E77
- New favicon; WhatsApp import: short jobs always saved (v13), n8n keeps the shared heading/apply text in each job, beginner = Entry level; Clevel Staffing Secretary (Woodcliff Lake) recovered, Bookkeeper/Shipping set to Entry level (E77).

## 2026-12-16 — E76
- job-ingest v12: short job texts are kept (title + place + job type) instead of rejected; AI sets experience level (beginner/no experience = Entry level); job_ingest_apply saves it (E76).

## 2026-12-16 — E75
- Homepage title "JobsAnytime — Jewish Jobs in NY & NJ | Post a free job" + new description; clear titles on every public page; footer links Free AI Resume Builder (E75).

## 2026-12-16 — E74
- PostHog error list no longer records noise that is not a site bug: Microsoft/Outlook link scanner (Object Not Found Matching Id), ResizeObserver loop warning, empty cross-site Script error (E74).

## 2026-12-16 — E73
- Suffolk Health logo added to the employer logo strip (E73).

## 2026-12-16 — E72
- Amerigroup Health logo added to the employer logo strip (E72).

## 2026-12-16 — E71
- All WhatsApp senders share one rule: Sun–Thu 8 AM–9 PM, Fri and Erev Yom Tov 8 AM–1 PM, never Shabbat or Yom Tov (dates 2027–2030); plan WhatsApp digests switched on (E71).

## 2026-12-16 — E70
- Job alert emails: the whole job box is one link, with View job (E70).

## 2026-12-16 — E69
- Every application on every job is emailed to adport26@gmail.com; site-company jobs no longer go to the admin inboxes (E69).

## 2026-12-16 — E68
- Every job description now has emails, phone numbers and links removed on save; the Executive Assistant (Jackson Holdings) post was cleaned (E68).

## 2026-12-16 — E67
- When a network blocks the database address, requests retry through jobsanytime.net/sb/ (reads always, writes only if blocked before sending) and the rest of the visit uses that path (E67).

## 2026-12-16 — E66
- Sign-in code screen tells people to check Spam/Promotions/Updates if the code email does not arrive (E66).

## 2026-12-14 — E65
- Paid jobs now go to the WhatsApp groups (Bombard 3 times); WhatsApp job alerts are sent to seekers who asked (E65).

## 2026-12-14 — E64
- "30,000+" fits inside its card (E64).

## 2026-12-14 — E63
- For Recruiters page: hero picture no longer stuck to the screen edge (E63).

## 2026-12-14 — E62
- Agency/Premium employers' jobs now go to the WhatsApp groups automatically (one message a day, never on Shabbos) (E62).

## 2026-12-14 — E61
- Menu shows a small FREE badge on Resume Builder and Search Candidates (E61).

## 2026-12-14 — E60
- Desktop menu no longer wraps onto two lines on laptop screens (E60).

## 2026-12-14 — E59
- Brooklyn has its own location; job pages link to the job's own place (E59).

## 2026-12-14 — E58
- Homepage New jobs list follows the location typed in the search box (E58).

## 2026-12-14 — E57
- On phones the Ask JobsAnytime button steps aside while the search box is on screen (E57).

## 2026-12-14 — E56
- /whatsapp page is now linked from the menu, footer and job alert boxes (E56).

## 2026-12-14 — E55
- Upload Resume now says "Free account required" for visitors (E55).

## 2026-12-14 — E54
- Empty category pages: "Search all jobs" now opens all jobs (E54).

## 2026-12-14 — E53
- Footer "Post a job" now opens /post-a-job instead of the sign-in page (E53).

## 2026-12-14 — E52
- Admin Custom prices (and feature switches, feedback names) work again; they failed with a 'this.rest' error (E52).

## 2026-12-13 — E51
- Employer names: WhatsApp jobs can show the employer from the contact email domain, editable in admin (E51).

## 2026-12-13 — E50
- Payments are live: the test-card notice is gone. (E50).

## 2026-12-13 — E49
- Sitemap now at jobsanytime.net/sitemap.xml (old sitemap address works too). (E49).

## 2026-12-13 — E48
- Launch: canonical address is now jobsanytime.net and Google can index the site. (E48).

## 2026-12-13 — E47
- Terms: referral bonus section rewritten to the exact approved process. (E47).

## 2026-12-11 — E46
- Old JobsAnytime.net links (membership, submit your job, all jobs...) now open the matching new page. (E46).

## 2026-12-10 — E45
- New help centre: searchable help articles that pop up while you type, on the Help page and in the chat. (E45).

## 2026-12-10 — E44
- Analytics: key steps (search, apply, resume builder, sign-up, job posting, payments) and site errors are now tracked. (E44).

## 2026-12-10 — E43
- Terms and Privacy Policy updated: referral process, free posts, pay ranges, governing law, session recording, cookies and your privacy rights. (E43).

## 2026-12-10 — E42
- Chat assistant: price questions now get the official JobsAnytime answer and a "See posting options" button; it never quotes prices. (E42).

## 2026-12-10 — E41
- Homepage search: white search card as before; the two text boxes now have a dark blue gradient rim. (E41).

## 2026-12-10 — E40
- Post a job: the "Use an example" text is now the new Lakewood showroom example. (E40).

## 2026-12-10 — E39
- Homepage and WhatsApp page now say 30,000+ job seekers on WhatsApp. (E39).

## 2026-12-09 — E38
- Post a job: visitors go from Preview straight to sign-up and then choose how to post once. (E38).

## 2026-12-09 — E37
- Homepage search fields show a single focus outline. (E37).

## 2026-12-09 — E36
- PostHog: personal details, resumes, passwords and payment details are masked and never captured. (E36).

## 2026-12-09 — E35
- Resume builder: starts with your name and city, asks the job you want at the end, dates are typed as MM/YYYY, and every step can be skipped. (E35).

## 2026-12-09 — E34
- The "Ask JobsAnytime" chat bubble is now on for visitors. (E34).

## 2026-12-09 — E33
- Choose how to post: Advanced is selected by default, Free moved to the end, and "Bomb" is now "Bombard". (E33).

## 2026-12-09 — E32
- Post a job: each step now opens at the top of the page. (E32).

## 2026-12-09 — E31
- Homepage search box is now a dark blue gradient card with clean fields. (E31).

## 2026-12-07 — E30
- PostHog analytics connected. (E30).

## 2026-12-07 — E29
- Post a job: the three paid options now sit side by side on tablets and computers. (E29).

## 2026-12-07 — E28
- Job seekers now get a friendly "Application received" email right after applying. (E28).

## 2026-12-07 — E27
- PostHog is ready and switches on once its project key is added. (E27).

## 2026-12-07 — E26
- Google Analytics is connected. (E26).

## 2026-12-07 — E25
- "Edit My Resume" shows again for signed-out visitors; it asks them to sign in and opens their resume. (E25).

## 2026-12-07 — E24
- Admin → Analytics now shows visitors, top pages, traffic sources and devices; Google Analytics and Lucky Orange switch on once their IDs are added. (E24).

## 2026-12-07 — E23
- New employers start with $10 free interview credit. (E23).

## 2026-12-07 — E22
- Homepage "Popular" chips now show the job types with the most open jobs and always open real listings. (E22).

## 2026-12-07 — E21
- Homepage picture: the 20,000+ / 10X / check badges now sit beside the person instead of below. (E21).

## 2026-12-07 — E20
- Phone menu now floats over the page and closes instantly. (E20).

## 2026-12-07 — E19
- Tagline is now "Serving Jewish communities across America" and fits on one line. (E19).

## 2026-12-07 — E18
- Homepage search fields now have a visible border and padding; label reads "What kind of work are you looking for?". (E18).

## 2026-12-07 — E17
- AI job writer keeps town names exactly as typed (Monsey stays Monsey). (E17).

## 2026-12-05 — E16
- The weekly jobs email now starts with a short "Your week" summary for job seekers who applied recently (E16).

## 2026-12-05 — E15
- The AI resume builder now lets job seekers pick a tone, the level of detail, and add extra context like volunteer work or a gap (E15).

## 2026-12-05 — E14
- Applicants left at "Interview" for 7+ days with no decision now count as waiting, so employers get reminded (E14).

## 2026-12-05 — E13
- Job seekers now see when the employer viewed their application (E13).

## 2026-12-05 — E12
- The "Shortlist" button now explains what it does on hover (press and hold on phones) (E12).

## 2026-12-05 — E11
- The referral earnings line now sits under the "Refer someone" button (E11).

## 2026-12-05 — E10
- Help guides no longer point at the page behind an open pop-up (E10).

## 2026-12-05 — E9
- Fixed the Applications guide text about what "Shortlisted" means (E9).

## 2026-12-05 — E8
- If the site was updated while a page was open, it now reloads itself once instead of showing "This page didn't load" (E8).

## 2026-12-05 — E7
- Signed-in job seekers now see "Your dream job is already looking for you." on the homepage (E7).

## 2026-12-05 — E6
- The "Join our WhatsApp job group" button now shows (group link added) (E6).

## 2026-12-05 — E1d
- Homepage buttons now keep their text on one line (E1d).

## 2026-12-05 — E1c
- Fixed the homepage buttons running into each other (E1c).

## 2026-12-05 — E5
- Added a "Join our WhatsApp job group" button for visitors (shows once the group link is added) (E5).

## 2026-12-05 — E4
- Job posts can no longer have a $0 minimum salary; a new "Commission only" option shows "Commission only" instead of a salary (E4).

## 2026-12-05 — E3
- "Share my phone and email" is now on by default for new job seekers; the Privacy Policy says so (E3).

## 2026-12-05 — E2
- Removed the "How many employees?" question before posting a job (E2).

## 2026-12-05 — E1b
- The homepage resume button opens the resume page with Build and Upload choices; visitors no longer see "Edit My Resume" (E1b).

## 2026-12-05 — E1
- Homepage buttons: "Create or Upload Your Resume — FREE" with "Under 2 Minutes • No Experience Needed", and "Paid options benefit TorahAnytime" under Post a Job — Free (E1).

## 2026-12-05 — D12
- Admin can mark a referral bonus paid to the referrer right away, with a warning if the 30-day hold hasn't ended (D12).

## 2026-12-04 — D11
- Dec 5: referral system checked end to end; job page now shows the referrer's 85% share and the pay-through-JobsAnytime wording; Void blocked on paid bonuses.
- Employers page: How it works, a prescreening example, and the TorahAnytime note at the top (D11).

## 2026-12-04 — D9
- Search Candidates sign-in page now explains it's free and offers a free employer account (D9).

## 2026-12-04 — D8
- Privacy Policy now says correctly when employers see a job seeker's phone and email (D8).

## 2026-12-04 — D7
- Keyword search ranks title matches first, then jobs in the matching field, then jobs that only mention the word (D7).

## 2026-12-04 — D6
- 'Upload Your Resume' on the homepage goes straight to the upload (D6).

## 2026-12-04 — D5
- On phones the WhatsApp bubble no longer covers the Search button (D5).

## 2026-12-04 — D4
- Referral bonus badge says who earns it; old 'employer pays directly' wording replaced everywhere (D4).

## 2026-12-04 — D3
- Pay with a $0 minimum now shows as 'Up to $X' instead of '$0 – $X' (D3).

## 2026-12-04 — D2
- Homepage headline words now fade from one to the next, so two words never overlap (D2).

## 2026-12-04 — D1
- Searching 'Brooklyn' now shows jobs from all Brooklyn neighborhoods, not only Boro Park (D1).

## 2026-12-03 — Company logo fit
- Company logos fit completely in job headers, company boxes and shared job cards without cropping.
- Cleared existing page-check errors and refreshed outdated job-list test expectations; posting and search behavior unchanged.

## 2026-12-03 — C20
- Dec 4: launch runbook updated (WhatsApp job alerts sender, referral payouts routine, sign-in email disclaimer step); all app links re-checked.
- Job seekers can turn on WhatsApp for any job alert; matching jobs are queued for the WhatsApp sender (C20).

## 2026-12-03 — C32
- Referral bonuses are paid through JobsAnytime: employer pays on hire, 30-day hold, referrer gets 85% (C32).

## 2026-12-03 — C42
- Homepage: 'Who are you?' popup switched off (admin can turn it on); a small bar offers alerts for the kind of job the visitor opened; 'Looking for a job' opens the job list (C42).

## 2026-12-03 — C41
- Sign-up no longer asks Job seeker / Employer / Recruiter again when the visitor already chose (C41).

## 2026-12-03 — C40
- The 'Who are you?' popup no longer asks visitors who already opened a job, started a post or a resume (C40).

## 2026-12-03 — C3
- Signed-out visitors can start the free resume builder right away; sign-up comes at the end and keeps their answers (C3).

## 2026-12-03 — C19
- Job alerts can be created from the candidate's profile in one click (C19).

## 2026-12-03 — C27
- Free posts: after submitting, employers get a one-time offer to upgrade to Blast ($59) or Blast + Featured ($99) (C27).

## 2026-12-03 — C10
- Terms of Service and Privacy Policy pages now have full text (C10).

## 2026-12-03 — C28
- Post a job: /post-a-job and /employer/jobs/new now show the same steps and the same prices (visitors see the options, then sign up to publish).

## 2026-12-03 — C31
- Recruiter sign-up: asks "How many positions do you currently have open?" (1–5 / 6–10 / 11–25 / 26–50 / Over 50) before the trial starts.

## 2026-12-03 — C35
- My referrals: each link shows clicks, applications and hires.

## 2026-12-03 — C34
- Post a job, Step 3 preview: the referral bonus now shows, like on the live job page.

## 2026-12-03 — C33
- Referral links now always use jobsanytime.net (not the staging address).

## 2026-12-03 — C39
- Homepage logo strip: MAI and Hire Partners fill their tiles; Sparks and Yedei are larger.

## 2026-12-03 — C29, C30
- Employer page: new last bullet "Every paid job featured in our WhatsApp network and weekly email blast."; removed the "+" before the TorahAnytime card.

## 2026-12-03 — C25
- Paid posts now say AI interview credits: Blast 150, Advanced 275 (no more "30 interviews").

## 2026-12-03 — C24
- Hide salary: the posting preview now hides the salary too (the live job, cards and emails already did).

## 2026-12-03 — C23
- Employer Monthly says 4 active posts everywhere.

## 2026-12-03 — C22
- Upgrade to Featured ($60) is now also on the Edit Job screen (it was already in the job's Actions menu and in Billing).

## 2026-12-03 — C21
- Clients page opens only on the Agency plan (Premium includes it); others see a short note with a link to the plan.

## 2026-12-03 — C18
- Removed the old link to the deleted sample company /companies/monsey-provisions (stale saved cards are cleared).

## 2026-12-03 — C17
- Jobs show one location everywhere (the job's own town, e.g. "Ramsey, NJ" instead of "Monsey"); always written "City, ST"; fixed 7 jobs whose stored neighborhood was wrong.

## 2026-12-03 — C16
- Job counts: everyone now sees the same number of live jobs, signed in or not.

## 2026-12-03 — C15
- Job cards: the Save (heart) button works at once for job seekers.

## 2026-12-03 — C14
- Job page: "Similar jobs" now always shows real live jobs from the same field.

## 2026-12-03 — C13
- New /whatsapp page: our WhatsApp number 1-329-236-3223 with a Chat button.

## 2026-12-03 — C12
- Help page: every question opens its answer (works even before the page's scripts load).

## 2026-12-03 — C11
- Footer: "For employers" link now leads the Employers column.

## 2026-12-03 — C9
- Disclaimer "JobsAnytime is a job platform, not an employment agency..." added to the site footer and to the footer of all notification, weekly and team-invite emails.

## 2026-12-03 — C8
- Main menu: added Resume Builder — Free and Search Candidates — Free (above For Employers). Smaller screens use the menu button so the bar never wraps.

## 2026-12-03 — C5, C6
- Homepage: new "Search Candidates — Free" card above For employers; link to the job-seeker page in the hero.

## 2026-12-03 — C4
- Resume Hub: the Build button now says "Build My Resume — Free".

## 2026-12-03 — C2
- Homepage picture: 10X is now a small round bubble; added Resume Matching / Strong Match / Screening Completed checkmark badges; nothing covers the man's face.

## 2026-12-03 — C1
- Homepage: removed the subhead; new paragraph text under the headline.

## 2026-12-03 — Billing: Premium Featured counter + plan card fix
- Billing (Premium): shows how many of this month's 4 Featured posts are used.
- Fixed: monthly plan cards on Billing could lose the free-trial label and verified-agency check after the custom-price change.

## 2026-12-03 — Bomb payment retry fix
- If a Bomb checkout is canceled, "Try again" now reopens checkout for Bomb ($249) instead of Advanced.

## 2026-12-03 — Team invite fix
- Someone invited to an employer team who already had a job-seeker account now joins the team when they sign in.

## 2026-12-03 — B7 Team: who did it
- Applicant panel: a Not a fit note written by a teammate shows "by <name>" (status changes already showed who made them).

## 2026-12-03 — B10 Chat assistant
- Public pages: "Ask JobsAnytime" chat that answers questions about the site and prices and suggests live jobs. Turned on/off in Admin → Feature switches (starts off). Limit 20 messages per visitor a day.

## 2026-12-03 — B3 Sign in with Google
- Sign in / Sign up: "Continue with Google" button. Hidden until an admin turns on the "Sign in with Google" feature switch (after Google is enabled in the auth settings).

## 2026-12-03 — B2 Premium early access to new resumes
- The first 5 new resumes each day are visible only to Premium employers for 24 hours (search, matches, invites, messages); after that, to every employer.

## 2026-12-03 — B1b Bomb package
- Post a job: new "Bomb" option ($249, one-time): everything in Advanced (Featured) plus 2 extra WhatsApp blast rounds. Price editable in Admin → Pricing.

## 2026-12-03 — B1a Premium: 4 Featured posts a month
- Premium plan: when posting a job, choose "Featured from your plan" (4 a month, resets each billing period). The post gets Featured placement at no extra cost.

## 2026-12-03 — B5 custom prices (Billing plan cards)
- Billing: monthly plan cards show the employer's custom plan price when an admin set one (checkout already charged it).

## 2026-12-03 — B5 custom prices per employer (admin editor)
- Admin → Employers → open an employer → Custom prices → Set prices: give this employer its own price for Blast, Advanced, each pack and each monthly plan. Empty box = normal price; Reset goes back to the normal price.

## 2026-12-03 — B6 more pack sizes (step 4: admin)
- Admin → Pricing: the 5-pack and 10-pack now sit under "Packs" with the 3-pack (sorted by size), each showing how many posts it gives.

## 2026-12-03 — B6 more pack sizes (step 2: choose pack size)
- Post a job and Billing: the pack card now has a 3 / 5 / 10 posts switch. Price, price per post, savings and benefits follow the chosen size; Buy opens checkout for that pack.
- Billing pack history says "Bought a 5-post pack" etc.
- Fixed: Billing could show the wrong pack name after the new packs were added.

## 2026-12-03 — B6 more pack sizes (step 1: prices)
- Added Blast 5-pack ($350, $70/post) and Blast 10-pack ($650, $65/post) to pricing. Employers don't see them yet; the pack cards come next.

## 2026-12-03 — Payments update (B5/B6/B7 backend)
- Team members can no longer buy credit, packs or plans, or open the card portal (owner only). They can still pay for a job post.
- Backend ready for custom prices per employer and more pack sizes (screens come next).

## 2026-12-03 — B7 Team members (phase 1)
- Employer → Team: owner invites colleagues by email, resends or cancels invites, removes members. Invitees join automatically after signing up as an employer.
- Team members don't see Billing.

## 2026-12-03 — B9 Feature switches
- Admin → System → Feature switches: turn the WhatsApp chat button and automatic first-visit tours on or off for everyone.

## 2026-12-03 — B8 Accounts & roles
- Admin → People → Accounts & roles: create accounts with a role, search accounts and switch Job seeker / Employer / Admin roles (with safety checks).
- New admin-only backend function admin-accounts.

## 2026-12-03 — B4 Promo codes admin page
- Admin → Money → Promo codes: create Stripe promo codes (percent or dollar off, max uses, end date, first purchase only) and turn them on/off.
- New admin-only backend function admin-promos; checkout unchanged.

## 2026-12-03 — Client fix A7
- Applicants page: small key explaining the blue (new, not opened) and green (active in last 14 days) dots.

## 2026-12-03 — Client fix A6b
- Pay-per-post cards (Blast, Advanced, pack): first 2 benefits + "View all benefits", "10% of proceeds go to TorahAnytime" note, "One-time payment · Post stays live 30 days".

## 2026-12-03 — Client fixes A4–A6
- Free post salary fields marked with * instead of long red messages.
- Monthly plan cards: "Try now — Free", short benefit list with "View all benefits", no promo line; verification still required on click for agency plans.
- Pack card: promo line removed.

## 2026-12-03 — Client fix A3
- Company logo no longer cropped: full logo shown on a white tile on the Company page (edit and preview).

## 2026-12-03 — Client fixes A1–A2
- Logo tour step now spells "recognizable/recognize".
- Apply dialogs: employers can reach you "only" through JobsAnytime when contact sharing is off.
- Added docs/client-requests-2026-12.md checklist.

## 2026-11-30 — UX-57c
- Job seeker and admin tour steps now point at the real part of each page; missing parts are skipped.
- Admin Employers tour: new interview credit / pack posts wording.
- Help "?" button now on Find jobs and job pages for signed-in job seekers.

## 2026-11-30 — UX-57b
- Added first-visit tours for job seekers (dashboard, find jobs, job page, profile, resume, applications, saved, invites, alerts, referrals, messages, interviews, settings).
- Added admin tours (overview, jobs, job seekers, employers, agency verification, applications, payments, subscriptions, pricing, categories, markets, AI content, SEO, reports, alerts).
- "All help guides" now lists real guides; placeholder removed.

## 2026-11-30 — Hero WhatsApp logo
- Home hero badge uses the real WhatsApp logo.

## 2026-11-30 — UX-58 Main site address
- Main address is staging.jobsanytime.net; VITE_SITE_URL support retained.
- Canonicals, shares and JSON-LD inherit the new address; live sitemap already uses it.
- Noindex, robots and domain routing unchanged; requires publishing to reach live pages.
- 29 tests pass; running Jobs canonical and WebSite structured data verified.

## 2026-11-30 — UX-57a Employer help tours
- Lightweight tour engine with per-user/version first-visit memory and manual replay.
- Employer guides highlight existing controls; hidden or absent targets are skipped.
- Help menu next to notifications in employer; job seeker and admin headers also share it.
- No new packages or backend changes; job seeker and admin tours remain for UX-57b.
- 717 tests pass; isolated phone/desktop tour controls verified; real signed-in readback unavailable.

## 2026-11-30 — UX-56 Search suggestions
- Home and Jobs keyword inputs share title and category suggestions from the public RPC.
- Debounced cached results; keyboard selection; location retained when selecting categories.
- Existing search-result reads unchanged.
- 702 tests pass; live signed-out selections and 375/1440px dropdowns verified.

## 2026-11-30 — UX-55 Profile redesign
- Shared blue profile headers with large avatars and glass detail chips; Figtree retained.
- Profile sections use icon cards, experience timelines and twelve-skill previews.
- Own editing, employer stage/contact/resume actions and admin seeker details retain existing data and permissions.
- Shaped loading states and reduced-motion-aware entrances; no decorative background circle.
- 693 tests pass; isolated 375/768/1440px views and actions checked; real signed-in readback unavailable.

## 2026-11-30 — UX-54 Optional profile photos
- Job seekers can add/change/remove a photo; centered 512px JPEG crop and 2 MB/type checks.
- Requested employer/admin views and seeker header menus share permission-filtered photo batches.
- Nine-minute private cache; ten-minute signed links; initials on missing or failed images.
- Photo is optional and does not affect profile strength; resume and privacy settings unchanged.
- 689 tests pass; isolated 375px/1440px photo flow checked; real signed-in readback unavailable.

## 2026-11-30 — UX-53 Admin resumes
- Applications and Job seeker details expose uploaded resumes in a right-side sheet.
- Full-screen phone viewer reuses existing short-lived signed links; nothing new stored.
- Added data-read regression tests; real admin access unavailable for verification.

## 2026-11-30 — Homepage images and logos
- Full supplied FIG and Hire Partners logos replace icon-only/older artwork.
- Complete Culinary Depot, MAI Placement and GridPoint wordmarks; contain-fitted carousel tiles.
- Hero badges sit below the photo so the person stays visible at every screen size.
- All 17 logos checked at five widths; pause/play and reduced-motion scrolling work; 8 tests pass.

## 2026-11-29 — Blast 3-pack card
- Pack offer matches the bordered posting cards with prominent price and clear buy button.
- Live pricing, savings, includes and existing checkout preserved.

## 2026-11-29 — Posting page redesign
- Clear posting groups and package comparison with visible selection states.
- Sticky job/order summary keeps price and payment action together.
- Monthly plans expand on demand; earlier steps retain writing tips.
- Phone summary shortcut; 70 tests and isolated 375px/1337px checks pass.
- Existing posting rules unchanged; real signed-in checkout could not be checked.

## 2026-11-29 — UX-52 package structure
- Package labels, includes, prices and interview counts come from live settings.
- Monthly cards add trials, agency verification and first-payment wording.
- Free contact allowance preserves existing contacts and applicants; skipped reasons stay visible.
- Admin agency verification queue and plan-access controls use existing RPCs.
- 672 tests; isolated 375px/desktop checks; real signed-in flows unavailable; backend unchanged.

## 2026-11-29 — UX-51b
- Free post card subtitle now says website listing only, no WhatsApp or email distribution.

## 2026-11-29
- Home employer logos: full colour, scrolling carousel on all screens with pause button.

## 2026-11-29 — UX-51 Aron's decisions
- Home: subhead, employer logo strip (/public/logos), "How can we help?" removed, hero badges now real text (20,000+ / 10X); old number-baked hero images removed.
- WhatsApp number +13292363223 everywhere; Terms/Privacy line on sign-in and sign-up; "Just exploring" removed.
- Choose how to post: nothing preselected, includes for every option (price_settings.includes), Standard teal / Featured amber "Most popular", pack savings, "Post free" path, trial only when active.
- Quick Apply: 30-day saved entries, new code wording; contact sharing unticked by default; help tips open on tap.
- 649 tests pass; signed-in posting step not checked with a real account.

## 2026-11-26 — UX-50c Trial display
- Trial progress uses Draft → Free trial → In review → Live; payment wording excluded.
- Recruiters reads existing employer trial status; active trials go straight to bulk paste and ended trials offer plans.
- Active trial summary shows days left and active jobs; no backend changes.
- 641 tests pass; visitor flow checked on phone/desktop; real signed-in trial views unverified.

## 2026-11-26 — UX-50b Bulk paste messages
- Save all checks each card first; missing fields and reversed pay show clear red messages and field highlights.
- Invalid cards are skipped while valid cards save; remaining errors show message text without validation dumps.
- Missing AI job type or arrangement keeps defaults and adds a grey reminder; recovery retains the reminder.
- 636 tests pass; phone/desktop reminder and recovery checked; real signed-in draft saves unavailable.

## 2026-11-26 — UX-48 Weekly jobs email
- Added public noindex unsubscribe page with UUID validation and one-call guard.
- Shared weekly email switch in seeker and employer Settings; server preference and original error text retained.
- Existing RPCs only; no SQL or backend function changes.
- 624 tests pass; invalid links checked at phone/desktop sizes and success simulated; real token and signed-in saves unverified.

## 2026-11-26 — UX-50 Recruiter trial
- Added recruiter landing and guest/employer bulk paste pages; recruiter choices point to the landing.
- Trial question and status banners use existing RPCs; Post a Job offers website-only trial posting.
- Real job splitting shares categories and rich editor; session drafts survive signup; batch retries keep per-job results.
- Employer/admin Trial badges and admin company trial dates/positions; new Paused RPC tab.
- 615 tests pass; real split/recovery checked at 375px and desktop. Signed-in writes unavailable; backend sitemap unchanged.

## 2026-11-26 — UX-49 Quick Apply
- Signed-out visitors apply on the job page (name, email, resume) and confirm with one email code.
- Saved applications send later when the code is entered or on next sign-in, with a toast.
- Referral links keep the sign-in-first flow.

## 2026-11-26 — UX-47 Round-2 audit fixes
- Billing lists paid/refunded rows only, drafts offer Finish payment, plans are first at checkout, and Terms opens in a new tab.
- Shared Live, Paused, In review, Draft and Closed wording; seeker paused jobs say On hold and Applications opens on All.
- Role-aware Home actions, saved original resume filenames, screening note, job-page match reasons and applicant location labels.
- Company labels, hire/Not a fit confirmations, safer phone floating actions and no page fades.
- Zero-job towns hidden; one Home location input; consistent market names and Remote arrangement links. 593 tests pass; 375px/1440px public checks.

## 2026-11-24 — Job page phone gap
- Removed the tall empty strip between the job summary card and the description on phones; the bottom Apply bar now clears the page end with page padding instead of a mid-page spacer.

## 2026-11-23 — Phone polish: job page header and sign-up choices
- Job page top card is smaller on phones: small logo, smaller title, details in one line, Save/Share in the corner (Apply stays in the bottom bar).
- Sign-up account type cards stack icon over label on phones; the selected check is a small corner badge so text no longer reaches the edges.

## 2026-11-23 — UX-46 Audit fixes part 2
- Area groups (Brooklyn, Monsey area, Lakewood area, Passaic area, Five Towns, Queens, Manhattan) open /jobs with all their towns and show the group name.
- Home and footer popular categories and areas come from live counts: only areas with jobs, most jobs first.
- Admin help only for admins; Job Alerts pop-up has Category and Location; one "›" breadcrumb separator; Similar jobs never shows empty cards.
- New /terms and /privacy pages (placeholder text) linked in the footer, sign-up and Apply; Employers/Categories loading shapes match the pages; scroll-in no longer greys text.
- Home "Featured jobs" heading now says "New jobs" or "Featured and new jobs" when not every card is Featured.

## 2026-11-23 — UX-45 Audit fixes part 1
- Jobs show their employer label (e.g. "Private employer") everywhere, with no link to the company; keyword searches list title matches first, then newest.
- /jobs keeps the keyword and every filter in the link, drops empty values, treats Remote as the work-arrangement filter and hides counts while filtered; compact one-line search on phones.
- Logo files cut to under 6 KB; WhatsApp button smaller, above bottom bars, hidden on forms, sign-in pages, pop-ups and very narrow screens; added to the phone menu and footer.
- "Skip to main content" link, one solid focus ring, stronger footer/alerts/sign-up contrast, visible labels on the home search, solid sticky bars.
- Sign-up no longer carries over text typed on sign-in; Job Alerts shows inline email errors; email-alerts banner fills the row.

## 2026-11-23 — UX-44 Featured upgrade in the job preview
- The "View job" preview now has an "Upgrade to Featured – $60" button for jobs that can be upgraded.
- The button is hidden for Featured, free, draft, closed or expired jobs; no other changes.

## 2026-11-23 — UX-42 Homepage/Resume hub + UX-43 Employer path
- New dark navy/teal home hero with rotating word, "Who are you?" choice, /resume hub, /job-seekers page, Recruiter sign-up.
- "How many employees?" prompt (1–10 or Skip) before posting; answer saved to the company after sign-in.
- Public /post-a-job uses the same form as employers; Submit asks for sign-in and the job continues on the final step.
- Admin → Employers shows "Hiring need: N" with the date; AI limit message offers "Sign in to keep using AI" for visitors.
- Post a job form no longer spills off phone screens.

## 2026-11-23 — UX-41 Audit fixes
- Job alerts: optional job type and minimum pay filters; Screening list page; /employer/plan opens Billing.
- AI writer sends hide_salary; amber note when a hidden-salary description shows pay.
- Upgrade to Featured in Jobs menu and Billing; "Payment processing…" checks every 3 s for 60 s.
- Fixes: Similar jobs "Save undefined", draft restore every time, real total on empty pages, footer/admin labels, shomer shabbos no longer flagged.

## 2026-11-18 — UX-40 Job list page 2 fix
- Later job pages count Featured first and never ask for rows past the end.
- Pages past the end return an empty page instead of an error (all paged lists).
- /jobs keeps the page number in the address; past the last page shows "No jobs on this page" with Back to page 1.

## 2026-11-17 — UX-39
- Contact upgrade prompts removed; search and Matches use server contact permission.
- Help clarifies free employer contact; admin switch explains 25 versus 5 free-post matches for recent paid-post companies.
- Masked names and server daily-limit errors preserved; no database changes.

## 2026-11-16
- UX-38b: ATS key field ignores password managers, show/hide eye; Waiting filter uses "waiting"; ATS chip in applicant panel.

## 2026-11-16
- UX-38: ATS section in employer Settings (Crelate/Recruiterflow connect, job links, activity).
- Applicants: Send to ATS (row + bulk up to 50) and ATS status chips.

## 2026-11-16 — UX-36 Speed pass
- Sign-in context, roles and company come from one my_context() call; the company is seeded from it.
- Employer, job seeker and admin home data all start in one parallel round; Matches uses employer_match_summary; New applicants hint uses applicants_week; Mark all as seen loads its data on click.
- Prices load only on pages that show them; background route-code warming removed (hover/touch intent only); admin chart lazy-loaded.
- Dashboards show a shell skeleton immediately while signing in.

## 2026-11-16 — UX-37d
- Post a job tips: reworded two lines.

## 2026-11-16 — UX-37c small fixes
- Account button shows first names in full up to 16 characters.
- Admin Payments: $0.00 without minus; stat cards fill the row with codes used inside Promo discounts.
- Footer Help listed once.

## 2026-11-16 — UX-37b Admin Payments page
- New read-only Admin → Payments: summary tiles, filters, promo column, Stripe links, 50 per page, phone cards, CSV export of every page.

## 2026-11-16 — UX-37 Billing, promo codes, signed-in header, Remove user
- Billing is one column (Plan, Pack posts, Interview credit, Payment history); pack card shows per-post price and savings from live prices; promo-code hint under buy buttons and on Post a job payment.
- Receipts and payment history show Price / Promo code / Paid when a discount applies.
- Public header/footer follow the session with a neutral placeholder; admin Remove user with reason + REMOVE; special-offer group.
- "Jobs end in the next 3 days" attention item; seeker Applications loads all stage dates in one request; Post a job right column.

## 2026-11-16 — UX-35 Role-based menus, account button, full width, live attention, applicant stages
- Menus come from one config with show/hide rules (Clients agency only, Referrals only when the program is on, WhatsApp only when live); new labels; live count badges.
- Top-bar account button: avatar, "Hello, {first name}", email, role, Profile/Company, Settings, Help, workspace switch, Sign out.
- Pages fill the main area; Profile, Company, Settings and Billing use a sticky right column from 1280px.
- "Needs your attention" reads employer_attention, clears when applicants/screenings are opened, "Mark all as seen", blue "New" dots.
- Applicant stages: read-only stepper, one next-step button, Move back / Undo hire / Reopen, Activity list; seekers see stage dates and a red "Not selected" end.

## 2026-11-16 — Resume page full width
- The Resume page now stretches across the whole main area instead of stopping at 1280px, so there is no empty strip on the right.
- The live preview gets that extra room and scales up; on very wide screens the form column widens a little to stay balanced.

## 2026-11-16 — Employer polish 2
- Suggested candidates 4 per row on wide screens, palette search has no inner outline, "Screenings done" on one line.

## 2026-11-16 — Employer page polish
- Wider company profile form, side tooltips no longer cover menu items, cleaner search box, Your jobs status beside title with aligned stats.

## 2026-11-14 — Featured flag above job cards

- Featured jobs now show a small amber "Featured" flag above the card's top edge instead of a pill squeezed under the title.
- Cards make room for it (extra top margin and padding) so it never touches the logo, the title or the card above.
- Applied to public job cards and seeker job cards; the job page badge is unchanged. No database changes.

## 2026-11-16 — UX-34 (part 1)
- Seeker alerts use an Instant | Daily choice; unknown category codes show tidy names.
- Admin Overview: stat row, Needs attention with icons and actions, Recent activity + System health.
- Admin Jobs and People: click a row to open a detail sheet with the actions at the bottom.

## 2026-11-16 — UX-33 (finished)
- One shared seeker job card (logo, type, salary, match + 2 reasons, Save, Apply/Applied/View) on Home, Jobs for you, Saved, Invites.
- Jobs for you Strong/Good/Potential tabs; Invites as cards with Decline in … menu.
- Profile: summary cards with inline Edit; resume upload moved to the Resume page.
- Job alerts cards with … menu; Settings/Referrals/Saved on shared layout; interview hides phone tabs.

## 2026-11-16 — UX-33 (part 1)
- Seeker Home: "Hi {name}", Next steps card (max 3, matches profile strength), 2/3 + 1/3 layout with profile, resume and alerts cards.
- Applications: Active/Closed/All tabs with count, interview tips in a side sheet, Withdraw moved to the … menu.

## 2026-11-16
- UX-32: workspace pages left-aligned at 1280px; desktop top bar shows breadcrumb only; sidebar fits 720px with collapse toggle at the bottom.
- New employer dashboard: greeting, 4 clickable stats, attention list, recent applicants, plan/credits, suggestions, quick actions.
- Applicants use count tabs, Active dot, per-person avatar colours and next step in the side panel; Recruit is a numbered stepper with a sticky summary.
- Find candidates: large search toolbar and 2-column cards; loading placeholders match each page inside the menu.
- Post a job green darkened to #067647 / hover #085D3A for readable white text.
- WhatsApp button sits above phone bottom bars, footer gets matching space; shown in seeker area, not employer/admin.
- Company and price public-read findings marked intended.
- Footer shows Facebook and Instagram links.
- Find candidates open to every employer; contact uses can_contact_candidates with Upgrade to contact.

## 2026-11-14 — UX-31 App shell and navigation
- White sticky 248px workspace sidebar with grouped menus, workspace badge, employer Post a job and a bottom account card; collapses to a 72px icon rail and remembers the choice.
## 2026-11-14
- Job cards: title and save/share on one row; badges on their own row.

- 64px top bar shows the page title with parent breadcrumb, Ctrl/Cmd-K jump list, notification bell and avatar menu; no separate sign-out icon.
- Phone: four bottom tabs plus a More sheet with the whole menu, safe-area padding and the employer floating post button.
- Workspace pages render inside PageContainer starting with PageHeader; skip link, aria-current and lazy palette/sheet added; checks at 375, 768, 1280 and 1440.
- No database, route-path or business-rule changes.

## 2026-11-14 — UX-30 Design foundation
- Brand 50-800 scale, slate neutrals, soft semantic pairs, 8/12/16 radius, three shadows and a type scale added to styles.css.
- Buttons, badges, fields, cards, tabs, dialogs, sheets and toasts restyled; shared PageHeader/StatCard/EmptyState/DataList/DataTable/SectionCard set created.
- Native dropdowns replaced with the shared select; broad pill and workspace height rules removed in favour of a coarse-pointer touch rule.
- Admin-only /dev/ui gallery added (noindex, unlinked); phone job-card titles and home category labels no longer clipped.
- 453 tests passed; no database, route or business-rule changes.

## 2026-11-14 — UX-17b Short receipt reference
- Receipt and payment history references use JA- plus the last eight ID characters in uppercase.
- Shared Copy full ID control keeps complete IDs available for support with a Copied toast.
- Receipt emails and database unchanged; formatter regression tests added.

## 2026-11-14 — UX-22b Company filters
- Recruit live jobs and agency client lists explicitly filter by employer company; query keys include company IDs.
- Updated posting/editing/jobs callers; foreign job URL values fall back to the company's default live job.
- Clients page retains its existing overview RPC; no database changes.

## 2026-11-14 — UX-28 Subtle animations and social links
- Home sections reveal once in 200ms; hero renders instantly.
- Desktop cards lift 2px; buttons press gently; reduced motion shows instantly.
- Footer social icons appear only for configured HTTPS links; both links empty for now.
- No database changes or new animation libraries.

## 2026-11-14 — UX-27 SEO pass
- Central site URL and loader-backed SEO overrides; new Admin SEO editor with defaults and previews.
- Category/location jobs and internal links render in server HTML; unknown pages return 404/noindex.
- Original home artwork compressed to 96 KB WebP; remote monospace font removed.
- Staging noindex and robots unchanged; signed-in admin save readback unavailable.

## 2026-11-14 — UX-26 Admin AI content
- Live admin AI feed and usage tabs with existing RPCs; job links and failed-review retry.
- Track AI-generated/rewritten descriptions through posting and editing; preserve copied-job origin.
- Admin Jobs displays AI-written chips; no database changes.

## 2026-11-14 — UX-25 Home featured jobs
- Nationwide top-ups include Featured posts only; nearby job order and empty state remain unchanged.
- Saved-area reads and writes tolerate blocked browser storage; no database changes.
- Updated job-selection regression tests.

## 2026-11-14 — UX-24 Posting retries
- Paid, plan and pack retries update the remembered same-company unpaid draft instead of creating duplicates.
- Free posting and the optional applications email step remain unchanged; no database changes.
- Added tests for reuse versus create; real signed-in retry readback unavailable.

## 2026-11-14 — UX-23 Agency clients
- /employer/clients is live for agency accounts: overview cards with job/applicant numbers, add/edit/archive/restore/delete, archived section.
- Post a job and Edit job gain an optional Client select (agency only) with ?client= preselect and inline Add new client.
- Your jobs shows a client chip per job and a Client filter (client-side over the tab, ?client= in the URL); normal companies never see any of it.
- 407 tests pass; signed-in readback unavailable (external Supabase).

## 2026-11-14 — UX-22 Real AI Recruit
- /employer/recruit is live: Find candidates (recruit-ai criteria chips, editable experience/skills) and Your outreach (campaign funnel and contacts).
- Deleted the recruit mock and its store; no sample candidates anywhere on the page.
- Send flow: 25-candidate cap, {first_name} preview, confirm dialog, skipped reasons as toasts.
- 400 tests pass; signed-in readback unavailable (external Supabase).

## 2026-11-14 — UX-20b Plan card bullets
- Monthly plan cards show only the server feature list in its original order.
- Removed generated bullets and hard-coded monthly feature fallbacks; names and prices unchanged.
- 22 tests pass; both card lists checked in isolation at 375px with no horizontal overflow.

## 2026-11-14 — UX-21 Referral screens
- Referral bonuses on job forms and cards; personal sharing links and 30-day application attribution.
- My referrals, employer payouts and admin referral controls use existing RPCs.
- Applicant referral chips and hire confirmation; server withdrawal errors preserved.
- 393 tests pass; simulated 375/1280px screens checked; real signed-in readback unavailable.

## 2026-11-14 — UX-20 Real plans, packs and monthly billing
- Post a job shows plan, pack, Free, Standard and Featured from server posting options; plan/pack submit skips Stripe; buy a pack mid-posting.
- Billing adds Plan (offers, order dialog, active plan, cancel/keep, card portal, payment-problem banner) and Pack posts with history.
- Dashboard plan/pack line, pooled interview wording, pack/plan receipts and history labels.
- Admin Subscriptions is live; Pricing gains plan limits and search access; employer detail can adjust pack posts.

## 2026-11-14
- Resume links now expire after 30 seconds.

## 2026-11-08 — UX-19d Real PDF preview and Design
- Preview renders the existing server PDF with real page counts, debounce and retry; AI proposals stay on a continuous highlighted sheet.
- Design adds fonts, custom colour with contrast adjustment, and Fit on one page; choices use existing autosave.
- Server and database unchanged; real-account PDF readback remains unverified.

## 2026-11-08 — Compact resume shortcuts
- Resume section shortcuts are shorter with wider side padding and 8px corners instead of fully round ends.
- Selected colors and navigation behavior remain unchanged.

## 2026-11-08 — Noticeable pills across the site
- Text pills have clearer borders, subtle depth and stronger neutral fills; status colors stay intact.
- Resume shortcuts all look like pills, with a distinct teal selected state.
- Avatars, circular icon buttons and progress indicators remain unchanged.

## 2026-11-08 — UX-19c Resume editor shortcuts and bullets
- Sticky section shortcuts show completion checks and track the section in view.
- Bullets grow from one line; Enter adds a line and empty Backspace returns to the previous bullet.
- Counters appear only above 250 characters; delete controls appear on hover/focus or touch.
- Screens only; no database changes.

## 2026-11-08 — UX-19a Resume builder redesign
- Sticky toolbar with save status, AI allowance, template/accent picker and Download options switch.
- Classic, Modern and Executive paper previews with Fit/100% zoom and page indicators.
- Collapsible sections/jobs/schools, preserved dates and browser-computed resume strength with next-step links.
- Existing AI suggestions remain proposal-only; 361 tests pass and isolated 375/768/1440px checks pass.
- No backend changes; real-account saves/downloads and PDF visual parity remain unverified.

## 2026-11-08 — Pinned dashboard sidebar
- Logo and menu stay pinned while the page scrolls on every dashboard.
- Sidebar scrolls internally when its content exceeds the viewport; verified in an isolated browser check.

## 2026-11-07 — Smaller resume chips
- Skills, Languages and Certifications chips in the Resume builder are smaller.

## 2026-11-07 — Resume template/accent kept on save
- Resume content now keeps template (classic/modern/executive) and accent color; unknown values fall back to classic/blue.

## 2026-11-07 — Fix stretched checkbox icon
- Candidate/admin 44px tap-target rule no longer stretches checkbox and radio buttons (broken "Use as my resume" box on Resume builder).

## 2026-11-07 — UX-19b Resume AI suggestions review
- Improve results are proposals until accepted; nothing autosaves before a decision.
- New "AI suggestions" drawer with word-level track changes, per-section Accept/Reject/Undo, Accept all/Reject all and a close confirmation.
- Live preview highlights proposed text; tips get "Go to section" links.
- AI uses left chip, cached note, and Improve buttons disabled at 0 uses.

## 2026-11-07 — Receipt reference (UX-17b)
- Job-post and credit receipts use the short reference from payment confirmation, matching the email.
- Raw Stripe session IDs are rejected as display references; no SQL changes.

## 2026-11-07 — UX-18b Resume builder fixes
- AI draft saves right away; download no longer opens a pop-up.
- Year-only job dates stay as text with "Pick a month instead".
- Preview Education shows degree in bold, school in grey.

## 2026-11-07 — UX-18 Resume builder
- New Resume builder page at /candidate/resume (replaces redirect), added to job seeker menu.
- Guided AI questions or blank start; editor with live preview, Improve buttons, before/after review and tips.
- 1.5s autosave, PDF download with "Use as my resume" option, Hebrew note, Current resume badge.

## 2026-11-07 — Notification read / unread (UX-17)
- Shared per-row read/unread icon buttons in the bell and full list; touch and keyboard controls.
- Optimistic rows and badge with failure rollback; mark-all and cross-tab refresh.
- Bell tooltip hidden while open; 336 tests and simulated 375/1280 checks pass; no SQL changes.

## 2026-11-07 — Credit spending view + low-credit alert (UX-16d)
- Interview credit card gains Overview / Spending / History tabs with 30-day spend, paid interviews and total added stats.
- Spending tab lists per-job voice/video counts and amounts; History shows balance-after, 20 rows + Show more, and a CSV download.
- Low-credit email alert setting (whole dollars, off = 0) and amber low-balance banner on Billing and the employer dashboard.

## 2026-11-07 — Credit receipt + Billing wording (UX-16c)
- Receipts accept product "credits" with no job; credit receipt shows Interview credit rows, balance and billing/jobs buttons.
- Receipt route has a friendly error state with Back to billing instead of the global crash page.
- Billing subtitle "Your payments and interview credit."; payments "Job" column renamed "Details"; credit rows read "Added to interview credit".
- Credit history "Job" renamed "Used for": usage links the job, topups show "Card payment" + Receipt link, adjustments "By JobsAnytime support"; stacked cards on mobile.

## 2026-11-07 — Custom credit amount on Billing (UX-16b)
- "Other amount" option on the Interview credit card with whole-dollar input and server min/max hint.
- Live "≈ N voice or M video interviews" estimate; red hint and disabled button when out of range.
- Custom checkout calls create_credit_checkout with amount_cents (no pack); same pending/error/return handling.
- One row on desktop, 2×2 grid with full-width input on mobile.

## 2026-11-07 — Interview credit + 90-day recordings (UX-16)
- Billing: Interview credit card, packs to Stripe, return confirmation, credit history.
- Screening setup: usage bar, low-credit warning, per-job spending limit, 90-day note.
- Results show "Recording deleted after 90 days"; full interview spots show the full screen.
- Admin: Interview credit pricing group and employer credit adjustment; credit notification icon.

## 2026-11-07 — Admin polish (UX-15b)
- Pricing change fallback and singular/plural admin counts.
- Screening mode labels and minute/second review duration.
- Sensitive message numbers masked by default with row-only Show/Hide.
- Email errors limited to two lines with full tooltip; Test email label.
- 317 tests and 375/1280px simulated checks pass; no database changes; real-account checks unavailable.

## 2026-11-07 — Admin real data (UX-15)
- Database categories and prices refresh the shared config; checkout shows its recorded amount.
- Real category editor, per-price confirmation/saves and price history replace fake edits.
- Attention card/sidebar badge; System health retry/dismiss and reviewed message tabs.
- Enabled Featured jobs, Job alerts and Candidate screening; Markets remains read-only.
- Real public reads verified; 375/768/1280px simulated admin checks pass; real signed-in actions unverified.

## 2026-11-07 — Job seeker workspace polish
- Grouped menu; unified Profile & resume with section navigation and changed-only Save changes.
- One checklist-based profile ring; current next steps and clickable dashboard totals.
- Shared job cards with salary, two real reasons, Save/View actions and applied labels.
- Application cards/timeline/filters; confirmed withdrawal/decline; applied invites; collapsed interview tips.
- 375/768px fixture checks pass; real signed-in readback unavailable; alert Pause needs backend support.

## 2026-11-06 — Employer presentation polish
- Applicant fallback names/person avatars; aligned desktop columns and stacked mobile rows.
- Screening type/media cards; Options switches; numbered questions; sticky Save changes and breadcrumb.
- Aligned compare matrix with sticky headers; evidence popovers and collapsed summaries/recommendation sections.
- Current attention items; linked dashboard totals and recent applicant cards; Messages moved above Candidates; Account heading.
- 294 tests pass; fixture checks at 375/768/1280px; real signed-in readback unavailable; no backend changes.

## 2026-11-06 — Sign-in fix

## 2026-11-06
- Employer polish: "Post a job" wording, Candidates sidebar group with tooltips, top-bar tooltips.
- Removed Applicants "Looking for one job?" line; clearer error toasts.
- Missing names show "Name not added"; lighter sidebar text darkened for contrast.
- Sign-in no longer shows "Couldn't open your account" when it succeeded (retry once, then home).

## 2026-11-06 — Candidate screening
- Renamed interview questions to Candidate screening for employers; badges read "Screening · N done".
- Explainer card (collapses after first visit), plan labels and helper lines; Save only when changed.
- "Add screening questions" links on job cards and applicant panel.
- Compare: Get AI recommendation with Best match, fit chips, strengths/gaps/risks.

## 2026-11-06 — Applicants clarity
- Pipeline names New/Shortlisted/Interview/Hired/Not a fit with tabs, counts and hints.
- Rows: next-step button and menu; panel stepper with recommended next step.
- Confirms before Interview, Hired, pausing/closing a job and removing a question.
- Dismissible 3-step guide and clearer empty states.

## 2026-11-06 — Notifications
- Bell with live unread badge (9+) in every dashboard top bar; popover (sheet on mobile) with last 10.
- New /notifications page with All/Unread tabs, Load more and Mark all as read.
- Removed old sample notifications.

## 2026-11-06 — Closed job dates
- Closed and expired jobs show "Closed on {date}" in the grey meta line instead of "Expires … (N days left)".
- Expired jobs use their expiry date; closed jobs use the job's last-changed date.
- Closed dates read the employer's own jobs through existing access rules; no database changes.
- Wording tests added; typecheck clean and 282 tests pass.

## 2026-11-06 — Interview experience polish
- Branded preparation tips/tiles and steps; countdown recorder, circular timer and inline upload state.
- Question/follow-up review, company-named success and prominent unfinished-interview reminders.
- Ready results sort by Strong ratings; rating bars, playback speeds, quote highlights and Previous/Next details.
- Copy link phone fallback; automatic email link unavailable without an existing backend action.
- Desktop/375px and simulated recorder/results checks pass; real signed-in upload/submit unverified.

## 2026-11-06 — Your jobs redesign
- Compact job cards with status actions and applicant/waiting/interview stats.
- Search and sorting with URL tabs/pages; 20-row employer_jobs_page RPC and dashboard tab counts.
- Progress only on drafts/review/needs changes; single expiry line; mobile stacked cards.
- Applications show Job closed with readable applied-job links; public reads remain active-only.
- All 275 tests pass; desktop/375px layout and search/sort checked with isolated responses; real signed-in readback unverified.

## 2026-11-06 — Interview results, compare and tips (part C)
- Results tab on /employer/prescreening/$jobId: status-ordered cards, mini scorecards, 15s refresh while reviewing.
- Detail sheet: summary, scorecard table, answers with signed-URL players, transcripts, follow-ups, Open applicant / Message / Not a fit.
- Compare 2–3 ready interviews side by side (stacked on mobile); applicants panel shows the interview line; job seekers get "Tips from your interview" after Not selected.
- 4 new tests; full suite: 268 pass; signed-in readback unverified (external Supabase).

## 2026-11-06 — Candidate interview page (part B)
- New /candidate/interview/$sessionId page (replaces the $jobId placeholder): written answers with drafts, AI voice/video recorder with device check, consent, retakes, follow-ups and resume.
- Applications page shows Interview: Start/Continue/Done links; post-apply success offers the interview when the job has one.
- Recordings upload to the interviews bucket (25 MB cap); camera/mic stop on leave; server errors shown as-is.
- 8 new tests; full suite: 264 pass; signed-in interview run unverified (external Supabase).

## 2026-11-06 — WhatsApp chat button tests
- WhatsApp number is set on purpose; the stale "no number" assertion was removed.
- New button test: shows when a number is set, hidden when empty (config mocked).
- Full suite: 256 pass.

## 2026-11-06 — Employer interview setup
- Real written and AI interview setup; question editor and explicit AI suggestions.
- Job actions and badges; edit and post/payment completion links.
- Public interview details and full-spot notice; Results remains a placeholder.
- 54 related tests pass; public desktop/phone checked; authenticated save/readback unavailable.
- Full suite: 252 pass; existing WhatsApp test expects the previously empty number.

## 2026-11-06
- Not a fit: applicant refreshes right after Send update.
- Not a fit dialog: own wording note.
- Applicants list: Not a fit button per row.

## 2026-11-06
- "Not a fit" now opens a reason dialog (optional shared note, wording check)
- Applicant detail shows the saved reason and whether it was shared
- "Waiting 7+ days" badge, filter and dashboard count
- Job seekers see "Not selected" with any shared reason

## 2026-11-06
- Job seekers can no longer start chats; Message employer buttons removed
- Employers can close and reopen chats; seekers see why they can't reply
- Closed tag in the message list, updates live

## 2026-11-06
- Post a job: "fill it in myself" and "Copy a previous job" options, no AI call
- Free keyword category suggestion on the manual path
- Pasted text keeps only bold, italic, lists and paragraphs
- Fair-hiring wording note before Preview

# Changelog

## 2026-11-06
- Job form fields: parent updates deferred so fast typing never blocks; blur/Enter flush full text
- Job page structured data escaped against script injection (safeJsonLd)
- Company logo upload: PNG, JPG, WebP only (SVG removed)
- Security headers on jobsanytime domains only
- Vite pinned to 8.3.5
- Test: sign-out clears all saved drafts

## 2026-11-03
- Job post, edit and apply forms keep every typed character; drafts restore once per page load, autosave every 800 ms.
- Messages keep the cursor in the box after sending; sensitive-info note shows in amber under the bubble.
- Find candidates shows up to 3 reason chips; Suggested candidates buttons read "See matches".
- Dashboard counts unique matching job seekers; expired checkouts read "Checkout not completed".

## 2026-11-03 — User-friendliness pass
- Hide unreleased menus and teasers by default; direct links return to dashboards.
- Consistent job seeker names and application statuses; grouped admin navigation.
- Dashboard checklists, name settings and private display-name fallbacks.
- Help FAQs and support contact; contextual privacy, matching and posting tips.
- Mobile Help and home search checked; signed-in checklist readback unavailable.

## 2026-11-03 — Real messaging + contact flow
- /employer/messages and /candidate/messages are live: two-pane inbox from my_conversations, realtime inserts, optimistic send (4000 chars), read tracking, nav unread badges
- Employer chat header sets the application status; seekers can block/unblock employers and see the safety line; flagged messages show an amber note to the sender
- Message buttons on the applicant panel, suggested/search candidate cards (job picker), applications and invites; private contact details point to messaging
- Admin → Messages lists real flagged messages; "Messages" removed from the employer Soon list

## 2026-11-03 — Seeker matches + AI candidate search
- /candidate/matches loads seeker_job_matches: tier badge, reason chips (max 3), salary, Featured badge, Save button; empty-profile resume banner and empty state
- Seeker dashboard recommended jobs show the MatchBadge and first reason; stale "coming soon" copy removed
- /employer/candidates: plain-words AI search (candidate-search function) at 2+ chars, Enter or 600 ms debounce; empty box keeps the browse list; locked state unchanged

## 2026-11-03 — Match tiers instead of scores
- employer_job_matches now returns tier (strong/good/potential); score removed from the matching types
- Suggested candidates show the MatchBadge (Strong/Good/Potential Match) plus up to 4 reason chips; search results show no badge
- Helper line added above the Suggested list; no % or number scores anywhere in employer screens

## 2026-11-03 — AI candidate matches page
- /employer/matches is live: live-job cards with match counts (sorted highest first), See matches, empty state, link to candidate search
- Your jobs: "Suggested candidates" link under View live job and in the row menu; 0-applicant counts are now clickable
- Applicants job filter lists all employer jobs, not only ones with applicants
- Employer dashboard gains a Suggested candidates card with the total across live jobs

## 2026-11-02 — Employer matching, candidate search and invites
- Employer job view gains a "Suggested candidates" tab (live jobs only) with match scores, reasons and Invite to apply
- /employer/candidates is real: gated by can_search_candidates, keyword/location/field/experience filters, 20-per-page paging, invite dialog with live-job picker
- New /candidate/invites page with status chips, employer message quotes, apply/decline actions; nav badge and dashboard banner for new invites
- Profile privacy text explains exactly what employers see before an application
- RPC errors shown as-is; no candidate data in URLs; signed-in flows unverified (external Supabase session)

## 2026-11-02 — Real resume reading
- Profile page reads the uploaded resume via the resume-parse function, with progress, friendly errors and Try again
- New editable "Experience & skills" card (summary, skills, titles, experience, education, languages, certifications) saved with the profile
- "Read my resume again" link, Last read date, stale-processing treated as failed; resume Soon labels removed
- Employer applicant panel shows the seeker's parsed summary, skills, experience and education above the resume

## 2026-11-02 — Email-code sign-in
- Default six-digit email sign-in; password sign-in and recovery retained.
- Password-free signup reuses profiles and assigns only missing database roles.
- Shared verification screen with paste, automatic verification and 60-second resend delay.
- Optional-password settings for job seekers, employers and admins; email reauthentication supported.
- 22 tests and mocked desktop/phone flows pass; real email delivery and authenticated accounts remain unverified; frontend only.

## 2026-11-02 — Final job-list performance
- Card-only public/saved/recommended reads; no list expiry timestamps.
- One public_job_counts RPC shared for five minutes; removed row-count scanning.
- Detail hover waits 150ms and runs one at a time; fresh Home cards reused for unfiltered browse.
- Measured signed-out Home → Jobs → scroll → three jobs → back: 8 API requests; no database changes.

## 2026-11-02 — Original home artwork
- Replaced redesigned illustration with the user's supplied image.
- Removed outer checkerboard; preserved the teal shape and original three cards.

## 2026-11-02 — Home illustration
- Added transparent artwork with a teal shape behind the job seeker and three floating cards.
- Cards show NY & NJ communities, email alerts and free posting; no invented statistics.

## 2026-11-02 — Preview hook recovery
- Root updates remount after auth-hook migrations instead of preserving an obsolete hook sequence.
- Job-detail hooks moved into a named route component; no database changes.

## 2026-11-02 — Performance pass
- Root session provider replaces repeated user checks; roles/profile cached per session.
- Dashboard and applicant summaries share RPC requests; independent reads run in parallel.
- User/parameter-scoped caches; no cross-route placeholders or invented loading totals.
- Kept code preloading, progress feedback and 60-second data freshness.
- Public repeat navigation 0.54–0.72s with zero API requests; signed-in estimates documented; no database changes.

## 2026-11-02 — Audit fixes
- Applicant viewing no longer changes status; Viewed dot and job-filtered tab counts.
- Featured-first public lists, keyword clearing and three search sorts.
- Alert links open account alerts or focus the public email alert box.
- Inline free salary checks, printable billing receipts and click-only 60-second resume links.
- Removed stale paid notice; corrected greeting, spacing and singular counts; no database changes.

## 2026-11-02 — Real-data-only cleanup
- Seeker and employer dashboards use existing RPCs; real save/unsave hearts and own saved-job lists.
- Mock matches, messages, WhatsApp verification and interviews replaced by recommendations or Soon states.
- Resume uploads stay real; simulated AI reading/building is Coming soon; admin interview settings retained.
- Public counts exclude samples; fake claims removed from text and artwork; disconnected admin tables retired.
- Inventory recorded in docs/sample-data-inventory.md; no database changes.
- 152 tests passed; public phone layouts and signed-out Save checked; authenticated checks unavailable.

## 2026-11-01 — Google Jobs SEO + sign-out cleanup
- Job pages now output JobPosting JSON-LD (title, description, dates, employment type, company, address, salary when shown, remote fields, directApply); sample and non-live jobs output none.
- Job page titles are now "Title – Company – City, ST | JobsAnytime" with a 155-character description.
- New SEO_INDEXING flag (off): every page is noindex/nofollow and robots.txt blocks all crawlers until launch; launch robots content ready in src/config/seo.ts.
- Sign-out and account switch now cancel in-flight requests, clear private caches and user-specific localStorage; any 401/expired-JWT refreshes the session once and retries, then signs out cleanly with a "session expired" toast.

## 2026-11-01 — Job alerts connected to the backend
- Job page "Get alerts for jobs like this" box now creates real email alerts (Daily/Instant, email only, WhatsApp coming soon note, account email prefilled when signed in).
- Jobs search page: "Get these jobs by email" button creates an alert from the current category + location filters; /jobs now accepts ?market= (used by the daily email's "See all matching jobs" link).
- New public pages /alerts/confirm and /alerts/unsubscribe handle the email links, signed out.
- Candidate Job alerts page lists real alerts with Daily/Instant switch, delete with confirmation, last-sent time, a create form and an empty state.

## 2026-11-01 — Hero image transparent background
- Hero artwork background removed so it floats on the page gradient; teal arch, man and all three info cards kept intact.

## 2026-11-01 — New hero image
- Home hero right image replaced with the uploaded job-search artwork (12,000+ WhatsApp seekers, job alert card, 3x faster hiring); resized to 1224px and compressed.

## 2026-11-01 — Site palette matches logo
- Buttons, links, highlights, focus rings, match pills, charts and sidebar accents now use the logo teal #3D9FBA family; hero photo backdrop recolored to match.

## 2026-11-01 — Logo recolor
- Logo, app icon, share preview and manifest color switched to brand teal #3D9FBA; white pin/wording kept for dark surfaces.

## 2026-11-01 — New brand logo
- Uploaded JobsAnytime logo now used site-wide: transparent background, blue version on light surfaces, white version on dark (footer, dashboard sidebar).
- New app icon (pin-and-tie mark on brand blue) for browser tab, home screen and manifest; share preview image rebuilt with the real logo.

## 2026-10-31 — Sharing & mobile polish
- New link preview image and titles/descriptions site-wide; job pages share "Title · Company" and "City, ST · salary/type".
- New app icon set (16/32/180/192/512) and home-screen manifest in brand blue.
- Phone check at 375px: no sideways scroll; small buttons (share, password eye, area chips, filters, paging) now 44px.

## 2026-10-31 (payment confirmation fix and job progress)
- Receipt matches the nested job/paid_at response; already-paid confirmations succeed without an email field.
- Pending confirmations retry; paid session rows provide a fallback after confirmation errors.
- Shared Draft/Paid/In review/Live tracker on receipts, jobs and editing; clear special states and live links.
- Your jobs has counted status tabs, review previews and a three-second just-paid highlight. No database changes.

## 2026-10-31 (AI writer review polish)
- Returned adjustment notices appear under the generated banner and stay in saved drafts.
- AI city/state now stay selected in Job location; typed changes also autosave.
- Optional Responsibilities/Requirements/Benefits collapse behind one link. No database changes.

## 2026-10-31 (payment results and job changes)
- New success/canceled pages; receipt, six confirmation attempts, retry and support contact; legacy Stripe returns redirect.
- Printable receipt includes actual payment totals and test-mode notice; cancellation keeps the draft and restarts its saved plan.
- Rejected posts show Needs changes and the reason; edit and resubmit keeps paid jobs paid.
- Admin rejection reason chips and confirmed Close permanently action; paid badges in both review lists. No database changes.

## 2026-10-31 (unsaved form recovery)
- Post/Edit job autosave all text and selections after 500ms; restore steps and offer Discard; drafts expire after 7 days.
- AI output saves immediately with five undo versions; saving hints and pending-change exit warnings.
- Application notes recover per user/job; successful saves clear drafts; Stripe drafts remain until confirmed payment.
- No files stored locally; blocked storage keeps forms usable. No database changes.

## 2026-10-31 (Stripe checkout for paid posts, test mode)
- Standard ($89) and Featured ($149) are live: "Continue to secure payment" saves the draft and opens Stripe checkout; test-card notice shown while in test mode. Pack credit and Monthly plan stay Coming soon.
- Return handling on Your jobs: success confirms the payment (retries every 2s, up to 5 times) and shows "Payment received. Your job is now waiting for approval."; canceled shows a toast with a Pay now button.
- Unpaid paid drafts get a Pay & submit button; paid jobs show a Paid · Featured/Standard badge; rejected paid jobs resubmit for review without paying again.
- Billing page lists real payments (job, amount, Paid/Pending/Expired/Failed); admin review shows Paid · Featured $149 / Free badges.
- Featured badge on job cards and the job page; featured jobs sort above standard/free in lists and Home. Edit form loads hidden salaries via job_hidden_salary. No database changes.

## 2026-10-31 (demo-safe employer cleanup)
- Paid posting options show Coming soon; no invented credits; paid jobs save as drafts until payments launch.
- Free post benefits list only current features; removed prescreening prompt.
- Six employer destinations show Soon pages instead of demo data; removed dashboard mock matches and balances.
- Bell count uses only real new applicants; zero shows no badge. No database changes.

## 2026-10-31 (upload & AI feedback)
- Uploads (resume, logo) use XHR with real progress %, file name, cancel, and Processing → Uploaded states; resume box supports drag-and-drop; type/size validated before upload.
- AI actions (Generate, rewrite pills) show a branded loader easing to 90% with rotating step messages; filled fields flash on success.
- Signup requires Full name (saved to the profile after email confirmation); Apply dialog asks for a missing name and offers phone + "Share my phone number".
- Toasts stay 4s and are dismissible; relative times show the full date on hover. No database changes.

## 2026-10-31 (employer applicants)
- New Applicants page (/employer/applicants) on the employer_applicants RPC: status tabs with counts, job filter, name/email search.
- Wide applicant panel: details, status buttons (confirm before Interview/Hired/Not a fit emails), inline resume (PDF viewer, DOCX via mammoth + DOMPurify), Prev/Next with arrow keys; opening a New application marks it Reviewed.
- Your jobs shows "N applicants · M new" badges; dashboard gets a New applicants card; sidebar Applicants item with New count.
- Panels/widgets wrapped in error boundaries; sheet focus-restore crash guarded; global cursor:pointer/not-allowed and focus-visible outlines. No database changes.

## 2026-10-31 (sample listings)
- Real jobs precede samples in public lists and Home, including location top-ups.
- Small grey Sample badges; disabled "Sample listing – applications closed" button on sample details.
- Updated public cache version so old ordering is not restored. No database changes.

## 2026-10-31 (navigation speed)
- Immediate 3px green progress bar; route-shaped skeletons; nonblocking 150ms page fade.
- Idle and hover/touch code preloading; job-detail and Home jobs-list prefetch.
- Shared 60s/10m caching; public-only 30m persistence; private cache cleared across accounts; related updates refresh.
- Self-hosted Figtree preload with swap; fixed-size lazy logos.
- 23 tests passed; slow-3G checks covered 16 signed-out destinations with visible content or skeletons; bundle and signed-in limitations documented in performance.md. No database changes.

## 2026-10-30 (motion polish)
- Fixed a blank preview after adding the animation library (it now loads together with React).
- Pages fade in with an 8px rise; job and stat cards stagger in 40ms apart and lift 2px on hover.
- Buttons press to 0.98; badges change color smoothly; skeletons shimmer; dialogs scale from 0.98.
- Success toasts show an animated check (post job, apply, applicant status).
- Phone menu slides in from the side; job page has a sticky Apply bar on phones.

## 2026-10-30 (job sharing)
- Every job can be shared: "Share on WhatsApp" opens a prefilled message (bold title, company, city/state, salary line, apply link), "Copy link" copies the job URL with a "Link copied" toast.
- Phones with a share sheet also get "More…" using the native sheet; desktop shows only WhatsApp and copy.
- Share is on the job page (next to Apply) and in the job card "…" menu; employers can share their own active jobs from My jobs.
- No database changes.

## 2026-10-30 (admin dashboard)
- Admin home now uses real stats: stat cards, 30-day activity chart, approval queue, recent applications, top categories.
- "Include sample jobs" toggle; auto-refresh every 60s and after approve/reject.
- /admin/jobs?status=pending opens the approval filter.

## 2026-10-30 (writer warm-up)
- Opening Post a job now quietly pings the AI writer once, so the first "Generate" answers faster.
- The ping's result and any error are ignored; the form is untouched.

## 2026-10-30 (rich description)
- Job description in Post a job and Edit job is now a rich text editor (bold, italic, numbered and bullet lists); pasted styles are stripped.
- "AI rewrite" pills (Shorten, Elaborate, Polish, Bullet Points) with spinner, shimmer, toast on error and a 10-second Undo.
- Old plain-text descriptions convert to lists/bold on load and on display; display is sanitized to safe tags only.
- Page descriptions and snippets use plain text, about 160 characters.

## 2026-10-30
- One shared salary format by period ("$20 – $24 / hour", "$48K – $60K / year", "From …", "Salary not disclosed").
- Empty Responsibilities/Requirements/Benefits are hidden on Preview.

## 2026-10-30
- Post a job: "Generate from description" now calls the AI job writer and prefills the form; keyword matching kept only as a fallback.

## 2026-10-30
- Home page featured jobs now read live jobs from the database (featured first, then newest; Sample tag; location filter kept).

## 2026-10-30 (Security follow-ups)
- Public job and company pages request only the approved columns (never owner_id or created_by).
- Resume links now last 60 seconds, made fresh on each "Open resume".
- Admin user lists: Active/Suspended filter and search cover every page; no 500 cap.
- Filter counts and employer dashboard numbers no longer stop at 1,000 jobs.

## 2026-10-30 (Admin on real data)
- Admin Jobs: real approval queue (Approve, Reject with reason), search/filter all jobs, Sample tag, Close, Delete.
- Admin Candidates and Employers: real lists, search, details, Suspend / Unsuspend.
- Admin Applications and Audit log read the database.
- Overview: real "Needs attention" counts and a Sample data card (type DELETE to remove it all).

## 2026-10-30 (Candidate side + public jobs on real data)
- Jobs list, job page, category, location and company pages read live jobs from the database (20 per page, search, filters).
- Sample jobs show the Sample tag and "Sample listing, applications closed".
- Candidate profile saves for real; resume uploads (PDF/Word, 5 MB).
- One-tap Apply with saved profile and resume; "Applied" when already applied; signed-out visitors go to sign-in and come back.
- My applications shows real applications with live status.

## 2026-10-30 (Employer side on real data)
- Company profile saves to the database; logo uploads to the logos bucket.
- Post a job saves a real job: free → "Submitted for review", paid → draft (payment coming soon); open free post → saved as draft.
- Your jobs: real list with statuses, edit, pause/resume, close, delete (Close offered when there are applicants).
- Applicants per job: real, newest first, status saved, resume opens with a 10-minute link.
- Dashboard numbers come from real data; AI matches, billing and plan box still sample.

## 2026-10-30 (Password rule)
- Sign up and reset-password show "At least 8 characters, with letters and numbers" under the password field
- Both forms check the rule with zod before sending; a weak password shows "Use at least 8 characters with letters and numbers."
- A weak_password reply from the database now shows the same wording

## 2026-10-30 (Smooth motion)
- Submit buttons show a spinner and loading text, and are disabled while working
- Pages fade in with a slight rise; sign-up steps slide forward with a 1-2-3 indicator
- Animated envelope on "Check your email"; short success check after role and company setup
- Sign out shows "Signing you out…", lands on home with a toast
- Skeleton placeholders while pages load; one toast style (bottom center on phones, top right on desktop)

## 2026-10-30 (Signup subtitle)
- Signup subtitle now reads "Create your account in seconds."

## 2026-10-30
- Fixed build: added missing database library package.

## 2026-10-30 (Resume size limit)
- Resume uploads in the data layer now allow 5 MB, matching storage
- Logos stay at 2 MB; no other changes

## 2026-10-30 (Real sign-in)
- Real sign up (email confirmation), sign in, sign out, forgot and reset password
- New "What brings you here?" and "Set up your company" steps
- Candidate, employer and admin areas need the matching role from the database
- Paused accounts see a notice and can't post or apply
- Pages inside still use sample data

## 2026-10-30 (Data layer)
- Added typed data layer in src/lib/db (profiles, companies, jobs, applications, admin, storage)
- Added friendly database error messages and a reusable Sample tag
- No page or database changes

## 2026-10-30 (Sample-data owner rule noted)
- Sample companies have owner_id = null; a missing owner is normal for is_demo companies
- Confirmed read-only: 6 sample companies and 20 sample jobs are in the database with is_demo = true
- No site or database changes

## 2026-10-30 (Sample data file)
- Added seed/demo-data.json: the 6 sample companies and 20 sample jobs from the public site
- No site or database changes

## 2026-10-30 (Backend rules recorded)
- Saved the client's backend security rules and database contract as standing project rules
- Sample-data rules noted: is_demo is read-only; sample jobs can't receive applications; admin count/delete functions
- No site changes


## 2026-10-30 (Hero image swap)
- Home hero now uses the transparent cutout graphic (man, laptop, WhatsApp cards) over the page background
- Old framed photo removed from the hero; blends cleanly on desktop and phone

## 2026-10-30 (Oct 24 price ladder)
- New prices: Free post, Standard $89, Featured $149, 3-post pack $225; Employer Monthly $199, Recruiter Pro $399, Recruiter Agency $799
- Old packs, Single Job Daily, Recruiter plan and interview top-ups removed; add-ons $60 / $35
- Prescreening uses interview allowances with overflow prices and a spending limit
- Only Recruiter Agency unlocks candidate search; all prices editable in Admin → Pricing

## 2026-10-30 (Oct 24 front-end review)
- Home: "Hiring Just Got Easier.", honest coverage wording, one real number, testimonials removed, example labels
- No prices on public pages; /pricing redirects to /employers; "Post your job free"
- Jobs: location dropdown, only areas with jobs, top 6 + Show more
- Signup asks for email only, then "What brings you here?" with Skip

## 2026-10-30 (Hero graphic)
- Home page hero now shows the supplied graphic (man with laptop, WhatsApp alert cards) on the right
- Removed the old stock photo, its arch backdrop and the extra "Strong Match" card — the new graphic carries its own cards

## 2026-10-15 (Shared alert preferences)
- WhatsApp alerts preferences now ask "Which jobs should we send you?" with category and location pickers
- Job alerts and WhatsApp alerts share the same categories and locations — changing one updates the other

## 2026-10-15 (Cleanup)
- Jobs page and footer now say "Jewish communities nationwide"
- Notification uses "Strong match" instead of a percentage
- Postponed: Team, Candidate access log, Companies that contacted me — hidden from menus and pages; seat counts removed

## 2026-10-15 (Prescreening)
- Employer: Prescreening per job (Off / Written / AI interview), up to 5 questions, Suggest with AI, credits and spending limit
- Candidate: step-by-step interview with consent, device check, read-aloud questions, 1 retake, AI follow-up
- Employer review: match level, scorecard, transcript, AI summary, compare 2–4
- Admin /admin/prescreening: prices, limits, retention, usage, interviews

## 2026-10-15 (AI Recruit)
- Recruit: editable AI criteria chips and "Found 24 candidates" summary
- Review list with tiers, reasons, checkboxes and Select all Strong
- Outreach template with variables; in-app, email or WhatsApp (opted-in only)
- Replies in Messages; Contacted → Replied → Interview → Hired / Not a fit; funnel stats
- "Find candidates with AI Recruit" on Your jobs

## 2026-10-15
- WhatsApp alerts: message-us-first activation (JOIN code, 3 steps, copy-code fallback)
- WhatsApp preferences: categories, locations, instant/daily, Shabbos pause, pause 1 week, stop
- Profile: Alert channels with verified phone; SMS coming soon
- Admin alerts: WhatsApp status, opted-in, last alert, eligible, status filters

## 2026-10-15 (new pricing)
- Old prices and plans removed ($100/$82, "Save 18%", $69 renew, Starter/Growth/Agency, Basic/Pro/Recruit); one plans list now holds every price.
- New: job packs (1/$75, 2/$125, 5/$225) and monthly plans Single Job Daily ($325 flexible / $299 auto) and Recruiter ($475 / $425).
- Post a job: Use a credit / Buy a pack / Monthly plan, order summary, required terms checkbox, success screen; Renew uses a credit or plan post.
- New /pricing page (linked in header, footer, employers page); credit and daily-post counters on dashboard and Your jobs.
- Signup asks company or agency; agencies get a Clients page and "Hiring for" with "Keep client confidential".

## 2026-10-15 (job categories)
- One shared list of 31 categories with subcategories and keywords; every page and all sample jobs use it.
- Post a job: searchable category picker, "AI suggested" category with 2 alternatives, neutral title, "Describe the job type" for Other.
- Job search: category, subcategory (with counts), employment type, work arrangement, location + distance; saved in the link.
- New All categories page, category/subcategory job pages, Popular categories on home.
- Admin Categories page; candidates pick preferred categories, used as a match reason.

## 2026-10-15 (home page refinements)
- Home: stats block replaced by one trust line; "Jobs near you" location bar (search, Use my location, quick chips), remembered and used on Jobs page.
- Featured jobs follow the chosen area (30-mile radius, "Featured nationwide" fill, 6 desktop / 4 mobile).
- Compact three-line job card everywhere; Jobs page shows two columns on wide screens.
- Match section is now a product demo (candidate ↔ job, top candidates, WhatsApp/email alert); Browse by location shows 4 popular areas.
- Tighter mobile spacing on the home page.

## 2026-10-11 (job lifecycle, team, privacy, billing states)
- Your jobs: Pending/Active/Paused/Closed/Expired badges, expiry dates and Renew; admin Pending approval filter + Reject.
- New pages: employer Team, candidate Companies that contacted me, admin Candidate access, invoice receipt.
- Candidate phone/email privacy switch; employer cards and profiles respect it.
- Billing: failed-payment and paused banners with preview-only demo switch; admin employer usage vs limits.
- Checkout: optional "Feature this job" add-on priced from a central plans config.

## 2026-10-11 (mobile pricing cards)

- Billing feature-comparison table now shows as stacked per-plan cards on phones (below 768px); no sideways scrolling anywhere pricing appears.
- Tracker updated: P-029 note.

## 2026-10-11 (nationwide wording)

- Replaced all NY/NJ and tristate wording with "Jewish communities nationwide" across pages, titles and share tags.
- Home stats now read "80+ communities nationwide"; auth footer and WhatsApp mock header updated.
- Job search, signup, employers, candidate and admin pages use nationwide wording.
- Real place names (job locations, "Tri-State HVAC" company name) unchanged.

## 2026-10-11 (home page wording)

- Home page title and description now say "Jewish Communities Nationwide" instead of NY/NJ tristate.
- Home page share title and share description use the same nationwide wording.

## 2026-10-11 (branding)

- New JA favicon set, app manifest and 1200x630 share image.
- Site title, description and share tags now use JobsAnytime branding.
- Removed builder-platform mentions from site tags, README and package name.

## 2026-10-11 (update)

- Job page: one-tap apply with profile, resume choice, note and success screen; button turns to Applied.
- Your jobs: Delete action with confirmation and toast.
- Your jobs: click application count to open applicants with status and profile drawer.
- Phone (375px): admin tables become cards, pop-ups fit the screen.

## 2026-10-11

- Public site: home page, job search with filters, job and company pages, employer page, and an All locations page with jobs for each location.
- Sign-in pages: signup with job seeker / employer choice, login and forgot password (not connected to real accounts).
- Candidate area: dashboard with Your Matches (Strong / Good / Potential), applications, saved jobs, resume with profile visibility, alerts, WhatsApp, messages and profile.
- Employer area: dashboard, Your jobs, AI job creator with address autocomplete, matches, AI candidate search, messages, Recruit, company profile and billing.
- Job posting checkout: one-time $100 or Recurring Plan at $82 every 30 days, with cancel flow.
- Admin console: overview, user, job and content moderation, Reports, Messages, Sensitive information, Audit log, Pricing, Markets and Analytics.
- 80 JobsAnytime locations, grouped by state, with automatic matching of job addresses.
- Shared design system (Figtree, blue palette), reusable cards and layouts, typed mock data.
- Everything runs on sample data only; changes reset when the page reloads.

## 2026-11-06
- Job posts: experience level, require-resume switch and optional applications email (also in Edit job)
- Public job cards and job page show an experience chip; Jobs filters gained Experience level
- Apply: jobs that require a resume show an Upload resume link instead of Apply
- Candidate cards: green Active badge and education; new candidate detail with Previous/Next and a Find more card
- Signup: Just exploring option goes straight to browsing jobs
- WhatsApp chat button on public pages, hidden until a number is configured
