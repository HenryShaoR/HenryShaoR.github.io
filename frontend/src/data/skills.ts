export interface Skill {
  title: string;
  description: string;
}

/** "What I Do" cards on the home page. */
export const skills: Skill[] = [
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
