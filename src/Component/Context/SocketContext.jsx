import { createContext, useContext, useEffect, useState } from "react"
import { io } from "socket.io-client"
import axios from "axios"
import { useAuth } from "./AuthContext"
import { API_URL } from "../Authentication/Authentication"

// must be the server that issued the token: the live backend in production, the
// local one in development
const SOCKET_URL = import.meta.env.PROD
  ? "https://cruizen-backend.onrender.com"
  : API_URL

const SocketContext = createContext()

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const [socket, setSocket] = useState(null)
  const [onlineUsers, setOnlineUsers] = useState(new Set())

  useEffect(() => {
    if (!user) return

    let retryTimer = null

    const newSocket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      // runs on every (re)connect, so each attempt gets a fresh short-lived token
      auth: async (cb) => {
        try {
          const res = await axios.get(`${API_URL}/auth/socket-token`)
          cb({ token: res.data.token })
        } catch {
          cb({})
        }
      },
    })

    // socket.io does not retry by itself when the server rejects the login
    newSocket.on("connect_error", () => {
      if (newSocket.active) return
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => newSocket.connect(), 5000)
    })

    newSocket.on("user_status", ({ userId, is_online }) => {
      setOnlineUsers(prev => {
        const updated = new Set(prev)
        if (is_online) updated.add(userId)
        else updated.delete(userId)
        return updated
      })
    })

    setSocket(newSocket)

    return () => {
      clearTimeout(retryTimer)
      newSocket.disconnect()
    }
  }, [user])

  return (
    <SocketContext.Provider value={{ socket, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)