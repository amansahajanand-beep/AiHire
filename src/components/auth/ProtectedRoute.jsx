import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getToken, getStoredUser } from '../../api/config';
import useNoindex from '../../hooks/useNoindex';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import useWithoutHeadTags from '../../hooks/useWithoutHeadTags';
import { PRIVATE_DESCRIPTION, titleForPath } from '../../config/routeTitles';

/** Requires a valid login session. Redirects guests to /login. */
export default function ProtectedRoute() {
  // Every signed-in dashboard page (this layout route wraps them all, whatever the query string) gets the same description
  // and is kept out of search results. The tab title (and the social title tags that follow it) come from routeTitles.js. No canonical is set (no `path`).
  const location = useLocation();
  useDocumentMeta({ title: titleForPath(location.pathname), description: PRIVATE_DESCRIPTION });
  useNoindex('noindex, nofollow');
  // Whatever canonical the page inherited (from the HTML shell or the public page visited before) is taken out while a
  // private page is open, and put back on leave.
  useWithoutHeadTags('link[rel="canonical"]');
  useWithoutHeadTags('meta[name="keywords"]'); // the site-wide keywords from index.html do not belong on private pages
  const token = getToken();
  const user = getStoredUser();
  const isAuthenticated = Boolean(token && user);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
