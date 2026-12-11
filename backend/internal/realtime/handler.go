package realtime

import (
	"log"
	"net/http"

	"github.com/gorilla/websocket"
)

type Handler struct {
	Hub *Hub
}

func NewHandler(hub *Hub) *Handler {
	return &Handler{
		Hub: hub,
	}
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,

	// Development setting. Restrict allowed origins
	// to your actual frontend domain before deployment.
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func (h *Handler) ServeHTTP(
	w http.ResponseWriter,
	r *http.Request,
) {
	conn, err := upgrader.Upgrade(w, r, nil)

	if err != nil {
		log.Println("WebSocket upgrade error:", err)
		return
	}

	client := &Client{
		hub:  h.Hub,
		conn: conn,
		send: make(chan []byte, 256),
	}

	h.Hub.register <- client

	go client.writePump()
	go client.readPump()

	log.Println("New WebSocket client connected")
}
