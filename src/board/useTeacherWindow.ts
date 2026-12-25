import { useEffect, useRef } from "react";
import { boardChannel, type BoardState, type ToBoard, type ToTeacher } from "../teacher/channel";

/** Keeps the teacher window up to date and passes on what it asks for. `state` is null until the lesson is loaded. */
export function useTeacherWindow(boardId: string, state: BoardState | null, onMessage: (message: ToBoard) => void) {
  const channelRef = useRef<BroadcastChannel | null>(null);
  const sendState = () => {
    if (state) channelRef.current?.postMessage({ type: "state", state } satisfies ToTeacher);
  };
  const receive = useRef((_: ToBoard) => {});
  receive.current = (message) => {
    if (message.type === "hello") sendState();
    onMessage(message);
  };

  useEffect(() => {
    const channel = boardChannel(boardId);
    channelRef.current = channel;
    channel.onmessage = (e: MessageEvent<ToBoard>) => receive.current(e.data);
    const closed = () => channel.postMessage({ type: "closed" } satisfies ToTeacher);
    window.addEventListener("pagehide", closed);
    return () => {
      window.removeEventListener("pagehide", closed);
      closed();
      channel.close();
    };
  }, [boardId]);

  useEffect(sendState, [JSON.stringify(state)]);
}
