---
title: Velero
description: "Velero, the open source tool for backing up, restoring and migrating Kubernetes clusters: what it does, its history and maintainers, and my talks about it."
aliases:
  - Heptio Ark
tags:
  - kubernetes
  - velero
  - open-source
---

[Velero](https://velero.io/) is an open source tool for backing up and restoring Kubernetes cluster resources and persistent volumes. It runs as a server inside the cluster, with a command-line client, on a public cloud or on premises.

I was one of its maintainers, first at Heptio and then at VMware. It was the first time I was paid to work on open source.

## What it is for

- **Disaster recovery:** take backups of a cluster and restore them after a loss.
- **Migration:** move cluster resources to another cluster.
- **Replication:** copy a production cluster to development and testing clusters.

> [!warning] A backup is only as good as its restore
> Running the restore is how you find out whether you backed up what you meant to.

## History

- **August 2017:** Heptio, the Kubernetes company founded by Joe Beda and Craig McLuckie, releases the project as open source under the name Heptio Ark.
- **February 2019:** Heptio is now part of VMware, and Ark is renamed Velero with release v0.11.0. Velero is Spanish for sailboat, in keeping with the project's nautical theme.
- **After Broadcom acquired VMware (November 2023):** the project continues under Broadcom.
- **2026:** Velero joins the Cloud Native Computing Foundation as a Sandbox project, under vendor-neutral governance. Its code now lives at [github.com/velero-io/velero](https://github.com/velero-io/velero).

## Original maintainers

- Andy Goldstein ([ncdc](https://github.com/ncdc))
- Steve Kriss ([skriss](https://github.com/skriss))
- Nolan Brubaker ([nrb](https://github.com/nrb))
- Carlisia Campos ([carlisia](https://github.com/carlisia))
- Ashish Amarnath ([ashish-amarnath](https://github.com/ashish-amarnath))

## My talks and interviews about Velero

- Cup o' Go: [[interview the go time og carlisia campos|Obscure security updates, Laravel Go, and interview the Go Time OG, Carlisia Campos]] (2026)
- Rawkode Live: [[hands-on introduction to velero|Hands-on Introduction to Velero]] (2021)
- Full Stack Journey: [[kubernetes backup and data protection with velero|Kubernetes Backup And Data Protection With Open-Source Velero]] (2020)
- Velero Community Meeting: [[velero with tilt demo|Velero with Tilt demo]] (2020)
- VMware Cloud Native Apps: [[build run and test your velero code locally and in cluster|Learn from our maintainer: build/run/test your Velero code locally and in cluster]] (2020)
- The Podlets: [[kubernetes disaster and recovery|Kubernetes Disaster and Recovery]] (2019)
- The New Stack: [[kubernetes back up restore and migration with velero|Kubernetes Back Up, Restore and Migration with Velero]] (2019)
- KubeCon Shanghai: [[plan to fail a good captain doesnt sail without life rafts|Plan to Fail: A Good Captain Doesn't Sail Without Life Rafts]] (2019)
- PodCTL: [[understanding project velero formerly ark|Understanding Project Velero (formerly Ark)]] (2019)

## Links

- [velero.io](https://velero.io/)
- [Velero on GitHub](https://github.com/velero-io/velero)
- [Velero Demos and Deep Dives](https://www.youtube.com/playlist?list=PL7bmigfV0EqT82eQaVCslWWM4k4d63KyK) (2017-2020)
- [Velero Community Meetings](https://www.youtube.com/playlist?list=PL7bmigfV0EqQRysvqvqOtRNk4L5S7uqwM) (2018-2024)
- [Velero Joins the CNCF Sandbox](https://velero.io/blog/velero-joins-cncf-sandbox/) (July 30, 2026)
