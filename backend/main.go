package main

import (
	"log"

	"mapup-fleet-tracking/internal/server"
)

func main() {
	if err := server.Run(); err != nil {
		log.Fatal(err)
	}
}
