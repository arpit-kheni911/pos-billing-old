import Dexie from 'dexie'
import { QueryClient } from '@tanstack/react-query'

// Dexie DB for persisting a lightweight react-query snapshot
const db = new Dexie('reactQueryDB')
db.version(1).stores({ kv: '&key' })

/** Menu/item data changes from admin — never restore as "fresh" from IndexedDB. */
const VOLATILE_QUERY_ROOTS = new Set([
  'dine-in-menu',
  'billing-items',
  'billing-categories',
])

function isVolatileQuery(queryKey: unknown): boolean {
  return Array.isArray(queryKey) && typeof queryKey[0] === 'string' && VOLATILE_QUERY_ROOTS.has(queryKey[0])
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      retry: 1,
      refetchOnReconnect: true,
    },
  },
})

async function hydrate() {
  try {
    const row: any = await db.table('kv').get('rq-cache')
    if (row?.value) {
      const parsed = JSON.parse(row.value)
      const queries = parsed?.queries ?? []
      for (const q of queries) {
        try {
          // Skip menu/item lists — restoring them blocks seeing admin-panel changes on refresh.
          if (!q?.queryKey || q?.state?.data === undefined || isVolatileQuery(q.queryKey)) continue
          // Preserve original fetch time so staleTime still works after a page reload.
          queryClient.setQueryData(q.queryKey, q.state.data, {
            updatedAt: typeof q.state.dataUpdatedAt === 'number' ? q.state.dataUpdatedAt : 0,
          })
        } catch (e) {
          // ignore individual restore errors
        }
      }
    }
  } catch (e) {
    // ignore hydrate errors
  }
}

async function persistSnapshot() {
  try {
    // @ts-ignore internal access
    const all = (queryClient.getQueryCache() as any).getAll()
    const snapshot = {
      queries: all
        .filter((q: any) => !isVolatileQuery(q.queryKey))
        .map((q: any) => ({ queryKey: q.queryKey, state: q.state })),
    }
    await db.table('kv').put({ key: 'rq-cache', value: JSON.stringify(snapshot) })
  } catch (e) {
    // ignore persistence errors
  }
}

/** Clear in-memory React Query cache and the IndexedDB snapshot (call on logout). */
export async function clearPersistedQueryCache() {
  queryClient.clear()
  try {
    await db.table('kv').delete('rq-cache')
  } catch (e) {
    // ignore
  }
}

// hydrate on startup
hydrate()

// periodic persistence (every 5s) and on unload
const interval = setInterval(persistSnapshot, 5000)
window.addEventListener('beforeunload', persistSnapshot)

export function stopPersistence() {
  clearInterval(interval)
  window.removeEventListener('beforeunload', persistSnapshot)
}

export default queryClient
