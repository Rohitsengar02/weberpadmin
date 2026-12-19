"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { Socket } from 'socket.io-client';

const SocketContext = createContext<Socket | null>(null);

export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    // Only connect Socket.IO on student detail views where live updates are used; skip public/login/dashboard pages
    const needsSocket = pathname?.includes('/students/');
    if (!needsSocket) {
      return;
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!backendUrl) return;

    let instance: Socket | undefined;
    let cancelled = false;
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      instance = io(backendUrl, {
        transports: ['websocket'],
        reconnectionAttempts: 3,
        reconnectionDelay: 2000,
        timeout: 5000,
      });
      setSocket(instance);
    }).catch(() => console.warn("Live updates unavailable"));

    return () => {
      cancelled = true;
      instance?.disconnect();
      setSocket(null);
    };
  }, [pathname]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
