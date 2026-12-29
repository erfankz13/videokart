import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './style.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing application root');

const path = window.location.pathname.toLowerCase().replace(/\/$/, '');
const mount = (Page: typeof App | typeof import('./Blog').default) => {
  const app = (
    <StrictMode>
      <Page path={path} />
    </StrictMode>
  );
  if (container.hasChildNodes()) hydrateRoot(container, app);
  else createRoot(container).render(app);
};
if (path === '/blog' || path.startsWith('/blog/')) {
  void import('./Blog').then(({ default: Blog }) => mount(Blog));
} else mount(App);
