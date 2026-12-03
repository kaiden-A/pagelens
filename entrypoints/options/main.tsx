import React from 'react';
import ReactDOM from 'react-dom/client';

import '@/styles/base.css';
import '@/styles/components.css';
import './options.css';

import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
