
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type WeddingRole = "owner" | "admin" | "member" | "viewer";

type WeddingAccess = {
  wedding: any | null;
  role: WeddingRole | null;
  loading: boolean;
  error: string | null;
};

export function useWeddingAccess(): WeddingAccess {
  const [wedding, setWedding] = useState<any | null>(null);
  const [role, setRole] = useState<WeddingRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let currentUserId: string | null = null;
    let initialized = false;

    async function loadAccess() {
      const currentRequest = ++requestId;

      if (!active) return;

      setLoading(true);
      setError(null);
      setWedding(null);
      setRole(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!active || currentRequest !== requestId) return;

        if (userError) throw userError;

        currentUserId = user?.id ?? null;
        initialized = true;

        if (!user) {
          throw new Error("Please log in to access Vivah.");
        }

        const { data: membership, error: membershipError } =
          await supabase
            .from("wedding_members")
            .select("wedding_id, role")
            .eq("user_id", user.id)
            .maybeSingle();

        if (membershipError) throw membershipError;

        if (!membership) {
          throw new Error(
            "You have not been added to the wedding workspace yet."
          );
        }

        const { data: weddingData, error: weddingError } =
          await supabase
            .from("weddings")
            .select("*")
            .eq("id", membership.wedding_id)
            .single();

        if (weddingError) throw weddingError;

        if (active && currentRequest === requestId) {
          setWedding(weddingData);
          setRole(membership.role as WeddingRole);
        }
      } catch (err) {
        if (active && currentRequest === requestId) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load wedding access."
          );
        }
      } finally {
        if (active && currentRequest === requestId) {
          setLoading(false);
        }
      }
    }

    loadAccess();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "SIGNED_OUT") {
        requestId++;
        currentUserId = null;
        initialized = true;

        setWedding(null);
        setRole(null);
        setError("Please log in to access Vivah.");
        setLoading(false);

        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        const incomingUserId = session?.user?.id ?? null;

        if (initialized && incomingUserId === currentUserId) {
          return;
        }

        requestId++;
        currentUserId = incomingUserId;

        setWedding(null);
        setRole(null);
        setLoading(true);

        setTimeout(() => {
          if (
            active &&
            currentUserId === incomingUserId
          ) {
            loadAccess();
          }
        }, 0);
      }
    });

    return () => {
      active = false;
      requestId++;
      subscription.unsubscribe();
    };
  }, []);

  return { wedding, role, loading, error };
}
