import { useEffect, useState } from 'react'

import { supabase, supabaseConfigError } from '../lib/supabase'
import { AuthContext } from './authContextObject'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(!supabaseConfigError)

  useEffect(() => {
    if (!supabase) {
      return undefined
    }

    let mounted = true

    async function initializeAuth() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Session error:', error.message)
      }

      if (mounted) {
        setSession(data?.session ?? null)
        setUser(data?.session?.user ?? null)
        setLoading(false)
      }
    }

    initializeAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (mounted) {
        setSession(newSession)
        setUser(newSession?.user ?? null)
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function register(fullName, email, password) {
    if (!supabase) {
      throw new Error(supabaseConfigError)
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })

    if (error) throw error

    return data
  }

  async function login(email, password) {
    if (!supabase) {
      throw new Error(supabaseConfigError)
    }

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      })

    if (error) throw error

    return data
  }

  async function logout() {
    if (!supabase) {
      throw new Error(supabaseConfigError)
    }

    const { error } = await supabase.auth.signOut()

    if (error) throw error
  }

  const value = {
    user,
    session,
    loading,
    configError: supabaseConfigError,
    register,
    login,
    logout,
    isAuthenticated: Boolean(user),
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
