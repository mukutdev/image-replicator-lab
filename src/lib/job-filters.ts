/** Job list filter state (browser-safe; no UI imports so light pages can share it). */
export interface JobFilters {
  /** Category slug ("" = all) */
  category: string;
  /** Subcategory slugs within the category */
  subs: string[];
  /** Miles around the selected locations (0 = exact location only) */
  distance: number;
  locations: string[];
  jobTypes: string[];
  workModes: string[];
  minSalary: number;
  posted: string;
  experience: string;
}

export const emptyFilters: JobFilters = {
  category: "",
  subs: [],
  distance: 0,
  locations: [],
  jobTypes: [],
  workModes: [],
  minSalary: 0,
  posted: "any",
  experience: "any",
};

