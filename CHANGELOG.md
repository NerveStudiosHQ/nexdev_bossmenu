# Changelog

All notable changes to **nexdev_bossmenu** are documented here. The top entry is what
gets published to the GitHub release and the Discord announcement, so keep it
curated. Format follows [Keep a Changelog](https://keepachangelog.com/) and this
project adheres to [Semantic Versioning](https://semver.org/).

> How releases work: bump `version` in `fxmanifest.lua`, add a matching
> `## vX.Y.Z` section at the top of this file, then push to `main`. The release
> workflow tags the version, pulls these notes via `detect-version-bump.mjs`
> (`curatedNotes()`), and posts them to Discord. With no matching section it falls
> back to auto-generated notes parsed from commit messages.

## v1.0.5 
- Added Exports

## v1.0.4

Full localization support — no more hardcoded English.

### Added
- JSON locale system: `locales/en.json` + `locales/es.json` (131 strings) with automatic English fallback for missing keys
- `Config.Locale` option — add your own language by copying `locales/en.json`, translating the values, and setting the language code
- Complete Spanish translation out of the box

### Changed
- Every notification, error message, menu label, and admin panel string now comes from the locale files
- The boss menu and admin panel UI receive the locale from the script, so the entire interface renders in the configured language
- Interaction label defaults moved into the locale — the config `label` fields still work as optional overrides

## v1.0.3

Baseline changelog entry for the current shipped release.
Multi-framework boss menu (ESX / QBCore / QBX) with DB-driven access points and a
React/Tailwind NUI.

_Curated, per-version notes are tracked here from this release onward — add a new
`## vX.Y.Z` section above this one on each version bump._
