---
title: Managing Kubernetes with an MCP server
description: How to manage a Kubernetes cluster through an MCP server. Which open source servers exist, how to connect one to an AI client, and how to start read-only before granting write access.
aliases:
  - Kubernetes MCP server
tags:
  - mcp
  - kubernetes
socialDescription: Managing Kubernetes through an MCP server - the open source servers to choose from, how to connect an AI client, and why to start read-only.
---

You manage Kubernetes with an [[MCP server]] by connecting an AI client, such as Claude Code, VS Code or Cursor, to a server that turns requests into Kubernetes API calls or `kubectl` commands against your cluster. Start with read-only access through a dedicated service account, and widen it only after you have seen which tools the server exposes.

## tl;dr

- **Pick a server**: two open source options are [containers/kubernetes-mcp-server](https://github.com/containers/kubernetes-mcp-server) and [Flux159/mcp-server-kubernetes](https://github.com/Flux159/mcp-server-kubernetes).
- **Connect it to your AI client**: both run locally with `npx` and use your current kubeconfig.
- **Start read-only**: both have a mode that removes write operations.
- **Limit what the server can reach**: the server can do whatever its Kubernetes credentials allow, so scope those credentials first.
- **Ask questions before making changes**: list, describe and read logs before you scale, roll out or delete.

## Pick a server

| | containers/kubernetes-mcp-server | Flux159/mcp-server-kubernetes |
| --- | --- | --- |
| How it talks to the cluster | Kubernetes API, directly | `kubectl`, which must be installed |
| Covers | Any Kubernetes or OpenShift resource, pods, Helm through a toolset | `kubectl` operations, Helm if installed |
| Safer modes | `read_only = true` in its TOML configuration | `ALLOW_ONLY_NON_DESTRUCTIVE_TOOLS=true`, `ALLOW_ONLY_READONLY_TOOLS=true` |
| Limit the tools | `toolsets` configuration option | The modes above |
| Secrets | Can deny a resource kind, such as `Secret` | Masks secrets in `kubectl get secrets` output, not in logs |

## Connect it to an AI client

For Claude Desktop, add the server to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "kubernetes": {
      "command": "npx",
      "args": ["-y", "kubernetes-mcp-server@latest"]
    }
  }
}
```

For Claude Code, with the Flux159 server:

```bash
claude mcp add kubernetes -- npx mcp-server-kubernetes
```

Each project's README has the equivalent for VS Code, Cursor and other clients. Either server connects to your current `kubectl` context, so check which cluster that is before you start.

## Start read-only

With containers/kubernetes-mcp-server, settings live in a TOML file passed with `--config`:

```toml
read_only = true
toolsets = ["core", "config"]

[[denied_resources]]
group = ""
version = "v1"
kind = "Secret"
```

With Flux159/mcp-server-kubernetes, set an environment variable:

```bash
ALLOW_ONLY_READONLY_TOOLS=true npx mcp-server-kubernetes
```

A read-only mode in the server is a second line of defense. The first is the credentials: point the server at a dedicated ServiceAccount with read-only or namespace-scoped permissions, so that the cluster itself refuses what the agent should not do. This is [[mcp consent|consent]] in practice: the agent gets a specific, bounded delegation, not your own cluster-admin rights.

Enabling only the toolsets you need has a second benefit: fewer tool definitions in the context window, and a clearer choice for the LLM.

## What to ask first

- Which pods are not running, and in which namespaces?
- What do the events say about this failing pod?
- What changed in this deployment's last rollout?

Move on to scaling, rollouts and Helm upgrades once the read-only answers have been right.
