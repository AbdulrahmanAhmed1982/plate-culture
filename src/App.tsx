import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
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
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="numbers" element={<Numbers />} />
        <Route path="numbers/:id" element={<NumberDetail />} />
        <Route path="wanted" element={<Wanted />} />
        <Route path="wanted/new" element={<WantedNew />} />
        <Route path="matching" element={<Matching />} />
        <Route path="studio" element={<Studio />} />
        <Route path="list-your-number" element={<ListYourNumber />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="legal" element={<Legal />} />
        <Route path="privacy" element={<Policy kind="privacy" />} />
        <Route path="terms" element={<Policy kind="terms" />} />
        <Route path="demo/submissions" element={<Submissions />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
