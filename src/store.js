import { create } from 'zustand';

export const useStore = create((set, get) => ({
  positions: [],
  selectedPosition: null,
  selectedResume: null,
  appMode: 'interview',

  setPositions: positions => set({ positions }),

  addPosition: position =>
    set(state => ({
      positions: [...state.positions, position],
    })),

  updatePosition: (id, data) =>
    set(state => ({
      positions: state.positions.map(p =>
        p.id === id ? { ...p, ...data } : p
      ),
      selectedPosition:
        state.selectedPosition?.id === id
          ? { ...state.selectedPosition, ...data }
          : state.selectedPosition,
    })),

  deletePosition: id =>
    set(state => ({
      positions: state.positions.filter(p => p.id !== id),
      selectedPosition:
        state.selectedPosition?.id === id ? null : state.selectedPosition,
    })),

  setSelectedPosition: position => set({ selectedPosition: position }),

  setSelectedResume: resume => set({ selectedResume: resume }),

  setAppMode: appMode => set({ appMode }),
}));
