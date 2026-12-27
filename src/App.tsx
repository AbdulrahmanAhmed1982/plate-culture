import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Guard from './components/Guard';
import Home from './pages/Home';
import Numbers from './pages/Numbers';
import NumberDetail from './pages/NumberDetail';
import ListYourNumber from './pages/ListYourNumber';
import HowItWorks from './pages/HowItWorks';
import About from './pages/About';
import Contact from './pages/Contact';
import Legal from './pages/Legal';
import Submissions from './pages/Submissions';
import Wanted from './pages/Wanted';
import WantedNew from './pages/WantedNew';
import Matching from './pages/Matching';
import Studio from './pages/Studio';
import Policy from './pages/Policy';
import Enquiries from './pages/Enquiries';
import NotFound from './pages/NotFound';
import { Article, Compare, Faq, FindMyNumber, Guidelines, Insights, Sold, Valuation } from './pages/Content';
import { AdminSetup, Login, Register } from './pages/Auth';

// Account & admin areas are code-split: visitors who only browse never download them.
const Account = lazy(() => import('./pages/Account'));
const Auctions = lazy(() => import('./pages/Auctions'));
const AuctionDetail = lazy(() => import('./pages/AuctionDetail'));
const Admin = lazy(() => import('./pages/Admin'));

const Loading = () => <div className="container section"><div className="skeleton-block" aria-busy="true" /></div>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="numbers" element={<Numbers />} />
        <Route path="numbers/:id" element={<NumberDetail />} />
        <Route path="auctions" element={<Suspense fallback={<Loading />}><Auctions /></Suspense>} />
        <Route path="auctions/:id" element={<Suspense fallback={<Loading />}><AuctionDetail /></Suspense>} />
        <Route path="wanted" element={<Wanted />} />
        <Route path="wanted/new" element={<WantedNew />} />
        <Route path="matching" element={<Matching />} />
        <Route path="studio" element={<Studio />} />
        <Route path="list-your-number" element={<ListYourNumber />} />
        <Route path="find-my-number" element={<FindMyNumber />} />
        <Route path="valuation" element={<Valuation />} />
        <Route path="compare" element={<Compare />} />
        <Route path="sold" element={<Sold />} />
        <Route path="insights" element={<Insights />} />
        <Route path="insights/:slug" element={<Article />} />
        <Route path="faq" element={<Faq />} />
        <Route path="seller-guidelines" element={<Guidelines />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="about" element={<About />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="contact" element={<Contact />} />
        <Route path="legal" element={<Legal />} />
        <Route path="privacy" element={<Policy kind="privacy" />} />
        <Route path="terms" element={<Policy kind="terms" />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="admin/setup" element={<AdminSetup />} />
        <Route path="account" element={<Guard><Suspense fallback={<Loading />}><Account /></Suspense></Guard>} />
        <Route path="admin" element={<Guard roles={['admin']}><Suspense fallback={<Loading />}><Admin /></Suspense></Guard>} />
        <Route path="demo/submissions" element={<Submissions />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
