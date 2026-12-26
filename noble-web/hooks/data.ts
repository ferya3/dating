"use client";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { api } from "@/services/api";
import type { Catalog, CatalogGroup, Conversation, Me, Person, Stories } from "@/services/types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<Me>("GET", "/me") });
export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: () => api<Catalog>("GET", "/catalog?v=2"), staleTime: Infinity }).data;
export const useConversations = () => useQuery({ queryKey: ["conversations"], queryFn: () => api<Conversation[]>("GET", "/conversations") });
export const useLikes = () => useQuery({ queryKey: ["likes"], queryFn: () => api<{ total: number; people: Person[] }>("GET", "/likes") });

export type Deck = { people: Person[]; likes_left: number | null; reason: string | null };
export const useStories = () => useQuery({ queryKey: ["stories"], queryFn: () => api<Stories>("GET", "/stories"), refetchInterval: 120_000 });

export type News = { id: number; type: string; read_at: string | null; created_at: string };
export const useNews = () => useQuery({ queryKey: ["news"], queryFn: () => api<News[]>("GET", "/notifications") });

/** "Kashan, Isfahan"; the province is left out where it would repeat the city, and abroad. */
export function usePlace() {
  const catalog = useCatalog();
  return useCallback((id: string) => {
    const city = catalog?.cities.find((o) => o.id === id);
    const province = catalog?.provinces.find((o) => o.id === city?.province);
    return !city ? "" : !province || province.id === "abroad" || province.label === city.label ? city.label : `${city.label}، ${province.label}`;
  }, [catalog]);
}

export function useLabel() {
  const catalog = useCatalog();
  return useCallback((group: CatalogGroup, id: string | null | undefined) => catalog?.[group].find((o) => o.id === id)?.label ?? "", [catalog]);
}
