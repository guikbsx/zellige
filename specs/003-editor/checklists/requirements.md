# Specification Quality Checklist: Éditeur

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-22
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Relecture du 2026-12-22, une passe, par l'agent qui a écrit la spécification. La relecture du mainteneur reste à faire.
- **Aucun marqueur de clarification.** Chaque question de produit qu'aucune source ne tranche a reçu une valeur « Par défaut », listée dans la section « Valeurs par défaut que le mainteneur peut changer » de la spécification. Une seule question reste réellement **Ouverte** : la liste des couleurs proposées (point ouvert de `decisions.md`), qui n'empêche pas de coder l'histoire 6.
- **Exigences sans scénario propre**, vérifiées par inspection ou par un critère de succès : FR-004, FR-005, FR-030, FR-032, FR-041, FR-042, FR-057, FR-058, FR-059, FR-060.
- **Écarts avec les décisions écrites.** Douze écarts entre les quinze maquettes et `decisions.md` ou `AGENTS.md` sont relevés dans la spécification. Trois demandent une confirmation avant le plan : l'appareil et ses trois entités par écran (histoire 11, qui change un « Par défaut » d'`AGENTS.md`), la présence des panneaux (le mur ne se signale pas aujourd'hui) et les suggestions dans l'éditeur plutôt que dans une fonction à part.
- **Vocabulaire technique.** La section « Pour le plan » nomme volontairement quelques termes de technique (par exemple `hass.themes.darkMode`) : elle sert à les passer au plan, qui les décide. Le reste de la spécification n'en contient aucun.
- **Maquettes.** Le tableau de couverture est dans [maquettes.md](../maquettes.md). Le HTML des maquettes n'est pas dans le dépôt.
- **Ce que le mur lit.** Cinq besoins de l'éditeur sont nouveaux pour le mur (tableau en tête de spécification). Ils sont à chiffrer au plan, avec une migration versionnée.
- **Non vérifié sur un panneau.** Aucun panneau de test au 2026-12-22 : le glisser au doigt, le poids sur un téléphone et le rendu autour du mur attendent cet essai.
