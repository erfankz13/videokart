import { lazy, Suspense } from 'react';
const Diagnostics = lazy(() => import('./Diagnostics'));
const Admin = lazy(() => import('./Admin'));
import Policies from './Policies';
const Account = lazy(() => import('./Account'));
import Landing from './Landing';
import { guides, GuidePage } from './Guides';
import Pricing from './Pricing';
const Studio = lazy(() => import('./studio/Studio'));

export default function App({
  path = window.location.pathname,
}: {
  path?: string;
}) {
  return (
    <Suspense
      fallback={
        <main className="wrap workspace" role="status">
          در حال بارگذاری…
        </main>
      }
    >
      <Route path={path.toLowerCase().replace(/\/$/, '')} />
    </Suspense>
  );
}
function Route({ path }: { path: string }) {
  if (path === '/studio') return <Studio />;
  if (path === '/admin') return <Admin />;
  if (
    path === '/terms' ||
    path === '/privacy' ||
    path === '/refund' ||
    path === '/about' ||
    path === '/contact'
  )
    return <Policies path={path} />;
  if (path === '/pricing') return <Pricing />;
  if (path === '/account') return <Account />;
  if (path === '/diagnostics') return <Diagnostics />;
  const guide = guides.find((g) => path === '/' + g.slug);
  return guide ? <GuidePage guide={guide} /> : <Landing />;
}
