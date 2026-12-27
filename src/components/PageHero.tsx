import type { CSSProperties, ReactNode } from 'react';
import type { PhotoName } from '../data/photos';
import Photo from './Photo';
import MotionLayer, { MotionToggle } from './motion';

/** Moving photograph that fills the positioned box around it. */
export function MovingPhoto({ name, toggle = true }: { name: PhotoName; toggle?: boolean }) {
  return (
    <>
      <div className={`ph-media ph-${name}`} aria-hidden="true"><Photo name={name} eager decorative /><MotionLayer key={name} scene={name} /></div>
      {toggle && <MotionToggle />}
    </>
  );
}

/** Header of the inner pages: navy band, optionally over a moving photograph. */
export default function PageHero({ photo, className = '', children, ...rest }: { photo?: PhotoName; className?: string; children: ReactNode; style?: CSSProperties; 'data-testid'?: string }) {
  return (
    <section className={`page-hero ${photo ? 'has-photo' : ''} ${className}`.replace(/\s+/g, ' ').trim()} {...rest}>
      {photo && <MovingPhoto name={photo} />}
      <div className="container">{children}</div>
    </section>
  );
}
