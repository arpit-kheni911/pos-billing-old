import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice'
import mastersReducer from './slices/mastersSlice'
import subMastersReducer from './slices/subMasterSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    masters: mastersReducer,
    subMasters: subMastersReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
