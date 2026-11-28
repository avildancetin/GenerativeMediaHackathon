import { Hono } from 'hono';
import { computeStats } from '../stats.ts';

export const stats = new Hono();

stats.get('/', async (c) => c.json(await computeStats()));
