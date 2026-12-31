# The AI team (role agents)

Eight helpers live in `.claude/agents/`. The owner is the boss: the team stops at every big decision and asks. Posting, deploying and spending money are only ever done by the owner.

| Agent | Job | Writes |
|---|---|---|
| `ceo` | Compare ideas, score, recommend one | `startup/1-decision.md` |
| `product-manager` | Feature list: NOW / LATER / NEVER, sizes, questions for real users | `startup/2-features.md` |
| `designer` | Screens, flow, colours, states; reviews built screens against the UI checklist | `startup/3-screens.md` |
| `developer` | Builds ONE approved feature, runs the project's checks | code |
| `tester` | Runs tests and edge cases, PASS/FAIL with evidence, never fixes | `startup/test-report.md` |
| `marketer` | Truthful launch drafts, 7-day plan, search and sharing text | `startup/4-launch.md` |
| `support` | Reply drafts and the FAQ; never sends | `startup/5-faq.md`, `startup/support-drafts/` |
| `security-reviewer` | Read-only review against the security and payments checklists | report in reply |

## Run the whole team (paste, then answer at each STOP)
```
My ideas: [1. ... 2. ... 3. ...]. I am the boss. Work in this order and stop where I say STOP.
1. Use the ceo subagent to compare my ideas. STOP. I will pick one.
2. Use the product-manager subagent to make the feature list. STOP.
3. Use the designer subagent to plan the screens. STOP.
4. For each NOW feature: use the developer subagent, then the tester subagent.
   If the tester says FAIL, send it back to the developer, at most 3 times, then STOP and ask me.
5. Use the security-reviewer subagent before anything with login, payments or personal data is called done. STOP.
6. Use the marketer subagent to write launch drafts. STOP.
7. Use the support subagent to write a starter FAQ.
Never deploy, post, message anyone or spend money. I will do that myself.
```
Run one agent alone: "Use the marketer subagent to write a launch post for this app."

## How many agents are needed
- Only an idea: `ceo` + `product-manager`.
- Being built: `designer` + `developer` + `tester` (+ `security-reviewer` for login or money).
- Ready to launch: `marketer` + `support`.

## Honest limits
- Each agent uses your Claude allowance. Give one job at a time.
- The agents have not talked to real users. Talk to about 5 yourself before you build much.
- Agents can be wrong. Check payments, login, deploys and every public post yourself.
- Change an agent by editing its `.md` file. A third-party agent file is an instruction written by a stranger: read all of it before installing.
