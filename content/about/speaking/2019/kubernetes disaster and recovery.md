---
title: "Kubernetes Disaster and Recovery"
description: "Kubernetes disaster recovery on The Podlets, episode 8: recovery time and recovery point objectives, high availability, and backups."
event: The Podlets
eventDate: 2019-12-16
kind: podcast
cover: /static/speaking/podlets-008.jpg
tags:
  - podcast
  - kubernetes
  - velero
  - 2019
---

Episode 8 of [[the podlets podcast|The Podlets]], with:

- Carlisia Campos ([carlisia](https://github.com/carlisia))
- Bryan Liles ([bryanl](https://github.com/bryanl))
- Josh Rosso ([joshrosso](https://github.com/joshrosso))
- Olive Power ([opowbow](https://github.com/opowbow))

We talk about what a disaster is and what recovery is, recovery time and recovery point objectives, what high availability does and does not give you, and disaster recovery for Kubernetes, including [[velero|Velero]].

![Kubernetes Disaster and Recovery](https://www.youtube.com/watch?v=gQatd9f_-Kg)

[Episode page](https://thepodlets.io/episodes/008-disaster-and-recovery/)

## What we talked about

- **What counts as a disaster,** and what recovery means for your application. You have to define both before you can plan for them.
- **High availability.** It can make a disaster less likely. It does not replace a recovery plan.
- **A delayed replica.** Keep one copy of the database about ten minutes behind, so that when someone drops a table you have time to notice.
- **Simple is a strategy.** Standing up a new cluster and redeploying everything on it may not be elegant, but it is a recovery plan you can explain and test.
- **Run fire drills.** Write down the terrible things that could happen, and practice recovering from them.

> [!quote] If you haven't done that restore, you don't have a backup.
