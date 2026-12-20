---
title: Go concurrency
description: "Resources I keep on Go concurrency: writeups on goroutines and Go's concurrency model, and a goroutine leak pattern to watch for."
tags: concurrency
---

Concurrency in Go starts with the goroutine: a function that runs independently of the one that started it, and is cheap enough to have thousands of. Channels are how goroutines pass data to each other and wait for each other.

The part that bites is ending them. A goroutine that waits on something that never comes, or loops with no way out, stays in memory for as long as the program runs. That is a goroutine leak. The habit that prevents it: before you start a goroutine, know how it will stop.

## Writeups

- [Struggles - A Deck by Corentin GS](https://typeshare.co/corentings/posts/-p91b6)
- [Go go goroutines: understanding Go’s concurrency model — Bitfield Consulting](https://bitfieldconsulting.com/posts/goroutines)

## Resources

- [Goroutine Leak Infinite Loop - Go Concurrency Patterns](https://www.concurrency.rocks/patterns/goroutine-leak-infinite-loop)
