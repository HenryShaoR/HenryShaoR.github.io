import { ArrowUpRight } from 'lucide-react';
import { Github, Linkedin } from '../components/Icons';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const skills = [
  {
    title: 'Python',
    description:
      'Building robust tools and applications with Python - from scripting to data-driven solutions.',
  },
  {
    title: 'System Programming',
    description:
      'Low-level development close to hardware - performance-critical code, memory management, and OS internals.',
  },
  {
    title: 'Object-Oriented Programming',
    description:
      'Designing clean, maintainable architectures with SOLID principles and effective design patterns.',
  },
  {
    title: 'Full-stack Development',
    description:
      'End-to-end web applications - from responsive front-ends to scalable back-end APIs and databases.',
  },
];

const socials = [
  { href: 'https://github.com/HenryShaoR', label: 'GitHub', Icon: Github },
  { href: 'https://www.linkedin.com/in/ruihengshao', label: 'LinkedIn', Icon: Linkedin },
];

export function Home() {
  useDocumentTitle();

  return (
    <div className="max-w-3xl lg:max-w-5xl mx-auto px-6 pt-36 sm:pt-44 pb-28">
      {/* ── Hero ── */}
      <section>
        <p className="eyebrow opacity-0 animate-fade-in-up">Hello, I&rsquo;m</p>

        <h1 className="mt-4 font-heading text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.05] tracking-tight text-text opacity-0 animate-fade-in-up stagger-1">
          Ruiheng <span className="text-text-tertiary font-medium">(Henry)</span> Shao
        </h1>

        <div className="opacity-0 animate-fade-in-up stagger-2">
          <p className="mt-6 text-lg sm:text-xl text-text-secondary max-w-2xl leading-relaxed">
            Penultimate-year Software Engineering student at the{' '}
            <span className="text-text font-medium">University of Sydney</span>, majoring in
            Computer Engineering.
          </p>
          <p className="mt-3 text-base text-text-tertiary max-w-xl leading-relaxed">
            Passionate about building elegant software: from low-level systems to full-stack
            applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-9 opacity-0 animate-fade-in-up stagger-3">
          {socials.map(({ href, label, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 pl-4 pr-3.5 py-2 rounded-full card card-hover text-sm font-medium text-text-secondary hover:text-text"
            >
              <Icon className="w-4 h-4" />
              {label}
              <ArrowUpRight className="w-3.5 h-3.5 text-text-tertiary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          ))}
        </div>
      </section>

      {/* ── What I Do ── */}
      <section className="mt-24 sm:mt-28">
        <h2 className="eyebrow mb-6 opacity-0 animate-fade-in-up stagger-4">What I Do</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skills.map((skill, i) => (
            <div
              key={skill.title}
              className={`card card-hover p-6 opacity-0 animate-fade-in-up stagger-${i + 4}`}
            >
              <h3 className="font-heading text-lg font-semibold text-text">{skill.title}</h3>
              <p className="mt-1.5 text-sm text-text-secondary leading-relaxed">
                {skill.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
