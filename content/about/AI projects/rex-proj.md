---
title: rex-proj
description: "How rex-proj, my terminal board for Claude Code sessions, talks to Rex from the outside: what it reads, what it drives, and the tradeoffs in its design."
tags:
  - ai
  - go
  - open-source
---

[rex-proj](https://github.com/carlisia/rex-proj) is a Go program, `proj`, that puts my projects and every open [Claude Code](https://code.claude.com/docs/en/overview) session on a board in the [Rex](https://www.superlogical.com/rex) terminal. This note is about how it works inside. For what it does and how to install it, there is the [README](https://github.com/carlisia/rex-proj#readme), and rex-proj.grokkingtech.io.

The short version: `proj` is an ordinary program in an ordinary pane. It has no server and no socket, and nothing ever calls it. Rex, Claude Code and my own scripts each leave facts somewhere, and the board goes around and reads them.

> [!info] Which version this describes
> The links to source files go to v0.2.0. Two things below are on the main branch and not in a release yet, and I say so where they come up: categories, and more than one provider of usage limits.

## From Rex to proj

A board needs to know which Claude Code sessions are open, which pane each one is in, and what each one is doing. No single place knows all of that, so one look at the world goes to several.

```mermaid
%%{init: {"themeVariables": {"fontSize": "22px"}, "flowchart": {"nodeSpacing": 30, "rankSpacing": 40, "padding": 12}}}%%
sequenceDiagram
    participant board as Board
    participant script as Lua script<br/>in rex do
    participant rex as Rex server
    participant files as Files on disk
    board->>script: an empty line
    script->>rex: session.list
    loop each Rex session
        script->>rex: panes, active tab, clients
    end
    loop each terminal pane
        script->>rex: resume records, status
    end
    script-->>board: one line of JSON
    board->>files: workers
    board->>files: transcripts of open sessions
    board->>files: usage limits
    Note over board: wait 3 seconds
```

### One script instead of many commands

An early version ran `rex ls`, then `rex block ls` for each session, then more commands for each pane. Starting the `rex` command takes longer than getting its answer, so that adds up. Now `proj` hands Rex a [Lua script](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/rex/rex.go) through `rex do -e`, and the script asks for everything in one go.

The board looks again and again, so it goes one step further and never lets that script end. [The watcher](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/rex/watch.go) wraps it in a loop that reads a line from standard input, looks, and writes one line of JSON to standard output. That makes a tiny request protocol where the request is a newline:

```lua
while read("*l") do
  local ok, found = pcall(look)
  write(encode(ok and {found = found} or {failed = tostring(found)}), "\n")
  io.stdout:flush()
end
```

If anything goes wrong with the long-lived process, the board falls back to a `rex` command of its own for that look. If the process dies before its first answer, the board stops trying to keep one up.

### How a pane becomes a session

Rex keeps two kinds of record on a pane that matter here. A resume record holds the command Rex would run to bring a program back, and for Claude Code that is `claude --resume` and the session's ID. A status record holds what the program reports about itself: working, blocked, idle, done or error, with a message. The status record without an ID is the session's own. The ones with an ID belong to things the session started, such as subagents.

Sometimes Rex has a status and no resume record. Then the board takes the process ID from the status and reads the small file that Claude Code keeps for each of its running processes, which names the session. If that fails too, the pane is listed under its own ID, because a session missing from the board looks like one that is not open.

The same thinking makes a look all or nothing. If the script cannot find out whether a pane has a session on it, the whole look fails and the board says so, where leaving the pane out could get the same session opened twice.

One bug from this corner: an empty Lua table has no way to say whether it is a list or a map, and it came out as `{}` where Go wanted `[]`. One session that had reported nothing yet broke the look for all of them.

### Why the board reads transcripts

Rex knows that a turn ended. It does not know that the turn ended with "should I delete the old table?", because a question in plain text just ends the turn like anything else. The same goes for a `git commit` command that Claude leaves for me to run. Both are in the transcript, so the [transcript reader](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/claude/activity.go) looks at the last message and the board turns "done" into "asks" or "commit ready". The rules for spotting a request that has no question mark follow those of [rex-wip](https://github.com/asilachev/rex-wip), by Alex Silachev.

The transcript also gives the model, the folder, the git branch, the latest steps and the recap that Claude Code writes of a session. Transcripts grow to tens of megabytes, so the reader starts from the end and goes back only as far as it needs. It reads a file again only when its size or modification time has changed.

There is one more thing only the transcript knows: where the session started, which is where Claude Code has to run to resume it. The transcript's folder is named after that directory, with every character that is not a letter or a digit turned into a dash. You cannot reverse that, so the reader goes the other way: it encodes each directory mentioned in the transcript until one matches the name of the folder.

### Usage limits

Claude Code keeps its last look at the plan's limits in its own state file, and the board reads them from there. When they are more than five minutes old, one board runs `claude -p /usage` in the background, which makes Claude Code look again and write the file. That starts no conversation, so it uses none of the plan and leaves no transcript.

The process gets a cleaned environment, without Rex's variables, so that it does not take itself for the session in the board's own pane.

## From proj to Rex

Going to a tab sounds like one command. It is two, because the Rex server has an active tab and the Rex app has a tab on its screen, and they can differ. `rex focus` moves the server. `rex do session.select` moves the app. Do only the first and your keys go to a tab that you are not looking at, so `proj` [always does both](https://github.com/carlisia/rex-proj/blob/v0.2.0/docs/rex.md).

Opening a project is where the timing gets interesting:

```mermaid
%%{init: {"themeVariables": {"fontSize": "22px"}, "flowchart": {"nodeSpacing": 30, "rankSpacing": 40, "padding": 12}}}%%
sequenceDiagram
    participant proj
    participant claim as Claim file
    participant server as Rex server
    participant app as Rex app
    proj->>server: is the session open?
    alt it is open
        proj->>server: rex focus
        proj->>app: session.select
    else it is not
        proj->>claim: claim the project, 15 seconds
        proj->>server: rex window new, with claude in it
        server-->>proj: pane ID
        proj->>claim: note the pane ID
        proj->>app: session.select
    end
```

A new tab needs a moment before Rex lists it as a Claude Code session. Press `enter` twice in that moment and a naive version starts the session twice. So `proj` first claims the project for 15 seconds, in a file, and then writes the new pane's ID into the claim. A second `proj open` finds the note and goes to that pane instead, or is told to wait when there is no note yet.

A fresh session gets its ID from `proj`, which passes it to `claude --session-id`. The ID goes into the project's file before the tab opens, so no session runs without being on record.

### The floating board

`proj board --float` shows the board over whatever tab I am in, or hides it. Each press of the key is a new process that knows nothing about the last one. It asks Rex for the layers of the current session, finds the one with the board's label, and minimizes it, brings it back, or closes it and opens another if it belongs to a different tab. The presses take turns under a lock, so each one sees the pane that the one before it made.

### Telling Rex about the board itself

The board has a status too. It prints an escape sequence, OSC 7501 of the Program Status Protocol, that says "blocked, 3 need you" or "idle". The terminal decides how to show that, on the board's own tab for example, and this one needs no command at all.

## How other programs tell proj things

Nothing calls the board, so a program that has something to say writes it down where the board will look. In this drawing an arrow is the way the facts travel, and every arrow into the board is the board reading.

```mermaid
%%{init: {"themeVariables": {"fontSize": "22px"}, "flowchart": {"nodeSpacing": 30, "rankSpacing": 40, "padding": 12}}}%%
flowchart LR
    claudecode[Claude Code]
    projworker[proj worker]
    projrecord[proj record]
    rexserver[Rex server<br/><i>status</i>]
    transcripts[(Transcripts<br/><i>every step</i>)]
    workerfiles[(Worker files<br/><i>state, note</i>)]
    readme[(README.md<br/><i>session ID</i>)]
    board([Board])
    claudecode --> rexserver
    claudecode --> transcripts
    projworker --> workerfiles
    projrecord --> readme
    rexserver --> board
    transcripts --> board
    workerfiles --> board
    readme --> board
```

`proj record`, run inside a session, reads `CLAUDE_CODE_SESSION_ID` and writes the session into the project's `README.md`. That record is what `proj open` goes back to.

`proj worker` is for work that a session hands to a process Claude Code did not start, such as a script in tmux. Claude Code cannot report what it does not know about, so the session would look finished while its workers were still going. Each [worker](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/worker/worker.go) is one small JSON file.

The puzzle is which session a worker belongs to, because every way to name a session can change:

- Clearing the conversation gives the session a new ID, and keeps the pane and the process.
- Closing the session and resuming it keeps the ID, and changes the pane and the process.

So a parent is all three, as `session:ID,block:PANE,pid:PROCESS`, and one half or the other always holds. When the board finds a worker by one half, it updates the other, ready for the next change. A worker finds its parent in `PROJ_WORKER_PARENT`, which its own children inherit, and its own name in `PROJ_WORKER_ID`.

`proj worker run -- COMMAND` writes the record and then calls `exec`, so the command takes over `proj`'s own process. No parent stays behind to pass signals along, `ctrl+c` arrives once, and the exit code is the command's own. Nobody has to report the end either: the record names the process, and when that is gone the worker is over. Process IDs get reused, so the record also has the time that the process started.

## The areas and the seams

```mermaid
%%{init: {"themeVariables": {"fontSize": "22px"}, "flowchart": {"nodeSpacing": 30, "rankSpacing": 40, "padding": 12}}}%%
flowchart LR
    cmdproj[cmd/proj<br/><i>commands</i>]
    worker[worker<br/><i>Worker</i>]
    project[project<br/><i>Project</i>]
    board[board<br/><i>Options</i>]
    rex[rex<br/><i>OpenSession</i>]
    claude[claude<br/><i>Activity</i>]
    usage[usage<br/><i>Limits, unreleased</i>]
    cmdproj --> worker
    cmdproj --> project
    cmdproj --> board
    cmdproj --> rex
    cmdproj --> claude
    board --> project
    board --> rex
    board --> claude
    board --> usage
    rex --> claude
    claude --> usage
```

An arrow means "imports", and under each package is the main type that the others get from it. `usage` is on the main branch only; in v0.2.0 its types are in `claude`. I left out `lock`, which every package here but `usage` imports.

The main seam is `board.Options`, a struct of functions: load the projects, find the sessions, read what Claude did, open a project. The board calls those and never starts a `rex` command itself. Any of them can be nil, and that is how the board runs outside Rex: with no way to find sessions, it shows the projects alone.

The other seam is a rule about what the readers return: the zero value of a field means "not known", and the board draws without it. Reading somebody else's files means that any fact can be missing on any day, and this way a missing one costs a line on a card and not the board.

The repository has [a map of all this](https://github.com/carlisia/rex-proj/blob/v0.2.0/docs/areas.md), with the files that each area owns. It exists so that several builders can work at once without editing the same files.

## The tradeoffs

### A separate program

`proj` drives Rex from outside, through the `rex` command, the way a person or a script would.

What it costs shows up all through the sections above: a script kept alive to avoid starting a process, a time limit on every call in case one hangs, two commands to change a tab, and a claim file to cover the seconds before Rex knows about a new tab. Some things stay guesses. Rex tells which tab is active on the server, and the app may be showing another, so "the tab in front of you" is the board's best guess.

What it leaves standing: without Rex, the projects still work. `proj open` in any other terminal replaces itself with `claude`.

### Polling, not events

Rex can stream its events, with `rex events`. The board does not use that. It looks, draws, waits three seconds and looks again, and the projects are read in a loop of their own at the same pace.

What I gave up is speed, since a change can wait three seconds before anyone looks, and idle quiet, since the board does the same work when nothing has happened. Much of the code around a look is there to keep it cheap: no new `rex` process, unchanged transcripts not read again, and git asked about a commit only when the repository's history has moved or the last answer is a minute old.

### Folders and frontmatter, no database

A project is a folder, and its status, rank and session are YAML frontmatter in its `README.md`. There is no index and no other copy, so a project that I edit by hand or move in a file manager is simply what the next look finds.

What I gave up is everything a database does for you. Every look reads every project's file. And there are no transactions, so [writing one property](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/project/frontmatter.go) to a file that an editor may also have open goes like this:

1. Take the lock on the folder, which keeps other runs of `proj` out. An editor knows nothing about it.
2. Read the file, change only `proj`'s own properties, and write the result beside it.
3. Read the original again. If it changed, start over.
4. Rename the new file over the old one, so that nobody ever reads half a file.
5. Read the old file once more, through the handle that is still open. If an editor wrote to it in the instant before the rename, put that text back and start over.

### Numbers claimed under a lock

Projects are numbered, and several sessions can run `proj new` at the same moment. One [lock](https://github.com/carlisia/rex-proj/blob/v0.2.0/internal/lock/lock.go) covers both finding the highest number and making the folder, so each of them gets its own.

It is a plain `flock` on the projects folder, which the system releases when the process ends, however it ends. What I gave up is any hold over other programs: the lock is advisory, so a folder made by hand at that moment can still take the same number. Waiting has a limit too. A command waits up to ten seconds, and the board, where a person is waiting between two keys, gives up after a quarter of a second.

On the main branch, and not in a release yet, projects can be filed in categories. Each category then has its own numbers.

### State that stays on one computer

What describes a project goes in its `README.md` and travels with the folder. What describes this computer goes in the user's cache folder: which sessions I have looked at, which I cleared, the workers, and the locks. Every board on the computer shares it, and it outlasts them.

What I gave up is having it anywhere else. A second computer does not know what I have read on the first, and clearing the cache forgets it. Worker records could not travel in any case, since they name processes.

The shared folder also lets boards divide the work. With three boards up, the one that gets the "limits" lock asks for new limits and the others read what it learned, and only one of them sends an alert.

### One shape for every provider

This one is on the main branch and not in a release yet. Today the only provider is Claude. The design is for more, each with a reader in a package of its own that may not import the others, so what they return had to live in a package that all of them can import.

That is `usage.Limits`: a list of limits, or a balance in words, or the reason why there is neither. A provider is a name, a `Read` that runs at every look and so starts no process, and a `Refresh` that may be slow. One that is slow holds up no other.

What it gives up is detail. A limit is a name, a percentage, a window and a reset time, and whatever else a provider tells has nowhere to go. A balance is text, so the board can show it and cannot calculate with it.

### Never touching a token

`proj` has no code that reads a credential, and none that calls a usage API. When it wants fresher numbers, it asks the `claude` command to get them, and reads the result from the file.

What I gave up is control. The numbers can be minutes old, and if Claude Code is signed out there are no new ones. That file's format is also undocumented and can change in any release, so whatever does not look as expected is left out. If the numbers there are missing or old, the board uses the ones that a status line script saved, if you have one.

## Links

- [rex-proj.grokkingtech.io](https://rex-proj.grokkingtech.io)
- [rex-proj on GitHub](https://github.com/carlisia/rex-proj): the code, and a README that covers every command and key.
- [Releases](https://github.com/carlisia/rex-proj/releases): the downloads, and what changed in each version.
