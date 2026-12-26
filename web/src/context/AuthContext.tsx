import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, getStoredAuth, setStoredAuth, type StoredAuth } from '../lib/api'
import type { AuthResponse, User } from '../lib/types'

interface AuthContextValue {
  user: User | null
  ready: boolean
  signIn: (auth: AuthResponse) => void
  signOut: () => Promise<void>
  updateUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredAuth()?.user ?? null)
  const [ready] = useState(true)

  useEffect(() => {
    const sync = () => setUser(getStoredAuth()?.user ?? null)
    window.addEventListener('adone:auth', sync)
    window.addEventListener('adone:logout', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('adone:auth', sync)
      window.removeEventListener('adone:logout', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const signIn = useCallback((auth: AuthResponse) => {
    const next: StoredAuth = {
      access_token: auth.access_token,
      refresh_token: auth.refresh_token,
      user: auth.user,
    }
    setStoredAuth(next)
    setUser(auth.user)
  }, [])

  const signOut = useCallback(async () => {
    const stored = getStoredAuth()
    if (stored?.refresh_token) await api.logout(stored.refresh_token)
    setStoredAuth(null)
    setUser(null)
  }, [])

  const updateUser = useCallback((next: User) => {
    const stored = getStoredAuth()
    if (!stored) return
    setStoredAuth({ ...stored, user: next })
    setUser(next)
  }, [])

  const value = useMemo(() => ({ user, ready, signIn, signOut, updateUser }), [user, ready, signIn, signOut, updateUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
