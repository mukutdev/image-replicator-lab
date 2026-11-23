import { useNavigate } from "@tanstack/react-router";
import { startHiring } from "@/lib/hiring-path";
import { markWhoSeen, type WhoChoice } from "@/lib/who-popup";

/** One handler for the popup and the permanent homepage cards. Choosing also stops the popup from showing again. */
export function useWhoChoice() {
  const navigate = useNavigate();
  return (choice: WhoChoice) => {
    markWhoSeen();
    if (choice === "hire") { startHiring(); return; }
    if (choice === "recruiter") return navigate({ to: "/signup", search: { as: "recruiter" } });
    return navigate({ to: "/job-seekers" });
  };
}
