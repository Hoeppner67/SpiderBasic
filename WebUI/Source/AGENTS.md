# WebUI source comments

## Product Identity

### Independent Product Identity

- WebUI is an independently developed extension module for SpiderBasic.
- WebUI is not an official component of SpiderBasic.
- Do not describe WebUI as being distributed with SpiderBasic.
- Clearly distinguish native SpiderBasic MobileUI functionality from the WebUI module.
- Do not imply official affiliation, endorsement or support by the SpiderBasic developers.
- Maintain consistent product descriptions across source comments, documentation, README files and release materials.

### Licensing and Distribution

- The copyright holder of WebUI is Thorsten Hoeppner.
- The authoritative version of the WebUI Free Use License is the English version.
- The German license version is provided as a translation.
- The public contact address is Thorsten.Hoeppner@mailbox.org.
- WebUI is intended for publication on GitHub and the author's own website.
- Both distribution channels must use consistent release files and license terms.
- Do not claim copyright ownership or redistribution rights without sufficient evidence.
- Do not publish resources with unresolved redistribution rights.
- WebUI uses the WebUI Free Use License (WFUL), Version 1.0, subject to final approval by the copyright holder.
- WebUI permits private and commercial use in independent applications.
- WebUI permits modifications and free redistribution under the applicable license conditions.
- Standalone commercial redistribution of WebUI by third parties requires explicit permission from the copyright holder.
- Commercial distribution of independent applications using WebUI remains permitted.
- Paid development, consulting, training and support services remain permitted.
- Do not impose source disclosure requirements on independent applications.
- Preserve required copyright and license notices.
- Do not describe WebUI as OSI-approved open-source software.
- Describe WebUI as an independently developed, free-to-use, source-available extension module for SpiderBasic.
- Respect third-party copyrights and license conditions.
- Do not invent third-party license information.
- Identify unresolved redistribution rights before publication.
- Keep licensing information consistent across source files, documentation and release materials.
- Maintain the public release allowlist.
- Do not include internal development files in public release packages.
- Do not modify license terms without explicit approval from the copyright holder.
- Do not publish a release without explicit approval from the copyright holder.

### Demo Icon Resources

- Use official Tabler Icons for the standalone demo where suitable.
- Use individually stored local SVG files.
- Prefer a consistent outline icon style.
- Verify the license of the selected upstream version.
- Preserve the original copyright and license notices.
- Document the upstream version, icon names and local filenames.
- Document necessary SVG modifications.
- Do not introduce external icon runtime dependencies.
- Do not include unused icon collections.
- Do not use AI-generated replacement icons with unresolved redistribution rights.
- Keep third-party icon licenses separate from the WebUI Free Use License.

### License Approval and Release Authorization

- The copyright holder has decided not to require external legal review of the WebUI Free Use License.
- External legal review is not a release prerequisite.
- Do not treat the absence of external legal review as a release blocker.
- Do not claim that the license has been legally reviewed or validated.
- Do not modify substantive license terms without explicit approval from the copyright holder.
- Respect mandatory applicable law.
- Unresolved third-party redistribution rights remain a release blocker for affected resources.
- Final license and publication approval remains with the copyright holder.
- Do not publish files without explicit authorization.

### Public Release Management

- Keep the complete development project separate from the public release.
- Build public release packages exclusively from the maintained release allowlist.
- Do not publish the Source/ directory or internal development history.
- Preserve all required copyright and third-party license notices.
- Keep release versions consistent across the module, documentation and distribution channels.
- Use identical release packages for GitHub and the author's website.
- Document concrete unresolved redistribution rights.
- Do not introduce unsupported or generic release blockers.
- External legal review of the WFUL is not a release prerequisite.
- Do not claim that the license has been legally validated.
- Generate a SHA-256 checksum for the final release archive.
- Do not publish releases without explicit authorization from the copyright holder.
- Keep release validation proportional to the needs of a private software project.

## Public API Design

- Keep the public API small and consistent.
- Expose only procedures required by application developers.
- Keep implementation helpers and internal state management private.
- Prefer shared getters and setters over gadget-specific procedures.
- Prefer shared item management procedures.
- Reuse existing constants whenever their semantics match.
- Avoid gadget-specific constants for common properties.
- Avoid public macros that require public implementation helpers.
- Expose diagnostic and test interfaces only in test builds.
- Avoid redundant convenience procedures.
- Do not merge constants with different meanings solely because their numeric values match.
- Preserve native SpiderBasic constant values.
- Keep the public command and constant references synchronized with the actual API.

## Icon Management

- Keep icon registration independent of individual UI components.
- Register application-specific icons in the application, not in the WebUI module.
- Reference registered icons by numeric IDs.
- Use a single shared icon registry.
- Do not hardcode application-specific icon names or resource paths.
- Do not delete registered icons when removing individual components.
- Reuse the shared icon registry for future components.

## Shared State Management

Use the existing SetState() and GetState() procedures for component-specific
primary states whenever their semantics are appropriate.

For Image components, the primary state represents the assigned image resource.

For standalone Icon components, the primary state represents the assigned icon
resource, regardless of its resource type.

SetIcon() and GetIcon() are reserved for components where an icon is an
additional property rather than the primary component state.

Avoid redundant public procedures and reuse the existing internal resource
management.

Calendar and date picker selection must share the same internal selection
management, independently of event storage and visual presentation.

### Universal Item Management

- Use shared public procedures for equivalent item operations.
- Support CountItems() for every suitable component.
- Avoid component-specific management procedures when the shared interface is sufficient.

### Functional Attribute Management

- Use SetAttributeDouble() and GetAttributeDouble() for decimal gadget attributes.
- Reject NaN and Infinity in double setters without changing existing values.
- Return NaN for missing or invalid double getter results and document IsNaN() checks.
- Keep integer, text and decimal attributes on their matching shared APIs.

### Item Attribute Management

- Use SetItemAttribute() and GetItemAttribute() for additional item properties.
- Use SetItemAttributeDouble() and GetItemAttributeDouble() for decimal item properties.
- Reject NaN and Infinity in double item setters without changing existing values.
- Return NaN for unset or invalid decimal item getter results and document IsNaN() checks.
- Distinguish gadget properties from item properties.
- Support only explicitly defined attributes.

### Independent State Management

- Do not change the meaning of GetState() and SetState() by adding selection modes.
- Manage the reference date, date selection and calendar events independently.
- Do not let an operation change unrelated state.

## Application Independence

- Keep the WebUI module independent of individual applications.
- Do not hardcode application-specific pages, menu items, icons, logos, resource paths or business logic.
- Define application-specific resources and content in the application.
- Keep generic UI behavior and reusable defaults inside the module.
- Reuse existing public configuration commands whenever possible.
- Remove obsolete internal helper procedures.
- Keep test-only functionality separate from normal application builds.
- Avoid unnecessary abstractions and public API extensions.

## Element Type Constants

- Use concise element type constants without a Type_ prefix.
- Prefer simple names such as #Card, #Button and #Input.
- Reuse existing constants where their semantics are compatible.
- Avoid redundant prefixes and compatibility aliases.
- Preserve native SpiderBasic constant values.
- Resolve naming conflicts without introducing ambiguous semantics.
- Apply these rules to future components such as Accordion, TabBar, Table and Dialog.

## Composite Components

- Reuse the existing element and container management.
- Allow reusable UI components to contain other WebUI elements.
- Preserve child element state when changing visibility.
- Reuse shared state, color, icon and lifecycle commands.
- Avoid component-specific commands when generic commands are sufficient.
- Keep application-specific content outside the module.

## Component Layout Isolation

General layout rules must not interfere with the internal structure of
composite components. External width, margin, padding and parent gap settings
must preserve the component's internal arrangement and functionality.

## Responsive Text Layout

- Adapt text presentation to the actual available component width and height.
- Avoid unintended character-by-character wrapping.
- Prefer controlled line breaks, compact text formats or ellipsis.
- Hide secondary information completely when insufficient vertical space is available.
- Prioritize essential information over optional secondary information.
- Hide optional secondary information completely when insufficient space is available.
- Restore optional information automatically when sufficient space becomes available.
- Preserve configured visibility flags during responsive layout changes.
- Never display partially clipped text lines.
- Preserve access to complete information where practical.
- Do not distort data-dependent component dimensions to accommodate text.
- Preserve component layout isolation.
- Apply these rules to future components, especially tables, calendars and charts.

## Interaction and Selection Styling

- Disable native browser tap highlighting throughout the WebUI interface.
- Avoid unintended native background and opacity changes during interaction.
- Prefer theme-based border highlighting for selected elements.
- Keep selection, hover, pressed and keyboard focus states visually distinct.
- Preserve visible keyboard focus indicators.
- Prevent layout shifts caused by selection borders.
- Preserve functional state indicators of native controls.
- Do not disable text selection globally.
- Apply these rules to existing and future components.

## Component Lifecycle Management

Every WebUI component must release its owned resources when removed through FreeElement().
This includes internal containers, DOM wrappers, layout markers, event handlers,
timers, observers, CSS attribute rules and registry entries.
Failed component creation must clean up partially allocated resources.
Shared resources must not be released while still in use.
Reuse the existing lifecycle management instead of introducing independent cleanup mechanisms.

## Universal CSS Attributes and Functional Independence

All WebUI components must provide complete functionality, responsive behavior
and consistent default styling without requiring custom CSS attributes.

SetCSS(), GetCSS() and ResetCSS() provide optional CSS customization only.
They must not replace fundamental component functionality, state management,
navigation, event handling or semantic theme operations.

Do not introduce specialized public procedures for properties that can be
expressed through standard CSS property names and values.

Preserve component layout isolation, responsive defaults and theme management.

Custom CSS properties must persist across theme changes. Resetting a CSS
property must restore the underlying WebUI styling.

Application-specific convenience procedures must remain outside the WebUI module.

## Shadow Support

- Use the shared #Shadow flag for all suitable UI components.
- Allow shadows to be enabled during component creation.
- Keep custom runtime shadow styling optional and use the shared CSS API.
- Use a shared internal shadow implementation.
- Respect theme colors and light/dark mode.
- Do not introduce component-specific shadow constants.
- Shadows must not affect component dimensions or layout.
- Apply these rules to future UI components.

- Write all new source comments in English, including command and constant
  references, headings, procedure and parameter descriptions, implementation
  notes, TODOs, demo and test comments, and embedded JavaScript, CSS and HTML.
- Keep comments concise, accurate and non-redundant.
- Use `; ===== Internal Procedures =====` and
  `; ===== Public Procedures =====` for those main sections. Format other main
  section headings as `; ===== Title =====` and subsections as `; --- Title ---`.
- Translate existing German section headings when editing them. Do not change
  program behavior, public interfaces or user-facing text for comment updates.

## Command and constant reference

- Keep the reference synchronized with the public module interface. Document
  every public command, macro, implementation helper and constant exactly once.
- Use compact `WebUI::CommandName()` entries without parameters, return values,
  data types or default values. Use `WebUI::#ConstantName` for constants.
- Add short English descriptions and align their separators within each
  subsection using spaces. Place blank comment lines around subsection headings.
- Group implementation helpers separately and mark them as not for direct calls.
  Document public macros with the commands and group test commands separately.

## Interactive Component Demo

- Maintain Demo.sb as an interactive component catalog.
- Provide a dedicated demonstration page for every new component or major feature.
- Add a corresponding navigation card to the demo home page.
- Demonstrate supported flags and runtime operations.
- Display actual state values and relevant user events.
- Use only the public WebUI API.
- Keep demo-specific helpers and resources outside the module.
- Do not display unimplemented functionality.
- Update the corresponding demo page when an existing component is extended.
- Keep demonstrations simple and suitable for manual verification.

## Standalone Example

- WebUI.sbi must contain a compact standalone application example after EndModule.
- The example must be protected by CompilerIf #PB_Compiler_IsMainFile.
- Direct compilation must execute the example.
- Including WebUI.sbi in another application must not compile or execute the example.
- The example must use the public WebUI API and documented SpiderBasic functionality only.
- The example must not require external application-specific assets or additional libraries.
- Keep the example compact, understandable and suitable for new developers.
- Update the example when relevant public API changes affect its functionality.
- Demo.sb remains the comprehensive interactive component catalog.

## Decorative Elements and Pointer Events

- Purely decorative SVG, HTML and CSS elements must not intercept pointer interactions intended for functional elements.
- Use pointer-events: none for non-interactive decorative layers where appropriate.
- Preserve pointer interactions for elements that intentionally provide tooltips or other functionality.
- Preserve keyboard navigation, visible focus indicators and native event handling.
- Ensure that a single user interaction generates only the intended regular event.

## Bilingual HTML Reference Documentation

The final documentation phase must provide complete German and English HTML
reference documentation in a separate Documentation directory, generated from
a shared source and fully usable offline without a web server. Both languages
must document the same actual public API, constants, parameters, return values,
flags and events, with equivalent explanations and practical code examples,
consistent chapters and terminology. Provide direct language switching between
corresponding entries, search, thematic navigation, an alphabetical command
index, syntax highlighting, copyable examples, component previews, responsive
layout, light and dark modes, and print-friendly CSS. Keep comprehensive
reference documentation outside WebUI.sbi; source comments remain English.
PDF generation is optional and deferred. Planned implementation: version 0.3.30.

## Command-Specific API Documentation

- Document parameters according to the actual behavior of each public procedure.
- Explicitly document #PB_Any only for procedures that support automatic ID allocation.
- Omit generic #PB_Any disclaimers for procedures that do not support it.
- List all supported flags for each procedure and explain their individual effects.
- Document default behavior, compatible flag combinations and mutually exclusive flags.
- Do not infer flag support solely from the existence of public constants.
- List supported functional attributes and item attributes by component.
- Document attribute types, access modes, defaults, valid values, dependencies and limitations.
- Document component-specific state values, supported operations and return values.
- Avoid generic parameter descriptions when precise implementation-specific information is available.
- Use the actual implementation as the authoritative source.
- Maintain equivalent technical information in both language versions.
- Update the shared documentation source before regenerating the HTML documentation.

## Individual Command Documentation Pages

- Generate an independent, stable HTML reference page for every regular public command.
- Use lowercase command-name filenames and keep the same filename for both languages.
- Keep chapter overviews thematic, with a short introduction, command summaries and direct links to command pages.
- Do not place complete command descriptions in accordions on the command catalog page.
- Give command pages stable section IDs and an on-page contents list.
- Provide chapter breadcrumbs, group-specific command navigation, previous/next links and equivalent language-switch links.
- Link flags, functional attributes, constants and related commands to their actual reference targets.
- Generate the search index locally from the shared API sources and link results directly to commands, flags, attributes, constants or chapters.
- Keep search and navigation fully offline; do not add server requests or duplicate results merely because an entry appears in multiple page sections.
- Build command, chapter and constant navigation from the shared API data; do not duplicate API signatures or values in localized page templates.
- Keep all generated links relative so the complete Documentation directory remains relocatable and usable offline.

## Component-Based Code Examples

- Add concise examples to the relevant component and command references, using the public WebUI API.
- Use named enumeration constants for gadget, menu and page IDs instead of unexplained numeric IDs.
- Demonstrate shared state, item management and functional attributes in realistic component examples instead of standalone utility-only examples.
- Include examples for supported navigation, menus, notifications, themes and resource usage when relevant to the API.
- Keep examples focused on a single behavior and avoid repeating application setup beyond the minimal scaffold required for direct IDE execution.
- Clearly distinguish complete runnable SpiderBasic sources from code excerpts; keep runnable examples valid when saved beside `WebUI.sbi`.
- Maintain bilingual example context while keeping the code itself shared and identical in both languages.

## Project Structure & Release Separation

- Keep `WebUI.sbi` in the project root.
- Keep the complete executable demo and its required resources in `Demo/`.
- Keep generated end-user documentation and its runtime assets in `Documentation/`.
- Keep the interactive catalog source and all of its application-specific
  resources inside `Demo/`.
- Keep development-only instructions, tests, tools, package configuration,
  documentation source data, generators and test evidence inside `Source/`.
- Keep `Documentation/` limited to the finished static website. It must open
  directly offline and must not depend on files under `Source/`.
- Keep the root README user-facing. Do not reference `Source/` or other
  development-only paths from the public README.
- Define public package contents only through the explicit
  `Source/release-allowlist.txt` file list. Do not use a broad exclusion list
  as a substitute for the release allowlist.
- Update the allowlist when public files intentionally change. Exclude
  development sources, local configuration, dependencies, caches and
  generated compiler outputs.
- Preserve relative paths within the package so it can be relocated as one
  directory without requiring a web server for the documentation.

- Ensure that the module, demo and generated documentation work without the
  `Source/` directory.
- Use relative paths for project resources and avoid machine-specific absolute
  paths.
- Maintain documentation sources centrally and regenerate published
  documentation from these sources; do not manually maintain generated files.
- Exclude internal development files, temporary files, local dependencies,
  caches, IDE configuration and machine-specific settings from public packages.
- Preserve all required runtime resources and existing rights notices.
- Update affected paths and documentation whenever the project structure
  changes.
- Keep validation proportional to the needs of a private development project.
