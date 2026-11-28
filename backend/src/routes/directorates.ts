import { Hono } from 'hono';
import { DIRECTORATE_TR } from '../tr.ts';
import { CATEGORY_IDS, DIRECTORATE_IDS, SUGGESTED_DIRECTORATE, type Directorate } from '../types.ts';

/** GET /api/directorates → { directorates }. Public: the list of units and their categories. */
export const directorates = new Hono();

const LIST: Directorate[] = DIRECTORATE_IDS.map((id) => ({
  id,
  name: DIRECTORATE_TR[id],
  categories: CATEGORY_IDS.filter((cat) => SUGGESTED_DIRECTORATE[cat] === id),
}));

directorates.get('/', (c) => c.json({ directorates: LIST }));
