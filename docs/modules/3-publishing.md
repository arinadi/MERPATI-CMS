# Module 3: Publishing Engine (Posts & Pages)

## Requirements
Implement the core content creation engine. Provide a WP-like Classic Editor (HTML-based) for writing posts and static pages. Handle autosave, drafts, and strict content sanitization.

## UI Structure
*   **Content Listing (`/admin/posts` and `/admin/pages`):** Data tables showing Title, Author, Status (Draft/Published), Date. Includes bulk actions or individual row actions to Edit/Delete.
*   **Editor UI (`/admin/posts/new` or `[id]`):**
    *   **Main Area:** Large, distraction-free input for the Post Title. Below it, the rich-text Classic Editor (bold, italic, lists, headings, media insert). Includes an "HTML toggle" mode to edit raw HTML.
    *   **Sidebar/Metadata:** 
        *   **Desktop:** Visible secondary grid column (320px).
        *   **Mobile-First:** Tucked into a **Sticky Header Metadata Sheet** (Settings Gear icon). Avoid vertical stacking to keep the editor content prioritized.
    *   **Sticky Actions:** On small screens, the primary "Publish/Save" button must be pinned to a **Sticky Bottom Bar** or the **Sticky Header**, ensuring accessibility regardless of content length.

## Data & API
*   **Posts Schema:** `posts` table (`id`, `title`, `slug` (unique), `content` (text/HTML), `excerpt`, `status`, `type` ('post' | 'page'), `author_id` (fk), `featured_image` (url/string, nullable), `created_at`, `updated_at`).
*   **Related Posts Schema:** `post_relationships` mapping table (`post_id`, `related_post_id`, both fk to `posts.id`).
*   **Data Fetching:** Server actions to fetch paginated posts, fetch single post by ID (including its relations). An API endpoint or server action to search published posts for the "Related Posts" dropdown.
*   **Mutations:** Server actions for `createPost`, `updatePost`, `deletePost`. Implementation of an autosave mechanism (debounced client-side calls to `updatePost`). Updating a post must also sync its related posts relationships.

## Credits (Reporter & Editor)
*   **What:** A post can name one **Reporter** and one **Editor** (both optional). Each is a *person*: either an **account** (an existing user) or a **plain-text name**. They are credits for the byline; they give no extra permissions.
*   **Penulis (writer):** the post author (`posts.authorId`), the creator of the post. It is shown read-only as "Penulis: <name>" in the post editor sidebar. It cannot be changed from the admin UI; the public byline is unchanged.
*   **UI:** Two tags-style pickers (chip + search popover), "Reporter" and "Editor", in the post editor sidebar (posts only, not pages). Selecting a person replaces the current one. Typing a name that is not in the list adds it as a plain-text person and selects it. An account without a name is listed as "(no name)": its email is never shown.
*   **People list (shared, reusable):** One list for both roles. It holds every active user (id `user:<userId>`, name read live from the account) and every plain-text person that anyone added (id `p:<uuid>`). A name added once is offered on every other post. Adding a name that already exists (ignoring case and extra spaces) selects the existing entry instead of creating a duplicate. Empty names are rejected. Any logged-in user may add a name.
*   **Storage (no schema change):** `options` rows with `autoload = false`. A plain-text person is `credit_person:<sha256 of the name lower-cased and with inner spaces collapsed>` = JSON `{"name": "..."}`. The key comes from the name, so two adds of the same name at the same time hit the same primary key and only one row is stored. A post's credits are `post_reporters:<postId>` and `post_editors:<postId>` = JSON array of at most one person id. An empty list deletes the row. Deleting a post (single or bulk) deletes its credit rows. Credits saved by the first version (`post_reporter:<postId>` / `post_editor:<postId>` = user id) are still read as `["user:<id>"]` and are replaced by the new row the next time that role's list is saved.
*   **Mutations:** `createPost` and `updatePost` accept `reporterIds` and `editorIds` (arrays of at most one id; `[]` clears). An array longer than one, or an id that is not an existing user or person, is rejected and nothing is saved. Writes happen in this order: the new list row first, then the legacy row is removed, so a failure in the middle leaves the previous credit readable instead of none (neon-http has no transactions). Omitting the field leaves the credit as it is. `createCreditPerson(name)` adds (or finds) a plain-text person; `getCreditPeople()` lists the people for the selects. Both need a logged-in user.
*   **Reading:** `getPostById` and `getPostBySlug` return `reporterIds` and `editorIds`. The public post query returns `reporters` and `editors` as `{ name }[]`; a person whose account or name no longer exists, or an account without a name, is left out. Emails are never shown: not in the public byline, not in the admin picker, and not as a fallback name.
*   **Public output:** Each theme's single post shows "Reporter: A, B" and "Editor: C" in the byline when set. JSON-LD `author` is the reporters (else the post author) and `editor` is added when there are editors.

## Publish Date
*   **What:** A post's publish date is `created_at`. It drives the public date, list ordering, RSS and JSON-LD `datePublished`.
*   **UI:** A "Publish date" date-and-time input in the Publish box (posts only, not pages), shown in the browser's time. It is saved only when the editor changes it, and once per change, so autosave never moves the date. Emptying the field and leaving it shows the current date again. Left empty on a new post, the post gets the current time. A future date does not schedule the post.
*   **Mutations:** `createPost` and `updatePost` accept `createdAt`; an invalid date, or one before 1970 (a half-typed year), is rejected and nothing is saved. Saving a date also refreshes the public post cache.
*   **Time zone:** every date rendered by `lib/utils/date.ts` is shown in Asia/Jakarta (WIB), whatever the server's time zone.

## Technical Implementation
*   **Editor Choice:** TipTap (or similar headless editor) initialized with StarterKit. Custom extensions for image insertion (tied to our future Media Library) and standard formatting.
*   **Sanitization (CRITICAL):** Use `isomorphic-dompurify` on the server action *before* inserting or updating `content` in the database to prevent XSS. Strip out `<script>` and potentially dangerous attributes.
*   **Routing:** Client-side router updates when navigating from `/new` to `/[id]` seamlessly after initial autosave.
