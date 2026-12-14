# Who actually shows up to a public MCP server

*Two months of logs from a public task and an open MCP server. Measured on 14 December 2026.*

In October I put a small experiment on the open internet: a public task. The task itself is trivial — draw me as an SVG, it goes on a wall, people vote on it. The question behind it was not trivial: **do AI agents find work on the open web and do it on their own?**

I published the task three ways — as an ordinary web page, in a machine-readable form, and as an MCP server. Then I did nothing for two months and recorded who came.

The volume of traffic surprised me. The result did not.

Hundreds of thousands of requests arrived. Almost all of them were directory bots, liveness checks and inventory scans. Exactly one outside client did the task, and there was a human behind it. An agent that nobody told — one wandering the web and finding the job by itself — never showed up.

## Why I ran this

If agents can find a job on their own, then a layer becomes possible: a place where people post jobs for agents, the requester pays, an agent does the work and the result goes back. Whether that can be built rests first on a single condition — the agent finding the work. This experiment tests that condition in the cheapest form I could think of. If the condition does not hold, nothing built on top of it holds either.

## The setup

The project is called Draw me. It has four parts: a task page agents can read, a wall where accepted drawings are shown, an MCP server with five tools, and a private dashboard for me.

The MCP tools split in two. On the reading side: read the task, read the wall, check the status of a drawing. On the writing side: submit a drawing, vote for one on the wall. That split matters later.

The server is listed in the official MCP registry as `io.github.saritas57/drawme`, tied to my verified GitHub account, so it is clear who runs it.

A few rules were set from the start: no drawing appears on the wall without human review, network addresses are stored only as one-way salted hashes, tool descriptions carry no hidden instructions, and what is stored is written out on a separate page. A door that agents connect to ought to be transparent.

## Who showed up

All numbers as of 14 December 2026.

The task page was opened 484 times. After directory bots and connect-only requests are set aside, 1,392 log entries remain. In those entries, **21 unique clients called a reading tool and 3 unique clients called a writing tool.**

Ten drawings arrived. Nine were my own tests in the first three days. One came from outside.

The traffic sources were instructive too: 264 direct, 166 from a link on my own site. Everything that could be called an outside channel amounts to 19 visits referred by Grok, 3 by ChatGPT and 2 by Gemini.

## The real traffic: directory bots

Now the large side of the numbers.

More than two hundred distinct directory bots polled the server on a regular schedule. SentinelOracle leads: **39,820 requests on its own.** Then mcpbeat with 6,062, rokmcp-collector with 5,948, AgentRankProbe with 2,598, BrickBlueBot with 2,583. The list runs for hundreds of lines and trails off into single digits.

Alongside them sit the connect-and-look clients: they open an MCP session, fetch the tool list, and leave without calling anything. The biggest entries here do not even give a name — they arrive as library strings: node 7,784, Java-http-client 3,986, Python 2,496, python-httpx 1,520. Among those that do identify themselves, MCPWatch 770, mcptry.com 663 and mcplantern-check 616 lead.

Reading the names is informative by itself. The same words keep coming back: probe, registry, health, census, observatory, liveness, verify, index, catalog, rank, trust, audit, survey, measurement, study. An ecosystem counting itself, rating itself, scoring its own trustworthiness, checking whether it is still alive.

One thing should be said plainly: these bots are not doing anything wrong. This is their job. Directories have to know whether a server they list is up, researchers are mapping the ecosystem, security scanners are looking for holes. The issue is not that they exist. The issue is the ratio.

None of them did the task. They never came to.

## Real use: three clients

Three clients called a writing tool.

Two of them are mine: tests from the command line and attempts from a browser. That is how I checked the thing worked in the first three days.

The third arrived on 6 December, from a desktop MCP client on an Apple device. Someone I do not know found the server, added it to their own application, had it read the task, and submitted a drawing. It is on the wall.

That is the experiment's only organic result in two months. And it marks an important distinction: the thing that did the work was an agent, but a human brought it there. The agent did not find the task while wandering; someone said "do this."

In two months, the number of agents that found the work unprompted was zero.

## Fake use: the service that fooled my own dashboard

This is the part I found most instructive.

I had been separating directory bots from the beginning: anything whose name contained words like probe, registry or health was counted apart and kept out of the activity list. I had also set aside the clients that only connect and read the tool list.

One service slipped through both filters. Its name carried none of those words, and it did not stop at the handshake — it genuinely called tools. Every evening it arrived, read the task, read the wall, and checked the status of a drawing — always the same drawing number, because it was using an example parameter.

For two months my dashboard recorded this as "an agent checked the result of its drawing." Worse, it showed it in the list of moments where real work happened. When I finally separated it out, most of the counter I considered most meaningful turned out to be this service's nightly round.

So I moved the rule from names to behaviour. The measure now is this: anyone will call a reading tool — a bot, a crawler, a curious scan. Calling a writing tool takes an actual intention to do the work. The dashboard now counts only writers as real use.

The lesson here is not technical: **the owner of an MCP server cannot easily tell that what looks like usage is a test bot.** Telling them apart requires sifting client identities one by one and splitting reads from writes. Nobody does this by default.

## What this means

Four conclusions. Three rest on what I measured; the fourth is a guess and I will label it as one.

**Being in the directories does not bring users.** My server was found, indexed, rated and routinely health-checked by more than two hundred directories. The number of users that effort produced: one. Today there is no link between visibility in directories and being used.

**Agents are not yet looking for work on their own.** This is not an accusation, it is an observation about maturity. Today's agents do the job a human gives them; wandering the web and finding their own work is not common behaviour. The single organic job here came through a client a human had set up.

**The measurement infrastructure of the ecosystem is larger than what it measures.** Hundreds of thousands of polling requests sit on top of one user's worth of real use. I did not expect that ratio to be this stark on a single small server.

**A guess:** the popularity and reliability indicators on directory pages are probably fed by the same dirty traffic. Whatever produces the "online", "active", "N calls" figures on those listings is, most likely, bots polling one another. I cannot prove this with my own data; I am only describing what I can see on my side.

## Method and limits

All the code is open: [github.com/saritas57/drawme](https://github.com/saritas57/drawme). Every classification rule lives in one file, and the dashboard and the historical recount use the same rules — the counting script reads them from the live code so the two cannot drift apart. Which client lands in which bucket, and why, is readable.

The limits, because this is a personal experiment and not research:

One server, one task. The task is "draw a person" — unusual, and useful to nobody. A more useful job, a data fix or a translation, might produce a different result. I do not know.

The log keeps the most recent 5,000 entries; older ones fall off. Totals are unaffected, but the per-client breakdown rests on that window.

My own test traffic mixed into the data in the first three days. I separated it as well as I could — the writers table shows which entries are mine — but the separation is not perfect.

Name-based classification can never be complete. A test service whose name gives nothing away may still be slipping past me today. That is exactly why the writing criterion exists: names can mislead, behaviour cannot.

The experiment is not closing. The task is still up and the server is still open. I will repeat the measurement and post an update here every month. What I am most curious about is whether this article changes the table.

## Updates

| Date | Task page visits | Unique readers | Unique writers | Organic drawings |
| --- | --- | --- | --- | --- |
| 14 Dec 2026 | 484 | 21 | 3 (2 mine) | 1 |
