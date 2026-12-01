import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import App from './app/App';
import { store } from './state/store';
import { createAdapter } from './storage';
import { setupNativeShell } from './native/platform';
import { setupNotifications, rescheduleAll } from './native/notifications';
import { actions } from './state/actions';
import { navigate } from './app/router';
import { dayKey } from './domain/time';

async function boot() {
  const root = createRoot(document.getElementById('root')!);
  try {
    const adapter = await createAdapter();
    await store.init(adapter);
  } catch (e) {
    console.error(e);
    root.render(
      <div style={{ padding: 24, fontFamily: 'system-ui', color: '#f4f5f6', background: '#0c0e10', minHeight: '100vh' }}>
        <h1>Não foi possível abrir o armazenamento local.</h1>
        <p>{String(e)}</p>
      </div>,
    );
    return;
  }
  setupNativeShell();
  const resched = () => {
    const s = store.snapshot;
    rescheduleAll(s.reminders, s.preferences[0], s.supplementPlans, s.profile[0]?.timezone).catch(console.error);
  };
  setupNotifications(
    (planId, slot) => {
      const plan = store.snapshot.supplementPlans.find((p) => p.id === planId);
      if (plan) actions.registerIntake(plan, dayKey(new Date(), store.snapshot.profile[0].timezone), slot);
    },
    (route) => navigate(route),
    resched,
  ).catch(console.error);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

boot();
