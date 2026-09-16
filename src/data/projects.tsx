import { OpenWorld } from '../pages/projects/OpenWorld';
import { OpenBooks } from '../pages/projects/OpenBooks';
import { UniTrade } from '../pages/projects/UniTrade';
import { PersonalWebsite } from '../pages/projects/PersonalWebsite';
import { Lima } from '../pages/projects/Lima';
import { MushroomDetection } from '../pages/projects/MushroomDetection';
import { OAText } from '../pages/projects/OAText';
import { CitadelGame } from '../pages/projects/CitadelGame';
import { PointerProAnimateService } from '../pages/projects/PointerProAnimateService';
import type { ReactNode } from 'react';

export type Project = {
  slug: string;
  name: string;
  startDate: string;
  endDate: string;
  isSchool: boolean;
  tags: string[];
  shortDescription: string;
  fullDescription: string[];
  page: ReactNode;
};

export const projects: Project[] = [
  {
    slug: 'openworld',
    name: 'OpenWorld',
    startDate: '2026.08',
    endDate: 'Present',
    isSchool: true,
    tags: ['React', 'Vite', 'TypeScript', 'FastAPI', 'PostgreSQL', 'S3', 'CI/CD', 'Redis'],
    shortDescription:
      'An AI-assisted collaborative worldbuilding platform for game design — enabling users to create fictional worlds with generative AI, knowledge graphs, and community collaboration.',
    fullDescription: [
      'OpenWorld is a web-based platform that enables users to collaboratively create and expand fictional worlds for games, novels, and tabletop RPGs with the assistance of generative AI.',
      'The workflow includes: World Creation → Entity Design (Characters, Nations, Locations, etc.) → AI Content Generation → Community Collaboration → World Expansion.',
      'Users can create world elements such as characters, factions, locations, and histories. Based on existing content, AI generates related lore, character illustrations, equipment, and connected entities while maintaining world consistency.',
      'Creators can allow community contributions, with version control and permission management supporting collaborative worldbuilding.',
      'Key deliverables include a knowledge graph for managing relationships between world entities, community editing with version control, and search/visualisation capabilities.',
    ],
    page: <OpenWorld />,
  },
  {
    slug: 'openbooks',
    name: 'OpenBooks',
    startDate: '2026.08',
    endDate: 'Present',
    isSchool: true,
    tags: ['React', 'Vite', 'TypeScript', 'Spring Boot', 'Hibernate', 'PostgreSQL', 'Redis', 'MVC', 'Stripe API'],
    shortDescription:
      'An online book shopping and used book selling platform — allowing users to buy brand-new or second-hand books and sell their own.',
    fullDescription: [
      'OpenBooks is a full-featured e-commerce platform for books, supporting both new and second-hand book markets.',
      'Users can browse, purchase, and list books for sale. The platform features a complete checkout flow powered by Stripe for secure payment processing.',
      'Built with a Spring Boot backend following MVC architecture, with Hibernate ORM for data persistence and Redis for caching and session management.',
    ],
    page: <OpenBooks />,
  },
  {
    slug: 'unitrade',
    name: 'UniTrade',
    startDate: '2026.08',
    endDate: 'Present',
    isSchool: true,
    tags: ['React', 'Vite', 'TypeScript', 'Django', 'ORM', 'PostgreSQL', 'Redis', 'MVT', 'Stripe API'],
    shortDescription:
      'An online second-hand trading platform for university students — featuring student identity verification and a user-based appealing system.',
    fullDescription: [
      'UniTrade is a peer-to-peer marketplace designed specifically for university students to buy and sell second-hand items.',
      'Key features include student identity verification to ensure trust within the community, and a decentralised user-based appealing system instead of relying on centralised admin moderation.',
      'Built with Django following the MVT pattern, with ORM for database interactions, Redis for caching, and Stripe API for secure payments.',
    ],
    page: <UniTrade />,
  },
  {
    slug: 'personal-website',
    name: 'Personal Website',
    startDate: '2026.09',
    endDate: 'Present',
    isSchool: false,
    tags: ['React', 'Vite', 'TypeScript', 'Tailwind CSS'],
    shortDescription:
      'This portfolio website — built with a minimalist light aesthetic, glassmorphism effects, and smooth animations.',
    fullDescription: [
      'A personal portfolio website showcasing projects, education, and interests.',
      'Features a floating glassmorphism navbar, animated mesh blob backgrounds, and a carefully crafted soft blue/indigo design system.',
      'Built with React, TypeScript, Vite, and Tailwind CSS v4.',
    ],
    page: <PersonalWebsite />
  },
  {
    slug: 'lima',
    name: 'Lima',
    startDate: '2025.01',
    endDate: '2026.01',
    isSchool: false,
    tags: ['React', 'TypeScript', 'Tailwind CSS', 'Express.js', 'PostgreSQL', 'Supabase', 'AWS S3', 'AWS EC2', 'CI/CD', 'SSO/OAuth'],
    shortDescription:
      'An AI-assisted online language learning platform — helping students improve speaking skills while enabling teachers to monitor progress, with clients in Australia and overseas.',
    fullDescription: [
      'Led and contributed to the full-stack development of Lima, an AI-powered educational platform that helps students improve their speaking skills and enables teachers to monitor student progress, with clients in Australia and overseas.',
      'Developed the frontend using React.js, TypeScript, and Tailwind CSS, and built the backend using Express.js and JavaScript.',
      'Designed and implemented the PostgreSQL database schema to manage users, authentication, and file metadata, using Supabase for database hosting and AWS S3 for file storage.',
      'Set up a CI/CD pipeline with GitHub Actions to automate testing and deployment to Cloudflare Pages and an AWS EC2 instance, reducing testing and deployment time.',
      'Integrated Single Sign-On (SSO) authentication with multiple OAuth providers to accelerate user logins.',
    ],
    page: <Lima />
  },
  {
    slug: 'mushroom-detection',
    name: 'Mushroom Detection',
    startDate: '2025.03',
    endDate: '2025.05',
    isSchool: true,
    tags: ['Python', 'YOLOv8', 'Logistic Regression', 'Random Forest', 'Computer Vision'],
    shortDescription:
      'Fine-tuned YOLOv8 models for fungi species detection and classification, verified with logistic regression and random forest against non-visible attributes.',
    fullDescription: [
      'Fine-tuned YOLOv8 detection and classification models to detect and classify fungi species from images.',
      'Used logistic regression and random forest classifiers to verify visual clues against non-visible attributes such as odour and environment, improving overall classification reliability.',
    ],
    page: <MushroomDetection />,
  },
  {
    slug: 'oatext',
    name: 'OAText',
    startDate: '2024.10',
    endDate: '2025.02',
    isSchool: false,
    tags: ['React', 'Vite', 'TypeScript', 'Express.js', 'MongoDB', 'WebSocket'],
    shortDescription:
      'An online book reading and publishing platform — a first full-stack project where users can write their own books/articles or read others\' work.',
    fullDescription: [
      'Built an online reading platform with real-time chat functionality.',
      'Developed the frontend using TypeScript, React.js, and Tailwind CSS to build responsive and intuitive user interfaces.',
      'Implemented RESTful APIs using Express.js and JavaScript backend to handle user interactions and business logic.',
      'Designed and managed the MongoDB schema, ensuring efficient data storage and retrieval.',
      'Implemented WebSocket (WS) to enable real-time messaging and low-latency communication.',
    ],
    page: <OAText />
  },
  {
    slug: 'citadel-game',
    name: 'Citadel Game',
    startDate: '2025.09',
    endDate: '2025.10',
    isSchool: true,
    tags: ['Java', 'OOP', 'Game Development'],
    shortDescription:
      'A Java-based Citadel game developed as part of an INFO1113 assignment, featuring an implemented computer player algorithm.',
    fullDescription: [
      'Developed a Java-based Citadel game as part of an INFO1113 assignment.',
      'Designed and implemented the game utilizing Object-Oriented Programming (OOP) principles.',
      'Implemented a computer player algorithm to allow single-player gameplay against an AI.',
    ],
    page: <CitadelGame />
  },
  {
    slug: 'pointerpro-animate-service',
    name: 'PointerPro Animate Service',
    startDate: '2026.04',
    endDate: '2026.06',
    isSchool: true,
    tags: ['C', 'IPC', 'Concurrency', 'Memory Management'],
    shortDescription:
      'A C-based concurrent program allowing multiple clients to work on the same canvas simultaneously.',
    fullDescription: [
      'Developed the PointerPro Animate Service as part of a COMP2017 assignment.',
      'Created a C-based program that allows multiple clients to work on the same canvas at the same time.',
      'Practiced and implemented core system programming concepts including Inter-Process Communication (IPC), mutexes, semaphores, and manual memory management.',
    ],
    page: <PointerProAnimateService />
  },
];

/** Returns projects sorted newest-first by start date. */
export function getProjectsSorted(): Project[] {
  return [...projects].sort((a, b) => {
    // Parse "2026.08" → 202608 for comparison
    const toNum = (d: string) =>
      d === 'Present' ? 999999 : Number(d.replace('.', ''));
    return toNum(b.startDate) - toNum(a.startDate);
  });
}

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
