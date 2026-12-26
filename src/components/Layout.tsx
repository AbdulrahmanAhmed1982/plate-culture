import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { SITE } from '../config/site';
import Header from './Header';
import Footer from './Footer';
import CompareBar from './CompareBar';

export default function Layout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <a href="#main" className="skip-link">{t.skip}</a>
      {SITE.demoMode && (
        <div className="demo-ribbon" role="note">
          {t.demo.ribbon} <Link to="/legal">{t.footer.legal}</Link>
        </div>
      )}
      <Header />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <CompareBar />
    </>
  );
}
