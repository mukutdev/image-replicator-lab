import { describe, expect, it } from "vitest";
import { jobShareText, jobUrl, sheetShareText, whatsappShareUrl, type SharePayload } from "./share";

const job: SharePayload = {
  title: "Warehouse Team Lead",
  company: "Tri-State HVAC",
  city: "Lakewood",
  state: "NJ",
  salary: "$20 – $24 / hour",
  url: "https://jobsanytime.mukutdev.site/jobs/warehouse-team-lead-lakewood",
};

describe("job share message", () => {
  it("is bold title, company line, salary line, then the apply link", () => {
    expect(jobShareText(job)).toBe(
      "*Warehouse Team Lead*\nTri-State HVAC · Lakewood, NJ\n$20 – $24 / hour\n\nApply on JobsAnytime: https://jobsanytime.mukutdev.site/jobs/warehouse-team-lead-lakewood",
    );
  });

  it("skips the salary line when the salary is hidden", () => {
    expect(jobShareText({ ...job, salary: null })).toBe(
      "*Warehouse Team Lead*\nTri-State HVAC · Lakewood, NJ\n\nApply on JobsAnytime: https://jobsanytime.mukutdev.site/jobs/warehouse-team-lead-lakewood",
    );
  });

  it("never says 'Salary not disclosed' in a share message", () => {
    expect(jobShareText({ ...job, salary: null })).not.toContain("Salary not disclosed");
  });

  it("opens wa.me with the whole message url-encoded", () => {
    const url = whatsappShareUrl(jobShareText(job));
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent("*Warehouse Team Lead*"));
    expect(url).not.toContain("\n");
    expect(url).not.toContain(" ");
  });

  it("builds the job url from the origin and slug", () => {
    expect(jobUrl("warehouse-team-lead-lakewood", "https://jobsanytime.mukutdev.site")).toBe(
      "https://jobsanytime.mukutdev.site/jobs/warehouse-team-lead-lakewood",
    );
  });

  it("native share text has no WhatsApp asterisks and no link", () => {
    expect(sheetShareText(job)).toBe("Warehouse Team Lead\nTri-State HVAC · Lakewood, NJ\n$20 – $24 / hour");
  });
});
