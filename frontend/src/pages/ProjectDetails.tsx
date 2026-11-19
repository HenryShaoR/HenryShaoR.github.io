import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { type Project } from '../data/projects';
import { Github } from '../components/Icons';
import { Tag } from '../components/Tag';
import { formatRange } from '../lib/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function MetaItem({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      {label && <dt className="eyebrow">{label}</dt>}
      <dd className="mt-1 text-sm text-text">{children}</dd>
    </div>
  );
}

export function ProjectDetails({ project }: { project: Project }) {
  useDocumentTitle(project.name);
  const hasLinks = Boolean(project.githubUrl || project.demoUrl);

  return (
    <article className="max-w-5xl mx-auto px-6 pt-32 pb-28">
      {/* Back link */}
      <div className="flex opacity-0 animate-fade-in-up items-center justify-between">
        <Link
          to="/projects"
          className="group inline-flex items-center gap-1.5 text-sm text-text-tertiary hover:text-text transition-colors duration-200"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          All projects
        </Link>

        {hasLinks && (
          <div className="flex flex-wrap gap-2 ">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full card card-hover text-sm font-medium text-text-secondary hover:text-text"
              >
                <Github className="h-4 w-4" />
                GitHub
              </a>
            )}
            {project.demoUrl && (
              project.demoUrl.startsWith('/') && project.demoUrl !== '/' ? (
                <Link
                  to={project.demoUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary text-white text-sm font-medium shadow-sm shadow-primary/25 hover:bg-primary-dark transition-colors duration-200"
                >
                  View Project
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary text-white text-sm font-medium shadow-sm shadow-primary/25 hover:bg-primary-dark transition-colors duration-200"
                >
                  View Project
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )
            )}
          </div>
        )}
      </div>

      {/* Header */}
      <header className="mt-8 opacity-0 animate-fade-in-up stagger-1">
        <h1 className="font-heading text-4xl sm:text-5xl font-semibold tracking-tight text-text leading-[1.1]">
          {project.name}
        </h1>
        <p className="mt-4 text-lg text-text-secondary leading-relaxed">
          {project.shortDescription}
        </p>
      </header>

      {/* Metadata strip */}
      <div className="mt-8 py-5 border-y border-border opacity-0 animate-fade-in-up stagger-2">
        <dl className="grid grid-cols-2 sm:grid-cols-[auto_auto_1fr] gap-x-10 gap-y-4">
          <MetaItem label="Period">
            <span className="font-mono text-[13px]">
              {formatRange(project.startDate, project.endDate)}
            </span>
          </MetaItem>
          <MetaItem label="Type">{project.isSchool ? 'School project' : 'Personal project'}</MetaItem>
          {project.role && (
            <div className="col-span-2 sm:col-span-1">
              <MetaItem label="Role">{project.role}</MetaItem>
            </div>
          )}
          {project.tags.length > 0 && (
            <div className="col-span-full">
              <MetaItem>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </div>
              </MetaItem>
            </div>
          )}
        </dl>
      </div>

      {/* Article body */}
      <div
        className={[
          'mt-10 opacity-0 animate-fade-in-up stagger-3',
          'prose prose-neutral max-w-none',
          'prose-p:text-text-secondary prose-p:leading-relaxed',
          'prose-li:text-text-secondary prose-li:my-1.5 prose-li:marker:text-text-tertiary',
          'prose-headings:font-heading prose-headings:font-semibold prose-headings:text-text prose-headings:tracking-tight',
          'prose-h3:text-xl prose-h3:mt-10 prose-h3:mb-3',
          'prose-strong:text-text prose-strong:font-semibold',
          'prose-a:text-primary prose-a:no-underline hover:prose-a:underline',
          'prose-code:font-mono prose-code:text-[0.85em] prose-code:font-normal prose-code:text-text prose-code:bg-bg-alt prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:before:content-none prose-code:after:content-none',
        ].join(' ')}
      >
        <ReactMarkdown>{project.fullDescription}</ReactMarkdown>
      </div>
    </article>
  );
}
