import { Link, useLocation, useNavigate } from 'react-router-dom';
import { leaveOverlayEntry } from '../hooks/useOverlayBack';

function sameProfile(first, second) {
  const original = /^\/u\/([^/]+)\/?$/i.exec(first);
  const destination = typeof second === 'string' && /^\/u\/([^/]+)\/?$/i.exec(second);
  if (!original || !destination) return false;
  try {
    return decodeURIComponent(original[1]).toLowerCase() === decodeURIComponent(destination[1]).toLowerCase();
  } catch {
    return false;
  }
}

export default function ContentListLink({ as = Link, to, onClick, onReturn, ...props }) {
  const LinkComponent = as;
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const isDetail = pathname.startsWith('/view/') || pathname.startsWith('/servidor/') ||
    (/^\/colecciones\/[^/]+\/?$/.test(pathname) && pathname !== '/colecciones/nueva');
  const origin = isDetail ? state?.contentList : null;
  const returnsToList = origin && (origin.pathname === to || sameProfile(origin.pathname, to));

  const handleClick = event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.currentTarget.target && event.currentTarget.target !== '_self') return;
    event.preventDefault();
    onReturn?.();
    leaveOverlayEntry(() => navigate(-1));
  };

  return <LinkComponent {...props} to={returnsToList ? origin : to} onClick={returnsToList ? handleClick : onClick} />;
}
