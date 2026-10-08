# Dependency security review

The final workspace npm audit reported 30 advisories: 18 high and 12 moderate. No critical advisories were reported. Compatible npm audit fixes were attempted; the remaining proposed top-level fixes change major versions, including incompatible Expo and React Native downgrades. No forced fixes or major framework upgrades were applied.

Affected underlying packages include:

- braces (high): [braces vulnerable to stack-exhaustion denial of service through deeply nested patterns](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)
- decode-uri-component (moderate): [decode-uri-component: Denial of service via exponential decoding of malformed percent-encoded input](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr)
- node-forge (high): [node-forge RSA PKCS#1 v1.5 signature verification accepts extra nested DigestAlgorithm elements](https://github.com/advisories/GHSA-86w9-cpqp-85rv)
- uuid (moderate): [uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided](https://github.com/advisories/GHSA-w5hq-g745-h8pq)

These advisories need review before production release. Re-run npm audit as upstream fixes become available, keep dependencies within Expo SDK 57 compatibility, and repeat typecheck, lint, tests, Expo Doctor, bundle and native build checks after dependency changes. An audit result is not proof of exploitability or safety for this application.
