import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getProjectsSorted, groupProjectsByYear, type Project } from '../data/projects';
import { formatRange } from '../lib/date';
import { PageHeader } from '../components/PageHeader';
import { Tag } from '../components/Tag';
import { PageContainer } from '../components/ui/PageContainer';
import { Switch } from '../components/ui/Switch';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const MAX_CARD_TAGS = 5;

export function Projects() {
  useDocumentTitle('Projects');
  const [showSchool, setShowSchool] = useState(true);
  const allProjects = getProjectsSorted();
  const visibleProjects = showSchool ? allProjects : allProjects.filter((p) => !p.isSchool);
  const grouped = groupProjectsByYear(visibleProjects);

  return (
    <PageContainer>
      <PageHeader title="Projects" description={<>A timeline of things I worked on.</>}>
        <Switch
          checked={showSchool}
          onChange={setShowSchool}
          label="Show school projects"
          className="self-start sm:self-auto"
        />
      </PageHeader>

      {/* Timeline */}
      <div className="opacity-0 animate-fade-in-up stagger-2">
        {grouped.map(([year, yearProjects], gi) => (
          <YearSection key={year} year={year} projects={yearProjects} first={gi === 0} />
        ))}
      </div>
    </PageContainer>
  );
}

function YearSection({ year, projects, first }: { year: string; projects: Project[]; first: boolean }) {
  return (
    <section className={first ? '' : 'mt-14'} aria-label={year}>
      {/* Year label */}
      <div className="flex items-center gap-4 mb-6">
        <span className="font-mono text-sm font-medium text-text">{year}</span>
        <div className="flex-1 h-px bg-border" />
        <span className="font-mono text-xs text-text-tertiary">
          {projects.length} {projects.length === 1 ? 'project' : 'projects'}
        </span>
      </div>

      {/* Project cards for this year */}
      <div className="relative ml-1 pl-7 border-l border-border flex flex-col gap-4">
        {projects.map((project) => (
          <ProjectCard key={project.slug} project={project} />
        ))}
      </div>
    </section>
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
