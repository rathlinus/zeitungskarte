import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito-sans';
import { App } from './App';
import './stil.css';

const el = document.getElementById('app')!;
el.replaceChildren();
createRoot(el).render(<App />);
