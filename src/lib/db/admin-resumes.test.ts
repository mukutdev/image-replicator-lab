import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ from: vi.fn(), reads: [] as { table: string; columns: string; ids?: string[] }[], data: {} as Record<string, unknown>, errors: {} as Record<string, unknown> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
import { listApplicationsForAdmin, userDetails } from "./admin";

const candidateId = "12345678-1234-4123-8123-123456789012";
beforeEach(() => {
  db.reads.length = 0;
  db.errors = {};
  db.data = {
    applications: [{ id: "application", candidate_id: candidateId, status: "applied" }],
    profiles: [{ id: candidateId, full_name: "Test seeker", email: "" }],
    candidate_profiles: [{ user_id: candidateId, resume_path: `${candidateId}/resume.pdf`, resume_file_name: "My resume.pdf" }],
  };
  db.from.mockImplementation((table: string) => {
    const read = { table, columns: "", ids: [] as string[] };
    const result = () => ({ data: db.data[table] ?? null, error: db.errors[table] ?? null, count: 1 });
    const query = {
      select: (columns: string) => { read.columns = columns; db.reads.push(read); return query; },
      order: () => query, range: () => query, eq: () => query,
      in: (_column: string, ids: string[]) => { read.ids = ids; return query; },
      maybeSingle: () => Promise.resolve({ ...result(), data: Array.isArray(db.data[table]) ? db.data[table][0] : db.data[table] }),
      then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return query;
  });
});

it("returns the matching candidate's resume path and original filename for applications", async () => {
  db.data['candidate_profiles'] = [
    { user_id: "other", resume_path: "other/file.pdf", resume_file_name: "Other.pdf" },
    { user_id: candidateId, resume_path: `${candidateId}/resume.pdf`, resume_file_name: "My resume.pdf" },
  ];
  const result = await listApplicationsForAdmin();
  expect(result.rows[0]).toMatchObject({ resume_path: `${candidateId}/resume.pdf`, resume_file_name: "My resume.pdf" });
  expect(db.reads.find((r) => r.table === "candidate_profiles")).toMatchObject({ columns: "user_id, resume_path, resume_file_name", ids: [candidateId] });
});

it("returns null resume fields when the candidate has no profile", async () => {
  db.data['candidate_profiles'] = [];
  expect((await listApplicationsForAdmin()).rows[0]).toMatchObject({ resume_path: null, resume_file_name: null });
});

it("includes the original resume filename in Job seeker details", async () => {
  const details = await userDetails(candidateId, "candidate");
  expect(details.kind).toBe("candidate");
  if (details.kind !== "candidate") throw new Error("Expected Job seeker details");
  expect(details.profile).toMatchObject({ resume_path: `${candidateId}/resume.pdf`, resume_file_name: "My resume.pdf" });
  expect(db.reads.find((r) => r.table === "candidate_profiles")?.columns).toContain("resume_file_name");
});

it("does not request candidate profiles for an empty applications page", async () => {
  db.data['applications'] = [];
  expect((await listApplicationsForAdmin()).rows).toEqual([]);
  expect(db.reads.map((r) => r.table)).toEqual(["applications"]);
});

it("surfaces a failed resume read instead of treating it as No resume", async () => {
  db.errors['candidate_profiles'] = { message: "permission denied" };
  await expect(listApplicationsForAdmin()).rejects.toThrow("You don't have permission to do that.");
});