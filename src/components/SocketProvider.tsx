"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { io, Socket } from 'socket.io-client';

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

    const socketInstance = io(backendUrl, {
      transports: ['websocket'],
      reconnectionAttempts: 3,
      reconnectionDelay: 2000,
      timeout: 5000,
    });

    socketInstance.on('connect', () => {
      console.log('Connected to Socket.IO server', socketInstance.id);
    });

    socketInstance.on('disconnect', () => {
      console.log('Disconnected from Socket.IO server');
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      setSocket(null);
    };
  }, [pathname]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
