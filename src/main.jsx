import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import '@fontsource/bellefair/400.css'
import './index.css'
import './motion.css'
import App from './App.jsx'
// import { AuthProvider } from '../Context/AuthContext.jsx'
// import { ModeProvider } from '../Context/modeContext.jsx'
import { AuthProvider } from './Component/Context/AuthContext.jsx'
import { ModeProvider } from './Component/Context/modeContext.jsx'
import { ThemeProvider } from './Component/Context/ThemeContext.jsx'
import { SocketProvider } from './Component/Context/SocketContext.jsx'


createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <ModeProvider >
      <SocketProvider >
      <ThemeProvider >
    <App />
    </ThemeProvider>
    </SocketProvider>
    </ModeProvider>
  </AuthProvider>
)

// add at the bottom, after ReactDOM.createRoot(...)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then(() => console.log("SW registered"))
      .catch((err) => console.log("SW failed:", err))
  })
}

// createRoot(document.getElementById('root')).render(
//   <StrictMode>
//     <App />
//   </StrictMode>,
// )
