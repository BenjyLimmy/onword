---
name: explainer-video
description: "Makes a short narrated explainer video of one idea, with animated diagrams and voices, from the question to a finished mp4. Use for 'make a video about X', 'explain X as a video', 'a video for this lesson'."
argument-hint: "<the idea to explain> [for <viewer>]"
---

# explainer-video

This skill decides what the film says, checks that it is true, and hands it over. The **onword** skill makes the film: one file with the narration and the picture changes in, one mp4 out. Read its `SKILL.md` before you write; if it is not installed, it is `skills/onword/SKILL.md` in https://github.com/BenjyLimmy/onword.

1. **Viewer and idea.** Write down who watches, what they already know, and the one sentence they can say afterwards. Two ideas are two films. Ask only when the request leaves this open.
2. **Facts.** Take each fact from a source you opened: documentation, code, a measurement, a live read. Keep a list of claim and source; step 4 needs it. List what the film leaves out. Name the real things, with their real names; no metaphor. For order and wording follow "How To Explain" in the **teach** skill. Without that skill: the answer first, then how the thing works anywhere, then the viewer's own case, then what the answer does not cover.
3. **Make it** as onword says: the table of sentences and picture changes first, then the file, then `check`, then `make`. Run `make` in the background. Several films can be made side by side.
4. **Have it checked twice**, each time by a fresh agent. If you cannot start one, do both passes yourself, one after the other, and say so.
   - *The viewer* gets the mp4 and nothing else: frames cut out with `ffmpeg`, and the words from its subtitle track. It lists what a viewer would stumble over and says in one sentence what it understood. Compare that with your sentence from step 1.
   - *The fact checker* gets the film file and your list of sources. It compares every claim of the narration and of the picture with its source. `check` and a viewer do not find wrong facts.

   Mend what both found, and `make` again.
5. **Hand it over.** Give the path of the mp4 and what the film leaves out. Say that nobody has listened to it. Publish or send it only when the user asks for that.

A fault of the tool is mended in the tool, or reported there, so that the next film does not have it.
