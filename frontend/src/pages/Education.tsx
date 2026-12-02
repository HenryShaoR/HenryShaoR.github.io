import { PageHeader } from '../components/PageHeader';
import { PageContainer } from '../components/ui/PageContainer';
import { education, splitCourseName, type EducationEntry } from '../data/education';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatRange } from '../lib/date';

export function Education() {
  useDocumentTitle('Education');

  return (
    <PageContainer>
      <PageHeader title="Education" description="My academic journey and key achievements." />

      <div className="flex flex-col gap-6">
        {education.map((edu, idx) => (
          <EducationCard key={edu.school} edu={edu} index={idx} />
        ))}
      </div>
    </PageContainer>
  );
}

function EducationCard({ edu, index }: { edu: EducationEntry; index: number }) {
  return (
    <section className={`card p-6 sm:p-8 opacity-0 animate-fade-in-up stagger-${index + 1}`}>
      {/* Header row */}
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="font-mono text-xs text-text-tertiary">{formatRange(edu.startDate, edu.endDate)}</p>
          <h2 className="mt-2 font-heading text-xl sm:text-2xl font-semibold text-text">
            {edu.school}
          </h2>
          <p className="mt-1 text-text-secondary">{edu.degree}</p>
          {edu.major && <p className="text-sm text-text-tertiary">{edu.major}</p>}
        </div>

        {/* Score */}
        <div className="shrink-0 text-right">
          <p className="eyebrow">{edu.score.label}</p>
          <p className="mt-1 font-heading text-4xl sm:text-5xl font-semibold tracking-tight text-primary leading-none">
            {edu.score.value}
          </p>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-border grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Highlights */}
        <div>
          <h3 className="eyebrow mb-3">Highlights</h3>
          <ul className="flex flex-col gap-2.5">
            {edu.achievements.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-text-secondary">
                <span className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-text-tertiary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Courses */}
        {edu.courses && (
          <div>
            <h3 className="eyebrow mb-3">Key Course Results</h3>
            <ul className="divide-y divide-border">
              {edu.courses.map((course) => {
                const { code, title } = splitCourseName(course.name);
                return (
                  <li
                    key={course.name}
                    className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0 text-sm"
                  >
                    <span className="text-text-secondary">
                      <span className="font-mono text-xs text-text-tertiary mr-2">{code}</span>
                      {title}
                    </span>
                    <span className="font-mono text-text shrink-0">
                      {course.score}
                      <span className="text-text-tertiary">/100</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
