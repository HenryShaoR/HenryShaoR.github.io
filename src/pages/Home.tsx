import { Github, Linkedin } from '../components/Icons';

const skills = [
  {
    icon: '🐍',
    title: 'Python',
    description:
      'Building robust tools and applications with Python — from scripting to data-driven solutions.',
  },
  {
    icon: '⚙️',
    title: 'System Programming',
    description:
      'Low-level development close to hardware — performance-critical code, memory management, and OS internals.',
  },
  {
    icon: '🧱',
    title: 'Object-Oriented Programming',
    description:
      'Designing clean, maintainable architectures with SOLID principles and effective design patterns.',
  },
  {
    icon: '🌐',
    title: 'Full-stack Development',
    description:
      'End-to-end web applications — from responsive front-ends to scalable back-end APIs and databases.',
  },
];

export function Home() {
  return (
    <div className="pt-16">

      {/* ── Hero Section ── */}
      <section className="max-w-3xl lg:max-w-5xl mx-auto px-6 pt-16 pb-12">
        {/* Greeting */}
        <div className="opacity-0 animate-fade-in-up">
          <p className="text-primary font-medium text-sm tracking-widest uppercase mb-5">
            Hello, I&rsquo;m
          </p>
        </div>

        {/* Name */}
        <div className="opacity-0 animate-fade-in-up stagger-1">
          <h1 className="font-heading text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight tracking-tight text-text mb-6">
            Henry Shao
          </h1>
        </div>

        {/* Subtitle */}
        <div className="opacity-0 animate-fade-in-up stagger-2">
          <p className="text-xl sm:text-2xl text-text-secondary max-w-2xl leading-relaxed mb-3">
            Penultimate Software Engineering student at the{' '}
            <span className="text-primary font-medium">University of Sydney</span>,
            majoring in Computer Engineering.
          </p>
          <p className="text-base text-text-tertiary max-w-xl leading-relaxed">
            Passionate about building elegant software&mdash;from low-level systems
            to full-stack applications.
          </p>
        </div>

        {/* Social links */}
        <div className="flex items-center gap-3 mt-8 opacity-0 animate-fade-in-up stagger-3">
          <a
            href="https://github.com/HenryShaoR"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass glow-hover text-sm font-medium text-text-secondary hover:text-primary transition-colors duration-300"
          >
            <Github className="w-4 h-4" />
            GitHub
          </a>
          <a
            href="https://www.linkedin.com/in/ruihengshao"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass glow-hover text-sm font-medium text-text-secondary hover:text-primary transition-colors duration-300"
          >
            <Linkedin className="w-4 h-4" />
            LinkedIn
          </a>
        </div>
      </section>

      {/* ── Skills Section ── */}
      <section className="max-w-3xl lg:max-w-5xl mx-auto px-6 pb-28">
        <div className="opacity-0 animate-fade-in-up stagger-4">
          <h2 className="text-xs font-semibold text-text-tertiary uppercase tracking-widest mb-6">
            What I Do
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skills.map((skill, i) => (
            <div
              key={skill.title}
              className={`p-6 rounded-2xl bg-surface/[0.5] border border-border opacity-0 animate-fade-in-up stagger-${i + 4} hover:scale-[1.02] transition-transform duration-300`}
            >
              <div className="text-2xl mb-3">{skill.icon}</div>
              <h3 className="font-heading font-semibold text-text mb-1.5">
                {skill.title}
              </h3>
              <p className="text-sm text-text-secondary leading-relaxed">
                {skill.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
