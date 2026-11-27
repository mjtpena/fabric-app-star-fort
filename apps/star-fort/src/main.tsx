import type { ReactNode } from 'react';
import { Compass, DoorOpen, Gauge, Hammer, Info, Shield } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, ReactNode> = {
  '/': <Compass className="h-4 w-4" />,
  '/muster': <Shield className="h-4 w-4" />,
  '/mortar': <Hammer className="h-4 w-4" />,
  '/moat-gauge': <Gauge className="h-4 w-4" />,
  '/postern': <DoorOpen className="h-4 w-4" />,
  '/about': <Info className="h-4 w-4" />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: icons[item.to],
}));

mountApp({ ...config, nav }, <App />);
