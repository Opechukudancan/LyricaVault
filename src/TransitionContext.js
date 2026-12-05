import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  DEFAULT_TRANSITION_SETTINGS,
  loadTransitionSettings,
  saveTransitionSettings,
} from "./utils/transitionManager";

const TransitionContext = createContext(null);

export function TransitionProvider({ children }) {
  const [transitionSettings, setTransitionSettings] = useState(
    DEFAULT_TRANSITION_SETTINGS,
  );

  useEffect(() => {
    let active = true;
    loadTransitionSettings()
      .then((saved) => {
        if (active) {
          setTransitionSettings(saved);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const updateTransitionSettings = useCallback((nextSettings) => {
    setTransitionSettings((prev) => {
      const merged =
        typeof nextSettings === "function"
          ? nextSettings(prev)
          : { ...prev, ...nextSettings };
      saveTransitionSettings(merged).catch(() => {});
      return merged;
    });
  }, []);

  return (
    <TransitionContext.Provider
      value={{ transitionSettings, updateTransitionSettings }}
    >
      {children}
    </TransitionContext.Provider>
  );
}

export function useTransitionSettings() {
  const context = useContext(TransitionContext);
  if (!context) {
    return {
      transitionSettings: DEFAULT_TRANSITION_SETTINGS,
      updateTransitionSettings: () => {},
    };
  }
  return context;
}
