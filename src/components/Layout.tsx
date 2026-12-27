import { useEffect, useRef } from 'react';
import { m } from 'framer-motion';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';
import { SITE } from '../config/site';
import Header from './Header';
import Footer from './Footer';
import CompareBar from './CompareBar';
import TabBar from './TabBar';
import { EnquiryProvider } from './Enquiry';
import { useAuctionClock } from './AuctionBits';

export default function Layout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const first = useRef(true);
  useAuctionClock();
  useEffect(() => { window.scrollTo(0, 0); first.current = false; }, [pathname]);
  return (
    <EnquiryProvider>
      <a href="#main" className="skip-link">{t.skip}</a>
      {SITE.demoMode && (
        <div className="demo-ribbon" role="note">
          {t.demo.ribbon} <Link to="/legal">{t.footer.legal}</Link>
        </div>
      )}
      <Header />
      <main id="main" tabIndex={-1}>
        {/* Opacity only: a transform here would break sticky and fixed elements inside the pages. The first page never waits. */}
        <m.div key={pathname} initial={first.current ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          <Outlet />
        </m.div>
      </main>
      <Footer />
      <CompareBar />
      <TabBar />
    </EnquiryProvider>
  );
}
