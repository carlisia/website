---
title: "Plan to Fail: A Good Captain Doesn't Sail Without Life Rafts"
description: "Why Kubernetes needs a disaster recovery plan, what to back up and the tools to do it: my KubeCon Shanghai 2019 talk with Steven Wong."
event: KubeCon Shanghai
eventDate: 2019-06-24
kind: talk
dates: "Jun 24-26, 2019"
cover: /static/speaking/kubecon-shanghai-2019.jpg
tags:
  - conference
  - kubernetes
  - 2019
---

Recording of my talk at KubeCon Shanghai on planning for disaster recovery in Kubernetes with [[velero|Velero]]. Speakers:

- Carlisia Campos ([carlisia](https://github.com/carlisia))
- Steven Wong ([cantbewong](https://github.com/cantbewong))

![Plan to Fail: A Good Captain Doesn't Sail Without Life Rafts](https://www.youtube.com/watch?v=kRKIJztOosQ)

[Watch on YouTube](https://www.youtube.com/watch?v=kRKIJztOosQ)

## What the talk covers

Disaster recovery plans used to be something only large enterprises could afford. Cloud native tools changed that, so any company can have one.

- **The plan itself:** a process, people trained to carry it out, recovery tests, and runbooks you can still read when everything is offline.
- **What to back up:** etcd holds the Kubernetes objects, but persistent volumes, certificates, credentials, network and cloud account configuration live outside it.
- **Why redundancy is not enough:** a bad update or a human error is copied to every replica.
- **The tools:** a comparison of open source backup options, and a demo of backup and restore.

[Slides on Speaker Deck](https://speakerdeck.com/carlisia/plan-to-fail-a-good-captain-doesnt-sail-without-life-rafts)
