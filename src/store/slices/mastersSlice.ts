import { createSlice } from '@reduxjs/toolkit';
import type { MasterItem } from '../../services/masters';

interface MastersState {
  data: MasterItem[];
  prefetching: boolean;
  error: string | null;
}

const initialState: MastersState = {
  data: [],
  prefetching: false,
  error: null,
};

const mastersSlice = createSlice({
  name: 'masters',
  initialState,
  reducers: {
    clearMastersError: (state) => {
      state.error = null;
    },
    clearMastersCache: () => initialState,
    setMastersPrefetching: (state, action: { payload: boolean }) => {
      state.prefetching = action.payload;
    },
    hydrateMastersList: (state, action: { payload: MasterItem[] }) => {
      state.data = action.payload;
      state.error = null;
    },
    setMastersError: (state, action: { payload: string }) => {
      state.error = action.payload;
    },
  },
});

export const {
  clearMastersError,
  clearMastersCache,
  setMastersPrefetching,
  hydrateMastersList,
  setMastersError,
} = mastersSlice.actions;

export type { MasterItem };
export default mastersSlice.reducer;
