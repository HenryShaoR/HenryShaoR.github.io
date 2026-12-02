import { describe, expect, it } from 'vitest';
import { DEMOS, demoPath, isDemoPath } from '../demos/registry';
import { sortKey } from '../lib/date';
import { education, splitCourseName } from './education';
import { hobbies } from './hobbies';
import { getProjectsSorted, groupProjectsByYear, projects } from './projects';

const YEAR_MONTH = /^\d{4}\.(0[1-9]|1[0-2])$|^Present$/;

describe('projects data', () => {
  it('has unique slugs and well-formed dates', () => {
    const slugs = projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const p of projects) {
      expect(p.startDate, p.slug).toMatch(YEAR_MONTH);
      expect(p.endDate, p.slug).toMatch(YEAR_MONTH);
      expect(sortKey(p.endDate), p.slug).toBeGreaterThanOrEqual(sortKey(p.startDate));
      expect(p.shortDescription.length, p.slug).toBeGreaterThan(0);
    }
  });

  it('sorts newest first without mutating the source list', () => {
    const original = projects.map((p) => p.slug);
    const sorted = getProjectsSorted();
    for (let i = 1; i < sorted.length; i += 1) {
      expect(sortKey(sorted[i - 1].startDate)).toBeGreaterThanOrEqual(sortKey(sorted[i].startDate));
    }
    expect(projects.map((p) => p.slug)).toEqual(original);
  });

  it('groups by start year, newest year first, keeping order within a year', () => {
    const groups = groupProjectsByYear(getProjectsSorted());
    const years = groups.map(([year]) => Number(year));
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(groups.flatMap(([, list]) => list).length).toBe(projects.length);
    for (const [year, list] of groups) {
      expect(list.every((p) => p.startDate.startsWith(year))).toBe(true);
    }
    expect(groupProjectsByYear([])).toEqual([]);
  });
});

describe('demo registry', () => {
  it('builds and recognises demo paths', () => {
    expect(demoPath('citadel-game')).toBe('/projects/citadel-game/demo');
    expect(isDemoPath('/projects/x/demo')).toBe(true);
    expect(isDemoPath('/projects/x')).toBe(false);
  });

  it('only registers demos for real projects whose demoUrl points at the demo route', () => {
    for (const slug of Object.keys(DEMOS)) {
      const project = projects.find((p) => p.slug === slug);
      expect(project, slug).toBeDefined();
      expect(project?.demoUrl).toBe(demoPath(slug));
    }
  });

  it('has a registered demo for every in-site demo link', () => {
    for (const p of projects) {
      if (p.demoUrl && isDemoPath(p.demoUrl)) {
        expect(Object.keys(DEMOS), p.slug).toContain(p.slug);
      }
    }
  });
});

describe('education and hobbies data', () => {
  it('splits course names into code and title', () => {
    expect(splitCourseName('COMP2017: System Programming')).toEqual({
      code: 'COMP2017',
      title: 'System Programming',
    });
    expect(splitCourseName('X: a: b')).toEqual({ code: 'X', title: 'a: b' });
  });

  it('has well-formed education entries', () => {
    for (const e of education) {
      expect(e.startDate).toMatch(YEAR_MONTH);
      expect(e.endDate).toMatch(YEAR_MONTH);
      for (const c of e.courses ?? []) expect(c.name).toContain(': ');
    }
  });

  it('has unique hobby slugs and positive aspect ratios', () => {
    expect(new Set(hobbies.map((h) => h.slug)).size).toBe(hobbies.length);
    for (const h of hobbies) {
      for (const img of h.images) expect(img.aspect).toBeGreaterThan(0);
    }
  });
});
