export function Education() {
  type educationDataType = {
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
  }

  const educationData: educationDataType[] = [
    {
      school: 'The University of Sydney',
      degree: 'Bachelor of Engineering Honours (Software)',
      major: 'Major in Computer Engineering',
      date: '2024.07 - 2028.07',
      achievements: [
        'Academic Merit Prize for 2025',
        "Dean's List of Excellence in Academic Performance for 2025",
        'Dalyell Scholar',
      ],
      score: {
        label: 'WAM',
        value: '91'
      },
      courses: [
        { name: 'COMP2017: System Programming', score: '97/100' },
        { name: 'SOFT2201: Software Construction and Design 1', score: '98/100' },
        { name: 'INFO1113: Object-Oriented Programming', score: '97/100' },
      ],
    },
    {
      school: 'Knox Grammar School',
      degree: 'High School',
      date: '2019.01 - 2023.11',
      achievements: [
        'Dux of Year 11 Mathematics',
        'Student leader of the Knox CID Committee',
      ],
      score: {
        label: 'ATAR',
        value: '97.75'
      },
    },
  ];

  return (
    <div className="pt-24 pb-28">
      <section className="max-w-3xl lg:max-w-5xl mx-auto px-6">
        <div className="opacity-0 animate-fade-in-up">
          <h1 className="font-heading text-4xl sm:text-5xl font-bold text-text mb-2">
            Education
          </h1>
          <p className="text-text-secondary mb-12 max-w-2xl">
            My academic journey and key achievements.
          </p>
        </div>

        <div className="flex flex-col gap-8">
          {educationData.map((edu, idx) => (
            <div
              key={edu.school}
              className={`p-6 sm:p-8 rounded-3xl bg-surface/[0.5] border border-border glow-hover opacity-0 animate-fade-in-up stagger-${idx + 1}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-heading text-2xl font-semibold text-text mb-1">
                    {edu.degree}
                  </h2>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-text-secondary">
                    <span className="font-medium text-primary">
                      {edu.school}
                    </span>
                    <span className="hidden sm:inline text-border">•</span>
                    <span className="text-sm">{edu.date}</span>
                  </div>
                  {edu.major && (
                    <p className="text-sm text-text-tertiary mt-1">{edu.major}</p>
                  )}
                </div>

                {/* Metrics Badge */}
                <div
                  key={edu.score.label}
                  className="flex flex-col items-end sm:items-center bg-primary/10 border border-primary/20 rounded-xl px-4 py-2"
                >
                  <span className="text-xs font-semibold text-primary/80 uppercase tracking-wide">
                    {edu.score.label}
                  </span>
                  <span className="font-heading font-bold text-xl text-primary">
                    {edu.score.value}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Achievements List */}
                <div>
                  <h3 className="text-xs font-semibold text-text-tertiary uppercase tracking-widest mb-3">
                    Highlights
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {edu.achievements.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-text-secondary">
                        <span className="text-primary mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Courses List */}
                {edu.courses && (
                  <div>
                    <h3 className="text-xs font-semibold text-text-tertiary uppercase tracking-widest mb-3">
                      Key Course Results
                    </h3>
                    <div className="flex flex-col gap-2">
                      {edu.courses.map((course, i) => (
                        <div
                          key={i}
                          className="flex justify-between items-center bg-surface/60 border border-border/50 rounded-lg p-2.5 text-sm"
                        >
                          <span className="text-text-secondary font-medium max-w-[75%] truncate" title={course.name}>
                            {course.name}
                          </span>
                          <span className="font-semibold text-primary shrink-0">
                            {course.score}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
