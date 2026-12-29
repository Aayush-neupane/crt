import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastViewport } from './components/ui'
import { WorkspaceProvider } from './lib/store'
import Landing from './pages/Landing'

export default function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="*" element={<Landing />} />
        </Routes>
        <ToastViewport />
      </WorkspaceProvider>
    </BrowserRouter>
  )
}
