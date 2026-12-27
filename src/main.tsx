import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-300.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/features.css';
import './styles/premium.css';
import './styles/market.css';
import './styles/ux.css';
import './styles/auctions.css';
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { I18nProvider } from './i18n';
import { AuthProvider } from './services/auth';
import App from './App';

// useTransitions={false}: filter inputs are controlled by the URL, so navigation must update synchronously
// (router v7 defers it by default, which drops characters while typing).
// Preview builds (VITE_PREVIEW=1) run inside a sandboxed frame with no real URL paths, so routing stays in memory.
const Router = import.meta.env.VITE_PREVIEW === '1'
  ? ({ children }: { children: React.ReactNode }) => <MemoryRouter useTransitions={false}>{children}</MemoryRouter>
  : ({ children }: { children: React.ReactNode }) => <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined} useTransitions={false}>{children}</BrowserRouter>;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <I18nProvider>
        <AuthProvider>
          <LazyMotion features={domAnimation} strict>
            <MotionConfig reducedMotion="user">
              <App />
            </MotionConfig>
          </LazyMotion>
        </AuthProvider>
      </I18nProvider>
    </Router>
  </StrictMode>,
);
