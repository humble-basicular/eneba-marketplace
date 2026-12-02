import { Link, Route, Routes } from 'react-router-dom';
import { AuthPage } from './auth/AuthPages';
import { RequireAuth } from './auth/RequireAuth';
import { CartPage } from './cart/CartPage';
import { CheckoutPage } from './checkout/CheckoutPage';
import { Layout } from './components/layout/Layout';
import { HomePage } from './home/HomePage';
import { OrderPage } from './orders/OrderPage';
import { OrdersPage } from './orders/OrdersPage';
import { ProductPage } from './product/ProductPage';
import { StorePage } from './store/StorePage';

/** All routes in one place. Pages that need an account are wrapped in RequireAuth. */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="store" element={<StorePage />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="login" element={<AuthPage mode="login" key="login" />} />
        <Route path="register" element={<AuthPage mode="register" key="register" />} />
        <Route path="checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
        <Route path="orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
        <Route path="orders/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function NotFound() {
  return (
    <div className="container page">
      <h1 className="page-title">Page not found</h1>
      <Link className="link-accent" to="/">Back to the homepage</Link>
    </div>
  );
}
