/** UCI Mushroom dataset attributes the user can set for the server-side LRM. */
export interface UciAttributeOption {
  value: string;
  label: string;
}

export interface UciAttributeSpec {
  key: string;
  label: string;
  options: UciAttributeOption[];
}

export const UCI_ATTRIBUTES: UciAttributeSpec[] = [
  {
    key: 'odor',
    label: 'Odor',
    options: [
      { value: 'a', label: 'Almond' },
      { value: 'l', label: 'Anise' },
      { value: 'c', label: 'Creosote' },
      { value: 'y', label: 'Fishy' },
      { value: 'f', label: 'Foul' },
      { value: 'm', label: 'Musty' },
      { value: 'n', label: 'None' },
      { value: 'p', label: 'Pungent' },
      { value: 's', label: 'Spicy' },
    ],
  },
  {
    key: 'gill-color',
    label: 'Gill Color',
    options: [
      { value: 'k', label: 'Black' },
      { value: 'n', label: 'Brown' },
      { value: 'b', label: 'Buff' },
      { value: 'h', label: 'Chocolate' },
      { value: 'g', label: 'Gray' },
      { value: 'r', label: 'Green' },
      { value: 'o', label: 'Orange' },
      { value: 'p', label: 'Pink' },
      { value: 'u', label: 'Purple' },
      { value: 'e', label: 'Red' },
      { value: 'w', label: 'White' },
      { value: 'y', label: 'Yellow' },
    ],
  },
  {
    key: 'gill-size',
    label: 'Gill Size',
    options: [
      { value: 'b', label: 'Broad' },
      { value: 'n', label: 'Narrow' },
    ],
  },
  {
    key: 'spore-print-color',
    label: 'Spore Print Color',
    options: [
      { value: 'k', label: 'Black' },
      { value: 'n', label: 'Brown' },
      { value: 'b', label: 'Buff' },
      { value: 'h', label: 'Chocolate' },
      { value: 'r', label: 'Green' },
      { value: 'o', label: 'Orange' },
      { value: 'u', label: 'Purple' },
      { value: 'w', label: 'White' },
      { value: 'y', label: 'Yellow' },
    ],
  },
  {
    key: 'ring-type',
    label: 'Ring Type',
    options: [
      { value: 'e', label: 'Evanescent' },
      { value: 'f', label: 'Flaring' },
      { value: 'l', label: 'Large' },
      { value: 'n', label: 'None' },
      { value: 'p', label: 'Pendant' },
    ],
  },
  {
    key: 'stalk-root',
    label: 'Stalk Root',
    options: [
      { value: 'b', label: 'Bulbous' },
      { value: 'c', label: 'Club' },
      { value: 'e', label: 'Equal' },
      { value: 'r', label: 'Rooted' },
      { value: '?', label: 'Missing' },
    ],
  },
  {
    key: 'population',
    label: 'Population',
    options: [
      { value: 'a', label: 'Abundant' },
      { value: 'c', label: 'Clustered' },
      { value: 'n', label: 'Numerous' },
      { value: 's', label: 'Scattered' },
      { value: 'v', label: 'Several' },
      { value: 'y', label: 'Solitary' },
    ],
  },
  {
    key: 'bruises',
    label: 'Bruises',
    options: [
      { value: 't', label: 'Bruises' },
      { value: 'f', label: 'No' },
    ],
  },
  {
    key: 'stalk-surface-above-ring',
    label: 'Stalk Surface Above Ring',
    options: [
      { value: 'f', label: 'Fibrous' },
      { value: 'y', label: 'Scaly' },
      { value: 'k', label: 'Silky' },
      { value: 's', label: 'Smooth' },
    ],
  },
  {
    key: 'gill-spacing',
    label: 'Gill Spacing',
    options: [
      { value: 'c', label: 'Close' },
      { value: 'w', label: 'Crowded' },
    ],
  },
  {
    key: 'stalk-surface-below-ring',
    label: 'Stalk Surface Below Ring',
    options: [
      { value: 'f', label: 'Fibrous' },
      { value: 'y', label: 'Scaly' },
      { value: 'k', label: 'Silky' },
      { value: 's', label: 'Smooth' },
    ],
  },
  {
    key: 'habitat',
    label: 'Habitat',
    options: [
      { value: 'g', label: 'Grasses' },
      { value: 'l', label: 'Leaves' },
      { value: 'm', label: 'Meadows' },
      { value: 'p', label: 'Paths' },
      { value: 'u', label: 'Urban' },
      { value: 'w', label: 'Waste' },
      { value: 'd', label: 'Woods' },
    ],
  },
  {
    key: 'stalk-shape',
    label: 'Stalk Shape',
    options: [
      { value: 'e', label: 'Enlarging' },
      { value: 't', label: 'Tapering' },
    ],
  },
];

/** Attribute values that are set (non-empty), as sent to the backend. */
export function activeAttributes(attributes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== ''));
}

/** Stable key for a set of attribute choices (used to detect unsubmitted changes). */
export function attributesSignature(attributes: Record<string, string>): string {
  return JSON.stringify(
    Object.entries(attributes)
      .filter(([, value]) => value !== '')
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
