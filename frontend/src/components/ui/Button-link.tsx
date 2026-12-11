import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './button-styles.js';

interface ButtonLinkProps {
  to: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

/** A router link styled like a button. */
export function ButtonLink({ to, variant, size, fullWidth, className, children }: ButtonLinkProps) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, fullWidth, className })}>
      {children}
    </Link>
  );
}
