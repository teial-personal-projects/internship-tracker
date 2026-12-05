import type { Application } from '@shared/schemas';
import { ExternalLink } from 'lucide-react';
import { getExternalUrl } from '@/lib/externalUrl';

export function ApplicationLinks({ app }: { app: Pick<Application, 'job_link' | 'app_link'> }) {
  const posting = getExternalUrl(app.job_link);
  const application = getExternalUrl(app.app_link);
  const links = [
    { href: posting, label: 'View posting' },
    { href: application === posting ? undefined : application, label: 'Application site' },
  ];

  if (!posting && !application) return null;

  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
      {links.map(({ href, label }) => href && (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-[var(--accent-dark)] underline underline-offset-2 focus-visible:outline-2"
        >
          {label}
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
