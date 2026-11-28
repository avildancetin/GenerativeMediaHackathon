import type { Severity } from './contract';

// PROPOSED, NOT IN docs/API_CONTRACT.md YET.
// Resolution notice: staff attach a photo of the repaired spot and notify everyone who reported the
// issue. Only the fixture backend implements it; the HTTP client reports it as unsupported until a
// `contract/resolution-notice` PR adds it. Proposed shape:
//
//   POST /api/issues/:id/resolution-notice   multipart: photo (file, required), message (string)
//     → 200 ResolutionNotice
//   GET  /api/issues/:id/resolution-notice   → 200 ResolutionNotice | 404 when none was sent
//
// Recipients are the distinct reporterIds of the issue's reports, excluding "anonymous".

export interface ResolutionNotice {
  issueId: string;
  photoUrl: string;
  message: string;
  recipients: number;
  sentAt: string;
}

// PROPOSED, NOT IN THE CONTRACT YET: staff overrides on an issue.
//
//   PATCH /api/issues/:id   { "severity": Severity | null }   null = go back to the AI's value;
//                           the backend recomputes priorityScore / priorityBreakdown
//   PATCH /api/issues/:id   { "status": "dismissed", "dismissReason": DismissReason }
//
// and two optional fields on Issue (below). Until then the HTTP client only sends `status`
// (the dismiss reason is dropped) and severity editing is disabled.

export const DISMISS_REASONS = ['private_property', 'already_fixed', 'not_municipal', 'invalid_report'] as const;
export type DismissReason = (typeof DISMISS_REASONS)[number];

export interface ProposedIssueFields {
  /** Set when staff changed the severity: what the AI originally said. */
  aiSeverity?: Severity;
  dismissReason?: DismissReason;
}
