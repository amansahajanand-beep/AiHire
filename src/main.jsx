import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import './index.css';
import App from './App.jsx';
import { store } from './store';
import { syncTitleWithUrl } from './config/routeTitles';
import { preloadFor, preloadOnLinkIntent } from './lazyPages';

syncTitleWithUrl();
preloadOnLinkIntent();

const start = () =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </StrictMode>
  );

// Fetch the current page's code first (home page: nothing to wait for), so a pre-rendered page is never replaced by a blank screen.
preloadFor(window.location.pathname).then(start);
