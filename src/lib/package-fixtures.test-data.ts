import { applyIncludes, applyPlans, applyPrices } from "@/config/plans";

// Representative server rows, kept only in tests, never used as app defaults.
export function hydratePackageFixtures() {
  const prices = [
    { key: "post_standard", label: "Blast", cents: 8900, interviews_included: 150, includes: ["Server Blast feature"] },
    { key: "post_featured", label: "Advanced", cents: 14900, interviews_included: 275, includes: ["Server Advanced feature"] },
    { key: "pack_3", label: "Blast 3-pack", cents: 22500, quantity: 3, includes: ["3 Blast posts"] },
    { key: "employer_monthly", label: "Employer Monthly", cents: 19900 },
    { key: "recruiter_pro", label: "Agency", cents: 45000 },
    { key: "recruiter_agency", label: "Premium", cents: 79900 },
    { key: "addon_featured_upgrade", label: "Upgrade to Advanced", cents: 6000 },
    { key: "addon_whatsapp_round", label: "Extra WhatsApp round", cents: 3500 },
    { key: "extra_video_5", label: "Extra interviews", cents: 500 },
    { key: "overage_voice", label: "Voice", cents: 50 },
    { key: "overage_video", label: "Video", cents: 100 },
  ];
  applyPrices(prices); applyIncludes(prices);
  applyPlans([
    { key: "employer_monthly", label: "Employer Monthly", max_active_posts: 4, interviews_included: 100, whatsapp_jobs_per_day: null, trial_days: 0, verified_only: false, features: ["Monthly feature"] },
    { key: "recruiter_pro", label: "Agency", max_active_posts: null, interviews_included: 500, whatsapp_jobs_per_day: 2, trial_days: 7, verified_only: true, features: ["Agency feature"] },
    { key: "recruiter_agency", label: "Premium", max_active_posts: null, interviews_included: 1000, whatsapp_jobs_per_day: 3, trial_days: 7, verified_only: true, features: ["Premium feature"] },
  ]);
}