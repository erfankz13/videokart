import Diagnostics from './Diagnostics';
import Landing from './Landing';
import Studio from './studio/Studio';

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/studio') return <Studio />;
  if (path === '/diagnostics') return <Diagnostics />;
  return <Landing />;
}
