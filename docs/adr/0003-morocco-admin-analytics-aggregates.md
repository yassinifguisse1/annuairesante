# ADR-0003: Maintain Morocco Admin analytics with Convex aggregates

## Status

Accepted

## Context

The Morocco Administrative Workspace needs exact current counts and 6/12-month
creation series for growing Professional, Company, Lead, Claim, and Verification
tables. Reading entire tables on every dashboard render would make latency and
database work grow with platform data, and sending records to React would cross
privacy boundaries. Existing records must be included without a production-wide
unbounded migration.

Country isolation remains mandatory: analytics belongs only to the Morocco
Country Application and its Convex deployment.

## Decision

Mount app-local instances of the official `@convex-dev/aggregate` component.
Use table aggregates keyed by current status/verification status and by the
authoritative creation timestamp. Wrap relevant Morocco mutations with Convex
Helpers triggers so source writes and aggregate changes commit in the same
transaction.

Expose three strict read-only queries guarded by the exact effective
`admin.analytics.read` permission: current overview, Provider creation, and Lead
creation. Time-range arguments are limited to `6_months` and `12_months`.

Backfill existing development data with an internal, paginated, resumable action
that handles 25 rows per mutation and at most 500 rows per invocation. Each
aggregate insert uses `insertIfDoesNotExist`, so restarting at any cursor is safe.
Both action and page mutation also require the deployment-local
`QA_DEV_MUTATIONS_ENABLED=true` gate.

```mermaid
flowchart LR
  M[Morocco domain mutation] -->|same transaction| S[(Morocco source table)]
  M -->|trigger| A[(App-local aggregate component)]
  B[Internal paginated backfill] --> S
  B -->|idempotent insert| A
  U[Authorized Admin page] --> Q[Aggregate-only queries]
  Q --> A
  Q --> D[Strict aggregate DTO]
```

## Consequences

### Positive

- Dashboard query work is bounded by aggregate operations rather than source
  table size.
- Current counts remain transactionally aligned with successful domain writes.
- Historical points use real server-owned timestamps and represent creation
  volume precisely.
- Strict DTOs and permission checks keep record-level private data out of the
  analytics surface.
- The change is confined to Morocco and does not couple Country Applications.

### Negative

- Relevant mutation entry points must continue to use the triggered wrapper.
- Ten component instances add generated API surface and deployment state.
- Existing deployments require an explicit one-time backfill before counts are
  complete.

### Neutral

- Empty periods are represented as explicit zero buckets.
- Charts provide current composition and creation volume, not conversion,
  response-time, geographic, or end-of-period population metrics.

## Failure modes and recovery

| Failure | Impact | Recovery |
| --- | --- | --- |
| Backfill stops mid-run | Some pre-existing records are absent | Resume from `nextCursor`, or safely restart the kind |
| A new mutation bypasses the wrapper | That mutation's source changes are not reflected | Add the wrapper and rerun the idempotent kind backfill |
| Aggregate component unavailable | Admin analytics queries fail closed | Domain source writes remain governed by transaction outcome; restore component/deployment before retrying |
| Unsupported range submitted | Query is rejected by argument validation | Use `6_months` or `12_months` |
| Caller lacks analytics permission | No analytics response | Grant the narrow permission only when intended |

## Alternatives considered

- Source-table `.collect()` plus server/client counting: rejected because work
  grows with production data and risks record-level exposure.
- Ad hoc counter documents: rejected because each status/range combination adds
  bespoke consistency and concurrency logic.
- Scheduled snapshots: rejected for current counts because they are stale and
  add scheduling/recovery complexity.
- A cross-country analytics database: rejected because it violates Country
  Application isolation and was not requested.

## References

- `apps/morocco/convex/adminAnalytics/`
- `apps/morocco/convex/README.md`
- `CONTEXT.md` — Admin Analytics
