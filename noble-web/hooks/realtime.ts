"use client";
import { useQueryClient } from "@tanstack/react-query";
import Pusher from "pusher-js";
import { useEffect } from "react";
import { useCatalog, useMe } from "./data";

type Listener = (type: string, data: { conversation_id?: string; type?: string }) => void;
const listeners = new Set<Listener>();
/** For what is not a query, such as "typing". */
export function useEvents(listener: Listener) {
  useEffect(() => { listeners.add(listener); return () => { listeners.delete(listener); }; }, [listener]);
}

/** One socket for the whole app. Events only say what changed; the data itself is fetched again. */
export function useRealtime() {
  const client = useQueryClient();
  const id = useMe().data?.id;
  const key = useCatalog()?.realtime.key;
  useEffect(() => {
    if (!id || !key) return;
    const tls = process.env.NEXT_PUBLIC_REVERB_SCHEME === "https";
    const port = Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080);
    const socket = new Pusher(key, { cluster: "", wsHost: process.env.NEXT_PUBLIC_REVERB_HOST ?? "localhost", wsPort: port, wssPort: port, forceTLS: tls, enabledTransports: ["ws", "wss"], channelAuthorization: { endpoint: "/api/broadcasting/auth", transport: "ajax" } });
    const channel = socket.subscribe(`private-user.${id}`);
    channel.bind_global((type: string, data: Parameters<Listener>[1]) => {
      const stale = (...keys: string[]) => keys.forEach((k) => client.invalidateQueries({ queryKey: [k] }));
      if (type === "message" || type === "ended") stale("conversations");
      if ((type === "message" || type === "read") && data.conversation_id) client.invalidateQueries({ queryKey: ["messages", data.conversation_id] });
      if (type === "notification") stale("likes", "conversations", "me", "news", "stories");
      listeners.forEach((l) => l(type, data ?? {}));
    });
    // Look again after every connection, and every few seconds for as long as there is none: some networks block sockets.
    const sync = () => ["conversations", "messages"].forEach((k) => client.invalidateQueries({ queryKey: [k] }));
    channel.bind("pusher:subscription_succeeded", sync);
    const look = setInterval(() => { if (!channel.subscribed && !document.hidden) sync(); }, 5000);
    return () => { clearInterval(look); socket.disconnect(); };
  }, [id, key, client]);
}
