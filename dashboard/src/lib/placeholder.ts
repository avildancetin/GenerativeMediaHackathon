import type { CategoryId } from '../types/contract';
import { CATEGORY_CODES, CATEGORY_LABELS } from './labels';

/** Neutral stand-in image, used by fixtures and when a real photo URL fails to load. */
export function placeholderPhoto(category: CategoryId, seed = 0, variant: 'before' | 'after' = 'before'): string {
  const hue = variant === 'after' ? 150 : 205 + ((seed * 37) % 50);
  const label = variant === 'after' ? 'AI onarım önizlemesi' : 'fotoğraf yer tutucu';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},6%,40%)"/><stop offset="1" stop-color="hsl(${hue + 20},5%,22%)"/></linearGradient></defs>
<rect width="640" height="420" fill="url(#g)"/>
<path d="M0 300 L640 260 L640 420 L0 420Z" fill="rgba(0,0,0,.18)"/>
<text x="320" y="200" font-family="system-ui,sans-serif" font-size="72" font-weight="700" fill="rgba(255,255,255,.55)" text-anchor="middle">${CATEGORY_CODES[category]}</text>
<text x="320" y="245" font-family="system-ui,sans-serif" font-size="20" fill="rgba(255,255,255,.55)" text-anchor="middle">${CATEGORY_LABELS[category]} · ${label}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
