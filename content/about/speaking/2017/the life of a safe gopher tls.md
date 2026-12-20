---
title: "The Life of a Safe Gopher: TLS"
description: "What a TLS certificate is, its role in a connection, and how to install one on a Go web server: slides from my GopherCon Brasil 2017 talk."
event: GopherCon Brasil
eventDate: 2017-11-17
kind: talk
dates: "Nov 17-19, 2017"
cover: /static/speaking/gophercon-brasil-2017.jpg
tags:
  - conference
  - go
  - 2017
---

Slides from my talk at GopherCon Brasil.

<iframe class="speaking-slides" src="https://speakerdeck.com/player/1054f59399fe4a20a87859a0f94416e7" title="The Life of a Safe Gopher: TLS, slides" style="aspect-ratio: 710 / 532" allowfullscreen loading="lazy"></iframe>

[Slides on Speaker Deck](https://speakerdeck.com/carlisia/the-life-of-a-safe-gopher)

## What the talk covers

TLS, certificates, and how to serve a Go app over a secure connection.

- **The principles:** confidentiality, integrity, availability and non-repudiation, and which of them TLS gives you.
- **How TLS works:** where it sits in the network stack, the handshake, and the session that follows.
- **Certificates:** what a certificate binds together, what a certificate authority does, and how trust flows down from a root CA to the certificate store in your browser.
- **The demo:** generate a key, create a signing request, self-sign the certificate, and serve a page from Go. The browser warns that no recognized authority signed it, which is right, and the connection is still TLS.

The deck ends with tools for troubleshooting a certificate.
