import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import queryClient from '../services/queryClient'

interface SyncContextValue {
  syncedAt: string
  isOnline: boolean
}

const SyncContext = createContext<SyncContextValue | null>(null)

export function SyncProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine)
  const [syncedAt, setSyncedAt] = useState<string>(new Date().toLocaleTimeString())

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true)
      setSyncedAt(new Date().toLocaleTimeString())
      // trigger a refetch of queries when connection is restored
      try {
        queryClient.invalidateQueries()
      } catch (e) {
        // ignore
      }
    }

    function handleOffline() {
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const value = useMemo(
    () => ({
      syncedAt,
      isOnline,
    }),
    [syncedAt, isOnline],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

export function useSyncStatus() {
  const context = useContext(SyncContext)
  if (!context) {
    throw new Error('useSyncStatus must be used within SyncProvider')
  }
  return context
}
