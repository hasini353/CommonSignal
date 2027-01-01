import { z } from "zod";

export const incidentCategorySchema = z.enum([
  "Water Supply",
  "Electrical",
  "Lift / Vertical Transit",
  "Cooling / HVAC",
  "Infrastructure",
  "Network & Access",
  "Safety & Lighting",
]);

export const incidentSeveritySchema = z.enum(["Low", "Medium", "High", "Critical"]);

export const incidentStatusSchema = z.enum([
  "Open",
  "Awaiting Facilities Review",
  "Investigating",
  "Escalated",
  "In Progress",
  "Resolved",
]);

export const matchDecisionSchema = z.enum([
  "suggested",
  "confirmed",
  "needs_review",
  "rejected",
]);

export const internalNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(3, "Note must be at least 3 characters.")
    .max(600, "Note must be under 600 characters."),
});

export const escalationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(6, "Provide a brief escalation reason (at least 6 characters).")
    .max(300, "Escalation reason must be under 300 characters."),
});

export const linkReportSchema = z.object({
  reportId: z.string().min(1),
  incidentId: z.string().min(1, "Select a target incident."),
});

export const workspaceSettingsSchema = z.object({
  organisationName: z.string().trim().min(2).max(80),
  campusName: z.string().trim().min(2).max(80),
  hotlineLabel: z.string().trim().min(2).max(40),
  autoFlagReviewThreshold: z.number().min(0.5).max(0.95),
  notifyOnEscalation: z.boolean(),
  notifyOnLowConfidenceMatch: z.boolean(),
  notifyOnNewIncident: z.boolean(),
  digestFrequency: z.enum(["realtime", "hourly", "shift"]),
});

export type InternalNoteInput = z.infer<typeof internalNoteSchema>;
export type EscalationInput = z.infer<typeof escalationSchema>;
export type LinkReportInput = z.infer<typeof linkReportSchema>;
export type WorkspaceSettingsInput = z.infer<typeof workspaceSettingsSchema>;
