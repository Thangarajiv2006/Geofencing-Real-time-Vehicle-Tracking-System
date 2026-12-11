import { useEffect } from "react";
import { useAppDispatch } from "../../store/hook";
import { connectAlertWebSocket } from "../../services/alertWebSocket";

const AlertWebSocketProvider = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const disconnect = connectAlertWebSocket(dispatch);

    return () => {
      disconnect();
    };
  }, [dispatch]);

  return null;
};

export default AlertWebSocketProvider;
