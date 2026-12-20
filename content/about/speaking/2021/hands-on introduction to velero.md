---
title: "Hands-on Introduction to Velero"
description: "Rawkode Live with David Flanagan: a hands-on introduction to Velero, backing up and restoring Kubernetes resources and persistent volumes."
event: Rawkode Live
eventDate: 2021-04-20
kind: interview
cover: /static/speaking/rawkode-velero-2021.jpg
tags:
  - kubernetes
  - velero
  - 2021
---

An episode of Rawkode Live working through [[velero|Velero]] hands-on: installing it, backing up a cluster to S3-compatible storage kept outside the cluster, and restoring from it. On the episode:

- David Flanagan ([rawkode](https://github.com/rawkode)), host
- Carlisia Campos ([carlisia](https://github.com/carlisia))

![Hands-on Introduction to Velero](https://www.youtube.com/watch?v=9Y9ApnAcExM)

[Episode page on Rawkode Academy](https://rawkode.academy/watch/hands-on-introduction-to-velero/)

## What we did

- **Storage first.** We ran MinIO on a separate host, because a backup kept inside the cluster it protects goes down with it.
- **Install.** The Velero 1.6 CLI, then the server, with Restic for the volumes, since the cluster had no snapshot support.
- **Back up.** The volume data took a few tries: the annotation has to be on the running pod, and it has to name the volume.
- **Break it.** David deleted the workload and its volume, then restored both, with the data intact.

My point going in: most teams leave backup for last, and it should come first.
