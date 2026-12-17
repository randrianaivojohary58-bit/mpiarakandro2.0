import { State } from './core/state.js';
import { ThemeManager } from './core/theme.js';
import { seedData } from './data/calls.js';
import { initNotifications } from './modules/notifications.js';
import { initNavigation } from './modules/navigation.js';
import { initCalls } from './modules/calls.js';
import { initLive } from './modules/live.js';
import { initChat } from './modules/chat.js';
import { initStats } from './modules/stats.js';

async function bootstrap() {
  ThemeManager.init();
  seedData(State);

  initNotifications();
  initNavigation(State);
  initCalls(State);
  initLive(State);
  initChat(State);
  initStats(State);

  State.notify();
  console.info('✅ Call Center Manager initialisé — v1.0.0');
}

document.addEventListener('DOMContentLoaded', bootstrap);