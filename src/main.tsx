import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/app.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('找不到新标签页的挂载节点');
}

// 在 React 渲染前先按系统外观设置底层颜色，减少首屏闪烁。
if (!document.documentElement.dataset.theme) {
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light';
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
