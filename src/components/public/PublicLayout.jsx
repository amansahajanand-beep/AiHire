import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from './PublicHeader';
import PublicFooter from './PublicFooter';

// The home-page spec includes the footer; set to false to hide it on the Home page.
const SHOW_FOOTER_ON_HOME = true;

export default function PublicLayout() {
  const { pathname } = useLocation();
  const showFooter = SHOW_FOOTER_ON_HOME || pathname !== '/';
  return (
    <div className="min-h-screen bg-[#FBFBFD] text-slate-900 flex flex-col">
      <PublicHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      {showFooter && <PublicFooter />}
    </div>
  );
}
