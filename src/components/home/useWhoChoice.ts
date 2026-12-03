import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { startHiring } from "@/lib/hiring-path";
import { markWhoSeen, type WhoChoice } from "@/lib/who-popup";

/** One handler for the popup and the permanent homepage cards. Choosing also stops the popup from showing again. */
export function useWhoChoice() {
  const navigate = useNavigate();
  return (choice: WhoChoice) => {
    markWhoSeen();
    if (choice === "hire") { startHiring(); return; }
    if (choice === "recruiter") return navigate({ to: "/recruiters" });
    return navigate({ to: "/job-seekers" });
  };
}

/** The visitor already showed who they are (opened a job, started a post, started a resume...): never ask "Who are you?" afterwards. */
export function useRoleShown() {
  useEffect(() => { markWhoSeen(); }, []);
}
