# Changelog

## [0.3.2](https://github.com/chrischall/juggle-mcp/compare/v0.3.1...v0.3.2) (2026-12-23)


### Bug Fixes

* **deps:** bump @chrischall/mcp-utils to 3.17.1 ([#30](https://github.com/chrischall/juggle-mcp/issues/30)) ([55aca08](https://github.com/chrischall/juggle-mcp/commit/55aca08fbd062ae11b819f4b7468454378f4eeb5))
* **deps:** bump the MCP SDK to 2.6.0 ([#32](https://github.com/chrischall/juggle-mcp/issues/32)) ([61d570c](https://github.com/chrischall/juggle-mcp/commit/61d570c3153ca9d0971508fcf3e7f0801191ef0b))

## [0.3.1](https://github.com/chrischall/juggle-mcp/compare/v0.3.0...v0.3.1) (2026-12-21)


### Bug Fixes

* **auth:** keep the sign-in across restarts and back off when rate-limited ([#27](https://github.com/chrischall/juggle-mcp/issues/27)) ([913fa83](https://github.com/chrischall/juggle-mcp/commit/913fa83544b1f06f1c5aec654103889a868dadd6))

## [0.3.0](https://github.com/chrischall/juggle-mcp/compare/v0.2.0...v0.3.0) (2026-12-18)


### Features

* **bookings:** let juggle_list_bookings take a start / end date range ([#26](https://github.com/chrischall/juggle-mcp/issues/26)) ([2e151ef](https://github.com/chrischall/juggle-mcp/commit/2e151ef58374b9a325cfa6998ac760f886e2660e))


### Bug Fixes

* adopt mcp-utils 3.13 shared kit (brief view, mint hints, bridge port) ([#19](https://github.com/chrischall/juggle-mcp/issues/19)) ([7d857e5](https://github.com/chrischall/juggle-mcp/commit/7d857e5e218caabc685d08c73586962aeedf3917))
* **deps:** Bump @chrischall/mcp-utils from 3.13.1 to 3.13.2 in the production-dependencies group ([#23](https://github.com/chrischall/juggle-mcp/issues/23)) ([34eff4e](https://github.com/chrischall/juggle-mcp/commit/34eff4e176ca8f9494aead00cb28c5211c1c1aef))
* **deps:** Bump @chrischall/mcp-utils from 3.4.0 to 3.7.2 in the production-dependencies group ([#12](https://github.com/chrischall/juggle-mcp/issues/12)) ([9f241e1](https://github.com/chrischall/juggle-mcp/commit/9f241e17ae6492d83abaae1cb4f3265a77c568cf))
* **deps:** Bump cross-spawn from 7.0.6 to 7.1.2 in the security group across 1 directory ([#21](https://github.com/chrischall/juggle-mcp/issues/21)) ([896fdc7](https://github.com/chrischall/juggle-mcp/commit/896fdc7b24b42b34cc5bb45fae1c9e3be3c4c15e))
* **deps:** bump mcp-utils to 3.13.1 and address 3.13 kit review follow-ups ([#22](https://github.com/chrischall/juggle-mcp/issues/22)) ([c818311](https://github.com/chrischall/juggle-mcp/commit/c818311eeb32c776a696719418191b4b4ac3abf6))
* **deps:** Bump the production-dependencies group with 2 updates ([#14](https://github.com/chrischall/juggle-mcp/issues/14)) ([c9138b8](https://github.com/chrischall/juggle-mcp/commit/c9138b825b0475d6972ad2e47c4a23d28c309358))

## [0.2.0](https://github.com/chrischall/juggle-mcp/compare/v0.1.1...v0.2.0) (2026-11-04)


### Features

* context-group hints ([#9](https://github.com/chrischall/juggle-mcp/issues/9)) ([87c9437](https://github.com/chrischall/juggle-mcp/commit/87c9437466c007c6976723ccee4abab42b397b67))


### Bug Fixes

* **brief:** align the brief view with the fleet contract ([#10](https://github.com/chrischall/juggle-mcp/issues/10)) ([b615a94](https://github.com/chrischall/juggle-mcp/commit/b615a948b6dc2eb29333224ec0c0dfc674d6b40e))

## [0.1.1](https://github.com/chrischall/juggle-mcp/compare/v0.1.0...v0.1.1) (2026-11-03)


### Bug Fixes

* recover from expired Juggle sessions and correct the favorites list ([#5](https://github.com/chrischall/juggle-mcp/issues/5)) ([2ca1f88](https://github.com/chrischall/juggle-mcp/commit/2ca1f8807abb9ce61b876ce3a2f6b863dc110f60))


### Documentation

* note that juggle_list_favorites no longer reports totalNumSitters ([#8](https://github.com/chrischall/juggle-mcp/issues/8)) ([3fc4b62](https://github.com/chrischall/juggle-mcp/commit/3fc4b623df6470c5bdc57c00a51eeb48435ce892))

## 0.1.0 (2026-11-03)


### Features

* add confirm-gated Juggle writes for jobs, applicants, cancel, messages, favorites and reviews ([91c2d99](https://github.com/chrischall/juggle-mcp/commit/91c2d997bab53e8947b791aa070ef055bddc22c2))
* add Juggle read tools for profile, bookings, sitters, messages, payments and locations ([397d157](https://github.com/chrischall/juggle-mcp/commit/397d1576ecdc62488da7961a59f85155bbedb223))
* add the juggle curl+jq skill and document every tool ([bbbf472](https://github.com/chrischall/juggle-mcp/commit/bbbf4721f941f51521c98925fd9a6e986b571d75))
* scaffold juggle-mcp with a signed-in Juggle client and healthcheck ([92515c8](https://github.com/chrischall/juggle-mcp/commit/92515c86cb0d975b9edfcf3fec91bc5d46816784))


### Bug Fixes

* price juggle_post_job estimates the way the site does ([953bd8b](https://github.com/chrischall/juggle-mcp/commit/953bd8b7d90ee4869a58feed20590338a76255ac))
* refuse juggle get routes that normalise onto a private page ([3fa04ca](https://github.com/chrischall/juggle-mcp/commit/3fa04ca79f822172a62287ce94d8b604b2396438))
* warn in tool descriptions when results carry third-party text ([b4d3662](https://github.com/chrischall/juggle-mcp/commit/b4d36624f74d0fc62f059309f99a5a722702efe9))


### Documentation

* map the whyjuggle.com family-side API from the JS bundle ([b0e4839](https://github.com/chrischall/juggle-mcp/commit/b0e48397aa886d2a1031d66e1054ca9de93c4cbe))
* record what was verified against a live Juggle account ([#2](https://github.com/chrischall/juggle-mcp/issues/2)) ([210388d](https://github.com/chrischall/juggle-mcp/commit/210388dec8d1e55fdbc970acefb7cf166ee35c8b))
