import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

const savedTheme = window.localStorage.getItem('tron-meta-theme');
const initialTheme = savedTheme === 'light' ? 'light' : 'dark';
document.documentElement.classList.remove('light', 'dark');
document.documentElement.classList.add(initialTheme);
document.documentElement.style.colorScheme = initialTheme;

// Capture install prompt globally so /profile can trigger it on demand
window.addEventListener('beforeinstallprompt', (e: Event) => {
  e.preventDefault();
  (window as any).__deferredInstallPrompt = e;
  window.dispatchEvent(new Event('installpromptready'));
});

window.addEventListener('appinstalled', () => {
  (window as any).__deferredInstallPrompt = null;
  window.dispatchEvent(new Event('appinstalled-cleared'));
});

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
