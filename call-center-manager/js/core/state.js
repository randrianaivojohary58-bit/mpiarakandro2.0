import { CONFIG } from './config.js';

export const State = {
  user: {
    id: 'usr-01',
    fullName: 'Agent 01',
    role: 'agent_mailing',
    teamId: 'team-1',
    status: 'online'
  },
  calls: [],
  ui: {
    theme: CONFIG.DEFAULT_THEME,
    currentView: 'dashboard',
    callFilter: 'all',
    isLive: false,
    liveSeconds: 0,
    viewers: 0
  },
  listeners: new Set(),

  subscribe(fn) { this.listeners.add(fn); },
  unsubscribe(fn) { this.listeners.delete(fn); },
  notify() { this.listeners.forEach(fn => fn(this)); },

  startCall(callId) {
    const call = this.calls.find(c => c.id === callId);
    if (!call || call.status !== 'waiting') return null;
    call.status = 'active';
    call.duration = '00:00';
    this.notify();
    return call;
  },

  getCurrentShift() {
    const h = new Date().getHours();
    return CONFIG.SHIFTS.find(s => h >= s.start && h < s.end)?.code || null;
  }
};