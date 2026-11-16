import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import { getProjectsSorted, type Project } from '../data/projects';
import { formatRange } from '../lib/format';
import { PageHeader } from '../components/PageHeader';
import { Tag } from '../components/Tag';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const MAX_CARD_TAGS = 5;

/** Group projects by year of start date, newest first. */
function groupByYear(projects: Project[]): [string, Project[]][] {
  const map = new Map<string, Project[]>();
  for (const p of projects) {
    const year = p.startDate.split('.')[0];
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(p);
  }
  return [...map.entries()].sort(([a], [b]) => Number(b) - Number(a));
}

export function Projects() {
  useDocumentTitle('Projects');
  const [showSchool, setShowSchool] = useState(true);
  const allProjects = getProjectsSorted();
  const visibleProjects = showSchool ? allProjects : allProjects.filter((p) => !p.isSchool);
  const grouped = groupByYear(visibleProjects);

  return (
    <div className="max-w-3xl lg:max-w-5xl mx-auto px-6 pt-32 pb-28">
      <PageHeader
        title="Projects"
        description={<>A timeline of things I worked on.</>}
      >
        <label className="inline-flex items-center gap-3 cursor-pointer select-none self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowSchool((v) => !v)}
            role="switch"
            aria-checked={showSchool}
            className={clsx(
              'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200',
              showSchool ? 'bg-primary' : 'bg-border-hover',
            )}
          >
            <span
              className={clsx(
                'absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200',
                showSchool && 'translate-x-4',
              )}
            />
          </button>
          <span className="text-sm text-text-secondary">Show school projects</span>
        </label>
      </PageHeader>

      {/* Timeline */}
      <div className="opacity-0 animate-fade-in-up stagger-2">
        {grouped.map(([year, yearProjects], gi) => (
          <section key={year} className={gi > 0 ? 'mt-14' : ''} aria-label={year}>
            {/* Year label */}
            <div className="flex items-center gap-4 mb-6">
              <span className="font-mono text-sm font-medium text-text">{year}</span>
              <div className="flex-1 h-px bg-border" />
              <span className="font-mono text-xs text-text-tertiary">
                {yearProjects.length} {yearProjects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>

            {/* Project cards for this year */}
            <div className="relative ml-1 pl-7 border-l border-border flex flex-col gap-4">
              {yearProjects.map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const shownTags = project.tags.slice(0, MAX_CARD_TAGS);
  const hiddenCount = project.tags.length - shownTags.length;

  return (
    <div className="relative group">
      {/* Timeline dot */}
      <span className="absolute -left-[calc(1.75rem+4.5px)] top-7 w-2 h-2 rounded-full bg-border-hover ring-4 ring-bg transition-colors duration-200 group-hover:bg-primary" />

      <Link to={`/projects/${project.slug}`} className="block card card-hover p-5 sm:p-6">
        {/* Top row: name + date */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
          <h3 className="font-heading text-lg font-semibold text-text group-hover:text-primary transition-colors duration-200">
            {project.name}
          </h3>
          <span className="font-mono text-xs text-text-tertiary shrink-0">
            {formatRange(project.startDate, project.endDate)}
          </span>
        </div>

        {/* Description */}
        <p className="mt-2 text-sm text-text-secondary leading-relaxed line-clamp-2">
          {project.shortDescription}
        </p>

        {/* Tags + view hint */}
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {project.isSchool ? <Tag muted>School</Tag> : <Tag muted>Personal</Tag>}
            {shownTags.map((tag) => (
              <Tag key={tag}>{tag}</Tag>
            ))}
            {hiddenCount > 0 && <Tag muted>+{hiddenCount}</Tag>}
          </div>
          <ArrowRight
            aria-hidden
            className="hidden sm:block w-4 h-4 shrink-0 text-text-tertiary transition-all duration-200 group-hover:text-primary group-hover:translate-x-0.5"
          />
        </div>
      </Link>
    </div>
  );
}
