import type { AnchorHTMLAttributes } from 'react';
import { gehe } from '../router';

// Link inside the app: normal href for new tabs and crawlers, no reload on a plain click.
export const Verweis = ({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
  <a
    href={href}
    onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      gehe(href);
    }}
    {...rest}
  />
);
