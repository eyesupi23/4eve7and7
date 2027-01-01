import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { maintenance } from './config/maintenance'
import MaintenancePage from './components/MaintenancePage'
import './index.css'

// the game itself is only loaded when the site is open, so the closed page doesn't connect to Supabase
const App = lazy(() => import('./App'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {maintenance.enabled ? (
      // closed for maintenance (src/config/maintenance.ts): every address shows the same page
      <MaintenancePage />
    ) : (
      <Suspense fallback={null}>
        <App />
      </Suspense>
    )}
  </StrictMode>,
)
