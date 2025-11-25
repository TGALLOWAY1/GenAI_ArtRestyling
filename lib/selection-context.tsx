'use client';

import { createContext, useContext, useReducer, ReactNode } from 'react';

export type PanelType = 'variations' | 'blend' | 'edit' | 'lab' | 'interpolate' | 'filter' | 'presets' | 'analytics' | 'refine' | null;

export type SelectionState = {
  selectedIds: string[];
  activePanel: PanelType;
  selectionMode: 'single' | 'multi';
};

export type SelectionAction = 
  | { type: 'SELECT_ONE'; id: string }
  | { type: 'SELECT_MANY'; ids: string[] }
  | { type: 'ADD_SELECTION'; id: string }
  | { type: 'REMOVE_SELECTION'; id: string }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'SET_PANEL'; panel: PanelType }
  | { type: 'CLOSE_PANEL' }
  | { type: 'SET_SELECTION_MODE'; mode: 'single' | 'multi' }
  | { type: 'OPEN_TAG_MODAL' };

const initialState: SelectionState = {
  selectedIds: [],
  activePanel: null,
  selectionMode: 'single',
};

function selectionReducer(state: SelectionState, action: SelectionAction): SelectionState {
  switch (action.type) {
    case 'SELECT_ONE':
      return {
        ...state,
        selectedIds: [action.id],
        selectionMode: 'single',
      };
    
    case 'SELECT_MANY':
      return {
        ...state,
        selectedIds: action.ids,
        selectionMode: 'multi',
      };
    
    case 'ADD_SELECTION':
      return {
        ...state,
        selectedIds: [...state.selectedIds, action.id],
        selectionMode: 'multi',
      };
    
    case 'REMOVE_SELECTION':
      return {
        ...state,
        selectedIds: state.selectedIds.filter(id => id !== action.id),
        selectionMode: state.selectedIds.length <= 1 ? 'single' : 'multi',
      };
    
    case 'CLEAR_SELECTION':
      return {
        ...state,
        selectedIds: [],
        selectionMode: 'single',
      };
    
    case 'SET_PANEL':
      return {
        ...state,
        activePanel: action.panel,
      };
    
    case 'CLOSE_PANEL':
      return {
        ...state,
        activePanel: null,
      };
    
    case 'SET_SELECTION_MODE':
      return {
        ...state,
        selectionMode: action.mode,
      };
    case 'OPEN_TAG_MODAL':
      return {
        ...state,
        activePanel: state.activePanel, // unchanged; tag modal handled outside drawer
      };
    
    default:
      return state;
  }
}

type SelectionContextType = {
  state: SelectionState;
  selectOne: (id: string) => void;
  selectMany: (ids: string[]) => void;
  addSelection: (id: string) => void;
  removeSelection: (id: string) => void;
  clearSelection: () => void;
  togglePanel: (panel: PanelType) => void;
  setPanel: (panel: PanelType) => void;
  closePanel: () => void;
  setSelectionMode: (mode: 'single' | 'multi') => void;
  openTagModal: () => void;
};

const SelectionContext = createContext<SelectionContextType | undefined>(undefined);

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(selectionReducer, initialState);

  const selectOne = (id: string) => dispatch({ type: 'SELECT_ONE', id });
  const selectMany = (ids: string[]) => dispatch({ type: 'SELECT_MANY', ids });
  const addSelection = (id: string) => dispatch({ type: 'ADD_SELECTION', id });
  const removeSelection = (id: string) => dispatch({ type: 'REMOVE_SELECTION', id });
  const clearSelection = () => dispatch({ type: 'CLEAR_SELECTION' });
  const setPanel = (panel: PanelType) => dispatch({ type: 'SET_PANEL', panel });
  const closePanel = () => dispatch({ type: 'CLOSE_PANEL' });
  const setSelectionMode = (mode: 'single' | 'multi') => dispatch({ type: 'SET_SELECTION_MODE', mode });
  const openTagModal = () => dispatch({ type: 'OPEN_TAG_MODAL' });

  const togglePanel = (panel: PanelType) => {
    if (state.activePanel === panel) {
      closePanel();
    } else {
      setPanel(panel);
    }
  };

  const contextValue: SelectionContextType = {
    state,
    selectOne,
    selectMany,
    addSelection,
    removeSelection,
    clearSelection,
    togglePanel,
    setPanel,
    closePanel,
    setSelectionMode,
    openTagModal,
  };

  return (
    <SelectionContext.Provider value={contextValue}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useSelection() {
  const context = useContext(SelectionContext);
  if (context === undefined) {
    throw new Error('useSelection must be used within a SelectionProvider');
  }
  return context;
}

export function useActivePanel() {
  const { state, togglePanel, setPanel, closePanel } = useSelection();
  return {
    activePanel: state.activePanel,
    togglePanel,
    setPanel,
    closePanel,
  };
}
