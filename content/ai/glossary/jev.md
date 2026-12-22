---
title: Jev
description: A System One Model from TypeSafe AI that makes fast, structured decisions inside software. Evaluates typed Choice, Score, and Noul questions against a state and returns answers with calibrated probabilities, instead of generating text.
id: obs-RiQF2gy8
tags:
  - ai
socialDescription: Jev doesn't chat - it decides. State plus typed questions in, calibrated answers out. Model judgment in ordinary code, as smart if-statements.
---
**Jev** is the first public model from TypeSafe AI, released in early access on September 15, 2026. It belongs to a class TypeSafe calls **System One Models**: models built to make fast, structured decisions that software can use directly. Where a [[large language model (llm)|LLM]] generates text that something else must parse and validate, Jev evaluates typed questions against a state and returns typed values, each with a calibrated probability. TypeSafe describes it as a function call with frontier intelligence behind it.

## Key characteristics

- **Typed outputs only** – Answers always match the question types defined in advance; Jev gives up free-text generation entirely
- **No type errors or hallucinated outputs** – Because answers are constrained to the schema, malformed or invented responses aren't possible
- **Calibrated confidence** – Answers come with probabilities, trained so that higher confidence means higher accuracy
- **Parallel evaluation** – Every question in a request is evaluated independently against the same state, in one pass; adding questions barely changes response time
- **Fast** – End-to-end responses in roughly 70–500 ms
- **Cheap** – At launch, $0.042 per million input tokens, with outputs free
- **Structured state as input** – Optimized for program state (text, JSON, arrays of text) rather than sequential chat messages

TypeSafe trains Jev with a method it calls Reinforcement Learning for Calibrated Decisions (RLCD), optimizing for honest probabilities rather than human preference for written responses.

## The primitives

A Jev request contains a **state** (the material to evaluate) and one or more **questions** about it. TypeSafe exposes three question types, which it calls AI primitives. All three can be mixed in a single request:

- **Choice** – Choose one option from a list. Returns the chosen option, a probability per option, and a confidence. ("Which team should handle this support request: account, billing, or technical?")
- **Score** – Rate the state on an ordered rubric. Returns the level, probabilities, and a confidence. ("How severe is this incident, on this 1–5 rubric?")
- **Noul** – Is this statement true? Returns a 0–1 probability. ("The message conveys urgency.")

TypeSafe's guidance is to keep each question atomic: a gut-check judgment a knowledgeable person could make in seconds. A question that weighs several factors should be decomposed into one question per factor, with application code combining the results. That keeps each evaluation reliable and leaves the weighting in code, where it can be changed without rewriting a prompt.

## Understanding the relationships

### Jev vs. [[large language model (llm)|LLM]]

- **LLM** – Generates strings: chat responses, code, structured output, or occasionally something off the rails. Software has to parse and validate what comes back.
- **Jev** – Returns only predefined, typed values with probabilities. Software can branch on the answer directly.

#### What LLMs are better at

- Explaining, summarizing, and writing
- Open-ended reasoning and conversation
- Producing content whose shape isn't known in advance

#### What Jev is better at

- Classifying, routing, scoring, and extracting at high volume
- Choosing between known options inside ordinary code
- Real-time decisions where latency matters
- Decisions that need a reliable confidence signal

### Jev vs. deterministic programming

- **Deterministic code** – Computes answers from rules: arithmetic, lookups, exact matching, threshold checks. Same input, same output, every time, essentially for free.
- **Jev** – Makes judgment calls where no reliable rule can be written: interpreting intent, classifying messy input, scoring against fuzzy criteria.

A common mistake is reaching for Jev on questions ordinary code already answers. If the logic can be expressed as a rule, write the rule: it's faster, free, fully predictable, and testable line by line. Jev returns probabilities, not certainties, so using it for deterministic work trades away exactness for nothing.

#### Questions for deterministic code

- Is this reading's repeat difference above 5%?
- Does this email address match a valid format?
- How many readings does each line have?
- Is this order total over the free-shipping threshold?

#### Questions for Jev

- Which supported action does this request map to?
- Is this support message urgent?
- Which team should handle this ticket?
- Does this reply sound like the customer wants to cancel?

**Key distinction:** Jev replaces brittle hand-written heuristics, not well-defined rules. The test: if you can write the if-statement yourself, you don't need the smart one.

### Jev vs. [[AI agent|AI agent]]

- **AI agent** – Pursues goals autonomously, deciding what to do next across many steps.
- **Jev** – Answers well-scoped questions, one state at a time. The surrounding code decides what each answer is allowed to trigger.

**Key distinction:** Jev is a decision component, not a generator or an autonomous actor. It works best when the application already knows how to act and needs help choosing _which_ action.

## Example

In *Jev, and what becomes possible when we know what to ask*, I explore where Jev could fit in a survey review application: software that geophysical survey reviewers use to browse electrode readings, compare repeated measurements, and apply quality criteria to decay curves.

That application has a command box that only understands filter changes. A reviewer types "what lines are there?"

1. The application sends Jev the request as state, with a Choice question whose options are the supported actions: `list_lines`, `apply_filter`, `open_comparison`, `unsupported`.
2. Jev returns `list_lines` with high confidence.
3. The application retrieves the lines and counts their readings, which it already knows how to do.
4. For an ambiguous request, Jev's confidence drops, and the application can ask the reviewer to clarify instead of guessing.

Jev makes the judgment about intent. The application, like an [[orchestration layer|orchestration layer]], handles everything that follows.

## Non-examples

- **A chatbot** – Generates conversational text; Jev produces no prose.
- **An [[AI agent|AI agent]]** – Plans and acts across steps; Jev answers scoped, predefined questions.
- **An [[AI tool|AI tool]]** – Executes operations; Jev decides, and something else executes.
- **A full [[AI system|AI system]]** – Jev is one component that a system can use, not the system itself.

> [!TIP] Think of Jev as a smart if-statement: it brings model judgment into ordinary code, while the code keeps control of what happens next.

## Sources

- [Introducing System One Models & Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev), TypeSafe AI blog
- [TypeSafe docs: Introduction](https://docs.typesafe.ai/introduction)
