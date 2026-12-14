import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPlatformBrandingSync } from './services/platformBrandingService';

initPlatformBrandingSync();

createRoot(document.getElementById('root')!).render(<App />);
