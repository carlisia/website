# Standards

The rules for writing, editing and reviewing pages and code in this repo. The pre-commit and pre-push hooks and the `Site checks` workflow already enforce types, formatting, tests, frontmatter keys, dates and lengths, and the titles, headings, links and social images of the built site, so what follows is the calls a script cannot make.

## Writing

- **Name.** Page text names the author as Carlisia Campos. When a source credits another surname, write Campos. An original graphic that shows another surname is used as it is.
- **Other people.** Spell a person's name the way they do, accents included, and link the handle they use. If no handle is given, find their GitHub handle. Open the link and confirm the profile is theirs: a similar handle can belong to someone else. When multiple people are mentioned for the same effort, list them in bullets.
- **Links to this site's own pages are bare.** The link stands alone, with no description beside it. The "Mentioned by" list on each page already shows what links to it, so a note carries no hand-written list of related notes.
- **Cross-links are proposed, then added.** Suggest a new link between notes and let the author decide.
- **Titles are in sentence case.** A talk, an episode or any other named work keeps the capitalization it was given.
- **An appearance is named for the talk or the episode, never the show or the conference.** The same show can come again. This covers its title, its file name, which becomes its address, and the text of links to it; the event goes in `event`. When the name is over 60 characters, `searchTitle` and the file name use a shorter form of it.
- **A description stands alone.** `description` and `socialDescription` each read as a complete summary to someone who has not seen the page: one or two sentences, in the author's voice.

## Images

- **One appearance, its own cover.** A card for a single talk, episode or interview uses that appearance's own image, such as its video thumbnail. The show's logo is for a card about the whole show, or when no image of the appearance exists.
- **Social images are wide.** A `socialImage` is about 1200 by 630. A square drawing gets a wide copy for the card, and the page keeps the original.
- **Text inside an image is proofread.** Read every label in a drawing before it ships; a typo there cannot be fixed in the page.

## Publishing

- **A new file under `content/` is a page going live.** For each one in a diff, confirm it is meant to be published now: its frontmatter is complete and it is not a test page or an unfinished draft. Drafts belong in `content/_drafts/`.
- **A post's `created` date is permanent.** It is the day the draft was started.
- **The date of a talk or an episode is the day it took place,** and is permanent. `eventDate` is that day, not the day its recording was published; for a conference of several days it is the day of the talk. A show uses the day of its first episode.
- **A changed page is looked at.** Run the preview (see [README.md](./README.md#preview)), open the page, and check what the change touched: a callout, a card, an image, the date line.

## Code

- **Site code goes in `quartz/custom/`.** Every other file under `quartz/`, and the workflows that came with it, belong to upstream Quartz and are replaced when it is synced: a change there needs a reason that `quartz/custom/` cannot serve.
- **A rule a script can check becomes a check.** Add it to `quartz/custom/frontmatterCheck.ts` or the pre-commit hook, with a test, and leave this file to judgement calls.
