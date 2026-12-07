import React from 'react';
import { useI18n } from '../i18n';
import { canUseTauriExternalOpener, openTauriExternalUrl } from '../utils/platform';

export interface SocialLinkItem {
  id: 'instagram' | 'youtube' | 'itchio' | 'github' | 'linkedin' | 'letterboxd';
  label: string;
  handle: string;
  url: string;
}

export const DEVELOPER_SOCIAL_LINKS: readonly SocialLinkItem[] = [
  {
    id: 'github',
    label: 'GitHub',
    handle: 'antrikotveguller',
    url: 'https://github.com/antrikotveguller',
  },
  {
    id: 'itchio',
    label: 'itch.io',
    handle: 'antrikotveguller.itch.io',
    url: 'https://antrikotveguller.itch.io/',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@AntrikotVeGuller',
    url: 'https://www.youtube.com/@AntrikotVeGuller',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@antrikotveguller',
    url: 'https://www.instagram.com/antrikotveguller/',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'in/antrikotveguller',
    url: 'https://www.linkedin.com/in/antrikotveguller/',
  },
  {
    id: 'letterboxd',
    label: 'Letterboxd',
    handle: '@antrikotvegul',
    url: 'https://letterboxd.com/antrikotvegul/',
  },
] as const;

function SocialIcon({ id, size = 14 }: { id: SocialLinkItem['id']; size?: number }) {
  if (id === 'instagram') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="4.5" width="20" height="15" rx="4" />
        <path d="M10 9.25L15.75 12L10 14.75V9.25Z" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  if (id === 'itchio') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M4.2 3.2L2.1 6.7c-.2.4-.1 1 .2 1.3.5.5 1.3.8 2 .8.9 0 1.7-.5 2.1-1.2.4.7 1.2 1.2 2.1 1.2.9 0 1.7-.5 2.1-1.2.4.7 1.2 1.2 2.1 1.2.9 0 1.7-.5 2.1-1.2.4.7 1.2 1.2 2.1 1.2.9 0 1.7-.5 2.1-1.2.4.7 1.2 1.2 2.1 1.2.7 0 1.5-.3 2-.8.3-.3.4-.9.2-1.3L19.8 3.2c-.3-.4-.8-.7-1.3-.7H5.5c-.5 0-1 .3-1.3.7zM4.1 10.3c-.1.4-.1.9-.1 1.5l.6 7.3c.1 1.2 1.1 2.2 2.3 2.2h10.2c1.2 0 2.2-1 2.3-2.2l.6-7.3c0-.6 0-1.1-.1-1.5-.5.3-1.1.4-1.7.4-.9 0-1.7-.4-2.3-1-.6.6-1.4 1-2.3 1-.9 0-1.7-.4-2.3-1-.6.6-1.4 1-2.3 1-.9 0-1.7-.4-2.3-1-.6.6-1.4 1-2.3 1-.5 0-1-.1-1.4-.4zm4.4 2.4c.8 0 1.5.5 1.8 1.2h3.4c.3-.7 1-1.2 1.8-1.2 1.1 0 2 1.1 2 2.5s-.8 2.5-1.8 2.5c-.7 0-1.3-.5-1.6-1.2h-4.2c-.3.7-.9 1.2-1.6 1.2-1 0-1.8-1.1-1.8-2.5s.9-2.5 2-2.5z" />
      </svg>
    );
  }

  if (id === 'linkedin') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    );
  }

  if (id === 'letterboxd') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <circle cx="6.2" cy="12" r="3.4" />
        <circle cx="12" cy="12" r="3.4" fill="currentColor" fillOpacity="0.22" />
        <circle cx="17.8" cy="12" r="3.4" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

interface SocialLinksProps {
  variant?: 'compact' | 'labeled';
  iconSize?: number;
}

export function SocialLinks({ variant = 'compact', iconSize }: SocialLinksProps) {
  const { t } = useI18n();
  const size = iconSize ?? (variant === 'compact' ? 14 : 15);

  const handleExternalClick = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (!canUseTauriExternalOpener()) return;
    event.preventDefault();
    void openTauriExternalUrl(url);
  };

  if (variant === 'labeled') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {DEVELOPER_SOCIAL_LINKS.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => handleExternalClick(e, item.url)}
            aria-label={`${item.label} (${item.handle})`}
            title={`${item.label} — ${t.footer.openProfile}`}
            className="flex items-center gap-2.5 px-3 py-2 rounded border text-xs transition-colors hover:border-[color:var(--border-strong)]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <span className="shrink-0" style={{ color: 'var(--accent)' }}>
              <SocialIcon id={item.id} size={size} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-medium leading-tight">{item.label}</div>
              <div
                className="text-[11px] font-mono-tabular truncate mt-0.5"
                style={{ color: 'var(--text-muted)' }}
              >
                {item.handle}
              </div>
            </div>
          </a>
        ))}
      </div>
    );
  }

  return (
    <nav aria-label={t.aboutModal.linksTitle} className="flex items-center gap-1">
      {DEVELOPER_SOCIAL_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => handleExternalClick(e, item.url)}
          aria-label={`${item.label} (${item.handle})`}
          title={`${item.label} (${item.handle}) — ${t.footer.openProfile}`}
          className="p-1 rounded transition-colors text-[color:var(--text-muted)] hover:text-[color:var(--accent)]"
        >
          <SocialIcon id={item.id} size={size} />
        </a>
      ))}
    </nav>
  );
}
