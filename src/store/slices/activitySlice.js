import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getHiringActivityData } from '../../api/candidates';
import { shouldFetch } from '../cache';

/** One cache entry per feed type and period, e.g. "All" (no period) or "screened@2026-12-14T..|2026-12-17T..". */
export function activityKey(type = 'All', from = '', to = '') {
  const base = type || 'All';
  return from || to ? `${base}@${from || ''}|${to || ''}` : base;
}

export const fetchHiringActivity = createAsyncThunk(
  'activity/fetch',
  async (arg = {}) => {
    const type = arg.type || 'All';
    const { activities, total, counts, performers } = await getHiringActivityData({ type, limit: arg.limit ?? 100, from: arg.from, to: arg.to });
    return { key: activityKey(type, arg.from, arg.to), activities, total, counts, performers };
  },
  {
    condition: (arg = {}, { getState }) => {
      const key = activityKey(arg.type, arg.from, arg.to);
      const entry = getState().activity.byType[key];
      return shouldFetch({
        force: arg.force,
        status: entry?.status,
        fetchedAt: entry?.fetchedAt,
        hasData: Array.isArray(entry?.items),
      });
    },
  }
);

const initialState = {
  byType: {},
};

const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    invalidateActivity(state) {
      Object.keys(state.byType).forEach((key) => {
        if (state.byType[key]) state.byType[key].fetchedAt = null;
      });
    },
    resetActivity() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHiringActivity.pending, (state, action) => {
        const key = activityKey(action.meta.arg?.type, action.meta.arg?.from, action.meta.arg?.to);
        state.byType[key] = {
          ...(state.byType[key] || { items: [] }),
          status: 'loading',
          error: null,
        };
      })
      .addCase(fetchHiringActivity.fulfilled, (state, action) => {
        const { key, activities, total, counts, performers } = action.payload;
        state.byType[key] = {
          items: activities || [],
          total,
          counts,
          performers,
          status: 'succeeded',
          error: null,
          fetchedAt: Date.now(),
        };
      })
      .addCase(fetchHiringActivity.rejected, (state, action) => {
        const key = activityKey(action.meta.arg?.type, action.meta.arg?.from, action.meta.arg?.to);
        state.byType[key] = {
          ...(state.byType[key] || { items: [] }),
          status: 'failed',
          error: action.error.message,
        };
      });
  },
});

export const { invalidateActivity, resetActivity } = activitySlice.actions;
export default activitySlice.reducer;
