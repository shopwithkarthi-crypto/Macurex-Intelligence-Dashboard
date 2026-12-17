// Master data. Divisions, customers, items and purchase types come from the
// ERP (see ./erp.js). The plant entities below (lines, machines, materials,
// suppliers, instruments) are modelled: the ERP snapshot has no shop-floor data,
// so they are shaped around the products Macurex actually invoices.

export const COMPANY = {
  name: 'Macurex Sensors Pvt. Ltd.',
  short: 'Macurex',
}

/**
 * ERP divisions ("Under" in the legacy dashboard). Operating parameters are
 * assumptions used to model production, quality and cost from real sales.
 */
export const DEPTS = [
  {
    id: 'appliances',
    erp: 'APPLIANCES',
    name: 'Appliances',
    short: 'Appliances',
    blurb: 'ABS and valve coils, solenoid valves, fuel senders, sensors and cables',
    asp: 340,
    invoice: 220000,
    mat: 0.6,
    cycle: 2.4,
    lines: 6,
    lead: 18,
    iqcRej: 0.009,
    ipRej: 0.014,
    finalRej: 0.0045,
    ppm: 180,
    hold: { iqc: 0.011, production: 0.013, assembly: 0.012, testing: 0.05, fqc: 0.009, fg: 0.006 },
  },
  {
    id: 'bosch',
    erp: 'BOSCH',
    name: 'Bosch',
    short: 'Bosch',
    blurb: 'Starter solenoid switches, harnesses and sub-assemblies for SEG, Bosch and Hitachi Astemo',
    asp: 420,
    invoice: 350000,
    mat: 0.635,
    cycle: 3.1,
    lines: 3,
    lead: 16,
    iqcRej: 0.008,
    ipRej: 0.012,
    finalRej: 0.004,
    ppm: 140,
    hold: { iqc: 0.01, production: 0.012, assembly: 0.03, testing: 0.022, fqc: 0.008, fg: 0.005 },
  },
]

export const DEPT_BY_ID = Object.fromEntries(DEPTS.map((d) => [d.id, d]))

/** ERP purchase types, in the order the purchase charts stack them. */
export const PURCHASE_TYPES = [
  { id: 'intra', name: 'Domestic, in state', erp: 'SGST' },
  { id: 'inter', name: 'Domestic, other states', erp: 'IGST' },
  { id: 'imports', name: 'Imports', erp: 'IMPORTVAL' },
  { id: 'jobWork', name: 'Job work', erp: 'LABOUR' },
  { id: 'consumables', name: 'Consumables', erp: 'CONSUMABLES' },
]

export const SALES_TYPES = [
  { id: 'regular', name: 'Regular' },
  { id: 'lc', name: 'Letter of credit' },
  { id: 'others', name: 'Others' },
]

// ------------------------------------------------------------ modelled plant data

export const SUPPLY_CATEGORIES = [
  { id: 'copper', name: 'Copper winding wire' },
  { id: 'polymer', name: 'Polymers & moulded parts' },
  { id: 'metal', name: 'Pressed & turned metal' },
  { id: 'electronic', name: 'Electronic components' },
  { id: 'cable', name: 'Cables & connectors' },
]

export const SUPPLIERS = [
  { id: 'S01', name: 'Arka Wire Industries', category: 'copper', city: 'Silvassa', share: 0.24, lead: 12, otd: 0.94, ppm: 260 },
  { id: 'S02', name: 'Vardhan Polymers', category: 'polymer', city: 'Pune', share: 0.13, lead: 9, otd: 0.96, ppm: 540 },
  { id: 'S03', name: 'Kirti Precision Turned Parts', category: 'metal', city: 'Rajkot', share: 0.16, lead: 15, otd: 0.88, ppm: 880 },
  { id: 'S04', name: 'Navkar Terminals', category: 'metal', city: 'Bhiwadi', share: 0.11, lead: 11, otd: 0.93, ppm: 420 },
  { id: 'S05', name: 'Sanvi Electronic Components', category: 'electronic', city: 'Bengaluru', share: 0.12, lead: 21, otd: 0.9, ppm: 310 },
  { id: 'S06', name: 'Hanse Magnetics (import)', category: 'electronic', city: 'Hamburg', share: 0.07, lead: 48, otd: 0.82, ppm: 190 },
  { id: 'S07', name: 'Tejas Cables & Connectors', category: 'cable', city: 'Noida', share: 0.12, lead: 8, otd: 0.97, ppm: 350 },
  { id: 'S08', name: 'Mehta Packaging', category: 'polymer', city: 'Daman', share: 0.05, lead: 6, otd: 0.98, ppm: 150 },
]

/** Production lines by division. Capacity in units per day. */
export const LINES = [
  { id: 'L1', name: 'Coil winding line A', dept: 'appliances', cap: 4200 },
  { id: 'L2', name: 'Coil winding line B', dept: 'appliances', cap: 3800 },
  { id: 'L3', name: 'Solenoid valve assembly', dept: 'appliances', cap: 1600 },
  { id: 'L4', name: 'Fuel sender assembly', dept: 'appliances', cap: 900 },
  { id: 'L5', name: 'Sensor & switch assembly', dept: 'appliances', cap: 2200 },
  { id: 'L6', name: 'Cable moulding & crimping', dept: 'appliances', cap: 2600 },
  { id: 'L7', name: 'Solenoid switch line 1', dept: 'bosch', cap: 2400 },
  { id: 'L8', name: 'Solenoid switch line 2', dept: 'bosch', cap: 2100 },
  { id: 'L9', name: 'Harness & sub-assembly', dept: 'bosch', cap: 1500 },
]

/** Machines for maintenance and health monitoring. */
export const MACHINES = [
  { id: 'CW-01', name: 'Coil winder CW-1', dept: 'appliances', kind: 'Winding', base: 89 },
  { id: 'CW-04', name: 'Coil winder CW-4', dept: 'appliances', kind: 'Winding', base: 73 },
  { id: 'IM-02', name: 'Injection moulder IM-2', dept: 'appliances', kind: 'Moulding', base: 84 },
  { id: 'IM-05', name: 'Over-moulding press IM-5', dept: 'appliances', kind: 'Moulding', base: 66 },
  { id: 'LW-01', name: 'Laser welder LW-1', dept: 'appliances', kind: 'Joining', base: 90 },
  { id: 'EOL-03', name: 'End-of-line tester EOL-3', dept: 'appliances', kind: 'Test', base: 57 },
  { id: 'CR-02', name: 'Crimping cell CR-2', dept: 'appliances', kind: 'Cable', base: 86 },
  { id: 'ENV-01', name: 'Climatic chamber EC-1', dept: 'appliances', kind: 'Test', base: 94 },
  { id: 'SA-01', name: 'Switch assembly cell SA-1', dept: 'bosch', kind: 'Assembly', base: 85 },
  { id: 'SA-02', name: 'Switch assembly cell SA-2', dept: 'bosch', kind: 'Assembly', base: 78 },
  { id: 'RW-01', name: 'Resistance welder RW-1', dept: 'bosch', kind: 'Joining', base: 88 },
  { id: 'HT-01', name: 'Harness tester HT-1', dept: 'bosch', kind: 'Test', base: 92 },
]

export const DOWNTIME_REASONS = [
  { id: 'elec', name: 'Electrical breakdown', share: 0.24 },
  { id: 'setup', name: 'Changeover & setup', share: 0.21 },
  { id: 'mech', name: 'Mechanical breakdown', share: 0.17 },
  { id: 'mat', name: 'Material shortage', share: 0.14 },
  { id: 'pm', name: 'Planned maintenance', share: 0.12 },
  { id: 'cal', name: 'Equipment calibration', share: 0.07 },
  { id: 'power', name: 'Power interruption', share: 0.05 },
]

export const DEFECTS = [
  { id: 'resistance', name: 'Coil resistance out of tolerance', share: 0.24, stage: 'Testing & calibration' },
  { id: 'winding', name: 'Winding short or open', share: 0.18, stage: 'Production' },
  { id: 'moulding', name: 'Moulding flash or short shot', share: 0.15, stage: 'Production' },
  { id: 'seal', name: 'Seal leakage', share: 0.13, stage: 'Assembly' },
  { id: 'crimp', name: 'Terminal crimp defect', share: 0.11, stage: 'Assembly' },
  { id: 'float', name: 'Sender float travel error', share: 0.1, stage: 'Testing & calibration' },
  { id: 'label', name: 'Labelling or packing error', share: 0.09, stage: 'Final quality' },
]

export const INSTRUMENTS = [
  { id: 'LCR-1', name: 'LCR meter LCR-1', dept: 'appliances', interval: 365 },
  { id: 'HT-2', name: 'Hipot tester HT-2', dept: 'appliances', interval: 365 },
  { id: 'RB-3', name: 'Resistance bridge RB-3', dept: 'appliances', interval: 180 },
  { id: 'PC-3', name: 'Pressure calibrator PC-3', dept: 'appliances', interval: 180 },
  { id: 'LT-2', name: 'Helium leak tester LT-2', dept: 'appliances', interval: 90 },
  { id: 'TB-1', name: 'Temperature bath TB-1', dept: 'appliances', interval: 365 },
  { id: 'TA-4', name: 'Torque analyser TA-4', dept: 'bosch', interval: 180 },
  { id: 'CMM-1', name: 'Coordinate measuring machine', dept: 'bosch', interval: 365 },
]

export const MATERIALS = [
  { id: 'RM-1101', name: 'Enamelled copper wire, 0.35 mm', dept: 'appliances', category: 'copper', unit: 'kg', daily: 160, cost: 980, supplier: 'S01' },
  { id: 'RM-1102', name: 'Enamelled copper wire, 0.6 mm', dept: 'bosch', category: 'copper', unit: 'kg', daily: 210, cost: 950, supplier: 'S01' },
  { id: 'RM-1204', name: 'PA66 GF30 granules', dept: 'appliances', category: 'polymer', unit: 'kg', daily: 240, cost: 310, supplier: 'S02' },
  { id: 'RM-1311', name: 'Soft magnetic steel core', dept: 'appliances', category: 'metal', unit: 'pcs', daily: 4800, cost: 18, supplier: 'S03' },
  { id: 'RM-1407', name: 'Brass terminal, tin plated', dept: 'appliances', category: 'metal', unit: 'pcs', daily: 9500, cost: 3.2, supplier: 'S04' },
  { id: 'RM-1512', name: 'Reed switch for float senders', dept: 'appliances', category: 'electronic', unit: 'pcs', daily: 700, cost: 42, supplier: 'S06' },
  { id: 'RM-1620', name: 'PVC sheathed cable, 2-core', dept: 'appliances', category: 'cable', unit: 'm', daily: 6200, cost: 14, supplier: 'S07' },
  { id: 'RM-1733', name: 'Connector housing, 4-pin', dept: 'appliances', category: 'cable', unit: 'pcs', daily: 3600, cost: 11, supplier: 'S07' },
  { id: 'RM-2105', name: 'Solenoid plunger, CRCA', dept: 'bosch', category: 'metal', unit: 'pcs', daily: 3200, cost: 22, supplier: 'S03' },
  { id: 'RM-2210', name: 'Copper contact disc', dept: 'bosch', category: 'metal', unit: 'pcs', daily: 3300, cost: 16, supplier: 'S04' },
  { id: 'RM-2318', name: 'NTC thermistor, 10 kΩ', dept: 'appliances', category: 'electronic', unit: 'pcs', daily: 900, cost: 9, supplier: 'S05' },
]

export const TRANSPORT_MODES = [
  { id: 'ftl', name: 'Road, full truck', share: 0.31, otd: 0.95, costPct: 0.011 },
  { id: 'ptl', name: 'Road, part load', share: 0.36, otd: 0.9, costPct: 0.017 },
  { id: 'courier', name: 'Courier', share: 0.15, otd: 0.93, costPct: 0.026 },
  { id: 'air', name: 'Air freight (export)', share: 0.08, otd: 0.97, costPct: 0.043 },
  { id: 'sea', name: 'Sea freight (export)', share: 0.1, otd: 0.86, costPct: 0.021 },
]
