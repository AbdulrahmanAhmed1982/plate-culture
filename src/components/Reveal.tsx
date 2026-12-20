import { m, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';

const ease = [0.16, 1, 0.3, 1] as const;

/** Fades/slides content in once when it scrolls into view. Respects prefers-reduced-motion (MotionConfig). */
export default function Reveal({ children, delay = 0, y = 24, as = 'div', ...rest }: { children: ReactNode; delay?: number; y?: number; as?: 'div' | 'section' | 'li' | 'article' } & Omit<HTMLMotionProps<'div'>, 'children'>) {
  const C = m[as] as typeof m.div;
  return (
    <C initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.8, ease, delay }} {...rest}>
      {children}
    </C>
  );
}

export const stagger = (i: number, step = 0.07) => Math.min(i * step, 0.5);
