// The colours the editor offers for Citron (FR-043): values only. The names that are read go
// to the texts of the interface, by `id`; the document keeps the value `#RRGGBB` and never the
// id. The list is provisional until the maintainer has chosen it (tasks.md, T126): to change
// it, change this file, and the texts that name the colours.
export interface Swatch {
  id: string;
  color: string;
}

/** The yellow of the mockups comes first: it is where every installation starts. */
export const PALETTE: readonly Swatch[] = [
  { id: 'yellow', color: '#FFE14D' },
  { id: 'amber', color: '#FFB020' },
  { id: 'coral', color: '#FF7A59' },
  { id: 'rose', color: '#F2557A' },
  { id: 'violet', color: '#9B6BFF' },
  { id: 'blue', color: '#4C8DFF' },
  { id: 'teal', color: '#2BB5A0' },
  { id: 'green', color: '#6CC04A' },
];
