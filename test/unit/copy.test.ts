import { describe, it, expect } from 'vitest';
import { getCopy } from '../../src/content/copy';
import { figure, media } from '../../src/content/media';

function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, shape(x)]));
  return typeof v;
}
function allStrings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(allStrings);
  if (v && typeof v === 'object') return Object.values(v).flatMap(allStrings);
  return [];
}

describe('copy', () => {
  it('es and en have the same shape', () => {
    expect(shape(getCopy('es'))).toEqual(shape(getCopy('en')));
  });
  it('no empty strings', () => {
    for (const l of ['en', 'es'] as const) expect(allStrings(getCopy(l)).filter((s) => s.trim() === '')).toEqual([]);
  });
  it('ten departments in order', () => {
    expect(getCopy('en').hero.departments.map((d) => d.name)).toEqual(['Sales', 'Finance', 'Operations', 'Support', 'Marketing', 'HR', 'Legal', 'Leadership', 'Logistics', 'Product']);
  });
  it('keeps the headline Jose wrote', () => {
    expect(getCopy('en').headline).toBe('Every business works differently. I study yours, then tailor the AI for your company.');
  });
  it('chaos complaints include the pain point Jose gave', () => {
    expect(getCopy('en').hero.chaosMessages.map((m) => m.text)).toContain('the only one who knows how to do this is off today');
  });
  it('flow messages reference real departments', () => {
    const names = new Set(getCopy('en').hero.departments.map((d) => d.name));
    for (const m of getCopy('en').hero.flowMessages) { expect(names.has(m.from)).toBe(true); expect(names.has(m.to)).toBe(true); }
  });
});

describe('media and figures', () => {
  it('unknown figures are placeholders, never invented', () => {
    expect(figure('office.agents').isPlaceholder).toBe(true);
    expect(figure('models.steps').isPlaceholder).toBe(true);
  });
  it('maya sheet and outputs are ready', () => {
    for (let i = 1; i <= 8; i++) expect(media[`sheet-${i}`].status).toBe('ready');
    for (let i = 1; i <= 3; i++) expect(media[`out-${i}`].status).toBe('ready');
  });
});
