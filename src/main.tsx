import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { SimulationProvider } from './state/SimulationContext'
import { ChallengeProvider } from './state/ChallengeContext'
import { TourProvider } from './state/TourContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SimulationProvider>
      <ChallengeProvider>
        <TourProvider>
          <App />
        </TourProvider>
      </ChallengeProvider>
    </SimulationProvider>
  </StrictMode>,
)
