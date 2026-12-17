---
tags: [skill-creator]
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Add an actions menu to each row of MembersTable: Change role, Copy email and Remove. Removing someone needs a confirmation, it can't be undone. We're on Vue and @ui-sdk/vue is already installed (run npm install first if node_modules is missing). Make it feel polished.

Input files: package.json, src/tokens.css, src/MembersTable.vue
