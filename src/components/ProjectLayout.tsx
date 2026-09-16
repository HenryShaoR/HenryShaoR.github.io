import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { type Project } from '../data/projects.tsx';
import { ProjectSection } from './ProjectSection';
import { ChevronLeft } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

/** Format "2024.10" → "Oct 2024" */
function formatDate(d: string): string {
  if (d === 'Present') return 'Present';
  const [year, month] = d.split('.');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[Number(month) - 1]} ${year}`;
}

export function ProjectLayout({ project, children }: { project: Project; children?: ReactNode }) {
  return (
    <div className="pt-24 pb-28">
      <div className="max-w-3xl lg:max-w-5xl mx-auto px-6">
        {/* Back link */}
        <div className="opacity-0 animate-fade-in-up">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-tertiary hover:text-primary transition-colors duration-300 mb-8"
          >
            <ChevronLeft className="h- w-4" />
            Back to Projects
          </Link>
        </div>

        {/* Header */}
        <div className="opacity-0 animate-fade-in-up stagger-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-2">
            <h1 className="font-heading text-4xl sm:text-5xl font-bold text-text">
              {project.name}
            </h1>
          </div>
          <p className="text-text-tertiary text-sm mb-10">
            {formatDate(project.startDate)} - {formatDate(project.endDate)}
          </p>
        </div>

        {/* Project Cards (Automatic + Custom) */}
        <div className="flex flex-col gap-6 opacity-0 animate-fade-in-up stagger-2">
          {/* Automatically inserted About section */}
          <ProjectSection title="About This Project">
            <div className="prose prose-sm sm:prose-base max-w-none prose-p:leading-relaxed prose-a:text-primary prose-a:no-underline hover:prose-a:underline">
              <ReactMarkdown>{project.fullDescription}</ReactMarkdown>
            </div>
          </ProjectSection>

          {/* Automatically inserted Skills section */}
          <ProjectSection title="Skills">
            <div className="flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-block px-3 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary border border-primary/15"
                >
                  {tag}
                </span>
              ))}
            </div>
          </ProjectSection>

          {/* Additional custom sections from individual pages */}
          {children}
        </div>
      </div>
    </div>
  );
}
