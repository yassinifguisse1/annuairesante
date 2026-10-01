import { TableAggregate } from "@convex-dev/aggregate";
import type { GenericDataModel } from "convex/server";

import { components } from "../_generated/api";
import type { DataModel } from "../_generated/dataModel";

type AggregateDataModel = DataModel & GenericDataModel;

export const professionalsCurrent = new TableAggregate<{
  Key: [string, string];
  DataModel: AggregateDataModel;
  TableName: "professionals";
}>(components.professionalsCurrent, {
  sortKey: (professional) => [
    professional.profileStatus,
    professional.verificationStatus,
  ],
});

export const professionalCreation = new TableAggregate<{
  Key: number;
  DataModel: AggregateDataModel;
  TableName: "professionals";
}>(components.professionalCreation, {
  sortKey: (professional) => professional._creationTime,
});

export const companiesCurrent = new TableAggregate<{
  Key: [string, string];
  DataModel: AggregateDataModel;
  TableName: "companies";
}>(components.companiesCurrent, {
  sortKey: (company) => [company.profileStatus, company.verificationStatus],
});

export const companyCreation = new TableAggregate<{
  Key: number;
  DataModel: AggregateDataModel;
  TableName: "companies";
}>(components.companyCreation, {
  sortKey: (company) => company._creationTime,
});

export const leadsCurrent = new TableAggregate<{
  Key: string;
  DataModel: AggregateDataModel;
  TableName: "leads";
}>(components.leadsCurrent, {
  sortKey: (lead) => lead.status,
});

export const leadCreation = new TableAggregate<{
  Key: number;
  DataModel: AggregateDataModel;
  TableName: "leads";
}>(components.leadCreation, {
  sortKey: (lead) => lead.createdAt,
});

export const professionalClaimsCurrent = new TableAggregate<{
  Key: string;
  DataModel: AggregateDataModel;
  TableName: "professionalClaims";
}>(components.professionalClaimsCurrent, {
  sortKey: (claim) => claim.status,
});

export const companyClaimsCurrent = new TableAggregate<{
  Key: string;
  DataModel: AggregateDataModel;
  TableName: "companyClaims";
}>(components.companyClaimsCurrent, {
  sortKey: (claim) => claim.status,
});

export const professionalVerificationCurrent = new TableAggregate<{
  Key: string;
  DataModel: AggregateDataModel;
  TableName: "professionalVerificationRequests";
}>(components.professionalVerificationCurrent, {
  sortKey: (request) => request.status,
});

export const companyVerificationCurrent = new TableAggregate<{
  Key: string;
  DataModel: AggregateDataModel;
  TableName: "companyVerificationRequests";
}>(components.companyVerificationCurrent, {
  sortKey: (request) => request.status,
});
