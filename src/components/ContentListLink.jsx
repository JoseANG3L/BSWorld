import { Link, useLocation, useNavigate } from 'react-router-dom';

export default function ContentListLink({ as = Link, to, onClick, ...props }) {
  const LinkComponent = as;
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const origin = pathname.startsWith('/view/') ? state?.contentList : null;
  const returnsToList = origin && origin.pathname === to;

  const handleClick = event => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.currentTarget.target && event.currentTarget.target !== '_self') return;
    event.preventDefault();
    navigate(-1);
  };

  return <LinkComponent {...props} to={returnsToList ? origin : to} onClick={returnsToList ? handleClick : onClick} />;
}
