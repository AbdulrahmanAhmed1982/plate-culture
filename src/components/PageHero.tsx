import type { CSSProperties, ReactNode } from 'react';
import type { PhotoName } from '../data/photos';
import Photo from './Photo';

/** Header of the inner pages: navy band, optionally over a graded photograph. */
export default function PageHero({ photo, className = '', children, ...rest }: { photo?: PhotoName; className?: string; children: ReactNode; style?: CSSProperties; 'data-testid'?: string }) {
  return (
    <section className={`page-hero ${photo ? 'has-photo' : ''} ${className}`.replace(/\s+/g, ' ').trim()} {...rest}>
      {photo && <div className="ph-media" aria-hidden="true"><Photo name={photo} eager decorative /></div>}
      <div className="container">{children}</div>
    </section>
  );
}
