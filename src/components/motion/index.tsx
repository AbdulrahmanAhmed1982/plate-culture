import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useI18n } from '../../i18n';
import Icon from '../Icon';
import type { SceneName } from './scenes';
import type { MotionState } from './player';

/** One choice for the whole site, remembered on the device. */
const KEY = 'pc.motion';
const subs = new Set<() => void>();
let paused = (() => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } })();
const setPaused = (v: boolean) => { paused = v; try { localStorage.setItem(KEY, v ? 'off' : 'on'); } catch { /* private mode */ } subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const usePaused = () => useSyncExternalStore(subscribe, () => paused, () => false);

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * Brings the photograph next to it to life (see scenes.ts). Place it right after the <img> inside the same positioned box.
 * People who ask for less motion, or to save data, keep the still photograph.
 */
export default function MotionLayer({ scene, mobileScene }: { scene: SceneName; mobileScene?: SceneName }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const player = useRef<{ start: () => void; stop: () => void; destroy: () => void } | null>(null);
  const [state, setState] = useState<MotionState>('off');
  const isPaused = usePaused();
  const visible = useRef(false);

  useEffect(() => {
    const canvas = ref.current;
    const img = canvas?.parentElement?.querySelector('img');
    if (!canvas || !img || still()) return;
    let gone = false;
    const sync = () => { if (visible.current && !paused && !document.hidden) player.current?.start(); else player.current?.stop(); };
    const begin = async () => {
      const { play } = await import('./player');
      if (gone || !img.isConnected || !img.naturalWidth) return;
      player.current = play(canvas, img, mobileScene && img.naturalWidth < img.naturalHeight ? mobileScene : scene, setState);
      sync();
    };
    if (img.complete && img.naturalWidth) begin(); else img.addEventListener('load', begin, { once: true });
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; sync(); });
    io.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    subs.add(sync);
    return () => { gone = true; img.removeEventListener('load', begin); io.disconnect(); document.removeEventListener('visibilitychange', sync); subs.delete(sync); player.current?.destroy(); player.current = null; };
  }, [scene, mobileScene]);

  return <canvas ref={ref} className="motion-layer" data-testid="motion" data-state={state} data-scene={scene} data-paused={isPaused || undefined} aria-hidden="true" />;
}

/** Lets people stop the moving backgrounds. Hidden when nothing moves anyway. */
export function MotionToggle() {
  const { u } = useI18n();
  const isPaused = usePaused();
  const label = isPaused ? u.motion.play : u.motion.pause;
  return (
    <button type="button" className="motion-toggle" onClick={() => setPaused(!isPaused)} aria-label={label} title={label} data-testid="motion-toggle"><Icon name={isPaused ? 'play' : 'pause'} /></button>
  );
}
