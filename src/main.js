/**
 * WODROLL v4 - Application Entry Point & DOM Bootstrap
 */
import '../css/fonts.css';
import '../css/styles.css';

import { renderLucideIcons } from './ui/lucide-icons.js';
import { UI } from './ui/ui.js';

async function bootstrap() {
  const initApp = async () => {
    renderLucideIcons();
    await UI.init();
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', initApp);
    } else {
      await initApp();
    }
  }
}

bootstrap();
