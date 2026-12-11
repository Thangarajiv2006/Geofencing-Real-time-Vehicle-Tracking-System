package realtime

type Hub struct {
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	broadcast  chan []byte
}

func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan []byte, 256),
	}
}

// Run continuously manages client connections and broadcasts.
func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.clients[client] = true

		case client := <-h.unregister:
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.send)
			}

		case message := <-h.broadcast:
			for client := range h.clients {
				select {
				case client.send <- message:
				default:
					// Remove clients that cannot receive messages.
					delete(h.clients, client)
					close(client.send)
				}
			}
		}
	}
}

// Publish queues a message without waiting for clients to receive it.
func (h *Hub) Publish(message []byte) bool {
	payload := append([]byte(nil), message...)

	select {
	case h.broadcast <- payload:
		return true
	default:
		return false
	}
}
