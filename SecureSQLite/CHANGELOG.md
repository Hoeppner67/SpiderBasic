# Changelog

## 1.0.0

- Finalized the stable public version from the successfully verified RC6
  source and runtime.
- Updated version metadata and bilingual documentation; no public API,
  constant value, data format, backup format, cryptographic procedure, or
  runtime implementation changed.
- Corrected release-result resolution so the package wrapper validates the
  evidence of the actual requested release version.
- Retained the isolated release boundary and the RC6 dependency assessment.

## 1.0.0-rc.6

- Corrected required async operations in debugger examples so they execute
  regardless of debugger availability.
- Synchronized the Notes runtime with the public runtime and verified its
  generated favicon and async event handling.
- No public API, cryptographic architecture, or data format changed.

This is an isolated release candidate and is not production-approved.

## 1.0.0-rc.5

- Added synchronous `SQLite::IsSupported()` and
  `SQLite::MissingFeatures()` checks for the browser prerequisites.
- The Notes and integrated demos now stop before initialization when required
  browser features are missing.
- Added bilingual compatibility command pages and a SpiderBasic 4.00 example.
- Updated documentation examples to use short, command-focused snippets and
  debugger output without UI code.
- No cryptographic architecture, data format, or existing constant value
  changed.

This is an isolated release candidate and is not production-approved.
