import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import './styles.css';
import { useOffice, positions } from './store.js';

window.__office = useOffice; // tarayıcı konsolundan bakmak için
window.__positions = positions;
import('./CameraRig.jsx').then((m) => { window.__goRoom = m.goRoom; });
createRoot(document.getElementById('root')).render(<App />);
