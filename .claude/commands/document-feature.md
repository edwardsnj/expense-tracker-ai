---
description: Write developer and user docs for a feature
argument-hint: <feature-name>
---

# Document a feature

Feature to document: $ARGUMENTS

If no feature is named above, ask which one and stop.

## Process

1. Find the code for the feature. If it isn't on the current branch, look for
   a matching `feature-*` branch, say which one you found, and ask before switching.
2. Read the relevant code, plus CLAUDE.md and Requirements.md.
3. Write the two files below, using a short kebab-case name for <feature>.
   If a file already exists, update it instead of replacing it.
4. Check every file path, function name, UI label and step against the code.
   Don't describe behavior you can't find there. Note anything simulated or incomplete.

## Developer doc: docs/dev/<feature>.md

- Overview and data flow
- Key files, components, hooks and functions, with signatures where useful
- Data shapes and storage
- Design decisions, edge cases and limitations
- Link to the user doc

## User doc: docs/user/<feature>.md

Plain language, no code.

- What the feature does and where to find it
- Numbered steps for each task, using the exact button labels
- Screenshot placeholders: `> **[Screenshot: what it should show]**`
- Common problems
- Link to the developer doc

Finish by listing the files written and anything you couldn't verify.
