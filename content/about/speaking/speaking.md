---
title: Speaking engagements
description: Conference talks and speaking engagements covering Go concurrency, Kubernetes disaster recovery, and open source career development. Includes talks at GopherCon, KubeCon, and other industry conferences, and podcasts including Go Time and The Podlets.
comments: false
aliases:
  - about/speaking/engagements
socialDescription: Technical conference talks on Go concurrency (GopherCon), Kubernetes (KubeCon), and open source leadership. Speaking at industry conferences including GopherCon NYC, ACM-W, and Women Transforming Technology, and on podcasts including Go Time and The Podlets.
---

## Podcasts I co-hosted

```base
filters:
  and:
    - file.inFolder("about/speaking/shows")
views:
  - type: cards
    name: Shows
    sort:
      - property: dates
        direction: DESC
    order:
      - title
      - event
      - episodes
      - dates
      - kind
    image: cover
    imageAspectRatio: 0.5625
    imageFit: contain
    cardSize: 260
```

## Talks, panels and guest spots

```base
filters:
  and:
    - file.inFolder("about/speaking")
    - file.hasProperty("event")
    - "!file.inFolder(\"about/speaking/shows\")"
formulas:
  year: file.folder.slice(-4)
  when: if(dates, dates, if(eventDate, date(eventDate).format("MMM D, YYYY"), ""))
properties:
  formula.year:
    displayName: Year
views:
  - type: cards
    name: Engagements
    groupBy:
      property: formula.year
      direction: DESC
    sort:
      - property: formula.year
        direction: DESC
      - property: eventDate
        direction: DESC
    order:
      - title
      - event
      - formula.when
      - kind
    image: cover
    imageAspectRatio: 0.5625
    imageFit: contain
    cardSize: 260
```
