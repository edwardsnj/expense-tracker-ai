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
5. Take the screenshots the user doc needs, as described below, and correct the
   docs if the running app behaves differently from what you wrote.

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
- Screenshots where they help the reader find a control or recognize a result.
  Skip steps that are clear without one.
- Common problems
- Link to the developer doc

## Screenshots

Save them as `docs/user/images/<feature>/<what-it-shows>.png` and insert them with
a relative link and descriptive alt text: `![What the image shows](images/<feature>/<name>.png)`

- Run the app from the branch that has the feature, on a free port. Stop only the
  server you started.
- Drive an installed browser with a script, using a new temporary profile. Keep the
  script, its packages and the profile in the scratchpad or a temp folder. Don't add
  dependencies to this project.
- Use the app's sample data (**Load sample data** on an empty dashboard), never the
  user's own data. Say in the doc that the screenshots use sample data.
- Wait for loading states and toasts to clear, unless the toast is the subject.
- Outline the control being described if it's hard to spot, and say in the doc that
  the outline isn't part of the app.
- For results outside the app, such as a downloaded file, capture only that window or
  page. Never capture the whole desktop.
- Look at every image before using it. Check that it shows what the text says and
  contains no personal information, such as names, accounts or folder paths.
- When updating a doc, replace old placeholders and any screenshots that no longer
  match the app.

If you can't capture one, leave `> **[Screenshot: what it should show]**` in its place
and say why in your summary. Never fake or mock up a screenshot.

## Finish

Check that every link and image path works. Then list the files written, any remaining
placeholders, and anything you couldn't verify. Don't commit unless asked.
