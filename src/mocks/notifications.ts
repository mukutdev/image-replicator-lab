import type { Notification } from "./types";

export const notifications: Notification[] = [
  {
    id: "notif_01",
    title: "New strong match",
    body: "Avi Katz is a Strong match for Showroom Sales Associate.",
    kind: "match",
    read: false,
    created_at: "2026-09-26T08:10:00Z",
  },
  {
    id: "notif_02",
    title: "Application moved to interview",
    body: "Bergen Care Group scheduled an interview for Registered Nurse, Home Visits.",
    kind: "application",
    read: false,
    created_at: "2026-09-25T14:25:00Z",
  },
  {
    id: "notif_03",
    title: "New message",
    body: "Lakewood Learning Academy asked for a sample reading plan.",
    kind: "message",
    read: false,
    created_at: "2026-09-24T18:45:00Z",
  },
  {
    id: "notif_04",
    title: "Job post expiring soon",
    body: "Executive Assistant expires in 7 days.",
    kind: "system",
    read: true,
    created_at: "2026-09-22T11:00:00Z",
  },
];

export const unreadNotificationCount = notifications.filter((n) => !n.read).length;
