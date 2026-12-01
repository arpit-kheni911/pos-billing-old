import type { TableViewSection } from './types';

export const tableViewSections: TableViewSection[] = [
  {
    id: 'ac',
    name: 'AC',
    tables: [
      { id: 'ac-1', name: '1', status: 'running_kot', elapsedMinutes: 29, amount: 160, customerName: 'John Doe', customerPhone: '+91 98765 43210' },
      { id: 'ac-2', name: '2', status: 'running_kot', elapsedMinutes: 36, amount: 760, customerName: 'Alice Smith', customerPhone: '+91 98765 43211' },
      { id: 'ac-3', name: '3', status: 'blank' },
      { id: 'ac-4', name: '4', status: 'running_kot', elapsedMinutes: 9, amount: 640, customerName: 'Bob Jones', customerPhone: '+91 98765 43212' },
      { id: 'ac-5', name: '5', status: 'running_kot', elapsedMinutes: 107, amount: 190, customerName: 'Charlie Brown', customerPhone: '+91 98765 43213' },
      { id: 'ac-meeting', name: 'MEETING ...', status: 'blank' },
      { id: 'ac-sofa-1', name: 'Sofa-1', status: 'running_kot', elapsedMinutes: 2, amount: 1680, customerName: 'Diana Prince', customerPhone: '+91 98765 43214' },
      { id: 'ac-sofa-2', name: 'Sofa-2', status: 'blank' },
      { id: 'ac-big-1', name: 'Big-1', status: 'blank' },
      { id: 'ac-big-2', name: 'Big-2', status: 'running_kot', elapsedMinutes: 10, amount: 1110, customerName: 'Evan Wright', customerPhone: '+91 98765 43215' },
      { id: 'ac-high-chair', name: 'HIGH CHAIR', status: 'blank' },
    ],
  },
  {
    id: 'terrace',
    name: 'Terrace',
    tables: [
      { id: 'tr-t1', name: 'T-1', status: 'blank' },
      { id: 'tr-t2', name: 'T-2', status: 'blank' },
      { id: 'tr-t3', name: 'T-3', status: 'blank' },
      { id: 'tr-t4', name: 'T-4', status: 'blank' },
      { id: 'tr-t5', name: 'T-5', status: 'blank' },
      { id: 'tr-t6', name: 'T-6', status: 'blank' },
      { id: 'tr-t7', name: 'T-7', status: 'blank' },
      { id: 'tr-t8', name: 'T-8', status: 'blank' },
      { id: 'tr-round', name: 'ROUND', status: 'blank' },
    ],
  },
  {
    id: 'other',
    name: 'Other',
    tables: [
      { id: 'ot-blank', name: 'BLANK', status: 'blank' },
      { id: 'ot-6', name: '6', status: 'blank' },
      { id: 'ot-7', name: '7', status: 'blank' },
      { id: 'ot-8', name: '8', status: 'blank' },
      { id: 'ot-9', name: '9', status: 'blank' },
      { id: 'ot-staff', name: 'Staff', status: 'running_kot', elapsedMinutes: 8, amount: 560, customerName: 'Evan Wright', customerPhone: '+91 98765 43215' },
      { id: 'ot-ta1', name: 'TA1', status: 'running_kot', elapsedMinutes: 15, amount: 890, customerName: 'Fiona Gallagher', customerPhone: '+91 98765 43216' },
      { id: 'ot-ta3', name: 'TA3', status: 'running_kot', elapsedMinutes: 22, amount: 340, customerName: 'George Miller', customerPhone: '+91 98765 43217' },
      { id: 'ot-ta4', name: 'TA4', status: 'running_kot', elapsedMinutes: 5, amount: 1250, customerName: 'Hannah Abbott', customerPhone: '+91 98765 43218' },
      { id: 'ot-ta5', name: 'TA5', status: 'running_kot', elapsedMinutes: 18, amount: 675, customerName: 'Ian Malcolm', customerPhone: '+91 98765 43219' },
    ],
  },
];
