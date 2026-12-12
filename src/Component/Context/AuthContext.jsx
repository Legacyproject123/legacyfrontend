import { createContext, useContext, useState, useEffect, useCallback } from "react"
import axios from "axios"
import { API_URL } from "../Authentication/Authentication"

const AuthContext = createContext()

axios.defaults.withCredentials = true

// One refresh at a time: requests that fail together all wait for the same one.
let refreshing = null
const refreshSession = () => {
  refreshing ??= axios.post(`${API_URL}/auth/refresh`).finally(() => { refreshing = null })
  return refreshing
}

const isExpired = (response) =>
  response?.status === 401 ||
  (response?.status === 403 && response.data?.error === "Invalid or expired token")

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    try {
      await axios.post(`${API_URL}/auth/logout`)
    } catch (err) {
      console.error("Logout request failed:", err)
    }
    // stop this device getting the old user's notifications
    try {
      const registration = await navigator.serviceWorker?.getRegistration()
      const subscription = await registration?.pushManager?.getSubscription()
      await subscription?.unsubscribe()
    } catch (err) {
      console.error("Push unsubscribe failed:", err)
    }
    // a full page load also drops the feed, wallet and shop caches kept in memory
    sessionStorage.clear()
    localStorage.removeItem("mode")
    window.location.assign("/usersignIn")
  }, [])
useEffect(() => {
const init = async () => {

  try {
    const res = await axios.get(`${API_URL}/auth/me`, { timeout: 5000 })
    setUser(res.data.user)
  } catch {
    try {
      await axios.post(`${API_URL}/auth/refresh`, {}, { timeout: 5000 })
      const res = await axios.get(`${API_URL}/auth/me`, { timeout: 5000 })
      setUser(res.data.user)
    } catch {
      setUser(null)
    }
  } finally {
    setLoading(false)
    const splash = document.getElementById("splash")
    if (splash) {
      splash.classList.add("hidden")
      setTimeout(() => splash.remove(), 400)
    }
  }
}
 init() 
}, [])

  const login = (user) => {
    if (!user) {
      console.error("login() called with missing user", { user })
      return
    }
    setUser(user)
  }

  const refreshUser = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/auth/me`)
      setUser(res.data.user)
    } catch (err) {
      console.error("refreshUser failed:", err)
    }
  }, [])

  const subscribeToPush = useCallback(async () => {
  if (!import.meta.env.VITE_VAPID_PUBLIC_KEY) return
  try {
    // check if browser supports push notifications
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return

    // ask user for permission
    const permission = await Notification.requestPermission()
    if (permission !== "granted") return

    // get the service worker registration
    const registration = await navigator.serviceWorker.ready

    // subscribe to push — this generates the token
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY
    })

    // detect device type
    const ua = navigator.userAgent
    let device_type = "desktop"
    if (/tablet|ipad|playbook|silk/i.test(ua)) device_type = "pad"
    else if (/mobile|android|iphone|ipod|blackberry|opera mini|iemobile/i.test(ua)) device_type = "mobile"

    // send token to backend
    await axios.post(`${API_URL}/notifications/subscribe`, {
      token: JSON.stringify(subscription),
      device_type
    })

  } catch (error) {
    console.error("Push subscription error:", error)
  }
}, [])

  // after logging in as well as when the app opens
  const userId = user?.id
  useEffect(() => {
    if (userId) subscribeToPush()
  }, [userId, subscribeToPush])

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (res) => res,
      async (error) => {
        const original = error.config

        // never retry the refresh endpoint itself
        if (!original || original.url?.includes("/auth/refresh")) return Promise.reject(error)

        if (isExpired(error.response) && !original._retry) {
          original._retry = true
          try {
            await refreshSession()
          } catch {
            setUser(null)
            return Promise.reject(error)
          }
          return axios(original)
        }
        return Promise.reject(error)
      }
    )
    return () => axios.interceptors.response.eject(interceptor)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}