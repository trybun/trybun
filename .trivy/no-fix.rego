# Accepted findings without a fix (§2.10): hides a critical finding of an image while Trivy knows no
# fixed version for it. The entries of an image are in `.trivy/<service>/no-fix.json`;
# `scripts/trivy-policy.js` writes this rule followed by `accepted := <entries>` before each scan,
# because Trivy loads one policy file and its input has no image. This file alone does not compile.
# An entry ends by itself as soon as Trivy knows a fix: the finding blocks the release again. Both
# conditions are required, so a renamed field hides nothing (fails closed). See `.trivy/README.md`.
package trivy

import rego.v1

default ignore := false

# `end_of_life` and `unknown` are not here on purpose: they block (§2.10).
no_fix_statuses := {"affected", "under_investigation", "will_not_fix", "fix_deferred"}

# The entries as an array of any type: the type check of Rego rejects the iteration over an empty
# literal (`accepted := []`, an image without entries).
entries := array.concat([], accepted)

# The type, namespace and name of a package URL, without version, qualifiers or subpath.
package_of(purl) := split(split(split(purl, "#")[0], "?")[0], "@")[0]

ignore if {
	some entry in entries
	input.VulnerabilityID == entry.id
	package_of(input.PkgIdentifier.PURL) == entry.purl
	input.Status in no_fix_statuses
	object.get(input, "FixedVersion", "") == ""
}
