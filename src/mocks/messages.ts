import type { Conversation, Message } from "./types";

export const conversations: Conversation[] = [
  {
    id: "conv_01",
    job_id: "job_01",
    candidate_id: "cand_01",
    company_id: "co_01",
    subject: "Registered Nurse, Home Visits",
    unread_count: 2,
    last_message_at: "2026-09-25T14:20:00Z",
  },
  {
    id: "conv_02",
    job_id: "job_17",
    candidate_id: "cand_04",
    company_id: "co_06",
    subject: "Frontend Engineer",
    unread_count: 0,
    last_message_at: "2026-09-26T09:05:00Z",
  },
  {
    id: "conv_03",
    job_id: "job_05",
    candidate_id: "cand_03",
    company_id: "co_02",
    subject: "Elementary School Teacher",
    unread_count: 1,
    last_message_at: "2026-09-24T18:42:00Z",
  },
];

export const messages: Message[] = [
  {
    id: "msg_01",
    conversation_id: "conv_01",
    sender_role: "employer",
    sender_name: "Bergen Care Group",
    body: "Hi Shira — your home health background lines up well. Are you free Thursday for a 20-minute call?",
    sent_at: "2026-09-24T16:10:00Z",
    read: true,
  },
  {
    id: "msg_02",
    conversation_id: "conv_01",
    sender_role: "candidate",
    sender_name: "Shira Feldman",
    body: "Thursday after 3pm works for me.",
    sent_at: "2026-09-24T19:30:00Z",
    read: true,
  },
  {
    id: "msg_03",
    conversation_id: "conv_01",
    sender_role: "employer",
    sender_name: "Bergen Care Group",
    body: "Booked for 3:30pm. I'll send the visit territory map beforehand.",
    sent_at: "2026-09-25T14:20:00Z",
    read: false,
  },
  {
    id: "msg_04",
    conversation_id: "conv_02",
    sender_role: "employer",
    sender_name: "Northline Software",
    body: "We'd like to move forward with an offer. Can we talk today?",
    sent_at: "2026-09-26T09:05:00Z",
    read: true,
  },
  {
    id: "msg_05",
    conversation_id: "conv_03",
    sender_role: "employer",
    sender_name: "Lakewood Learning Academy",
    body: "Could you share a sample reading plan before the panel interview?",
    sent_at: "2026-09-24T18:42:00Z",
    read: false,
  },
];

export const messagesForConversation = (conversationId: string) =>
  messages.filter((m) => m.conversation_id === conversationId);
