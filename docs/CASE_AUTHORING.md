# Case authoring

Open **Administration → Cases** to create a draft or edit a published file. Choose a unique case number and slug, write a synopsis and opening story, and set the artwork, difficulty, age rating, access type and rewards. The adventure settings below the case editor configure the stage prices, estimated duration, location, portraits and hotspots.

Use the case editor’s visual fields or edit the structured JSON in each section. Existing files under [cases.ts](../src/content/cases.ts) are working references.

| Section | Authoring guidance |
| --- | --- |
| Chapters and scenes | Add source chapters in progression order. Each chapter needs a title, scene, one puzzle ID and reachable exhibit IDs. The adventure uses these records to create seven customer-facing stages. The introduction and reveal are free. |
| Evidence | Write eight or more meaningful exhibits with stable IDs, media type and readable text. A dependency refers to an earlier available exhibit. Add an uploaded `imageAsset` ID optionally. Supply essential visual or audio information in text. |
| Witnesses | Give each person an initial account and follow-up choices. A follow-up can depend on a discovered exhibit. Use a plausible relationship and keep statements consistent with the resolution. |
| Puzzles | Create one or more unique puzzles per case stage. This release supports choice, text and ordered responses, with optional clues, recreated tones and accessible reorder controls. The answer must follow from inspected exhibits. |
| Timeline | Enter events in chronological order. Sequencing puzzles shuffle the starting order. |
| Deduction | Specify the suspect, decisive exhibits, possible explanations, correct explanation index and complete reveal. The visual adventure asks players to select the suspect and decisive exhibits. |

**Validate** checks structure, stable IDs, reachability, answer choices and final deduction references. **Play draft** opens the current saved draft in an administrator-only practice session. **Publish version** stores an immutable definition. Existing investigations continue using their original version. **Unpublish** removes a case from the public archive. Users with a purchased entitlement can still open the content.

For custom location art and portraits, upload images as cover assets. Set a location asset ID and use a map keyed by witness ID such as `{"witness-1":"asset-id.webp"}`. Hotspots use `[{"exhibit":"exhibit-1","x":28,"y":60}]`, with percentages measured from the illustrated scene’s top-left corner. Evidence artwork still uses the protected exhibit upload in the case editor.

Before publishing, run a spoiler-free playthrough. Verify each puzzle has a logical solution, each required exhibit is available, the case is playable at 360 pixels, the final deduction has enough evidence, and the answer is never sent to a browser before it is earned. The bulk verifier exercises authored solutions and dependencies. An editorial playthrough can catch ambiguity and unintended shortcuts.
