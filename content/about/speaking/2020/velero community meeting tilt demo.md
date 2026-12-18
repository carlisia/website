---
title: "Velero Community Meeting: Tilt setup demo"
description: "Demo at the Velero community meeting of December 1, 2020: running Velero locally with Tilt for fast, iterative development."
event: Velero Community Meeting
eventDate: 2020-12-01
kind: demo
cover: /static/speaking/velero-tilt-demo-2020.jpg
aliases:
  - "Velero Community Meeting: Tilt setup demo"
tags:
  - kubernetes
  - velero
  - 2020
---

At the [[velero|Velero]] community meeting of December 1, 2020, I demoed the Tilt setup I had just finished for the project.

> [!note] The demo starts at 9:04
> The player below opens there.

<iframe class="external-embed youtube" src="https://www.youtube.com/embed/AXoG1k03kdc?start=544" title="Velero Community Meeting - Dec 1, 2020" allow="fullscreen" frameborder="0" width="600px" loading="lazy"></iframe>

[Watch on YouTube, from the start of the demo](https://www.youtube.com/watch?v=AXoG1k03kdc&t=544s)

## What Tilt is

[Tilt](https://tilt.dev/) is a development tool for applications that run on Kubernetes. Its tagline is "Kubernetes for Prod, Tilt for Dev". It automates the steps between a code change and a running process: it watches your files, builds container images, and brings your environment up to date. In place of a loop of `docker build` and `kubectl apply` by hand, you run `tilt up` once and keep coding.

A project describes its setup in a `Tiltfile`: which images to build, which Kubernetes resources to deploy, and how to update a running container in place when a file changes.

- [Getting started with Tilt](https://docs.tilt.dev/)
- [Tutorial](https://docs.tilt.dev/tutorial.html)
- [Tilt on GitHub](https://github.com/tilt-dev/tilt)

## Tilt for Velero

With the Velero setup, Tilt deploys the Velero CRDs and deployment to a cluster, builds the Velero binary locally (and any provider plugins you ask for), and updates the binary inside the running container, restarting it on each change.

- [Rapid iterative Velero development with Tilt](https://velero.io/docs/main/tilt/), the Velero documentation for this setup.
- [Add Tilt configs](https://github.com/velero-io/velero/pull/3119), the pull request that added it.
