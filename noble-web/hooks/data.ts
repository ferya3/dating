"use client";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { api } from "@/services/api";
import type { Catalog, CatalogGroup, Conversation, Me, Person } from "@/services/types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<Me>("GET", "/me") });
export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: () => api<Catalog>("GET", "/catalog"), staleTime: Infinity }).data;
export const useConversations = () => useQuery({ queryKey: ["conversations"], queryFn: () => api<Conversation[]>("GET", "/conversations") });
export const useLikes = () => useQuery({ queryKey: ["likes"], queryFn: () => api<{ total: number; people: Person[] }>("GET", "/likes") });

export type News = { id: number; type: string; read_at: string | null; created_at: string };
export const useNews = () => useQuery({ queryKey: ["news"], queryFn: () => api<News[]>("GET", "/notifications") });

export function useLabel() {
  const catalog = useCatalog();
  return useCallback((group: CatalogGroup, id: string | null | undefined) => catalog?.[group].find((o) => o.id === id)?.label ?? "", [catalog]);
}
