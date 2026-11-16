import { PageHeader } from '../components/PageHeader';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatRange } from '../lib/format';

type EducationEntry = {
  school: string;
  degree: string;
  major?: string;
  date: string;
  achievements: string[];
  score: {
    label: string;
    value: string;
  };
  courses?: {
    name: string;
    score: string;
  }[];
};

const educationData: EducationEntry[] = [
  {
    school: 'The University of Sydney',
    degree: 'Bachelor of Engineering Honours (Software)',
    major: 'Major in Computer Engineering',
    date: formatRange('2024.07', '2028.07'),
    achievements: [
      'Academic Merit Prize for 2025',
      "Dean's List of Excellence in Academic Performance for 2025",
      'Dalyell Scholar',
    ],
    score: { label: 'WAM', value: '91' },
    courses: [
      { name: 'COMP2017: System Programming', score: '97' },
      { name: 'SOFT2201: Software Construction and Design 1', score: '98' },
      { name: 'INFO1113: Object-Oriented Programming', score: '97' },
    ],
  },
  {
    school: 'Knox Grammar School',
    degree: 'High School',
    date: formatRange('2019.01', '2023.11'),
    achievements: ['Dux of Year 11 Mathematics', 'Student leader of the Knox CID Committee'],
    score: { label: 'ATAR', value: '97.75' },
  },
];

export function Education() {
  useDocumentTitle('Education');

  return (
    <div className="max-w-3xl lg:max-w-5xl mx-auto px-6 pt-32 pb-28">
      <PageHeader title="Education" description="My academic journey and key achievements." />

      <div className="flex flex-col gap-6">
        {educationData.map((edu, idx) => (
          <section
            key={edu.school}
            className={`card p-6 sm:p-8 opacity-0 animate-fade-in-up stagger-${idx + 1}`}
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0">
                <p className="font-mono text-xs text-text-tertiary">{edu.date}</p>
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
                      const [code, ...rest] = course.name.split(': ');
                      return (
                        <li
                          key={course.name}
                          className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0 text-sm"
                        >
                          <span className="text-text-secondary">
                            <span className="font-mono text-xs text-text-tertiary mr-2">{code}</span>
                            {rest.join(': ')}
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
        ))}
      </div>
    </div>
  );
}
