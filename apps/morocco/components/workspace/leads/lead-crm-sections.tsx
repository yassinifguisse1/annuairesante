"use client";

import { useMutation, usePaginatedQuery } from "convex/react";

import { LeadActivityTimeline } from "@/components/workspace/leads/lead-activity-timeline";
import { LeadFollowUpsPanel } from "@/components/workspace/leads/lead-follow-ups-panel";
import { LeadNotesPanel } from "@/components/workspace/leads/lead-notes-panel";
import type { LeadCrmActions, LeadCrmTarget } from "@/components/workspace/leads/lead-crm-types";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const CRM_PAGE_SIZE = 10;

export function ProfessionalLeadCrmSections({
  professionalId,
  leadId,
  leadCreatedAt,
}: {
  professionalId: Id<"professionals">;
  leadId: Id<"leads">;
  leadCreatedAt: number;
}) {
  const queryArgs = { professionalId, leadId };
  const notes = usePaginatedQuery(api.leads.crmQueries.listProfessionalLeadNotes, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const followUps = usePaginatedQuery(api.leads.crmQueries.listProfessionalLeadFollowUps, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const activity = usePaginatedQuery(api.leads.crmQueries.listProfessionalLeadActivity, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const statusActivity = usePaginatedQuery(api.leads.crmQueries.listProfessionalLeadStatusActivity, queryArgs, { initialNumItems: CRM_PAGE_SIZE });

  const createNote = useMutation(api.leads.crmMutations.createProfessionalLeadNote);
  const updateNote = useMutation(api.leads.crmMutations.updateProfessionalLeadNote);
  const deleteNote = useMutation(api.leads.crmMutations.deleteProfessionalLeadNote);
  const createFollowUp = useMutation(api.leads.crmMutations.createProfessionalLeadFollowUp);
  const updateFollowUp = useMutation(api.leads.crmMutations.updateProfessionalLeadFollowUp);
  const completeFollowUp = useMutation(api.leads.crmMutations.completeProfessionalLeadFollowUp);
  const cancelFollowUp = useMutation(api.leads.crmMutations.cancelProfessionalLeadFollowUp);

  const actions: LeadCrmActions = {
    createNote: (content) => createNote({ ...queryArgs, content }),
    updateNote: (note, content) => updateNote({ ...queryArgs, noteId: note.id, content, expectedUpdatedAt: note.updatedAt }),
    deleteNote: (note) => deleteNote({ ...queryArgs, noteId: note.id, expectedUpdatedAt: note.updatedAt }),
    createFollowUp: (dueAt, description) => createFollowUp({ ...queryArgs, dueAt, ...(description ? { description } : {}) }),
    updateFollowUp: (followUp, dueAt, description) => updateFollowUp({ ...queryArgs, followUpId: followUp.id, dueAt, ...(description ? { description } : {}), expectedUpdatedAt: followUp.updatedAt }),
    completeFollowUp: (followUp) => completeFollowUp({ ...queryArgs, followUpId: followUp.id, expectedUpdatedAt: followUp.updatedAt }),
    cancelFollowUp: (followUp) => cancelFollowUp({ ...queryArgs, followUpId: followUp.id, expectedUpdatedAt: followUp.updatedAt }),
  };

  return <LeadCrmSectionsView actions={actions} activity={activity} followUps={followUps} leadCreatedAt={leadCreatedAt} notes={notes} statusActivity={statusActivity} target={{ type: "professional", professionalId }} />;
}

export function CompanyLeadCrmSections({
  companyId,
  leadId,
  leadCreatedAt,
}: {
  companyId: Id<"companies">;
  leadId: Id<"leads">;
  leadCreatedAt: number;
}) {
  const queryArgs = { companyId, leadId };
  const notes = usePaginatedQuery(api.leads.crmQueries.listCompanyLeadNotes, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const followUps = usePaginatedQuery(api.leads.crmQueries.listCompanyLeadFollowUps, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const activity = usePaginatedQuery(api.leads.crmQueries.listCompanyLeadActivity, queryArgs, { initialNumItems: CRM_PAGE_SIZE });
  const statusActivity = usePaginatedQuery(api.leads.crmQueries.listCompanyLeadStatusActivity, queryArgs, { initialNumItems: CRM_PAGE_SIZE });

  const createNote = useMutation(api.leads.crmMutations.createCompanyLeadNote);
  const updateNote = useMutation(api.leads.crmMutations.updateCompanyLeadNote);
  const deleteNote = useMutation(api.leads.crmMutations.deleteCompanyLeadNote);
  const createFollowUp = useMutation(api.leads.crmMutations.createCompanyLeadFollowUp);
  const updateFollowUp = useMutation(api.leads.crmMutations.updateCompanyLeadFollowUp);
  const completeFollowUp = useMutation(api.leads.crmMutations.completeCompanyLeadFollowUp);
  const cancelFollowUp = useMutation(api.leads.crmMutations.cancelCompanyLeadFollowUp);

  const actions: LeadCrmActions = {
    createNote: (content) => createNote({ ...queryArgs, content }),
    updateNote: (note, content) => updateNote({ ...queryArgs, noteId: note.id, content, expectedUpdatedAt: note.updatedAt }),
    deleteNote: (note) => deleteNote({ ...queryArgs, noteId: note.id, expectedUpdatedAt: note.updatedAt }),
    createFollowUp: (dueAt, description) => createFollowUp({ ...queryArgs, dueAt, ...(description ? { description } : {}) }),
    updateFollowUp: (followUp, dueAt, description) => updateFollowUp({ ...queryArgs, followUpId: followUp.id, dueAt, ...(description ? { description } : {}), expectedUpdatedAt: followUp.updatedAt }),
    completeFollowUp: (followUp) => completeFollowUp({ ...queryArgs, followUpId: followUp.id, expectedUpdatedAt: followUp.updatedAt }),
    cancelFollowUp: (followUp) => cancelFollowUp({ ...queryArgs, followUpId: followUp.id, expectedUpdatedAt: followUp.updatedAt }),
  };

  return <LeadCrmSectionsView actions={actions} activity={activity} followUps={followUps} leadCreatedAt={leadCreatedAt} notes={notes} statusActivity={statusActivity} target={{ type: "company", companyId }} />;
}

type PageState<T> = {
  results: T[];
  status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted";
  loadMore(numItems: number): void;
};

function LeadCrmSectionsView({
  actions,
  activity,
  followUps,
  leadCreatedAt,
  notes,
  statusActivity,
}: {
  actions: LeadCrmActions;
  activity: PageState<Parameters<typeof LeadActivityTimeline>[0]["activity"][number]>;
  followUps: PageState<Parameters<typeof LeadFollowUpsPanel>[0]["followUps"][number]>;
  leadCreatedAt: number;
  notes: PageState<Parameters<typeof LeadNotesPanel>[0]["notes"][number]>;
  statusActivity: PageState<Parameters<typeof LeadActivityTimeline>[0]["statusActivity"][number]>;
  target: LeadCrmTarget;
}) {
  return (
    <div className="grid gap-5">
      <LeadFollowUpsPanel
        actions={actions}
        followUps={followUps.results}
        onLoadMore={() => followUps.loadMore(CRM_PAGE_SIZE)}
        paginationStatus={followUps.status}
      />
      <LeadNotesPanel
        actions={actions}
        notes={notes.results}
        onLoadMore={() => notes.loadMore(CRM_PAGE_SIZE)}
        paginationStatus={notes.status}
      />
      <LeadActivityTimeline
        activity={activity.results}
        leadCreatedAt={leadCreatedAt}
        onLoadMore={() => {
          if (activity.status === "CanLoadMore") activity.loadMore(CRM_PAGE_SIZE);
          if (statusActivity.status === "CanLoadMore") statusActivity.loadMore(CRM_PAGE_SIZE);
        }}
        paginationStatus={
          activity.status === "LoadingFirstPage" || statusActivity.status === "LoadingFirstPage"
            ? "LoadingFirstPage"
            : activity.status === "LoadingMore" || statusActivity.status === "LoadingMore"
              ? "LoadingMore"
              : activity.status === "CanLoadMore" || statusActivity.status === "CanLoadMore"
                ? "CanLoadMore"
                : "Exhausted"
        }
        statusActivity={statusActivity.results}
      />
    </div>
  );
}
