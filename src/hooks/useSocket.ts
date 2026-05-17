import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

export function useSocket(roomId: string) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // In production, the socket connects to the same host
    socketRef.current = io();

    socketRef.current.on("connect", () => {
      setIsConnected(true);
      console.log("Connected to local socket server");
      socketRef.current?.emit("join-room", roomId);
    });

    socketRef.current.on("disconnect", () => {
      setIsConnected(false);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [roomId]);

  return { socket: socketRef.current, isConnected };
}
