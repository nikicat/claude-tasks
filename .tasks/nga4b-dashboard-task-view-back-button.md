---
status: todo
tags: [dashboard]
---
# Dashboard: a back button in the Task view

part of Txxr87

## Goal
The Task view has no button that leads back out of it. Its bar
(`PageBar` in `dashboard/src/web/components/TaskPane.tsx`) holds only the
position and *Copy ref*. Done means the Task view's bar has a button in the top
right corner, where the side pane's *Maximize* button sits, that acts exactly
like the browser's Back (`history.back()`, or the router's equivalent):

- When the Task view was opened by maximizing the side pane, the button is an
  "unmaximize" icon: the maximize icon's arrows turned to point inwards. Its
  label says that it returns to the list, for example *Back to the list*.
- When the Task view shows a task that was opened from another task, such as
  through a ref link in the body or a *Depends on* row, the button is a curved
  "return" arrow, and its label is *Back*. It still does a plain Back.

Done also means ui.md says so ("Task view" and the parts table, if the button
gets a new part), with tests for both icons and the Back action.

## Next
Decide how the bar tells the two cases apart. The router's history state or
the previous location (a listed view with `sel` versus another Task view URL)
should say whether the last step was a maximize. A Task view reached by a
direct link, with nothing to go back to, needs a decision too: hide the
button, or show the unmaximize button and go to the List.
