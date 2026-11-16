/**
 * Job categories — the single source of truth. Shaped like a future database
 * table: stable ids/slugs, sortOrder, active and popular flags.
 */
import {
  Baby, BookOpen, Briefcase, Building2, Calculator, Car, ChefHat, ClipboardList, Code2, Factory, FlaskConical,
  Hammer, HandHeart, Headphones, HeartPulse, Home, Landmark, Megaphone, MoreHorizontal, Music, Palette, Ruler,
  Scale, ShoppingBag, Sparkle, Stethoscope, TrendingUp, Truck, Users, GraduationCap, Dog, PawPrint, Wrench, Plane, Shirt, Leaf, Camera, Globe, type LucideIcon,
} from "lucide-react";
import { useSyncExternalStore } from "react";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

export const ICONS: Record<string, LucideIcon> = { Baby, BookOpen, Briefcase, Building2, Calculator, Car, ChefHat, ClipboardList, Code2, Factory, FlaskConical, Hammer, HandHeart, Headphones, HeartPulse, Home, Landmark, Megaphone, MoreHorizontal, Music, Palette, Ruler, Scale, ShoppingBag, Sparkle, Stethoscope, TrendingUp, Truck, Users, GraduationCap, Dog, PawPrint, Wrench, Plane, Shirt, Leaf, Camera, Globe };
export const categoryIcon = (name: string) => ICONS[name] ?? Briefcase;

export interface Subcategory { id: string; slug: string; name: string; keywords: string[] }
export interface Category {
  id: string; slug: string; name: string; icon: LucideIcon; popular: boolean; sortOrder: number; active: boolean;
  keywords: string[]; subcategories: Subcategory[];
}

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// "Category | icon | popular | category keywords" then "Sub: kw, kw, kw"
type Raw = [string, LucideIcon, boolean, string, string[]];
const raw: Raw[] = [
  ["Office & Clerical", ClipboardList, true, "office, clerical, admin", [
    "Administrative Assistant: admin, assistant, filing, scheduling", "Receptionist / Front Desk: receptionist, front desk, phones, greet",
    "Office Manager: office manager, operations, vendors, office", "Data Entry: data entry, typing, spreadsheets, records",
    "Executive / Personal Assistant: executive assistant, personal assistant, calendar, travel", "Secretary: secretary, correspondence, minutes, filing"]],
  ["Sales & Business Development", TrendingUp, false, "sales, business development", [
    "Inside Sales: inside sales, phone sales, leads, quota", "Outside Sales: outside sales, territory, field sales, clients",
    "Account Manager: account manager, accounts, renewals, clients", "Business Development: business development, partnerships, growth, deals",
    "Sales Manager: sales manager, sales team, targets, pipeline"]],
  ["Retail & Showroom Sales", ShoppingBag, true, "retail, showroom, store", [
    "Showroom Sales: showroom, furniture, lighting, sales floor", "Retail Associate: retail, store associate, customers, register",
    "Cashier: cashier, register, checkout, POS", "Store Manager: store manager, retail manager, staff, store",
    "Stock & Merchandising: stock, merchandising, shelves, displays"]],
  ["Marketing & Advertising", Megaphone, false, "marketing, advertising", [
    "Digital Marketing: digital marketing, email marketing, campaigns, online", "Social Media: social media, instagram, content, posts",
    "SEO & Paid Ads: seo, google ads, ppc, paid ads", "Content Marketing: content, blog, copy, newsletter",
    "Marketing Manager: marketing manager, brand, strategy, marketing"]],
  ["Customer Service & Call Center", Headphones, true, "customer service, call center", [
    "Customer Service Rep: customer service, support, phones, customers", "Call Center Agent: call center, inbound, outbound, phones",
    "Customer Success: customer success, onboarding, retention, accounts", "Order Processing: order processing, orders, fulfillment, invoices"]],
  ["HR & Recruiting", Users, false, "hr, human resources, recruiting", [
    "HR Generalist: hr generalist, human resources, benefits, policies", "HR Assistant: hr assistant, onboarding, personnel files, hr",
    "Recruiter: recruiter, recruiting, hiring, sourcing", "Training: training, trainer, learning, onboarding"]],
  ["Accounting, Bookkeeping & Payroll", Calculator, true, "accounting, bookkeeping, payroll, finance", [
    "Bookkeeper: bookkeeper, bookkeeping, quickbooks, ledger", "Accountant / CPA: accountant, cpa, audit, financial statements",
    "Payroll: payroll, adp, paychecks, timesheets", "Accounts Payable / Receivable: accounts payable, accounts receivable, ap, ar, invoices",
    "Billing: billing, invoices, collections, statements", "Tax Preparer: tax, tax preparer, returns, irs"]],
  ["Insurance & Banking", Landmark, false, "insurance, banking, finance", [
    "Insurance Agent: insurance agent, policies, life insurance, brokerage", "Claims: claims, adjuster, claim, insurance",
    "Underwriting: underwriting, underwriter, risk, credit", "Bank Teller: teller, bank, deposits, branch",
    "Loan / Mortgage Officer: loan officer, mortgage, lending, loans", "Financial Analyst: financial analyst, credit analyst, analysis, models, finance"]],
  ["Real Estate & Property Management", Building2, false, "real estate, property", [
    "Real Estate Agent: real estate agent, realtor, listings, buyers", "Property Manager: property manager, asset manager, multifamily, tenants, buildings",
    "Leasing: leasing, rentals, apartments, tenants", "Building Super / Maintenance: super, superintendent, building maintenance, repairs"]],
  ["Executive & Project Management", Briefcase, false, "executive, management, project", [
    "Executive / Director: director, executive, vp, leadership", "Operations Manager: operations manager, operations, processes, logistics",
    "General Manager: general manager, gm, business, profit", "Project Manager: project manager, project management, timelines, scheduling coordinator"]],
  ["Legal & Compliance", Scale, false, "legal, law, compliance", [
    "Paralegal: paralegal, legal research, filings, cases", "Legal Assistant: legal assistant, law firm, documents, legal",
    "Attorney: attorney, lawyer, counsel, law", "Compliance: compliance, regulations, audit, policy"]],
  ["Technology, IT, Data & AI", Code2, false, "technology, it, tech, software, data", [
    "Software Development: software, developer, engineer, frontend, react", "IT Support / Help Desk: it support, help desk, computers, tech support",
    "Networks & Systems: network, systems, sysadmin, servers", "Data & Analytics: data analyst, analytics, sql, dashboards, inventory analyst",
    "AI & Machine Learning: ai, machine learning, ml, models"]],
  ["Engineering & Architecture", Ruler, false, "engineering, architecture", [
    "Civil: civil engineer, civil, site, structures", "Mechanical: mechanical engineer, mechanical, hvac design, machines",
    "Electrical Engineering: electrical engineer, circuits, power, electrical design", "Architecture: architect, architecture, buildings, design",
    "Drafting / CAD: drafting, cad, autocad, drawings, estimator"]],
  ["Healthcare & Nursing", HeartPulse, true, "healthcare, nursing, medical", [
    "Registered Nurse: registered nurse, rn, nurse, patients", "LPN / CNA: lpn, cna, nursing assistant, patient care",
    "Therapy (PT / OT / Speech): physical therapy, occupational therapy, speech therapy, pt, ot", "ABA / Behavior Therapy: aba, behavior therapy, rbt, autism",
    "Pharmacy: pharmacy, pharmacist, pharmacy tech, prescriptions", "Physician / PA / NP: physician, doctor, physician assistant, nurse practitioner"]],
  ["Medical Office & Healthcare Support", Stethoscope, false, "medical office, healthcare support", [
    "Medical Receptionist: medical receptionist, patient scheduling, front desk, clinic", "Medical Billing & Coding: medical billing, coding, claims, insurance billing",
    "Medical Assistant: medical assistant, vitals, clinic, exam room", "Dental Office: dental, dentist, dental assistant, hygienist"]],
  ["Home Care & Personal Care", HandHeart, true, "home care, personal care", [
    "Home Health Aide: home health aide, hha, home care, patients", "Personal Care Aide: personal care aide, pca, daily living, care",
    "Companion: companion, companionship, seniors, errands", "Elder Care: elder care, seniors, elderly, caregiver"]],
  ["Childcare & Babysitting", Baby, true, "childcare, babysitting, kids", [
    "Babysitter: babysitter, babysitting, kids, evenings", "Nanny: nanny, full-time childcare, children, family",
    "Daycare / Playgroup: daycare, playgroup, toddlers, preschool", "Mother's Helper: mother's helper, helper, kids, household"]],
  ["Education & Teaching", GraduationCap, true, "education, teaching, school", [
    "Teacher: teacher, elementary, classroom, lessons", "Teaching Assistant: teaching assistant, aide, classroom support, para",
    "Special Education / SEIT: special education, seit, iep, special needs aide", "Tutoring: tutor, tutoring, homework, test prep",
    "Early Childhood: early childhood, pre-k, preschool teacher, nursery", "School Administration: school office, school administration, principal, registrar"]],
  ["Jewish Education & Religious Services", BookOpen, true, "jewish education, religious, judaic", [
    "Rebbe / Melamed: rebbe, melamed, cheder, yeshiva", "Morah / Judaic Studies: morah, judaic studies, limudei kodesh, bais yaakov",
    "Kashrus / Mashgiach: kashrus, mashgiach, kosher supervision, hechsher", "Sofer / Scribe: sofer, scribe, sta\"m, mezuzos",
    "Shul Staff: shul, gabbai, synagogue, shamash", "Mikvah Attendant: mikvah, attendant, balanit, mikvah staff"]],
  ["Social Services & Nonprofit", HandHeart, false, "social services, nonprofit", [
    "Social Worker: social worker, lmsw, lcsw, counseling", "Case Manager: case manager, case management, clients, services",
    "Program Coordinator: program coordinator, programs, events, nonprofit", "Fundraising / Development: fundraising, development, donors, grants"]],
  ["Food Service, Hospitality & Catering", ChefHat, true, "food, hospitality, catering, restaurant", [
    "Cook / Chef: cook, chef, kitchen, line cook", "Kitchen Staff: kitchen staff, prep, dishwasher, kitchen",
    "Catering: catering, caterer, events, simchas", "Server: server, waiter, waitress, waitstaff",
    "Bakery: bakery, baker, pastry, bread", "Hotel & Hospitality: hotel, hospitality, front desk, guests"]],
  ["Cleaning & Housekeeping", Home, false, "cleaning, housekeeping", [
    "Housekeeper: housekeeper, cleaning lady, home cleaning, house", "Commercial Cleaning: commercial cleaning, office cleaning, cleaner, crew",
    "Janitor: janitor, custodian, janitorial, building"]],
  ["Driving & Transportation", Truck, true, "driving, transportation, driver", [
    "Delivery Driver: delivery driver, delivery, van, routes", "CDL / Truck Driver: cdl, truck driver, box truck, class a",
    "Bus / Van Driver: bus driver, van driver, school bus, passengers", "Car Service: car service, chauffeur, taxi, rides",
    "Dispatcher: dispatcher, dispatch, routes, drivers"]],
  ["Warehouse & Manufacturing", Factory, true, "warehouse, manufacturing", [
    "Warehouse Associate: warehouse, warehouse associate, warehouse supervisor, loading", "Picker / Packer: picker, packer, picking, packing",
    "Forklift Operator: forklift, reach truck, pallet jack, operator", "Production / Assembly: production, assembly, factory, line worker",
    "Shipping & Receiving: shipping, receiving, freight, dock", "Inventory: inventory, stock count, cycle count, inventory control"]],
  ["Construction & Skilled Trades", Hammer, false, "construction, trades, skilled trades", [
    "Electrical: electrician, electrical, wiring, panels", "Plumbing: plumber, plumbing, pipes, fixtures",
    "HVAC: hvac, heating, air conditioning, refrigeration", "Carpentry: carpenter, carpentry, finish carpenter, millwork, woodwork",
    "Painting: painter, painting, drywall, finishing", "General Construction: construction, laborer, general contractor, renovation",
    "Handyman / Maintenance: handyman, maintenance, repairs, fix", "Foreman / Supervisor: foreman, site supervisor, construction project manager, crew lead"]],
  ["Automotive", Car, false, "automotive, auto, cars", [
    "Mechanic: mechanic, auto repair, technician, engines", "Auto Body: auto body, collision, body shop, paint",
    "Detailing: detailing, car wash, detailer, cleaning", "Service Advisor: service advisor, service writer, auto service, customers",
    "Car Sales: car sales, dealership, auto sales, vehicles", "Parts: auto parts, parts counter, parts department, inventory"]],
  ["Design, Writing & Creative", Palette, false, "design, writing, creative", [
    "Graphic Design: graphic designer, graphic design, logos, print", "Web / UX Design: product designer, ux, ui, web design, figma",
    "Writing & Editing: writer, editor, copywriting, proofreading", "Translation: translator, translation, yiddish, hebrew",
    "Photography & Video: photographer, videographer, video, editing"]],
  ["Events & Entertainment", Music, false, "events, entertainment", [
    "Event Planning: event planner, event planning, weddings, simchas", "Event Staff: event staff, setup, ushers, waitstaff",
    "Music & Entertainment: musician, band, dj, entertainment", "Hall / Venue Staff: hall, venue, banquet, wedding hall"]],
  ["Research & Quality Assurance", FlaskConical, false, "research, quality, qa", [
    "Research: research, researcher, study, surveys", "Lab: lab, laboratory, lab tech, samples",
    "Quality Control / QA: quality control, qa, testing, standards", "Inspection: inspector, inspection, compliance check, audits"]],
  ["Beauty & Wellness", Sparkle, false, "beauty, wellness", [
    "Hair / Sheitel Stylist: hair stylist, sheitel, wig, salon", "Makeup Artist: makeup artist, makeup, bridal, cosmetics",
    "Nails & Spa: nails, manicure, spa, massage", "Fitness: fitness, personal trainer, gym, instructor"]],
  ["Other", MoreHorizontal, false, "other", ["Other: other, misc, general, various"]],
];

export const OTHER_SLUG = "other";

/** Stable first-paint/SSR fallback; public database rows replace contents in place. */
export const categories: Category[] = raw.map(([name, icon, popular, kw, subs], i) => {
  const slug = slugify(name);
  return {
    id: `cat_${String(i + 1).padStart(2, "0")}`, slug, name, icon, popular, sortOrder: i + 1, active: true,
    keywords: kw.split(", "),
    subcategories: subs.map((s, j) => {
      const [sn = s, k = ""] = s.split(": ");
      return { id: `${slug}_${j + 1}`, slug: slugify(sn), name: sn, keywords: k.split(", ") };
    }),
  };
});

export const activeCategories = () => categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder);
export const popularCategories = () => activeCategories().filter((c) => c.popular).slice(0, 12);
export const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug);
export const subBySlug = (cat: string, sub: string | undefined) => (sub ? categoryBySlug(cat)?.subcategories.find((s) => s.slug === sub) : undefined);
/** Tidy fallback for slugs not in the list: "home-care_aide" → "Home Care Aide". */
export const titleFromSlug = (slug: string) => slug.trim().split(/[-_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join(" ");
export const categoryName = (slug: string) => categoryBySlug(slug)?.name ?? titleFromSlug(slug);
export const categoryLabel = (cat: string, sub?: string) => {
  const s = subBySlug(cat, sub);
  if (sub && !s && !categoryBySlug(cat)) return `${categoryName(cat)} › ${titleFromSlug(sub)}`;
  return s && s.name !== categoryName(cat) ? `${categoryName(cat)} › ${s.name}` : categoryName(cat);
};

export interface CategoryHit { category: Category; sub?: Subcategory | undefined; score: number }

/** Text search for the picker: matches names and keywords. */
export function searchCategories(q: string): CategoryHit[] {
  const s = q.trim().toLowerCase();
  const out: CategoryHit[] = [];
  for (const c of activeCategories()) {
    const catHit = c.name.toLowerCase().includes(s) || c.keywords.some((k) => k.includes(s));
    for (const sub of c.subcategories) {
      if (!s || catHit || sub.name.toLowerCase().includes(s) || sub.keywords.some((k) => k.includes(s))) out.push({ category: c, sub, score: 0 });
    }
  }
  return out;
}

/** Mock "AI": rank subcategories by keyword hits in title (x3) + description. Real AI replaces this later. */
export function suggestCategories(title: string, description = "", limit = 3): CategoryHit[] {
  const t = ` ${title.toLowerCase()} `, d = ` ${description.toLowerCase()} `;
  const hits: CategoryHit[] = [];
  for (const c of activeCategories()) {
    if (c.slug === OTHER_SLUG) continue;
    for (const sub of c.subcategories) {
      let score = 0;
      for (const k of [...sub.keywords, sub.name.toLowerCase()]) {
        const re = new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
        if (re.test(t)) score += 3 * k.split(" ").length;
        if (re.test(d)) score += k.split(" ").length;
      }
      for (const k of c.keywords) if (new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(t + d)) score += 0.5;
      if (score > 0) hits.push({ category: c, sub, score });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Professional, gender-neutral title suggestion (mock). */
const genderFixes: [RegExp, string][] = [
  [/\bsales ?(lady|girl|woman|man|guy)\b/gi, "Sales Associate"], [/\bwaitress\b|\bwaiter\b/gi, "Server"],
  [/\bcleaning lady\b/gi, "Housekeeper"], [/\bdelivery (boy|guy|man)\b/gi, "Delivery Driver"],
  [/\b(fore)?man\b(?= on site)/gi, "Supervisor"], [/\bsecretary girl\b/gi, "Secretary"], [/\bhandy ?man\b/gi, "Handyperson"],
  [/\bstock ?(boy|guy)\b/gi, "Stock Associate"], [/\bcameraman\b/gi, "Camera Operator"],
];
export function professionalTitle(input: string) {
  let t = input.trim();
  for (const [re, rep] of genderFixes) t = t.replace(re, rep);
  return t.replace(/\s+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export { slugify as categorySlugify };

export const categoryTreeSchema = z.array(z.object({ slug: z.string(), name: z.string(), icon: z.string(), keywords: z.array(z.string()), popular: z.boolean(), sort_order: z.number(), subcategories: z.array(z.object({ slug: z.string(), name: z.string(), keywords: z.array(z.string()) })) }));
let version = 0;
const listeners = new Set<() => void>();
export function applyCategoryTree(rows: z.infer<typeof categoryTreeSchema>) {
  categories.splice(0, categories.length, ...rows.map(row => ({ id: row.slug, slug: row.slug, name: row.name, icon: categoryIcon(row.icon), keywords: row.keywords, popular: row.popular, sortOrder: row.sort_order, active: true, subcategories: row.subcategories.map(s => ({ ...s, id: `${row.slug}_${s.slug}` })) })));
  version++; listeners.forEach(f => f());
}
export function useCategories() {
  useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => version, () => 0);
  return categories;
}
export const categoriesQuery = () => queryOptions({ queryKey: ["public", "category-tree"], staleTime: 600_000, queryFn: async () => {
  const { readCategoryTree } = await import("@/lib/public-data.functions");
  const data = await readCategoryTree();
  const rows = categoryTreeSchema.parse(data);
  applyCategoryTree(rows);
  return rows;
} });
export async function loadCategories(queryClient: QueryClient) { await queryClient.fetchQuery(categoriesQuery()); }
