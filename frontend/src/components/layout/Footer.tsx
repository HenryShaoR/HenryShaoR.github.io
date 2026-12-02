import { SITE_NAME, SOCIAL_LINKS } from '../../config/site';
import { ExternalLink } from '../ui/links';

export function Footer() {
  return (
    <footer className="mt-auto">
      <div className="max-w-3xl lg:max-w-5xl mx-auto px-6">
        <div className="border-t border-border py-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-xs text-text-tertiary">
            &copy; {new Date().getFullYear()} {SITE_NAME}
          </p>
          <div className="flex items-center gap-1 -ml-2 sm:ml-0 sm:-mr-2">
            {SOCIAL_LINKS.map(({ href, label, Icon }) => (
              <ExternalLink
                key={label}
                href={href}
                aria-label={label}
                className="p-2 rounded-full text-text-tertiary hover:text-text hover:bg-surface-hover transition-colors duration-200"
              >
                <Icon className="w-[18px] h-[18px]" />
              </ExternalLink>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
