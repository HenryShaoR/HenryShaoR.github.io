import type { ComponentType, SVGProps } from 'react';
import { Github, Linkedin } from '../components/Icons';

/** Site-wide identity and navigation: the single source for names and links. */
export const SITE_NAME = 'Ruiheng Shao';

export interface NavItem {
  to: string;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home' },
  { to: '/projects', label: 'Projects' },
  { to: '/education', label: 'Education' },
  { to: '/hobbies', label: 'Hobbies' },
];

export interface SocialLink {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const SOCIAL_LINKS: SocialLink[] = [
  { href: 'https://github.com/HenryShaoR', label: 'GitHub', Icon: Github },
  { href: 'https://www.linkedin.com/in/ruihengshao', label: 'LinkedIn', Icon: Linkedin },
];
