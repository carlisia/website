---
title: "Learn from our maintainer: build/run/test your Velero code locally and in cluster"
searchTitle: "Build, run and test your Velero code locally and in cluster"
description: "A walkthrough of the Velero developer workflow: building, running and testing Velero code against a local server, then in a cluster."
event: VMware Cloud Native Apps
eventDate: 2020-04-23
kind: talk
cover: /static/speaking/velero-maintainer-2020.jpg
tags:
  - kubernetes
  - velero
  - 2020
---

A show and tell of the developer workflow for [[velero|Velero]]: installing the CLI, installing Velero in a local Kind cluster, running the Velero server locally to build, run and test changes, then bundling the changes in an image and pushing it to a cluster.

![Learn from our maintainer: build/run/test your Velero code locally and in cluster](https://www.youtube.com/watch?v=Aiz9M4aVFdA)

[Watch on YouTube](https://www.youtube.com/watch?v=Aiz9M4aVFdA)

## What to expect

It is long, on purpose. I start from nothing and explain every command and flag as I go, and I show what happens inside the cluster as the code and the configuration change. I use Octant, a dashboard for looking inside a Kubernetes cluster, through most of it.

The fast loop comes first: the server runs on your machine, so you can build, run and test without pushing an image. Then I switch to bundling the change in an image and pushing it to the cluster.
