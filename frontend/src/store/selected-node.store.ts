import { create } from 'zustand';

interface SelectedNodeState {
  selectedNodeId: string | null;
  setSelectedNodeId: (nodeId: string | null) => void;
}

/**
 * Узел, выбранный оператором для просмотра (дашборд, карта). Общий стор, чтобы
 * клик по метке на карте мог переключить контекст дашборда и наоборот.
 */
export const useSelectedNodeStore = create<SelectedNodeState>((set) => ({
  selectedNodeId: null,
  setSelectedNodeId: (nodeId) => set({ selectedNodeId: nodeId }),
}));
