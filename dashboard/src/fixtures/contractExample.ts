import type { Issue, Report } from '../types/contract';

// Copied verbatim from the "POST /api/reports → 200 (merged)" example in docs/API_CONTRACT.md.
// If the contract example changes, re-copy it here.

export const exampleReport: Report = {
  id: 'rep_7f3a91c2d0',
  createdAt: '2026-11-28T14:05:12.000Z',
  reporterId: 'dev_4b1e',
  photoUrl: 'https://v3b.fal.media/files/example/pothole.jpg',
  location: { lat: 41.0662, lng: 29.0098 },
  verdict: 'merged',
  analysis: {
    isValid: true,
    imageQuality: 0.86,
    category: 'pothole',
    categoryConfidence: 0.94,
    severity: 4,
    severityRationale: 'Deep pothole in the right lane, wide enough to damage a tyre.',
    description: 'Large pothole in the right lane of a two-lane street.',
  },
  issueId: 'iss_19c0a7e4b2',
  pipeline: {
    mode: 'fal',
    totalMs: 2710,
    totalCostUsd: 0.0013,
    stages: [
      { stage: 'upload', ms: 420 },
      { stage: 'analyze', ms: 1480, model: 'google/gemini-2.5-flash', costUsd: 0.0007, note: 'pothole, severity 4' },
      { stage: 'dedupe', ms: 790, model: 'google/gemini-2.5-flash', costUsd: 0.0006, note: 'matched iss_19c0a7e4b2 (12 m)' },
      { stage: 'priority', ms: 1, note: '78' },
    ],
  },
};

export const exampleIssue: Issue = {
  id: 'iss_19c0a7e4b2',
  category: 'pothole',
  status: 'open',
  location: { lat: 41.06615, lng: 29.00988 },
  severity: 4,
  reportCount: 7,
  priorityScore: 78,
  priorityBreakdown: { severity: 37.5, reports: 21.1, category: 15, age: 4.2 },
  title: 'Pothole',
  description: 'Large pothole in the right lane of a two-lane street.',
  coverPhotoUrl: 'https://v3b.fal.media/files/example/pothole-first.jpg',
  statusHistory: [{ from: null, to: 'open', at: '2026-11-24T09:12:00.000Z', by: null }],
  reportIds: ['rep_01', 'rep_02', 'rep_03', 'rep_04', 'rep_05', 'rep_06', 'rep_7f3a91c2d0'],
  createdAt: '2026-11-24T09:12:00.000Z',
  updatedAt: '2026-11-28T14:05:12.000Z',
};
