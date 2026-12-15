"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { DataService } from "@/lib/data-service";
import { shouldExitPreview } from "@/lib/product-validation";

interface AppContextType {
  user: User | null;
  isPreviewMode: boolean;
  isConfigured: boolean;
  isLoading: boolean;
  setPreviewMode: (enabled: boolean) => void;
  signOut: () => Promise<void>;
  resetPreviewData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isPreviewMode, setIsPreviewModeState] = useState<boolean>(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [openingSlow, setOpeningSlow] = useState(false);

  useEffect(() => {
    const configured = isSupabaseConfigured();
    setIsConfigured(configured);

    const initialPreview = DataService.isPreviewMode();
    setIsPreviewModeState(initialPreview);

    if (configured) {
      const supabase = getSupabaseClient();
      if (supabase) {
        // Ignore a stale session lookup after a newer auth event.
        let authEventReceived = false;
        let disposed = false;
        const openingTimer = window.setTimeout(() => {
          if (!disposed) setOpeningSlow(true);
        }, 12000);
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (disposed || authEventReceived) return;
          window.clearTimeout(openingTimer);
          setOpeningSlow(false);
          setUser(session?.user || null);
          if (session?.user) {
            DataService.setPreviewMode(false);
            setIsPreviewModeState(false);
          } else {
            DataService.setPreviewMode(true);
            setIsPreviewModeState(true);
          }
          setIsLoading(false);
        }).catch(() => {
          if (disposed || authEventReceived) return;
          window.clearTimeout(openingTimer);
          setOpeningSlow(false);
          setUser(null);
          DataService.setPreviewMode(true);
          setIsPreviewModeState(true);
          setIsLoading(false);
        });

        // Listen for auth changes
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
          authEventReceived = true;
          if (disposed) return;
          window.clearTimeout(openingTimer);
          setOpeningSlow(false);
          setUser(session?.user || null);
          if (shouldExitPreview(event, Boolean(session?.user))) {
            DataService.setPreviewMode(false);
            setIsPreviewModeState(false);
          } else if (!session?.user) {
            DataService.setPreviewMode(true);
            setIsPreviewModeState(true);
          }
          setIsLoading(false);
        });

        return () => { disposed = true; window.clearTimeout(openingTimer); subscription.unsubscribe(); };
      }
    }

    setIsLoading(false);
  }, []);

  const handleSetPreviewMode = (enabled: boolean) => {
    DataService.setPreviewMode(enabled);
    setIsPreviewModeState(enabled);
    if (enabled) router.replace("/");
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        window.alert("Could not sign out. Please try again.");
        return;
      }
    }
    setUser(null);
    DataService.setPreviewMode(true);
    setIsPreviewModeState(true);
    router.replace("/auth");
  };

  const handleResetPreviewData = () => {
    const { previewStore } = require("@/lib/preview-store");
    previewStore.reset();
    window.dispatchEvent(new Event("preview-data-reset"));
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isPreviewMode,
        isConfigured,
        isLoading,
        setPreviewMode: handleSetPreviewMode,
        signOut: handleSignOut,
        resetPreviewData: handleResetPreviewData,
      }}
    >
        {isLoading ? <div className="max-w-md mx-auto p-8 space-y-4 text-stone-700" role="status">
          <h1 className="text-xl font-semibold">{openingSlow ? "Your account is taking longer to open" : "Opening Job Tracker…"}</h1>
          {openingSlow && <>
            <p>Check your connection and try again. The account service may be temporarily unavailable. Your saved applications have not been deleted.</p>
            <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-indigo-600 px-4 py-3 text-white font-medium">Try opening again</button>
          </>}
        </div> : <React.Fragment key={`${isPreviewMode ? "sample" : "account"}:${user?.id || "guest"}`}>{children}</React.Fragment>}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
