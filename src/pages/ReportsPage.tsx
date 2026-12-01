import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Package,
  Receipt,
  ClipboardList,
  BarChart3,
  Users,
  Layers,
  Shuffle,
  UserRound,
  HandCoins,
  Monitor,
  MapPin,
  UserCheck,
  Tag,
  UserCog,
  ChevronRight,
} from 'lucide-react';

type ReportCard = {
  title: string;
  description: string;
  icon: ReactNode;
  path?: string;
};

const reports: ReportCard[] = [
  {
    title: 'Category Summary',
    description: 'Categories sold for the date and time selected.',
    icon: <LayoutGrid className="w-5 h-5" />,
    path: '/reports/category-summary',
  },
  {
    title: 'Item Summary',
    description: 'Items of the categories sold for the date and time selected.',
    icon: <Package className="w-5 h-5" />,
    path: '/reports/item-summary',
  },
  {
    title: 'Sales Summary',
    description:
      'Order/Invoice-wise sales report including the tips collected for the invoice.',
    icon: <Receipt className="w-5 h-5" />,
    path: '/reports/sales-summary',
  },
  {
    title: 'Order Report',
    description: 'Order-wise status as well as collection report.',
    icon: <ClipboardList className="w-5 h-5" />,
    path: '/reports/order-summary',
  },
  {
    title: 'Executive Sales Report',
    description: 'A short breakdown of all your sales and bookings.',
    icon: <BarChart3 className="w-5 h-5" />,
  },
  {
    title: 'Employee Summary',
    description:
      'Employee-wise collection as well as a summary report along with waiter/delivery report.',
    icon: <Users className="w-5 h-5" />,
  },
  {
    title: 'Group Summary',
    description: 'Group wise Item wise sales summary.',
    icon: <Layers className="w-5 h-5" />,
  },
  {
    title: 'Variation Summary',
    description: 'Variations sold for the day.',
    icon: <Shuffle className="w-5 h-5" />,
  },
  {
    title: 'Cover size summary',
    description:
      'Provides the number of covers or persons or pax served on the day.',
    icon: <UserRound className="w-5 h-5" />,
  },
  {
    title: 'Tip Summary',
    description: 'Employee-wise as well as table-wise tips collected.',
    icon: <HandCoins className="w-5 h-5" />,
  },
  {
    title: 'Counter Summary',
    description: 'Counterwise collection report.',
    icon: <Monitor className="w-5 h-5" />,
  },
  {
    title: 'Locality Wise Summary',
    description: 'Locality-wise order count as well as total.',
    icon: <MapPin className="w-5 h-5" />,
  },
  {
    title: 'Captain Wise Summary',
    description: 'Total sales made by each captain.',
    icon: <UserCheck className="w-5 h-5" />,
  },
  {
    title: 'NC Item Summary',
    description: 'List of items whose price was changed before billing.',
    icon: <Tag className="w-5 h-5" />,
  },
  {
    title: 'Assignee Wise Summary',
    description: 'Assignee-wise collection as well as summary report.',
    icon: <UserCog className="w-5 h-5" />,
  },
];

export default function ReportsPage() {
  const navigate = useNavigate();

  return (
    <div className="bg-white p-4 md:p-6 min-h-full">
      <div className="mb-5">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Reports</h1>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-800">Reports Screen</h2>
        </div>

        <div className="p-3 md:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {reports.map((report) => {
            const clickable = Boolean(report.path);
            return (
              <button
                key={report.title}
                type="button"
                disabled={!clickable}
                onClick={() => {
                  if (report.path) navigate(report.path);
                }}
                className={`flex items-center gap-3 w-full text-left rounded-lg border border-gray-200 bg-white px-3 py-3 transition-all ${
                  clickable
                    ? 'hover:border-[#7B1125]/40 hover:shadow-sm cursor-pointer'
                    : 'opacity-70 cursor-not-allowed'
                }`}
              >
                <div className="shrink-0 w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center">
                  {report.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 truncate">
                    {report.title}
                  </p>
                  <p className="text-[12px] text-gray-500 leading-snug mt-0.5 line-clamp-2">
                    {report.description}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-blue-500 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
