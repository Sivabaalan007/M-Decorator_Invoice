import type { PackageEntry, PackageSet } from '@m-decorator/shared';

export function normalizeSetEntries(set: PackageSet): PackageEntry[] {
  if (Array.isArray(set.entries) && set.entries.length > 0) {
    return set.entries;
  }
  const legacyItems = set.items || [];
  if (set.pricingMode === 'combined') {
    return [
      {
        id: `${set.id}-combined`,
        kind: 'combined',
        label: set.packageLabel?.trim() || `${set.title || 'Set'} Package`,
        amount: Number(set.packageAmount) || 0,
        items: legacyItems.map((it) => ({
          name: it.name,
          subtitle: it.subtitle,
          quantityText: it.quantityText,
        })),
      },
    ];
  }
  return legacyItems.map((it, idx) => ({
    id: `${set.id}-item-${idx}`,
    kind: 'single' as const,
    name: it.name,
    subtitle: it.subtitle,
    quantityText: it.quantityText,
    amount: it.amount,
  }));
}

export function createElitePresetSets(): PackageSet[] {
  const ts = Date.now();
  return [
    {
      id: `set-entrance-${ts}`,
      title: 'Entrance',
      entries: [
        {
          id: `ent-1-${ts}`,
          kind: 'single',
          name: 'Name Boards (Grouped)',
          subtitle: "Bride's Board, Parents' Board, and Modern Type Board",
          quantityText: '1 Set',
          amount: 4000,
        },
        {
          id: `ent-2-${ts}`,
          kind: 'single',
          name: 'Entrance Mugappu Pandhal & Plantain Trees',
          subtitle: 'Entrance Mugappu Pandhal (One Side / Front Gate) with 2 Plantain Trees',
          quantityText: '1 + 2',
          amount: 9000,
        },
        {
          id: `ent-3-${ts}`,
          kind: 'single',
          name: 'Main Entrance Flower Decoration',
          subtitle: 'Original flower decoration',
          quantityText: '1',
          amount: 7000,
        },
      ],
    },
    {
      id: `set-reception-${ts + 1}`,
      title: 'Reception',
      entries: [
        {
          id: `rec-bundle-${ts + 1}`,
          kind: 'combined',
          label: 'Reception Package',
          amount: 70000,
          items: [
            { name: 'Reception Backdrop — Original + Artificial', quantityText: '1' },
            { name: 'Reception Centre Floor Mat', quantityText: '1' },
            { name: 'Stage Flower Garden (22ft) — Original Flowers', quantityText: '1' },
            { name: 'Hanging Flowers — Artificial', quantityText: '1' },
            { name: 'Reception Stage Floor Mat', quantityText: '1' },
            { name: 'Stage Props', quantityText: '1' },
            { name: 'Reception Stage LED Bird Props', quantityText: '1' },
            { name: 'Reception Backdrop Cloth', quantityText: '1' },
            { name: "Bride's Sofa", quantityText: '1' },
            { name: 'Reception Chandelier Lights', quantityText: '1' },
            { name: 'Vinayagar Statue', quantityText: '1' },
            { name: 'Vinayagar Maalai', quantityText: '1' },
          ],
        },
      ],
    },
  ];
}

export function createPremiumPresetSets(): PackageSet[] {
  const ts = Date.now();
  const elite = createElitePresetSets();
  elite[0].id = `set-entrance-${ts}`;
  const recBundle = elite[1].entries![0];
  if (recBundle.kind === 'combined') {
    elite[1] = {
      id: `set-reception-${ts + 1}`,
      title: 'Reception',
      entries: [
        {
          ...recBundle,
          id: `rec-bundle-${ts + 1}`,
          amount: 80000,
          items: [
            ...recBundle.items,
            { name: 'Stick Lights', quantityText: '1' },
            { name: 'Flower Pots', quantityText: '4' },
            { name: 'Name Board Original Decoration', quantityText: '1' },
            { name: 'Mirror Name Board and Flower Decoration', quantityText: '1' },
            { name: 'Selfie Booth', quantityText: '1' },
            { name: 'Selfie Booth Flower Decoration', quantityText: '1' },
          ],
        },
      ],
    };
  }
  return elite;
}

export function computePackageSetSubtotal(set: PackageSet): number {
  const entries = normalizeSetEntries(set);
  return entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
}
