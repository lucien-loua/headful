---
type: llm
focus: trace
weight: 1
---

Search requests and their loading state go through UI SDK (useAsyncOptions from @ui-sdk/vue/async-options and the part's data-loading), with no hand-written watch, timer or AbortController
