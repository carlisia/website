---
title: "When distributed systems Go wrong"
description: "Go Time, episode 156: a guest spot on monitoring and debugging distributed systems, and the tools and practices that make them more observable."
event: Go Time
eventDate: 2020-11-19
kind: podcast
cover: /static/speaking/go-time-156.jpg
tags:
  - podcast
  - go
  - kubernetes
  - 2020
---

I came back to [[go time podcast|Go Time]] as a guest, to talk about monitoring and debugging distributed systems, and the tools and practices that make them more observable. On the episode:

- Johnny Boursiquot ([jboursiquot](https://github.com/jboursiquot)), host
- Kelsey Hightower ([kelseyhightower](https://github.com/kelseyhightower))
- Carlisia Campos ([carlisia](https://github.com/carlisia))
- Stevenson Jean-Pierre ([Sjeanpierre](https://github.com/Sjeanpierre))

<audio class="speaking-audio" controls preload="none" src="https://cdn.changelog.com/uploads/gotime/156/go-time-156.mp3" title="When distributed systems Go wrong"></audio>

Listen: [When distributed systems Go wrong](https://changelog.com/gotime/156) (episode 156).

## What I brought to it

- **Start from the architecture.** Before you decide who monitors what, look at the structure, the requirements, and how many layers the system has.
- **Be able to drill down, but don't live there.** It is easy to end up looking at ten graphs of the same thing when only one of them gives you something to act on.
- **Dashboards are throwaways.** Make them, discard them, make new ones. What you need to see today is not what you need to see next month.
- **My unpopular opinion:** if you are consuming a system, read the error messages. You would be surprised how often we don't, and I include myself.
