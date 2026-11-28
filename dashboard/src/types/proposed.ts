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
