import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/styles.css';
import '../styles/system-responsive.css';
import '../styles/archon-alerts.css';
import '../styles/icons.css';
import '../styles/app.css';
import EssApp from './EssApp';
import { installChunkReloadHandler } from '../utils/chunkReload';

installChunkReloadHandler();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <EssApp />
    </StrictMode>,
);
