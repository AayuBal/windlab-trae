import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SimulationProvider } from './state/SimulationContext'
import { ChallengeProvider } from './state/ChallengeContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SimulationProvider>
      <ChallengeProvider>
        <App />
      </ChallengeProvider>
    </SimulationProvider>
  </StrictMode>,
)
