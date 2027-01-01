"use client";

import { usePathname } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { NO_LAYOUT_PATHS } from "~/constant";

import config from "config";

const INLINE_TOKEN_RE = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

function renderInlineMarkdown(line: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of line.matchAll(INLINE_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      nodes.push(line.slice(lastIndex, idx));
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      const href = match[2];
      const isExternal = href.startsWith("http");
      nodes.push(
        <a
          key={key++}
          href={href}
          className='text-balance text-sm text-blue-600 opacity-80 transition-all duration-300 hover:opacity-100 dark:text-blue-400'
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          {renderInlineMarkdown(match[1])}
        </a>,
      );
    } else if (match[3] !== undefined) {
      nodes.push(<strong key={key++}>{match[3]}</strong>);
    } else if (match[4] !== undefined) {
      nodes.push(<em key={key++}>{match[4]}</em>);
    }
    lastIndex = idx + match[0].length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

type Props = {
  content?: string;
};
export default function Footer({ content }: Props) {
  const pathname = usePathname();

  if (NO_LAYOUT_PATHS.some((path) => new RegExp(path).test(pathname))) return null;

  const lines = content ? content.split("\n").filter(Boolean) : [];

  return (
    <footer className='flex w-full flex-col items-center justify-center pb-3'>
      {lines.length > 0 && (
        <div className='flex w-full select-none flex-col items-center justify-center text-center'>
          <p className='muted text-balance text-sm'>
            {lines.map((line, idx) => (
              <Fragment key={idx}>
                {idx > 0 && <br />}
                {renderInlineMarkdown(line)}
              </Fragment>
            ))}
          </p>
        </div>
      )}
      {config.siteConfig.experimental_pageLoadTime ? null : null}
    </footer>
  );
}
