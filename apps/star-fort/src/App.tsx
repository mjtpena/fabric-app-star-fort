import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { MoatGaugePage } from './pages/MoatGaugePage';
import { MortarPage } from './pages/MortarPage';
import { MusterPage } from './pages/MusterPage';
import { PosternPage } from './pages/PosternPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/muster" element={<MusterPage />} />
      <Route path="/mortar" element={<MortarPage />} />
      <Route path="/moat-gauge" element={<MoatGaugePage />} />
      <Route path="/postern" element={<PosternPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
