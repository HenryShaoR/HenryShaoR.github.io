import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getProjectsSorted, type Project } from '../data/projects.tsx';
import { ArrowRight } from 'lucide-react';

/** Format "2024.10" → "Oct 2024" */
function formatDate(d: string): string {
  if (d === 'Present') return 'Present';
  const [year, month] = d.split('.');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[Number(month) - 1]} ${year}`;
}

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
  const [showSchool, setShowSchool] = useState(true);
  const allProjects = getProjectsSorted();
  const visibleProjects = showSchool
    ? allProjects
    : allProjects.filter((p) => !p.isSchool);
  const grouped = groupByYear(visibleProjects);

  return (
    <div className="pt-24 pb-28">
      <section className="max-w-3xl lg:max-w-5xl mx-auto px-6">
        <div className="lg:flex justify-between items-center mb-6">
          {/* Header */}
          <div className="opacity-0 animate-fade-in-up">
            <h1 className="font-heading text-4xl sm:text-5xl font-bold text-text mb-2">
              Projects
            </h1>
            <p className="text-text-secondary max-w-2xl">
              A timeline of things I&rsquo;ve built - personal and academic.
            </p>
          </div>

          {/* Toggle */}
          <div className="flex items-center gap-3 opacity-0 animate-fade-in-up stagger-1 mt-2 lg:mt-0">
            <button
              type="button"
              onClick={() => setShowSchool((v) => !v)}
              className={[
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent',
                'transition-colors duration-300 ease-in-out focus:outline-none',
                showSchool ? 'bg-primary' : 'bg-border',
              ].join(' ')}
              role="switch"
              aria-checked={showSchool}
              aria-label="Show school projects"
            >
              <span
                className={[
                  'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md',
                  'transition-transform duration-300 ease-in-out',
                  showSchool ? 'translate-x-5' : 'translate-x-0',
                ].join(' ')}
              />
            </button>
            <span className="text-sm text-text-secondary font-medium">
              Show school projects
            </span>
          </div>
        </div>

        {/* Timeline */}
        <div className="relative opacity-0 animate-fade-in-up stagger-2">
          {grouped.map(([year, yearProjects], gi) => (
            <div key={year} className={gi > 0 ? 'mt-10' : ''}>
              {/* Year label */}
              <div className="flex items-center gap-3 mb-6">
                <span className="font-heading text-lg font-bold text-primary">
                  {year}
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Project cards for this year */}
              <div className="relative pl-8 border-l-2 border-border/60 flex flex-col gap-6">
                {yearProjects.map((project) => (
                  <ProjectCard key={project.slug} project={project} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ProjectCard({ project }: { project: Project }) {
  return (
    <div className="relative">
      {/* Timeline dot */}
      <div className="absolute -left-[calc(2rem+5px)] top-6 w-3 h-3 rounded-full bg-primary border-2 border-bg" />

      <Link
        to={`/projects/${project.slug}`}
        className="block p-5 sm:p-6 rounded-2xl bg-surface/[0.5] border border-border hover:border-border-hover glow-hover transition-all duration-300 group"
      >
        {/* Top row: name + date */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
          <h3 className="font-heading text-lg font-semibold text-text group-hover:text-primary transition-colors duration-300">
            {project.name}
          </h3>
          <span className="text-xs text-text-tertiary shrink-0">
            {formatDate(project.startDate)} – {formatDate(project.endDate)}
          </span>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {project.tags.map((tag) => (
            <span
              key={tag}
              className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-primary/8 text-primary/80 border border-primary/12"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Description */}
        <p className="text-sm text-text-secondary leading-relaxed line-clamp-2">
          {project.shortDescription}
        </p>

        {/* View more hint */}
        <div className="flex items-center gap-1 mt-3 text-primary/60 group-hover:text-primary transition-colors duration-300">
          <span className="text-xs font-medium">
            View details
          </span>
          <ArrowRight size={16} />
        </div>
      </Link>
    </div>
  );
}
