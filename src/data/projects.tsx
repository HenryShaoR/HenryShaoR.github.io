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
  fullDescription: string;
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
    fullDescription: `**OpenWorld** is a web-based platform that enables users to collaboratively create and expand fictional worlds for games, novels, and tabletop RPGs with the assistance of **generative AI**.

### Core Workflow
World Creation → Entity Design (Characters, Nations, Locations) → **AI Content Generation** → Community Collaboration → World Expansion.

### Key Features
- **Generative AI Integration**: Based on existing content, AI generates related lore, character illustrations, equipment, and connected entities while maintaining strict world consistency.
- **Collaborative Editing**: Creators can allow community contributions, with version control and permission management supporting massive collaborative worldbuilding.
- **Knowledge Graphs**: Manages complex relationships between world entities, providing advanced search and visualisation capabilities.`,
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
    fullDescription: `**OpenBooks** is a full-featured e-commerce platform for books, supporting both brand-new and second-hand book markets.

Users can seamlessly browse, purchase, and list their own books for sale. The platform features a complete, secure checkout flow powered by the **Stripe API**.

### Architecture
Built with a **Spring Boot** backend following the robust MVC architecture. It utilizes **Hibernate ORM** for data persistence and **Redis** for high-performance caching and session management.`,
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
    fullDescription: `**UniTrade** is a peer-to-peer marketplace designed specifically for university students to safely buy and sell second-hand items.

To ensure trust within the community, the platform features strict **student identity verification**. Furthermore, it implements a decentralised **user-based appealing system** rather than relying on traditional centralised admin moderation.

### Tech Stack
Built with **Django** following the MVT pattern. It leverages ORM for robust database interactions, **Redis** for caching, and the **Stripe API** for secure, seamless payments.`,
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
    fullDescription: `Welcome to my personal portfolio website! It serves as a central hub showcasing my academic projects, software engineering experience, and personal interests.

### Design Philosophy
The site was designed with a **minimalist light aesthetic**, heavily featuring modern UI trends like glassmorphism effects and smooth, staggered animations. The background features dynamic, floating mesh blobs that give the site an organic feel.

Built from the ground up using **React**, **TypeScript**, **Vite**, and **Tailwind CSS v4**.`,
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
    fullDescription: `**Lima** is an AI-powered educational platform that helps students improve their speaking skills and enables teachers to monitor student progress in real-time, currently serving clients in Australia and overseas.

I co-founded and led the full-stack development of this application.

### Key Contributions
- **Full-Stack Development**: Built the responsive frontend using **React.js**, **TypeScript**, and **Tailwind CSS**, and developed the backend using **Express.js** and **JavaScript**.
- **Database Architecture**: Designed and implemented the robust **PostgreSQL** database schema to manage users, authentication, and file metadata using **Supabase**.
- **DevOps & CI/CD**: Set up a **CI/CD** pipeline with **GitHub Actions** to automate testing and deployment to **Cloudflare Pages** and an **AWS EC2** instance.
- **Authentication**: Integrated **Single Sign-On (SSO)** with multiple **OAuth** providers to accelerate user logins.`,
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
    fullDescription: `An AI computer vision project focused on accurately detecting and classifying various fungi species from images.

### Model Architecture
I fine-tuned **YOLOv8** detection and classification models to process the visual data. 

To improve overall classification reliability, I used **logistic regression** and **random forest classifiers** to verify visual clues against non-visible attributes (such as odour and environmental context).`,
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
    fullDescription: `**OAText** is an online book reading and publishing platform where users can seamlessly write their own books or articles, read others' work, and engage in real-time chat.

This project was my first major foray into full-stack web development.

### Technical Implementation
- **Frontend**: Developed a responsive and intuitive user interface using **TypeScript**, **React.js**, and **Tailwind CSS**.
- **Backend APIs**: Implemented robust RESTful APIs using **Express.js** to handle complex user interactions and business logic.
- **Real-Time Features**: Integrated **WebSocket (WS)** to enable real-time messaging and low-latency communication between readers.
- **Database**: Designed and managed a NoSQL **MongoDB** schema, ensuring highly efficient data storage and retrieval.`,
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
    fullDescription: `A Java-based implementation of the popular **Citadel** board game, developed as a major component of an INFO1113 assignment.

The game was designed from the ground up strictly utilizing **Object-Oriented Programming (OOP)** principles. It features a complete single-player experience with a custom **computer player algorithm** that allows users to play against a challenging AI opponent.`,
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
    fullDescription: `Developed as part of a COMP2017 assignment, **PointerPro Animate Service** is a highly concurrent C-based program that allows multiple clients to work on the same shared canvas simultaneously.

### Systems Programming
This project heavily involved practicing and implementing core low-level system programming concepts, including:
- **Inter-Process Communication (IPC)**
- **Mutexes and Semaphores** for thread safety
- **Manual Memory Management** and pointer arithmetic`,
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
