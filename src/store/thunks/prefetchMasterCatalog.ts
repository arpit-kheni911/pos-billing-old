import { createAsyncThunk } from '@reduxjs/toolkit';
import { masterService, type MasterItem } from '../../services/masters';
import { hydrateMastersList, setMastersPrefetching, setMastersError } from '../slices/mastersSlice';
import { fetchSubMastersList } from '../slices/subMasterSlice';

/**
 * Prefetch masters list + submasters into Redux (for form dropdowns / billing lookups).
 * Call on login and authenticated app bootstrap (same pattern as pos-frontend).
 */
export const prefetchMasterCatalog = createAsyncThunk(
  'masters/prefetchCatalog',
  async (params: { outlet_id?: string } | undefined, { dispatch, rejectWithValue }) => {
    dispatch(setMastersPrefetching(true));
    try {
      const mastersRes = await masterService.getMastersList({
        pageSize: 100,
        pageIndex: 0,
        outlet_id: params?.outlet_id,
      });
      const masters: MasterItem[] = mastersRes?.data || [];
      dispatch(hydrateMastersList(masters));

      const codes = masters
        .map((m) => m.code)
        .filter((code): code is string => Boolean(code));

      await Promise.all(
        codes.map((masterCode) =>
          dispatch(
            fetchSubMastersList({
              masterCode,
              params: { pageSize: 100, pageIndex: 0, outlet_id: params?.outlet_id },
              cache: true,
            }),
          ),
        ),
      );

      return { mastersCount: masters.length, codes };
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      const message = err.response?.data?.message || 'Failed to prefetch master catalog';
      dispatch(setMastersError(message));
      return rejectWithValue(message);
    } finally {
      dispatch(setMastersPrefetching(false));
    }
  },
);
