import type { YearMonth } from '../lib/date';

export interface CourseResult {
  /** "CODE: Title", e.g. "COMP2017: System Programming". */
  name: string;
  score: string;
}

export interface EducationEntry {
  school: string;
  degree: string;
  major?: string;
  startDate: YearMonth;
  endDate: YearMonth;
  achievements: string[];
  score: {
    label: string;
    value: string;
  };
  courses?: CourseResult[];
}

export const education: EducationEntry[] = [
  {
    school: 'The University of Sydney',
    degree: 'Bachelor of Engineering Honours (Software)',
    major: 'Major in Computer Engineering',
    startDate: '2024.07',
    endDate: '2028.07',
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
    startDate: '2019.01',
    endDate: '2023.11',
    achievements: ['Dux of Year 11 Mathematics', 'Student leader of the Knox CID Committee'],
    score: { label: 'ATAR', value: '97.75' },
  },
];

/** Split "COMP2017: System Programming" into its code and title. */
export function splitCourseName(name: string): { code: string; title: string } {
  const [code, ...rest] = name.split(': ');
  return { code, title: rest.join(': ') };
}
