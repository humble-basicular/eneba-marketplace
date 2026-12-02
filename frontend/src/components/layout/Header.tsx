import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useCart } from '../../cart/CartContext';
import { CartIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from '../Icons';
import { Logo } from './Logo';
import { SearchBox } from './SearchBox';

// Category links in row 2. These are site navigation (like a menu), not homepage
// content, so they live in code; they just pre-fill store filters via the URL.
const NAV_LINKS = [
  { to: '/store?type=game', label: 'Games' },
  { to: '/store?sort=discount', label: 'Cheap Games' },
  { to: '/store?type=software', label: 'Software' },
  { to: '/store?type=gift-card', label: 'eGift Cards' },
  { to: '/store?platform=steam', label: 'Steam' },
  { to: '/store?platform=psn', label: 'PlayStation' },
  { to: '/store?platform=xbox', label: 'Xbox' },
  { to: '/store?type=subscription', label: 'Subscriptions' },
];

export function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false); // mobile category menu
  const [searchOpen, setSearchOpen] = useState(false); // mobile search row
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  // Close the popups whenever the route changes.
  useEffect(() => {
    setMenuOpen(false);
    setUserOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <header className="header">
      <div className="header__top">
        <div className="container header__row">
          <button
            className="icon-btn header__burger"
            aria-label={menuOpen ? 'Close categories' : 'Open categories'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          <Logo />
          <div className="header__search">
            <SearchBox />
          </div>
          {/* Display only: the shop has one language and currency (Eneba shows a picker here). */}
          <span className="locale" title="Only English and EUR are available">
            <EuFlag />
            English EU<span className="locale__sep" aria-hidden="true">|</span>EUR
          </span>
          <div className="header__actions">
            <button
              className="icon-btn header__search-toggle"
              aria-label="Search"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((o) => !o)}
            >
              <SearchIcon />
            </button>
            <span className="icon-btn header__wish" aria-hidden="true" title="Wishlist (not part of this project)">
              <HeartIcon />
            </span>
            <Link to="/cart" className="icon-btn header__cart" aria-label={`Cart, ${count} items`}>
              <CartIcon />
              {count > 0 && <span className="badge">{count > 99 ? '99+' : count}</span>}
            </Link>
            {user ? (
              <div className="user-menu" ref={userRef}>
                <button
                  className="user-menu__btn"
                  aria-haspopup="menu"
                  aria-expanded={userOpen}
                  onClick={() => setUserOpen((o) => !o)}
                >
                  <UserIcon />
                  <span className="header__auth-text">{user.displayName}</span>
                </button>
                {userOpen && (
                  <div className="user-menu__list" role="menu">
                    <Link role="menuitem" to="/orders">My orders</Link>
                    <button role="menuitem" onClick={() => void logout()}>Log out</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="header__auth">
                {/* Icon alone is the log-in link on mobile; text links show on desktop. */}
                <Link to="/login" className="icon-btn header__auth-icon" aria-label="Log in">
                  <UserIcon />
                </Link>
                <span className="header__auth-text">
                  <Link to="/login">Log in</Link>
                  <span className="header__sep" aria-hidden="true">|</span>
                  <Link to="/register">Register</Link>
                </span>
              </div>
            )}
          </div>
        </div>
        {searchOpen && (
          <div className="container header__mobile-search">
            <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
          </div>
        )}
      </div>
      <nav className={'header__nav' + (menuOpen ? ' is-open' : '')} aria-label="Categories">
        <div className="container header__nav-row">
          <Link to="/store" className="header__nav-cats">
            <MenuIcon /> Categories
          </Link>
          {NAV_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="header__nav-link">
              {l.label}
            </NavLink>
          ))}
          <Link to="/store?sort=discount" className="header__nav-deals">Deals</Link>
        </div>
      </nav>
    </header>
  );
}

/** Own tiny EU flag (blue field, ring of yellow dots), so we don't depend on emoji fonts. */
function EuFlag() {
  const stars = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <circle key={i} cx={12 + Math.cos(a) * 5} cy={8 + Math.sin(a) * 5} r={0.9} fill="#FFDD00" />;
  });
  return (
    <svg className="locale__flag" viewBox="0 0 24 16" width="18" height="12" aria-hidden="true">
      <rect width="24" height="16" rx="1" fill="#003399" />
      {stars}
    </svg>
  );
}
