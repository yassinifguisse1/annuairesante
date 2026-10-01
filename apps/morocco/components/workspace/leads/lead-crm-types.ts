import type { Id } from "@/convex/_generated/dataModel";
import type {
  LeadFollowUpDto,
  LeadNoteDto,
} from "@/convex/leads/crmValidators";

export type LeadCrmActions = {
  createNote(content: string): Promise<unknown>;
  updateNote(note: LeadNoteDto, content: string): Promise<unknown>;
  deleteNote(note: LeadNoteDto): Promise<unknown>;
  createFollowUp(dueAt: number, description?: string): Promise<unknown>;
  updateFollowUp(
    followUp: LeadFollowUpDto,
    dueAt: number,
    description?: string,
  ): Promise<unknown>;
  completeFollowUp(followUp: LeadFollowUpDto): Promise<unknown>;
  cancelFollowUp(followUp: LeadFollowUpDto): Promise<unknown>;
};

export type LeadCrmTarget =
  | { type: "professional"; professionalId: Id<"professionals"> }
  | { type: "company"; companyId: Id<"companies"> };
