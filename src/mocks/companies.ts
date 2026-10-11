import type { Company } from "./types";

export const companies: Company[] = [
  {
    id: "co_01",
    slug: "bergen-care-group",
    name: "Bergen Care Group",
    tagline: "Home health staffing across North Jersey",
    about:
      "Bergen Care Group places nurses, aides and coordinators with families and clinics throughout Bergen and Passaic counties.",
    industry: "Healthcare",
    size: "120-250",
    location: "Passaic, NJ",
    website: "bergencaregroup.example",
    founded_year: 2011,
    verified: true,
    open_jobs: 4,
  },
  {
    id: "co_02",
    slug: "lakewood-learning-academy",
    name: "Lakewood Learning Academy",
    tagline: "K-8 education with small classrooms",
    about:
      "A growing private school in Lakewood serving 600 students, known for strong teacher mentorship and flexible scheduling.",
    industry: "Education",
    size: "50-120",
    location: "Lakewood, NJ",
    website: "lakewoodlearning.example",
    founded_year: 2004,
    verified: true,
    open_jobs: 3,
  },
  {
    id: "co_03",
    slug: "monsey-provisions",
    name: "Monsey Provisions",
    tagline: "Regional grocery distribution",
    about:
      "Family-run distributor moving kosher grocery inventory to more than 300 storefronts across Jewish communities nationwide.",
    industry: "Logistics",
    size: "250-500",
    location: "Monsey, NY",
    website: "monseyprovisions.example",
    founded_year: 1998,
    verified: true,
    open_jobs: 3,
  },
  {
    id: "co_04",
    slug: "havenbridge-capital",
    name: "Havenbridge Capital",
    tagline: "Real estate lending and asset management",
    about:
      "Midtown Manhattan lender financing multifamily projects across the five boroughs and northern New Jersey.",
    industry: "Finance",
    size: "50-120",
    location: "Manhattan, NY",
    website: "havenbridge.example",
    founded_year: 2016,
    verified: true,
    open_jobs: 3,
  },
  {
    id: "co_05",
    slug: "williamsburg-works",
    name: "Williamsburg Works",
    tagline: "Design and build studio",
    about:
      "Interior fit-outs and light construction for retail and hospitality clients in Brooklyn and Queens.",
    industry: "Construction",
    size: "20-50",
    location: "Williamsburg, NY",
    website: "williamsburgworks.example",
    founded_year: 2013,
    verified: false,
    open_jobs: 3,
  },
  {
    id: "co_06",
    slug: "northline-software",
    name: "Northline Software",
    tagline: "Operations software for local businesses",
    about:
      "A 40-person product team building scheduling and billing tools used by service businesses in Jewish communities nationwide.",
    industry: "Technology",
    size: "20-50",
    location: "Brooklyn, NY",
    website: "northlinesoftware.example",
    founded_year: 2019,
    verified: true,
    open_jobs: 4,
  },
];

export const companyById = (id: string) => companies.find((c) => c.id === id);
export const companyBySlug = (slug: string) => companies.find((c) => c.slug === slug);
