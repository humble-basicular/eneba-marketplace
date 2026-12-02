import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__cols">
          <div className="footer__brand">
            <Logo />
          </div>
          <div>
            <h2 className="footer__h">Buy</h2>
            <ul>
              <li><Link to="/store?type=game">Games</Link></li>
              <li><Link to="/store?type=gift-card">eGift Cards</Link></li>
              <li><Link to="/store?sort=discount">Discounts</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="footer__h">Account</h2>
            <ul>
              <li><Link to="/cart">Cart</Link></li>
              <li><Link to="/orders">My orders</Link></li>
              <li><Link to="/login">Log in</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="footer__h">Help</h2>
            <ul>
              <li><Link to="/store">How to buy</Link></li>
              <li><Link to="/orders">How to activate a key</Link></li>
            </ul>
          </div>
        </div>
        <p className="footer__note">
          Homework project, not affiliated with Eneba. Game names and cover art belong to their owners and are
          used only to demonstrate the UI. Font: Metropolis by Chris Simpson.
        </p>
      </div>
    </footer>
  );
}
