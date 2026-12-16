import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { masterService, type MasterListParams, type MasterItem } from '../../services/masters';

interface SubMastersState {
  /** Cached submasters keyed by master code (e.g. GST_TYPE) for dropdowns */
  byCode: Record<string, MasterItem[]>;
  loading: boolean;
  error: string | null;
}

const initialState: SubMastersState = {
  byCode: {},
  loading: false,
  error: null,
};

export type FetchSubMastersArgs = {
  masterCode: string;
  params: MasterListParams;
  /**
   * When true, only updates `byCode[masterCode]` and does not flip
   * the shared loading flag (used by catalog prefetch).
   */
  cache?: boolean;
};

export const fetchSubMastersList = createAsyncThunk(
  'subMasters/fetchList',
  async ({ masterCode, params }: FetchSubMastersArgs, { rejectWithValue }) => {
    try {
      const res = await masterService.getSubMastersList(masterCode, params);
      return { masterCode, data: (res?.data || []) as MasterItem[] };
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch sub masters list');
    }
  },
);

const subMasterSlice = createSlice({
  name: 'subMasters',
  initialState,
  reducers: {
    clearSubMastersError: (state) => {
      state.error = null;
    },
    clearSubMastersCache: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSubMastersList.pending, (state, action) => {
        if (action.meta.arg.cache) return;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSubMastersList.fulfilled, (state, action) => {
        const { masterCode, data } = action.payload;
        state.byCode[masterCode] = data || [];
        if (action.meta.arg.cache) return;
        state.loading = false;
      })
      .addCase(fetchSubMastersList.rejected, (state, action) => {
        if (action.meta.arg.cache) return;
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearSubMastersError, clearSubMastersCache } = subMasterSlice.actions;
export default subMasterSlice.reducer;
