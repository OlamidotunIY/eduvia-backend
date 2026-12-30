# Eduvia Web ↔ Mobile Parity Contract & God-File Debt Register

> **Purpose:** Single source of truth ensuring `eduvia-mobile` matches `eduvia-web` in layout, data flow, and behaviour, and tracking oversized files that must be decomposed when touched.
>
> **Rule:** Eduvia Web is the canonical reference for product behaviour and UI structure. A feature is NOT complete until every row below is verified on both Web and Mobile.

---

## 1. Parity Contract

| Feature / Area | Web Component (Canonical) | Mobile Widget | Required Matching Behaviours |
| --- | --- | --- | --- |
| **Data Table** | `src/shared/composites/data-table/` | `lib/core/common/widgets/eduvia_data_table/` | Full available width on phone/tablet, crisp visible borders (no redundant outer card wrapper), search/filter/reload/column-visibility toolbar, pagination footer (rows-per-page, first/prev/next/last, "Page X of Y"). |
| **View Toggle** | `src/shared/composites/data-view/` | `lib/core/common/widgets/eduvia_data_view_toggle.dart` | Switches cleanly between Table view and rectangular Card grid view. |
| **Classroom Card** | `src/features/classroom/presentation/components/classrooms-table/classroom-card.tsx` | `lib/features/classrooms/presentation/widgets/classroom_card.dart` | Rectangular card (not row list item): title + status pill + overflow `⋮`, subject · duration, teacher avatar + badge, schedule + cadence + tz, stacked learners + capacity pill. |
| **Classrooms List** | `src/features/classroom/presentation/pages/classrooms.page.tsx` | `lib/features/classrooms/presentation/pages/classrooms_page.dart` | `EduviaDataTable` + rectangular `ClassroomCard` grid, full width, pagination, student counts. |
| **Classroom Detail** | `src/features/classroom/presentation/pages/classroom-detail.page.tsx` | `lib/features/classrooms/presentation/pages/classroom_detail_page.dart` | Standard header kept + back link; title + `Edit classroom` / `⋮` justified `space-between`; Overview = Upcoming lessons, Classroom info, Recent lessons (centered min-height empty state) beside Learners panel; **NO Lesson schedule card on Overview**; Lessons tab = paginated DataTable; Learners tab = paginated DataTable + **Invite parent** + **Enroll learners**; Settings tab = General / Schedule / Enrollment / Lifecycle. |
| **Lesson Detail** | `src/features/lesson/presentation/pages/lesson-detail.page.tsx` | `lib/features/lessons/presentation/pages/lesson_detail_page.dart` | Justified `space-between` header; real teacher name + avatar + cover teacher + enrolled learners in **People**; Timeline shows real `scheduledAt` / `startedAt` / `completedAt` / `reportedAt` only; `Live` badge strictly inside active lesson window with teacher joined. |
| **Dashboard Spotlight** | `src/features/dashboard/` | `lib/features/home/presentation/widgets/home_spotlight_lesson_card.dart` | Shows `Live` **only** when `status == LIVE` AND current time is within `[scheduledAt, end)`. Never marks future scheduled sessions as live. |
| **Persistent Call** | `src/shared/composites/active-session-dock/` | `lib/core/common/cubits/active_lesson_session/` + `floating_lesson_session_bar.dart` | Navigating back or switching tabs keeps LiveKit audio active and displays minimized floating bar (mic toggle, timer, Return to board, Hang up). Only **Hang up** leaves the room. |
| **Drawers & Sheets** | `src/shared/ui/sheet.tsx`, `dialog.tsx` | `lib/core/common/widgets/eduvia_drawer.dart`, `eduvia_draggable_sheet.dart`, `eduvia_popover_card.dart` | Phone drawers = full-screen + explicit Close button; Tablet drawers = wider (`min(620, 55% width)`); all bottom sheets draggable & scrollable; popovers match Web corner radius & blur. |
| **Lesson Board** | `src/features/board/` + `@eduvia/board-engine` | `lib/features/lessons/` + `eduvia_board_engine` | Identical Lucide tool icons (select, lasso, hand, pen, eraser, text, undo/redo, delete); infinite pan H/V; `+` menu above dock (Question Bank, Image, PDF, Code, Graph); overlay Lesson Guide drawer; Blackboard contrast inversion; non-overlapping handwriting strokes; single `Write Solution` on lasso selection; Teacher `StudentBoardsGrid` & Student vertically paged classwork boards. |
| **Question Bank** | `src/features/board/presentation/components/classwork/teacher-classwork-view.tsx` | `lib/features/lessons/presentation/widgets/question_bank_sheet.dart` | Server-paginated (never hardcoded `30`), search, scoped to active lesson curriculum strands. |
| **Messaging** | `src/features/messages/` | `lib/features/messages/` | Role-scoped `GET /conversations/contacts`; grouped New Chat (`All` / `Direct` / `Group`); TipTap-compatible sanitized HTML rich-text composer (`flutter_quill` on Mobile); `<p>` stripped from previews; admin-only Custom Offer cards inside chat. |
| **My Children & Parent Context** | `src/features/parent-workspace/` | `lib/features/profile/presentation/pages/parent_children_page.dart` | Context-aware active org via `ParentOrganizationLink`; Table + Card view toggle; enrollment status per org/classroom; plan-based self-enrollment (or Custom Offer when org has no plans); country inherited from parent. |
| **Mastery Graph** | `src/features/student-progress/presentation/components/student-mastery-tree.tsx` | `lib/features/progress/presentation/pages/student_mastery_page.dart` + `mastery_path_graph.dart` + `mastery_node_detail_sheet.dart` | Duolingo-style winding unit/strand path graph (not flat table/card grid); search & status filters (`All`/`Mastered`/`In Progress`/`Not Started`); enriched `GET /students/:id/mastery-graph` metadata; tap node → detail sheet & teacher override (`0.0–1.0` backend contract); role-aware `ProgressHubPage` (`/progress`). |

---

## 2. God-File Debt Register (Split When Touched)

| Repo | File | Approx Lines | Planned Decomposition |
| --- | --- | --- | --- |
| `eduvia-web` | `src/features/classroom/presentation/pages/classroom-detail.page.tsx` | 2262 | `presentation/components/classroom-detail/{header,overview/*,lessons-tab,learners-tab,settings-tab/*}` |
| `eduvia-web` | `src/features/board/presentation/pages/lesson-board.page.tsx` | 1249 | `presentation/components/{stage,toolbar,bottom-bar,drawers,classwork}` + hooks |
| `eduvia-web` | `src/features/board/presentation/components/canvas/board-canvas-stage.tsx` | 1195 | Separate pointer, rendering, overlay, selection coordinators |
| `eduvia-web` | `src/features/board/presentation/components/board-bottom-action-bar.tsx` | 652 | Split insert popover, surface popover, settings popover, call controls |
| `eduvia-web` | `src/features/parent-invitations/presentation/pages/parent-invite-accept.page.tsx` | 1124 | Split into step components + hooks |
| `eduvia-web` | `src/features/parent-invitations/presentation/components/invite-parent-dialog.tsx` | 946 | Split steps 1, 2, 3 into focused files |
| `eduvia-mobile` | `lib/features/lessons/presentation/widgets/board_page/board_bottom_overlay.dart` | 932 | Split into `board_mode_switcher_pill.dart`, `board_action_dock.dart`, `board_insert_popover.dart`, `board_settings_sheet.dart` |
| `eduvia-mobile` | `lib/features/lessons/presentation/pages/lesson_board_page.dart` | 802 | Extract session/controller helpers + teacher `StudentBoardsGrid` |
| `eduvia-mobile` | `lib/features/lessons/presentation/widgets/lesson_detail/lesson_detail_cards.dart` | 691 | Split into `lesson_hero_overview_card.dart`, `lesson_content_summary_card.dart`, `lesson_metadata_timeline_card.dart` |
| `eduvia-mobile` | `lib/features/classrooms/presentation/widgets/classrooms_loaded_body.dart` | 670 | Reuse `EduviaDataTable` + `ClassroomCard` |
| `eduvia-mobile` | `lib/features/classrooms/presentation/pages/classroom_detail_page.dart` | 630 | Extract `classroom_detail_summary_header.dart` + tab bar |
| `eduvia-mobile` | `lib/features/lessons/presentation/widgets/board_canvas/board_canvas_controller.dart` | 514 | Delegate computation to `eduvia_board_engine` |
| `eduvia-backend` | `src/modules/billing/presentation/services/parent-invitations.service.ts` | 2105 | Decompose into query/command handlers; replace direct `EnrollStudentCommand` with domain event |
| `eduvia-backend` | `src/modules/board/presentation/services/board.service.ts` | 799 | Keep thin service; move logic to command/query handlers & adapters |
