import Diagnostics from './Diagnostics';
import Account from './Account';
import Landing from './Landing';
import Pricing from './Pricing';
import Studio from './studio/Studio';

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/studio') return <Studio />;
  if (path === '/pricing') return <Pricing />;
  if (path === '/account') return <Account />;
  if (path === '/diagnostics') return <Diagnostics />;
  return <Landing />;
}
