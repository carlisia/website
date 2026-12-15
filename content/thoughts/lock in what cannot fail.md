---
title: "Software: lock in what can't fail, free the rest"
description: Agents can change software faster, and across more of a system, than we can reliably fix after deployment. That calls for more ownership of the code, not less, and for design at a finer grain. Lock in resilience where failure is not an option, the way airplane software does, and free the rest to evolve with speed and experimentation.
created: 2026-12-15 (PT)
updated: 2026-12-15 (PT)
id: obs-vs5ikKgJ
aliases:
tags: ai, design, strategy
socialDescription: Agents can change software faster, and across more of a system, than we can reliably fix after deployment. That calls for more ownership of the code, not less, and for design at a finer grain. Lock in resilience where failure is not an option, the way airplane software does, and free the rest to evolve with speed and experimentation.
---

I think we are in real need to have a conversation that goes much beyond the black and white AI will save/destroy us/software engineering/all the things.

A skill that I think we'll need to develop is even more familiarity and ownership of the code, not less. We might need to discover new design patterns and build/rebuild/refactor software in a way that separates parts where failure is not an option, from parts where we want to invite creativity and experimentation, at a much more granular level.

For experimental functionality, AI (and creative) skills will be heavily required.

For software design where failure is not an option (different from good failure handling), we are collectively not as trained for, but it is done. Think software that runs on airplanes. This new "need" is not because we all of a sudden realize we don't want to tolerate failures/recovery trade-offs. The need comes from the agents that, in the name of pursuing/exploiting the most effective way to execute operations, can make changes faster and across more of the system than we can reliably solve for post deployment.

One reason airplane software doesn't modernize is so it doesn't give up the decades of real load testing it has gone thru. We might have to start thinking this way.

I have been enjoying following what [****Neil Siegel****](https://www.linkedin.com/in/neilsiegel/) has been sharing lately about that precise type of software development (failure not an option) that he does.

We can work to make all our agents as deterministic as possible, but I think the answer is in locking in software resilience but only where it totally matters, and freeing other parts to evolve with rigorous engineering, yes, but also with the flexibility and speed the moment requires.
