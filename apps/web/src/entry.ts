import './style.css';
import { attachTheme } from './theme';

// Prerendered reading pages only need the theme switch and native HTML controls.
const switcher = document.querySelector<HTMLButtonElement>(
  '#root[data-static] button.theme',
);
if (switcher) attachTheme(switcher);
else void import('./main');
