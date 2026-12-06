import './style.css';
import { App } from './app/App';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing #app root');

const app = new App(root);
app.init();

if (import.meta.env.DEV) {
  void import('./testHooks').then(({ installTestHooks }) => installTestHooks(app));
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => app.dispose());
}
